import { z } from 'zod';
import { resolveVideoSource } from './video-providers';

export function isSafeMediaUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/images/') || trimmed.startsWith('/api/media/')) {
    return !trimmed.includes('..') && !trimmed.includes('\\');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSupportedVideoUrl(value: string): boolean {
  const resolved = resolveVideoSource(value);
  return resolved.type === 'mp4' || resolved.type === 'hls' || resolved.type === 'iframe';
}

export function isSupportedEmbedUrl(value: string): boolean {
  const resolved = resolveVideoSource(value);
  return resolved.type === 'iframe';
}

export function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function parseDurationToSeconds(duration: string): number {
  const parts = duration.trim().split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

export const durationRegex = /^\d{1,3}:\d{2}(:\d{2})?$/;

export const createVideoSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(3000).default(''),
  highlightPhrase: z.string().trim().max(120).default(''),
  category: z.string().trim().min(2).max(60),
  creator: z.string().trim().min(2).max(80).default('VidNest Studio'),
  duration: z
    .string()
    .trim()
    .regex(durationRegex, 'Duration must use MM:SS or HH:MM:SS format')
    .default('00:00'),
  durationSeconds: z.number().int().min(0).max(86400 * 7).optional(),
  durationFormatted: z.string().trim().max(20).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  thumbnail: z
    .string()
    .trim()
    .refine(isSafeMediaUrl, 'Invalid thumbnail URL'),
  videoUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine(
      (v) => !v || isSupportedVideoUrl(v),
      'Use a direct MP4/HLS (.m3u8) URL or a supported embed URL (My3Cloud, DoodStream, PeeStream, Dropload)'
    ),
  embedUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine(
      (v) => !v || isSupportedEmbedUrl(v),
      'Embed URL must belong to an approved provider (My3Cloud, DoodStream, PeeStream, Dropload)'
    ),
  provider: z.string().trim().max(60).optional().or(z.literal('')),
  metadataStatus: z.enum(['complete', 'partial', 'manual', 'failed']).optional(),
  region: z.enum(['sri-lanka', 'india']).nullable().optional(),
  status: z.enum(['published', 'draft']).default('published'),
  isHD: z.boolean().default(true),
  beingWatched: z.boolean().default(false),
  trending: z.boolean().default(false),
  cropPosition: z.string().trim().max(40).default('center center'),
});

export const updateVideoSchema = createVideoSchema.partial().extend({
  views: z.number().int().min(0).max(1_000_000_000).optional(),
  likes: z.number().int().min(0).max(1_000_000_000).optional(),
  dislikes: z.number().int().min(0).max(1_000_000_000).optional(),
});

export const bulkActionSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1).max(100),
  action: z.enum(['publish', 'draft', 'delete']),
});

export type CreateVideoInput = z.infer<typeof createVideoSchema>;
export type UpdateVideoInput = z.infer<typeof updateVideoSchema>;
