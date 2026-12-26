import { NextResponse, type NextRequest } from 'next/server';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const PBKDF2_ITERATIONS = 100_000;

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

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;

  if (!globalStore.__vidnestEphemeralSecret) {
    const rand = new Uint8Array(32);
    globalThis.crypto.getRandomValues(rand);
    globalStore.__vidnestEphemeralSecret = bytesToHex(rand);
  }
  return globalStore.__vidnestEphemeralSecret;
}

function getEnvPasscode(): string | null {
  const code = process.env.ADMIN_PASSCODE?.trim();
  return code && code.length > 0 ? code : null;
}

function getEnvAdminEmail(): string | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return email && email.length > 0 ? email : null;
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
  needsSetup: boolean;
  usesEnvPasscode: boolean;
  requiresEmail: boolean;
}> {
  const envPass = getEnvPasscode();
  const envEmail = getEnvAdminEmail();
  if (envPass) {
    return {
      needsSetup: false,
      usesEnvPasscode: true,
      requiresEmail: Boolean(envEmail),
    };
  }
  const stored = globalStore.__vidnestAdminAuth;
  return {
    needsSetup: !stored,
    usesEnvPasscode: false,
    requiresEmail: Boolean(stored?.email),
  };
}

export async function setupInitialAdminCredentials(
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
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

export async function verifyAdminCredentials(
  email: string,
  password: string
): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  const envPass = getEnvPasscode();
  const envEmail = getEnvAdminEmail();

  if (envPass) {
    const passOk = timingSafeEqual(
      textEncoder.encode(password),
      textEncoder.encode(envPass)
    );
    if (!envEmail) return passOk;
    const emailOk = timingSafeEqual(
      textEncoder.encode(normalizedEmail),
      textEncoder.encode(envEmail)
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
): Promise<{ token: string; expiresAt: number; adminEmail: string }> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + SESSION_TTL_SECONDS;
  const adminEmail = email.trim().toLowerCase() || 'admin';
  const payload = toBase64Url(
    textEncoder.encode(JSON.stringify({ role: 'admin', email: adminEmail, iat: now, exp }))
  );
  const sig = toBase64Url(await hmacSign(payload, getSigningSecret()));
  return { token: `${payload}.${sig}`, expiresAt: exp * 1000, adminEmail };
}

export async function verifyAdminToken(token: string): Promise<boolean> {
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
