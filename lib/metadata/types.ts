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

  // Integer or decimal seconds (e.g. "245", "245.6", "245s", "245 sec")
  const numericMatch = /^(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)?$/i.exec(trimmed);
  if (numericMatch) {
    const n = Number(numericMatch[1]);
    return Number.isFinite(n) && n > 0 && n < 86400 * 7 ? Math.round(n) : null;
  }

  // ISO-8601 duration (e.g. PT12M34S, PT1H2M10S)
  if (/^P/i.test(trimmed)) {
    const iso = parseIsoDurationToSeconds(trimmed);
    if (iso !== null) return iso;
  }

  // Colon-separated MM:SS or HH:MM:SS (allow 1-3 digit leading minutes or hours)
  const colonMatch = /^(\d{1,3}):(\d{1,2})(?::(\d{1,2}))?$/.exec(trimmed);
  if (colonMatch) {
    if (colonMatch[3] !== undefined) {
      const h = Number(colonMatch[1]);
      const m = Number(colonMatch[2]);
      const s = Number(colonMatch[3]);
      if (m < 60 && s < 60) {
        const total = h * 3600 + m * 60 + s;
        return total > 0 && total < 86400 * 7 ? total : null;
      }
    } else {
      const m = Number(colonMatch[1]);
      const s = Number(colonMatch[2]);
      if (s < 60) {
        const total = m * 60 + s;
        return total > 0 && total < 86400 * 7 ? total : null;
      }
    }
  }

  // Human-readable text like "1h 05m 20s", "12 min 34 sec", "4 mins", "1 hour 2 minutes"
  const humanRe =
    /(?:(\d+)\s*(?:hours?|hrs?|h)\b)?[\s,:-]*(?:(\d+)\s*(?:minutes?|mins?|m)\b)?[\s,:-]*(?:(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)\b)?/i;
  const humanMatch = humanRe.exec(trimmed);
  if (humanMatch && (humanMatch[1] || humanMatch[2] || humanMatch[3])) {
    const h = Number(humanMatch[1] ?? 0);
    const m = Number(humanMatch[2] ?? 0);
    const s = Math.round(Number(humanMatch[3] ?? 0));
    const total = h * 3600 + m * 60 + s;
    if (total > 0 && total < 86400 * 7) return total;
  }

  return null;
}
