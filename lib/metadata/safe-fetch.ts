import { matchEmbedProvider } from '../video-providers.ts';

export const METADATA_FETCH_TIMEOUT_MS = 8_000;
export const METADATA_MAX_BYTES = 512 * 1024; // 512 KB hard cap
export const METADATA_MAX_REDIRECTS = 3;

const ALLOWED_PORTS = new Set(['', '80', '443']);

/**
 * Checks whether a hostname looks like a private, loopback, link-local,
 * metadata endpoint, or obfuscated numeric IP literal.
 */
export function isBlockedHostname(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '').trim();
  if (!host) return true;

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return true;
  }

  // Block IPv6 loopback, link-local, unique-local, unspecified, or IPv4-mapped
  if (host.includes(':')) {
    if (
      host === '::' ||
      host === '::1' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80:') ||
      host.startsWith('::ffff:')
    ) {
      return true;
    }
    return true; // Reject raw IPv6 literals for provider fetches
  }

  // Block decimal/hex/octal obfuscated IPv4 literals (e.g. 2130706433, 0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }

  // Dotted IPv4 literal check
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    ) {
      return true;
    }
    return true; // Reject all raw IPv4 literals; approved providers use domain names
  }

  return false;
}

export function validateApprovedProviderUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https URLs are allowed.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }

  if (!ALLOWED_PORTS.has(parsed.port)) {
    throw new Error('Only standard ports (80/443) are allowed.');
  }

  if (isBlockedHostname(parsed.hostname)) {
    throw new Error('Requests to local, private, or IP-literal hosts are blocked.');
  }

  const provider = matchEmbedProvider(parsed);
  if (!provider) {
    throw new Error(
      'Host is not in the approved video provider allowlist (My3Cloud, DoodStream, PeeStream, Dropload).'
    );
  }

  return parsed;
}

async function readBodyWithLimit(res: Response, maxBytes: number): Promise<string> {
  const contentLength = res.headers.get('content-length');
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error('Provider response exceeded maximum allowed size.');
    }
  }

  if (!res.body) {
    const text = await res.text();
    if (text.length > maxBytes) {
      throw new Error('Provider response exceeded maximum allowed size.');
    }
    return text;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let totalBytes = 0;
  let result = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        // Stop reading once cap is hit; <head> metadata is normally within the first 512 KB
        break;
      }
      result += decoder.decode(value, { stream: true });
    }
    result += decoder.decode();
  } finally {
    reader.releaseLock();
  }

  return result;
}

export interface SafeFetchResult {
  finalUrl: URL;
  status: number;
  contentType: string;
  body: string;
}

/**
 * Fetches an approved video provider URL server-side with SSRF checks,
 * manual per-hop redirect validation, timeout, and body byte cap.
 */
export async function safeFetchApprovedUrl(
  initialUrl: string,
  options?: {
    accept?: string;
    expectedTypes?: Array<'html' | 'json'>;
    allowedHosts?: string[];
  }
): Promise<SafeFetchResult> {
  const expectedTypes = options?.expectedTypes ?? ['html'];
  let currentUrl = validateApprovedProviderUrl(initialUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), METADATA_FETCH_TIMEOUT_MS);

  try {
    for (let hop = 0; hop <= METADATA_MAX_REDIRECTS; hop += 1) {
      const res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept:
            options?.accept ??
            'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          Referer: `${currentUrl.origin}/`,
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });

      // Handle redirects manually and re-validate every destination host
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          throw new Error('Provider returned a redirect without a destination.');
        }
        if (hop === METADATA_MAX_REDIRECTS) {
          throw new Error('Too many redirects while contacting provider.');
        }
        const resolvedNext = new URL(location, currentUrl);
        currentUrl = validateApprovedProviderUrl(resolvedNext.toString());
        continue;
      }

      if (!res.ok) {
        throw new Error(`Provider returned HTTP ${res.status}.`);
      }

      const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
      const isJson = contentType.includes('application/json') || contentType.includes('+json');
      const isHtml =
        contentType.includes('text/html') || contentType.includes('application/xhtml+xml');

      if (
        (expectedTypes.includes('json') && isJson) ||
        (expectedTypes.includes('html') && (isHtml || !contentType))
      ) {
        const body = await readBodyWithLimit(res, METADATA_MAX_BYTES);
        return {
          finalUrl: currentUrl,
          status: res.status,
          contentType,
          body,
        };
      }

      throw new Error(`Unexpected response content type: ${contentType || 'unknown'}.`);
    }

    throw new Error('Redirect limit reached.');
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request to video provider timed out.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
