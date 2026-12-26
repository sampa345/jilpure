import { NextResponse } from 'next/server';
import { listVideos } from '@/lib/video-store.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const videos = await listVideos({ includeDrafts: false });
    return NextResponse.json({ videos });
  } catch {
    return NextResponse.json(
      { error: 'Unable to fetch videos.' },
      { status: 500 }
    );
  }
}
