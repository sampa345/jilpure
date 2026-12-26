'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  resolveVideoSource,
  type SubtitleTrack,
} from '@/lib/video-providers';
import { EmbedIframePlayer } from './embed-iframe-player';
import {
  PlayerErrorState,
  PlayerLazyTrigger,
  PlayerSkeleton,
  PlayerUnavailableState,
} from './player-state-overlay';

export interface SmartVideoPlayerProps {
  src?: string | null;
  poster?: string;
  title: string;
  subtitles?: SubtitleTrack[];
  /** When true, shows the poster + play trigger and mounts the player on click. */
  lazy?: boolean;
  className?: string;
}

const LazyVideoJsPlayer = dynamic(() => import('./videojs-player-inner'), {
  ssr: false,
  loading: () => <PlayerSkeleton title="Loading video player" />,
});

export function SmartVideoPlayer({
  src,
  poster,
  title,
  subtitles,
  lazy = false,
  className,
}: SmartVideoPlayerProps) {
  const [activated, setActivated] = useState(!lazy);

  const resolved = useMemo(() => resolveVideoSource(src), [src]);

  if (resolved.type === 'unavailable') {
    return (
      <div className={className}>
        <PlayerUnavailableState
          poster={poster}
          title={title}
          reason={resolved.reason}
        />
      </div>
    );
  }

  if (resolved.type === 'invalid') {
    return (
      <div className={className}>
        <PlayerErrorState
          poster={poster}
          title={title}
          message={resolved.reason}
        />
      </div>
    );
  }

  if (!activated) {
    return (
      <div className={className}>
        <PlayerLazyTrigger
          poster={poster}
          title={title}
          label={resolved.label}
          onActivate={() => setActivated(true)}
        />
      </div>
    );
  }

  if (resolved.type === 'iframe') {
    return (
      <EmbedIframePlayer
        key={resolved.src}
        src={resolved.src}
        providerName={resolved.providerName}
        title={title}
        poster={poster}
        className={className}
      />
    );
  }

  return (
    <LazyVideoJsPlayer
      src={resolved.src}
      sourceType={resolved.type}
      mimeType={resolved.mimeType}
      poster={poster}
      title={title}
      subtitles={subtitles}
      className={className}
    />
  );
}
