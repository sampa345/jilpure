import Link from 'next/link';
import Image from 'next/image';
import { Eye, ThumbsUp } from 'lucide-react';
import type { VideoItem } from '@/lib/videos';

interface VideoCardProps {
  video: VideoItem;
}

export function VideoCard({ video }: VideoCardProps) {
  return (
    <article className="group flex flex-col">
      <Link
        href={`/video/${video.slug}`}
        className="block relative aspect-video w-full overflow-hidden rounded-[3px] bg-[#e5e5e5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b87b07]"
      >
        {video.splitFrames ? (
          <div className="grid grid-cols-3 h-full w-full gap-[1px] bg-black/20">
            {video.splitFrames.map((src, i) => (
              <div key={i} className="relative h-full w-full overflow-hidden">
                <Image
                  src={src}
                  alt={i === 1 ? video.title : ''}
                  fill
                  sizes="(max-width: 640px) 20vw, (max-width: 1024px) 12vw, 9vw"
                  referrerPolicy="no-referrer"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  style={{
                    objectPosition:
                      i === 0 ? 'left center' : i === 1 ? 'center center' : 'right center',
                  }}
                />
              </div>
            ))}
          </div>
        ) : (
          <Image
            src={video.thumbnail}
            alt={video.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            referrerPolicy="no-referrer"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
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
        <Link href={`/video/${video.slug}`}>{video.title}</Link>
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
