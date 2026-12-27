import {
  formatDurationSeconds,
  parseFlexibleDurationToSeconds,
} from './metadata/types.ts';
import { sanitizeExternalUrl, sanitizeText } from './metadata/html-parser.ts';
import { cleanVideoTitle } from './video-text-cleaner.ts';
import { resolveVideoSource } from './video-providers.ts';

const DOOD_API_ORIGINS = ['https://doodapi.com', 'https://doodapi.co'] as const;
const DOOD_FETCH_TIMEOUT_MS = 10_000;

export interface DoodStreamFolder {
  folderId: string;
  name: string;
}

export interface DoodStreamVideoEntry {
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
}

export interface DoodStreamListResult {
  page: number;
  perPage: number;
  totalPages: number;
  totalResults: number;
  videos: DoodStreamVideoEntry[];
}

interface DoodRawFileListItem {
  download_url?: string;
  single_img?: string;
  splash_img?: string;
  file_code?: string;
  canplay?: number | string;
  length?: number | string;
  views?: number | string;
  uploaded?: string;
  fld_id?: number | string;
  title?: string;
}

interface DoodRawFileInfoItem {
  filecode?: string;
  file_code?: string;
  title?: string;
  length?: number | string;
  size?: number | string;
  protected_dl?: string;
  protected_embed?: string;
  single_img?: string;
  splash_img?: string;
  views?: number | string;
  uploaded?: string;
  canplay?: number | string;
}

export interface ResolvedDownloadInfo {
  mode: 'doodstream' | 'direct-mp4' | 'hls' | 'embed-download' | 'unavailable';
  downloadUrl: string;
  fileCode: string | null;
  providerLabel: string;
  doodApiVerified: boolean;
  fileSizeLabel: string | null;
  durationFormatted: string | null;
  reason?: string;
}

function cleanSecret(raw: string | undefined): string {
  if (!raw) return '';
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

export function getDoodStreamApiKey(): string {
  return (
    cleanSecret(process.env.DOODSTREAM_API_KEY) ||
    cleanSecret(process.env.DOODSTREAM_KEY)
  );
}

export function isDoodStreamConfigured(): boolean {
  return Boolean(getDoodStreamApiKey());
}

export function extractDoodFileCodeFromUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const match = /^\/(?:e|d|f|v)\/([a-z0-9_-]{3,64})(?:\/.*)?$/i.exec(
      parsed.pathname
    );
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function normalizeDoodEmbedUrl(
  rawDownloadUrl: string | undefined,
  fileCode: string
): string {
  if (rawDownloadUrl) {
    try {
      const parsed = new URL(rawDownloadUrl.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return `${parsed.origin}/e/${encodeURIComponent(fileCode)}`;
      }
    } catch {
      // Fall back to default canonical host below
    }
  }
  return `https://dood.so/e/${encodeURIComponent(fileCode)}`;
}

async function doodApiRequest<T>(
  endpointPath: string,
  params: Record<string, string | number | undefined>
): Promise<T> {
  const apiKey = getDoodStreamApiKey();
  if (!apiKey) {
    throw new Error(
      'DOODSTREAM_API_KEY is not set. Add it in Settings → Secrets or Cloudflare Variables & Secrets.'
    );
  }

  let lastError: Error | null = null;

  for (const origin of DOOD_API_ORIGINS) {
    const url = new URL(`${origin}/api${endpointPath}`);
    url.searchParams.set('key', apiKey);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && String(v).trim() !== '') {
        url.searchParams.set(k, String(v));
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), DOOD_FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(url.toString(), {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error(
            'DoodStream rejected the API key. Check DOODSTREAM_API_KEY in your Secrets.'
          );
        }
        throw new Error(`DoodStream API returned HTTP ${res.status}.`);
      }

      const data = (await res.json()) as {
        status?: number;
        msg?: string;
        result?: T;
      };

      if (data.status && data.status !== 200) {
        const msg = (data.msg || '').trim();
        if (data.status === 403 || /wrong key|invalid key/i.test(msg)) {
          throw new Error(
            'Invalid DoodStream API key. Verify DOODSTREAM_API_KEY matches your DoodStream account key.'
          );
        }
        throw new Error(msg || `DoodStream API error (status ${data.status}).`);
      }

      return data.result as T;
    } catch (err) {
      lastError =
        err instanceof Error
          ? err.name === 'AbortError'
            ? new Error('DoodStream API request timed out.')
            : err
          : new Error('Unable to contact DoodStream API.');

      // Don't retry secondary host if key itself was rejected
      if (/api key/i.test(lastError.message)) {
        throw lastError;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError ?? new Error('Unable to reach DoodStream API.');
}

export async function fetchDoodFolders(): Promise<DoodStreamFolder[]> {
  try {
    const result = await doodApiRequest<{
      folders?: Array<{ fld_id?: string | number; name?: string }>;
    }>('/folder/list', { fld_id: 0 });

    const list = result?.folders ?? [];
    return list
      .filter((f) => f.fld_id !== undefined && f.name)
      .map((f) => ({
        folderId: String(f.fld_id),
        name: sanitizeText(String(f.name), 80) ?? `Folder ${f.fld_id}`,
      }));
  } catch {
    return [];
  }
}

export async function fetchDoodFileInfoMap(
  fileCodes: string[]
): Promise<Map<string, DoodRawFileInfoItem>> {
  const map = new Map<string, DoodRawFileInfoItem>();
  if (fileCodes.length === 0) return map;

  const chunks: string[][] = [];
  for (let i = 0; i < fileCodes.length; i += 40) {
    chunks.push(fileCodes.slice(i, i + 40));
  }

  const results = await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const res = await doodApiRequest<DoodRawFileInfoItem[]>('/file/info', {
          file_code: chunk.join(','),
        });
        return Array.isArray(res) ? res : [];
      } catch {
        return [] as DoodRawFileInfoItem[];
      }
    })
  );

  for (const group of results) {
    for (const item of group) {
      const code = (item.filecode || item.file_code || '').trim();
      if (code) {
        map.set(code, item);
      }
    }
  }

  return map;
}

export async function listDoodAccountVideos(options?: {
  page?: number;
  perPage?: number;
  folderId?: string;
  enrichInfo?: boolean;
}): Promise<DoodStreamListResult> {
  const page = Math.max(1, Math.floor(options?.page ?? 1));
  const perPage = Math.min(100, Math.max(10, Math.floor(options?.perPage ?? 50)));
  const folderId = options?.folderId?.trim();

  const result = await doodApiRequest<{
    total_pages?: number | string;
    results_total?: number | string;
    files?: DoodRawFileListItem[];
  }>('/file/list', {
    page,
    per_page: perPage,
    ...(folderId && folderId !== 'all' ? { fld_id: folderId } : {}),
  });

  const rawFiles = Array.isArray(result?.files) ? result.files : [];
  const totalPages = Math.max(1, Number(result?.total_pages ?? 1) || 1);
  const totalResults = Math.max(
    rawFiles.length,
    Number(result?.results_total ?? rawFiles.length) || 0
  );

  const fileCodes = rawFiles
    .map((f) => f.file_code?.trim())
    .filter((code): code is string => Boolean(code));

  const infoMap =
    options?.enrichInfo !== false && fileCodes.length > 0
      ? await fetchDoodFileInfoMap(fileCodes)
      : new Map<string, DoodRawFileInfoItem>();

  const videos: DoodStreamVideoEntry[] = rawFiles
    .filter((f) => Boolean(f.file_code?.trim()))
    .map((f) => {
      const fileCode = f.file_code!.trim();
      const info = infoMap.get(fileCode);

      const rawTitle = info?.title || f.title || '';
      const cleaned = cleanVideoTitle(rawTitle, `Video ${fileCode}`);
      const title = cleaned.length >= 2 ? cleaned : `Video ${fileCode}`;

      // Prefer file/info length first, then file/list length
      const durationSeconds =
        parseFlexibleDurationToSeconds(info?.length) ??
        parseFlexibleDurationToSeconds(f.length) ??
        0;
      const durationFormatted = formatDurationSeconds(durationSeconds);

      const thumbnailUrl =
        sanitizeExternalUrl(info?.splash_img) ??
        sanitizeExternalUrl(f.splash_img) ??
        sanitizeExternalUrl(info?.single_img) ??
        sanitizeExternalUrl(f.single_img) ??
        '/images/travel-coast.jpg';

      const downloadUrl =
        sanitizeExternalUrl(f.download_url) ??
        `https://dood.so/d/${encodeURIComponent(fileCode)}`;
      const embedUrl = normalizeDoodEmbedUrl(f.download_url, fileCode);

      const views = Math.max(
        0,
        Math.round(Number(info?.views ?? f.views ?? 0) || 0)
      );

      return {
        fileCode,
        title,
        embedUrl,
        downloadUrl,
        thumbnailUrl,
        durationSeconds,
        durationFormatted,
        views,
        uploadedAt: info?.uploaded || f.uploaded || '',
        folderId: String(f.fld_id ?? '0'),
        canPlay: Number(info?.canplay ?? f.canplay ?? 1) === 1,
      };
    });

  return {
    page,
    perPage,
    totalPages,
    totalResults,
    videos,
  };
}

function formatFileSizeBytes(rawSize: number | string | undefined): string | null {
  const bytes = Number(rawSize);
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${Math.round(bytes)} B`;
}

export async function resolveDoodDownloadInfo(video: {
  embedUrl?: string | null;
  videoUrl?: string | null;
  durationFormatted?: string | null;
  duration?: string | null;
}): Promise<ResolvedDownloadInfo> {
  const rawSource = (video.embedUrl || video.videoUrl || '').trim();
  const fileCode = extractDoodFileCodeFromUrl(rawSource);

  if (fileCode) {
    let origin = 'https://dood.so';
    try {
      const parsed = new URL(rawSource);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        origin = parsed.origin;
      }
    } catch {
      // keep default origin
    }

    let downloadUrl = `${origin}/d/${encodeURIComponent(fileCode)}`;
    let doodApiVerified = false;
    let fileSizeLabel: string | null = null;
    let durationFormatted: string | null =
      video.durationFormatted || video.duration || null;

    if (isDoodStreamConfigured()) {
      try {
        const infoMap = await fetchDoodFileInfoMap([fileCode]);
        const info = infoMap.get(fileCode);
        if (info) {
          doodApiVerified = true;
          fileSizeLabel = formatFileSizeBytes(info.size);

          const secs = parseFlexibleDurationToSeconds(info.length);
          if (secs && secs > 0) {
            durationFormatted = formatDurationSeconds(secs);
          }

          const rawProtectedDl = info.protected_dl?.trim();
          if (rawProtectedDl) {
            if (rawProtectedDl.startsWith('/')) {
              const candidate = sanitizeExternalUrl(`${origin}${rawProtectedDl}`);
              if (candidate) downloadUrl = candidate;
            } else {
              const candidate = sanitizeExternalUrl(rawProtectedDl);
              if (candidate) downloadUrl = candidate;
            }
          }
        }
      } catch {
        // Fall back to canonical /d/<fileCode> download URL if API request fails
      }
    }

    return {
      mode: 'doodstream',
      downloadUrl,
      fileCode,
      providerLabel: 'Cloud Video Server',
      doodApiVerified,
      fileSizeLabel,
      durationFormatted,
    };
  }

  const resolved = resolveVideoSource(rawSource);
  if (resolved.type === 'mp4') {
    return {
      mode: 'direct-mp4',
      downloadUrl: resolved.src,
      fileCode: null,
      providerLabel: 'Direct MP4 File',
      doodApiVerified: false,
      fileSizeLabel: null,
      durationFormatted: video.durationFormatted || video.duration || null,
    };
  }

  if (resolved.type === 'hls') {
    return {
      mode: 'hls',
      downloadUrl: resolved.src,
      fileCode: null,
      providerLabel: 'HLS Stream (.m3u8)',
      doodApiVerified: false,
      fileSizeLabel: null,
      durationFormatted: video.durationFormatted || video.duration || null,
    };
  }

  if (resolved.type === 'iframe') {
    let dlUrl = resolved.src;
    try {
      const parsed = new URL(resolved.src);
      if (/^\/e\/([a-z0-9_-]+)/i.test(parsed.pathname)) {
        parsed.pathname = parsed.pathname.replace(/^\/e\//i, '/d/');
        dlUrl = parsed.toString();
      }
    } catch {
      // keep resolved.src
    }
    return {
      mode: 'embed-download',
      downloadUrl: dlUrl,
      fileCode: null,
      providerLabel: 'Cloud Mirror',
      doodApiVerified: false,
      fileSizeLabel: null,
      durationFormatted: video.durationFormatted || video.duration || null,
    };
  }

  return {
    mode: 'unavailable',
    downloadUrl: '',
    fileCode: null,
    providerLabel: 'Unavailable',
    doodApiVerified: false,
    fileSizeLabel: null,
    durationFormatted: null,
    reason: 'No downloadable video source is available for this video.',
  };
}
