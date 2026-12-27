import { NextResponse, type NextRequest } from 'next/server';
import { isBlockedHostname } from '@/lib/metadata/safe-fetch.ts';

export const dynamic = 'force-dynamic';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_PREFIXES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];

function validateRemoteImageUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return null;
    if (isBlockedHostname(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get('url');
  if (!rawUrl) {
    return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
  }

  let currentUrl = validateRemoteImageUrl(rawUrl);
  if (!currentUrl) {
    return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);

  try {
    for (let hop = 0; hop <= 2; hop += 1) {
      const res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
          Referer: `${currentUrl.origin}/`,
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location || hop === 2) {
          return NextResponse.json({ error: 'Redirect limit reached' }, { status: 502 });
        }
        const nextUrl = validateRemoteImageUrl(new URL(location, currentUrl).toString());
        if (!nextUrl) {
          return NextResponse.json({ error: 'Blocked redirect target' }, { status: 400 });
        }
        currentUrl = nextUrl;
        continue;
      }

      if (!res.ok) {
        return NextResponse.json({ error: 'Upstream image unavailable' }, { status: 502 });
      }

      const contentType = (res.headers.get('content-type') ?? '').toLowerCase().split(';')[0].trim();
      if (!ALLOWED_IMAGE_MIME_PREFIXES.some((prefix) => contentType.startsWith(prefix))) {
        return NextResponse.json({ error: 'Response is not a supported image' }, { status: 415 });
      }

      const declaredLen = Number(res.headers.get('content-length') ?? '0');
      if (Number.isFinite(declaredLen) && declaredLen > MAX_IMAGE_BYTES) {
        return NextResponse.json({ error: 'Image too large' }, { status: 413 });
      }

      const buf = await res.arrayBuffer();
      if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) {
        return NextResponse.json({ error: 'Image size out of bounds' }, { status: 413 });
      }

      return new NextResponse(buf, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(buf.byteLength),
          'Cache-Control': 'public, max-age=3600, s-maxage=86400',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    return NextResponse.json({ error: 'Upstream fetch failed' }, { status: 502 });
  } catch {
    return NextResponse.json({ error: 'Failed to load image' }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
