'use client';

import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  Film,
  Image as ImageIcon,
  X,
  Plus,
  Check,
  Loader2,
  Eye,
  ThumbsUp,
  Link2,
} from 'lucide-react';
import { CATEGORIES, type CategoryInfo, type VideoItem } from '@/lib/videos';
import { resolveVideoSource } from '@/lib/video-providers';
import {
  formatDurationSeconds,
  parseFlexibleDurationToSeconds,
} from '@/lib/metadata/types';
import { VideoThumbnail } from '../video-thumbnail';

const PRESET_THUMBNAILS = [
  { label: 'Coastal Cliff', url: '/images/travel-coast.jpg' },
  { label: 'Wok Cooking', url: '/images/cooking-street.jpg' },
  { label: 'Studio Desk', url: '/images/tech-studio.jpg' },
  { label: 'Tea Hills', url: '/images/nature-mountain.jpg' },
  { label: 'Acoustic Studio', url: '/images/music-session.jpg' },
  { label: 'Alpine Ridge', url: '/images/fitness-outdoor.jpg' },
];

interface VideoUploaderFormProps {
  token: string;
  categories?: CategoryInfo[];
  editingVideo?: VideoItem | null;
  onSuccess: (video: VideoItem, isEdit: boolean) => void;
  onCancel?: () => void;
  onUnauthorized: () => void;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '04:00';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function VideoUploaderForm({
  token,
  categories = CATEGORIES,
  editingVideo,
  onSuccess,
  onCancel,
  onUnauthorized,
}: VideoUploaderFormProps) {
  const videoInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(editingVideo?.title ?? '');
  const [description, setDescription] = useState(editingVideo?.description ?? '');
  const [highlightPhrase, setHighlightPhrase] = useState(editingVideo?.highlightPhrase ?? '');
  const [category, setCategory] = useState(
    editingVideo?.category ?? categories[0]?.name ?? CATEGORIES[0].name
  );
  const [creator, setCreator] = useState(editingVideo?.creator ?? 'VidNest Studio');
  const [duration, setDuration] = useState(editingVideo?.duration ?? '04:00');
  const [region, setRegion] = useState<'global' | 'sri-lanka' | 'india'>(
    editingVideo?.region ?? 'global'
  );
  const [status, setStatus] = useState<'published' | 'draft'>(
    editingVideo?.status ?? 'published'
  );
  const [tags, setTags] = useState<string[]>(editingVideo?.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [isHD, setIsHD] = useState(editingVideo?.isHD ?? true);
  const [beingWatched, setBeingWatched] = useState(editingVideo?.beingWatched ?? true);
  const [trending, setTrending] = useState(editingVideo?.trending ?? false);

  const [thumbnail, setThumbnail] = useState(editingVideo?.thumbnail ?? '/images/travel-coast.jpg');
  const [videoUrl, setVideoUrl] = useState(editingVideo?.videoUrl ?? '');
  const [videoMeta, setVideoMeta] = useState<string | null>(null);
  const [thumbMeta, setThumbMeta] = useState<string | null>(null);

  const [videoUploading, setVideoUploading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [thumbUploading, setThumbUploading] = useState(false);
  const [thumbProgress, setThumbProgress] = useState(0);
  const [videoDragOver, setVideoDragOver] = useState(false);
  const [thumbDragOver, setThumbDragOver] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slugPreview = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  async function uploadFile(
    file: File,
    kind: 'video' | 'thumbnail',
    onProgress: (pct: number) => void
  ): Promise<{ url: string; filename: string; size: number }> {
    // 1. Try direct browser-to-Supabase signed upload (ideal for Cloudflare Workers)
    const signRes = await fetch('/api/admin/upload-url', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        kind,
        contentType: file.type,
        size: file.size,
      }),
    });

    if (signRes.status === 401) {
      onUnauthorized();
      throw new Error('Session expired. Please sign in again.');
    }

    if (signRes.ok) {
      const signData = (await signRes.json()) as {
        mode?: string;
        signedUrl?: string;
        publicUrl?: string;
        path?: string;
      };

      if (signData.mode === 'signed-url' && signData.signedUrl && signData.publicUrl) {
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', signData.signedUrl!);
          xhr.setRequestHeader('Content-Type', file.type);

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              onProgress(Math.round((event.loaded / event.total) * 100));
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else {
              reject(new Error('Direct storage upload failed.'));
            }
          };

          xhr.onerror = () => reject(new Error('Network error uploading directly to storage.'));
          xhr.send(file);
        });

        return {
          url: signData.publicUrl,
          filename: signData.path ?? file.name,
          size: file.size,
        };
      }
    } else {
      const errData = (await signRes.json().catch(() => ({}))) as { error?: string };
      if (errData.error) throw new Error(errData.error);
    }

    // 2. Fallback to /api/admin/upload during preview when Supabase env vars are unset
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('kind', kind);
      formData.append('file', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/admin/upload');
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status === 401) {
          onUnauthorized();
          reject(new Error('Session expired. Please sign in again.'));
          return;
        }
        try {
          const parsed = JSON.parse(xhr.responseText) as {
            url?: string;
            filename?: string;
            size?: number;
            error?: string;
          };
          if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
            resolve({
              url: parsed.url,
              filename: parsed.filename ?? file.name,
              size: parsed.size ?? file.size,
            });
          } else {
            reject(new Error(parsed.error ?? 'Upload failed.'));
          }
        } catch {
          reject(new Error('Unexpected upload response.'));
        }
      };

      xhr.onerror = () => reject(new Error('Network error during upload.'));
      xhr.send(formData);
    });
  }

  async function handleVideoFile(file: File) {
    setError(null);
    // Auto-detect video duration from browser metadata
    try {
      const tempUrl = URL.createObjectURL(file);
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.onloadedmetadata = () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          setDuration(formatDuration(probe.duration));
        }
        URL.revokeObjectURL(tempUrl);
      };
      probe.onerror = () => URL.revokeObjectURL(tempUrl);
      probe.src = tempUrl;
    } catch {
      // Ignore metadata probe errors
    }

    setVideoUploading(true);
    setVideoProgress(0);
    try {
      const res = await uploadFile(file, 'video', setVideoProgress);
      setVideoUrl(res.url);
      setVideoMeta(`${file.name} · ${formatBytes(res.size)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setVideoUploading(false);
    }
  }

  async function handleThumbFile(file: File) {
    setError(null);
    setThumbUploading(true);
    setThumbProgress(0);
    try {
      const res = await uploadFile(file, 'thumbnail', setThumbProgress);
      setThumbnail(res.url);
      setThumbMeta(`${file.name} · ${formatBytes(res.size)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thumbnail upload failed.');
    } finally {
      setThumbUploading(false);
    }
  }

  function addTagFromDraft() {
    const cleaned = tagDraft.trim().replace(/,+/g, '');
    if (!cleaned) return;
    if (tags.length >= 20) return;
    if (!tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagDraft('');
  }

  function handleTagKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTagFromDraft();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError('Please enter a video title.');
      return;
    }
    if (!thumbnail.trim()) {
      setError('Please select or upload a thumbnail image.');
      return;
    }

    setSubmitting(true);
    try {
      const parsedDurationSecs = parseFlexibleDurationToSeconds(duration);
      const formattedDuration =
        parsedDurationSecs !== null
          ? formatDurationSeconds(parsedDurationSecs)
          : duration.trim() || '04:00';

      const payload = {
        title: title.trim(),
        description: description.trim(),
        highlightPhrase: highlightPhrase.trim(),
        category,
        creator: creator.trim() || 'VidNest Studio',
        duration: formattedDuration,
        ...(parsedDurationSecs !== null ? { durationSeconds: parsedDurationSecs } : {}),
        tags,
        thumbnail: thumbnail.trim(),
        videoUrl: videoUrl.trim(),
        region: region === 'global' ? null : region,
        status,
        isHD,
        beingWatched,
        trending,
      };

      const endpoint = editingVideo
        ? `/api/admin/videos/${encodeURIComponent(editingVideo.id)}`
        : '/api/admin/videos';
      const method = editingVideo ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json()) as { video?: VideoItem; error?: string };
      if (!res.ok || !data.video) {
        setError(data.error ?? 'Failed to save video.');
        return;
      }

      onSuccess(data.video, Boolean(editingVideo));

      if (!editingVideo) {
        setTitle('');
        setDescription('');
        setHighlightPhrase('');
        setTags([]);
        setTagDraft('');
        setVideoUrl('');
        setVideoMeta(null);
        setThumbMeta(null);
        setDuration('04:00');
      }
    } catch {
      setError('Network error while saving video.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left 8 columns: Media Upload + Metadata */}
      <div className="xl:col-span-8 space-y-5">
        {error && (
          <div className="px-4 py-3 text-[13px] font-medium bg-[#fdf2f2] border border-[#f5c2c2] text-[#9b2c2c] rounded-[4px]">
            {error}
          </div>
        )}

        {/* Video File Dropzone */}
        <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-[14.5px] font-bold text-[#1a1a1a] flex items-center gap-2">
              <Film className="w-4 h-4 text-[#b87b07]" />
              Video File
            </h3>
            <span className="text-[12px] text-[#666666]">MP4, WebM, MOV · Max 500 MB</span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setVideoDragOver(true);
            }}
            onDragLeave={() => setVideoDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setVideoDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleVideoFile(f);
            }}
            onClick={() => videoInputRef.current?.click()}
            className={`border-2 border-dashed rounded-[4px] p-6 text-center transition-colors cursor-pointer ${
              videoDragOver
                ? 'border-[#b87b07] bg-[#fdf6e7]'
                : 'border-[#d4d4d4] bg-[#fafafa] hover:border-[#b87b07]'
            }`}
          >
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleVideoFile(f);
              }}
            />

            {videoUploading ? (
              <div className="max-w-xs mx-auto">
                <Loader2 className="w-6 h-6 text-[#b87b07] animate-spin mx-auto mb-2" />
                <p className="text-[13px] font-semibold text-[#1a1a1a] mb-2 tabular-nums">
                  Uploading video... {videoProgress}%
                </p>
                <div className="w-full h-2 bg-[#e5e5e5] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#b87b07] transition-all duration-150"
                    style={{ width: `${videoProgress}%` }}
                  />
                </div>
              </div>
            ) : videoUrl ? (
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#4c9a2a]">
                  <Check className="w-4 h-4" />
                  Video ready
                </div>
                <p className="text-[12px] text-[#555] truncate max-w-md mx-auto">
                  {videoMeta ?? videoUrl}
                </p>
                <p className="text-[11.5px] text-[#b87b07] font-medium">
                  Click or drop another file to replace
                </p>
              </div>
            ) : (
              <div>
                <UploadCloud className="w-8 h-8 text-[#888] mx-auto mb-2" />
                <p className="text-[13.5px] font-semibold text-[#1a1a1a]">
                  Drag and drop your video here, or click to browse
                </p>
                <p className="text-[12px] text-[#666] mt-0.5">
                  Duration is detected automatically from video metadata
                </p>
              </div>
            )}
          </div>

          <div className="mt-3">
            <label
              htmlFor="video-url-input"
              className="flex items-center gap-1.5 text-[12px] font-medium text-[#555] mb-1"
            >
              <Link2 className="w-3.5 h-3.5" />
              Or paste MP4, HLS (.m3u8), or embed URL (My3Cloud, DoodStream, PeeStream, Dropload)
            </label>
            <input
              id="video-url-input"
              type="text"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://... (.mp4, .m3u8, My3Cloud, DoodStream, PeeStream, Dropload)"
              className="w-full h-[36px] px-3 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
            />
            {videoUrl.trim() && (() => {
              const detected = resolveVideoSource(videoUrl);
              if (detected.type === 'invalid') {
                return (
                  <p className="mt-1.5 text-[11.5px] font-medium text-[#9b2c2c]">
                    {detected.reason}
                  </p>
                );
              }
              if (detected.type === 'unavailable') return null;
              return (
                <p className="mt-1.5 text-[11.5px] font-medium text-[#2f6e17]">
                  Detected player mode:{' '}
                  <strong>{detected.label}</strong>{' '}
                  {detected.type === 'iframe' ? '(iframe embed)' : '(Video.js 10)'}
                </p>
              );
            })()}
          </div>
        </div>

        {/* Thumbnail Upload Dropzone */}
        <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-[14.5px] font-bold text-[#1a1a1a] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#b87b07]" />
              Thumbnail Cover
            </h3>
            <span className="text-[12px] text-[#666666]">JPG, PNG, WebP · 16:9 recommended</span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setThumbDragOver(true);
            }}
            onDragLeave={() => setThumbDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setThumbDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleThumbFile(f);
            }}
            onClick={() => thumbInputRef.current?.click()}
            className={`border-2 border-dashed rounded-[4px] p-4 text-center transition-colors cursor-pointer ${
              thumbDragOver
                ? 'border-[#b87b07] bg-[#fdf6e7]'
                : 'border-[#d4d4d4] bg-[#fafafa] hover:border-[#b87b07]'
            }`}
          >
            <input
              ref={thumbInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleThumbFile(f);
              }}
            />

            {thumbUploading ? (
              <p className="text-[13px] font-semibold text-[#b87b07] tabular-nums py-2">
                Uploading thumbnail... {thumbProgress}%
              </p>
            ) : (
              <p className="text-[13px] font-medium text-[#333] py-1">
                {thumbMeta
                  ? `Uploaded: ${thumbMeta} (click to change)`
                  : 'Drop a custom thumbnail image here, or click to upload'}
              </p>
            )}
          </div>

          <div className="mt-3">
            <p className="text-[12px] font-medium text-[#555] mb-2">
              Quick preset thumbnails
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {PRESET_THUMBNAILS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => {
                    setThumbnail(preset.url);
                    setThumbMeta(null);
                  }}
                  title={preset.label}
                  className={`relative aspect-video rounded-[3px] overflow-hidden border-2 transition-all cursor-pointer ${
                    thumbnail === preset.url
                      ? 'border-[#b87b07] ring-1 ring-[#b87b07]'
                      : 'border-transparent hover:border-[#999]'
                  }`}
                >
                  <VideoThumbnail src={preset.url} alt={preset.label} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Metadata Details */}
        <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5 space-y-4">
          <h3 className="text-[14.5px] font-bold text-[#1a1a1a]">
            Video Details
          </h3>

          <div>
            <label
              htmlFor="video-title"
              className="block text-[12.5px] font-semibold text-[#262626] mb-1"
            >
              Title *
            </label>
            <input
              id="video-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Misty dawn hike across Ella Rock in 4K"
              className="w-full h-[38px] px-3 text-[13.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
            />
            {slugPreview && (
              <p className="mt-1 text-[11.5px] text-[#777] truncate">
                URL slug: <span className="font-medium text-[#444]">/video/{slugPreview}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label
                htmlFor="video-category"
                className="block text-[12.5px] font-semibold text-[#262626] mb-1"
              >
                Category
              </label>
              <select
                id="video-category"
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
                htmlFor="video-region"
                className="block text-[12.5px] font-semibold text-[#262626] mb-1"
              >
                Page / Region
              </label>
              <select
                id="video-region"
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

            <div>
              <label
                htmlFor="video-duration"
                className="block text-[12.5px] font-semibold text-[#262626] mb-1"
              >
                Duration (MM:SS)
              </label>
              <input
                id="video-duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                onBlur={() => {
                  const secs = parseFlexibleDurationToSeconds(duration);
                  if (secs !== null) {
                    setDuration(formatDurationSeconds(secs));
                  }
                }}
                placeholder="04:30 or seconds"
                className="w-full h-[38px] px-3 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="video-status"
                className="block text-[12.5px] font-semibold text-[#262626] mb-1"
              >
                Status
              </label>
              <select
                id="video-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                className="w-full h-[38px] px-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="video-creator"
                className="block text-[12.5px] font-semibold text-[#262626] mb-1"
              >
                Creator / Author
              </label>
              <input
                id="video-creator"
                type="text"
                value={creator}
                onChange={(e) => setCreator(e.target.value)}
                className="w-full h-[38px] px-3 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              />
            </div>

            <div>
              <label
                htmlFor="video-highlight"
                className="block text-[12.5px] font-semibold text-[#262626] mb-1"
              >
                Description Highlight Link (optional)
              </label>
              <input
                id="video-highlight"
                type="text"
                value={highlightPhrase}
                onChange={(e) => setHighlightPhrase(e.target.value)}
                placeholder="Phrase inside description to highlight"
                className="w-full h-[38px] px-3 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              />
            </div>
          </div>

          {/* Tags Editor */}
          <div>
            <label
              htmlFor="video-tags"
              className="block text-[12.5px] font-semibold text-[#262626] mb-1"
            >
              Tags
            </label>
            <div className="flex items-center gap-2">
              <input
                id="video-tags"
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Type a tag and press Enter..."
                className="flex-1 h-[36px] px-3 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              />
              <button
                type="button"
                onClick={addTagFromDraft}
                className="h-[36px] px-3 inline-flex items-center gap-1 text-[12.5px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] text-[#222] rounded-[3px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium bg-[#f2f2f2] text-[#333] rounded-[3px]"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => setTags((prev) => prev.filter((item) => item !== t))}
                      aria-label={`Remove ${t}`}
                      className="text-[#777] hover:text-[#b33a3a] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="video-description"
              className="block text-[12.5px] font-semibold text-[#262626] mb-1"
            >
              Description
            </label>
            <textarea
              id="video-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write a clear summary of this video..."
              className="w-full p-3 text-[13.5px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07] resize-y"
            />
          </div>

          {/* Placement Flags */}
          <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-[#efefef]">
            <label className="inline-flex items-center gap-2 text-[13px] text-[#333] cursor-pointer">
              <input
                type="checkbox"
                checked={isHD}
                onChange={(e) => setIsHD(e.target.checked)}
                className="accent-[#b87b07] w-4 h-4"
              />
              HD Badge
            </label>
            <label className="inline-flex items-center gap-2 text-[13px] text-[#333] cursor-pointer">
              <input
                type="checkbox"
                checked={beingWatched}
                onChange={(e) => setBeingWatched(e.target.checked)}
                className="accent-[#b87b07] w-4 h-4"
              />
              Feature in &ldquo;Videos being Watched&rdquo;
            </label>
            <label className="inline-flex items-center gap-2 text-[13px] text-[#333] cursor-pointer">
              <input
                type="checkbox"
                checked={trending}
                onChange={(e) => setTrending(e.target.checked)}
                className="accent-[#b87b07] w-4 h-4"
              />
              Include in Trending
            </label>
          </div>
        </div>
      </div>

      {/* Right 4 columns: Live Card Preview & Submit */}
      <div className="xl:col-span-4 space-y-5">
        <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5 sticky top-[120px]">
          <h3 className="text-[14px] font-bold text-[#1a1a1a] mb-3">
            Live Card Preview
          </h3>

          <div className="max-w-[280px]">
            <div className="relative aspect-video w-full overflow-hidden rounded-[3px] bg-[#242424]">
              {thumbnail && (
                <VideoThumbnail
                  src={thumbnail}
                  alt={title || 'Thumbnail preview'}
                />
              )}
              {isHD && (
                <span className="absolute top-1.5 right-1.5 px-1.5 py-[1px] text-[10px] font-extrabold italic text-white bg-black/70 rounded-[2px]">
                  HD
                </span>
              )}
              <span className="absolute bottom-1.5 left-1.5 px-1.5 py-[2px] text-[11px] font-medium text-white bg-black/75 rounded-[2px] tabular-nums">
                {duration || '04:00'}
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold leading-[1.35] text-[#1a1a1a] line-clamp-2 min-h-[35px]">
              {title || 'Your video title will appear here'}
            </p>
            <div className="mt-1 flex items-center gap-3 text-[11.5px] text-[#666666] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                {editingVideo?.viewsLabel ?? '0'}
              </span>
              <span className="inline-flex items-center gap-1 text-[#4c9a2a] font-medium">
                <ThumbsUp className="w-3 h-3 fill-[#4c9a2a]" />
                {editingVideo?.rating ?? 100}%
              </span>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#efefef] text-[12px] text-[#555] space-y-1">
            <p>
              <strong>Category:</strong> {category}
            </p>
            <p>
              <strong>Page:</strong>{' '}
              {region === 'sri-lanka'
                ? 'Sri Lanka'
                : region === 'india'
                  ? 'India'
                  : 'Global Feed'}
            </p>
            <p>
              <strong>Visibility:</strong>{' '}
              {status === 'published' ? 'Published (Public)' : 'Draft (Hidden)'}
            </p>
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <button
              type="submit"
              disabled={submitting || videoUploading || thumbUploading}
              className="w-full h-[40px] inline-flex items-center justify-center gap-2 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] disabled:opacity-60 text-white rounded-[3px] transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : editingVideo ? (
                'Save changes'
              ) : (
                'Publish video'
              )}
            </button>

            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="w-full h-[38px] text-[13px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] text-[#333] rounded-[3px] transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
