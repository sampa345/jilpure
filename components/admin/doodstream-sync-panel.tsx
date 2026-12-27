'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudDownload,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Eye,
  Folder,
  ChevronLeft,
  ChevronRight,
  Download,
  X,
} from 'lucide-react';
import { CATEGORIES, type CategoryInfo } from '@/lib/videos';
import { VideoThumbnail } from '../video-thumbnail';
import { TagPicker } from './tag-picker';

interface DoodFolder {
  folderId: string;
  name: string;
}

interface DoodVideoRow {
  fileCode: string;
  title: string;
  embedUrl: string;
  downloadUrl: string;
  thumbnailUrl: string;
  durationSeconds: number;
  durationFormatted: string;
  views: number;
  uploadedAt: string;
  folderId: string;
  canPlay: boolean;
  alreadyImported: boolean;
}

interface DoodListResponse {
  configured: boolean;
  videos: DoodVideoRow[];
  folders: DoodFolder[];
  page: number;
  perPage: number;
  totalPages: number;
  totalResults: number;
  error?: string;
}

interface DoodStreamSyncPanelProps {
  token: string;
  categories?: CategoryInfo[];
  onUnauthorized: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onComplete: () => Promise<void>;
}

export function DoodStreamSyncPanel({
  token,
  categories = CATEGORIES,
  onUnauthorized,
  onNotify,
  onComplete,
}: DoodStreamSyncPanelProps) {
  const cancelAllRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [videos, setVideos] = useState<DoodVideoRow[]>([]);
  const [folders, setFolders] = useState<DoodFolder[]>([]);
  const [folderId, setFolderId] = useState<string>('all');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalResults, setTotalResults] = useState<number>(0);

  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);

  // Batch import settings
  const [category, setCategory] = useState<string>(
    categories[0]?.name ?? CATEGORIES[0].name
  );
  const [region, setRegion] = useState<'global' | 'sri-lanka' | 'india'>('global');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [isHD, setIsHD] = useState(true);
  const [beingWatched, setBeingWatched] = useState(false);
  const [trending, setTrending] = useState(false);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [mirrorThumbnails, setMirrorThumbnails] = useState(false);
  const [batchTags, setBatchTags] = useState<string[]>([]);

  const [importingSelected, setImportingSelected] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{
    active: boolean;
    currentPage: number;
    totalPages: number;
    imported: number;
    skipped: number;
  } | null>(null);

  const effectiveCategory = useMemo(() => {
    if (categories.some((c) => c.name === category)) return category;
    return categories[0]?.name ?? CATEGORIES[0].name;
  }, [categories, category]);

  const applyListResponse = useCallback(
    (data: Partial<DoodListResponse>, targetPage: number) => {
      setConfigured(Boolean(data.configured));
      const rows = Array.isArray(data.videos) ? data.videos : [];
      setVideos(rows);
      if (Array.isArray(data.folders)) {
        setFolders(data.folders);
      }
      setPage(data.page ?? targetPage);
      setTotalPages(data.totalPages ?? 1);
      setTotalResults(data.totalResults ?? rows.length);
      setSelectedCodes(
        rows.filter((v) => !v.alreadyImported).map((v) => v.fileCode)
      );
    },
    []
  );

  const loadPage = useCallback(
    async (targetPage: number, targetFolder: string) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          perPage: '50',
        });
        if (targetFolder && targetFolder !== 'all') {
          params.set('folderId', targetFolder);
        }

        const res = await fetch(`/api/admin/doodstream/videos?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.status === 401 || res.status === 403) {
          onUnauthorized();
          return;
        }

        const data = (await res.json()) as Partial<DoodListResponse>;
        if (!res.ok) {
          setError(data.error ?? 'Failed to load videos from DoodStream.');
          return;
        }

        applyListResponse(data, targetPage);
      } catch {
        setError('Network error while connecting to DoodStream sync API.');
      } finally {
        setLoading(false);
      }
    },
    [token, onUnauthorized, applyListResponse]
  );

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      page: String(page),
      perPage: '50',
    });
    if (folderId && folderId !== 'all') {
      params.set('folderId', folderId);
    }

    fetch(`/api/admin/doodstream/videos?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          onUnauthorized();
          return;
        }
        const data = (await res.json()) as Partial<DoodListResponse>;
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error ?? 'Failed to load videos from DoodStream.');
          return;
        }
        setError(null);
        applyListResponse(data, page);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Network error while connecting to DoodStream sync API.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, page, folderId, onUnauthorized, applyListResponse]);

  const newOnPageCount = useMemo(
    () => videos.filter((v) => !v.alreadyImported).length,
    [videos]
  );

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const selectableRows = useMemo(
    () => (skipDuplicates ? videos.filter((v) => !v.alreadyImported) : videos),
    [videos, skipDuplicates]
  );

  const allSelectableChecked =
    selectableRows.length > 0 &&
    selectableRows.every((v) => selectedSet.has(v.fileCode));

  function toggleRow(fileCode: string) {
    setSelectedCodes((prev) =>
      prev.includes(fileCode)
        ? prev.filter((code) => code !== fileCode)
        : [...prev, fileCode]
    );
  }

  function toggleSelectAll() {
    if (allSelectableChecked) {
      setSelectedCodes([]);
    } else {
      setSelectedCodes(selectableRows.map((v) => v.fileCode));
    }
  }

  async function postImportBatch(items: DoodVideoRow[]) {
    const res = await fetch('/api/admin/doodstream/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        videos: items.map((v) => ({
          fileCode: v.fileCode,
          title: v.title,
          embedUrl: v.embedUrl,
          thumbnailUrl: v.thumbnailUrl,
          durationSeconds: v.durationSeconds,
          durationFormatted: v.durationFormatted,
        })),
        category: effectiveCategory,
        region: region === 'global' ? null : region,
        status,
        isHD,
        beingWatched,
        trending,
        tags: batchTags,
        skipDuplicates,
        mirrorThumbnails,
      }),
    });

    if (res.status === 401 || res.status === 403) {
      onUnauthorized();
      throw new Error('Unauthorized');
    }

    const data = (await res.json()) as {
      importedCount?: number;
      skippedCount?: number;
      error?: string;
    };

    if (!res.ok) {
      throw new Error(data.error ?? 'Failed to import DoodStream videos.');
    }

    return {
      importedCount: data.importedCount ?? 0,
      skippedCount: data.skippedCount ?? 0,
    };
  }

  async function handleImportSelected() {
    const itemsToImport = videos.filter((v) => selectedSet.has(v.fileCode));
    if (itemsToImport.length === 0) {
      onNotify('Select at least one video to import.', 'error');
      return;
    }

    setImportingSelected(true);
    setError(null);

    try {
      const chunkSize = mirrorThumbnails ? 20 : 50;
      let totalImported = 0;
      let totalSkipped = 0;

      for (let i = 0; i < itemsToImport.length; i += chunkSize) {
        const chunk = itemsToImport.slice(i, i + chunkSize);
        const result = await postImportBatch(chunk);
        totalImported += result.importedCount;
        totalSkipped += result.skippedCount;
      }

      onNotify(
        `Imported ${totalImported} video${totalImported === 1 ? '' : 's'} from DoodStream${
          totalSkipped > 0 ? ` (${totalSkipped} duplicates skipped)` : ''
        }.`
      );
      await Promise.all([onComplete(), loadPage(page, folderId)]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to import selected videos.';
      if (msg !== 'Unauthorized') {
        setError(msg);
        onNotify(msg, 'error');
      }
    } finally {
      setImportingSelected(false);
    }
  }

  async function handleImportAll() {
    if (totalResults === 0) return;

    cancelAllRef.current = false;
    setError(null);

    const perPageBatch = mirrorThumbnails ? 20 : 50;
    let totalImported = 0;
    let totalSkipped = 0;
    let pagesTotal = Math.max(1, Math.ceil(totalResults / perPageBatch));

    setBulkProgress({
      active: true,
      currentPage: 1,
      totalPages: pagesTotal,
      imported: 0,
      skipped: 0,
    });

    try {
      let currentPage = 1;

      while (currentPage <= pagesTotal) {
        if (cancelAllRef.current) break;

        setBulkProgress({
          active: true,
          currentPage,
          totalPages: pagesTotal,
          imported: totalImported,
          skipped: totalSkipped,
        });

        const params = new URLSearchParams({
          page: String(currentPage),
          perPage: String(perPageBatch),
        });
        if (folderId && folderId !== 'all') {
          params.set('folderId', folderId);
        }

        const listRes = await fetch(
          `/api/admin/doodstream/videos?${params.toString()}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (listRes.status === 401 || listRes.status === 403) {
          onUnauthorized();
          return;
        }

        const listData = (await listRes.json()) as Partial<DoodListResponse>;
        if (!listRes.ok) {
          throw new Error(
            listData.error ?? `Failed reading DoodStream page ${currentPage}.`
          );
        }

        pagesTotal = Math.max(pagesTotal, listData.totalPages ?? 1);
        const pageVideos = Array.isArray(listData.videos) ? listData.videos : [];
        if (pageVideos.length === 0) break;

        const candidates = skipDuplicates
          ? pageVideos.filter((v) => !v.alreadyImported)
          : pageVideos;
        const preSkipped = pageVideos.length - candidates.length;
        totalSkipped += preSkipped;

        if (candidates.length > 0 && !cancelAllRef.current) {
          const importResult = await postImportBatch(candidates);
          totalImported += importResult.importedCount;
          totalSkipped += importResult.skippedCount;
        }

        setBulkProgress({
          active: true,
          currentPage,
          totalPages: pagesTotal,
          imported: totalImported,
          skipped: totalSkipped,
        });

        currentPage += 1;
      }

      if (cancelAllRef.current) {
        onNotify(
          `Sync paused: ${totalImported} imported, ${totalSkipped} skipped so far.`
        );
      } else {
        onNotify(
          `DoodStream sync complete: ${totalImported} video${
            totalImported === 1 ? '' : 's'
          } imported${totalSkipped > 0 ? ` (${totalSkipped} duplicates skipped)` : ''}.`
        );
      }

      await Promise.all([onComplete(), loadPage(page, folderId)]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Bulk DoodStream import failed.';
      if (msg !== 'Unauthorized') {
        setError(msg);
        onNotify(msg, 'error');
      }
    } finally {
      setBulkProgress(null);
    }
  }

  const busy = importingSelected || Boolean(bulkProgress?.active);

  return (
    <div className="space-y-5 max-w-[1160px]">
      {/* Header & Folder Controls */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <CloudDownload className="w-5 h-5 text-[#b87b07] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-[16px] font-bold text-[#1a1a1a]">
                DoodStream Account Bulk Sync
              </h2>
              <p className="text-[13px] text-[#555555] mt-0.5">
                Load videos directly from your DoodStream account using server-side{' '}
                <code className="font-mono text-[11.5px]">DOODSTREAM_API_KEY</code>, pull accurate{' '}
                <code className="font-mono text-[11.5px]">MM:SS</code> durations, and publish in bulk.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading || busy}
            onClick={() => void loadPage(page, folderId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] disabled:opacity-60 text-[#262626] rounded-[3px] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {!configured && !loading && (
          <div className="mt-4 px-4 py-3.5 bg-[#fff8eb] border border-[#f0cf8e] text-[#7a5004] rounded-[3px] text-[13px] space-y-1.5">
            <p className="font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#b87b07] shrink-0" />
              DOODSTREAM_API_KEY is not configured yet
            </p>
            <p>
              Add your DoodStream API key as a server secret named{' '}
              <code className="font-mono font-semibold">DOODSTREAM_API_KEY</code> in{' '}
              <strong>Settings → Secrets</strong> (or{' '}
              <strong>Cloudflare Dashboard → Workers &amp; Pages → Variables &amp; Secrets</strong>
              ), then click <strong>Refresh</strong>.
            </p>
          </div>
        )}

        {error && (
          <div className="mt-4 px-3.5 py-2.5 text-[13px] bg-[#fdf2f2] border border-[#f5c2c2] text-[#9b2c2c] rounded-[3px]">
            {error}
          </div>
        )}

        {configured && (
          <div className="mt-4 pt-4 border-t border-[#efefef] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2">
                <Folder className="w-4 h-4 text-[#666]" />
                <label htmlFor="dood-folder-select" className="text-[12.5px] font-semibold text-[#333]">
                  Folder:
                </label>
                <select
                  id="dood-folder-select"
                  disabled={loading || busy}
                  value={folderId}
                  onChange={(e) => {
                    setLoading(true);
                    setError(null);
                    setPage(1);
                    setFolderId(e.target.value);
                  }}
                  className="h-[34px] px-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                >
                  <option value="all">All Folders</option>
                  {folders.map((f) => (
                    <option key={f.folderId} value={f.folderId}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3 text-[12.5px] text-[#555] tabular-nums">
                <span>
                  Account total: <strong className="text-[#1a1a1a]">{totalResults}</strong>
                </span>
                <span>·</span>
                <span>
                  Page showing: <strong className="text-[#1a1a1a]">{videos.length}</strong>
                </span>
                <span>·</span>
                <span>
                  New on page: <strong className="text-[#2f6e17]">{newOnPageCount}</strong>
                </span>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 text-[12.5px]">
                <button
                  type="button"
                  disabled={loading || busy || page <= 1}
                  onClick={() => {
                    setLoading(true);
                    setError(null);
                    setPage((p) => Math.max(1, p - 1));
                  }}
                  className="h-[32px] px-2.5 inline-flex items-center gap-1 bg-white border border-[#d6d6d6] hover:border-[#b87b07] disabled:opacity-50 rounded-[3px] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <span className="px-2 text-[#444] font-medium tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={loading || busy || page >= totalPages}
                  onClick={() => {
                    setLoading(true);
                    setError(null);
                    setPage((p) => Math.min(totalPages, p + 1));
                  }}
                  className="h-[32px] px-2.5 inline-flex items-center gap-1 bg-white border border-[#d6d6d6] hover:border-[#b87b07] disabled:opacity-50 rounded-[3px] cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Batch Import Settings & Primary Actions */}
      {configured && (
        <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[14.5px] font-bold text-[#1a1a1a]">
              Batch Import Settings
            </h3>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={loading || busy || selectedCodes.length === 0}
                onClick={() => void handleImportSelected()}
                className="h-[38px] px-4 inline-flex items-center gap-1.5 text-[13px] font-semibold bg-[#2f6e17] hover:bg-[#245611] disabled:opacity-55 text-white rounded-[3px] transition-colors cursor-pointer whitespace-nowrap"
              >
                {importingSelected ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Import Selected ({selectedCodes.length})
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={loading || busy || totalResults === 0}
                onClick={() => void handleImportAll()}
                className="h-[38px] px-4 inline-flex items-center gap-1.5 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] disabled:opacity-55 text-white rounded-[3px] transition-colors cursor-pointer whitespace-nowrap"
              >
                {bulkProgress?.active ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Syncing All...
                  </>
                ) : (
                  <>
                    <CloudDownload className="w-4 h-4" />
                    Import All Videos ({totalResults})
                  </>
                )}
              </button>
            </div>
          </div>

          {bulkProgress?.active && (
            <div className="px-4 py-3 bg-[#fdf8ed] border border-[#ebd39d] rounded-[3px] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[13px] text-[#6e4c06] font-medium tabular-nums">
                <Loader2 className="w-4 h-4 animate-spin text-[#b87b07] shrink-0" />
                <span>
                  Importing page {bulkProgress.currentPage} of {bulkProgress.totalPages}... ·{' '}
                  <strong>{bulkProgress.imported}</strong> imported,{' '}
                  <strong>{bulkProgress.skipped}</strong> skipped
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  cancelAllRef.current = true;
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-semibold bg-white border border-[#d6d6d6] hover:border-[#9b2c2c] text-[#9b2c2c] rounded-[3px] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="dood-batch-category"
                className="block text-[12px] font-semibold text-[#333] mb-1"
              >
                Target Category
              </label>
              <select
                id="dood-batch-category"
                disabled={busy}
                value={effectiveCategory}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-[36px] px-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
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
                htmlFor="dood-batch-region"
                className="block text-[12px] font-semibold text-[#333] mb-1"
              >
                Page / Region
              </label>
              <select
                id="dood-batch-region"
                disabled={busy}
                value={region}
                onChange={(e) =>
                  setRegion(e.target.value as 'global' | 'sri-lanka' | 'india')
                }
                className="w-full h-[36px] px-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              >
                <option value="global">Global Feed</option>
                <option value="sri-lanka">Sri Lanka</option>
                <option value="india">India</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="dood-batch-status"
                className="block text-[12px] font-semibold text-[#333] mb-1"
              >
                Publish Status
              </label>
              <select
                id="dood-batch-status"
                disabled={busy}
                value={status}
                onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                className="w-full h-[36px] px-2.5 text-[13px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-[12.5px] text-[#333]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isHD}
                disabled={busy}
                onChange={(e) => setIsHD(e.target.checked)}
                className="accent-[#b87b07]"
              />
              HD Badge
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={beingWatched}
                disabled={busy}
                onChange={(e) => setBeingWatched(e.target.checked)}
                className="accent-[#b87b07]"
              />
              Feature in &quot;Videos being Watched&quot;
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={trending}
                disabled={busy}
                onChange={(e) => setTrending(e.target.checked)}
                className="accent-[#b87b07]"
              />
              Include in Trending
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={skipDuplicates}
                disabled={busy}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="accent-[#b87b07]"
              />
              Skip duplicates
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={mirrorThumbnails}
                disabled={busy}
                onChange={(e) => setMirrorThumbnails(e.target.checked)}
                className="accent-[#b87b07]"
              />
              Copy thumbnails to Supabase Storage
            </label>
          </div>

          <div className="pt-2 border-t border-[#efefef]">
            <TagPicker
              id="dood-batch-tags"
              label="Assign Tags to Imported Videos (optional)"
              value={batchTags}
              onChange={setBatchTags}
              disabled={busy}
            />
          </div>
        </div>
      )}

      {/* Video Table */}
      {configured && (
        <div className="bg-white border border-[#e5e5e5] rounded-[4px] overflow-hidden">
          {loading ? (
            <div className="py-14 text-center text-[13.5px] text-[#555]">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#b87b07]" />
              Fetching videos &amp; durations from DoodStream...
            </div>
          ) : videos.length === 0 ? (
            <div className="py-12 text-center text-[13.5px] text-[#666]">
              No videos found in this DoodStream folder.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#f7f7f7] border-b border-[#e5e5e5] text-[12px] font-semibold text-[#555]">
                    <th className="py-2.5 px-3 w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all videos on page"
                        checked={allSelectableChecked}
                        disabled={busy || selectableRows.length === 0}
                        onChange={toggleSelectAll}
                        className="accent-[#b87b07] cursor-pointer"
                      />
                    </th>
                    <th className="py-2.5 px-3 w-28">Preview</th>
                    <th className="py-2.5 px-3">Title &amp; File Code</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Duration (MM:SS)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Views</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Sync Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efefef] text-[13px]">
                  {videos.map((v) => {
                    const checked = selectedSet.has(v.fileCode);
                    const disabledRow =
                      busy || (skipDuplicates && v.alreadyImported);
                    const missingDuration = v.durationSeconds <= 0;

                    return (
                      <tr
                        key={v.fileCode}
                        className={`hover:bg-[#fafafa] ${
                          v.alreadyImported ? 'opacity-75' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 align-middle">
                          <input
                            type="checkbox"
                            aria-label={`Select ${v.title}`}
                            checked={checked}
                            disabled={disabledRow}
                            onChange={() => toggleRow(v.fileCode)}
                            className="accent-[#b87b07] cursor-pointer disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="py-2.5 px-3 align-middle">
                          <div className="w-24 aspect-video rounded-[2px] overflow-hidden bg-[#1e1e1e] border border-[#e2e2e2]">
                            <VideoThumbnail src={v.thumbnailUrl} alt={v.title} />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-middle max-w-[420px]">
                          <p className="font-semibold text-[#1a1a1a] line-clamp-2 leading-snug">
                            {v.title}
                          </p>
                          <p className="text-[11.5px] text-[#666] font-mono mt-0.5 truncate">
                            {v.fileCode}
                            {v.uploadedAt ? ` · ${v.uploadedAt}` : ''}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 align-middle whitespace-nowrap tabular-nums">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[12px] font-semibold ${
                              missingDuration
                                ? 'bg-[#fdf2f2] text-[#9b2c2c]'
                                : 'bg-[#f2f2f2] text-[#1a1a1a]'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {v.durationFormatted}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-middle whitespace-nowrap text-[#555] tabular-nums">
                          <span className="inline-flex items-center gap-1 text-[12.5px]">
                            <Eye className="w-3.5 h-3.5 text-[#888]" />
                            {v.views.toLocaleString()}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-middle whitespace-nowrap">
                          {v.alreadyImported ? (
                            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2f6e17]">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#4c9a2a]" />
                              Already imported
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#b87b07]">
                              Ready to import
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
