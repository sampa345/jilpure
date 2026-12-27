import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth.ts';
import { bulkUpdateVideos } from '@/lib/video-store.ts';
import { bulkActionSchema } from '@/lib/video-validation.ts';

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const parsed = bulkActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid bulk action.' },
        { status: 400 }
      );
    }

    const affected = await bulkUpdateVideos(parsed.data.ids, parsed.data.action);
    return NextResponse.json({ affected, action: parsed.data.action });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to complete bulk operation.',
      },
      { status: 500 }
    );
  }
}
