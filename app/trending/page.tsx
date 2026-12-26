import type { Metadata } from 'next';
import { VIDEOS } from '@/lib/videos';
import { VideoListingView } from '@/components/video-listing-view';

export const metadata: Metadata = {
  title: 'Trending Videos — VidNest',
  description: 'Most-watched and fastest-rising HD videos on VidNest right now.',
};

export default function TrendingPage() {
  const trending = VIDEOS.filter((v) => v.trending || v.views > 60000);
  return (
    <VideoListingView
      title="Trending Videos"
      description="The most-watched creator releases, coastal drives, and culinary stories gaining attention this week."
      videos={trending}
      initialSort="most-viewed"
      breadcrumbLabel="Trending"
    />
  );
}
