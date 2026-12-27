import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getVideoBySlugFromStore } from '@/lib/video-store.ts';
import { DownloadStepOneClient } from '@/components/download-step-one-client';

export const dynamic = 'force-dynamic';

interface DownloadPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: DownloadPageProps): Promise<Metadata> {
  const { slug } = await params;
  const video = await getVideoBySlugFromStore(slug);
  if (!video) return { title: 'Download Video — VidNest' };
  return {
    title: `Download ${video.title} (Step 1) — VidNest`,
    description: `Prepare high-speed download link for ${video.title}.`,
  };
}

export default async function VideoDownloadStepOnePage({
  params,
}: DownloadPageProps) {
  const { slug } = await params;
  const video = await getVideoBySlugFromStore(slug);
  if (!video) notFound();

  return <DownloadStepOneClient video={video} />;
}
