import { NextResponse, type NextRequest } from 'next/server';
import {
  getFirebaseProjectId,
  isFirebaseAuthConfigured,
  verifyFirebaseIdToken,
  type VerifiedFirebaseUser,
} from './firebase-token-verify.ts';

const textEncoder = new TextEncoder();

export type AdminAuthMode = 'firebase';

function cleanEnv(raw: string | undefined): string {
  if (!raw) return '';
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Supports a single email or comma-separated allowlist in ADMIN_EMAIL.
 */
export function getAllowedAdminEmails(): string[] {
  const raw = cleanEnv(process.env.ADMIN_EMAIL);
  if (!raw) return [];
  return raw
    .split(',')
    .map((e) => cleanEnv(e).toLowerCase())
    .filter(Boolean);
}

export function getAuthMode(): AdminAuthMode {
  return 'firebase';
}

export function isFirebaseAdminUser(user: VerifiedFirebaseUser): boolean {
  if (user.adminClaim) return true;
  if (!user.email || !user.emailVerified) return false;

  const allowedEmails = getAllowedAdminEmails();
  if (allowedEmails.length === 0) return false;

  return allowedEmails.some((allowed) =>
    timingSafeEqual(textEncoder.encode(user.email), textEncoder.encode(allowed))
  );
}

export async function getAuthStatus(): Promise<{
  authMode: AdminAuthMode;
  firebaseConfigured: boolean;
  projectId: string;
  hasAdminEmailAllowlist: boolean;
}> {
  return {
    authMode: 'firebase',
    firebaseConfigured: isFirebaseAuthConfigured(),
    projectId: getFirebaseProjectId(),
    hasAdminEmailAllowlist: getAllowedAdminEmails().length > 0,
  };
}

export async function verifyAdminSessionToken(
  token: string
): Promise<
  | { ok: true; user: VerifiedFirebaseUser }
  | { ok: false; status: 401 | 403 | 502 | 503; error: string }
> {
  const verified = await verifyFirebaseIdToken(token);
  if (!verified.ok) {
    return verified;
  }

  if (!isFirebaseAdminUser(verified.user)) {
    const allowedEmails = getAllowedAdminEmails();
    if (allowedEmails.length === 0) {
      return {
        ok: false,
        status: 403,
        error: `Signed in as "${verified.user.email || verified.user.uid}", but ADMIN_EMAIL is not configured yet. Add your Gmail address to ADMIN_EMAIL in Settings → Secrets (or Cloudflare Variables & Secrets) and redeploy.`,
      };
    }

    if (!verified.user.emailVerified) {
      return {
        ok: false,
        status: 403,
        error: `Your Google email "${verified.user.email}" is not verified. Verify it before accessing Admin Studio.`,
      };
    }

    return {
      ok: false,
      status: 403,
      error: `The Google account "${verified.user.email}" is not authorized for admin access. Sign in with the email configured in ADMIN_EMAIL.`,
    };
  }

  return { ok: true, user: verified.user };
}

export async function verifyAdminToken(token: string): Promise<boolean> {
  const res = await verifyAdminSessionToken(token);
  return res.ok;
}

export function extractBearerToken(req: NextRequest): string | null {
  const header = req.headers.get('authorization');
  if (!header) return null;
  const [scheme, value] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !value) return null;
  return value.trim();
}

export async function requireAdmin(req: NextRequest): Promise<NextResponse | null> {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: 'Unauthorized. Please sign in with Google as admin.' },
      { status: 401 }
    );
  }

  const res = await verifyAdminSessionToken(token);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return null;
}
