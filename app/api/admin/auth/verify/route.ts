import { NextResponse, type NextRequest } from 'next/server';
import {
  extractBearerToken,
  verifyAdminSessionToken,
} from '@/lib/admin-auth.ts';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: 'Missing Firebase authentication token.' },
      { status: 401 }
    );
  }

  const result = await verifyAdminSessionToken(token);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({
    ok: true,
    authMode: 'firebase',
    adminEmail: result.user.email || result.user.uid,
    name: result.user.name,
    picture: result.user.picture,
    expiresAt: result.user.exp,
  });
}
