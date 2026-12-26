import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth.ts';
import { SUPABASE_SCHEMA_SQL } from '@/lib/supabase-schema.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  return NextResponse.json({
    filename: 'schema.sql',
    schemaSql: SUPABASE_SCHEMA_SQL,
  });
}
