import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth.ts';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase-admin.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const checkedAt = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      connected: false,
      backend: 'local',
      latencyMs: null,
      tableReady: false,
      videoCount: null,
      buckets: { videos: false, thumbnails: false },
      checkedAt,
      message:
        'Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Secrets to connect.',
    });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({
      configured: false,
      connected: false,
      backend: 'local',
      latencyMs: null,
      tableReady: false,
      videoCount: null,
      buckets: { videos: false, thumbnails: false },
      checkedAt,
      message: 'Supabase client could not be initialized.',
    });
  }

  const startedAt = Date.now();
  let tableReady = false;
  let videoCount: number | null = null;
  let tableErrorMsg: string | null = null;

  try {
    const { count, error } = await supabase
      .from('videos')
      .select('id', { count: 'exact', head: true });

    if (!error) {
      tableReady = true;
      videoCount = count ?? 0;
    } else {
      tableErrorMsg = 'Connected to Supabase, but the "videos" table is missing. Run schema.sql in SQL Editor.';
    }
  } catch {
    return NextResponse.json({
      configured: true,
      connected: false,
      backend: 'supabase',
      latencyMs: Date.now() - startedAt,
      tableReady: false,
      videoCount: null,
      buckets: { videos: false, thumbnails: false },
      checkedAt,
      message: 'Unable to reach Supabase. Verify NEXT_PUBLIC_SUPABASE_URL and network access.',
    });
  }

  let videosBucket = false;
  let thumbnailsBucket = false;
  try {
    const { data: bucketList, error: bucketError } = await supabase.storage.listBuckets();
    if (!bucketError && Array.isArray(bucketList)) {
      videosBucket = bucketList.some((b) => b.id === 'videos' || b.name === 'videos');
      thumbnailsBucket = bucketList.some((b) => b.id === 'thumbnails' || b.name === 'thumbnails');
    }
  } catch {
    // Storage bucket check failed silently; table status still reported accurately
  }

  const latencyMs = Date.now() - startedAt;
  const connected = tableReady;

  let message = 'Supabase database and storage buckets are connected and ready.';
  if (!tableReady && tableErrorMsg) {
    message = tableErrorMsg;
  } else if (!videosBucket || !thumbnailsBucket) {
    message =
      'Database table is ready, but one or more storage buckets (videos / thumbnails) are missing. Run schema.sql in SQL Editor.';
  }

  return NextResponse.json({
    configured: true,
    connected,
    backend: 'supabase',
    latencyMs,
    tableReady,
    videoCount,
    buckets: {
      videos: videosBucket,
      thumbnails: thumbnailsBucket,
    },
    checkedAt,
    message,
  });
}
