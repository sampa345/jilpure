import { NextResponse, type NextRequest } from 'next/server';
import { incrementVideoView } from '@/lib/video-store.ts';

export const dynamic = 'force-dynamic';

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const cleanSlug = decodeURIComponent(slug || '').trim();
    if (!cleanSlug || cleanSlug.length > 200) {
      return NextResponse.json({ error: 'Invalid video slug.' }, { status: 400 });
    }

    const result = await incrementVideoView(cleanSlug);
    if (!result) {
      return NextResponse.json({ error: 'Video not found.' }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      views: result.views,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to record video view.' },
      { status: 500 }
    );
  }
}
