'use client';

import React, { useState } from 'react';
import { Film } from 'lucide-react';

interface VideoThumbnailProps {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  fallbackText?: string;
}

export function VideoThumbnail({
  src,
  alt,
  className = 'w-full h-full object-cover',
  style,
  fallbackText,
}: VideoThumbnailProps) {
  const [failedStage, setFailedStage] = useState<{
    source: string;
    stage: 'proxy' | 'broken';
  } | null>(null);

  const trimmed = (src ?? '').trim();
  const isRemote =
    trimmed.startsWith('https://') || trimmed.startsWith('http://');

  const currentStage =
    failedStage && failedStage.source === trimmed ? failedStage.stage : 'direct';

  const resolvedSrc =
    currentStage === 'proxy' && isRemote
      ? `/api/media/thumb?url=${encodeURIComponent(trimmed)}`
      : trimmed;

  if (!trimmed || currentStage === 'broken') {
    return (
      <div className="w-full h-full bg-[#242424] text-white/60 flex flex-col items-center justify-center p-2 text-center select-none">
        <Film className="w-6 h-6 text-white/45" />
        {fallbackText && (
          <span className="mt-1 text-[11px] font-medium text-white/65 line-clamp-1">
            {fallbackText}
          </span>
        )}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      style={style}
      className={className}
      onError={() => {
        if (currentStage === 'direct' && isRemote) {
          setFailedStage({ source: trimmed, stage: 'proxy' });
        } else {
          setFailedStage({ source: trimmed, stage: 'broken' });
        }
      }}
    />
  );
}
