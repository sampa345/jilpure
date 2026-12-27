'use client';

import React, { useRef, useState } from 'react';
import {
  Link2,
  Search,
  RefreshCw,
  UploadCloud,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Save,
  Globe,
} from 'lucide-react';
import { CATEGORIES, type CategoryInfo, type VideoItem } from '@/lib/videos';
import { EMBED_PROVIDERS, isSafeHttpUrl } from '@/lib/video-providers';
import {
  formatDurationSeconds,
  parseFlexibleDurationToSeconds,
  type ExtractedVideoMetadata,
} from '@/lib/metadata/types';
import { cleanVideoDescription, cleanVideoTitle } from '@/lib/video-text-cleaner';
import { VideoThumbnail } from '../video-thumbnail';
import { TagPicker } from './tag-picker';

interface EmbedImportPanelProps {
  token: string;
  categories?: CategoryInfo[];
  onSuccess: (video: VideoItem) => void;
  onUnauthorized: () => void;
}

export function EmbedImportPanel({
  token,
  categories = CATEGORIES,
  onSuccess,
  onUnauthorized,
}: EmbedImportPanelProps) {
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const [embedUrlInput, setEmbedUrlInput] = useState('');
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetched, setFetched] = useState<ExtractedVideoMetadata | null>(null);

  // Editable preview fields
  const [title, setTitle] = useState('');
  const [durationInput, setDurationInput] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(categories[0]?.name ?? CATEGORIES[0].name);
  const [region, setRegion] = useState<'global' | 'sri-lanka' | 'india'>('global');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [tags, setTags] = useState<string[]>([]);

  const [thumbUploading, setThumbUploading] = useState(false);
  const [thumbError, setThumbError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function handleFetchDetails() {
    const trimmed = embedUrlInput.trim();
    if (!trimmed) {
      setFetchError('Please enter a video embed URL.');
      return;
    }

    setFetching(true);
    setFetchError(null);
    setSaveError(null);
    setThumbError(null);

    try {
      const res = await fetch('/api/admin/metadata/fetch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: trimmed }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json()) as {
        metadata?: ExtractedVideoMetadata;
        error?: string;
      };

      if (!res.ok || !data.metadata) {
        setFetchError(data.error ?? 'Unable to fetch video metadata.');
        return;
      }

      const meta = data.metadata;
      setFetched(meta);
      setTitle(cleanVideoTitle(meta.title ?? ''));
      setDescription(cleanVideoDescription(meta.description ?? ''));
      setThumbnailUrl(meta.thumbnailUrl ?? '');
      setDurationInput(
        meta.durationFormatted ??
          (meta.durationSeconds !== null ? formatDurationSeconds(meta.durationSeconds) : '')
      );
    } catch {
      setFetchError('Network error while contacting metadata extractor.');
    } finally {
      setFetching(false);
    }
  }

  async function handleThumbnailUpload(file: File) {
    setThumbError(null);
    setThumbUploading(true);
    try {
      // 1. Prefer direct signed Supabase Storage upload URL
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
          if (!putRes.ok) {
            throw new Error('Failed to upload thumbnail image to storage.');
          }
          setThumbnailUrl(signData.publicUrl);
          return;
        }
      }

      // 2. Fallback upload endpoint during preview mode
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
        throw new Error(data.error ?? 'Thumbnail upload failed.');
      }
      setThumbnailUrl(data.url);
    } catch (err) {
      setThumbError(err instanceof Error ? err.message : 'Unable to upload thumbnail.');
    } finally {
      setThumbUploading(false);
    }
  }

  async function handleSaveVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!fetched) return;
    setSaveError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3) {
      setSaveError('Please enter a video title (at least 3 characters).');
      return;
    }

    const trimmedThumb = thumbnailUrl.trim();
    if (!trimmedThumb) {
      setSaveError(
        'Please enter a thumbnail URL or upload a thumbnail image before saving.'
      );
      return;
    }

    const parsedSeconds = durationInput.trim()
      ? parseFlexibleDurationToSeconds(durationInput.trim())
      : 0;
    if (durationInput.trim() && parsedSeconds === null) {
      setSaveError('Duration must use MM:SS, HH:MM:SS, or seconds format.');
      return;
    }

    const finalSeconds = parsedSeconds ?? 0;
    const finalFormatted = formatDurationSeconds(finalSeconds);

    const editedStatus =
      fetched.metadataStatus === 'complete'
        ? 'complete'
        : fetched.missingFields.length > 0 &&
            trimmedTitle &&
            trimmedThumb &&
            finalSeconds > 0
          ? 'manual'
          : fetched.metadataStatus;

    setSaving(true);
    try {
      const res = await fetch('/api/admin/videos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: cleanVideoTitle(trimmedTitle, trimmedTitle),
          description: cleanVideoDescription(description),
          category,
          creator: 'VidNest',
          duration: finalFormatted,
          durationSeconds: finalSeconds,
          durationFormatted: finalFormatted,
          thumbnail: trimmedThumb,
          videoUrl: fetched.embedUrl,
          embedUrl: fetched.embedUrl,
          provider: fetched.providerName,
          metadataStatus: editedStatus,
          region: region === 'global' ? null : region,
          status,
          isHD: true,
          beingWatched: false,
          trending: false,
          tags,
        }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json()) as { video?: VideoItem; error?: string };
      if (!res.ok || !data.video) {
        setSaveError(data.error ?? 'Failed to save video.');
        return;
      }

      setEmbedUrlInput('');
      setFetched(null);
      setTitle('');
      setDurationInput('');
      setThumbnailUrl('');
      setDescription('');
      setTags([]);
      onSuccess(data.video);
    } catch {
      setSaveError('Network error while saving video.');
    } finally {
      setSaving(false);
    }
  }

  const parsedDurationPreview = durationInput.trim()
    ? parseFlexibleDurationToSeconds(durationInput.trim())
    : null;

  const hasValidPreviewThumb =
    thumbnailUrl.startsWith('/images/') ||
    thumbnailUrl.startsWith('/api/media/') ||
    isSafeHttpUrl(thumbnailUrl);

  return (
    <div className="space-y-6 max-w-[980px]">
      {/* Step 1: Embed URL Input & Fetch */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5">
        <div className="flex items-start gap-3 mb-4">
          <Link2 className="w-5 h-5 text-[#b87b07] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-[15.5px] font-bold text-[#1a1a1a]">
              Import Video from Embed URL
            </h2>
            <p className="text-[13px] text-[#555555] mt-0.5">
              Paste an embed URL from an approved provider to automatically retrieve title, duration, and thumbnail metadata.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleFetchDetails();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="flex-1">
            <label htmlFor="embed-import-url" className="sr-only">
              Video Embed URL
            </label>
            <input
              id="embed-import-url"
              type="url"
              required
              value={embedUrlInput}
              onChange={(e) => setEmbedUrlInput(e.target.value)}
              placeholder="https://my3cloud.com/e/71d0h510yau2"
              className="w-full h-[40px] px-3 text-[13.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
            />
          </div>

          <button
            type="submit"
            disabled={fetching}
            className="h-[40px] px-5 inline-flex items-center justify-center gap-2 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] disabled:opacity-60 text-white rounded-[3px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {fetching ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Fetching...
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                Fetch Video Details
              </>
            )}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-[#666]">
          <Globe className="w-3.5 h-3.5 text-[#888]" />
          <span>Supported providers:</span>
          {EMBED_PROVIDERS.map((p) => (
            <span
              key={p.id}
              className="px-2 py-0.5 bg-[#f2f2f2] border border-[#e3e3e3] rounded-[2px] text-[#333] font-medium"
            >
              {p.name}
            </span>
          ))}
        </div>

        {fetchError && (
          <div className="mt-4 px-3.5 py-2.5 text-[13px] bg-[#fdf2f2] border border-[#f5c2c2] text-[#9b2c2c] rounded-[3px]">
            {fetchError}
          </div>
        )}
      </div>

      {/* Step 2: Editable Metadata Preview */}
      {fetched && (
        <form
          onSubmit={(e) => void handleSaveVideo(e)}
          className="bg-white border border-[#e5e5e5] rounded-[4px] overflow-hidden"
        >
          {/* Preview Header & Metadata Status */}
          <div className="px-5 py-3.5 bg-[#f7f7f7] border-b border-[#e5e5e5] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-[14.5px] font-bold text-[#1a1a1a]">
                Video Metadata Preview
              </h3>
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold">
                {fetched.metadataStatus === 'complete' ? (
                  <span className="inline-flex items-center gap-1 text-[#2f6e17]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4c9a2a]" />
                    Complete
                  </span>
                ) : fetched.metadataStatus === 'partial' ? (
                  <span className="inline-flex items-center gap-1 text-[#8a5d05]">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#b87b07]" />
                    Partial — fill missing fields
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#9b2c2c]">
                    <XCircle className="w-3.5 h-3.5 text-[#b33a3a]" />
                    Manual entry needed
                  </span>
                )}
              </span>
            </div>

            <button
              type="button"
              disabled={fetching}
              onClick={() => void handleFetchDetails()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold bg-white border border-[#d4d4d4] hover:border-[#b87b07] text-[#262626] rounded-[3px] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${fetching ? 'animate-spin' : ''}`} />
              Retry Fetch
            </button>
          </div>

          <div className="p-5 space-y-5">
            {fetched.warnings.length > 0 && (
              <div className="px-4 py-3 text-[12.5px] bg-[#fdf6e7] border border-[#ebd39d] text-[#6e4c06] rounded-[3px] space-y-1">
                {fetched.warnings.map((w, idx) => (
                  <p key={idx}>{w}</p>
                ))}
              </div>
            )}

            {saveError && (
              <div className="px-3.5 py-2.5 text-[13px] bg-[#fdf2f2] border border-[#f5c2c2] text-[#9b2c2c] rounded-[3px]">
                {saveError}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Thumbnail Column */}
              <div className="lg:col-span-5 space-y-3">
                <div className="relative aspect-video w-full bg-[#1a1a1a] rounded-[3px] overflow-hidden border border-[#dcdcdc] flex items-center justify-center">
                  {hasValidPreviewThumb ? (
                    <VideoThumbnail
                      src={thumbnailUrl}
                      alt={title || 'Video thumbnail preview'}
                      fallbackText="Thumbnail preview"
                    />
                  ) : (
                    <div className="text-center px-4 text-white/75">
                      <ImageIcon className="w-8 h-8 mx-auto mb-1.5 text-white/50" />
                      <p className="text-[12.5px] font-medium">
                        No thumbnail retrieved
                      </p>
                      <p className="text-[11px] text-white/55 mt-0.5">
                        Upload an image or paste a URL below
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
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
                    disabled={thumbUploading}
                    onClick={() => thumbInputRef.current?.click()}
                    className="w-full h-[36px] inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] text-[#222] rounded-[3px] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {thumbUploading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Uploading thumbnail...
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-3.5 h-3.5" />
                        Upload Thumbnail Image
                      </>
                    )}
                  </button>

                  <div>
                    <label
                      htmlFor="import-thumb-url"
                      className="block text-[11.5px] font-medium text-[#555] mb-1"
                    >
                      Or enter thumbnail image URL *
                    </label>
                    <input
                      id="import-thumb-url"
                      type="text"
                      required
                      value={thumbnailUrl}
                      onChange={(e) => setThumbnailUrl(e.target.value)}
                      placeholder="https://... or /images/..."
                      className="w-full h-[36px] px-3 text-[12.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                    />
                  </div>
                  {thumbError && (
                    <p className="text-[12px] text-[#9b2c2c]">{thumbError}</p>
                  )}
                </div>
              </div>

              {/* Editable Fields Column */}
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px] bg-[#fafafa] border border-[#ececec] rounded-[3px] p-3">
                  <div>
                    <p className="text-[#666] text-[11px]">Provider</p>
                    <p className="font-bold text-[#1a1a1a]">{fetched.providerName}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[#666] text-[11px]">Sources Checked</p>
                    <p className="font-medium text-[#333] truncate">
                      {fetched.sourcesUsed.join(', ')}
                    </p>
                  </div>
                  <div className="sm:col-span-2 min-w-0">
                    <p className="text-[#666] text-[11px]">Embed URL</p>
                    <p className="font-mono text-[12px] text-[#333] truncate">
                      {fetched.embedUrl}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="import-title"
                    className="block text-[12.5px] font-semibold text-[#262626] mb-1"
                  >
                    Video Title *
                    {fetched.missingFields.includes('title') && (
                      <span className="ml-2 text-[11px] font-normal text-[#b87b07]">
                        (not retrieved — enter manually)
                      </span>
                    )}
                  </label>
                  <input
                    id="import-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter video title"
                    className="w-full h-[38px] px-3 text-[13.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="import-duration"
                      className="block text-[12.5px] font-semibold text-[#262626] mb-1"
                    >
                      Duration (MM:SS)
                    </label>
                    <input
                      id="import-duration"
                      type="text"
                      value={durationInput}
                      onChange={(e) => setDurationInput(e.target.value)}
                      onBlur={() => {
                        const secs = parseFlexibleDurationToSeconds(durationInput);
                        if (secs !== null) {
                          setDurationInput(formatDurationSeconds(secs));
                        }
                      }}
                      placeholder="e.g. 04:30 or 270"
                      className="w-full h-[38px] px-3 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07] tabular-nums"
                    />
                    <p className="text-[11px] text-[#666] mt-0.5 tabular-nums">
                      {parsedDurationPreview !== null
                        ? `${formatDurationSeconds(parsedDurationPreview)} (${parsedDurationPreview}s)`
                        : fetched.missingFields.includes('duration')
                          ? 'Enter MM:SS, 12m 30s, or seconds'
                          : 'MM:SS, HH:MM:SS, or sec'}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="import-category"
                      className="block text-[12.5px] font-semibold text-[#262626] mb-1"
                    >
                      Category
                    </label>
                    <select
                      id="import-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full h-[38px] px-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                    >
                      {categories.map((c) => (
                        <option key={c.slug} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="import-region"
                      className="block text-[12.5px] font-semibold text-[#262626] mb-1"
                    >
                      Page / Region
                    </label>
                    <select
                      id="import-region"
                      value={region}
                      onChange={(e) =>
                        setRegion(e.target.value as 'global' | 'sri-lanka' | 'india')
                      }
                      className="w-full h-[38px] px-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                    >
                      <option value="global">Global Feed</option>
                      <option value="sri-lanka">Sri Lanka</option>
                      <option value="india">India</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="import-description"
                      className="block text-[12.5px] font-semibold text-[#262626] mb-1"
                    >
                      Description (optional)
                    </label>
                    <textarea
                      id="import-description"
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Short description for this video..."
                      className="w-full p-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07] resize-y"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="import-status"
                      className="block text-[12.5px] font-semibold text-[#262626] mb-1"
                    >
                      Status
                    </label>
                    <select
                      id="import-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                      className="w-full h-[38px] px-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>
                </div>

                <TagPicker
                  id="import-tags"
                  label="Tags (optional)"
                  value={tags}
                  onChange={setTags}
                  disabled={saving}
                />

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#efefef]">
                  <button
                    type="button"
                    disabled={fetching}
                    onClick={() => void handleFetchDetails()}
                    className="h-[38px] px-4 inline-flex items-center gap-1.5 text-[13px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] text-[#333] rounded-[3px] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${fetching ? 'animate-spin' : ''}`} />
                    Retry Fetch
                  </button>
                  <button
                    type="submit"
                    disabled={saving || thumbUploading}
                    className="h-[38px] px-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] disabled:opacity-60 text-white rounded-[3px] transition-colors cursor-pointer"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        Save Video
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
