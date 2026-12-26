'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ChevronRight, Tag } from 'lucide-react';
import { getAllTags, type VideoItem } from '@/lib/videos';

const LETTERS = ['All', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K', 'L', 'M', 'N', 'O', 'Q', 'R', 'S', 'T', 'V', 'W'];

interface TagsDirectoryProps {
  videos: VideoItem[];
}

export function TagsDirectory({ videos }: TagsDirectoryProps) {
  const allTags = useMemo(() => getAllTags(videos), [videos]);
  const [search, setSearch] = useState('');
  const [letter, setLetter] = useState('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allTags.filter((t) => {
      const matchesQuery = !q || t.name.toLowerCase().includes(q);
      const matchesLetter =
        letter === 'All' || t.name.toUpperCase().startsWith(letter);
      return matchesQuery && matchesLetter;
    });
  }, [allTags, search, letter]);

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
        <span className="text-[#1a1a1a] font-medium">Tags</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 mb-5 border-b border-[#ececec]">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#1a1a1a]">
            Popular Tags
          </h1>
          <p className="mt-1 text-[13.5px] text-[#555555]">
            Filter {allTags.length} video topics alphabetically or search for a specific subject.
          </p>
        </div>

        <div className="relative w-full sm:w-[280px]">
          <Search className="w-4 h-4 text-[#777] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a tag..."
            aria-label="Find a tag"
            className="w-full h-[38px] pl-9 pr-3 text-[13.5px] bg-white border border-[#d6d6d6] rounded-[4px] focus:outline-none focus:border-[#b87b07]"
          />
        </div>
      </div>

      {/* Alphabet Filter Bar */}
      <div className="flex flex-wrap items-center gap-1 mb-6">
        {LETTERS.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLetter(l)}
            className={`px-2.5 py-1.5 text-[12.5px] font-semibold rounded-[3px] transition-colors cursor-pointer ${
              letter === l
                ? 'bg-[#b87b07] text-white'
                : 'bg-[#efefef] text-[#333333] hover:bg-[#e0e0e0]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {filtered.map((tag) => (
            <Link
              key={tag.slug}
              href={`/tags/${tag.slug}`}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#f7f7f7] hover:bg-[#fdf6e7] border border-[#e8e8e8] hover:border-[#b87b07] rounded-[3px] transition-colors group"
            >
              <span className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#262626] group-hover:text-[#b87b07] truncate">
                <Tag className="w-3.5 h-3.5 text-[#777] group-hover:text-[#b87b07] shrink-0" />
                <span className="truncate">{tag.name}</span>
              </span>
              <span className="text-[12px] text-[#666666] tabular-nums shrink-0">
                {tag.count}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="bg-[#f7f7f7] rounded-[4px] py-12 text-center">
          <p className="text-[14px] font-semibold text-[#333]">
            No tags found matching your filter.
          </p>
        </div>
      )}
    </div>
  );
}
