import { HomeFeed } from '@/components/home-feed';
import { listVideos } from '@/lib/video-store.ts';
import { listCategories } from '@/lib/category-store.ts';
import type { SortKey } from '@/lib/videos';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams: Promise<{ sort?: string }>;
}

const VALID_SORTS: SortKey[] = [
  'newest',
  'best',
  'most-viewed',
  'longest',
  'random',
];

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const sortParam = params.sort as SortKey | undefined;
  const initialSort: SortKey =
    sortParam && VALID_SORTS.includes(sortParam) ? sortParam : 'newest';

  const [videos, { categories }] = await Promise.all([
    listVideos({ includeDrafts: false }),
    listCategories(),
  ]);

  return <HomeFeed initialSort={initialSort} videos={videos} categories={categories} />;
}
