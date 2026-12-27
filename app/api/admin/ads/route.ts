import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth.ts';
import {
  getAdSettings,
  isValidAdDirectLinkInput,
  saveAdSettings,
} from '@/lib/site-settings-store.ts';

export const dynamic = 'force-dynamic';

const updateAdSettingsSchema = z.object({
  adsterraDirectLink: z
    .string()
    .trim()
    .max(1000, 'Direct Link URL cannot exceed 1000 characters.')
    .refine(
      (val) => isValidAdDirectLinkInput(val),
      'Please enter a valid https:// or http:// Adsterra Direct Link URL.'
    ),
  adsterraEnabled: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const data = await getAdSettings();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Unable to load Adsterra settings.',
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const parsed = updateAdSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Invalid Adsterra settings.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const settings = await saveAdSettings(parsed.data);
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Unable to save Adsterra settings.',
      },
      { status: 400 }
    );
  }
}
