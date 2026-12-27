'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ChevronRight } from 'lucide-react';
import { getAllTags, type TagSummary, type VideoItem } from '@/lib/videos';

interface TagsDirectoryProps {
  videos: VideoItem[];
}

export function TagsDirectory({ videos }: TagsDirectoryProps) {
  const allTags = useMemo(() => getAllTags(videos), [videos]);
  const [search, setSearch] = useState('');
  const [letter, setLetter] = useState('All');

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    for (const t of allTags) {
      const ch = t.name.trim().charAt(0).toUpperCase();
      if (/[A-Z]/.test(ch)) {
        set.add(ch);
      }
    }
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [allTags]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allTags
      .filter((t) => {
        const matchesQuery = !q || t.name.toLowerCase().includes(q);
        const matchesLetter =
          letter === 'All' || t.name.trim().toUpperCase().startsWith(letter);
        return matchesQuery && matchesLetter;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allTags, search, letter]);

  const groupedByLetter = useMemo(() => {
    const groups = new Map<string, TagSummary[]>();
    for (const tag of filtered) {
      const first = tag.name.trim().charAt(0).toUpperCase();
      const key = /[A-Z]/.test(first) ? first : '#';
      const bucket = groups.get(key);
      if (bucket) {
        bucket.push(tag);
      } else {
        groups.set(key, [tag]);
      }
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-5 pb-12">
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
            Tags
          </h1>
          <p className="mt-1 text-[13.5px] text-[#555555]">
            Browse all {allTags.length} topics alphabetically or search for a specific tag.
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
      <div className="flex flex-wrap items-center gap-1 mb-4">
        {availableLetters.map((l) => (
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

      {groupedByLetter.length > 0 ? (
        <div className="divide-y divide-[#ececec]">
          {groupedByLetter.map(([groupLetter, items]) => (
            <section
              key={groupLetter}
              aria-labelledby={`tag-group-${groupLetter}`}
              className="py-5 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-6"
            >
              <h2
                id={`tag-group-${groupLetter}`}
                className="w-10 sm:w-14 shrink-0 text-[15px] font-bold text-[#1a1a1a] pt-0.5"
              >
                {groupLetter}
              </h2>

              <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-5 gap-y-2.5">
                {items.map((tag) => (
                  <Link
                    key={tag.slug}
                    href={`/tags/${tag.slug}`}
                    className="inline-flex items-baseline gap-1.5 text-[13px] text-[#555555] hover:text-[#b87b07] transition-colors truncate"
                  >
                    <span className="truncate">{tag.name}</span>
                    {tag.count > 0 && (
                      <span className="text-[11px] text-[#999999] tabular-nums shrink-0">
                        ({tag.count})
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </section>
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
