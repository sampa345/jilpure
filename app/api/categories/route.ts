import { NextResponse } from 'next/server';
import { listCategories } from '@/lib/category-store.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { categories } = await listCategories();
    return NextResponse.json({ categories });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load categories.' },
      { status: 500 }
    );
  }
}
