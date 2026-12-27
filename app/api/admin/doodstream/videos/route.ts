import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth.ts';
import {
  extractDoodFileCodeFromUrl,
  fetchDoodFolders,
  isDoodStreamConfigured,
  listDoodAccountVideos,
} from '@/lib/doodstream-api.ts';
import { listVideos } from '@/lib/video-store.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  if (!isDoodStreamConfigured()) {
    return NextResponse.json({
      configured: false,
      videos: [],
      folders: [],
      page: 1,
      perPage: 50,
      totalPages: 0,
      totalResults: 0,
    });
  }

  try {
    const searchParams = req.nextUrl.searchParams;
    const rawPage = Number(searchParams.get('page') ?? '1');
    const rawPerPage = Number(searchParams.get('perPage') ?? '50');
    const folderId = searchParams.get('folderId')?.trim() || undefined;

    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const perPage =
      Number.isFinite(rawPerPage) && rawPerPage >= 10
        ? Math.min(100, Math.floor(rawPerPage))
        : 50;

    const [accountResult, folders, existingCatalog] = await Promise.all([
      listDoodAccountVideos({
        page,
        perPage,
        folderId,
        enrichInfo: true,
      }),
      fetchDoodFolders(),
      listVideos({ includeDrafts: true }),
    ]);

    const existingCodes = new Set<string>();
    for (const video of existingCatalog) {
      const code = extractDoodFileCodeFromUrl(video.embedUrl || video.videoUrl);
      if (code) {
        existingCodes.add(code.toLowerCase());
      }
    }

    const videos = accountResult.videos.map((v) => ({
      ...v,
      alreadyImported: existingCodes.has(v.fileCode.toLowerCase()),
    }));

    return NextResponse.json({
      configured: true,
      videos,
      folders,
      page: accountResult.page,
      perPage: accountResult.perPage,
      totalPages: accountResult.totalPages,
      totalResults: accountResult.totalResults,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to fetch videos from DoodStream.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
