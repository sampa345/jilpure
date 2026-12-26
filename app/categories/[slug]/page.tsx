import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { CATEGORIES } from '@/lib/videos';
import { listVideos } from '@/lib/video-store.ts';
import { VideoListingView } from '@/components/video-listing-view';

export const dynamic = 'force-dynamic';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const cat = CATEGORIES.find((c) => c.slug === slug);
  if (!cat) return { title: 'Category not found — VidNest' };
  return {
    title: `${cat.name} Videos — VidNest`,
    description: cat.description,
  };
}

export default async function CategoryDetailPage({
  params,
}: CategoryPageProps) {
  const { slug } = await params;
  const cat = CATEGORIES.find((c) => c.slug === slug);
  if (!cat) notFound();

  const allVideos = await listVideos({ includeDrafts: false });
  const matching = allVideos.filter((v) => v.categorySlug === cat.slug);

  return (
    <VideoListingView
      title={cat.name}
      description={cat.description}
      videos={matching}
      breadcrumbLabel={cat.name}
      breadcrumbParent={{ label: 'Categories', href: '/categories' }}
      activeCategorySlug={cat.slug}
    />
  );
}
