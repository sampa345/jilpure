'use client';

import React, { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ChevronRight, Bookmark, History, Trash2 } from 'lucide-react';
import type { VideoItem } from '@/lib/videos';
import {
  getSavedVideoIds,
  getWatchHistoryIds,
  clearWatchHistory,
} from '@/lib/storage';
import { VideoCard } from './video-card';

const EMPTY_IDS: string[] = [];

function subscribeStorage(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener('vidnest-storage', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('vidnest-storage', callback);
  };
}

let cachedSavedRaw = '';
let cachedSavedIds: string[] = EMPTY_IDS;
function getSavedSnapshot(): string[] {
  const raw = JSON.stringify(getSavedVideoIds());
  if (raw !== cachedSavedRaw) {
    cachedSavedRaw = raw;
    cachedSavedIds = JSON.parse(raw) as string[];
  }
  return cachedSavedIds;
}

let cachedHistoryRaw = '';
let cachedHistoryIds: string[] = EMPTY_IDS;
function getHistorySnapshot(): string[] {
  const raw = JSON.stringify(getWatchHistoryIds());
  if (raw !== cachedHistoryRaw) {
    cachedHistoryRaw = raw;
    cachedHistoryIds = JSON.parse(raw) as string[];
  }
  return cachedHistoryIds;
}

function getServerSnapshot(): string[] {
  return EMPTY_IDS;
}

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

interface SavedLibraryClientProps {
  videos: VideoItem[];
}

export function SavedLibraryClient({ videos }: SavedLibraryClientProps) {
  const [tab, setTab] = useState<'saved' | 'history'>('saved');
  const hydrated = useIsHydrated();
  const savedIds = useSyncExternalStore(
    subscribeStorage,
    getSavedSnapshot,
    getServerSnapshot
  );
  const historyIds = useSyncExternalStore(
    subscribeStorage,
    getHistorySnapshot,
    getServerSnapshot
  );

  const savedVideos = savedIds
    .map((id) => videos.find((v) => v.id === id))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  const historyVideos = historyIds
    .map((id) => videos.find((v) => v.id === id))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  function handleClearHistory() {
    clearWatchHistory();
    window.dispatchEvent(new Event('vidnest-storage'));
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-5 pb-10">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-[12.5px] text-[#666666] mb-3"
      >
        <Link href="/" className="hover:text-[#b87b07]">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#999]" />
        <span className="text-[#1a1a1a] font-medium">Saved &amp; History</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <h1 className="text-[24px] font-bold tracking-tight text-[#1a1a1a]">
          Your Library
        </h1>

        {tab === 'history' && historyVideos.length > 0 && (
          <button
            type="button"
            onClick={handleClearHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-medium bg-[#efefef] hover:bg-[#e2e2e2] text-[#333] rounded-[3px] transition-colors cursor-pointer self-start"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear watch history
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#ececec] mb-6">
        <button
          type="button"
          onClick={() => setTab('saved')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-[14px] font-medium border-b-2 transition-colors cursor-pointer ${
            tab === 'saved'
              ? 'border-[#b87b07] text-[#1a1a1a] font-semibold'
              : 'border-transparent text-[#555] hover:text-[#b87b07]'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          Saved Videos ({hydrated ? savedVideos.length : 0})
        </button>

        <button
          type="button"
          onClick={() => setTab('history')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-[14px] font-medium border-b-2 transition-colors cursor-pointer ${
            tab === 'history'
              ? 'border-[#b87b07] text-[#1a1a1a] font-semibold'
              : 'border-transparent text-[#555] hover:text-[#b87b07]'
          }`}
        >
          <History className="w-4 h-4" />
          Watch History ({hydrated ? historyVideos.length : 0})
        </button>
      </div>

      {!hydrated ? (
        <div className="py-16 text-center text-[14px] text-[#666]">
          Loading your library...
        </div>
      ) : tab === 'saved' ? (
        savedVideos.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-3.5 gap-y-5">
            {savedVideos.map((v) => (
              <VideoCard key={v.id} video={v} />
            ))}
          </div>
        ) : (
          <div className="bg-[#f7f7f7] border border-[#e8e8e8] rounded-[4px] py-14 px-6 text-center">
            <Bookmark className="w-8 h-8 text-[#999] mx-auto mb-2" />
            <p className="text-[15px] font-semibold text-[#1a1a1a] mb-1">
              No saved videos yet
            </p>
            <p className="text-[13px] text-[#666666] mb-5">
              Click the Save button on any video page to keep it in your Watch Later list.
            </p>
            <Link
              href="/"
              className="inline-flex items-center px-5 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors"
            >
              Browse videos
            </Link>
          </div>
        )
      ) : historyVideos.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-3.5 gap-y-5">
          {historyVideos.map((v) => (
            <VideoCard key={v.id} video={v} />
          ))}
        </div>
      ) : (
        <div className="bg-[#f7f7f7] border border-[#e8e8e8] rounded-[4px] py-14 px-6 text-center">
          <History className="w-8 h-8 text-[#999] mx-auto mb-2" />
          <p className="text-[15px] font-semibold text-[#1a1a1a] mb-1">
            Your watch history is empty
          </p>
          <p className="text-[13px] text-[#666666] mb-5">
            Videos you open will automatically appear here in this browser.
          </p>
          <Link
            href="/trending"
            className="inline-flex items-center px-5 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors"
          >
            Explore trending
          </Link>
        </div>
      )}
    </div>
  );
}
