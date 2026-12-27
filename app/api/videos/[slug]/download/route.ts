import { NextResponse, type NextRequest } from 'next/server';
import { getVideoBySlugFromStore } from '@/lib/video-store.ts';
import { resolveDoodDownloadInfo } from '@/lib/doodstream-api.ts';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const video = await getVideoBySlugFromStore(slug);
    if (!video || (video.status && video.status !== 'published')) {
      return NextResponse.json(
        { error: 'Video not found.' },
        { status: 404 }
      );
    }

    const resolved = await resolveDoodDownloadInfo({
      embedUrl: video.embedUrl,
      videoUrl: video.videoUrl,
      durationFormatted: video.durationFormatted ?? video.duration,
      duration: video.duration,
    });

    if (resolved.mode === 'unavailable' || !resolved.downloadUrl) {
      return NextResponse.json(
        { error: resolved.reason ?? 'Download link unavailable for this video.' },
        { status: 404 }
      );
    }

    return NextResponse.json(resolved, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to resolve video download link right now.' },
      { status: 500 }
    );
  }
}
