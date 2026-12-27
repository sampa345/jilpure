import type { Metadata } from 'next';
import { listVideos } from '@/lib/video-store.ts';
import { listCategories } from '@/lib/category-store.ts';
import { SearchResultsClient } from '@/components/search-results-client';

export const dynamic = 'force-dynamic';

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export const metadata: Metadata = {
  title: 'Search Videos — VidNest',
  description: 'Search HD travel films, cooking guides, music sessions, and documentaries.',
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const [videos, { categories }] = await Promise.all([
    listVideos({ includeDrafts: false }),
    listCategories(),
  ]);
  return (
    <SearchResultsClient
      initialQuery={params.q ?? ''}
      videos={videos}
      categories={categories}
    />
  );
}
