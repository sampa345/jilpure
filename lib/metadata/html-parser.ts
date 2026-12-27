import { isBlockedHostname } from './safe-fetch.ts';
import {
  parseFlexibleDurationToSeconds,
  type MetadataSource,
} from './types.ts';

export interface ParsedPageMetadata {
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  oembedUrl: string | null;
  sourcesUsed: MetadataSource[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, num: string) => {
      const code = Number(num);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    });
}

export function sanitizeText(raw: string | null | undefined, maxLen = 200): string | null {
  if (!raw) return null;
  const cleaned = decodeHtmlEntities(raw)
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  return cleaned.slice(0, maxLen);
}

export function sanitizeExternalUrl(
  raw: string | null | undefined,
  baseUrl?: URL
): string | null {
  if (!raw) return null;
  const decoded = decodeHtmlEntities(raw).trim();
  if (!decoded || decoded.startsWith('data:') || decoded.startsWith('javascript:')) {
    return null;
  }
  try {
    const parsed = baseUrl ? new URL(decoded, baseUrl) : new URL(decoded);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if (isBlockedHostname(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractMetaTags(html: string): Map<string, string> {
  const metaMap = new Map<string, string>();
  const scope = html.slice(0, 128_000);

  const tagRe = /<meta\s+([^>]{1,1000})>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(scope)) !== null) {
    const attrs = match[1];
    const keyMatch = /\b(?:property|name|itemprop)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(
      attrs
    );
    const valMatch = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    if (!keyMatch || !valMatch) continue;
    const key = (keyMatch[1] ?? keyMatch[2] ?? keyMatch[3] ?? '').toLowerCase().trim();
    const val = (valMatch[1] ?? valMatch[2] ?? valMatch[3] ?? '').trim();
    if (key && val && !metaMap.has(key)) {
      metaMap.set(key, val);
    }
  }
  return metaMap;
}

function extractOembedLink(html: string, baseUrl: URL): string | null {
  const linkRe = /<link\s+([^>]{1,1000})>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRe.exec(html.slice(0, 64_000))) !== null) {
    const attrs = match[1];
    if (!/application\/json\+oembed/i.test(attrs)) continue;
    const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    const href = hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3];
    const safe = sanitizeExternalUrl(href, baseUrl);
    if (safe) return safe;
  }
  return null;
}

function extractVideoObjectFromJsonLd(
  node: unknown,
  found: {
    title?: string | null;
    description?: string | null;
    thumbnailUrl?: string | null;
    durationSeconds?: number | null;
  },
  baseUrl: URL
): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) extractVideoObjectFromJsonLd(item, found, baseUrl);
    return;
  }

  const record = node as Record<string, unknown>;
  if (Array.isArray(record['@graph'])) {
    extractVideoObjectFromJsonLd(record['@graph'], found, baseUrl);
  }

  const rawType = record['@type'];
  const types = Array.isArray(rawType) ? rawType : [rawType];
  const isVideo = types.some(
    (t) => typeof t === 'string' && t.toLowerCase().includes('videoobject')
  );
  if (!isVideo) return;

  if (!found.title && typeof record.name === 'string') {
    found.title = sanitizeText(record.name, 160);
  }
  if (!found.description && typeof record.description === 'string') {
    found.description = sanitizeText(record.description, 1000);
  }
  if (!found.thumbnailUrl) {
    const thumb = record.thumbnailUrl;
    if (typeof thumb === 'string') {
      found.thumbnailUrl = sanitizeExternalUrl(thumb, baseUrl);
    } else if (Array.isArray(thumb) && typeof thumb[0] === 'string') {
      found.thumbnailUrl = sanitizeExternalUrl(thumb[0], baseUrl);
    }
  }
  if (found.durationSeconds === undefined || found.durationSeconds === null) {
    if (typeof record.duration === 'string' || typeof record.duration === 'number') {
      found.durationSeconds = parseFlexibleDurationToSeconds(record.duration);
    }
  }
}

function extractJsonLd(html: string, baseUrl: URL) {
  const found: {
    title?: string | null;
    description?: string | null;
    thumbnailUrl?: string | null;
    durationSeconds?: number | null;
  } = {};

  const scriptRe =
    /<script[^>]*type\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRe.exec(html)) !== null) {
    const rawJson = match[1]?.trim();
    if (!rawJson || rawJson.length > 100_000) continue;
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      extractVideoObjectFromJsonLd(parsed, found, baseUrl);
    } catch {
      // Ignore malformed JSON-LD blocks without failing the whole parse
    }
  }
  return found;
}

/**
 * Parses Open Graph, Twitter Card, JSON-LD VideoObject, and oEmbed discovery
 * tags from raw HTML string without executing any HTML or scripts.
 */
export function parseHtmlMetadata(html: string, baseUrl: URL): ParsedPageMetadata {
  const meta = extractMetaTags(html);
  const sources = new Set<MetadataSource>();

  const jsonLd = extractJsonLd(html, baseUrl);
  if (jsonLd.title || jsonLd.thumbnailUrl || jsonLd.durationSeconds) {
    sources.add('jsonld');
  }

  const ogTitle = sanitizeText(meta.get('og:title'), 160);
  const ogDesc = sanitizeText(meta.get('og:description'), 1000);
  const ogImage =
    sanitizeExternalUrl(meta.get('og:image:secure_url'), baseUrl) ??
    sanitizeExternalUrl(meta.get('og:image'), baseUrl);
  const ogDuration =
    parseFlexibleDurationToSeconds(meta.get('og:video:duration')) ??
    parseFlexibleDurationToSeconds(meta.get('video:duration')) ??
    parseFlexibleDurationToSeconds(meta.get('ya:ovs:duration'));

  if (ogTitle || ogImage || ogDuration) sources.add('opengraph');

  const twitterTitle = sanitizeText(meta.get('twitter:title'), 160);
  const twitterDesc = sanitizeText(meta.get('twitter:description'), 1000);
  const twitterImage = sanitizeExternalUrl(meta.get('twitter:image'), baseUrl);
  if (twitterTitle || twitterImage) sources.add('twitter');

  let itempropDuration =
    parseFlexibleDurationToSeconds(meta.get('duration')) ??
    parseFlexibleDurationToSeconds(meta.get('time_required'));
  if (itempropDuration === null) {
    const itemTimeMatch =
      /<(?:time|span)[^>]*\bitemprop\s*=\s*(?:"duration"|'duration')[^>]*(?:\bdatetime\s*=\s*(?:"([^"]{1,32})"|'([^']{1,32})'))?[^>]*>([^<]{0,32})<\/(?:time|span)>/i.exec(
        html.slice(0, 128_000)
      );
    if (itemTimeMatch) {
      itempropDuration = parseFlexibleDurationToSeconds(
        itemTimeMatch[1] ?? itemTimeMatch[2] ?? itemTimeMatch[3]
      );
    }
  }

  const titleTagMatch = /<title[^>]*>([\s\S]{1,300}?)<\/title>/i.exec(html);
  const htmlTitle = sanitizeText(titleTagMatch?.[1], 160);
  if (!ogTitle && !twitterTitle && !jsonLd.title && htmlTitle) {
    sources.add('html-title');
  }

  return {
    title: ogTitle ?? jsonLd.title ?? twitterTitle ?? htmlTitle ?? null,
    description: ogDesc ?? jsonLd.description ?? twitterDesc ?? sanitizeText(meta.get('description'), 1000) ?? null,
    thumbnailUrl: ogImage ?? jsonLd.thumbnailUrl ?? twitterImage ?? null,
    durationSeconds: ogDuration ?? jsonLd.durationSeconds ?? itempropDuration ?? null,
    oembedUrl: extractOembedLink(html, baseUrl),
    sourcesUsed: Array.from(sources),
  };
}
