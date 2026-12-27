'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { DEFAULT_TAGS } from '@/lib/videos';

interface TagPickerProps {
  id?: string;
  label?: string;
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  maxTags?: number;
}

export function TagPicker({
  id = 'video-tags',
  label = 'Tags',
  value,
  onChange,
  disabled = false,
  maxTags = 20,
}: TagPickerProps) {
  const [draft, setDraft] = useState('');
  const [browseOpen, setBrowseOpen] = useState(false);

  const selectedLower = useMemo(
    () => new Set(value.map((t) => t.trim().toLowerCase())),
    [value]
  );

  const suggestions = useMemo(() => {
    const q = draft.trim().toLowerCase();
    const unselected = DEFAULT_TAGS.filter(
      (tag) => !selectedLower.has(tag.toLowerCase())
    );
    if (!q) {
      return unselected.slice(0, 12);
    }
    return unselected
      .filter((tag) => tag.toLowerCase().includes(q))
      .slice(0, 16);
  }, [draft, selectedLower]);

  function addTag(raw: string) {
    if (disabled) return;
    const cleaned = raw.trim().replace(/,+/g, '').slice(0, 60);
    if (!cleaned) return;
    if (value.length >= maxTags) return;
    if (selectedLower.has(cleaned.toLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...value, cleaned]);
    setDraft('');
  }

  function removeTag(tagToRemove: string) {
    if (disabled) return;
    onChange(value.filter((item) => item !== tagToRemove));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(draft);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <label
          htmlFor={id}
          className="block text-[12.5px] font-semibold text-[#262626]"
        >
          {label}{' '}
          <span className="font-normal text-[#777] text-[11.5px]">
            ({value.length}/{maxTags})
          </span>
        </label>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setBrowseOpen((v) => !v)}
          className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#b87b07] hover:text-[#966305] cursor-pointer disabled:opacity-50"
        >
          {browseOpen ? (
            <>
              Hide all tags
              <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              Browse all tags ({DEFAULT_TAGS.length})
              <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          disabled={disabled}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search tags or type custom tag and press Enter..."
          className="flex-1 h-[36px] px-3 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
        />
        <button
          type="button"
          disabled={disabled || !draft.trim() || value.length >= maxTags}
          onClick={() => addTag(draft)}
          className="h-[36px] px-3 inline-flex items-center gap-1 text-[12.5px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] disabled:opacity-55 text-[#222] rounded-[3px] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {value.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium bg-[#fdf6e7] border border-[#ebd39d] text-[#6e4c06] rounded-[3px]"
            >
              {t}
              <button
                type="button"
                disabled={disabled}
                onClick={() => removeTag(t)}
                aria-label={`Remove ${t}`}
                className="text-[#8a5d05] hover:text-[#b33a3a] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Autocomplete / Quick Suggestions */}
      {suggestions.length > 0 && value.length < maxTags && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#777] mr-0.5">
            {draft.trim() ? 'Matching tags:' : 'Quick add:'}
          </span>
          {suggestions.map((tag) => (
            <button
              key={tag}
              type="button"
              disabled={disabled}
              onClick={() => addTag(tag)}
              className="px-2 py-0.5 text-[11.5px] bg-[#f5f5f5] hover:bg-[#fdf6e7] border border-[#e3e3e3] hover:border-[#b87b07] text-[#444] hover:text-[#b87b07] rounded-[2px] transition-colors cursor-pointer"
            >
              + {tag}
            </button>
          ))}
        </div>
      )}

      {/* Full Tag Directory Browser */}
      {browseOpen && (
        <div className="mt-2.5 p-3 bg-[#fafafa] border border-[#e5e5e5] rounded-[3px] max-h-[210px] overflow-y-auto">
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_TAGS.map((tag) => {
              const active = selectedLower.has(tag.toLowerCase());
              return (
                <button
                  key={tag}
                  type="button"
                  disabled={disabled || (!active && value.length >= maxTags)}
                  onClick={() => (active ? removeTag(tag) : addTag(tag))}
                  className={`px-2 py-0.5 text-[11.5px] rounded-[2px] border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#b87b07] border-[#b87b07] text-white font-semibold'
                      : 'bg-white border-[#dedede] text-[#333] hover:border-[#b87b07] hover:text-[#b87b07]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
