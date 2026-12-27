import type { SubtitleTrack } from './video-providers';
import type { MetadataStatus } from './metadata/types';
import { DEFAULT_TAGS } from './default-tags';

export { DEFAULT_TAGS };
export type SortKey = 'newest' | 'best' | 'most-viewed' | 'longest' | 'random';

export interface VideoItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  highlightPhrase: string;
  category: string;
  categorySlug: string;
  tags: string[];
  creator: string;
  creatorSlug: string;
  duration: string;
  durationSeconds: number;
  durationFormatted?: string;
  views: number;
  viewsLabel: string;
  likes: number;
  dislikes: number;
  rating: number;
  isHD: boolean;
  publishedAt: string;
  publishedLabel: string;
  thumbnail: string;
  /** Optional 3-frame preview crops for varied visual storytelling */
  cropPosition: string;
  splitFrames?: [string, string, string];
  beingWatched?: boolean;
  trending?: boolean;
  documentary?: boolean;
  region?: 'sri-lanka' | 'india';
  videoUrl?: string;
  embedUrl?: string;
  provider?: string;
  metadataStatus?: MetadataStatus;
  subtitles?: SubtitleTrack[];
  status?: 'published' | 'draft';
  updatedAt?: string;
}

export const LONG_VIDEO_MIN_SECONDS = 600; // > 10 minutes

export interface CategoryInfo {
  id?: string;
  name: string;
  slug: string;
  description: string;
  thumbnail: string;
  count: number;
}

export interface CreatorInfo {
  name: string;
  slug: string;
  role: string;
  bio: string;
  location: string;
  subscribers: string;
  avatarBg: string;
  initials: string;
}

export interface PartnerSite {
  name: string;
  href: string;
  description: string;
}

const IMG = {
  coast: '/images/travel-coast.jpg',
  cooking: '/images/cooking-street.jpg',
  studio: '/images/tech-studio.jpg',
  nature: '/images/nature-mountain.jpg',
  music: '/images/music-session.jpg',
  fitness: '/images/fitness-outdoor.jpg',
} as const;

export const CATEGORIES: CategoryInfo[] = [
  { name: 'Travel Films', slug: 'travel-films', description: 'Scenic road trips, coastal drives, and global destination stories filmed in 4K and HD.', thumbnail: IMG.coast, count: 0 },
  { name: 'Street Food', slug: 'street-food', description: 'Wok cooking, night markets, traditional kitchens, and authentic recipes from master cooks.', thumbnail: IMG.cooking, count: 0 },
  { name: 'Filmmaking', slug: 'filmmaking', description: 'Camera setups, lighting breakdowns, color grading workflows, and editing tutorials.', thumbnail: IMG.studio, count: 0 },
  { name: 'Nature & Tea Hills', slug: 'nature-and-tea-hills', description: 'Highland sunrises, rainforest trails, wildlife calm, and slow-cinema landscape films.', thumbnail: IMG.nature, count: 0 },
  { name: 'Acoustic Music', slug: 'acoustic-music', description: 'Intimate studio sessions, live guitar sets, vocal recordings, and analog sound stories.', thumbnail: IMG.music, count: 0 },
  { name: 'Mountain Fitness', slug: 'mountain-fitness', description: 'Alpine trail running, endurance training guides, trekking logs, and recovery routines.', thumbnail: IMG.fitness, count: 0 },
  { name: 'Documentaries', slug: 'documentaries', description: 'Long-form storytelling exploring craftspeople, rural journeys, and creative communities.', thumbnail: IMG.nature, count: 0 },
  { name: 'Color Grading', slug: 'color-grading', description: 'Practical DaVinci Resolve looks, film emulation curves, and studio monitor calibration.', thumbnail: IMG.studio, count: 0 },
  { name: 'Kitchen Gear', slug: 'kitchen-gear', description: 'Carbon steel woks, chef knives, espresso setups, and cookware maintenance.', thumbnail: IMG.cooking, count: 0 },
  { name: 'Coastal Drives', slug: 'coastal-drives', description: 'Golden hour highway POVs, cliffside routes, and island-hopping itineraries.', thumbnail: IMG.coast, count: 0 },
  { name: 'Live Sessions', slug: 'live-sessions', description: 'Unplugged studio takes recorded with vintage condenser microphones and natural room tone.', thumbnail: IMG.music, count: 0 },
  { name: 'Trail Running', slug: 'trail-running', description: 'Ridge ascents, altitude pacing tips, and ultramarathon gear breakdowns.', thumbnail: IMG.fitness, count: 0 },
  { name: 'Behind the Scenes', slug: 'behind-the-scenes', description: 'Director commentary, location scouting diaries, and production breakdowns.', thumbnail: IMG.studio, count: 0 },
  { name: 'Slow Cinema', slug: 'slow-cinema', description: 'Ambient long takes of misty valleys, ocean swells, and quiet timber studios.', thumbnail: IMG.nature, count: 0 },
];

export const CREATORS: CreatorInfo[] = [
  {
    name: 'Arjuna Perera',
    slug: 'arjuna-perera',
    role: 'Landscape Cinematographer',
    bio: 'Capturing South Asian highlands, monsoon clouds, and terraced tea country on vintage prime lenses.',
    location: 'Kandy, Sri Lanka',
    subscribers: '142K',
    avatarBg: '#2e4a3d',
    initials: 'AP',
  },
  {
    name: 'Marco Bellini',
    slug: 'marco-bellini',
    role: 'Culinary Filmmaker',
    bio: 'Documenting open-fire kitchens, night-market wok mastery, and regional spice techniques around the world.',
    location: 'Milan, Italy',
    subscribers: '218K',
    avatarBg: '#7a3e1d',
    initials: 'MB',
  },
  {
    name: 'Elena Sato',
    slug: 'elena-sato',
    role: 'Colorist & Studio Director',
    bio: 'Sharing practical dual-monitor grading setups, lighting ratios, and mirrorless cinema rigs.',
    location: 'Kyoto, Japan',
    subscribers: '185K',
    avatarBg: '#2c3240',
    initials: 'ES',
  },
  {
    name: 'Daniel Brooks',
    slug: 'daniel-brooks',
    role: 'Acoustic Producer',
    bio: 'Recording intimate one-take guitar performances and analog microphone shootouts in timber cabins.',
    location: 'Portland, USA',
    subscribers: '97K',
    avatarBg: '#5c432c',
    initials: 'DB',
  },
  {
    name: 'Kiran Nair',
    slug: 'kiran-nair',
    role: 'Coastal Travel Host',
    bio: 'Driving cliffside highways at golden hour to uncover hidden fishing villages and ocean overlooks.',
    location: 'Kochi, India',
    subscribers: '164K',
    avatarBg: '#1f4e5f',
    initials: 'KN',
  },
  {
    name: 'Lukas Meyer',
    slug: 'lukas-meyer',
    role: 'Alpine Trail Athlete',
    bio: 'Filming high-ridge endurance runs above the cloud line with minimalist lightweight camera packs.',
    location: 'Innsbruck, Austria',
    subscribers: '126K',
    avatarBg: '#3b4b54',
    initials: 'LM',
  },
];

export const PARTNER_SITES: PartnerSite[] = [
  {
    name: 'Sri Lanka Highlands Hub',
    href: '/sri-lanka',
    description:
      'Explore misty tea country films, sunrise valley hikes, southern coastal drives, and island food stories filmed across Sri Lanka in HD.',
  },
  {
    name: 'Incredible India Cinema',
    href: '/india',
    description:
      'Curated travel reels, evening street food kitchens, coastal journeys, and studio storytelling from independent filmmakers across India.',
  },
  {
    name: 'Wok & Flame Archive',
    href: '/categories/street-food',
    description:
      'Your comprehensive guide to regional street food mastery. Unbiased kitchen gear reviews, wok seasoning lessons, and step-by-step evening market recipes.',
  },
  {
    name: 'FrameGrade Directory',
    href: '/categories/filmmaking',
    description:
      'Discover independent filmmaking channels and color-grading resources reviewed by working editors, cinematographers, and lighting designers.',
  },
  {
    name: 'Timber Studio Sessions',
    href: '/categories/acoustic-music',
    description:
      'An intimate catalog dedicated purely to unplugged acoustic performances, vintage microphone placements, and one-take live recordings.',
  },
  {
    name: 'Highland Trails Guide',
    href: '/categories/mountain-fitness',
    description:
      'Curated alpine ridge routes, sunrise pacing logs, and backcountry running films from athletes who document every mile on the trail.',
  },
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

// Demo catalog removed — videos are loaded dynamically from Supabase / Admin Panel
export const VIDEOS: VideoItem[] = [];

export interface TagSummary {
  name: string;
  slug: string;
  count: number;
}

export function getAllTags(sourceVideos: VideoItem[] = VIDEOS): TagSummary[] {
  const map = new Map<string, TagSummary>();

  for (const tag of DEFAULT_TAGS) {
    const trimmed = tag.trim();
    const slug = slugify(trimmed);
    if (!slug || map.has(slug)) continue;
    map.set(slug, { name: trimmed, slug, count: 0 });
  }

  for (const v of sourceVideos) {
    const seenVideoSlugs = new Set<string>();
    for (const raw of v.tags) {
      const trimmed = raw.trim();
      const slug = slugify(trimmed);
      if (!slug || seenVideoSlugs.has(slug)) continue;
      seenVideoSlugs.add(slug);

      const existing = map.get(slug);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(slug, { name: trimmed, slug, count: 1 });
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name)
  );
}

export function getTagNameBySlug(slug: string, sourceVideos: VideoItem[] = VIDEOS): string | undefined {
  return getAllTags(sourceVideos).find((t) => t.slug === slug)?.name;
}

export function tagToSlug(tag: string): string {
  return slugify(tag);
}

export function sortVideos(list: VideoItem[], sort: SortKey, seed = 0): VideoItem[] {
  const copy = [...list];
  switch (sort) {
    case 'best':
      return copy.sort((a, b) => b.rating - a.rating || b.likes - a.likes);
    case 'most-viewed':
      return copy.sort((a, b) => b.views - a.views);
    case 'longest':
      return copy
        .filter((v) => v.durationSeconds > LONG_VIDEO_MIN_SECONDS)
        .sort((a, b) => b.durationSeconds - a.durationSeconds);
    case 'random': {
      // Deterministic pseudo-shuffle based on seed so SSR/CSR stay consistent
      return copy.sort((a, b) => {
        const ca = a.id?.charCodeAt(Math.min(4, Math.max(0, (a.id?.length ?? 1) - 1))) || 0;
        const cb = b.id?.charCodeAt(Math.min(4, Math.max(0, (b.id?.length ?? 1) - 1))) || 0;
        const ha = (ca * 9301 + seed * 49297) % 233280;
        const hb = (cb * 9301 + seed * 49297) % 233280;
        return ha - hb;
      });
    }
    case 'newest':
    default:
      return copy.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
  }
}

export function getVideoBySlug(slug: string): VideoItem | undefined {
  return VIDEOS.find((v) => v.slug === slug);
}

export function getRelatedVideos(video: VideoItem, limit = 10): VideoItem[] {
  return VIDEOS.filter((v) => v.id !== video.id)
    .map((candidate) => {
      let score = 0;
      if (candidate.categorySlug === video.categorySlug) score += 4;
      if (candidate.creatorSlug === video.creatorSlug) score += 2;
      for (const t of candidate.tags) {
        if (video.tags.includes(t)) score += 1;
      }
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score || b.candidate.views - a.candidate.views)
    .slice(0, limit)
    .map((item) => item.candidate);
}

export const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: 'newest', label: 'Newest' },
  { key: 'best', label: 'Best' },
  { key: 'most-viewed', label: 'Most viewed' },
  { key: 'longest', label: 'Longest' },
  { key: 'random', label: 'Random' },
];
