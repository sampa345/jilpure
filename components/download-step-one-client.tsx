'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Film,
  Loader2,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import type { VideoItem } from '@/lib/videos';
import { openAdDirectLink, pickDownloadDirectLink } from '@/lib/ad-trigger';
import { useAdSettings } from './ad-settings-provider';
import {
  AdsterraBannerSlot,
  AdsterraSponsorCardsGrid,
} from './adsterra-banner-slot';
import { VideoThumbnail } from './video-thumbnail';

interface DownloadStepOneClientProps {
  video: VideoItem;
}

export function DownloadStepOneClient({ video }: DownloadStepOneClientProps) {
  const router = useRouter();
  const adSettings = useAdSettings();
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [boostClicked, setBoostClicked] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  const ready = secondsLeft <= 0 || boostClicked;

  function handleFastBoostClick() {
    const link = pickDownloadDirectLink(adSettings, 1);
    if (link) {
      openAdDirectLink(link);
    }
    setBoostClicked(true);
    setSecondsLeft(0);
  }

  function handleContinueToStepTwo() {
    if (!ready) return;
    const link = pickDownloadDirectLink(adSettings, 2);
    if (link) {
      openAdDirectLink(link);
    }
    router.push(`/video/${video.slug}/download/ready?verified=1`);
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
          className="hover:text-[#b87b07] transition-colors truncate max-w-[260px]"
        >
          {video.title}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#999]" />
        <span className="text-[#1a1a1a] font-medium">Download (Step 1 of 2)</span>
      </nav>

      {/* Step Progress Header */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-bold bg-[#b87b07] text-white rounded-[3px]">
            Step 1 of 2
          </span>
          <span className="text-[14px] font-bold text-[#1a1a1a]">
            Preparing Your Video Download
          </span>
        </div>
        <div className="flex items-center gap-2 text-[12px] text-[#666666]">
          <span className="font-semibold text-[#b87b07]">1. Verify Server</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span>2. Get Download Link</span>
        </div>
      </div>

      {/* Top Banner + Direct Link Slot */}
      <AdsterraBannerSlot slot="top" slotOffset={1} />

      {/* Video Summary + Gate Card */}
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
              {video.duration}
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
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[12.5px] text-[#555555]">
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#777]" />
                Duration: <strong className="text-[#1a1a1a]">{video.duration}</strong>
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-[#2f6e17] font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-[#4c9a2a]" />
                Safe Verified File
              </span>
            </div>
          </div>
        </div>

        {/* Step 1 Verification Action Box */}
        <div className="p-5 sm:p-7 text-center space-y-4">
          {!ready ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#fdf6e7] border border-[#ebd39d] text-[#8a5d05] rounded-[4px] text-[13.5px] font-semibold tabular-nums">
              <Loader2 className="w-4 h-4 animate-spin text-[#b87b07]" />
              Checking available download servers... {secondsLeft}s
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#eef8ea] border border-[#c3e2b7] text-[#2f6e17] rounded-[4px] text-[13.5px] font-semibold">
              <CheckCircle2 className="w-4 h-4 text-[#4c9a2a]" />
              Server Check Complete — Proceed to Step 2
            </div>
          )}

          <p className="text-[13.5px] text-[#555555] max-w-[560px] mx-auto">
            Complete Step 1 below to generate your automatic high-speed video download link on the next page.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            {!ready && (
              <button
                type="button"
                onClick={handleFastBoostClick}
                className="w-full sm:w-auto h-[44px] px-5 inline-flex items-center justify-center gap-2 text-[13.5px] font-semibold bg-[#222222] hover:bg-[#111111] text-white rounded-[3px] transition-colors cursor-pointer"
              >
                <Zap className="w-4 h-4 text-[#f5b429]" />
                Fast Verify Now (Skip Wait)
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </button>
            )}

            <button
              type="button"
              disabled={!ready}
              onClick={handleContinueToStepTwo}
              className={`w-full sm:w-auto h-[44px] px-6 inline-flex items-center justify-center gap-2 text-[14px] font-bold rounded-[3px] transition-colors ${
                ready
                  ? 'bg-[#b87b07] hover:bg-[#966305] text-white cursor-pointer'
                  : 'bg-[#e5e5e5] text-[#888888] cursor-not-allowed'
              }`}
            >
              <Download className="w-4 h-4" />
              Continue to Step 2 (Download Page)
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Sponsor Direct Link Cards Grid */}
      <AdsterraSponsorCardsGrid startSlot={1} />

      {/* Mid Banner + Direct Link Slot */}
      <AdsterraBannerSlot slot="mid" slotOffset={2} />

      <div className="mt-4 text-center">
        <Link
          href={`/video/${video.slug}`}
          className="text-[13px] font-medium text-[#666666] hover:text-[#b87b07] hover:underline"
        >
          &larr; Back to video player
        </Link>
      </div>
    </div>
  );
}
