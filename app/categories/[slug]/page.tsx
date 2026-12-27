import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { listVideos } from '@/lib/video-store.ts';
import { listCategories } from '@/lib/category-store.ts';
import { VideoListingView } from '@/components/video-listing-view';

export const dynamic = 'force-dynamic';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { categories } = await listCategories();
  const cat = categories.find((c) => c.slug === slug);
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
  const [{ categories }, allVideos] = await Promise.all([
    listCategories(),
    listVideos({ includeDrafts: false }),
  ]);

  const cat = categories.find((c) => c.slug === slug);
  const matching = allVideos.filter((v) => v.categorySlug === slug);

  if (!cat && matching.length === 0) notFound();

  const displayName = cat?.name ?? matching[0].category;
  const displayDesc =
    cat?.description ?? `Videos filed under ${displayName} on VidNest.`;

  return (
    <VideoListingView
      title={displayName}
      description={displayDesc}
      videos={matching}
      categories={categories}
      breadcrumbLabel={displayName}
      breadcrumbParent={{ label: 'Categories', href: '/categories' }}
      activeCategorySlug={slug}
    />
  );
}
