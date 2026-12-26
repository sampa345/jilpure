import type { Metadata } from 'next';
import { listVideos } from '@/lib/video-store.ts';
import { VideoListingView } from '@/components/video-listing-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'India Videos — VidNest',
  description:
    'Watch HD videos from India featuring coastal highways, evening street food cooking, music sessions, and travel films.',
};

export default async function IndiaPage() {
  const allVideos = await listVideos({ includeDrafts: false });
  const indiaVideos = allVideos.filter((v) => v.region === 'india');
  return (
    <VideoListingView
      title="India"
      description="Discover vibrant evening street food kitchens, golden-hour coastal drives, studio filmmaking guides, and stories from across India."
      videos={indiaVideos}
      initialSort="most-viewed"
      breadcrumbLabel="India"
    />
  );
}
