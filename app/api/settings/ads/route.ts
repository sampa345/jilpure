import { NextResponse } from 'next/server';
import { DEFAULT_AD_SETTINGS, getAdSettings } from '@/lib/site-settings-store.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { settings } = await getAdSettings();
    return NextResponse.json(settings, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(DEFAULT_AD_SETTINGS, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }
}
