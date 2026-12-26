'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, RotateCw } from 'lucide-react';
import { PlayerErrorState } from './player-state-overlay';

export interface EmbedIframePlayerProps {
  src: string;
  providerName: string;
  title: string;
  poster?: string;
  className?: string;
}

const LOAD_NOTICE_TIMEOUT_MS = 12_000;

export function EmbedIframePlayer({
  src,
  providerName,
  title,
  poster,
  className,
}: EmbedIframePlayerProps) {
  const [loaded, setLoaded] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (loaded || hasError) return;
    const timer = window.setTimeout(() => {
      setSlowLoad(true);
    }, LOAD_NOTICE_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [loaded, hasError, attempt]);

  function handleRetry() {
    setLoaded(false);
    setSlowLoad(false);
    setHasError(false);
    setAttempt((n) => n + 1);
  }

  if (hasError) {
    return (
      <PlayerErrorState
        poster={poster}
        title={title}
        message={`Unable to load embedded player from ${providerName}.`}
        onRetry={handleRetry}
      />
    );
  }

  return (
    <div
      className={`relative aspect-video w-full bg-black overflow-hidden rounded-[2px] ${className ?? ''}`}
    >
      {/* Loading overlay cleared once third-party frame reports load */}
      {!loaded && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#111111] text-white px-4 text-center">
          {poster && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={poster}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-25"
            />
          )}
          <div className="relative z-10 flex flex-col items-center">
            <Loader2 className="w-7 h-7 text-[#b87b07] animate-spin mb-2" />
            <p className="text-[13px] font-medium text-white/90">
              Loading {providerName} player...
            </p>
            {slowLoad && (
              <div className="mt-3 flex flex-col items-center gap-2">
                <p className="text-[12px] text-white/70 max-w-xs">
                  Taking longer than usual. The provider may be busy or blocking embeds in this browser.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-semibold bg-white/15 hover:bg-white/25 text-white rounded-[3px] cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Reload
                  </button>
                  <a
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px]"
                  >
                    Open on {providerName}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <iframe
        key={`${src}-${attempt}`}
        src={src}
        title={title}
        loading="lazy"
        allowFullScreen
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => {
          setLoaded(true);
          setSlowLoad(false);
        }}
        onError={() => setHasError(true)}
        className="w-full h-full border-0 bg-black"
      />
    </div>
  );
}
