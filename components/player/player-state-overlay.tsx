'use client';

import React from 'react';
import { AlertTriangle, Film, Loader2, Play, RotateCw } from 'lucide-react';

interface PlayerPosterFrameProps {
  poster?: string;
  title: string;
  children: React.ReactNode;
}

export function PlayerPosterFrame({ poster, title, children }: PlayerPosterFrameProps) {
  return (
    <div className="relative aspect-video w-full bg-[#111111] overflow-hidden rounded-[2px] flex items-center justify-center text-white select-none">
      {poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={poster}
          alt={title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/45" />
      <div className="relative z-10 px-6 text-center max-w-md">{children}</div>
    </div>
  );
}

export function PlayerSkeleton({ poster, title }: { poster?: string; title: string }) {
  return (
    <PlayerPosterFrame poster={poster} title={title}>
      <Loader2 className="w-8 h-8 text-[#b87b07] animate-spin mx-auto mb-2.5" />
      <p className="text-[13.5px] font-medium text-white/90">Loading player...</p>
    </PlayerPosterFrame>
  );
}

export function PlayerUnavailableState({
  poster,
  title,
  reason,
}: {
  poster?: string;
  title: string;
  reason?: string;
}) {
  return (
    <PlayerPosterFrame poster={poster} title={title}>
      <div className="w-12 h-12 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mx-auto mb-3">
        <Film className="w-6 h-6 text-[#f5c056]" />
      </div>
      <p className="text-[15px] font-bold text-white">Video unavailable</p>
      <p className="text-[12.5px] text-white/75 mt-1 leading-relaxed">
        {reason || 'No playable video source has been attached to this entry yet.'}
      </p>
    </PlayerPosterFrame>
  );
}

export function PlayerErrorState({
  poster,
  title,
  message,
  onRetry,
}: {
  poster?: string;
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <PlayerPosterFrame poster={poster} title={title}>
      <div className="w-12 h-12 rounded-full bg-[#b33a3a]/20 border border-[#e06666]/40 flex items-center justify-center mx-auto mb-3">
        <AlertTriangle className="w-6 h-6 text-[#f4a2a2]" />
      </div>
      <p className="text-[15px] font-bold text-white">Playback error</p>
      <p className="text-[12.5px] text-white/80 mt-1 leading-relaxed">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Retry playback
        </button>
      )}
    </PlayerPosterFrame>
  );
}

export function PlayerLazyTrigger({
  poster,
  title,
  label,
  onActivate,
}: {
  poster?: string;
  title: string;
  label?: string;
  onActivate: () => void;
}) {
  return (
    <div className="relative aspect-video w-full bg-[#111111] overflow-hidden rounded-[2px] group">
      {poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={poster}
          alt={title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      )}
      <div className="absolute inset-0 bg-black/35 group-hover:bg-black/45 transition-colors" />
      <button
        type="button"
        onClick={onActivate}
        aria-label={`Play ${title}`}
        className="absolute inset-0 m-auto w-[72px] h-[72px] rounded-full bg-[#b87b07]/95 hover:bg-[#966305] border-4 border-white shadow-xl flex items-center justify-center transition-transform duration-150 hover:scale-105 cursor-pointer"
      >
        <Play className="w-8 h-8 text-white fill-white ml-1" />
      </button>
      {label && (
        <span className="absolute top-3 left-3 px-2 py-0.5 text-[11px] font-semibold text-white bg-black/70 rounded-[2px] pointer-events-none">
          {label}
        </span>
      )}
    </div>
  );
}
