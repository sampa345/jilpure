import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getTagNameBySlug, tagToSlug } from '@/lib/videos';
import { listVideos } from '@/lib/video-store.ts';
import { listCategories } from '@/lib/category-store.ts';
import { VideoListingView } from '@/components/video-listing-view';

export const dynamic = 'force-dynamic';

interface TagPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: TagPageProps): Promise<Metadata> {
  const { slug } = await params;
  const allVideos = await listVideos({ includeDrafts: false });
  const tagName = getTagNameBySlug(slug, allVideos);
  if (!tagName) return { title: 'Tag not found — VidNest' };
  return {
    title: `${tagName} Videos — VidNest`,
    description: `Browse HD videos tagged with ${tagName} on VidNest.`,
  };
}

export default async function TagDetailPage({ params }: TagPageProps) {
  const { slug } = await params;
  const [allVideos, { categories }] = await Promise.all([
    listVideos({ includeDrafts: false }),
    listCategories(),
  ]);
  const tagName = getTagNameBySlug(slug, allVideos);
  if (!tagName) notFound();

  const matching = allVideos.filter((v) =>
    v.tags.some((t) => tagToSlug(t) === slug)
  );

  return (
    <VideoListingView
      title={`Tag: ${tagName}`}
      description={`Showing curated videos tagged with "${tagName}".`}
      videos={matching}
      categories={categories}
      breadcrumbLabel={tagName}
      breadcrumbParent={{ label: 'Tags', href: '/tags' }}
      activeTagSlug={slug}
    />
  );
}
