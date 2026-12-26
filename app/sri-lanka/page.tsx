import type { Metadata } from 'next';
import { listVideos } from '@/lib/video-store.ts';
import { VideoListingView } from '@/components/video-listing-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sri Lanka Videos — VidNest',
  description:
    'Watch HD videos from Sri Lanka featuring misty tea hills, highland sunrises, coastal drives, and local stories.',
};

export default async function SriLankaPage() {
  const allVideos = await listVideos({ includeDrafts: false });
  const sriLankaVideos = allVideos.filter((v) => v.region === 'sri-lanka');
  return (
    <VideoListingView
      title="Sri Lanka"
      description="Explore highland tea plantations, misty morning sunrises, slow-cinema valleys, and scenic island journeys filmed across Sri Lanka."
      videos={sriLankaVideos}
      initialSort="newest"
      breadcrumbLabel="Sri Lanka"
    />
  );
}
