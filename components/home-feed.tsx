'use client';

import React, { useMemo, useState, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Plus, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CATEGORIES,
  PARTNER_SITES,
  getAllTags,
  sortVideos,
  SORT_OPTIONS,
  type CategoryInfo,
  type SortKey,
  type VideoItem,
} from '@/lib/videos';
import { getWatchHistoryIds } from '@/lib/storage';
import { SidebarFilters } from './sidebar-filters';
import { VideoCard } from './video-card';
import { SortTabs } from './sort-tabs';
import { Pagination } from './pagination';

const EMPTY_HISTORY_IDS: string[] = [];
let cachedHistoryRaw = '';
let cachedHistoryIds: string[] = EMPTY_HISTORY_IDS;

function subscribeHistory(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener('vidnest-storage', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('vidnest-storage', callback);
  };
}

function getHistorySnapshot(): string[] {
  const raw = JSON.stringify(getWatchHistoryIds());
  if (raw !== cachedHistoryRaw) {
    cachedHistoryRaw = raw;
    cachedHistoryIds = JSON.parse(raw) as string[];
  }
  return cachedHistoryIds;
}

function getServerHistorySnapshot(): string[] {
  return EMPTY_HISTORY_IDS;
}

const PER_PAGE = 20;

interface HomeFeedProps {
  initialSort?: SortKey;
  videos?: VideoItem[];
  categories?: CategoryInfo[];
}

export function HomeFeed({
  initialSort = 'newest',
  videos = [],
  categories = CATEGORIES,
}: HomeFeedProps) {
  const [activeSort, setActiveSort] = useState<SortKey>(initialSort);
  const [randomSeed, setRandomSeed] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const catalogRef = useRef<HTMLElement>(null);
  const watchHistoryIds = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getServerHistorySnapshot
  );

  // Show only videos that have actually been watched by users (real views > 0 or browser watch history)
  const beingWatched = useMemo(() => {
    const historyIndex = new Map(watchHistoryIds.map((id, idx) => [id, idx]));
    return videos
      .filter((v) => v.views > 0 || historyIndex.has(v.id))
      .sort((a, b) => {
        const ha = historyIndex.get(a.id);
        const hb = historyIndex.get(b.id);
        if (ha !== undefined && hb !== undefined) return ha - hb;
        if (ha !== undefined) return -1;
        if (hb !== undefined) return 1;
        const ua = a.updatedAt ?? a.publishedAt ?? '';
        const ub = b.updatedAt ?? b.publishedAt ?? '';
        return ub.localeCompare(ua) || b.views - a.views;
      })
      .slice(0, 10);
  }, [videos, watchHistoryIds]);

  const sortedCatalog = useMemo(
    () => sortVideos(videos, activeSort, randomSeed),
    [videos, activeSort, randomSeed]
  );

  const totalPages = Math.ceil(sortedCatalog.length / PER_PAGE);
  const visibleCatalog = sortedCatalog.slice(
    (currentPage - 1) * PER_PAGE,
    currentPage * PER_PAGE
  );

  const activeSortLabel =
    SORT_OPTIONS.find((s) => s.key === activeSort)?.label ?? 'Newest';

  function handleSortChange(next: SortKey) {
    setActiveSort(next);
    setCurrentPage(1);
    if (next === 'random') {
      setRandomSeed((s) => s + 1);
    }
    setMobileFilterOpen(false);
  }

  function handlePageChange(page: number) {
    setCurrentPage(page);
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const topTags = useMemo(() => getAllTags(videos).slice(0, 12), [videos]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-5 pb-8">
      <div className="flex items-start gap-6">
        {/* Desktop Left Sidebar */}
        <SidebarFilters
          activeSort={activeSort}
          onSelectSort={handleSortChange}
          tags={topTags}
          categories={categories}
        />

        {/* Main Content Column */}
        <div className="flex-1 min-w-0">
          {/* Mobile filter button */}
          <div className="lg:hidden mb-4 flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#555555]">
              Showing <strong className="text-[#1a1a1a]">{activeSortLabel}</strong> videos
            </span>
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium bg-[#f3f3f3] hover:bg-[#e7e7e7] text-[#222] rounded-[3px] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Browse filters
            </button>
          </div>

          {/* Section 1: Videos being Watched */}
          {beingWatched.length > 0 && (
            <section aria-labelledby="watching-heading" className="mb-10">
              <div className="flex items-center justify-between gap-4 mb-3.5">
                <h1
                  id="watching-heading"
                  className="text-[19px] sm:text-[20px] font-bold tracking-tight text-[#1a1a1a]"
                >
                  Videos being Watched
                </h1>
                <Link
                  href="/trending"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-[12.5px] font-semibold text-[#333333] bg-[#ededed] hover:bg-[#e0e0e0] rounded-[3px] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  More videos
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-3.5 gap-y-5">
                {beingWatched.map((video) => (
                  <VideoCard key={video.id} video={video} />
                ))}
              </div>
            </section>
          )}

          {/* Section 2: Main Sortable Grid */}
          <section
            ref={catalogRef}
            aria-labelledby="catalog-heading"
            className="scroll-mt-[120px]"
          >
            {beingWatched.length > 0 ? (
              <h2
                id="catalog-heading"
                className="text-[19px] sm:text-[20px] font-bold tracking-tight text-[#1a1a1a] mb-2"
              >
                {activeSortLabel}
              </h2>
            ) : (
              <h1
                id="catalog-heading"
                className="text-[19px] sm:text-[20px] font-bold tracking-tight text-[#1a1a1a] mb-2"
              >
                {activeSortLabel}
              </h1>
            )}

            <SortTabs activeSort={activeSort} onChange={handleSortChange} />

            {visibleCatalog.length > 0 ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-3.5 gap-y-5">
                  {visibleCatalog.map((video) => (
                    <VideoCard key={video.id} video={video} />
                  ))}
                </div>

                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                />
              </>
            ) : activeSort === 'longest' && videos.length > 0 ? (
              <div className="bg-[#f7f7f7] border border-[#e8e8e8] rounded-[4px] py-14 px-6 text-center">
                <p className="text-[16px] font-bold text-[#1a1a1a] mb-1.5">
                  No videos longer than 10 minutes yet
                </p>
                <p className="text-[13.5px] text-[#666666] mb-5 max-w-[460px] mx-auto">
                  The Longest filter only shows videos over 10:00 in duration. Switch to Newest or another tab to browse all videos.
                </p>
                <button
                  type="button"
                  onClick={() => handleSortChange('newest')}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer"
                >
                  Show Newest Videos
                </button>
              </div>
            ) : (
              <div className="bg-[#f7f7f7] border border-[#e8e8e8] rounded-[4px] py-14 px-6 text-center">
                <p className="text-[16px] font-bold text-[#1a1a1a] mb-1.5">
                  No videos published yet
                </p>
                <p className="text-[13.5px] text-[#666666] mb-5 max-w-[460px] mx-auto">
                  Add or import your first video from the Admin Panel and it will appear here automatically.
                </p>
                <Link
                  href="/admin"
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Open Admin Panel
                </Link>
              </div>
            )}
          </section>

          {/* Section 3: Featured Channels / Directory (mirrors reference "IPE sites" 2-col block) */}
          <section
            aria-labelledby="featured-sites-heading"
            className="mt-16 pt-10 border-t border-[#efefef]"
          >
            <h2
              id="featured-sites-heading"
              className="text-[24px] font-bold text-[#1a1a1a] text-center mb-10"
            >
              Featured Channels
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 max-w-[980px] mx-auto">
              {PARTNER_SITES.map((site) => (
                <div key={site.name}>
                  <Link
                    href={site.href}
                    className="inline-block text-[16px] font-bold text-[#b87b07] hover:text-[#966305] hover:underline mb-2 transition-colors"
                  >
                    {site.name}
                  </Link>
                  <p className="text-[13.5px] leading-[1.6] text-[#555555]">
                    {site.description}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 4: Editorial Summary Block */}
          <section className="mt-14 pt-8 border-t border-[#efefef]">
            <h2 className="text-[18px] font-bold text-[#1a1a1a] mb-2">
              Curated HD videos &amp; creator films — VidNest is your discovery hub
            </h2>
            <p className="text-[13.5px] leading-[1.65] text-[#666666] max-w-[980px]">
              Watch original travel documentaries, high-heat street food recipes, solo filmmaking studio tours,
              acoustic music recordings, and misty alpine ridge adventures from independent creators worldwide.
              Every title is organized cleanly by category, tag, duration, and viewer rating so you can find the
              exact film you want to watch in seconds.
            </p>
          </section>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <AnimatePresence>
        {mobileFilterOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 lg:hidden flex"
            onClick={() => setMobileFilterOpen(false)}
          >
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-[270px] max-w-[82vw] h-full bg-white p-5 overflow-y-auto shadow-xl"
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#ececec]">
                <h2 className="text-[16px] font-bold text-[#1a1a1a]">
                  Browse &amp; Filter
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filters"
                  className="p-1 text-[#555] hover:text-[#1a1a1a]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mb-5 pb-4 border-b border-[#ececec]">
                <h3 className="text-[13px] font-bold text-[#1a1a1a] mb-2">Sort by</h3>
                <div className="space-y-1">
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSortChange(opt.key)}
                      className={`w-full text-left px-2.5 py-2 text-[13.5px] rounded-[3px] ${
                        activeSort === opt.key
                          ? 'bg-[#fdf6e7] text-[#b87b07] font-semibold'
                          : 'text-[#333] hover:bg-[#f5f5f5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-5 pb-4 border-b border-[#ececec]">
                <h3 className="text-[13px] font-bold text-[#1a1a1a] mb-2">Categories</h3>
                <div className="space-y-1">
                  {categories.slice(0, 10).map((c) => (
                    <Link
                      key={c.slug}
                      href={`/categories/${c.slug}`}
                      className="block px-2.5 py-1.5 text-[13px] text-[#444] hover:text-[#b87b07]"
                    >
                      {c.name}
                    </Link>
                  ))}
                  <Link
                    href="/categories"
                    className="block px-2.5 py-1.5 text-[13px] font-semibold text-[#b87b07]"
                  >
                    All categories &rsaquo;
                  </Link>
                </div>
              </div>

              <div>
                <h3 className="text-[13px] font-bold text-[#1a1a1a] mb-2">Tags</h3>
                <div className="space-y-1">
                  {topTags.slice(0, 8).map((t) => (
                    <Link
                      key={t.slug}
                      href={`/tags/${t.slug}`}
                      className="block px-2.5 py-1.5 text-[13px] text-[#444] hover:text-[#b87b07]"
                    >
                      {t.name}
                    </Link>
                  ))}
                  <Link
                    href="/tags"
                    className="block px-2.5 py-1.5 text-[13px] font-semibold text-[#b87b07]"
                  >
                    All tags &rsaquo;
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
