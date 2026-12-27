'use client';

import React, { useMemo, useState, useRef } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import {
  CATEGORIES,
  getAllTags,
  sortVideos,
  type CategoryInfo,
  type SortKey,
  type VideoItem,
} from '@/lib/videos';
import { SidebarFilters } from './sidebar-filters';
import { VideoCard } from './video-card';
import { SortTabs } from './sort-tabs';
import { Pagination } from './pagination';

const PER_PAGE = 20;

interface VideoListingViewProps {
  title: string;
  description?: string;
  videos: VideoItem[];
  categories?: CategoryInfo[];
  initialSort?: SortKey;
  breadcrumbLabel?: string;
  breadcrumbParent?: { label: string; href: string };
  activeCategorySlug?: string;
  activeTagSlug?: string;
  showSidebar?: boolean;
}

export function VideoListingView({
  title,
  description,
  videos,
  categories = CATEGORIES,
  initialSort = 'newest',
  breadcrumbLabel,
  breadcrumbParent,
  activeCategorySlug,
  activeTagSlug,
  showSidebar = true,
}: VideoListingViewProps) {
  const [activeSort, setActiveSort] = useState<SortKey>(initialSort);
  const [randomSeed, setRandomSeed] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const sectionRef = useRef<HTMLDivElement>(null);

  const topTags = useMemo(() => getAllTags(videos).slice(0, 12), [videos]);

  const sorted = useMemo(
    () => sortVideos(videos, activeSort, randomSeed),
    [videos, activeSort, randomSeed]
  );

  const totalPages = Math.ceil(sorted.length / PER_PAGE);
  const pageVideos = sorted.slice(
    (currentPage - 1) * PER_PAGE,
    currentPage * PER_PAGE
  );

  function handleSortChange(next: SortKey) {
    setActiveSort(next);
    setCurrentPage(1);
    if (next === 'random') setRandomSeed((s) => s + 1);
  }

  function handlePageChange(page: number) {
    setCurrentPage(page);
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-5 pb-8">
      <div className="flex items-start gap-6">
        {showSidebar && (
          <SidebarFilters
            activeSort={activeSort}
            onSelectSort={handleSortChange}
            activeCategorySlug={activeCategorySlug}
            activeTagSlug={activeTagSlug}
            tags={topTags}
            categories={categories}
          />
        )}

        <div className="flex-1 min-w-0" ref={sectionRef}>
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[12.5px] text-[#666666] mb-3"
          >
            <Link href="/" className="hover:text-[#b87b07] transition-colors">
              Home
            </Link>
            {breadcrumbParent && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[#999]" />
                <Link
                  href={breadcrumbParent.href}
                  className="hover:text-[#b87b07] transition-colors"
                >
                  {breadcrumbParent.label}
                </Link>
              </>
            )}
            <ChevronRight className="w-3.5 h-3.5 text-[#999]" />
            <span className="text-[#1a1a1a] font-medium truncate">
              {breadcrumbLabel ?? title}
            </span>
          </nav>

          {/* Header */}
          <div className="mb-3">
            <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-[#1a1a1a]">
              {title}
            </h1>
            {description && (
              <p className="mt-1 text-[13.5px] text-[#555555] max-w-[780px]">
                {description}
              </p>
            )}
            <p className="mt-1.5 text-[12.5px] text-[#666666] tabular-nums">
              {sorted.length} {sorted.length === 1 ? 'video' : 'videos'} available
              {activeSort === 'longest' ? ' (over 10 min)' : ''}
            </p>
          </div>

          <SortTabs activeSort={activeSort} onChange={handleSortChange} />

          {pageVideos.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-3.5 gap-y-5">
                {pageVideos.map((v) => (
                  <VideoCard key={v.id} video={v} />
                ))}
              </div>
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </>
          ) : (
            <div className="bg-[#f7f7f7] border border-[#e8e8e8] rounded-[4px] py-12 px-6 text-center">
              <p className="text-[15px] font-semibold text-[#1a1a1a] mb-1">
                {activeSort === 'longest' && videos.length > 0
                  ? 'No videos longer than 10 minutes in this collection'
                  : 'No videos found in this collection yet'}
              </p>
              <p className="text-[13px] text-[#666666] mb-4">
                {activeSort === 'longest' && videos.length > 0
                  ? 'Switch to Newest or Most viewed to see all videos in this collection.'
                  : activeTagSlug
                    ? 'Try exploring another tag or browse the newest releases.'
                    : 'Try exploring another category or browse the newest releases.'}
              </p>
              {activeSort === 'longest' && videos.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleSortChange('newest')}
                  className="inline-flex items-center justify-center px-5 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer"
                >
                  Show Newest Videos
                </button>
              ) : (
                <Link
                  href="/"
                  className="inline-flex items-center justify-center px-5 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors"
                >
                  Back to Home
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
