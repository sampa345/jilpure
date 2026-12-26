import { NextResponse } from 'next/server';
import { getAllowedAdminEmails, getAuthStatus } from '@/lib/admin-auth.ts';
import { getActiveBackend } from '@/lib/video-store.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status = await getAuthStatus();
  return NextResponse.json({
    authMode: status.authMode,
    needsSetup: status.needsSetup,
    usesEnvPasscode: status.usesEnvPasscode,
    requiresEmail: status.requiresEmail,
    hasAdminEmailAllowlist: getAllowedAdminEmails().length > 0,
    backend: getActiveBackend(),
  });
}
