'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Eye,
  ThumbsUp,
  ThumbsDown,
  Share2,
  Tag,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
} from 'lucide-react';
import {
  formatViews,
  tagToSlug,
  type VideoItem,
} from '@/lib/videos';
import {
  getSavedVideoIds,
  toggleSavedVideo,
  getVideoVote,
  setVideoVote,
  recordWatchHistory,
  type VoteChoice,
} from '@/lib/storage';
import { openAdDirectLink, pickDownloadDirectLink } from '@/lib/ad-trigger';
import { useAdSettings } from './ad-settings-provider';
import { VideoCard } from './video-card';
import { SmartVideoPlayer } from './player/smart-video-player';

interface VideoWatchClientProps {
  video: VideoItem;
  relatedVideos: VideoItem[];
}

export function VideoWatchClient({
  video,
  relatedVideos,
}: VideoWatchClientProps) {
  const router = useRouter();
  const adSettings = useAdSettings();

  // Engagement state synced with localStorage via useSyncExternalStore
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [visibleRelatedCount, setVisibleRelatedCount] = useState(10);

  const subscribeLocal = (cb: () => void) => {
    window.addEventListener('storage', cb);
    window.addEventListener('vidnest-storage', cb);
    return () => {
      window.removeEventListener('storage', cb);
      window.removeEventListener('vidnest-storage', cb);
    };
  };

  const vote: VoteChoice = useSyncExternalStore(
    subscribeLocal,
    () => getVideoVote(video.id),
    () => null
  );

  const saved: boolean = useSyncExternalStore(
    subscribeLocal,
    () => getSavedVideoIds().includes(video.id),
    () => false
  );

  const [liveViews, setLiveViews] = useState<number>(video.views);

  useEffect(() => {
    recordWatchHistory(video.id);
    window.dispatchEvent(new Event('vidnest-storage'));

    const sessionKey = `vidnest_viewed_${video.id}`;
    try {
      if (window.sessionStorage.getItem(sessionKey)) {
        return;
      }
      window.sessionStorage.setItem(sessionKey, '1');
    } catch {
      // Proceed even if sessionStorage is restricted
    }

    let active = true;
    fetch(`/api/videos/${encodeURIComponent(video.slug)}/view`, {
      method: 'POST',
    })
      .then(async (res) => {
        if (!res.ok || !active) return;
        const data = (await res.json().catch(() => ({}))) as { views?: number };
        if (active && typeof data.views === 'number') {
          setLiveViews(data.views);
        }
      })
      .catch(() => {
        // Ignore transient view tracking errors
      });

    return () => {
      active = false;
    };
  }, [video.id, video.slug]);

  function handleVote(choice: 'like' | 'dislike') {
    const next: VoteChoice = vote === choice ? null : choice;
    setVideoVote(video.id, next);
    window.dispatchEvent(new Event('vidnest-storage'));
  }

  function handleToggleSave() {
    toggleSavedVideo(video.id);
    window.dispatchEvent(new Event('vidnest-storage'));
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const likesCount = video.likes + (vote === 'like' ? 1 : 0);
  const dislikesCount = video.dislikes + (vote === 'dislike' ? 1 : 0);
  const totalVotes = likesCount + dislikesCount;
  const likeRatio = totalVotes > 0 ? Math.round((likesCount / totalVotes) * 100) : 50;

  // Split description safely to render the amber highlighted phrase as a category link
  const descParts =
    video.highlightPhrase && video.description.includes(video.highlightPhrase)
      ? video.description.split(video.highlightPhrase)
      : [video.description];
  const visibleRelated = relatedVideos.slice(0, visibleRelatedCount);
  const hasMoreRelated = visibleRelatedCount < relatedVideos.length;

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-4 pb-8">
      {/* Main Video Player Column (matching spacious 76-80% width in reference) */}
      <div className="max-w-[980px]">
        {/* Reusable Smart Player (Video.js 10 for MP4/HLS, responsive iframe for third-party embeds) */}
        <SmartVideoPlayer
          src={video.videoUrl}
          poster={video.thumbnail}
          title={video.title}
          subtitles={video.subtitles}
        />

        {/* Video Title & Views Block */}
        <div className="bg-[#f7f7f7] px-4 py-3.5 border-b border-[#e5e5e5]">
          <h1 className="text-[19px] sm:text-[21px] font-bold text-[#1a1a1a] leading-snug">
            {video.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#555555] tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#333]">
              <Eye className="w-4 h-4 text-[#666]" />
              {formatViews(Math.max(video.views, liveViews))}
            </span>
            <span>{video.publishedLabel}</span>
            <span>
              By{' '}
              <Link
                href="/authors"
                className="font-semibold text-[#1a1a1a] hover:text-[#b87b07] transition-colors"
              >
                {video.creator}
              </Link>
            </span>
          </div>
        </div>

        {/* Action Bar: Like / Ratio Bar / Dislike | Save & Share */}
        <div className="bg-[#eeeeee] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleVote('like')}
              aria-label="Like video"
              className={`w-9 h-8 rounded-[3px] flex items-center justify-center border transition-colors cursor-pointer ${
                vote === 'like'
                  ? 'bg-[#4c9a2a] border-[#4c9a2a] text-white'
                  : 'bg-white border-[#d6d6d6] text-[#333] hover:border-[#4c9a2a] hover:text-[#4c9a2a]'
              }`}
            >
              <ThumbsUp className="w-4 h-4" />
            </button>

            <div className="w-[116px] flex flex-col items-center">
              <span className="text-[11.5px] font-medium text-[#555555] tabular-nums mb-1">
                {likesCount} / {dislikesCount}
              </span>
              <div className="w-full h-1.5 bg-[#d4d4d4] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#4c9a2a] transition-all duration-200"
                  style={{ width: `${likeRatio}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleVote('dislike')}
              aria-label="Dislike video"
              className={`w-9 h-8 rounded-[3px] flex items-center justify-center border transition-colors cursor-pointer ${
                vote === 'dislike'
                  ? 'bg-[#b33a3a] border-[#b33a3a] text-white'
                  : 'bg-white border-[#d6d6d6] text-[#333] hover:border-[#b33a3a] hover:text-[#b33a3a]'
              }`}
            >
              <ThumbsDown className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => {
                const directLink = pickDownloadDirectLink(adSettings, 0);
                if (directLink) {
                  openAdDirectLink(directLink);
                }
                router.push(`/video/${video.slug}/download`);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download
            </button>

            <button
              type="button"
              onClick={handleToggleSave}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium rounded-[3px] transition-colors cursor-pointer ${
                saved
                  ? 'bg-[#fdf6e7] text-[#b87b07] border border-[#e5c989]'
                  : 'text-[#333333] hover:bg-[#e2e2e2]'
              }`}
            >
              {saved ? (
                <BookmarkCheck className="w-4 h-4" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
              {saved ? 'Saved' : 'Save'}
            </button>

            <button
              type="button"
              onClick={() => setShareOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium text-[#333333] hover:bg-[#e2e2e2] rounded-[3px] transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>

            {shareOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 bg-white border border-[#dcdcdc] shadow-lg rounded-[4px] p-3 z-20">
                <p className="text-[12px] font-semibold text-[#1a1a1a] mb-2">
                  Share this video
                </p>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-[12.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Link copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy video link
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Tags Row */}
        <div className="bg-[#f7f7f7] px-4 py-3.5 mt-3 rounded-[2px] flex flex-wrap items-center gap-2">
          <Link
            href={`/categories/${video.categorySlug}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12.5px] font-medium text-[#2b2b2b] bg-[#e3e3e3] hover:bg-[#d5d5d5] rounded-[3px] transition-colors"
          >
            <Tag className="w-3.5 h-3.5 text-[#555]" />
            {video.category}
          </Link>

          {video.tags.map((tag) => (
            <Link
              key={tag}
              href={`/tags/${tagToSlug(tag)}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12.5px] font-medium text-[#2b2b2b] bg-[#e3e3e3] hover:bg-[#d5d5d5] rounded-[3px] transition-colors"
            >
              <Tag className="w-3.5 h-3.5 text-[#555]" />
              {tag}
            </Link>
          ))}
        </div>

        {/* Description Box */}
        <div className="bg-[#f7f7f7] px-4 py-4 mt-2 rounded-[2px]">
          <p className="text-[14px] leading-[1.65] text-[#2d2d2d]">
            {descParts.length === 2 ? (
              <>
                {descParts[0]}
                <Link
                  href={`/categories/${video.categorySlug}`}
                  className="text-[#b87b07] font-medium hover:underline"
                >
                  {video.highlightPhrase}
                </Link>
                {descParts[1]}
              </>
            ) : (
              video.description
            )}
          </p>
        </div>
      </div>

      {/* Related Videos 5-column Grid (Full Container Width) */}
      <section aria-labelledby="related-heading" className="mt-10">
        <h2
          id="related-heading"
          className="text-[18px] font-bold text-[#1a1a1a] mb-3.5 sr-only"
        >
          Related videos
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-3.5 gap-y-5">
          {visibleRelated.map((item) => (
            <VideoCard key={item.id} video={item} />
          ))}
        </div>

        {hasMoreRelated && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => setVisibleRelatedCount((prev) => prev + 10)}
              className="px-6 py-2.5 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer"
            >
              Show more related videos
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
