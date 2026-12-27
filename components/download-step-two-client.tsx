'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Film,
  HardDrive,
  LockOpen,
  Loader2,
  Server,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import type { VideoItem } from '@/lib/videos';
import type { ResolvedDownloadInfo } from '@/lib/doodstream-api';
import { openAdDirectLink, pickDownloadDirectLink } from '@/lib/ad-trigger';
import { useAdSettings } from './ad-settings-provider';
import {
  AdsterraBannerSlot,
  AdsterraSponsorCardsGrid,
} from './adsterra-banner-slot';
import { VideoThumbnail } from './video-thumbnail';
import { VideoCard } from './video-card';

interface DownloadStepTwoClientProps {
  video: VideoItem;
  relatedVideos: VideoItem[];
}

export function DownloadStepTwoClient({
  video,
  relatedVideos,
}: DownloadStepTwoClientProps) {
  const adSettings = useAdSettings();

  const [resolving, setResolving] = useState(true);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [downloadInfo, setDownloadInfo] = useState<ResolvedDownloadInfo | null>(
    null
  );

  const [unlocking, setUnlocking] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/videos/${encodeURIComponent(video.slug)}/download`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as Partial<
          ResolvedDownloadInfo
        > & { error?: string };
        if (!active) return;
        if (!res.ok || !data.downloadUrl) {
          setResolveError(
            data.error ?? 'Download link could not be generated for this video.'
          );
          return;
        }
        setDownloadInfo(data as ResolvedDownloadInfo);
      })
      .catch(() => {
        if (active) {
          setResolveError('Network error while contacting download server.');
        }
      })
      .finally(() => {
        if (active) setResolving(false);
      });

    return () => {
      active = false;
    };
  }, [video.slug]);

  function handleUnlockClick() {
    const link = pickDownloadDirectLink(adSettings, 3);
    if (link) {
      openAdDirectLink(link);
    }
    setUnlocking(true);
    window.setTimeout(() => {
      setUnlocking(false);
      setUnlocked(true);
    }, 1500);
  }

  function handleStartDownload(slotIndex: number) {
    if (!downloadInfo?.downloadUrl) return;
    const directLink = pickDownloadDirectLink(adSettings, slotIndex);
    if (directLink) {
      openAdDirectLink(directLink);
    }

    const targetUrl = downloadInfo.downloadUrl;
    if (downloadInfo.mode === 'direct-mp4') {
      const a = document.createElement('a');
      a.href = targetUrl;
      a.download = `${video.slug || 'video'}.mp4`;
      a.rel = 'noopener noreferrer';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    window.setTimeout(() => {
      window.location.assign(targetUrl);
    }, 250);
  }

  return (
    <div className="max-w-[980px] mx-auto px-4 lg:px-6 pt-5 pb-12">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#666666] mb-4"
      >
        <Link href="/" className="hover:text-[#b87b07] transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#999]" />
        <Link
          href={`/video/${video.slug}`}
          className="hover:text-[#b87b07] transition-colors truncate max-w-[240px]"
        >
          {video.title}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#999]" />
        <Link
          href={`/video/${video.slug}/download`}
          className="hover:text-[#b87b07] transition-colors"
        >
          Download
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#999]" />
        <span className="text-[#1a1a1a] font-medium">Final Link (Step 2 of 2)</span>
      </nav>

      {/* Step Progress Header */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-bold bg-[#2f6e17] text-white rounded-[3px]">
            Step 2 of 2
          </span>
          <span className="text-[14px] font-bold text-[#1a1a1a]">
            Your Download Link is Ready
          </span>
        </div>
        <div className="flex items-center gap-2 text-[12px] text-[#666666]">
          <span className="text-[#4c9a2a] font-semibold">1. Verify Server ✓</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-semibold text-[#b87b07]">2. Get Download Link</span>
        </div>
      </div>

      {/* Top Banner + Direct Link Slot */}
      <AdsterraBannerSlot slot="top" slotOffset={3} />

      {/* Main Download Panel */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] overflow-hidden">
        <div className="p-4 sm:p-5 bg-[#fafafa] border-b border-[#ececec] flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-full sm:w-44 aspect-video rounded-[3px] overflow-hidden bg-[#1e1e1e] shrink-0 relative">
            <VideoThumbnail
              src={video.thumbnail}
              alt={video.title}
              className="w-full h-full object-cover"
            />
            {video.isHD && (
              <span className="absolute top-1.5 right-1.5 px-1.5 py-[1px] text-[10px] font-extrabold italic text-white bg-black/75 rounded-[2px]">
                HD
              </span>
            )}
            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-[2px] text-[11px] font-medium text-white bg-black/75 rounded-[2px] tabular-nums">
              {downloadInfo?.durationFormatted ?? video.duration}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#b87b07] mb-1">
              <Film className="w-3.5 h-3.5" />
              {video.category}
            </span>
            <h1 className="text-[17px] sm:text-[19px] font-bold text-[#1a1a1a] leading-snug">
              {video.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#555555]">
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#777]" />
                {downloadInfo?.durationFormatted ?? video.duration}
              </span>
              {downloadInfo?.fileSizeLabel && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <HardDrive className="w-3.5 h-3.5 text-[#777]" />
                  Size: <strong className="text-[#1a1a1a]">{downloadInfo.fileSizeLabel}</strong>
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Server className="w-3.5 h-3.5 text-[#777]" />
                {downloadInfo?.providerLabel ?? 'Cloud Server'}
              </span>
              {downloadInfo?.doodApiVerified && (
                <span className="inline-flex items-center gap-1 text-[#2f6e17] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#4c9a2a]" />
                  API Verified
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-8 text-center space-y-5">
          {resolving ? (
            <div className="py-6 text-[13.5px] text-[#555]">
              <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2.5 text-[#b87b07]" />
              Fetching live download link from cloud server...
            </div>
          ) : resolveError || !downloadInfo?.downloadUrl ? (
            <div className="max-w-[520px] mx-auto px-4 py-4 bg-[#fdf2f2] border border-[#f5c2c2] text-[#9b2c2c] rounded-[4px] text-[13.5px] space-y-2">
              <p className="font-bold flex items-center justify-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                Download Link Unavailable
              </p>
              <p>{resolveError ?? 'This video does not have a downloadable source yet.'}</p>
            </div>
          ) : !unlocked ? (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#fdf6e7] border border-[#ebd39d] text-[#8a5d05] rounded-[4px] text-[12.5px] font-semibold">
                <CheckCircle2 className="w-4 h-4 text-[#b87b07]" />
                File Ready — Click below to unlock your final download link
              </div>

              <div>
                <button
                  type="button"
                  disabled={unlocking}
                  onClick={handleUnlockClick}
                  className="h-[48px] px-7 inline-flex items-center justify-center gap-2.5 text-[15px] font-bold bg-[#b87b07] hover:bg-[#966305] disabled:opacity-70 text-white rounded-[4px] transition-colors cursor-pointer shadow-sm"
                >
                  {unlocking ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Generating Final Link...
                    </>
                  ) : (
                    <>
                      <LockOpen className="w-5 h-5" />
                      Unlock Final Download Link
                    </>
                  )}
                </button>
              </div>
              <p className="text-[12px] text-[#666666]">
                A sponsor link may open in a new tab to support free high-speed downloads.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#eef8ea] border border-[#c3e2b7] text-[#2f6e17] rounded-[4px] text-[13px] font-semibold">
                <CheckCircle2 className="w-4 h-4 text-[#4c9a2a]" />
                Unlocked! Select your download option below
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleStartDownload(4)}
                  className="w-full sm:w-auto h-[48px] px-7 inline-flex items-center justify-center gap-2 text-[15px] font-bold bg-[#2f6e17] hover:bg-[#245611] text-white rounded-[4px] transition-colors cursor-pointer shadow-sm"
                >
                  <Download className="w-5 h-5" />
                  Download Video Now ({video.isHD ? 'HD' : 'MP4'})
                </button>

                <button
                  type="button"
                  onClick={() => handleStartDownload(5)}
                  className="w-full sm:w-auto h-[48px] px-5 inline-flex items-center justify-center gap-2 text-[13.5px] font-bold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[4px] transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                  Mirror Server #2 (Fast)
                </button>
              </div>

              <p className="text-[12px] text-[#666666]">
                If the download doesn&apos;t open automatically,{' '}
                <a
                  href={downloadInfo.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#b87b07] font-semibold hover:underline"
                >
                  click here to open the direct file link
                </a>
                .
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Sponsor Direct Link Cards Grid */}
      <AdsterraSponsorCardsGrid startSlot={4} />

      {/* Mid Banner + Direct Link Slot */}
      <AdsterraBannerSlot slot="mid" slotOffset={5} />

      <div className="mt-4 text-center">
        <Link
          href={`/video/${video.slug}`}
          className="text-[13px] font-medium text-[#666666] hover:text-[#b87b07] hover:underline"
        >
          &larr; Back to video watch page
        </Link>
      </div>

      {/* Related Videos */}
      {relatedVideos.length > 0 && (
        <section className="mt-10 pt-6 border-t border-[#efefef]">
          <h2 className="text-[18px] font-bold text-[#1a1a1a] mb-4">
            More Videos You May Like
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-3.5 gap-y-5">
            {relatedVideos.slice(0, 10).map((rel) => (
              <VideoCard key={rel.id} video={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
