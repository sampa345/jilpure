import { VIDEOS, formatViews, type VideoItem } from './videos.ts';
import { getSupabaseAdmin, isSupabaseConfigured } from './supabase-admin.ts';
import {
  parseDurationToSeconds,
  toSlug,
  type CreateVideoInput,
  type UpdateVideoInput,
} from './video-validation.ts';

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
  crop_position: string;
  published_at: string;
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
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description ?? '',
    highlightPhrase: row.highlight_phrase ?? '',
    category: row.category,
    categorySlug: row.category_slug,
    tags: Array.isArray(row.tags) ? row.tags : [],
    creator: row.creator,
    creatorSlug: row.creator_slug,
    duration: row.duration,
    durationSeconds: row.duration_seconds,
    views: row.views,
    viewsLabel: formatViews(row.views),
    likes: row.likes,
    dislikes: row.dislikes,
    rating,
    isHD: row.is_hd,
    publishedAt: row.published_at.slice(0, 10),
    publishedLabel: relativeDateLabel(row.published_at),
    thumbnail: row.thumbnail_url,
    cropPosition: row.crop_position || 'center center',
    beingWatched: row.being_watched,
    trending: row.trending,
    region: row.region ?? undefined,
    videoUrl: row.video_url ?? undefined,
    status: row.status,
  };
}

function getLocalStore(): VideoItem[] {
  if (!globalStore.__vidnestLocalVideos) {
    globalStore.__vidnestLocalVideos = VIDEOS.map((v) => ({
      ...v,
      status: 'published',
    }));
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
      throw new Error('Failed to load videos from database.', { cause: error });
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
      throw new Error('Failed to load video.', { cause: error });
    }
    return data ? rowToVideoItem(data as SupabaseVideoRow) : null;
  }

  const local = getLocalStore();
  return local.find((v) => v.slug === slug) ?? null;
}

export async function createVideo(input: CreateVideoInput): Promise<VideoItem> {
  const baseSlug = toSlug(input.slug || input.title) || `video-${Date.now()}`;
  const durationSeconds = parseDurationToSeconds(input.duration);
  const categorySlug = toSlug(input.category);
  const creatorSlug = toSlug(input.creator);
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const uniqueSlug = `${baseSlug}-${randomShortHex()}`;
    const { data, error } = await supabase
      .from('videos')
      .insert({
        slug: uniqueSlug,
        title: input.title,
        description: input.description,
        highlight_phrase: input.highlightPhrase,
        category: input.category,
        category_slug: categorySlug,
        tags: input.tags,
        creator: input.creator,
        creator_slug: creatorSlug,
        duration: input.duration,
        duration_seconds: durationSeconds,
        views: 0,
        likes: 0,
        dislikes: 0,
        is_hd: input.isHD,
        being_watched: input.beingWatched,
        trending: input.trending,
        region: input.region ?? null,
        status: input.status,
        thumbnail_url: input.thumbnail,
        video_url: input.videoUrl || null,
        crop_position: input.cropPosition,
        published_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error) {
      console.error('Supabase createVideo error:', error);
      throw new Error('Failed to save video to database.', { cause: error });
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
    title: input.title,
    description: input.description,
    highlightPhrase: input.highlightPhrase,
    category: input.category,
    categorySlug,
    tags: input.tags,
    creator: input.creator,
    creatorSlug,
    duration: input.duration,
    durationSeconds,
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
    videoUrl: input.videoUrl || undefined,
    status: input.status,
  };
  globalStore.__vidnestLocalVideos = [newItem, ...local];
  return newItem;
}

export async function updateVideo(id: string, input: UpdateVideoInput): Promise<VideoItem | null> {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.slug !== undefined) patch.slug = toSlug(input.slug);
    if (input.description !== undefined) patch.description = input.description;
    if (input.highlightPhrase !== undefined) patch.highlight_phrase = input.highlightPhrase;
    if (input.category !== undefined) {
      patch.category = input.category;
      patch.category_slug = toSlug(input.category);
    }
    if (input.creator !== undefined) {
      patch.creator = input.creator;
      patch.creator_slug = toSlug(input.creator);
    }
    if (input.duration !== undefined) {
      patch.duration = input.duration;
      patch.duration_seconds = parseDurationToSeconds(input.duration);
    }
    if (input.tags !== undefined) patch.tags = input.tags;
    if (input.thumbnail !== undefined) patch.thumbnail_url = input.thumbnail;
    if (input.videoUrl !== undefined) patch.video_url = input.videoUrl || null;
    if (input.region !== undefined) patch.region = input.region ?? null;
    if (input.status !== undefined) patch.status = input.status;
    if (input.isHD !== undefined) patch.is_hd = input.isHD;
    if (input.beingWatched !== undefined) patch.being_watched = input.beingWatched;
    if (input.trending !== undefined) patch.trending = input.trending;
    if (input.cropPosition !== undefined) patch.crop_position = input.cropPosition;
    if (input.views !== undefined) patch.views = input.views;
    if (input.likes !== undefined) patch.likes = input.likes;
    if (input.dislikes !== undefined) patch.dislikes = input.dislikes;

    const { data, error } = await supabase
      .from('videos')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) {
      console.error('Supabase updateVideo error:', error);
      throw new Error('Failed to update video.', { cause: error });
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
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.slug !== undefined && input.slug.trim() ? { slug: toSlug(input.slug) } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.highlightPhrase !== undefined ? { highlightPhrase: input.highlightPhrase } : {}),
    ...(input.category !== undefined
      ? { category: input.category, categorySlug: toSlug(input.category) }
      : {}),
    ...(input.creator !== undefined
      ? { creator: input.creator, creatorSlug: toSlug(input.creator) }
      : {}),
    ...(input.duration !== undefined
      ? { duration: input.duration, durationSeconds: parseDurationToSeconds(input.duration) }
      : {}),
    ...(input.tags !== undefined ? { tags: input.tags } : {}),
    ...(input.thumbnail !== undefined ? { thumbnail: input.thumbnail } : {}),
    ...(input.videoUrl !== undefined ? { videoUrl: input.videoUrl || undefined } : {}),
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
      throw new Error('Failed to delete video.', { cause: error });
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
        throw new Error('Failed to delete selected videos.', { cause: error });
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
      throw new Error('Failed to update selected videos.', { cause: error });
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
