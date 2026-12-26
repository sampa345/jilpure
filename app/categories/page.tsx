import type { Metadata } from 'next';
import { listVideos } from '@/lib/video-store.ts';
import { CategoriesDirectory } from '@/components/categories-directory';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Categories — VidNest',
  description: 'Browse all curated video categories on VidNest.',
};

export default async function CategoriesPage() {
  const videos = await listVideos({ includeDrafts: false });
  return <CategoriesDirectory videos={videos} />;
}
