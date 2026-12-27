'use client';

import Link from 'next/link';
import {
  Flame,
  ThumbsUp,
  Eye,
  Clock,
  Shuffle,
  ChevronRight,
} from 'lucide-react';
import {
  CATEGORIES,
  getAllTags,
  type CategoryInfo,
  type SortKey,
  type TagSummary,
} from '@/lib/videos';

interface SidebarFiltersProps {
  activeSort?: SortKey;
  onSelectSort?: (sort: SortKey) => void;
  activeCategorySlug?: string;
  activeTagSlug?: string;
  tags?: TagSummary[];
  categories?: CategoryInfo[];
}

const SORT_ITEMS: Array<{ key: SortKey; label: string; icon: typeof Flame }> = [
  { key: 'newest', label: 'Newest', icon: Flame },
  { key: 'best', label: 'Best', icon: ThumbsUp },
  { key: 'most-viewed', label: 'Most viewed', icon: Eye },
  { key: 'longest', label: 'Longest', icon: Clock },
  { key: 'random', label: 'Random', icon: Shuffle },
];

export function SidebarFilters({
  activeSort,
  onSelectSort,
  activeCategorySlug,
  activeTagSlug,
  tags,
  categories = CATEGORIES,
}: SidebarFiltersProps) {
  const topTags = (tags ?? getAllTags()).slice(0, 12);

  return (
    <aside className="hidden lg:block w-[205px] shrink-0 pr-5 border-r border-[#ececec]">
      {/* Sort Menu */}
      <div className="pb-5 border-b border-[#ececec]">
        <ul className="space-y-0.5">
          {SORT_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSort === item.key;
            if (onSelectSort) {
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => onSelectSort(item.key)}
                    className={`w-full flex items-center gap-2.5 px-1.5 py-1.5 text-[13.5px] rounded-[3px] transition-colors cursor-pointer text-left ${
                      isActive
                        ? 'text-[#b87b07] font-semibold bg-[#fdf6e7]'
                        : 'text-[#2e2e2e] hover:text-[#b87b07] hover:bg-[#f7f7f7]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              );
            }
            return (
              <li key={item.key}>
                <Link
                  href={`/?sort=${item.key}`}
                  className={`flex items-center gap-2.5 px-1.5 py-1.5 text-[13.5px] rounded-[3px] transition-colors ${
                    isActive
                      ? 'text-[#b87b07] font-semibold bg-[#fdf6e7]'
                      : 'text-[#2e2e2e] hover:text-[#b87b07] hover:bg-[#f7f7f7]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Categories List */}
      <div className="py-5 border-b border-[#ececec]">
        <h2 className="text-[14px] font-bold text-[#1a1a1a] mb-2.5 px-1.5">
          Categories
        </h2>
        <ul className="space-y-1">
          {categories.slice(0, 12).map((cat) => {
            const isActive = activeCategorySlug === cat.slug;
            return (
              <li key={cat.slug}>
                <Link
                  href={`/categories/${cat.slug}`}
                  className={`block px-1.5 py-1 text-[13px] rounded-[2px] transition-colors ${
                    isActive
                      ? 'text-[#b87b07] font-semibold bg-[#fdf6e7]'
                      : 'text-[#3f3f3f] hover:text-[#b87b07]'
                  }`}
                >
                  {cat.name}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href="/categories"
          className="inline-flex items-center gap-1 mt-2.5 px-1.5 text-[13px] font-semibold text-[#1a1a1a] hover:text-[#b87b07] transition-colors"
        >
          All categories
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Tags List */}
      <div className="pt-5">
        <h2 className="text-[14px] font-bold text-[#1a1a1a] mb-2.5 px-1.5">
          Tags
        </h2>
        {topTags.length > 0 ? (
          <ul className="space-y-1">
            {topTags.map((tag) => {
              const isActive = activeTagSlug === tag.slug;
              return (
                <li key={tag.slug}>
                  <Link
                    href={`/tags/${tag.slug}`}
                    className={`block px-1.5 py-1 text-[13px] rounded-[2px] transition-colors ${
                      isActive
                        ? 'text-[#b87b07] font-semibold bg-[#fdf6e7]'
                        : 'text-[#3f3f3f] hover:text-[#b87b07]'
                    }`}
                  >
                    {tag.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-1.5 text-[12.5px] text-[#777777]">No tags yet</p>
        )}
        <Link
          href="/tags"
          className="inline-flex items-center gap-1 mt-2.5 px-1.5 text-[13px] font-semibold text-[#1a1a1a] hover:text-[#b87b07] transition-colors"
        >
          All tags
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </aside>
  );
}
