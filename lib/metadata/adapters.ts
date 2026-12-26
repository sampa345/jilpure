import { matchEmbedProvider } from '../video-providers.ts';
import {
  parseHtmlMetadata,
  sanitizeExternalUrl,
  sanitizeText,
} from './html-parser.ts';
import { safeFetchApprovedUrl } from './safe-fetch.ts';
import {
  formatDurationSeconds,
  parseFlexibleDurationToSeconds,
  type AdapterExtractedFields,
  type ExtractedVideoMetadata,
  type MetadataSource,
  type MetadataStatus,
  type MissingMetadataField,
} from './types.ts';

interface VideoMetadataAdapter {
  providerId: string;
  providerName: string;
  /** Step 1: Optional official provider API */
  fetchOfficialApi?: (url: URL) => Promise<AdapterExtractedFields | null>;
  /** Step 2: Optional known oEmbed endpoint builder */
  getOembedEndpoint?: (url: URL) => string | null;
  /** Step 4: Provider-specific static HTML hints (never executes HTML/scripts) */
  parseProviderSpecificHints?: (html: string, baseUrl: URL) => AdapterExtractedFields;
  /** Optional alternate public metadata URL on the same approved host (e.g. /e/id -> /d/id) */
  getAlternateMetadataUrl?: (url: URL) => string | null;
}

function extractVideoPosterAndDurationAttributes(
  html: string,
  baseUrl: URL
): AdapterExtractedFields {
  const sources: MetadataSource[] = [];
  let thumbnailUrl: string | null = null;
  let durationSeconds: number | null = null;
  let title: string | null = null;

  // Check <video poster="..."> or data-poster="..." safely without executing scripts
  const posterMatch =
    /\b(?:poster|data-poster)\s*=\s*(?:"([^"]{1,600})"|'([^']{1,600})')/i.exec(html);
  if (posterMatch) {
    thumbnailUrl = sanitizeExternalUrl(posterMatch[1] ?? posterMatch[2], baseUrl);
  }

  // Check data-duration="..." or "duration": 123 (numeric/ISO/MM:SS) in static text
  const dataDurationMatch =
    /\bdata-duration\s*=\s*(?:"([^"]{1,32})"|'([^']{1,32})')/i.exec(html);
  if (dataDurationMatch) {
    durationSeconds = parseFlexibleDurationToSeconds(
      dataDurationMatch[1] ?? dataDurationMatch[2]
    );
  }

  // Check safe static heading / data-title attributes
  const dataTitleMatch =
    /\bdata-title\s*=\s*(?:"([^"]{1,180})"|'([^']{1,180})')/i.exec(html);
  if (dataTitleMatch) {
    title = sanitizeText(dataTitleMatch[1] ?? dataTitleMatch[2], 160);
  }

  if (thumbnailUrl || durationSeconds !== null || title) {
    sources.push('provider');
  }

  return {
    title,
    thumbnailUrl,
    durationSeconds,
    sourcesUsed: sources,
    warnings: [],
  };
}

/**
 * Filter out generic placeholder page titles that video hosts return on bare embed frames.
 */
function cleanGenericProviderTitle(title: string | null, providerName: string): string | null {
  if (!title) return null;
  const lowered = title.toLowerCase().trim();
  const providerLower = providerName.toLowerCase();
  if (
    lowered === providerLower ||
    lowered === 'embed' ||
    lowered === 'video player' ||
    lowered === 'watch video' ||
    lowered === 'loading' ||
    lowered === 'just a moment...'
  ) {
    return null;
  }
  return title;
}

const my3CloudAdapter: VideoMetadataAdapter = {
  providerId: 'my3cloud',
  providerName: 'My3Cloud',
  parseProviderSpecificHints: (html, baseUrl) => {
    const base = extractVideoPosterAndDurationAttributes(html, baseUrl);
    // Look for static key/value patterns commonly embedded in player config markup
    let durationSeconds = base.durationSeconds ?? null;
    if (durationSeconds === null) {
      const lengthMatch = /"(?:length|duration)"\s*:\s*"?(\d{1,6})"?/i.exec(html);
      if (lengthMatch) {
        durationSeconds = parseFlexibleDurationToSeconds(lengthMatch[1]);
      }
    }
    let thumbnailUrl = base.thumbnailUrl ?? null;
    if (!thumbnailUrl) {
      const imageMatch =
        /"(?:splash_img|single_img|image|thumbnail|poster)"\s*:\s*"(https?:\\?\/\\?\/[^"]{1,500})"/i.exec(
          html
        );
      if (imageMatch) {
        thumbnailUrl = sanitizeExternalUrl(imageMatch[1].replace(/\\\//g, '/'), baseUrl);
      }
    }
    const used = new Set<MetadataSource>(base.sourcesUsed);
    if (durationSeconds !== null || thumbnailUrl) used.add('provider');

    return {
      title: base.title,
      thumbnailUrl,
      durationSeconds,
      sourcesUsed: Array.from(used),
      warnings: [],
    };
  },
  getAlternateMetadataUrl: (url) => {
    // If the embed URL is /e/<id>, try the matching public /d/<id> page for OG metadata
    const match = /^\/e\/([a-z0-9_-]{3,64})\/?$/i.exec(url.pathname);
    if (!match) return null;
    const alt = new URL(url.toString());
    alt.pathname = `/d/${match[1]}`;
    alt.search = '';
    return alt.toString();
  },
};

const doodStreamAdapter: VideoMetadataAdapter = {
  providerId: 'doodstream',
  providerName: 'DoodStream',
  fetchOfficialApi: async (url) => {
    const apiKey = process.env.DOODSTREAM_API_KEY?.trim();
    if (!apiKey) return null;
    const idMatch = /^\/(?:e|d)\/([a-z0-9_-]{3,64})\/?$/i.exec(url.pathname);
    if (!idMatch) return null;

    const apiUrl = new URL('https://doodapi.com/api/file/info');
    apiUrl.searchParams.set('key', apiKey);
    apiUrl.searchParams.set('file_code', idMatch[1]);

    try {
      const res = await safeFetchApprovedUrl(apiUrl.toString(), {
        accept: 'application/json',
        expectedTypes: ['json'],
      });
      const json = JSON.parse(res.body) as {
        status?: number;
        result?: Array<{
          title?: string;
          length?: string | number;
          single_img?: string;
          splash_img?: string;
        }>;
      };
      const item = json.result?.[0];
      if (!item) return null;
      return {
        title: sanitizeText(item.title, 160),
        durationSeconds: parseFlexibleDurationToSeconds(item.length),
        thumbnailUrl:
          sanitizeExternalUrl(item.splash_img) ?? sanitizeExternalUrl(item.single_img),
        sourcesUsed: ['api'],
        warnings: [],
      };
    } catch {
      return {
        sourcesUsed: [],
        warnings: ['DoodStream official API did not return metadata for this link.'],
      };
    }
  },
  parseProviderSpecificHints: extractVideoPosterAndDurationAttributes,
  getAlternateMetadataUrl: (url) => {
    const match = /^\/e\/([a-z0-9_-]{3,64})\/?$/i.exec(url.pathname);
    if (!match) return null;
    const alt = new URL(url.toString());
    alt.pathname = `/d/${match[1]}`;
    alt.search = '';
    return alt.toString();
  },
};

const peeStreamAdapter: VideoMetadataAdapter = {
  providerId: 'peestream',
  providerName: 'PeeStream',
  parseProviderSpecificHints: extractVideoPosterAndDurationAttributes,
  getAlternateMetadataUrl: (url) => {
    const match = /^\/e\/([a-z0-9_-]{3,64})\/?$/i.exec(url.pathname);
    if (!match) return null;
    const alt = new URL(url.toString());
    alt.pathname = `/d/${match[1]}`;
    alt.search = '';
    return alt.toString();
  },
};

const droploadAdapter: VideoMetadataAdapter = {
  providerId: 'dropload',
  providerName: 'Dropload',
  parseProviderSpecificHints: extractVideoPosterAndDurationAttributes,
  getAlternateMetadataUrl: (url) => {
    const match = /^\/e\/([a-z0-9_-]{3,64})\/?$/i.exec(url.pathname);
    if (!match) return null;
    const alt = new URL(url.toString());
    alt.pathname = `/d/${match[1]}`;
    alt.search = '';
    return alt.toString();
  },
};

/**
 * Registry of metadata adapters keyed by providerId.
 * Add new iframe video hosts here to extend extraction cleanly.
 */
const METADATA_ADAPTERS: Record<string, VideoMetadataAdapter> = {
  my3cloud: my3CloudAdapter,
  doodstream: doodStreamAdapter,
  peestream: peeStreamAdapter,
  dropload: droploadAdapter,
};

function mergeFields(
  target: {
    title: string | null;
    description: string | null;
    thumbnailUrl: string | null;
    durationSeconds: number | null;
  },
  incoming: AdapterExtractedFields,
  providerName: string,
  sources: Set<MetadataSource>,
  warnings: string[]
) {
  const cleanedTitle = cleanGenericProviderTitle(incoming.title ?? null, providerName);
  if (!target.title && cleanedTitle) target.title = cleanedTitle;
  if (!target.description && incoming.description) target.description = incoming.description;
  if (!target.thumbnailUrl && incoming.thumbnailUrl) target.thumbnailUrl = incoming.thumbnailUrl;
  if (target.durationSeconds === null && incoming.durationSeconds !== null && incoming.durationSeconds !== undefined) {
    target.durationSeconds = incoming.durationSeconds;
  }
  for (const s of incoming.sourcesUsed) sources.add(s);
  for (const w of incoming.warnings) warnings.push(w);
}

async function fetchOembedMetadata(
  oembedUrl: string,
  providerName: string
): Promise<AdapterExtractedFields | null> {
  try {
    const res = await safeFetchApprovedUrl(oembedUrl, {
      accept: 'application/json',
      expectedTypes: ['json'],
    });
    const data = JSON.parse(res.body) as {
      title?: string;
      thumbnail_url?: string;
      duration?: string | number;
    };
    return {
      title: cleanGenericProviderTitle(sanitizeText(data.title, 160), providerName),
      thumbnailUrl: sanitizeExternalUrl(data.thumbnail_url),
      durationSeconds: parseFlexibleDurationToSeconds(data.duration),
      sourcesUsed: ['oembed'],
      warnings: [],
    };
  } catch {
    return null;
  }
}

export async function extractVideoMetadata(rawUrl: string): Promise<ExtractedVideoMetadata> {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Please enter a valid video embed URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https embed URLs are supported.');
  }

  const provider = matchEmbedProvider(parsed);
  if (!provider) {
    throw new Error(
      'This domain is not in the approved embed providers list (My3Cloud, DoodStream, PeeStream, Dropload).'
    );
  }

  const adapter: VideoMetadataAdapter = METADATA_ADAPTERS[provider.id] ?? {
    providerId: provider.id,
    providerName: provider.name,
    parseProviderSpecificHints: extractVideoPosterAndDurationAttributes,
  };

  const merged = {
    title: null as string | null,
    description: null as string | null,
    thumbnailUrl: null as string | null,
    durationSeconds: null as number | null,
  };
  const sources = new Set<MetadataSource>();
  const warnings: string[] = [];

  // 1. Official Provider API (if available & configured)
  if (adapter.fetchOfficialApi) {
    const apiData = await adapter.fetchOfficialApi(parsed);
    if (apiData) {
      mergeFields(merged, apiData, adapter.providerName, sources, warnings);
    }
  }

  // 2. Explicit oEmbed endpoint from adapter (if defined)
  const needsMore = () => !merged.title || !merged.thumbnailUrl || merged.durationSeconds === null;
  if (needsMore() && adapter.getOembedEndpoint) {
    const oembedUrl = adapter.getOembedEndpoint(parsed);
    if (oembedUrl) {
      const oembedData = await fetchOembedMetadata(oembedUrl, adapter.providerName);
      if (oembedData) {
        mergeFields(merged, oembedData, adapter.providerName, sources, warnings);
      }
    }
  }

  // 3 & 4. Fetch public page metadata (OG / Twitter / JSON-LD / oEmbed link) + provider adapter hints
  const urlsToTry: string[] = [parsed.toString()];
  if (adapter.getAlternateMetadataUrl) {
    const alt = adapter.getAlternateMetadataUrl(parsed);
    if (alt && alt !== parsed.toString()) {
      urlsToTry.push(alt);
    }
  }

  let fetchSucceeded = false;
  for (const targetUrl of urlsToTry) {
    if (!needsMore()) break;
    try {
      const res = await safeFetchApprovedUrl(targetUrl, {
        expectedTypes: ['html'],
      });
      fetchSucceeded = true;

      const parsedHtml = parseHtmlMetadata(res.body, res.finalUrl);

      // Try discovered oEmbed link before falling back to HTML tags
      if (needsMore() && parsedHtml.oembedUrl) {
        const oembedData = await fetchOembedMetadata(parsedHtml.oembedUrl, adapter.providerName);
        if (oembedData) {
          mergeFields(merged, oembedData, adapter.providerName, sources, warnings);
        }
      }

      mergeFields(
        merged,
        {
          title: parsedHtml.title,
          description: parsedHtml.description,
          thumbnailUrl: parsedHtml.thumbnailUrl,
          durationSeconds: parsedHtml.durationSeconds,
          sourcesUsed: parsedHtml.sourcesUsed,
          warnings: [],
        },
        adapter.providerName,
        sources,
        warnings
      );

      if (needsMore() && adapter.parseProviderSpecificHints) {
        const hints = adapter.parseProviderSpecificHints(res.body, res.finalUrl);
        mergeFields(merged, hints, adapter.providerName, sources, warnings);
      }
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : 'Unable to reach provider page.';
      warnings.push(
        targetUrl === parsed.toString()
          ? `${adapter.providerName} page fetch failed: ${reason}`
          : `Alternate ${adapter.providerName} metadata page unavailable.`
      );
    }
  }

  const missingFields: MissingMetadataField[] = [];
  if (!merged.title) missingFields.push('title');
  if (merged.durationSeconds === null) missingFields.push('duration');
  if (!merged.thumbnailUrl) missingFields.push('thumbnail');

  let metadataStatus: MetadataStatus;
  if (missingFields.length === 0) {
    metadataStatus = 'complete';
  } else if (missingFields.length < 3) {
    metadataStatus = 'partial';
  } else if (!fetchSucceeded && sources.size === 0) {
    metadataStatus = 'failed';
  } else {
    metadataStatus = 'failed';
    warnings.push(
      `${adapter.providerName} did not expose accessible title, duration, or thumbnail metadata. Please enter the details manually.`
    );
  }

  if (missingFields.length > 0 && metadataStatus === 'partial') {
    warnings.push(
      `Could not retrieve: ${missingFields.join(', ')}. Please fill in the missing field(s) manually.`
    );
  }

  return {
    providerId: adapter.providerId,
    providerName: adapter.providerName,
    embedUrl: parsed.toString(),
    title: merged.title,
    description: merged.description,
    thumbnailUrl: merged.thumbnailUrl,
    durationSeconds: merged.durationSeconds,
    durationFormatted:
      merged.durationSeconds !== null ? formatDurationSeconds(merged.durationSeconds) : null,
    metadataStatus,
    sourcesUsed: sources.size > 0 ? Array.from(sources) : ['none'],
    missingFields,
    warnings: Array.from(new Set(warnings)),
  };
}
