import { formatViews, type VideoItem } from './videos.ts';
import {
  formatSupabaseErrorMessage,
  getSupabaseAdmin,
  isMissingColumnError,
  isSupabaseConfigured,
} from './supabase-admin.ts';
import {
  formatDurationSeconds,
  type MetadataStatus,
} from './metadata/types.ts';
import { mirrorExternalThumbnailIfNeeded } from './thumbnail-mirror.ts';
import {
  parseDurationToSeconds,
  toSlug,
  type CreateVideoInput,
  type UpdateVideoInput,
} from './video-validation.ts';
import {
  cleanVideoCreator,
  cleanVideoDescription,
  cleanVideoTags,
  cleanVideoTitle,
} from './video-text-cleaner.ts';

// Edge/Workers-safe in-memory fallback when Supabase env vars are unset in preview
const globalStore = globalThis as typeof globalThis & {
  __vidnestLocalVideos?: VideoItem[];
};

interface SupabaseVideoRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  highlight_phrase: string;
  category: string;
  category_slug: string;
  tags: string[];
  creator: string;
  creator_slug: string;
  duration: string;
  duration_seconds: number;
  views: number;
  likes: number;
  dislikes: number;
  is_hd: boolean;
  being_watched: boolean;
  trending: boolean;
  region: 'sri-lanka' | 'india' | null;
  status: 'published' | 'draft';
  thumbnail_url: string;
  video_url: string | null;
  embed_url?: string | null;
  provider?: string | null;
  duration_formatted?: string | null;
  metadata_status?: MetadataStatus | null;
  crop_position: string;
  published_at: string;
  updated_at?: string;
}

function randomShortHex(): string {
  const bytes = new Uint8Array(2);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function relativeDateLabel(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days <= 0) return 'Today';
  if (days === 1) return '1 day ago';
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
  const months = Math.floor(days / 30);
  return `${months} ${months === 1 ? 'month' : 'months'} ago`;
}

function rowToVideoItem(row: SupabaseVideoRow): VideoItem {
  const total = row.likes + row.dislikes;
  const rating = total > 0 ? Math.round((row.likes / total) * 100) : 100;
  const safeTitle = cleanVideoTitle(row.title, 'Untitled Video');
  const safeCreator = cleanVideoCreator(row.creator, 'VidNest');
  return {
    id: row.id,
    slug: row.slug,
    title: safeTitle,
    description: cleanVideoDescription(row.description),
    highlightPhrase: cleanVideoDescription(row.highlight_phrase),
    category: row.category,
    categorySlug: row.category_slug,
    tags: cleanVideoTags(row.tags),
    creator: safeCreator,
    creatorSlug: toSlug(safeCreator) || row.creator_slug,
    duration: row.duration_formatted || row.duration,
    durationSeconds: row.duration_seconds,
    durationFormatted: row.duration_formatted || row.duration,
    views: row.views,
    viewsLabel: formatViews(row.views),
    likes: row.likes,
    dislikes: row.dislikes,
    rating,
    isHD: row.is_hd,
    publishedAt: (row.published_at || new Date().toISOString()).slice(0, 10),
    publishedLabel: relativeDateLabel(row.published_at || new Date().toISOString()),
    thumbnail: row.thumbnail_url,
    cropPosition: row.crop_position || 'center center',
    beingWatched: row.being_watched,
    trending: row.trending,
    region: row.region ?? undefined,
    videoUrl: row.video_url ?? row.embed_url ?? undefined,
    embedUrl: row.embed_url ?? undefined,
    provider: row.provider ?? undefined,
    metadataStatus: row.metadata_status ?? undefined,
    status: row.status,
    updatedAt: row.updated_at ?? row.published_at,
  };
}

function getLocalStore(): VideoItem[] {
  if (!globalStore.__vidnestLocalVideos) {
    globalStore.__vidnestLocalVideos = [];
  }
  return globalStore.__vidnestLocalVideos;
}

export function getActiveBackend(): 'supabase' | 'local' {
  return isSupabaseConfigured() ? 'supabase' : 'local';
}

export async function listVideos(options?: { includeDrafts?: boolean }): Promise<VideoItem[]> {
  const includeDrafts = options?.includeDrafts ?? false;
  const supabase = getSupabaseAdmin();

  if (supabase) {
    let query = supabase
      .from('videos')
      .select('*')
      .order('published_at', { ascending: false });

    if (!includeDrafts) {
      query = query.eq('status', 'published');
    }

    const { data, error } = await query;
    if (error) {
      console.error('Supabase listVideos error:', error);
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to load videos from Supabase database.'),
        { cause: error }
      );
    }
    return (data as SupabaseVideoRow[]).map(rowToVideoItem);
  }

  const local = getLocalStore();
  return includeDrafts ? [...local] : local.filter((v) => (v.status ?? 'published') === 'published');
}

export async function getVideoBySlugFromStore(slug: string): Promise<VideoItem | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('videos')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (error) {
      console.error('Supabase getVideoBySlug error:', error);
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to load video from Supabase database.'),
        { cause: error }
      );
    }
    return data ? rowToVideoItem(data as SupabaseVideoRow) : null;
  }

  const local = getLocalStore();
  return local.find((v) => v.slug === slug) ?? null;
}

export async function createVideo(input: CreateVideoInput): Promise<VideoItem> {
  const safeTitle = cleanVideoTitle(input.title, 'Untitled Video');
  const safeDescription = cleanVideoDescription(input.description);
  const safeHighlight = cleanVideoDescription(input.highlightPhrase);
  const safeTags = cleanVideoTags(input.tags);
  const safeCreator = cleanVideoCreator(input.creator, 'VidNest');

  const baseSlug = toSlug(input.slug || safeTitle) || `video-${Date.now()}`;
  const durationSeconds =
    input.durationSeconds !== undefined
      ? Math.max(0, Math.round(input.durationSeconds))
      : parseDurationToSeconds(input.duration);
  const durationFormatted =
    input.durationFormatted || formatDurationSeconds(durationSeconds);
  const effectiveVideoUrl = input.videoUrl || input.embedUrl || undefined;
  const categorySlug = toSlug(input.category);
  const creatorSlug = toSlug(safeCreator);
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const resolvedThumbUrl = await mirrorExternalThumbnailIfNeeded(input.thumbnail);
    const uniqueSlug = `${baseSlug}-${randomShortHex()}`;
    const baseInsert = {
      slug: uniqueSlug,
      title: safeTitle,
      description: safeDescription,
      highlight_phrase: safeHighlight,
      category: input.category,
      category_slug: categorySlug,
      tags: safeTags,
      creator: safeCreator,
      creator_slug: creatorSlug,
      duration: durationFormatted,
      duration_seconds: durationSeconds,
      views: 0,
      likes: 0,
      dislikes: 0,
      is_hd: input.isHD,
      being_watched: input.beingWatched,
      trending: input.trending,
      region: input.region ?? null,
      status: input.status,
      thumbnail_url: resolvedThumbUrl,
      video_url: effectiveVideoUrl ?? null,
      crop_position: input.cropPosition,
      published_at: new Date().toISOString(),
    };

    const fullInsert = {
      ...baseInsert,
      embed_url: input.embedUrl || null,
      provider: input.provider || null,
      duration_formatted: durationFormatted,
      metadata_status: input.metadataStatus ?? (input.embedUrl ? 'manual' : 'manual'),
    };

    let { data, error } = await supabase
      .from('videos')
      .insert(fullInsert)
      .select('*')
      .single();

    // Graceful fallback if existing Supabase table hasn't added the new metadata columns yet
    if (error && isMissingColumnError(error)) {
      const retry = await supabase
        .from('videos')
        .insert(baseInsert)
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error('Supabase createVideo error:', error);
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to save video to Supabase database.'),
        { cause: error }
      );
    }
    return rowToVideoItem(data as SupabaseVideoRow);
  }

  const local = getLocalStore();
  const exists = local.some((v) => v.slug === baseSlug);
  const slug = exists ? `${baseSlug}-${randomShortHex()}` : baseSlug;
  const nowIso = new Date().toISOString();
  const newItem: VideoItem = {
    id: `vid-${globalThis.crypto.randomUUID().slice(0, 8)}`,
    slug,
    title: safeTitle,
    description: safeDescription,
    highlightPhrase: safeHighlight,
    category: input.category,
    categorySlug,
    tags: safeTags,
    creator: safeCreator,
    creatorSlug,
    duration: durationFormatted,
    durationSeconds,
    durationFormatted,
    views: 0,
    viewsLabel: '0',
    likes: 0,
    dislikes: 0,
    rating: 100,
    isHD: input.isHD,
    publishedAt: nowIso.slice(0, 10),
    publishedLabel: 'Today',
    thumbnail: input.thumbnail,
    cropPosition: input.cropPosition,
    beingWatched: input.beingWatched,
    trending: input.trending,
    region: input.region ?? undefined,
    videoUrl: effectiveVideoUrl,
    embedUrl: input.embedUrl || undefined,
    provider: input.provider || undefined,
    metadataStatus: input.metadataStatus ?? 'manual',
    status: input.status,
  };
  globalStore.__vidnestLocalVideos = [newItem, ...local];
  return newItem;
}

export async function createVideosBatch(
  inputs: CreateVideoInput[],
  options?: { mirrorThumbnails?: boolean }
): Promise<VideoItem[]> {
  if (inputs.length === 0) return [];
  const mirrorThumbnails = options?.mirrorThumbnails ?? false;
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const resolvedThumbs = mirrorThumbnails
      ? await Promise.all(
          inputs.map((inp) => mirrorExternalThumbnailIfNeeded(inp.thumbnail))
        )
      : inputs.map((inp) => inp.thumbnail);

    const now = Date.now();
    const fullInserts = inputs.map((input, idx) => {
      const safeTitle = cleanVideoTitle(input.title, `Video ${idx + 1}`);
      const safeDescription = cleanVideoDescription(input.description);
      const safeHighlight = cleanVideoDescription(input.highlightPhrase);
      const safeTags = cleanVideoTags(input.tags);
      const safeCreator = cleanVideoCreator(input.creator, 'VidNest');

      const baseSlug = toSlug(input.slug || safeTitle) || `video-${now}-${idx}`;
      const durationSeconds =
        input.durationSeconds !== undefined
          ? Math.max(0, Math.round(input.durationSeconds))
          : parseDurationToSeconds(input.duration);
      const durationFormatted =
        input.durationFormatted || formatDurationSeconds(durationSeconds);
      const effectiveVideoUrl = input.videoUrl || input.embedUrl || undefined;
      const categorySlug = toSlug(input.category);
      const creatorSlug = toSlug(safeCreator);
      const uniqueSlug = `${baseSlug}-${randomShortHex()}${idx.toString(16)}`;
      const publishedAt = new Date(now - idx * 1000).toISOString();

      return {
        slug: uniqueSlug,
        title: safeTitle,
        description: safeDescription,
        highlight_phrase: safeHighlight,
        category: input.category,
        category_slug: categorySlug,
        tags: safeTags,
        creator: safeCreator,
        creator_slug: creatorSlug,
        duration: durationFormatted,
        duration_seconds: durationSeconds,
        views: 0,
        likes: 0,
        dislikes: 0,
        is_hd: input.isHD,
        being_watched: input.beingWatched,
        trending: input.trending,
        region: input.region ?? null,
        status: input.status,
        thumbnail_url: resolvedThumbs[idx],
        video_url: effectiveVideoUrl ?? null,
        embed_url: input.embedUrl || null,
        provider: input.provider || null,
        duration_formatted: durationFormatted,
        metadata_status: input.metadataStatus ?? 'complete',
        crop_position: input.cropPosition,
        published_at: publishedAt,
      };
    });

    let { data, error } = await supabase
      .from('videos')
      .insert(fullInserts)
      .select('*');

    if (error && isMissingColumnError(error)) {
      const baseInserts = fullInserts.map((row) => {
        const legacy = { ...row } as Record<string, unknown>;
        delete legacy.embed_url;
        delete legacy.provider;
        delete legacy.duration_formatted;
        delete legacy.metadata_status;
        return legacy;
      });
      const retry = await supabase.from('videos').insert(baseInserts).select('*');
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error('Supabase createVideosBatch error:', error);
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to save synced videos to Supabase database.'),
        { cause: error }
      );
    }

    return ((data as SupabaseVideoRow[]) ?? []).map(rowToVideoItem);
  }

  const created: VideoItem[] = [];
  for (const input of inputs) {
    created.push(await createVideo(input));
  }
  return created;
}

export async function updateVideo(id: string, input: UpdateVideoInput): Promise<VideoItem | null> {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = cleanVideoTitle(input.title, 'Untitled Video');
    if (input.slug !== undefined) patch.slug = toSlug(input.slug);
    if (input.description !== undefined) patch.description = cleanVideoDescription(input.description);
    if (input.highlightPhrase !== undefined) patch.highlight_phrase = cleanVideoDescription(input.highlightPhrase);
    if (input.category !== undefined) {
      patch.category = input.category;
      patch.category_slug = toSlug(input.category);
    }
    if (input.creator !== undefined) {
      const safeCreator = cleanVideoCreator(input.creator, 'VidNest');
      patch.creator = safeCreator;
      patch.creator_slug = toSlug(safeCreator);
    }
    if (input.duration !== undefined || input.durationSeconds !== undefined) {
      const nextSeconds =
        input.durationSeconds !== undefined
          ? Math.max(0, Math.round(input.durationSeconds))
          : parseDurationToSeconds(input.duration ?? '00:00');
      const nextFormatted =
        input.durationFormatted || formatDurationSeconds(nextSeconds);
      patch.duration = nextFormatted;
      patch.duration_seconds = nextSeconds;
      patch.duration_formatted = nextFormatted;
    }
    if (input.tags !== undefined) patch.tags = cleanVideoTags(input.tags);
    if (input.thumbnail !== undefined) {
      patch.thumbnail_url = await mirrorExternalThumbnailIfNeeded(input.thumbnail);
    }
    if (input.videoUrl !== undefined) patch.video_url = input.videoUrl || null;
    if (input.embedUrl !== undefined) patch.embed_url = input.embedUrl || null;
    if (input.provider !== undefined) patch.provider = input.provider || null;
    if (input.metadataStatus !== undefined) patch.metadata_status = input.metadataStatus;
    if (input.region !== undefined) patch.region = input.region ?? null;
    if (input.status !== undefined) patch.status = input.status;
    if (input.isHD !== undefined) patch.is_hd = input.isHD;
    if (input.beingWatched !== undefined) patch.being_watched = input.beingWatched;
    if (input.trending !== undefined) patch.trending = input.trending;
    if (input.cropPosition !== undefined) patch.crop_position = input.cropPosition;
    if (input.views !== undefined) patch.views = input.views;
    if (input.likes !== undefined) patch.likes = input.likes;
    if (input.dislikes !== undefined) patch.dislikes = input.dislikes;

    let { data, error } = await supabase
      .from('videos')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    // Graceful fallback if existing Supabase table hasn't added the newer metadata columns yet
    if (error && isMissingColumnError(error)) {
      const legacyPatch = { ...patch };
      delete legacyPatch.embed_url;
      delete legacyPatch.provider;
      delete legacyPatch.duration_formatted;
      delete legacyPatch.metadata_status;

      const retry = await supabase
        .from('videos')
        .update(legacyPatch)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error('Supabase updateVideo error:', error);
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to update video in Supabase database.'),
        { cause: error }
      );
    }
    return data ? rowToVideoItem(data as SupabaseVideoRow) : null;
  }

  const local = getLocalStore();
  const idx = local.findIndex((v) => v.id === id);
  if (idx === -1) return null;

  const existing = local[idx];
  const likes = input.likes ?? existing.likes;
  const dislikes = input.dislikes ?? existing.dislikes;
  const total = likes + dislikes;
  const views = input.views ?? existing.views;

  const updated: VideoItem = {
    ...existing,
    ...(input.title !== undefined ? { title: cleanVideoTitle(input.title, 'Untitled Video') } : {}),
    ...(input.slug !== undefined && input.slug.trim() ? { slug: toSlug(input.slug) } : {}),
    ...(input.description !== undefined ? { description: cleanVideoDescription(input.description) } : {}),
    ...(input.highlightPhrase !== undefined ? { highlightPhrase: cleanVideoDescription(input.highlightPhrase) } : {}),
    ...(input.category !== undefined
      ? { category: input.category, categorySlug: toSlug(input.category) }
      : {}),
    ...(input.creator !== undefined
      ? (() => {
          const safeCreator = cleanVideoCreator(input.creator, 'VidNest');
          return { creator: safeCreator, creatorSlug: toSlug(safeCreator) };
        })()
      : {}),
    ...(input.duration !== undefined || input.durationSeconds !== undefined
      ? (() => {
          const nextSeconds =
            input.durationSeconds !== undefined
              ? Math.max(0, Math.round(input.durationSeconds))
              : parseDurationToSeconds(input.duration ?? '00:00');
          const nextFormatted =
            input.durationFormatted || formatDurationSeconds(nextSeconds);
          return {
            duration: nextFormatted,
            durationSeconds: nextSeconds,
            durationFormatted: nextFormatted,
          };
        })()
      : {}),
    ...(input.tags !== undefined ? { tags: cleanVideoTags(input.tags) } : {}),
    ...(input.thumbnail !== undefined ? { thumbnail: input.thumbnail } : {}),
    ...(input.videoUrl !== undefined ? { videoUrl: input.videoUrl || undefined } : {}),
    ...(input.embedUrl !== undefined ? { embedUrl: input.embedUrl || undefined } : {}),
    ...(input.provider !== undefined ? { provider: input.provider || undefined } : {}),
    ...(input.metadataStatus !== undefined ? { metadataStatus: input.metadataStatus } : {}),
    ...(input.region !== undefined ? { region: input.region ?? undefined } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.isHD !== undefined ? { isHD: input.isHD } : {}),
    ...(input.beingWatched !== undefined ? { beingWatched: input.beingWatched } : {}),
    ...(input.trending !== undefined ? { trending: input.trending } : {}),
    ...(input.cropPosition !== undefined ? { cropPosition: input.cropPosition } : {}),
    views,
    viewsLabel: formatViews(views),
    likes,
    dislikes,
    rating: total > 0 ? Math.round((likes / total) * 100) : 100,
  };

  const next = [...local];
  next[idx] = updated;
  globalStore.__vidnestLocalVideos = next;
  return updated;
}

export async function deleteVideo(id: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('videos').delete().eq('id', id);
    if (error) {
      console.error('Supabase deleteVideo error:', error);
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to delete video from Supabase database.'),
        { cause: error }
      );
    }
    return true;
  }

  const local = getLocalStore();
  const next = local.filter((v) => v.id !== id);
  if (next.length === local.length) return false;
  globalStore.__vidnestLocalVideos = next;
  return true;
}

export async function bulkUpdateVideos(
  ids: string[],
  action: 'publish' | 'draft' | 'delete'
): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    if (action === 'delete') {
      const { error, count } = await supabase
        .from('videos')
        .delete({ count: 'exact' })
        .in('id', ids);
      if (error) {
        console.error('Supabase bulk delete error:', error);
        throw new Error(
          formatSupabaseErrorMessage(error, 'Failed to delete selected videos.'),
          { cause: error }
        );
      }
      return count ?? ids.length;
    }

    const status = action === 'publish' ? 'published' : 'draft';
    const { error, count } = await supabase
      .from('videos')
      .update({ status }, { count: 'exact' })
      .in('id', ids);
    if (error) {
      console.error('Supabase bulk update error:', error);
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to update selected videos.'),
        { cause: error }
      );
    }
    return count ?? ids.length;
  }

  const local = getLocalStore();
  const idSet = new Set(ids);
  if (action === 'delete') {
    const next = local.filter((v) => !idSet.has(v.id));
    globalStore.__vidnestLocalVideos = next;
    return local.length - next.length;
  }

  const status: 'published' | 'draft' = action === 'publish' ? 'published' : 'draft';
  let changed = 0;
  const next: VideoItem[] = local.map((v) => {
    if (idSet.has(v.id)) {
      changed += 1;
      return { ...v, status };
    }
    return v;
  });
  globalStore.__vidnestLocalVideos = next;
  return changed;
}

export async function incrementVideoView(slug: string): Promise<{ views: number } | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: row, error: findErr } = await supabase
      .from('videos')
      .select('id, views')
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (findErr || !row) {
      return null;
    }

    const nextViews = Math.max(0, Number(row.views ?? 0)) + 1;
    const { error: updErr } = await supabase
      .from('videos')
      .update({
        views: nextViews,
        being_watched: true,
      })
      .eq('id', row.id);

    if (updErr) {
      return null;
    }

    return { views: nextViews };
  }

  const local = getLocalStore();
  const idx = local.findIndex((v) => v.slug === cleanSlug);
  if (idx === -1) return null;

  const existing = local[idx];
  const nextViews = existing.views + 1;
  const updated: VideoItem = {
    ...existing,
    views: nextViews,
    viewsLabel: formatViews(nextViews),
    beingWatched: true,
    updatedAt: new Date().toISOString(),
  };

  const next = [...local];
  next[idx] = updated;
  globalStore.__vidnestLocalVideos = next;
  return { views: nextViews };
}
