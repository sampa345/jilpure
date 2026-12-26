import { NextResponse } from 'next/server';
import { getAuthStatus } from '@/lib/admin-auth.ts';
import { getActiveBackend } from '@/lib/video-store.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status = await getAuthStatus();
  return NextResponse.json({
    needsSetup: status.needsSetup,
    usesEnvPasscode: status.usesEnvPasscode,
    requiresEmail: status.requiresEmail,
    backend: getActiveBackend(),
  });
}
