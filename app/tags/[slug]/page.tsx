import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  VIDEOS,
  getAllTags,
  getTagNameBySlug,
  tagToSlug,
} from '@/lib/videos';
import { VideoListingView } from '@/components/video-listing-view';

interface TagPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllTags().map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({
  params,
}: TagPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tagName = getTagNameBySlug(slug);
  if (!tagName) return { title: 'Tag not found — VidNest' };
  return {
    title: `${tagName} Videos — VidNest`,
    description: `Browse HD videos tagged with ${tagName} on VidNest.`,
  };
}

export default async function TagDetailPage({ params }: TagPageProps) {
  const { slug } = await params;
  const tagName = getTagNameBySlug(slug);
  if (!tagName) notFound();

  const matching = VIDEOS.filter((v) =>
    v.tags.some((t) => tagToSlug(t) === slug)
  );

  return (
    <VideoListingView
      title={`Tag: ${tagName}`}
      description={`Showing curated videos tagged with "${tagName}".`}
      videos={matching}
      breadcrumbLabel={tagName}
      breadcrumbParent={{ label: 'Tags', href: '/tags' }}
      activeTagSlug={slug}
    />
  );
}
