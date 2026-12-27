const VIDEO_FILE_EXT_RE = /\.(?:mp4|mkv|avi|mov|webm|flv|wmv|m4v|mpg|mpeg|3gp|ts)(?=$|\s|\]|\))/gi;

const URL_DOOD_RE =
  /https?:\/\/[^\s]*(?:dood[\s._-]*stream|dood\.[a-z]{2,10}|doodapi\.[a-z]{2,10}|ds2play|myvidplay|dooodster)[^\s]*/gi;

const DOOD_HOST_WORD =
  '(?:dood[\\s._-]*stream|doodstream|doodapi\\.[a-z]{2,10}|dood\\.[a-z]{2,10}|ds2play\\.[a-z]{2,10}|myvidplay\\.[a-z]{2,10}|dooodster\\.[a-z]{2,10})';

const DOOD_AT_RE = new RegExp(
  `\\b(?:watch|stream|play|download)?\\s*(?:online\\s+|free\\s+)?(?:on|at|via|from)\\s+${DOOD_HOST_WORD}\\b`,
  'gi'
);

const DOOD_PHRASE_RE = new RegExp(
  `(?:^|[\\s\\-|–—:/•·(\\[])(?:${DOOD_HOST_WORD})(?:[\\s\\-|–—:/•·)\\]]|$)`,
  'gi'
);

const DOOD_WORD_RE = /\b(?:dood[\s._-]*stream|doodstream)\b/gi;

const WATCH_PREFIX_RE = /^(?:watch|stream|download)\s+(?:online\s+|free\s+|full\s+video\s+)?/i;

const SLUG_TOKEN_RE = /(?:[a-z][a-z0-9]*-){2,}[a-z0-9]+/gi;

const BANNED_TAG_RE =
  /^(?:dood[\s._-]*stream|doodstream|dood|dood\.so|doodapi|ds2play|myvidplay|d000d|d0o0d|dooodster)$/i;

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

function stripProviderNoise(input: string): string {
  const hadDoodHost =
    DOOD_WORD_RE.test(input) ||
    /(?:doodapi|dood\.[a-z]{2,10}|ds2play|myvidplay|dooodster)/i.test(input);
  DOOD_WORD_RE.lastIndex = 0;

  let text = input
    .replace(URL_DOOD_RE, ' ')
    .replace(DOOD_AT_RE, ' ')
    .replace(DOOD_PHRASE_RE, ' ')
    .replace(DOOD_WORD_RE, ' ');

  if (hadDoodHost) {
    text = text.replace(WATCH_PREFIX_RE, '');
  }

  return text
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function trimEdgePunctuation(input: string): string {
  return input
    .replace(/^[\s\-|–—:/•·_,.;]+/, '')
    .replace(/[\s\-|–—:/•·_,;]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes a raw video title or filename into a clean, readable display title
 * and removes any DoodStream branding or file extensions.
 */
export function cleanVideoTitle(
  raw: string | null | undefined,
  fallback = ''
): string {
  if (!raw) return fallback;

  let text = decodeBasicEntities(raw)
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim();

  if (!text) return fallback;

  // 1. Strip file extensions (.mp4, .mkv, etc.) and DoodStream phrases/words
  text = text.replace(VIDEO_FILE_EXT_RE, ' ');
  text = stripProviderNoise(text);

  // 2. Replace underscores used as word separators
  text = text.replace(/_+/g, ' ');

  // 3. Convert dot-separated filenames when there are no spaces
  if (!/\s/.test(text)) {
    text = text.replace(/(?<=[a-z0-9])\.(?=[a-z0-9])/gi, ' ');
  }

  // 4. Convert slug-style hyphen chains (e.g. "Desi-girl-records-her-video") into spaces
  text = text.replace(SLUG_TOKEN_RE, (match) => match.replace(/-+/g, ' '));

  // If still no spaces at all and contains hyphens, convert remaining hyphens
  if (!/\s/.test(text) && text.includes('-')) {
    text = text.replace(/-+/g, ' ');
  }

  // 5. Re-run provider noise strip in case hyphen splitting exposed "doodstream"
  text = stripProviderNoise(text);
  text = trimEdgePunctuation(text);

  if (!text) return fallback;

  // Capitalize the very first letter if lowercase (common in converted filenames/slugs)
  if (/^[a-z]/.test(text)) {
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }

  return text.slice(0, 160).trim() || fallback;
}

/**
 * Cleans video descriptions of any DoodStream mentions/links.
 */
export function cleanVideoDescription(raw: string | null | undefined): string {
  if (!raw) return '';
  const text = decodeBasicEntities(raw)
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ');

  const cleaned = trimEdgePunctuation(stripProviderNoise(text));
  return cleaned.slice(0, 2000).trim();
}

/**
 * Strips DoodStream / host-mirror names from tag arrays and deduplicates.
 */
export function cleanVideoTags(tags: string[] | null | undefined): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of tags) {
    if (typeof tag !== 'string') continue;
    const cleaned = trimEdgePunctuation(stripProviderNoise(tag));
    if (!cleaned || BANNED_TAG_RE.test(cleaned)) continue;
    const lower = cleaned.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    out.push(cleaned.slice(0, 40));
  }
  return out;
}

/**
 * Replaces DoodStream as creator name with clean default creator name.
 */
export function cleanVideoCreator(
  raw: string | null | undefined,
  fallback = 'VidNest'
): string {
  if (!raw) return fallback;
  const cleaned = trimEdgePunctuation(stripProviderNoise(raw));
  if (!cleaned || BANNED_TAG_RE.test(cleaned)) return fallback;
  return cleaned.slice(0, 80);
}
