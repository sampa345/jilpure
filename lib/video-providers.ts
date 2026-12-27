export type VideoSourceType = 'mp4' | 'hls' | 'iframe' | 'unavailable' | 'invalid';

export interface SubtitleTrack {
  src: string;
  label: string;
  srclang: string;
  default?: boolean;
}

export interface VideoEmbedProvider {
  id: string;
  name: string;
  /** Hostname patterns belonging to this provider */
  hostPatterns: RegExp[];
  /** Optional stricter URL validator for provider embed paths */
  matchesUrl?: (url: URL) => boolean;
}

export type ResolvedVideoSource =
  | { type: 'mp4'; src: string; mimeType: string; label: string }
  | { type: 'hls'; src: string; mimeType: 'application/vnd.apple.mpegurl'; label: string }
  | { type: 'iframe'; src: string; providerId: string; providerName: string; label: string }
  | { type: 'unavailable'; reason: string }
  | { type: 'invalid'; reason: string };

/**
 * Modular registry of supported third-party iframe embed providers.
 * Add new hosting providers here without touching player UI components.
 */
export const EMBED_PROVIDERS: VideoEmbedProvider[] = [
  {
    id: 'my3cloud',
    name: 'My3Cloud',
    hostPatterns: [/(^|\.)my3cloud\.[a-z]{2,10}$/i],
  },
  {
    id: 'doodstream',
    name: 'DoodStream',
    hostPatterns: [
      /(^|\.)doodstream\.[a-z]{2,10}$/i,
      /(^|\.)dood\.[a-z]{2,10}$/i,
      /(^|\.)ds2play\.[a-z]{2,10}$/i,
      /(^|\.)d-s\.io$/i,
      /(^|\.)d000d\.[a-z]{2,10}$/i,
      /(^|\.)d0000d\.[a-z]{2,10}$/i,
      /(^|\.)do0od\.[a-z]{2,10}$/i,
      /(^|\.)dooood\.[a-z]{2,10}$/i,
      /(^|\.)doods\.[a-z]{2,10}$/i,
      /(^|\.)doodcdn\.[a-z]{2,10}$/i,
      /(^|\.)doodapi\.[a-z]{2,10}$/i,
      /(^|\.)myvidplay\.[a-z]{2,10}$/i,
      /(^|\.)vidply\.[a-z]{2,10}$/i,
      /(^|\.)doodpro\.[a-z]{2,10}$/i,
    ],
  },
  {
    id: 'peestream',
    name: 'PeeStream',
    hostPatterns: [
      /(^|\.)peestream\.[a-z]{2,10}$/i,
      /(^|\.)pee-stream\.[a-z]{2,10}$/i,
    ],
  },
  {
    id: 'dropload',
    name: 'Dropload',
    hostPatterns: [/(^|\.)dropload\.[a-z]{2,10}$/i],
  },
];

const DIRECT_VIDEO_MIME_MAP: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  ogv: 'video/ogg',
};

const HLS_EXTENSION_RE = /\.m3u8(\?|$|#)/i;
const DIRECT_VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|ogv)(\?|$|#)/i;

function isSafeRelativeMediaPath(value: string): boolean {
  if (!value.startsWith('/api/media/') && !value.startsWith('/images/')) {
    return false;
  }
  if (value.includes('..') || value.includes('\\')) return false;
  return true;
}

export function isSafeHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function matchEmbedProvider(url: URL): VideoEmbedProvider | null {
  const hostname = url.hostname.toLowerCase();
  for (const provider of EMBED_PROVIDERS) {
    const hostMatch = provider.hostPatterns.some((pattern) => pattern.test(hostname));
    if (!hostMatch) continue;
    if (provider.matchesUrl && !provider.matchesUrl(url)) continue;
    return provider;
  }
  return null;
}

export function getEmbedProviderById(id: string): VideoEmbedProvider | undefined {
  return EMBED_PROVIDERS.find((p) => p.id === id);
}

/**
 * Inspects a video source string and selects the proper playback strategy.
 * Third-party iframe embed hosts are strictly never classified as MP4 or HLS.
 */
export function resolveVideoSource(rawSrc?: string | null): ResolvedVideoSource {
  const trimmed = rawSrc?.trim() ?? '';
  if (!trimmed) {
    return {
      type: 'unavailable',
      reason: 'No video source is available for this entry yet.',
    };
  }

  // Relative uploaded media paths served by this application
  if (trimmed.startsWith('/')) {
    if (!isSafeRelativeMediaPath(trimmed)) {
      return {
        type: 'invalid',
        reason: 'Unsupported internal media path.',
      };
    }
    if (HLS_EXTENSION_RE.test(trimmed)) {
      return {
        type: 'hls',
        src: trimmed,
        mimeType: 'application/vnd.apple.mpegurl',
        label: 'HLS Stream',
      };
    }
    const extMatch = DIRECT_VIDEO_EXT_RE.exec(trimmed);
    const ext = extMatch?.[1]?.toLowerCase() ?? 'mp4';
    return {
      type: 'mp4',
      src: trimmed,
      mimeType: DIRECT_VIDEO_MIME_MAP[ext] ?? 'video/mp4',
      label: ext.toUpperCase(),
    };
  }

  // Absolute URL validation (blocks javascript:, data:, file:, etc.)
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      type: 'invalid',
      reason: 'The video source URL is malformed.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      type: 'invalid',
      reason: 'Only http and https video URLs are allowed.',
    };
  }

  // 1. Check approved iframe embed providers first so they are never treated as direct files
  const embedProvider = matchEmbedProvider(parsed);
  if (embedProvider) {
    let embedSrc = parsed.toString();
    if (embedProvider.id === 'doodstream') {
      const doodMatch = /^\/(?:d|f|v)\/([a-z0-9_-]{3,64})(?:\/.*)?$/i.exec(
        parsed.pathname
      );
      if (doodMatch) {
        const normalized = new URL(parsed.toString());
        normalized.pathname = `/e/${doodMatch[1]}`;
        normalized.search = '';
        embedSrc = normalized.toString();
      }
    }
    return {
      type: 'iframe',
      src: embedSrc,
      providerId: embedProvider.id,
      providerName: embedProvider.name,
      label: `${embedProvider.name} Embed`,
    };
  }

  const pathnameAndSearch = `${parsed.pathname}${parsed.search}`;

  // 2. Check HLS (.m3u8) adaptive stream
  if (HLS_EXTENSION_RE.test(pathnameAndSearch)) {
    return {
      type: 'hls',
      src: parsed.toString(),
      mimeType: 'application/vnd.apple.mpegurl',
      label: 'HLS Stream',
    };
  }

  // 3. Check direct MP4 / WebM / MOV / OGV file URLs
  const extMatch = DIRECT_VIDEO_EXT_RE.exec(pathnameAndSearch);
  if (extMatch) {
    const ext = extMatch[1].toLowerCase();
    return {
      type: 'mp4',
      src: parsed.toString(),
      mimeType: DIRECT_VIDEO_MIME_MAP[ext] ?? 'video/mp4',
      label: ext.toUpperCase(),
    };
  }

  // 4. Support Supabase Storage public video bucket URLs that may lack an extension
  if (
    parsed.hostname.toLowerCase().endsWith('.supabase.co') &&
    parsed.pathname.includes('/storage/v1/object/public/videos/')
  ) {
    return {
      type: 'mp4',
      src: parsed.toString(),
      mimeType: 'video/mp4',
      label: 'Supabase Video',
    };
  }

  return {
    type: 'invalid',
    reason:
      'Unsupported video host or format. Use a direct MP4/HLS (.m3u8) URL or a supported embed link (DoodStream, PeeStream, Dropload).',
  };
}

/**
 * Filter subtitle tracks down to safe http(s) or local relative WebVTT paths.
 */
export function sanitizeSubtitleTracks(tracks?: SubtitleTrack[]): SubtitleTrack[] {
  if (!tracks || tracks.length === 0) return [];
  return tracks.filter((track) => {
    const src = track.src?.trim();
    if (!src) return false;
    if (src.startsWith('/')) {
      return isSafeRelativeMediaPath(src);
    }
    return isSafeHttpUrl(src);
  });
}
