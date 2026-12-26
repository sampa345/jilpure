'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  RotateCcw,
  RotateCw,
  Eye,
  ThumbsUp,
  ThumbsDown,
  Share2,
  Tag,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Settings,
} from 'lucide-react';
import {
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
import { VideoCard } from './video-card';

interface VideoWatchClientProps {
  video: VideoItem;
  relatedVideos: VideoItem[];
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function VideoWatchClient({
  video,
  relatedVideos,
}: VideoWatchClientProps) {
  const playerContainerRef = useRef<HTMLDivElement>(null);

  // Playback state (simulated crisp HD stream player)
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [quality, setQuality] = useState<'1080p HD' | '720p' | '480p'>('1080p HD');
  const [speed, setSpeed] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);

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

  useEffect(() => {
    recordWatchHistory(video.id);
    window.dispatchEvent(new Event('vidnest-storage'));
  }, [video.id]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.25 * speed;
        if (next >= video.durationSeconds) {
          setIsPlaying(false);
          return video.durationSeconds;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [isPlaying, speed, video.durationSeconds]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((m) => !m);
      } else if (e.key === 'ArrowRight') {
        setCurrentTime((t) => Math.min(video.durationSeconds, t + 10));
      } else if (e.key === 'ArrowLeft') {
        setCurrentTime((t) => Math.max(0, t - 10));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [video.durationSeconds]);

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  function handleToggleFullscreen() {
    const el = playerContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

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
  const progressPct =
    video.durationSeconds > 0
      ? Math.min(100, (currentTime / video.durationSeconds) * 100)
      : 0;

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
        {/* Interactive Player Container */}
        {video.videoUrl ? (
          <div
            ref={playerContainerRef}
            className="relative aspect-video w-full bg-black overflow-hidden rounded-[2px]"
          >
            <video
              src={video.videoUrl}
              poster={video.thumbnail}
              controls
              playsInline
              className="w-full h-full object-contain bg-black"
            />
          </div>
        ) : (
        <div
          ref={playerContainerRef}
          className="relative aspect-video w-full bg-black overflow-hidden rounded-[2px] group select-none"
        >
          {/* Visual Poster / Animated Playing Frame */}
          <Image
            src={video.thumbnail}
            alt={video.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 980px"
            referrerPolicy="no-referrer"
            className={`object-cover transition-transform duration-[4000ms] ease-linear ${
              isPlaying ? 'scale-105' : 'scale-100'
            }`}
            style={{ objectPosition: video.cropPosition }}
          />

          {/* Subtle gradient scrim for control legibility */}
          <div
            className={`absolute inset-0 transition-opacity duration-200 pointer-events-none ${
              isPlaying
                ? 'bg-gradient-to-t from-black/75 via-transparent to-black/20 opacity-0 group-hover:opacity-100'
                : 'bg-black/25 opacity-100'
            }`}
          />

          {/* Top-left quality pill inside player */}
          <div className="absolute top-3 left-3 px-2 py-0.5 text-[11px] font-semibold text-white bg-black/60 rounded-[2px] pointer-events-none">
            {quality}
          </div>

          {/* Center Large Play Button (matches reference centered circular button) */}
          {!isPlaying && (
            <button
              type="button"
              onClick={() => {
                if (currentTime >= video.durationSeconds) setCurrentTime(0);
                setIsPlaying(true);
              }}
              aria-label="Play video"
              className="absolute inset-0 m-auto w-[72px] h-[72px] rounded-full bg-[#b87b07]/95 hover:bg-[#966305] border-4 border-white shadow-xl flex items-center justify-center transition-transform duration-150 hover:scale-105 cursor-pointer"
            >
              <Play className="w-8 h-8 text-white fill-white ml-1" />
            </button>
          )}

          {/* Click canvas to toggle play/pause when playing */}
          {isPlaying && (
            <button
              type="button"
              onClick={() => setIsPlaying(false)}
              aria-label="Pause video"
              className="absolute inset-0 w-full h-full cursor-pointer"
            />
          )}

          {/* Bottom Control Bar */}
          <div
            className={`absolute bottom-0 inset-x-0 px-3 pb-2.5 pt-6 bg-gradient-to-t from-black/85 to-transparent transition-opacity duration-200 ${
              isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
            }`}
          >
            {/* Scrubber */}
            <div className="relative flex items-center h-3 mb-1.5">
              <input
                type="range"
                min={0}
                max={video.durationSeconds}
                step={1}
                value={currentTime}
                onChange={(e) => setCurrentTime(Number(e.target.value))}
                aria-label="Seek video timeline"
                className="w-full h-1.5 accent-[#b87b07] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between gap-3 text-white text-[12px]">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="hover:text-[#f5c056] transition-colors cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentTime((t) => Math.max(0, t - 10))}
                  aria-label="Rewind 10 seconds"
                  className="hover:text-[#f5c056] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setCurrentTime((t) => Math.min(video.durationSeconds, t + 10))
                  }
                  aria-label="Forward 10 seconds"
                  className="hover:text-[#f5c056] transition-colors cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="hover:text-[#f5c056] transition-colors cursor-pointer"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setVolume(val);
                      setIsMuted(val === 0);
                    }}
                    aria-label="Volume"
                    className="hidden sm:block w-16 h-1 accent-[#b87b07] cursor-pointer"
                  />
                </div>

                <span className="tabular-nums text-[12px] text-white/90 ml-1">
                  {formatSeconds(currentTime)} / {video.duration}
                </span>
              </div>

              <div className="flex items-center gap-2.5 relative">
                <span className="hidden sm:inline text-[11px] text-white/75 tabular-nums">
                  {Math.round(progressPct)}%
                </span>

                <button
                  type="button"
                  onClick={() => setSettingsOpen((o) => !o)}
                  aria-label="Playback settings"
                  className="hover:text-[#f5c056] transition-colors cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-8 bottom-8 w-44 bg-[#1f1f1f]/95 border border-[#444] rounded-[4px] p-2.5 text-[12px] shadow-xl z-20 space-y-2.5">
                    <div>
                      <p className="text-[#a3a3a3] text-[11px] mb-1">Quality</p>
                      <div className="flex gap-1">
                        {(['1080p HD', '720p', '480p'] as const).map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => setQuality(q)}
                            className={`px-1.5 py-0.5 rounded-[2px] text-[11px] cursor-pointer ${
                              quality === q
                                ? 'bg-[#b87b07] text-white'
                                : 'bg-[#333] text-[#ddd] hover:bg-[#444]'
                            }`}
                          >
                            {q.replace(' HD', '')}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-[#a3a3a3] text-[11px] mb-1">Speed</p>
                      <div className="flex gap-1 flex-wrap">
                        {[0.75, 1, 1.25, 1.5, 2].map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => setSpeed(sp)}
                            className={`px-1.5 py-0.5 rounded-[2px] text-[11px] cursor-pointer ${
                              speed === sp
                                ? 'bg-[#b87b07] text-white'
                                : 'bg-[#333] text-[#ddd] hover:bg-[#444]'
                            }`}
                          >
                            {sp}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  className="hover:text-[#f5c056] transition-colors cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Video Title & Views Block */}
        <div className="bg-[#f7f7f7] px-4 py-3.5 border-b border-[#e5e5e5]">
          <h1 className="text-[19px] sm:text-[21px] font-bold text-[#1a1a1a] leading-snug">
            {video.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#555555] tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#333]">
              <Eye className="w-4 h-4 text-[#666]" />
              {video.viewsLabel}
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
