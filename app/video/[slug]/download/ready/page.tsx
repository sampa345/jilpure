import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getVideoBySlugFromStore, listVideos } from '@/lib/video-store.ts';
import { DownloadStepTwoClient } from '@/components/download-step-two-client';

export const dynamic = 'force-dynamic';

interface ReadyPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ verified?: string }>;
}

export async function generateMetadata({
  params,
}: ReadyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const video = await getVideoBySlugFromStore(slug);
  if (!video) return { title: 'Download Video — VidNest' };
  return {
    title: `Download ${video.title} (Ready) — VidNest`,
    description: `Final download link ready for ${video.title}.`,
  };
}

export default async function VideoDownloadStepTwoPage({
  params,
  searchParams,
}: ReadyPageProps) {
  const [{ slug }, { verified }] = await Promise.all([params, searchParams]);
  if (verified !== '1') {
    redirect(`/video/${slug}/download`);
  }

  const video = await getVideoBySlugFromStore(slug);
  if (!video) notFound();

  const allVideos = await listVideos({ includeDrafts: false });
  const relatedVideos = allVideos
    .filter((v) => v.id !== video.id)
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  return <DownloadStepTwoClient video={video} relatedVideos={relatedVideos} />;
}
