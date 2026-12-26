'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Search, ChevronRight, FolderOpen } from 'lucide-react';
import { CATEGORIES, type VideoItem } from '@/lib/videos';

interface CategoriesDirectoryProps {
  videos: VideoItem[];
}

export function CategoriesDirectory({ videos }: CategoriesDirectoryProps) {
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return CATEGORIES.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [filter]);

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
        <span className="text-[#1a1a1a] font-medium">Categories</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 mb-6 border-b border-[#ececec]">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#1a1a1a]">
            All Categories
          </h1>
          <p className="mt-1 text-[13.5px] text-[#555555]">
            Explore {CATEGORIES.length} curated video collections covering travel, food, filmmaking, music, and outdoor life.
          </p>
        </div>

        <div className="relative w-full sm:w-[280px]">
          <Search className="w-4 h-4 text-[#777] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter categories..."
            aria-label="Filter categories"
            className="w-full h-[38px] pl-9 pr-3 text-[13.5px] bg-white border border-[#d6d6d6] rounded-[4px] focus:outline-none focus:border-[#b87b07]"
          />
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filtered.map((cat) => {
            const actualCount = videos.filter(
              (v) => v.categorySlug === cat.slug
            ).length;
            return (
              <Link
                key={cat.slug}
                href={`/categories/${cat.slug}`}
                className="group block bg-white border border-[#e6e6e6] rounded-[4px] overflow-hidden hover:border-[#b87b07] transition-colors"
              >
                <div className="relative aspect-video overflow-hidden bg-[#e5e5e5]">
                  <Image
                    src={cat.thumbnail}
                    alt={cat.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    referrerPolicy="no-referrer"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between text-white">
                    <h2 className="text-[15px] font-bold leading-tight">
                      {cat.name}
                    </h2>
                    <span className="text-[11.5px] font-semibold bg-black/65 px-2 py-0.5 rounded-[2px] tabular-nums shrink-0">
                      {actualCount}
                    </span>
                  </div>
                </div>
                <p className="p-3 text-[12.5px] leading-[1.5] text-[#555555] line-clamp-2">
                  {cat.description}
                </p>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#f7f7f7] rounded-[4px] py-12 text-center">
          <FolderOpen className="w-8 h-8 text-[#999] mx-auto mb-2" />
          <p className="text-[14px] font-semibold text-[#333]">
            No categories matched &ldquo;{filter}&rdquo;
          </p>
        </div>
      )}
    </div>
  );
}
