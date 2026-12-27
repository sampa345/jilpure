import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth.ts';
import { updateVideo, deleteVideo } from '@/lib/video-store.ts';
import { updateVideoSchema } from '@/lib/video-validation.ts';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const { id } = await context.params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: 'Invalid video id.' }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updateVideoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid update payload.' },
        { status: 400 }
      );
    }

    const updated = await updateVideo(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: 'Video not found.' }, { status: 404 });
    }

    return NextResponse.json({ video: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to update video.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const { id } = await context.params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: 'Invalid video id.' }, { status: 400 });
    }

    const deleted = await deleteVideo(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Video not found.' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to delete video.' },
      { status: 500 }
    );
  }
}
