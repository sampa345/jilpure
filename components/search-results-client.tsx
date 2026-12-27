'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, ChevronRight } from 'lucide-react';
import {
  CATEGORIES,
  sortVideos,
  getAllTags,
  type CategoryInfo,
  type SortKey,
  type VideoItem,
} from '@/lib/videos';
import { VideoCard } from './video-card';
import { SortTabs } from './sort-tabs';
import { SidebarFilters } from './sidebar-filters';
import { Pagination } from './pagination';

const PER_PAGE = 20;

interface SearchResultsClientProps {
  initialQuery: string;
  videos: VideoItem[];
  categories?: CategoryInfo[];
}

export function SearchResultsClient({
  initialQuery,
  videos,
  categories = CATEGORIES,
}: SearchResultsClientProps) {
  const router = useRouter();
  const [inputQuery, setInputQuery] = useState(initialQuery);
  const [categorySlug, setCategorySlug] = useState('all');
  const [activeSort, setActiveSort] = useState<SortKey>('most-viewed');
  const [currentPage, setCurrentPage] = useState(1);

  const popularTags = useMemo(() => getAllTags(videos).slice(0, 12), [videos]);

  const results = useMemo(() => {
    const q = initialQuery.trim().toLowerCase();
    const filtered = videos.filter((v) => {
      const catMatch =
        categorySlug === 'all' || v.categorySlug === categorySlug;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.creator.toLowerCase().includes(q) ||
        v.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
    return sortVideos(filtered, activeSort, 3);
  }, [videos, initialQuery, categorySlug, activeSort]);

  const totalPages = Math.ceil(results.length / PER_PAGE);
  const visible = results.slice(
    (currentPage - 1) * PER_PAGE,
    currentPage * PER_PAGE
  );

  function handleRefine(e: React.FormEvent) {
    e.preventDefault();
    setCurrentPage(1);
    router.push(`/search?q=${encodeURIComponent(inputQuery.trim())}`);
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-5 pb-10">
      <div className="flex items-start gap-6">
        <SidebarFilters
          activeSort={activeSort}
          onSelectSort={(s) => {
            setActiveSort(s);
            setCurrentPage(1);
          }}
          tags={popularTags}
          categories={categories}
        />

        <div className="flex-1 min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[12.5px] text-[#666666] mb-3"
          >
            <Link href="/" className="hover:text-[#b87b07]">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-[#999]" />
            <span className="text-[#1a1a1a] font-medium">Search</span>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
            <div>
              <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-[#1a1a1a]">
                {initialQuery
                  ? `Search results for "${initialQuery}"`
                  : 'Browse all videos'}
              </h1>
              <p className="mt-1 text-[13px] text-[#666666] tabular-nums">
                {results.length} {results.length === 1 ? 'result' : 'results'} found
              </p>
            </div>

            <form
              onSubmit={handleRefine}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2"
            >
              <select
                value={categorySlug}
                onChange={(e) => {
                  setCategorySlug(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by category"
                className="h-[38px] px-3 text-[13px] bg-white border border-[#d6d6d6] rounded-[4px] focus:outline-none focus:border-[#b87b07]"
              >
                <option value="all">All categories</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>

              <div className="flex items-center flex-1 sm:flex-initial">
                <input
                  type="search"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  placeholder="Refine search..."
                  aria-label="Refine search"
                  className="w-full sm:w-[220px] h-[38px] px-3 text-[13.5px] bg-white border border-[#d6d6d6] border-r-0 rounded-l-[4px] focus:outline-none focus:border-[#b87b07]"
                />
                <button
                  type="submit"
                  aria-label="Search"
                  className="h-[38px] w-[42px] bg-[#b87b07] hover:bg-[#966305] text-white flex items-center justify-center rounded-r-[4px] cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>

          <SortTabs
            activeSort={activeSort}
            onChange={(s) => {
              setActiveSort(s);
              setCurrentPage(1);
            }}
          />

          {visible.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-3.5 gap-y-5">
                {visible.map((v) => (
                  <VideoCard key={v.id} video={v} />
                ))}
              </div>
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(p) => {
                  setCurrentPage(p);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </>
          ) : (
            <div className="bg-[#f7f7f7] border border-[#e8e8e8] rounded-[4px] py-12 px-6 text-center">
              <p className="text-[16px] font-bold text-[#1a1a1a] mb-2">
                {activeSort === 'longest'
                  ? 'No matching videos longer than 10 minutes'
                  : initialQuery
                    ? `No videos matched "${initialQuery}"`
                    : 'No videos published yet'}
              </p>
              <p className="text-[13.5px] text-[#666666] mb-5">
                {activeSort === 'longest'
                  ? 'Only videos over 10:00 appear under Longest. Try switching to Most viewed or Newest.'
                  : popularTags.length > 0
                    ? 'Try a broader keyword or explore one of these popular tags:'
                    : 'Videos published in the Admin Panel will appear here.'}
              </p>
              {popularTags.length > 0 ? (
                <div className="flex flex-wrap justify-center gap-2">
                  {popularTags.slice(0, 8).map((t) => (
                    <Link
                      key={t.slug}
                      href={`/tags/${t.slug}`}
                      className="px-3 py-1.5 text-[12.5px] font-medium bg-white border border-[#d6d6d6] hover:border-[#b87b07] hover:text-[#b87b07] rounded-[3px] transition-colors"
                    >
                      {t.name}
                    </Link>
                  ))}
                </div>
              ) : (
                <Link
                  href="/"
                  className="inline-flex items-center px-5 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors"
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
