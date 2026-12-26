import { NextResponse, type NextRequest } from 'next/server';
import type { User } from '@supabase/supabase-js';
import {
  createSupabaseAuthClient,
  isSupabaseAuthConfigured,
} from './supabase-admin.ts';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const PBKDF2_ITERATIONS = 100_000;

export type AdminAuthMode = 'supabase' | 'local';

interface StoredAuthRecord {
  email: string;
  saltHex: string;
  hashHex: string;
}

const globalStore = globalThis as typeof globalThis & {
  __vidnestAdminAuth?: StoredAuthRecord | null;
  __vidnestEphemeralSecret?: string;
};

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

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

function getSigningSecret(): string {
  const envSecret = cleanEnv(process.env.SESSION_SECRET);
  if (envSecret && envSecret.length >= 16) return envSecret;

  if (!globalStore.__vidnestEphemeralSecret) {
    const rand = new Uint8Array(32);
    globalThis.crypto.getRandomValues(rand);
    globalStore.__vidnestEphemeralSecret = bytesToHex(rand);
  }
  return globalStore.__vidnestEphemeralSecret;
}

function getEnvPasscode(): string | null {
  const code = cleanEnv(process.env.ADMIN_PASSCODE);
  return code && code.length > 0 ? code : null;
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

/**
 * Checks whether an authenticated Supabase user is authorized for Admin Panel access.
 * Uses server-controlled `app_metadata.role` (never client-editable `user_metadata`)
 * or the server-side `ADMIN_EMAIL` allowlist.
 */
export function isSupabaseUserAdmin(user: User | null | undefined): boolean {
  if (!user) return false;
  const appRole = user.app_metadata?.role;
  if (typeof appRole === 'string' && appRole.toLowerCase() === 'admin') {
    return true;
  }

  const userEmail = user.email?.trim().toLowerCase();
  if (!userEmail) return false;

  const allowedEmails = getAllowedAdminEmails();
  if (allowedEmails.length === 0) return false;

  return allowedEmails.some((allowed) =>
    timingSafeEqual(textEncoder.encode(userEmail), textEncoder.encode(allowed))
  );
}

export function getAuthMode(): AdminAuthMode {
  return isSupabaseAuthConfigured() ? 'supabase' : 'local';
}

async function derivePbkdf2Hex(password: string, salt: Uint8Array): Promise<string> {
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

async function hmacSign(message: string, secret: string): Promise<Uint8Array> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, textEncoder.encode(message));
  return new Uint8Array(sig);
}

export async function getAuthStatus(): Promise<{
  authMode: AdminAuthMode;
  needsSetup: boolean;
  usesEnvPasscode: boolean;
  requiresEmail: boolean;
}> {
  if (isSupabaseAuthConfigured()) {
    return {
      authMode: 'supabase',
      needsSetup: false,
      usesEnvPasscode: false,
      requiresEmail: true,
    };
  }

  const envPass = getEnvPasscode();
  const allowedEmails = getAllowedAdminEmails();
  if (envPass) {
    return {
      authMode: 'local',
      needsSetup: false,
      usesEnvPasscode: true,
      requiresEmail: allowedEmails.length > 0,
    };
  }

  const stored = globalStore.__vidnestAdminAuth;
  return {
    authMode: 'local',
    needsSetup: !stored,
    usesEnvPasscode: false,
    requiresEmail: Boolean(stored?.email),
  };
}

export async function setupInitialAdminCredentials(
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseAuthConfigured()) {
    return {
      ok: false,
      error:
        'Supabase Auth is active. Create admin users inside Supabase Dashboard → Authentication → Users.',
    };
  }
  if (getEnvPasscode()) {
    return {
      ok: false,
      error: 'Admin credentials are already managed via environment configuration.',
    };
  }
  if (globalStore.__vidnestAdminAuth) {
    return { ok: false, error: 'Admin account has already been configured.' };
  }
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  const hashHex = await derivePbkdf2Hex(password, salt);
  globalStore.__vidnestAdminAuth = {
    email: email.trim().toLowerCase(),
    saltHex: bytesToHex(salt),
    hashHex,
  };
  return { ok: true };
}

export async function signInWithSupabaseAuth(
  email: string,
  password: string
): Promise<
  | {
      ok: true;
      token: string;
      expiresAt: number;
      adminEmail: string;
      authMode: 'supabase';
    }
  | { ok: false; status: number; error: string }
> {
  const client = createSupabaseAuthClient();
  if (!client) {
    return {
      ok: false,
      status: 503,
      error: 'Supabase Auth is not configured on the server.',
    };
  }

  let data;
  let error;
  try {
    const res = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    data = res.data;
    error = res.error;
  } catch {
    return {
      ok: false,
      status: 502,
      error:
        'Could not reach Supabase Auth. Check that NEXT_PUBLIC_SUPABASE_URL is valid and reachable.',
    };
  }

  if (error || !data.session || !data.user) {
    const msg = error?.message ?? '';
    if (/email not confirmed/i.test(msg)) {
      return {
        ok: false,
        status: 403,
        error:
          'This email is not confirmed yet in Supabase. Open Supabase Dashboard → Authentication → Users and confirm this user, then sign in again.',
      };
    }
    if (/invalid api key|apikey/i.test(msg)) {
      return {
        ok: false,
        status: 502,
        error:
          'Invalid Supabase API key. Verify NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in your environment secrets.',
      };
    }
    if (/fetch failed|network|enotfound|econnrefused/i.test(msg)) {
      return {
        ok: false,
        status: 502,
        error:
          'Unable to connect to Supabase URL. Check NEXT_PUBLIC_SUPABASE_URL in your environment secrets.',
      };
    }
    return {
      ok: false,
      status: 401,
      error:
        'Invalid email or password. Make sure this email account exists in Supabase Dashboard → Authentication → Users.',
    };
  }

  if (!isSupabaseUserAdmin(data.user)) {
    // End the temporary server-side auth session immediately
    await client.auth.signOut().catch(() => {});
    const signedInEmail = data.user.email ?? email.trim().toLowerCase();
    return {
      ok: false,
      status: 403,
      error: `Signed in as "${signedInEmail}", but this account does not have admin access yet. Add it to the ADMIN_EMAIL secret or set app_metadata.role = "admin" in Supabase.`,
    };
  }

  const expiresAt = data.session.expires_at
    ? data.session.expires_at * 1000
    : Date.now() + SESSION_TTL_SECONDS * 1000;

  return {
    ok: true,
    token: data.session.access_token,
    expiresAt,
    adminEmail: data.user.email ?? email.trim().toLowerCase(),
    authMode: 'supabase',
  };
}

export async function verifyAdminCredentials(
  email: string,
  password: string
): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  const envPass = getEnvPasscode();
  const allowedEmails = getAllowedAdminEmails();

  if (envPass) {
    const passOk = timingSafeEqual(
      textEncoder.encode(password),
      textEncoder.encode(envPass)
    );
    if (allowedEmails.length === 0) return passOk;
    const emailOk = allowedEmails.some((allowed) =>
      timingSafeEqual(textEncoder.encode(normalizedEmail), textEncoder.encode(allowed))
    );
    return passOk && emailOk;
  }

  const stored = globalStore.__vidnestAdminAuth;
  if (!stored) return false;
  const emailOk = timingSafeEqual(
    textEncoder.encode(normalizedEmail),
    textEncoder.encode(stored.email)
  );
  const computedHex = await derivePbkdf2Hex(password, hexToBytes(stored.saltHex));
  const passOk = timingSafeEqual(hexToBytes(computedHex), hexToBytes(stored.hashHex));
  return emailOk && passOk;
}

export async function createAdminToken(
  email: string
): Promise<{ token: string; expiresAt: number; adminEmail: string; authMode: 'local' }> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + SESSION_TTL_SECONDS;
  const adminEmail = email.trim().toLowerCase() || 'admin';
  const payload = toBase64Url(
    textEncoder.encode(JSON.stringify({ role: 'admin', email: adminEmail, iat: now, exp }))
  );
  const sig = toBase64Url(await hmacSign(payload, getSigningSecret()));
  return {
    token: `${payload}.${sig}`,
    expiresAt: exp * 1000,
    adminEmail,
    authMode: 'local',
  };
}

export async function verifyAdminToken(token: string): Promise<boolean> {
  if (isSupabaseAuthConfigured()) {
    const client = createSupabaseAuthClient();
    if (!client) return false;
    try {
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user) return false;
      return isSupabaseUserAdmin(data.user);
    } catch {
      return false;
    }
  }

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  try {
    const expectedSig = await hmacSign(payload, getSigningSecret());
    const providedSig = fromBase64Url(sig);
    if (!timingSafeEqual(expectedSig, providedSig)) return false;

    const decoded = JSON.parse(textDecoder.decode(fromBase64Url(payload))) as {
      role?: string;
      exp?: number;
    };
    const now = Math.floor(Date.now() / 1000);
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > now;
  } catch {
    return false;
  }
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
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.json(
      { error: 'Unauthorized. Please sign in as admin.' },
      { status: 401 }
    );
  }
  return null;
}
