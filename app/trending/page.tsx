import type { Metadata } from 'next';
import { listVideos } from '@/lib/video-store.ts';
import { listCategories } from '@/lib/category-store.ts';
import { VideoListingView } from '@/components/video-listing-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Trending Videos — VidNest',
  description: 'Most-watched and fastest-rising HD videos on VidNest right now.',
};

export default async function TrendingPage() {
  const [allVideos, { categories }] = await Promise.all([
    listVideos({ includeDrafts: false }),
    listCategories(),
  ]);
  const trending = allVideos.filter((v) => v.trending || v.views > 60000);
  const display = trending.length > 0 ? trending : allVideos;
  return (
    <VideoListingView
      title="Trending Videos"
      description="The most-watched creator releases, coastal drives, and culinary stories gaining attention this week."
      videos={display}
      categories={categories}
      initialSort="most-viewed"
      breadcrumbLabel="Trending"
    />
  );
}
