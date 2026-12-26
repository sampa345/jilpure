'use client';

import { SORT_OPTIONS, type SortKey } from '@/lib/videos';

interface SortTabsProps {
  activeSort: SortKey;
  onChange: (sort: SortKey) => void;
}

export function SortTabs({ activeSort, onChange }: SortTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Sort videos"
      className="flex items-center gap-0 overflow-x-auto no-scrollbar border-b border-[#ececec] mb-4"
    >
      {SORT_OPTIONS.map((opt, idx) => {
        const isActive = opt.key === activeSort;
        return (
          <div key={opt.key} className="flex items-center shrink-0">
            {idx > 0 && (
              <span
                aria-hidden="true"
                className="h-3.5 w-[1px] bg-[#dcdcdc] mx-1"
              />
            )}
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(opt.key)}
              className={`px-3 py-2 text-[13.5px] whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#b87b07] text-[#1a1a1a] font-semibold'
                  : 'border-transparent text-[#555555] hover:text-[#b87b07]'
              }`}
            >
              {opt.label}
            </button>
          </div>
        );
      })}
    </div>
  );
}
