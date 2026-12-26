import type { Metadata } from 'next';
import { SearchResultsClient } from '@/components/search-results-client';

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export const metadata: Metadata = {
  title: 'Search Videos — VidNest',
  description: 'Search HD travel films, cooking guides, music sessions, and documentaries.',
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  return <SearchResultsClient initialQuery={params.q ?? ''} />;
}
