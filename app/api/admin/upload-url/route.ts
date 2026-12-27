import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth.ts';
import { formatSupabaseErrorMessage, getSupabaseAdmin } from '@/lib/supabase-admin.ts';

const requestSchema = z.object({
  kind: z.enum(['video', 'thumbnail']),
  contentType: z.string().trim(),
  size: z.number().int().positive(),
});

const ALLOWED_VIDEO_TYPES = new Map<string, string>([
  ['video/mp4', '.mp4'],
  ['video/webm', '.webm'],
  ['video/quicktime', '.mov'],
]);

const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB direct-to-Supabase limit
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    // Signal client to fall back to /api/admin/upload during local preview
    return NextResponse.json({ mode: 'direct-disabled' }, { status: 200 });
  }

  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid upload request.' }, { status: 400 });
    }

    const { kind, contentType, size } = parsed.data;
    const allowedMap = kind === 'video' ? ALLOWED_VIDEO_TYPES : ALLOWED_IMAGE_TYPES;
    const ext = allowedMap.get(contentType);
    if (!ext) {
      return NextResponse.json(
        {
          error:
            kind === 'video'
              ? 'Only MP4, WebM, and MOV videos are supported.'
              : 'Only JPG, PNG, and WebP images are supported.',
        },
        { status: 400 }
      );
    }

    const maxBytes = kind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (size > maxBytes) {
      return NextResponse.json(
        {
          error:
            kind === 'video'
              ? 'Video file must be under 500 MB.'
              : 'Thumbnail image must be under 10 MB.',
        },
        { status: 400 }
      );
    }

    const bucket = kind === 'video' ? 'videos' : 'thumbnails';
    const filePath = `${kind}-${Date.now()}-${randomHex(6)}${ext}`;

    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUploadUrl(filePath);

    if (error || !data?.signedUrl) {
      console.error('Supabase createSignedUploadUrl error:', error);
      return NextResponse.json(
        {
          error: formatSupabaseErrorMessage(
            error,
            `Unable to prepare direct upload URL for Supabase "${bucket}" bucket. Verify bucket exists and SUPABASE_SERVICE_ROLE_KEY is valid.`
          ),
        },
        { status: 500 }
      );
    }

    const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(filePath);

    return NextResponse.json({
      mode: 'signed-url',
      signedUrl: data.signedUrl,
      token: data.token,
      path: filePath,
      publicUrl: pubData.publicUrl,
      contentType,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to prepare upload.' }, { status: 500 });
  }
}
