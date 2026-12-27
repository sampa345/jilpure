import { isBlockedHostname } from './metadata/safe-fetch.ts';
import { getSupabaseAdmin, getSupabaseHost } from './supabase-admin.ts';

const MAX_MIRROR_BYTES = 5 * 1024 * 1024;
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

/**
 * Best-effort helper to mirror an external thumbnail URL into the Supabase
 * `thumbnails` storage bucket so video cards stay fast and immune to hotlink
 * protection or expiring CDN URLs. Never throws; returns originalUrl on fallback.
 */
export async function mirrorExternalThumbnailIfNeeded(
  originalUrl: string
): Promise<string> {
  const trimmed = originalUrl.trim();
  if (!trimmed || trimmed.startsWith('/')) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return trimmed;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return trimmed;
  }
  if (parsed.username || parsed.password || isBlockedHostname(parsed.hostname)) {
    return trimmed;
  }

  const supabaseHost = getSupabaseHost();
  if (supabaseHost && parsed.hostname === supabaseHost) {
    return trimmed;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return trimmed;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4_500);

  try {
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        Accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8',
        Referer: `${parsed.origin}/`,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
    });

    if (!res.ok) return trimmed;

    // Re-verify final redirected destination hostname isn't blocked
    try {
      const finalParsed = new URL(res.url);
      if (isBlockedHostname(finalParsed.hostname)) return trimmed;
    } catch {
      return trimmed;
    }

    const contentType = (res.headers.get('content-type') ?? '')
      .toLowerCase()
      .split(';')[0]
      .trim();
    const ext = MIME_TO_EXT[contentType];
    if (!ext) return trimmed;

    const declaredLen = Number(res.headers.get('content-length') ?? '0');
    if (Number.isFinite(declaredLen) && declaredLen > MAX_MIRROR_BYTES) {
      return trimmed;
    }

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_MIRROR_BYTES) {
      return trimmed;
    }

    const bytes = new Uint8Array(buffer);
    const objectPath = `imported/${Date.now()}-${globalThis.crypto.randomUUID().slice(0, 8)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('thumbnails')
      .upload(objectPath, bytes, {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      return trimmed;
    }

    const { data: publicData } = supabase.storage
      .from('thumbnails')
      .getPublicUrl(objectPath);

    return publicData.publicUrl || trimmed;
  } catch {
    return trimmed;
  } finally {
    clearTimeout(timeout);
  }
}
