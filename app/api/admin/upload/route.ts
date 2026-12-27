import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth.ts';
import { formatSupabaseErrorMessage, getSupabaseAdmin } from '@/lib/supabase-admin.ts';

// Edge/Workers-safe in-memory preview storage (only used when Supabase secrets are unset)
const globalMedia = globalThis as typeof globalThis & {
  __vidnestPreviewMedia?: Map<string, { data: Uint8Array; contentType: string }>;
};

function getMediaMap(): Map<string, { data: Uint8Array; contentType: string }> {
  if (!globalMedia.__vidnestPreviewMedia) {
    globalMedia.__vidnestPreviewMedia = new Map();
  }
  return globalMedia.__vidnestPreviewMedia;
}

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

const MAX_SUPABASE_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_LOCAL_VIDEO_BYTES = 20 * 1024 * 1024; // Safe cap for in-memory preview
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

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

  try {
    const formData = await req.formData();
    const kind = formData.get('kind');
    const file = formData.get('file');

    if (kind !== 'video' && kind !== 'thumbnail') {
      return NextResponse.json(
        { error: 'Upload kind must be video or thumbnail.' },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
    }

    const allowedMap = kind === 'video' ? ALLOWED_VIDEO_TYPES : ALLOWED_IMAGE_TYPES;
    const ext = allowedMap.get(file.type);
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

    const supabase = getSupabaseAdmin();
    const maxBytes =
      kind === 'video'
        ? supabase
          ? MAX_SUPABASE_VIDEO_BYTES
          : MAX_LOCAL_VIDEO_BYTES
        : MAX_IMAGE_BYTES;

    if (file.size === 0 || file.size > maxBytes) {
      return NextResponse.json(
        {
          error:
            kind === 'video'
              ? supabase
                ? 'Video file must be under 100 MB (use direct upload URL for larger files).'
                : 'Preview video upload limit is 20 MB. Connect Supabase Storage for large files up to 500 MB.'
              : 'Thumbnail image must be under 8 MB.',
        },
        { status: 400 }
      );
    }

    const safeFileName = `${kind}-${Date.now()}-${randomHex(6)}${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    if (supabase) {
      const bucket = kind === 'video' ? 'videos' : 'thumbnails';
      const { error } = await supabase.storage
        .from(bucket)
        .upload(safeFileName, bytes, {
          contentType: file.type,
          upsert: false,
        });

      if (error) {
        console.error('Supabase storage upload error:', error);
        return NextResponse.json(
          {
            error: formatSupabaseErrorMessage(
              error,
              `Unable to upload file to Supabase "${bucket}" bucket. Verify bucket exists and SUPABASE_SERVICE_ROLE_KEY is valid.`
            ),
          },
          { status: 500 }
        );
      }

      const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(safeFileName);
      return NextResponse.json({
        url: pubData.publicUrl,
        filename: safeFileName,
        size: file.size,
        storage: 'supabase',
      });
    }

    // In-memory preview fallback (Cloudflare Workers compatible, zero node:fs)
    const map = getMediaMap();
    if (map.size >= 25) {
      const oldestKey = map.keys().next().value;
      if (oldestKey) map.delete(oldestKey);
    }
    map.set(safeFileName, { data: bytes, contentType: file.type });

    return NextResponse.json({
      url: `/api/media/${safeFileName}`,
      filename: safeFileName,
      size: file.size,
      storage: 'preview',
    });
  } catch {
    return NextResponse.json({ error: 'File upload failed.' }, { status: 500 });
  }
}
