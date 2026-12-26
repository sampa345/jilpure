export type MetadataStatus = 'complete' | 'partial' | 'manual' | 'failed';

export type MetadataSource =
  | 'api'
  | 'oembed'
  | 'opengraph'
  | 'twitter'
  | 'jsonld'
  | 'provider'
  | 'html-title'
  | 'none';

export type MissingMetadataField = 'title' | 'duration' | 'thumbnail';

export interface ExtractedVideoMetadata {
  providerId: string;
  providerName: string;
  embedUrl: string;
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  durationFormatted: string | null;
  metadataStatus: MetadataStatus;
  sourcesUsed: MetadataSource[];
  missingFields: MissingMetadataField[];
  warnings: string[];
}

export interface AdapterExtractedFields {
  title?: string | null;
  description?: string | null;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
  sourcesUsed: MetadataSource[];
  warnings: string[];
}

export function formatDurationSeconds(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '00:00';
  }
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseIsoDurationToSeconds(iso: string): number | null {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(
    iso.trim()
  );
  if (!match) return null;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Math.round(Number(match[4] ?? 0));
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;
  return total > 0 && total < 86400 * 7 ? total : null;
}

export function parseFlexibleDurationToSeconds(
  raw: string | number | null | undefined
): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0 || raw > 86400 * 7) return null;
    return Math.round(raw);
  }
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    return n > 0 && n < 86400 * 7 ? Math.round(n) : null;
  }

  if (trimmed.toUpperCase().startsWith('P')) {
    return parseIsoDurationToSeconds(trimmed);
  }

  const colonMatch = /^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/.exec(trimmed);
  if (colonMatch) {
    if (colonMatch[3] !== undefined) {
      const h = Number(colonMatch[1]);
      const m = Number(colonMatch[2]);
      const s = Number(colonMatch[3]);
      return h * 3600 + m * 60 + s;
    }
    const m = Number(colonMatch[1]);
    const s = Number(colonMatch[2]);
    return m * 60 + s;
  }

  return null;
}
