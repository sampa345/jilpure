import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth.ts';
import {
  extractDoodFileCodeFromUrl,
  fetchDoodFileInfoMap,
  isDoodStreamConfigured,
  normalizeDoodEmbedUrl,
} from '@/lib/doodstream-api.ts';
import { extractVideoMetadata } from '@/lib/metadata/adapters.ts';
import {
  formatDurationSeconds,
  parseFlexibleDurationToSeconds,
} from '@/lib/metadata/types.ts';
import { sanitizeExternalUrl } from '@/lib/metadata/html-parser.ts';
import { cleanVideoTags, cleanVideoTitle } from '@/lib/video-text-cleaner.ts';
import { createVideosBatch, listVideos } from '@/lib/video-store.ts';
import { isSafeMediaUrl, type CreateVideoInput } from '@/lib/video-validation.ts';

export const dynamic = 'force-dynamic';

const doodImportItemSchema = z.object({
  fileCode: z.string().trim().min(2).max(80),
  title: z.string().trim().min(1).max(200),
  embedUrl: z.string().trim().min(8).max(600),
  thumbnailUrl: z.string().trim().max(800).optional().default('/images/travel-coast.jpg'),
  durationSeconds: z.number().min(0).max(86400 * 7).optional().default(0),
  durationFormatted: z.string().trim().max(20).optional(),
});

const doodImportRequestSchema = z.object({
  videos: z.array(doodImportItemSchema).min(1, 'Select at least one video to import.').max(100),
  category: z.string().trim().min(2).max(60).default('Travel Films'),
  region: z.enum(['sri-lanka', 'india']).nullable().optional().default(null),
  status: z.enum(['published', 'draft']).default('published'),
  isHD: z.boolean().default(true),
  beingWatched: z.boolean().default(false),
  trending: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  skipDuplicates: z.boolean().default(true),
  mirrorThumbnails: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  if (!isDoodStreamConfigured()) {
    return NextResponse.json(
      {
        error:
          'DOODSTREAM_API_KEY is not configured. Add it in Settings → Secrets or Cloudflare Variables & Secrets.',
      },
      { status: 400 }
    );
  }

  try {
    const body = await req.json();
    const parsed = doodImportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Invalid DoodStream import payload.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const {
      videos,
      category,
      region,
      status,
      isHD,
      beingWatched,
      trending,
      tags,
      skipDuplicates,
      mirrorThumbnails,
    } = parsed.data;
    const cleanedBatchTags = cleanVideoTags(tags);

    // Deduplicate both within the incoming batch and against existing catalog
    const existingCodes = new Set<string>();
    if (skipDuplicates) {
      const existingCatalog = await listVideos({ includeDrafts: true });
      for (const existing of existingCatalog) {
        const code = extractDoodFileCodeFromUrl(existing.embedUrl || existing.videoUrl);
        if (code) {
          existingCodes.add(code.toLowerCase());
        }
      }
    }

    const seenInBatch = new Set<string>();
    const pendingItems: typeof videos = [];
    let skippedCount = 0;

    for (const item of videos) {
      const codeKey = item.fileCode.trim().toLowerCase();
      if (seenInBatch.has(codeKey) || (skipDuplicates && existingCodes.has(codeKey))) {
        skippedCount += 1;
        continue;
      }
      seenInBatch.add(codeKey);
      pendingItems.push(item);
    }

    if (pendingItems.length === 0) {
      return NextResponse.json({
        importedCount: 0,
        skippedCount,
        videos: [],
      });
    }

    // Re-check authoritative /file/info for any videos missing durationSeconds
    const missingDurationCodes = pendingItems
      .filter((item) => !item.durationSeconds || item.durationSeconds <= 0)
      .map((item) => item.fileCode);

    const fileInfoMap =
      missingDurationCodes.length > 0
        ? await fetchDoodFileInfoMap(missingDurationCodes)
        : new Map();

    // Secondary rescue pass (capped at 5 HTML probes per request to respect Workers subrequest limits)
    let htmlProbeBudget = 5;
    const inputs: CreateVideoInput[] = [];

    for (const item of pendingItems) {
      const info = fileInfoMap.get(item.fileCode);
      const safeEmbed = normalizeDoodEmbedUrl(item.embedUrl, item.fileCode);

      let durationSeconds = Math.max(
        0,
        Math.round(
          parseFlexibleDurationToSeconds(info?.length) ??
            (item.durationSeconds > 0
              ? item.durationSeconds
              : parseFlexibleDurationToSeconds(item.durationFormatted) ?? 0)
        )
      );

      let resolvedThumb =
        sanitizeExternalUrl(info?.splash_img) ??
        sanitizeExternalUrl(info?.single_img) ??
        (isSafeMediaUrl(item.thumbnailUrl) ? item.thumbnailUrl : null) ??
        '/images/travel-coast.jpg';

      if (durationSeconds === 0 && htmlProbeBudget > 0) {
        htmlProbeBudget -= 1;
        try {
          const meta = await extractVideoMetadata(safeEmbed);
          if (meta.durationSeconds && meta.durationSeconds > 0) {
            durationSeconds = meta.durationSeconds;
          }
          if (
            resolvedThumb === '/images/travel-coast.jpg' &&
            meta.thumbnailUrl &&
            isSafeMediaUrl(meta.thumbnailUrl)
          ) {
            resolvedThumb = meta.thumbnailUrl;
          }
        } catch {
          // Ignore single-page probe failures during bulk import
        }
      }

      const durationFormatted = formatDurationSeconds(durationSeconds);
      const cleanedTitle = cleanVideoTitle(info?.title || item.title, `Video ${item.fileCode}`);
      const finalTitle =
        cleanedTitle.length >= 3 ? cleanedTitle : `Video ${item.fileCode}`;

      inputs.push({
        title: finalTitle,
        description: '',
        highlightPhrase: '',
        category,
        creator: 'VidNest',
        duration: durationFormatted,
        durationSeconds,
        durationFormatted,
        tags: cleanedBatchTags,
        thumbnail: resolvedThumb,
        videoUrl: safeEmbed,
        embedUrl: safeEmbed,
        provider: 'DoodStream',
        metadataStatus: durationSeconds > 0 ? 'complete' : 'partial',
        region: region ?? null,
        status,
        isHD,
        beingWatched,
        trending,
        cropPosition: 'center center',
      });
    }

    // Cap thumbnail mirroring per batch to stay well under Cloudflare Workers subrequest limits
    const shouldMirror = mirrorThumbnails && inputs.length <= 25;
    const created = await createVideosBatch(inputs, {
      mirrorThumbnails: shouldMirror,
    });

    return NextResponse.json(
      {
        importedCount: created.length,
        skippedCount,
        videos: created,
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to import DoodStream videos.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
