import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  getVideoBySlugFromStore,
  listVideos,
} from '@/lib/video-store.ts';
import { VideoWatchClient } from '@/components/video-watch-client';

export const dynamic = 'force-dynamic';

interface VideoPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: VideoPageProps): Promise<Metadata> {
  const { slug } = await params;
  const video = await getVideoBySlugFromStore(slug);
  if (!video) return { title: 'Video not found — VidNest' };
  return {
    title: `${video.title} — VidNest`,
    description: video.description,
  };
}

export default async function VideoPage({ params }: VideoPageProps) {
  const { slug } = await params;
  const video = await getVideoBySlugFromStore(slug);
  if (!video) notFound();

  const allVideos = await listVideos({ includeDrafts: false });
  const relatedVideos = allVideos
    .filter((v) => v.id !== video.id)
    .map((candidate) => {
      let score = 0;
      if (candidate.categorySlug === video.categorySlug) score += 4;
      if (candidate.region && candidate.region === video.region) score += 3;
      if (candidate.creatorSlug === video.creatorSlug) score += 2;
      for (const t of candidate.tags) {
        if (video.tags.includes(t)) score += 1;
      }
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score || b.candidate.views - a.candidate.views)
    .slice(0, 20)
    .map((item) => item.candidate);

  return <VideoWatchClient video={video} relatedVideos={relatedVideos} />;
}
