import type { Metadata } from 'next';
import { listVideos } from '@/lib/video-store.ts';
import { SavedLibraryClient } from '@/components/saved-library-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Saved & Watch History — VidNest',
  description: 'Your saved videos and recent watch history on VidNest.',
};

export default async function SavedPage() {
  const videos = await listVideos({ includeDrafts: false });
  return <SavedLibraryClient videos={videos} />;
}
