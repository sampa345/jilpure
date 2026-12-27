import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth.ts';
import {
  formatSupabaseErrorMessage,
  getSupabaseAdmin,
  getSupabaseConfigDiagnostics,
  isInvalidKeyError,
  isMissingColumnError,
  isMissingTableError,
  isPermissionError,
} from '@/lib/supabase-admin.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const checkedAt = new Date().toISOString();
  const diag = getSupabaseConfigDiagnostics();

  if (!diag.urlPresent || !diag.serviceKeyPresent) {
    const missing: string[] = [];
    if (!diag.urlPresent) missing.push('NEXT_PUBLIC_SUPABASE_URL');
    if (!diag.serviceKeyPresent) missing.push('SUPABASE_SERVICE_ROLE_KEY');

    return NextResponse.json({
      configured: false,
      connected: false,
      backend: 'local',
      host: null,
      keyWarning: null,
      latencyMs: null,
      tableReady: false,
      columnsReady: false,
      videoCount: null,
      buckets: { videos: false, thumbnails: false },
      storageError: null,
      checkedAt,
      message: `Missing required environment secrets: ${missing.join(', ')}. Add them in Settings → Secrets or Cloudflare Variables & Secrets, then redeploy.`,
    });
  }

  if (!diag.urlValid) {
    return NextResponse.json({
      configured: false,
      connected: false,
      backend: 'local',
      host: null,
      keyWarning: null,
      latencyMs: null,
      tableReady: false,
      columnsReady: false,
      videoCount: null,
      buckets: { videos: false, thumbnails: false },
      storageError: null,
      checkedAt,
      message:
        'NEXT_PUBLIC_SUPABASE_URL is not a valid URL. Use your full project URL (for example https://your-project-ref.supabase.co).',
    });
  }

  const keyWarning = diag.serviceKeyIsPublishable
    ? 'SUPABASE_SERVICE_ROLE_KEY appears to be a publishable/anon key. Replace it with your Secret key (sb_secret_...) or legacy service_role key from Supabase → Project Settings → API Keys.'
    : null;

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({
      configured: false,
      connected: false,
      backend: 'local',
      host: diag.host || null,
      keyWarning,
      latencyMs: null,
      tableReady: false,
      columnsReady: false,
      videoCount: null,
      buckets: { videos: false, thumbnails: false },
      storageError: null,
      checkedAt,
      message: 'Supabase client could not be initialized.',
    });
  }

  const startedAt = Date.now();
  let connected = false;
  let tableReady = false;
  let columnsReady = false;
  let videoCount: number | null = null;
  let tableErrorMsg: string | null = null;

  try {
    const { count, error } = await supabase
      .from('videos')
      .select('id', { count: 'exact', head: true });

    if (!error) {
      connected = true;
      tableReady = true;
      videoCount = count ?? 0;
    } else if (isMissingTableError(error)) {
      connected = true;
      tableErrorMsg =
        'Connected to Supabase, but the "videos" table is missing. Copy and run schema.sql in Supabase Dashboard → SQL Editor.';
    } else if (isInvalidKeyError(error)) {
      tableErrorMsg =
        'Invalid Supabase API key. Check that SUPABASE_SERVICE_ROLE_KEY matches this project’s Secret key (sb_secret_...) or legacy service_role key.';
    } else if (isPermissionError(error)) {
      connected = true;
      tableErrorMsg =
        keyWarning ??
        'Supabase denied access to the "videos" table (RLS/permissions). Make sure SUPABASE_SERVICE_ROLE_KEY uses the Secret / service_role key.';
    } else {
      tableErrorMsg = formatSupabaseErrorMessage(
        error,
        'Supabase returned an error while checking the "videos" table.'
      );
    }
  } catch {
    return NextResponse.json({
      configured: true,
      connected: false,
      backend: 'supabase',
      host: diag.host || null,
      keyWarning,
      latencyMs: Date.now() - startedAt,
      tableReady: false,
      columnsReady: false,
      videoCount: null,
      buckets: { videos: false, thumbnails: false },
      storageError: null,
      checkedAt,
      message: `Unable to reach Supabase host (${diag.host || 'unknown'}). Verify NEXT_PUBLIC_SUPABASE_URL ends with .supabase.co and is reachable.`,
    });
  }

  // Check whether newer embed metadata columns exist
  if (tableReady) {
    try {
      const { error: colErr } = await supabase
        .from('videos')
        .select('id,embed_url,provider,duration_formatted,metadata_status')
        .limit(1);
      columnsReady = !colErr;
      if (colErr && !isMissingColumnError(colErr)) {
        columnsReady = false;
      }
    } catch {
      columnsReady = false;
    }
  }

  let categoriesReady = false;
  if (connected) {
    try {
      const { error: catErr } = await supabase
        .from('categories')
        .select('id', { count: 'exact', head: true });
      categoriesReady = !catErr;
    } catch {
      categoriesReady = false;
    }
  }

  let videosBucket = false;
  let thumbnailsBucket = false;
  let storageError: string | null = null;
  try {
    const { data: bucketList, error: bucketError } = await supabase.storage.listBuckets();
    if (!bucketError && Array.isArray(bucketList)) {
      connected = true;
      videosBucket = bucketList.some((b) => b.id === 'videos' || b.name === 'videos');
      thumbnailsBucket = bucketList.some((b) => b.id === 'thumbnails' || b.name === 'thumbnails');
    } else if (bucketError) {
      storageError = formatSupabaseErrorMessage(
        bucketError,
        'Unable to inspect Supabase Storage buckets.'
      );
    }
  } catch {
    storageError = 'Network error while checking Supabase Storage buckets.';
  }

  const latencyMs = Date.now() - startedAt;

  let message = 'Supabase database, metadata columns, and storage buckets are connected and ready.';
  if (keyWarning) {
    message = keyWarning;
  } else if (!tableReady && tableErrorMsg) {
    message = tableErrorMsg;
  } else if (storageError) {
    message = storageError;
  } else if (!columnsReady || !categoriesReady) {
    message =
      'Connected to Supabase, but newer tables/columns (categories table or metadata columns) need updating. Re-run schema.sql in SQL Editor (existing videos stay safe).';
  } else if (!videosBucket || !thumbnailsBucket) {
    message =
      'Database table is ready, but one or more storage buckets (videos / thumbnails) are missing. Run schema.sql in SQL Editor.';
  }

  return NextResponse.json({
    configured: true,
    connected,
    backend: 'supabase',
    host: diag.host || null,
    keyWarning,
    latencyMs,
    tableReady,
    columnsReady,
    categoriesReady,
    videoCount,
    buckets: {
      videos: videosBucket,
      thumbnails: thumbnailsBucket,
    },
    storageError,
    checkedAt,
    message,
  });
}
