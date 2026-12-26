import { NextResponse, type NextRequest } from 'next/server';
import {
  extractBearerToken,
  getAuthMode,
} from '@/lib/admin-auth.ts';
import { getSupabaseAdmin } from '@/lib/supabase-admin.ts';

export async function POST(req: NextRequest) {
  try {
    if (getAuthMode() === 'supabase') {
      const token = extractBearerToken(req);
      const adminClient = getSupabaseAdmin();
      if (token && adminClient) {
        // Best-effort server-side revocation of this Supabase Auth session
        await adminClient.auth.admin.signOut(token, 'local').catch(() => {});
      }
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
