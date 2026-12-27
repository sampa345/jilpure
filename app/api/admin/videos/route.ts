import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth.ts';
import {
  listVideos,
  createVideo,
  getActiveBackend,
} from '@/lib/video-store.ts';
import { createVideoSchema } from '@/lib/video-validation.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const videos = await listVideos({ includeDrafts: true });
    return NextResponse.json({
      videos,
      backend: getActiveBackend(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load video catalog.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const parsed = createVideoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Invalid video details.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const created = await createVideo(parsed.data);
    return NextResponse.json({ video: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to publish video.' },
      { status: 500 }
    );
  }
}
