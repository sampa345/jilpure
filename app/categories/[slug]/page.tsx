import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { CATEGORIES, VIDEOS } from '@/lib/videos';
import { VideoListingView } from '@/components/video-listing-view';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return CATEGORIES.map((c) => ({ slug: c.slug }));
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

  const matching = VIDEOS.filter((v) => v.categorySlug === cat.slug);
  // If a secondary category has fewer direct matches, include tag matches gracefully
  const displayVideos =
    matching.length > 0
      ? matching
      : VIDEOS.filter((v) =>
          v.tags.some((t) => t.toLowerCase().includes(cat.name.toLowerCase().split(' ')[0]))
        );

  return (
    <VideoListingView
      title={cat.name}
      description={cat.description}
      videos={displayVideos}
      breadcrumbLabel={cat.name}
      breadcrumbParent={{ label: 'Categories', href: '/categories' }}
      activeCategorySlug={cat.slug}
    />
  );
}
