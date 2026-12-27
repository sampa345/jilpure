import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  let val = raw.trim();
  // Strip accidental wrapping single or double quotes pasted in secret managers
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

/**
 * Normalizes a Supabase project URL by stripping wrapping quotes, spaces,
 * trailing slashes, or accidentally pasted API subpaths (/rest/v1, /storage/v1, etc.).
 */
export function normalizeSupabaseUrl(raw: string | undefined): string {
  const cleaned = cleanEnvValue(raw);
  if (!cleaned) return '';

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function getSupabaseUrl(): string {
  return (
    normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) ||
    normalizeSupabaseUrl(process.env.SUPABASE_URL)
  );
}

export function getRawSupabaseUrlPresent(): boolean {
  return Boolean(
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL) ||
      cleanEnvValue(process.env.SUPABASE_URL)
  );
}

export function getSupabaseHost(): string {
  const url = getSupabaseUrl();
  if (!url) return '';
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

export function getSupabaseAnonKey(): string {
  return (
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
    cleanEnvValue(process.env.SUPABASE_ANON_KEY)
  );
}

export function getSupabaseServiceRoleKey(): string {
  return (
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY) ||
    cleanEnvValue(process.env.SUPABASE_SECRET_KEY)
  );
}

export function looksLikePublishableKey(key: string): boolean {
  if (!key) return false;
  if (key.startsWith('sb_publishable_')) return true;

  // Check legacy JWT payload role === 'anon' without logging or exposing the token
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const payload = JSON.parse(atob(padded)) as { role?: string };
      return payload.role === 'anon';
    } catch {
      return false;
    }
  }

  return false;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseServiceRoleKey());
}

export function getSupabaseConfigDiagnostics(): {
  urlPresent: boolean;
  urlValid: boolean;
  host: string;
  anonKeyPresent: boolean;
  serviceKeyPresent: boolean;
  serviceKeyIsPublishable: boolean;
  configured: boolean;
} {
  const urlPresent = getRawSupabaseUrlPresent();
  const url = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  const serviceKey = getSupabaseServiceRoleKey();
  return {
    urlPresent,
    urlValid: Boolean(url),
    host: getSupabaseHost(),
    anonKeyPresent: Boolean(anonKey),
    serviceKeyPresent: Boolean(serviceKey),
    serviceKeyIsPublishable: looksLikePublishableKey(serviceKey),
    configured: Boolean(url && serviceKey),
  };
}

export interface SupabaseErrorLike {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
  statusCode?: string | number;
}

export function isMissingTableError(error: SupabaseErrorLike | null | undefined): boolean {
  if (!error) return false;
  const msg = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /could not find the table|relation .* does not exist/i.test(msg)
  );
}

export function isMissingColumnError(error: SupabaseErrorLike | null | undefined): boolean {
  if (!error) return false;
  const msg = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* does not exist|could not find the .* column/i.test(msg)
  );
}

export function isInvalidKeyError(error: SupabaseErrorLike | null | undefined): boolean {
  if (!error) return false;
  const msg = `${error.message ?? ''} ${error.hint ?? ''}`.toLowerCase();
  return (
    error.status === 401 ||
    String(error.statusCode ?? '') === '401' ||
    error.code === 'PGRST301' ||
    /invalid api key|jwt expired|jwt invalid|no api key found|apikey/i.test(msg)
  );
}

export function isPermissionError(error: SupabaseErrorLike | null | undefined): boolean {
  if (!error) return false;
  const msg = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return (
    error.code === '42501' ||
    error.status === 403 ||
    String(error.statusCode ?? '') === '403' ||
    /permission denied|row-level security|new row violates row-level security/i.test(msg)
  );
}

export function formatSupabaseErrorMessage(
  error: SupabaseErrorLike | null | undefined,
  fallback: string
): string {
  if (!error) return fallback;
  if (isInvalidKeyError(error)) {
    return 'Invalid Supabase API key. Verify SUPABASE_SERVICE_ROLE_KEY uses your Secret key (sb_secret_...) or legacy service_role key.';
  }
  if (isPermissionError(error)) {
    return 'Supabase rejected the request (permission / RLS). Ensure SUPABASE_SERVICE_ROLE_KEY is set to your Secret / service_role key, not the publishable/anon key.';
  }
  if (isMissingTableError(error)) {
    return 'The "videos" table is missing in Supabase. Copy and run schema.sql in Supabase Dashboard → SQL Editor.';
  }
  if (isMissingColumnError(error)) {
    return 'Your Supabase "videos" table is missing newer metadata columns. Re-run the latest schema.sql in SQL Editor.';
  }
  if (error.code === '23505') {
    return 'A video with this slug already exists.';
  }
  if (/fetch failed|enotfound|econnrefused|network|timeout/i.test(error.message ?? '')) {
    return 'Unable to reach Supabase. Check NEXT_PUBLIC_SUPABASE_URL and try again.';
  }
  return fallback;
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const serviceRoleKey = getSupabaseServiceRoleKey();
  if (!url || !serviceRoleKey) return null;

  const signature = `${url}|${serviceRoleKey.length}|${serviceRoleKey.slice(0, 8)}|${serviceRoleKey.slice(-8)}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(url, serviceRoleKey, {
      db: {
        schema: 'public',
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
    cachedSignature = signature;
  }
  return cachedClient;
}
