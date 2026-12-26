import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth.ts';
import { extractVideoMetadata } from '@/lib/metadata/adapters.ts';

export const dynamic = 'force-dynamic';

const fetchMetadataSchema = z.object({
  url: z
    .string()
    .trim()
    .min(8, 'Please enter a valid video embed URL.')
    .max(600, 'URL is too long.'),
});

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const parsed = fetchMetadataSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid embed URL.' },
        { status: 400 }
      );
    }

    const metadata = await extractVideoMetadata(parsed.data.url);
    return NextResponse.json({ metadata });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to fetch metadata for this URL.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
