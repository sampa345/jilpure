'use client';

import React, { useState, type ComponentProps } from 'react';
import '@videojs/react/video/skin.css';
import { Video, VideoPlayer, VideoSkin } from '@videojs/react/video';
import { HlsJsVideo } from '@videojs/react/media/hlsjs-video';
import type { SubtitleTrack } from '@/lib/video-providers';
import { sanitizeSubtitleTracks } from '@/lib/video-providers';
import { PlayerErrorState } from './player-state-overlay';

export interface VideoJsPlayerInnerProps {
  src: string;
  sourceType: 'mp4' | 'hls';
  mimeType: string;
  poster?: string;
  title: string;
  subtitles?: SubtitleTrack[];
  className?: string;
}

const DEFAULT_PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export default function VideoJsPlayerInner({
  src,
  sourceType,
  mimeType,
  poster,
  title,
  subtitles,
  className,
}: VideoJsPlayerInnerProps) {
  const [attempt, setAttempt] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const safeTracks = sanitizeSubtitleTracks(subtitles);

  function handleMediaError() {
    setErrorMessage(
      sourceType === 'hls'
        ? 'Unable to load this HLS stream. The stream may be offline or blocked by CORS headers.'
        : 'Unable to play this video file. The URL may be unreachable or in an unsupported codec.'
    );
  }

  function handleRetry() {
    setErrorMessage(null);
    setAttempt((n) => n + 1);
  }

  if (errorMessage) {
    return (
      <PlayerErrorState
        poster={poster}
        title={title}
        message={errorMessage}
        onRetry={handleRetry}
      />
    );
  }

  const trackElements = safeTracks.map((track) => (
    <track
      key={`${track.srclang}-${track.src}`}
      kind="subtitles"
      src={track.src}
      label={track.label}
      srcLang={track.srclang}
      default={track.default}
    />
  ));

  return (
    <div
      className={`vidnest-vjs-player relative aspect-video w-full bg-black overflow-hidden rounded-[2px] ${className ?? ''}`}
    >
      <VideoPlayer
        key={`${sourceType}-${src}-${attempt}`}
        title={title}
        poster={poster}
        defaultPlaybackRates={DEFAULT_PLAYBACK_RATES}
      >
        <VideoSkin
          className="w-full h-full"
          renderPoster={({ src: posterSrc, ...imgProps }: ComponentProps<'img'>) =>
            posterSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                {...imgProps}
                src={posterSrc}
                alt={title}
                referrerPolicy="no-referrer"
              />
            ) : null
          }
        >
          {sourceType === 'hls' ? (
            <HlsJsVideo
              src={src}
              playsInline
              preload="metadata"
              crossOrigin="anonymous"
              onError={handleMediaError}
              className="w-full h-full"
            >
              {trackElements}
            </HlsJsVideo>
          ) : (
            <Video
              src={src}
              playsInline
              preload="metadata"
              onError={handleMediaError}
              className="w-full h-full"
            >
              <source src={src} type={mimeType} />
              {trackElements}
            </Video>
          )}
        </VideoSkin>
      </VideoPlayer>
    </div>
  );
}
