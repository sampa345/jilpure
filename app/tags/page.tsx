import type { Metadata } from 'next';
import { listVideos } from '@/lib/video-store.ts';
import { TagsDirectory } from '@/components/tags-directory';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'All Tags — VidNest',
  description: 'Explore every topic tag across VidNest.',
};

export default async function TagsPage() {
  const videos = await listVideos({ includeDrafts: false });
  return <TagsDirectory videos={videos} />;
}
