import { NextResponse, type NextRequest } from 'next/server';

const globalMedia = globalThis as typeof globalThis & {
  __vidnestPreviewMedia?: Map<string, { data: Uint8Array; contentType: string }>;
};

const SAFE_NAME = /^(video|thumbnail)-\d+-[a-f0-9]+\.(mp4|webm|mov|jpg|png|webp)$/;

interface RouteContext {
  params: Promise<{ filename: string }>;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const { filename } = await context.params;
  if (!SAFE_NAME.test(filename)) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }

  const entry = globalMedia.__vidnestPreviewMedia?.get(filename);
  if (!entry) {
    return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
  }

  return new NextResponse(Buffer.from(entry.data), {
    status: 200,
    headers: {
      'Content-Type': entry.contentType,
      'Content-Length': String(entry.data.byteLength),
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
