import firebaseConfig from '../firebase-applet-config.json';

const FIREBASE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const DEFAULT_CACHE_MS = 60 * 60 * 1000; // 1 hour fallback
const MAX_CACHE_MS = 6 * 60 * 60 * 1000; // 6 hours max
const MIN_CACHE_MS = 5 * 60 * 1000; // 5 minutes min

interface GoogleJwk extends JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
}

interface JwkCache {
  keys: Map<string, GoogleJwk>;
  expiresAt: number;
}

const globalCache = globalThis as typeof globalThis & {
  __vidnestFirebaseJwkCache?: JwkCache;
};

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
  adminClaim: boolean;
  exp: number;
}

export type FirebaseVerifyResult =
  | { ok: true; user: VerifiedFirebaseUser }
  | { ok: false; status: 401 | 502 | 503; error: string };

const textDecoder = new TextDecoder();

function decodeBase64UrlToBytes(input: string): Uint8Array {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function decodeBase64UrlJson<T>(input: string): T | null {
  try {
    const bytes = decodeBase64UrlToBytes(input);
    return JSON.parse(textDecoder.decode(bytes)) as T;
  } catch {
    return null;
  }
}

function parseCacheControlMaxAgeMs(header: string | null): number {
  if (!header) return DEFAULT_CACHE_MS;
  const match = header.match(/max-age=(\d+)/i);
  if (!match) return DEFAULT_CACHE_MS;
  const ms = Number.parseInt(match[1], 10) * 1000;
  if (!Number.isFinite(ms) || ms <= 0) return DEFAULT_CACHE_MS;
  return Math.min(Math.max(ms, MIN_CACHE_MS), MAX_CACHE_MS);
}

async function getGoogleJwks(forceRefresh = false): Promise<Map<string, GoogleJwk>> {
  const cached = globalCache.__vidnestFirebaseJwkCache;
  if (!forceRefresh && cached && cached.expiresAt > Date.now() && cached.keys.size > 0) {
    return cached.keys;
  }

  const res = await fetch(FIREBASE_JWK_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase signing keys (HTTP ${res.status}).`);
  }

  const body = (await res.json()) as { keys?: GoogleJwk[] };
  if (!Array.isArray(body.keys) || body.keys.length === 0) {
    throw new Error('Firebase signing key response was empty.');
  }

  const keys = new Map<string, GoogleJwk>();
  for (const jwk of body.keys) {
    if (typeof jwk.kid === 'string' && jwk.kty === 'RSA') {
      keys.set(jwk.kid, jwk);
    }
  }

  globalCache.__vidnestFirebaseJwkCache = {
    keys,
    expiresAt: Date.now() + parseCacheControlMaxAgeMs(res.headers.get('cache-control')),
  };

  return keys;
}

export function getFirebaseProjectId(): string {
  const id =
    (typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
        process.env.FIREBASE_PROJECT_ID?.trim()
      : '') ||
    firebaseConfig.projectId?.trim() ||
    '';

  if (!id || id === 'remixed-project-id') return '';
  return id;
}

export function isFirebaseAuthConfigured(): boolean {
  return Boolean(getFirebaseProjectId());
}

/**
 * Verifies a Firebase ID token using Web Crypto RS256 against Google's official JWKs.
 * Compatible with both Node.js and Cloudflare Workers without firebase-admin or IAM keys.
 */
export async function verifyFirebaseIdToken(token: string): Promise<FirebaseVerifyResult> {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    return {
      ok: false,
      status: 503,
      error: 'Firebase Authentication is not configured on this server.',
    };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return {
      ok: false,
      status: 401,
      error: 'Malformed Firebase authentication token.',
    };
  }

  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) {
    return { ok: false, status: 401, error: 'Malformed Firebase authentication token.' };
  }

  const header = decodeBase64UrlJson<{ alg?: string; kid?: string; typ?: string }>(headerB64);
  if (!header || header.alg !== 'RS256' || !header.kid) {
    return {
      ok: false,
      status: 401,
      error: 'Unsupported Firebase token algorithm or missing key ID.',
    };
  }

  let keys: Map<string, GoogleJwk>;
  try {
    keys = await getGoogleJwks(false);
    if (!keys.has(header.kid)) {
      // Retry once on key rotation
      keys = await getGoogleJwks(true);
    }
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Unable to reach Google signing certificates to verify your session.',
    };
  }

  const jwk = keys.get(header.kid);
  if (!jwk) {
    return {
      ok: false,
      status: 401,
      error: 'Firebase signing key not recognized. Please sign in again.',
    };
  }

  let validSignature = false;
  try {
    const cryptoKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const dataBytes = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sigBytes = decodeBase64UrlToBytes(sigB64);
    validSignature = await globalThis.crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      sigBytes as BufferSource,
      dataBytes as BufferSource
    );
  } catch {
    validSignature = false;
  }

  if (!validSignature) {
    return {
      ok: false,
      status: 401,
      error: 'Invalid Firebase token signature.',
    };
  }

  const payload = decodeBase64UrlJson<{
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
    admin?: boolean;
    role?: string;
  }>(payloadB64);

  if (!payload) {
    return { ok: false, status: 401, error: 'Unable to parse Firebase token payload.' };
  }

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.iss !== expectedIssuer) {
    return { ok: false, status: 401, error: 'Invalid Firebase token issuer.' };
  }
  if (payload.aud !== projectId) {
    return { ok: false, status: 401, error: 'Invalid Firebase token audience.' };
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    return { ok: false, status: 401, error: 'Invalid Firebase user subject.' };
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return { ok: false, status: 401, error: 'Your sign-in session expired. Please sign in again.' };
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) {
    return { ok: false, status: 401, error: 'Invalid Firebase token issued-at time.' };
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 60) {
    return { ok: false, status: 401, error: 'Invalid Firebase auth time.' };
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const adminClaim =
    payload.admin === true ||
    (typeof payload.role === 'string' && payload.role.toLowerCase() === 'admin');

  return {
    ok: true,
    user: {
      uid: payload.sub,
      email,
      emailVerified: payload.email_verified === true,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      picture: typeof payload.picture === 'string' ? payload.picture : undefined,
      adminClaim,
      exp: payload.exp * 1000,
    },
  };
}
