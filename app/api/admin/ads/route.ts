import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth.ts';
import {
  getAdSettings,
  isValidAdDirectLinkInput,
  saveAdSettings,
} from '@/lib/site-settings-store.ts';

export const dynamic = 'force-dynamic';

const bannerConfigSchema = z
  .object({
    key: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_-]{8,80}$/, 'Invalid Adsterra Banner Key.'),
    scriptHost: z
      .string()
      .trim()
      .min(3)
      .max(160),
    width: z.number().int().min(120).max(1200).default(728),
    height: z.number().int().min(50).max(800).default(90),
  })
  .nullable()
  .optional();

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
  downloadDirectLinks: z
    .array(
      z
        .string()
        .trim()
        .max(1000)
        .refine(
          (val) => isValidAdDirectLinkInput(val),
          'All download Direct Links must be valid https:// or http:// URLs.'
        )
    )
    .max(6)
    .optional()
    .default([]),
  downloadAdsEnabled: z.boolean().optional().default(true),
  adsterraBannerTop: bannerConfigSchema,
  adsterraBannerMid: bannerConfigSchema,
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
