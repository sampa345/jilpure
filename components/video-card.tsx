'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, ThumbsUp } from 'lucide-react';
import type { VideoItem } from '@/lib/videos';
import { useAdSettings } from './ad-settings-provider';
import { VideoThumbnail } from './video-thumbnail';

interface VideoCardProps {
  video: VideoItem;
}

export function VideoCard({ video }: VideoCardProps) {
  const router = useRouter();
  const { adsterraDirectLink, adsterraEnabled } = useAdSettings();

  function handleCardClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (
      !adsterraEnabled ||
      !adsterraDirectLink ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }

    e.preventDefault();
    // 1. Navigate current tab to the video page first
    router.push(`/video/${video.slug}`);

    // 2. Open Adsterra Direct Link in a new tab synchronously within the user gesture
    const anchor = document.createElement('a');
    anchor.href = adsterraDirectLink;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  return (
    <article className="group flex flex-col">
      <Link
        href={`/video/${video.slug}`}
        onClick={handleCardClick}
        className="block relative aspect-video w-full overflow-hidden rounded-[3px] bg-[#242424] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b87b07]"
      >
        {video.splitFrames ? (
          <div className="grid grid-cols-3 h-full w-full gap-[1px] bg-black/20">
            {video.splitFrames.map((src, i) => (
              <div key={i} className="relative h-full w-full overflow-hidden">
                <VideoThumbnail
                  src={src}
                  alt={i === 1 ? video.title : ''}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  style={{
                    objectPosition:
                      i === 0 ? 'left center' : i === 1 ? 'center center' : 'right center',
                  }}
                />
              </div>
            ))}
          </div>
        ) : (
          <VideoThumbnail
            src={video.thumbnail}
            alt={video.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
            style={{ objectPosition: video.cropPosition }}
          />
        )}

        {/* Top-right HD badge */}
        {video.isHD && (
          <span className="absolute top-1.5 right-1.5 px-1.5 py-[1px] text-[10px] font-extrabold italic tracking-tight text-white bg-black/70 rounded-[2px] leading-tight z-10">
            HD
          </span>
        )}

        {/* Bottom-left duration badge */}
        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-[2px] text-[11px] font-medium text-white bg-black/75 rounded-[2px] leading-none tabular-nums z-10">
          {video.duration}
        </span>

        {/* Subtle hover scrim */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors duration-200 pointer-events-none" />
      </Link>

      <h3 className="mt-1.5 text-[13px] font-semibold leading-[1.35] text-[#1a1a1a] group-hover:text-[#b87b07] transition-colors line-clamp-2 min-h-[35px]">
        <Link href={`/video/${video.slug}`} onClick={handleCardClick}>
          {video.title}
        </Link>
      </h3>

      <div className="mt-1 flex items-center gap-3 text-[11.5px] text-[#666666] tabular-nums">
        <span className="inline-flex items-center gap-1">
          <Eye className="w-3.5 h-3.5 text-[#777777]" />
          {video.viewsLabel}
        </span>
        <span className="inline-flex items-center gap-1 text-[#4c9a2a] font-medium">
          <ThumbsUp className="w-3 h-3 fill-[#4c9a2a] text-[#4c9a2a]" />
          {video.rating}%
        </span>
      </div>
    </article>
  );
}
