'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Pencil,
  Trash2,
  ExternalLink,
  CheckCircle2,
  EyeOff,
} from 'lucide-react';
import { CATEGORIES, type VideoItem } from '@/lib/videos';

interface VideosManagerTableProps {
  videos: VideoItem[];
  token: string;
  onEdit: (video: VideoItem) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onUnauthorized: () => void;
}

export function VideosManagerTable({
  videos,
  token,
  onEdit,
  onRefresh,
  onNotify,
  onUnauthorized,
}: VideosManagerTableProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [regionFilter, setRegionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      if (categoryFilter !== 'all' && v.categorySlug !== categoryFilter) return false;
      if (regionFilter === 'global' && v.region) return false;
      if (regionFilter === 'sri-lanka' && v.region !== 'sri-lanka') return false;
      if (regionFilter === 'india' && v.region !== 'india') return false;
      const st = v.status ?? 'published';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.creator.toLowerCase().includes(q) ||
        v.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [videos, search, categoryFilter, regionFilter, statusFilter]);

  const allSelected =
    filtered.length > 0 && filtered.every((v) => selectedIds.includes(v.id));

  function toggleAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((v) => v.id));
    }
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleToggleStatus(video: VideoItem) {
    const nextStatus = (video.status ?? 'published') === 'published' ? 'draft' : 'published';
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/videos/${encodeURIComponent(video.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        onNotify('Could not update status.', 'error');
        return;
      }
      await onRefresh();
      onNotify(`Moved "${video.title}" to ${nextStatus}.`);
    } catch {
      onNotify('Network error updating status.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(video: VideoItem) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/videos/${encodeURIComponent(video.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        onNotify('Could not delete video.', 'error');
        return;
      }
      setSelectedIds((prev) => prev.filter((id) => id !== video.id));
      await onRefresh();
      onNotify(`Deleted "${video.title}".`);
    } catch {
      onNotify('Network error deleting video.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleBulk(action: 'publish' | 'draft' | 'delete') {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch('/api/admin/videos/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ids: selectedIds, action }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        onNotify('Bulk action failed.', 'error');
        return;
      }
      const data = (await res.json()) as { affected: number };
      setSelectedIds([]);
      await onRefresh();
      onNotify(`Updated ${data.affected} video${data.affected === 1 ? '' : 's'} (${action}).`);
    } catch {
      onNotify('Network error running bulk action.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white border border-[#e5e5e5] rounded-[4px] overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-[#ececec] flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[210px] max-w-[340px]">
          <Search className="w-4 h-4 text-[#777] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles, tags, creators..."
            aria-label="Search admin catalog"
            className="w-full h-[36px] pl-9 pr-3 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-[36px] px-2.5 text-[12.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label="Filter by region"
            className="h-[36px] px-2.5 text-[12.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
          >
            <option value="all">All regions</option>
            <option value="sri-lanka">Sri Lanka</option>
            <option value="india">India</option>
            <option value="global">Global</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="h-[36px] px-2.5 text-[12.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
          >
            <option value="all">All status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="px-4 py-2.5 bg-[#fdf6e7] border-b border-[#ecd49c] flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <span className="font-semibold text-[#1a1a1a] tabular-nums">
            {selectedIds.length} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBulk('publish')}
              className="px-3 py-1 font-semibold bg-[#4c9a2a] hover:bg-[#3f8222] text-white rounded-[3px] cursor-pointer disabled:opacity-60"
            >
              Publish
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBulk('draft')}
              className="px-3 py-1 font-semibold bg-[#efefef] hover:bg-[#e0e0e0] text-[#333] rounded-[3px] cursor-pointer disabled:opacity-60"
            >
              Set Draft
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBulk('delete')}
              className="px-3 py-1 font-semibold bg-[#b33a3a] hover:bg-[#932c2c] text-white rounded-[3px] cursor-pointer disabled:opacity-60"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="bg-[#f7f7f7] border-b border-[#e5e5e5] text-[12px] font-semibold text-[#444]">
              <th className="py-3 pl-4 pr-2 w-10">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all videos"
                  className="accent-[#b87b07] w-4 h-4"
                />
              </th>
              <th className="py-3 px-3">Video</th>
              <th className="py-3 px-3 whitespace-nowrap">Category</th>
              <th className="py-3 px-3 whitespace-nowrap">Region</th>
              <th className="py-3 px-3 whitespace-nowrap text-right">Duration</th>
              <th className="py-3 px-3 whitespace-nowrap text-right">Views</th>
              <th className="py-3 px-3 whitespace-nowrap">Status</th>
              <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((video) => {
              const isPublished = (video.status ?? 'published') === 'published';
              return (
                <tr
                  key={video.id}
                  className="border-b border-[#efefef] last:border-b-0 hover:bg-[#fafafa] transition-colors"
                >
                  <td className="py-3 pl-4 pr-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(video.id)}
                      onChange={() => toggleOne(video.id)}
                      aria-label={`Select ${video.title}`}
                      className="accent-[#b87b07] w-4 h-4"
                    />
                  </td>
                  <td className="py-3 px-3 min-w-[260px] max-w-[380px]">
                    <div className="flex items-center gap-3">
                      <div className="w-[84px] aspect-video rounded-[2px] overflow-hidden bg-[#e5e5e5] shrink-0">
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1a1a1a] line-clamp-1">
                          {video.title}
                        </p>
                        <p className="text-[11.5px] text-[#666] truncate">
                          {video.creator} · {video.publishedLabel}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-[#444] whitespace-nowrap">
                    {video.category}
                  </td>
                  <td className="py-3 px-3 text-[#444] whitespace-nowrap">
                    {video.region === 'sri-lanka'
                      ? 'Sri Lanka'
                      : video.region === 'india'
                        ? 'India'
                        : 'Global'}
                  </td>
                  <td className="py-3 px-3 text-right text-[#444] tabular-nums whitespace-nowrap">
                    {video.duration}
                  </td>
                  <td className="py-3 px-3 text-right text-[#444] tabular-nums whitespace-nowrap">
                    {video.viewsLabel}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleStatus(video)}
                      className={`inline-flex items-center gap-1 text-[12px] font-semibold cursor-pointer ${
                        isPublished ? 'text-[#4c9a2a]' : 'text-[#777]'
                      }`}
                    >
                      {isPublished ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                      {isPublished ? 'Published' : 'Draft'}
                    </button>
                  </td>
                  <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Link
                        href={`/video/${video.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open video page"
                        className="p-1.5 text-[#555] hover:text-[#b87b07] rounded-[3px] hover:bg-[#f0f0f0]"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => onEdit(video)}
                        title="Edit video"
                        className="p-1.5 text-[#555] hover:text-[#b87b07] rounded-[3px] hover:bg-[#f0f0f0] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(video)}
                        title="Delete video"
                        className="p-1.5 text-[#555] hover:text-[#b33a3a] rounded-[3px] hover:bg-[#fdf2f2] cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-12 text-center text-[#666]">
                  No videos match your current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
