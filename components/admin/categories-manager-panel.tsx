'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  FolderTree,
  Plus,
  Pencil,
  Trash2,
  UploadCloud,
  Check,
  X,
  Loader2,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import type { CategoryInfo, VideoItem } from '@/lib/videos';
import { VideoThumbnail } from '../video-thumbnail';

const PRESET_THUMBNAILS = [
  { label: 'Coastal', url: '/images/travel-coast.jpg' },
  { label: 'Street Food', url: '/images/cooking-street.jpg' },
  { label: 'Studio', url: '/images/tech-studio.jpg' },
  { label: 'Mountain', url: '/images/nature-mountain.jpg' },
  { label: 'Music', url: '/images/music-session.jpg' },
  { label: 'Outdoor', url: '/images/fitness-outdoor.jpg' },
];

interface CategoriesManagerPanelProps {
  categories: CategoryInfo[];
  videos: VideoItem[];
  tableReady: boolean;
  token: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onUnauthorized: () => void;
}

export function CategoriesManagerPanel({
  categories,
  videos,
  tableReady,
  token,
  onRefresh,
  onNotify,
  onUnauthorized,
}: CategoriesManagerPanelProps) {
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const [editing, setEditing] = useState<CategoryInfo | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnail, setThumbnail] = useState('/images/travel-coast.jpg');

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const autoSlug = (slug || name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  function startCreate() {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setThumbnail('/images/travel-coast.jpg');
  }

  function startEdit(cat: CategoryInfo) {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description);
    setThumbnail(cat.thumbnail || '/images/travel-coast.jpg');
    setConfirmDeleteId(null);
  }

  async function handleThumbnailUpload(file: File) {
    setUploading(true);
    try {
      const signRes = await fetch('/api/admin/upload-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kind: 'thumbnail',
          contentType: file.type,
          size: file.size,
        }),
      });

      if (signRes.status === 401) {
        onUnauthorized();
        return;
      }

      if (signRes.ok) {
        const signData = (await signRes.json()) as {
          mode?: string;
          signedUrl?: string;
          publicUrl?: string;
        };
        if (signData.mode === 'signed-url' && signData.signedUrl && signData.publicUrl) {
          const putRes = await fetch(signData.signedUrl, {
            method: 'PUT',
            headers: { 'Content-Type': file.type },
            body: file,
          });
          if (!putRes.ok) throw new Error('Storage upload failed.');
          setThumbnail(signData.publicUrl);
          return;
        }
      }

      const formData = new FormData();
      formData.append('kind', 'thumbnail');
      formData.append('file', file);

      const uploadRes = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (uploadRes.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await uploadRes.json()) as { url?: string; error?: string };
      if (!uploadRes.ok || !data.url) {
        throw new Error(data.error ?? 'Upload failed.');
      }
      setThumbnail(data.url);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to upload category thumbnail.',
        'error'
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      onNotify('Category name must be at least 2 characters.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const targetId = editing?.id ?? editing?.slug;
      const endpoint = editing && targetId
        ? `/api/admin/categories/${encodeURIComponent(targetId)}`
        : '/api/admin/categories';
      const method = editing ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: trimmedName,
          slug: slug.trim() || undefined,
          description: description.trim(),
          thumbnail: thumbnail.trim() || '/images/travel-coast.jpg',
        }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        category?: CategoryInfo;
        error?: string;
      };
      if (!res.ok || !data.category) {
        onNotify(data.error ?? 'Failed to save category.', 'error');
        return;
      }

      await onRefresh();
      onNotify(
        editing
          ? `Updated category "${data.category.name}".`
          : `Created category "${data.category.name}".`
      );
      startCreate();
    } catch {
      onNotify('Network error saving category.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(cat: CategoryInfo) {
    const targetId = cat.id ?? cat.slug;
    setBusyId(targetId);
    try {
      const res = await fetch(`/api/admin/categories/${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onNotify(data.error ?? 'Could not delete category.', 'error');
        return;
      }
      if (editing && (editing.id === cat.id || editing.slug === cat.slug)) {
        startCreate();
      }
      setConfirmDeleteId(null);
      await onRefresh();
      onNotify(`Deleted category "${cat.name}".`);
    } catch {
      onNotify('Network error deleting category.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left 4 cols: Add / Edit Category Form */}
      <div className="xl:col-span-4 space-y-4">
        {!tableReady && (
          <div className="px-4 py-3 text-[12.5px] bg-[#fff8eb] border border-[#f0cf8e] text-[#8a5d05] rounded-[4px] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Supabase update needed</p>
              <p className="mt-0.5">
                Run the latest <code className="font-mono text-[11px]">schema.sql</code> in Supabase SQL Editor (available in the <strong>Supabase &amp; SQL</strong> tab) to enable saving custom categories.
              </p>
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-white border border-[#e5e5e5] rounded-[4px] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ececec]">
            <h2 className="text-[15px] font-bold text-[#1a1a1a] flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-[#b87b07]" />
              {editing ? `Edit: ${editing.name}` : 'Add New Category'}
            </h2>
            {editing && (
              <button
                type="button"
                onClick={startCreate}
                className="text-[12px] font-medium text-[#666] hover:text-[#1a1a1a] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="cat-name"
              className="block text-[12.5px] font-semibold text-[#262626] mb-1"
            >
              Category Name *
            </label>
            <input
              id="cat-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Short Films"
              className="w-full h-[38px] px-3 text-[13.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
            />
          </div>

          <div>
            <label
              htmlFor="cat-slug"
              className="block text-[12.5px] font-semibold text-[#262626] mb-1"
            >
              URL Slug (optional)
            </label>
            <input
              id="cat-slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="auto-generated from name"
              className="w-full h-[36px] px-3 text-[13px] font-mono bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
            />
            {autoSlug && (
              <p className="mt-1 text-[11.5px] text-[#666] truncate">
                Link: <span className="font-mono text-[#333]">/categories/{autoSlug}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="cat-description"
              className="block text-[12.5px] font-semibold text-[#262626] mb-1"
            >
              Description
            </label>
            <textarea
              id="cat-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary shown on the category page..."
              className="w-full p-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07] resize-y"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="cat-thumb"
              className="block text-[12.5px] font-semibold text-[#262626]"
            >
              Cover Image
            </label>
            <div className="relative aspect-video w-full bg-[#242424] rounded-[3px] overflow-hidden border border-[#dcdcdc]">
              <VideoThumbnail
                src={thumbnail}
                alt={name || 'Category cover'}
                fallbackText={name || 'Cover preview'}
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={thumbInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleThumbnailUpload(f);
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => thumbInputRef.current?.click()}
                className="h-[34px] px-3 inline-flex items-center gap-1.5 text-[12px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] text-[#222] rounded-[3px] cursor-pointer disabled:opacity-60 shrink-0"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-3.5 h-3.5" />
                    Upload
                  </>
                )}
              </button>
              <input
                id="cat-thumb"
                type="text"
                value={thumbnail}
                onChange={(e) => setThumbnail(e.target.value)}
                placeholder="https://... or /images/..."
                className="flex-1 min-w-0 h-[34px] px-2.5 text-[12.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              />
            </div>

            <div className="grid grid-cols-6 gap-1.5 pt-1">
              {PRESET_THUMBNAILS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setThumbnail(preset.url)}
                  title={preset.label}
                  className={`relative aspect-video rounded-[2px] overflow-hidden border-2 cursor-pointer ${
                    thumbnail === preset.url
                      ? 'border-[#b87b07]'
                      : 'border-transparent hover:border-[#999]'
                  }`}
                >
                  <VideoThumbnail src={preset.url} alt={preset.label} />
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || uploading}
            className="w-full h-[38px] inline-flex items-center justify-center gap-1.5 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] disabled:opacity-60 text-white rounded-[3px] transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : editing ? (
              <>
                <Check className="w-4 h-4" />
                Update Category
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Add Category
              </>
            )}
          </button>
        </form>
      </div>

      {/* Right 8 cols: Categories List */}
      <div className="xl:col-span-8">
        <div className="bg-white border border-[#e5e5e5] rounded-[4px] overflow-hidden">
          <div className="px-4 py-3.5 bg-[#f7f7f7] border-b border-[#e5e5e5] flex items-center justify-between">
            <h3 className="text-[14.5px] font-bold text-[#1a1a1a]">
              All Categories ({categories.length})
            </h3>
            <span className="text-[12px] text-[#666]">
              Shown in navigation, filters, and upload forms
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#fafafa] border-b border-[#e5e5e5] text-[12px] font-semibold text-[#444]">
                  <th className="py-2.5 pl-4 pr-3">Category</th>
                  <th className="py-2.5 px-3">Slug</th>
                  <th className="py-2.5 px-3 text-right">Videos</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => {
                  const rowKey = cat.id ?? cat.slug;
                  const videoCount = videos.filter((v) => v.categorySlug === cat.slug).length;
                  const isDeleting = confirmDeleteId === rowKey;
                  const isBusy = busyId === rowKey;

                  return (
                    <tr
                      key={rowKey}
                      className="border-b border-[#efefef] last:border-b-0 hover:bg-[#fafafa]"
                    >
                      <td className="py-3 pl-4 pr-3 min-w-[230px]">
                        <div className="flex items-center gap-3">
                          <div className="w-16 aspect-video rounded-[2px] overflow-hidden bg-[#242424] shrink-0">
                            <VideoThumbnail src={cat.thumbnail} alt={cat.name} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1a1a1a] truncate">
                              {cat.name}
                            </p>
                            {cat.description && (
                              <p className="text-[11.5px] text-[#666] line-clamp-1">
                                {cat.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#555] whitespace-nowrap">
                        {cat.slug}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#333] font-medium whitespace-nowrap">
                        {videoCount}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        {isDeleting ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(cat)}
                              className="px-2.5 py-1 text-[11.5px] font-semibold bg-[#b33a3a] hover:bg-[#932c2c] text-white rounded-[3px] cursor-pointer disabled:opacity-60"
                            >
                              {isBusy ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-[11.5px] font-medium bg-[#efefef] hover:bg-[#e2e2e2] text-[#333] rounded-[3px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <Link
                              href={`/categories/${cat.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open category page"
                              className="p-1.5 text-[#555] hover:text-[#b87b07] rounded-[3px] hover:bg-[#f0f0f0]"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => startEdit(cat)}
                              title="Edit category"
                              className="p-1.5 text-[#555] hover:text-[#b87b07] rounded-[3px] hover:bg-[#f0f0f0] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rowKey)}
                              title="Delete category"
                              className="p-1.5 text-[#555] hover:text-[#b33a3a] rounded-[3px] hover:bg-[#fdf2f2] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {categories.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-[#666]">
                      No categories yet. Add your first category on the left.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
