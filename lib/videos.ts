import type { SubtitleTrack } from './video-providers';
import type { MetadataStatus } from './metadata/types';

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
}

export interface CategoryInfo {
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
  { name: 'Travel Films', slug: 'travel-films', description: 'Scenic road trips, coastal drives, and global destination stories filmed in 4K and HD.', thumbnail: IMG.coast, count: 148 },
  { name: 'Street Food', slug: 'street-food', description: 'Wok cooking, night markets, traditional kitchens, and authentic recipes from master cooks.', thumbnail: IMG.cooking, count: 112 },
  { name: 'Filmmaking', slug: 'filmmaking', description: 'Camera setups, lighting breakdowns, color grading workflows, and editing tutorials.', thumbnail: IMG.studio, count: 96 },
  { name: 'Nature & Tea Hills', slug: 'nature-and-tea-hills', description: 'Highland sunrises, rainforest trails, wildlife calm, and slow-cinema landscape films.', thumbnail: IMG.nature, count: 84 },
  { name: 'Acoustic Music', slug: 'acoustic-music', description: 'Intimate studio sessions, live guitar sets, vocal recordings, and analog sound stories.', thumbnail: IMG.music, count: 73 },
  { name: 'Mountain Fitness', slug: 'mountain-fitness', description: 'Alpine trail running, endurance training guides, trekking logs, and recovery routines.', thumbnail: IMG.fitness, count: 65 },
  { name: 'Documentaries', slug: 'documentaries', description: 'Long-form storytelling exploring craftspeople, rural journeys, and creative communities.', thumbnail: IMG.nature, count: 59 },
  { name: 'Color Grading', slug: 'color-grading', description: 'Practical DaVinci Resolve looks, film emulation curves, and studio monitor calibration.', thumbnail: IMG.studio, count: 47 },
  { name: 'Kitchen Gear', slug: 'kitchen-gear', description: 'Carbon steel woks, chef knives, espresso setups, and cookware maintenance.', thumbnail: IMG.cooking, count: 42 },
  { name: 'Coastal Drives', slug: 'coastal-drives', description: 'Golden hour highway POVs, cliffside routes, and island-hopping itineraries.', thumbnail: IMG.coast, count: 38 },
  { name: 'Live Sessions', slug: 'live-sessions', description: 'Unplugged studio takes recorded with vintage condenser microphones and natural room tone.', thumbnail: IMG.music, count: 34 },
  { name: 'Trail Running', slug: 'trail-running', description: 'Ridge ascents, altitude pacing tips, and ultramarathon gear breakdowns.', thumbnail: IMG.fitness, count: 31 },
  { name: 'Behind the Scenes', slug: 'behind-the-scenes', description: 'Director commentary, location scouting diaries, and production breakdowns.', thumbnail: IMG.studio, count: 29 },
  { name: 'Slow Cinema', slug: 'slow-cinema', description: 'Ambient long takes of misty valleys, ocean swells, and quiet timber studios.', thumbnail: IMG.nature, count: 24 },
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

const RAW_VIDEOS: Array<{
  title: string;
  category: string;
  creator: string;
  duration: string;
  views: number;
  likes: number;
  dislikes: number;
  publishedAt: string;
  publishedLabel: string;
  thumbnail: string;
  cropPosition: string;
  splitFrames?: [string, string, string];
  tags: string[];
  beingWatched?: boolean;
  trending?: boolean;
  documentary?: boolean;
  highlightPhrase: string;
  description: string;
}> = [
  {
    title: 'Golden hour drive along dramatic Atlantic coastal cliffs in 4K',
    category: 'Travel Films',
    creator: 'Kiran Nair',
    duration: '04:33',
    views: 311400,
    likes: 2459,
    dislikes: 342,
    publishedAt: '2026-12-24',
    publishedLabel: '2 days ago',
    thumbnail: IMG.coast,
    cropPosition: 'center center',
    splitFrames: [IMG.coast, IMG.nature, IMG.coast],
    tags: ['Coastal Drive', 'Golden Hour', '4K Travel', 'Road Trip', 'Ocean'],
    beingWatched: true,
    trending: true,
    documentary: true,
    highlightPhrase: 'winding cliffside highway',
    description:
      'Follow a sunlit late-afternoon journey along a narrow coastal pass suspended high above crashing turquoise waves. Filmed on a 35mm cinema lens with natural ambient ocean sound, this piece showcases the sweeping headlands and quiet golden horizon along the winding cliffside highway.',
  },
  {
    title: 'Mastering high-flame carbon steel wok cooking in an evening kitchen',
    category: 'Street Food',
    creator: 'Marco Bellini',
    duration: '02:15',
    views: 102800,
    likes: 1842,
    dislikes: 299,
    publishedAt: '2026-12-23',
    publishedLabel: '3 days ago',
    thumbnail: IMG.cooking,
    cropPosition: 'center center',
    tags: ['Wok Cooking', 'Street Food', 'Noodles', 'Chef Tips', 'Evening Kitchen', 'Open Fire'],
    beingWatched: true,
    trending: true,
    highlightPhrase: 'authentic wok hei flavor',
    description:
      'Inside a bustling evening kitchen, Chef Marco demonstrates how timing, heat control, and crisp wrist motion bring fresh vegetables and noodles together over an roaring flame. Learn the exact pan-tossing rhythm behind authentic wok hei flavor and how to keep ingredients vibrant without steaming.',
  },
  {
    title: 'Building a quiet dual-monitor color grading suite for solo creators',
    category: 'Filmmaking',
    creator: 'Elena Sato',
    duration: '08:41',
    views: 66900,
    likes: 1120,
    dislikes: 213,
    publishedAt: '2026-12-22',
    publishedLabel: '4 days ago',
    thumbnail: IMG.studio,
    cropPosition: 'left center',
    tags: ['Color Grading', 'Desk Setup', 'Cinema Camera', 'Lighting', 'Editing'],
    beingWatched: true,
    trending: true,
    highlightPhrase: 'balanced tungsten desk lighting',
    description:
      'A complete walkthrough of an independent filmmaker desk featuring calibrated reference displays, a tactile audio interface, and a mirrorless cinema rig ready for instant studio capture. Elena explains how balanced tungsten desk lighting reduces eye fatigue during long overnight grading sessions.',
  },
  {
    title: 'Sunrise over emerald terraced tea valleys in the misty highlands',
    category: 'Nature & Tea Hills',
    creator: 'Arjuna Perera',
    duration: '04:44',
    views: 91500,
    likes: 1580,
    dislikes: 419,
    publishedAt: '2026-12-21',
    publishedLabel: '5 days ago',
    thumbnail: IMG.nature,
    cropPosition: 'center top',
    tags: ['Tea Hills', 'Sunrise', 'Highlands', 'Nature', 'Slow Cinema'],
    beingWatched: true,
    trending: true,
    documentary: true,
    highlightPhrase: 'morning mist across the ridge',
    description:
      'Set above the cloud line just before dawn, this serene highland reel captures golden sunbeams breaking across steep green tea estates as local harvesters walk the narrow earthen paths. Shot quietly from three overlooks as morning mist across the ridge lifts into clear mountain light.',
  },
  {
    title: 'One-take acoustic guitar session recorded with vintage microphones',
    category: 'Acoustic Music',
    creator: 'Daniel Brooks',
    duration: '03:24',
    views: 669200,
    likes: 4210,
    dislikes: 682,
    publishedAt: '2026-12-20',
    publishedLabel: '6 days ago',
    thumbnail: IMG.music,
    cropPosition: 'center center',
    tags: ['Acoustic Guitar', 'Live Session', 'Studio', 'Analog Audio', 'Folk'],
    beingWatched: true,
    trending: true,
    highlightPhrase: 'warm timber room acoustics',
    description:
      'Recorded live with zero overdubs inside a sun-drenched wood cabin, Daniel Brooks performs an original fingerstyle arrangement through a classic large-diaphragm condenser mic. Every subtle fret slide and resonant chord rings clearly thanks to the warm timber room acoustics.',
  },
  {
    title: 'Chasing sunrise clouds along a technical alpine trail running ridge',
    category: 'Mountain Fitness',
    creator: 'Lukas Meyer',
    duration: '23:51',
    views: 85300,
    likes: 1412,
    dislikes: 576,
    publishedAt: '2026-12-19',
    publishedLabel: '1 week ago',
    thumbnail: IMG.fitness,
    cropPosition: 'center center',
    splitFrames: [IMG.fitness, IMG.nature, IMG.coast],
    tags: ['Trail Running', 'Alpine Ridge', 'Endurance', 'Sunrise', 'Fitness'],
    beingWatched: true,
    documentary: true,
    highlightPhrase: 'cloud-sea ridge ascent',
    description:
      'Join endurance athlete Lukas Meyer as he tackles a steep pre-dawn elevation push above an ocean of swirling valley clouds. Packed with honest pacing insights, pole technique tips, and sweeping aerial frames, this long-form film documents the full cloud-sea ridge ascent from basecamp to summit.',
  },
  {
    title: 'How to frame moody interview lighting with two warm practical lamps',
    category: 'Filmmaking',
    creator: 'Elena Sato',
    duration: '04:00',
    views: 339100,
    likes: 3180,
    dislikes: 745,
    publishedAt: '2026-12-18',
    publishedLabel: '1 week ago',
    thumbnail: IMG.studio,
    cropPosition: 'right center',
    tags: ['Lighting', 'Filmmaking', 'Studio Setup', 'Cinematography', 'Tutorial'],
    beingWatched: true,
    trending: true,
    highlightPhrase: 'natural key-to-fill contrast',
    description:
      'You do not need an enormous lighting truck to create cinematic depth inside a small room. Elena strips down her dark studio setup to two affordable tungsten bulbs and shows how subtle placement achieves natural key-to-fill contrast that flatters any subject on camera.',
  },
  {
    title: 'Early harvest stories from mountain tea pickers at first light',
    category: 'Documentaries',
    creator: 'Arjuna Perera',
    duration: '11:01',
    views: 94200,
    likes: 2050,
    dislikes: 130,
    publishedAt: '2026-12-17',
    publishedLabel: '1 week ago',
    thumbnail: IMG.nature,
    cropPosition: 'left bottom',
    tags: ['Documentary', 'Tea Hills', 'Culture', 'Highlands', 'Morning Light'],
    beingWatched: true,
    documentary: true,
    highlightPhrase: 'generations of highland craft',
    description:
      'A gentle portrait of the families who rise before sunrise to gather fresh top leaves along steep terraced slopes. Through natural field audio and unhurried wide shots, the film preserves generations of highland craft in crisp high definition.',
  },
  {
    title: 'Midnight noodle stir-fry secrets using fresh ginger and crisp greens',
    category: 'Street Food',
    creator: 'Marco Bellini',
    duration: '05:08',
    views: 144600,
    likes: 2890,
    dislikes: 394,
    publishedAt: '2026-12-16',
    publishedLabel: '1 week ago',
    thumbnail: IMG.cooking,
    cropPosition: 'left center',
    tags: ['Street Food', 'Noodles', 'Quick Recipe', 'Wok Cooking', 'Dinner'],
    beingWatched: true,
    highlightPhrase: 'high-heat seared broccoli',
    description:
      'Fast, aromatic, and deeply satisfying after a long shoot day. Watch how thin egg noodles absorb toasted sesame sauce alongside high-heat seared broccoli and sweet julienned carrots in under five minutes on an active burner.',
  },
  {
    title: 'Ocean waves and cliffside serpentine roads filmed in slow motion',
    category: 'Coastal Drives',
    creator: 'Kiran Nair',
    duration: '02:06',
    views: 155400,
    likes: 2140,
    dislikes: 535,
    publishedAt: '2026-12-15',
    publishedLabel: '1 week ago',
    thumbnail: IMG.coast,
    cropPosition: 'right bottom',
    splitFrames: [IMG.coast, IMG.coast, IMG.nature],
    tags: ['Coastal Drive', 'Slow Motion', 'Ocean', 'Travel Films', 'Drone'],
    beingWatched: true,
    highlightPhrase: 'emerald cliffside bends',
    description:
      'Captured at 60 frames per second during the final twenty minutes of daylight, this calm visual postcard lingers on white surf crashing against volcanic stone beside emerald cliffside bends.',
  },
  {
    title: 'Setting up a compact cinema camera rig for solo documentary shoots',
    category: 'Filmmaking',
    creator: 'Elena Sato',
    duration: '06:24',
    views: 28400,
    likes: 640,
    dislikes: 42,
    publishedAt: '2026-12-25',
    publishedLabel: 'Today',
    thumbnail: IMG.studio,
    cropPosition: 'center top',
    tags: ['Cinema Camera', 'Rig Build', 'Filmmaking', 'Gear Guide', 'Tutorial'],
    highlightPhrase: 'balanced carbon tripod head',
    description:
      'From top handles to monitor tilt brackets, here is a clean breakdown of building a reliable one-person production rig mounted atop a balanced carbon tripod head.',
  },
  {
    title: 'Warm sunset microphone placement test for solo acoustic vocals',
    category: 'Live Sessions',
    creator: 'Daniel Brooks',
    duration: '03:32',
    views: 19300,
    likes: 590,
    dislikes: 12,
    publishedAt: '2026-12-25',
    publishedLabel: 'Today',
    thumbnail: IMG.music,
    cropPosition: 'right center',
    tags: ['Audio Recording', 'Acoustic Guitar', 'Microphones', 'Studio', 'Live Session'],
    highlightPhrase: 'condenser angle comparison',
    description:
      'Hear the immediate tonal shift between twelve-inch chest placement and angled neck placement during a relaxed late-afternoon condenser angle comparison in a untreated wood studio.',
  },
  {
    title: 'Trail poles vs bare hands on steep rocky mountain ridge ascents',
    category: 'Trail Running',
    creator: 'Lukas Meyer',
    duration: '07:47',
    views: 41200,
    likes: 980,
    dislikes: 68,
    publishedAt: '2026-12-24',
    publishedLabel: '1 day ago',
    thumbnail: IMG.fitness,
    cropPosition: 'left center',
    tags: ['Trail Running', 'Gear Guide', 'Mountain Fitness', 'Hiking', 'Endurance'],
    highlightPhrase: 'saving quad energy uphill',
    description:
      'Testing carbon running poles across 1,400 meters of exposed alpine granite to show exactly where upper-body drive pays off in saving quad energy uphill.',
  },
  {
    title: 'Misty valley clouds rolling over lush highland plantation roads',
    category: 'Slow Cinema',
    creator: 'Arjuna Perera',
    duration: '12:42',
    views: 54700,
    likes: 1230,
    dislikes: 55,
    publishedAt: '2026-12-24',
    publishedLabel: '1 day ago',
    thumbnail: IMG.nature,
    cropPosition: 'center center',
    splitFrames: [IMG.nature, IMG.fitness, IMG.nature],
    tags: ['Slow Cinema', 'Highlands', 'Ambient', 'Relaxation', 'Tea Hills'],
    documentary: true,
    highlightPhrase: 'uninterrupted dawn stillness',
    description:
      'Twelve peaceful minutes of wind, distant bird calls, and drifting valley fog recorded in full fidelity for fans of uninterrupted dawn stillness.',
  },
  {
    title: 'Chef breakdown of crisp vegetable stir-fry timing over open flame',
    category: 'Kitchen Gear',
    creator: 'Marco Bellini',
    duration: '07:43',
    views: 31900,
    likes: 820,
    dislikes: 28,
    publishedAt: '2026-12-23',
    publishedLabel: '2 days ago',
    thumbnail: IMG.cooking,
    cropPosition: 'right top',
    tags: ['Kitchen Gear', 'Wok Cooking', 'Chef Tips', 'Quick Recipe', 'Cooking'],
    highlightPhrase: 'seasoned carbon steel heat',
    description:
      'Stop soggy stir-fry for good. Marco walks through prep order, oil smoke points, and why seasoned carbon steel heat locks in fresh crunch.',
  },
  {
    title: 'Golden hour coastal cliff drive route guide for solo travelers',
    category: 'Travel Films',
    creator: 'Kiran Nair',
    duration: '09:00',
    views: 48200,
    likes: 1090,
    dislikes: 94,
    publishedAt: '2026-12-23',
    publishedLabel: '2 days ago',
    thumbnail: IMG.coast,
    cropPosition: 'left center',
    tags: ['Travel Guide', 'Road Trip', 'Coastal Drive', 'Golden Hour', 'Itinerary'],
    trending: true,
    highlightPhrase: 'best scenic pull-out stops',
    description:
      'Plan the ideal sunset coastline excursion with exact timing notes, fuel checkpoints, and the best scenic pull-out stops along the dramatic western cliffs.',
  },
  {
    title: 'Color grading log footage to natural warm film tones in 15 minutes',
    category: 'Color Grading',
    creator: 'Elena Sato',
    duration: '15:31',
    views: 74500,
    likes: 1940,
    dislikes: 41,
    publishedAt: '2026-12-22',
    publishedLabel: '3 days ago',
    thumbnail: IMG.studio,
    cropPosition: 'center center',
    tags: ['Color Grading', 'Editing', 'Tutorial', 'Film Look', 'DaVinci'],
    trending: true,
    highlightPhrase: 'soft amber highlight roll-off',
    description:
      'Follow along step by step as flat camera log footage transforms into balanced cinema frames featuring crisp shadows and soft amber highlight roll-off.',
  },
  {
    title: 'Late afternoon unplugged ballad recorded in a cedar wood studio',
    category: 'Acoustic Music',
    creator: 'Daniel Brooks',
    duration: '05:14',
    views: 26800,
    likes: 760,
    dislikes: 18,
    publishedAt: '2026-12-22',
    publishedLabel: '3 days ago',
    thumbnail: IMG.music,
    cropPosition: 'left top',
    tags: ['Acoustic Guitar', 'Live Session', 'Indie Folk', 'Studio', 'Vocals'],
    highlightPhrase: 'window-lit afternoon warmth',
    description:
      'Soft golden light filters through wood-framed studio windows during a calm acoustic performance filled with window-lit afternoon warmth.',
  },
  {
    title: 'Packing ultra-light hydration gear for high-altitude dawn ridges',
    category: 'Mountain Fitness',
    creator: 'Lukas Meyer',
    duration: '03:50',
    views: 18400,
    likes: 488,
    dislikes: 22,
    publishedAt: '2026-12-21',
    publishedLabel: '4 days ago',
    thumbnail: IMG.fitness,
    cropPosition: 'right top',
    tags: ['Mountain Fitness', 'Gear Guide', 'Trail Running', 'Hydration', 'Alpine Ridge'],
    highlightPhrase: 'fast-access ridge vest setup',
    description:
      'Every gram matters above 2,500 meters. Inspect Lukas Meyer’s fast-access ridge vest setup covering wind layers, nutrition gels, and emergency warmth.',
  },
  {
    title: 'Tracing historic tea trails through emerald monsoon valleys',
    category: 'Documentaries',
    creator: 'Arjuna Perera',
    duration: '14:40',
    views: 62100,
    likes: 1620,
    dislikes: 112,
    publishedAt: '2026-12-21',
    publishedLabel: '4 days ago',
    thumbnail: IMG.nature,
    cropPosition: 'right center',
    tags: ['Documentary', 'Tea Hills', 'History', 'Nature', 'Travel Films'],
    documentary: true,
    highlightPhrase: 'century-old stone footpaths',
    description:
      'Journey through fog-draped ridgelines and century-old stone footpaths that still connect highland communities to the valleys below.',
  },
  {
    title: 'Street market noodle toss filmed in crisp 120fps slow motion',
    category: 'Street Food',
    creator: 'Marco Bellini',
    duration: '02:53',
    views: 37400,
    likes: 912,
    dislikes: 64,
    publishedAt: '2026-12-20',
    publishedLabel: '5 days ago',
    thumbnail: IMG.cooking,
    cropPosition: 'center top',
    splitFrames: [IMG.cooking, IMG.studio, IMG.cooking],
    tags: ['Slow Motion', 'Street Food', 'Noodles', 'Wok Cooking', 'Open Fire'],
    highlightPhrase: 'mid-air flames and steam',
    description:
      'High-speed shutter cinema captures every dancing spark, vegetable arc, and fragrant cloud of mid-air flames and steam over a seasoned street wok.',
  },
  {
    title: 'Behind the scenes of filming a solo coastal road trip documentary',
    category: 'Behind the Scenes',
    creator: 'Kiran Nair',
    duration: '09:12',
    views: 29600,
    likes: 730,
    dislikes: 49,
    publishedAt: '2026-12-20',
    publishedLabel: '5 days ago',
    thumbnail: IMG.coast,
    cropPosition: 'center bottom',
    tags: ['Behind the Scenes', 'Filmmaking', 'Travel Films', 'Coastal Drive', 'Gear Guide'],
    documentary: true,
    highlightPhrase: 'shooting golden hour safely',
    description:
      'Learn how Kiran scouts pull-offs, mounts suction rigs, and captures sweeping coastline frames solo while shooting golden hour safely.',
  },
  {
    title: 'Choosing studio monitor headphones for editing dialog and music',
    category: 'Filmmaking',
    creator: 'Elena Sato',
    duration: '06:13',
    views: 44300,
    likes: 1180,
    dislikes: 71,
    publishedAt: '2026-12-19',
    publishedLabel: '6 days ago',
    thumbnail: IMG.studio,
    cropPosition: 'left bottom',
    tags: ['Audio Recording', 'Gear Guide', 'Editing', 'Studio', 'Tutorial'],
    highlightPhrase: 'honest neutral headphone response',
    description:
      'Open-back versus closed-back reference cans explained clearly for video editors seeking honest neutral headphone response without ear fatigue.',
  },
  {
    title: 'How acoustic room wood panels shape warm guitar tone naturally',
    category: 'Live Sessions',
    creator: 'Daniel Brooks',
    duration: '04:51',
    views: 21500,
    likes: 615,
    dislikes: 19,
    publishedAt: '2026-12-19',
    publishedLabel: '6 days ago',
    thumbnail: IMG.music,
    cropPosition: 'center bottom',
    tags: ['Analog Audio', 'Acoustic Guitar', 'Studio', 'Live Session', 'Tutorial'],
    highlightPhrase: 'soft natural diffusion',
    description:
      'Comparing bare drywall against reclaimed pine paneling to hear why soft natural diffusion makes every acoustic chord sit gently in the mix.',
  },
  {
    title: 'Morning cloud inversion run above dramatic sunlit alpine peaks',
    category: 'Mountain Fitness',
    creator: 'Lukas Meyer',
    duration: '10:58',
    views: 58900,
    likes: 1740,
    dislikes: 38,
    publishedAt: '2026-12-18',
    publishedLabel: '1 week ago',
    thumbnail: IMG.fitness,
    cropPosition: 'center top',
    splitFrames: [IMG.fitness, IMG.coast, IMG.nature],
    tags: ['Trail Running', 'Alpine Ridge', 'Sunrise', 'Nature', '4K Travel'],
    trending: true,
    highlightPhrase: 'sea of amber morning clouds',
    description:
      'Experience the surreal silence of running above a sea of amber morning clouds with continuous chest-mount and ridge-line cinema views.',
  },
  {
    title: 'Calm 26-minute highland mist ambient loop for focus and study',
    category: 'Slow Cinema',
    creator: 'Arjuna Perera',
    duration: '26:07',
    views: 112300,
    likes: 2890,
    dislikes: 102,
    publishedAt: '2026-12-17',
    publishedLabel: '1 week ago',
    thumbnail: IMG.nature,
    cropPosition: 'left center',
    tags: ['Slow Cinema', 'Ambient', 'Relaxation', 'Nature', 'Tea Hills'],
    documentary: true,
    highlightPhrase: 'steady mountain breeze audio',
    description:
      'Twenty-six unbroken minutes of soft morning sun rays sweeping green terraced valleys paired with authentic steady mountain breeze audio.',
  },
  {
    title: 'How to season and maintain a hand-hammered carbon steel wok',
    category: 'Kitchen Gear',
    creator: 'Marco Bellini',
    duration: '08:24',
    views: 49200,
    likes: 1320,
    dislikes: 47,
    publishedAt: '2026-12-16',
    publishedLabel: '1 week ago',
    thumbnail: IMG.cooking,
    cropPosition: 'right center',
    tags: ['Kitchen Gear', 'Wok Cooking', 'Tutorial', 'Chef Tips', 'Cooking'],
    highlightPhrase: 'building a natural nonstick patina',
    description:
      'A step-by-step bluing and oiling walkthrough to turn raw steel into your favorite lifetime pan by building a natural nonstick patina.',
  },
  {
    title: 'Cliffside switchbacks at twilight filmed along the wild ocean road',
    category: 'Coastal Drives',
    creator: 'Kiran Nair',
    duration: '04:18',
    views: 33100,
    likes: 880,
    dislikes: 62,
    publishedAt: '2026-12-15',
    publishedLabel: '1 week ago',
    thumbnail: IMG.coast,
    cropPosition: 'right top',
    tags: ['Coastal Drive', 'Golden Hour', 'Road Trip', 'Ocean', 'Travel Films'],
    highlightPhrase: 'deep blue twilight surf',
    description:
      'The final golden minutes fade into cool dusk while headlights trace curved stone walls above deep blue twilight surf.',
  },
  {
    title: 'Complete indie desk tour: cameras, lenses, mics, and lighting grid',
    category: 'Behind the Scenes',
    creator: 'Elena Sato',
    duration: '10:15',
    views: 68400,
    likes: 1990,
    dislikes: 84,
    publishedAt: '2026-12-14',
    publishedLabel: '2 weeks ago',
    thumbnail: IMG.studio,
    cropPosition: 'center bottom',
    tags: ['Desk Setup', 'Behind the Scenes', 'Filmmaking', 'Gear Guide', 'Cinema Camera'],
    highlightPhrase: 'cable-managed production desk',
    description:
      'Every piece of hardware earned its place on this cable-managed production desk built for fast turnaround documentary editing and client reviews.',
  },
  {
    title: 'Fingerstyle acoustic improvisation beside golden studio window light',
    category: 'Acoustic Music',
    creator: 'Daniel Brooks',
    duration: '04:08',
    views: 52100,
    likes: 1410,
    dislikes: 91,
    publishedAt: '2026-12-13',
    publishedLabel: '2 weeks ago',
    thumbnail: IMG.music,
    cropPosition: 'center top',
    tags: ['Acoustic Guitar', 'Live Session', 'Indie Folk', 'Analog Audio', 'Relaxation'],
    highlightPhrase: 'open-tuning acoustic resonance',
    description:
      'Unplanned afternoon melodies tuned to DADGAD highlight shimmering overtones and rich open-tuning acoustic resonance.',
  },
  {
    title: 'Endurance hill repeats explained: pacing strategies for ridge runners',
    category: 'Trail Running',
    creator: 'Lukas Meyer',
    duration: '27:19',
    views: 43800,
    likes: 1210,
    dislikes: 53,
    publishedAt: '2026-12-12',
    publishedLabel: '2 weeks ago',
    thumbnail: IMG.fitness,
    cropPosition: 'right center',
    tags: ['Trail Running', 'Mountain Fitness', 'Endurance', 'Tutorial', 'Alpine Ridge'],
    documentary: true,
    highlightPhrase: 'heart-rate zone discipline',
    description:
      'Build sustainable climbing power without burning out early through practical cadence drills and heart-rate zone discipline on steep alpine tracks.',
  },
  {
    title: 'Evening coastal horizon timelapse with crisp ambient ocean audio',
    category: 'Travel Films',
    creator: 'Kiran Nair',
    duration: '06:32',
    views: 71600,
    likes: 2040,
    dislikes: 78,
    publishedAt: '2026-12-11',
    publishedLabel: '2 weeks ago',
    thumbnail: IMG.coast,
    cropPosition: 'left top',
    tags: ['Travel Films', 'Ocean', 'Ambient', 'Golden Hour', 'Slow Cinema'],
    highlightPhrase: 'slow-shutter coastal glow',
    description:
      'Two hours of sunlit tide motion compressed into a crisp hypnotic reel showcasing slow-shutter coastal glow over volcanic rocky coves.',
  },
  {
    title: 'Fast stir-fry noodle sauce ratios every home cook should memorize',
    category: 'Street Food',
    creator: 'Marco Bellini',
    duration: '03:52',
    views: 81400,
    likes: 2310,
    dislikes: 34,
    publishedAt: '2026-12-10',
    publishedLabel: '2 weeks ago',
    thumbnail: IMG.cooking,
    cropPosition: 'left bottom',
    tags: ['Quick Recipe', 'Noodles', 'Chef Tips', 'Street Food', 'Cooking'],
    highlightPhrase: 'savory-sweet glaze balance',
    description:
      'Three pantry staples mixed properly deliver restaurant-level savory-sweet glaze balance every single time you light the stove.',
  },
  {
    title: 'Analog preamp warmth shootout for acoustic singer-songwriters',
    category: 'Live Sessions',
    creator: 'Daniel Brooks',
    duration: '07:45',
    views: 30200,
    likes: 840,
    dislikes: 49,
    publishedAt: '2026-12-09',
    publishedLabel: '2 weeks ago',
    thumbnail: IMG.music,
    cropPosition: 'right top',
    tags: ['Audio Recording', 'Microphones', 'Analog Audio', 'Studio', 'Acoustic Guitar'],
    highlightPhrase: 'subtle transformer saturation',
    description:
      'Blind A/B listening comparing clean digital gain against vintage solid-state gear to hear subtle transformer saturation on voice and strings.',
  },
  {
    title: 'Highland sunbeams and misty ridgelines after heavy afternoon rain',
    category: 'Nature & Tea Hills',
    creator: 'Arjuna Perera',
    duration: '07:04',
    views: 30900,
    likes: 910,
    dislikes: 21,
    publishedAt: '2026-12-08',
    publishedLabel: '3 weeks ago',
    thumbnail: IMG.nature,
    cropPosition: 'center bottom',
    tags: ['Nature', 'Tea Hills', 'Highlands', 'Slow Cinema', 'Morning Light'],
    highlightPhrase: 'emerald post-monsoon clarity',
    description:
      'Fresh rainfall washes dust from every leaf, revealing emerald post-monsoon clarity across sweeping mountain plantations at golden hour.',
  },
  {
    title: 'Building cinematic depth in dark studio rooms with practical bulbs',
    category: 'Color Grading',
    creator: 'Elena Sato',
    duration: '11:28',
    views: 38700,
    likes: 1120,
    dislikes: 29,
    publishedAt: '2026-12-07',
    publishedLabel: '3 weeks ago',
    thumbnail: IMG.studio,
    cropPosition: 'right bottom',
    tags: ['Color Grading', 'Lighting', 'Desk Setup', 'Filmmaking', 'Tutorial'],
    highlightPhrase: 'layered tungsten depth cues',
    description:
      'Small accent lamps placed behind your subject separate foreground edges naturally using layered tungsten depth cues.',
  },
  {
    title: 'Ridge line safety essentials for solo sunrise mountain runners',
    category: 'Trail Running',
    creator: 'Lukas Meyer',
    duration: '06:54',
    views: 25400,
    likes: 735,
    dislikes: 16,
    publishedAt: '2026-12-06',
    publishedLabel: '3 weeks ago',
    thumbnail: IMG.fitness,
    cropPosition: 'left top',
    tags: ['Mountain Fitness', 'Trail Running', 'Alpine Ridge', 'Gear Guide', 'Hiking'],
    highlightPhrase: 'weather window checkpoint rules',
    description:
      'Practical alpine judgement covering wind shifts, beacon checks, and clear weather window checkpoint rules when running solo above the clouds.',
  },
  {
    title: 'Wok burner BTU comparison: home gas range vs outdoor jet burner',
    category: 'Kitchen Gear',
    creator: 'Marco Bellini',
    duration: '09:42',
    views: 46100,
    likes: 1290,
    dislikes: 61,
    publishedAt: '2026-12-05',
    publishedLabel: '3 weeks ago',
    thumbnail: IMG.cooking,
    cropPosition: 'center center',
    tags: ['Kitchen Gear', 'Wok Cooking', 'Open Fire', 'Chef Tips', 'Tutorial'],
    highlightPhrase: 'rapid evaporation heat control',
    description:
      'Side-by-side cooking test showing how high BTU output enables rapid evaporation heat control for crisp noodles and blistered greens.',
  },
  {
    title: 'Golden hour coastal panorama road trip from cliff bay to lighthouse',
    category: 'Coastal Drives',
    creator: 'Kiran Nair',
    duration: '13:18',
    views: 64300,
    likes: 1850,
    dislikes: 72,
    publishedAt: '2026-12-04',
    publishedLabel: '1 month ago',
    thumbnail: IMG.coast,
    cropPosition: 'center center',
    tags: ['Coastal Drive', 'Travel Guide', 'Road Trip', '4K Travel', 'Golden Hour'],
    documentary: true,
    highlightPhrase: 'unforgettable ocean headland views',
    description:
      'Experience thirty kilometers of rugged sea cliffs and quiet viewpoints packed with unforgettable ocean headland views before sundown.',
  },
  {
    title: 'Behind the microphone: recording warm room tone in wooden cabins',
    category: 'Behind the Scenes',
    creator: 'Daniel Brooks',
    duration: '08:19',
    views: 22900,
    likes: 690,
    dislikes: 18,
    publishedAt: '2026-12-03',
    publishedLabel: '1 month ago',
    thumbnail: IMG.music,
    cropPosition: 'left center',
    tags: ['Behind the Scenes', 'Audio Recording', 'Studio', 'Analog Audio', 'Live Session'],
    highlightPhrase: 'capturing organic timber reverb',
    description:
      'Why turning off synthetic plugins and capturing organic timber reverb makes intimate performances feel genuinely alive on headphones.',
  },
];

function parseDuration(d: string): number {
  const parts = d.split(':').map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

export function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

export const VIDEOS: VideoItem[] = RAW_VIDEOS.map((v, idx) => {
  const total = v.likes + v.dislikes;
  const rating = total > 0 ? Math.round((v.likes / total) * 100) : 100;
  return {
    id: `vid-${idx + 1}`,
    slug: slugify(v.title),
    title: v.title,
    description: v.description,
    highlightPhrase: v.highlightPhrase,
    category: v.category,
    categorySlug: slugify(v.category),
    tags: v.tags,
    creator: v.creator,
    creatorSlug: slugify(v.creator),
    duration: v.duration,
    durationSeconds: parseDuration(v.duration),
    views: v.views,
    viewsLabel: formatViews(v.views),
    likes: v.likes,
    dislikes: v.dislikes,
    rating,
    isHD: true,
    publishedAt: v.publishedAt,
    publishedLabel: v.publishedLabel,
    thumbnail: v.thumbnail,
    cropPosition: v.cropPosition,
    splitFrames: v.splitFrames,
    beingWatched: v.beingWatched,
    trending: v.trending,
    documentary: v.documentary,
    region:
      v.creator === 'Arjuna Perera' ||
      v.category === 'Nature & Tea Hills' ||
      v.category === 'Slow Cinema' ||
      idx % 4 === 1
        ? 'sri-lanka'
        : v.creator === 'Kiran Nair' ||
            v.category === 'Street Food' ||
            v.category === 'Coastal Drives' ||
            idx % 3 === 0
          ? 'india'
          : undefined,
  };
});

export interface TagSummary {
  name: string;
  slug: string;
  count: number;
}

export function getAllTags(): TagSummary[] {
  const map = new Map<string, number>();
  for (const v of VIDEOS) {
    for (const t of v.tags) {
      map.set(t, (map.get(t) ?? 0) + 1);
    }
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, slug: slugify(name), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function getTagNameBySlug(slug: string): string | undefined {
  return getAllTags().find((t) => t.slug === slug)?.name;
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
      return copy.sort((a, b) => b.durationSeconds - a.durationSeconds);
    case 'random': {
      // Deterministic pseudo-shuffle based on seed so SSR/CSR stay consistent
      return copy.sort((a, b) => {
        const ha = ((a.id.charCodeAt(4) * 9301 + seed * 49297) % 233280);
        const hb = ((b.id.charCodeAt(4) * 9301 + seed * 49297) % 233280);
        return ha - hb;
      });
    }
    case 'newest':
    default:
      return copy.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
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
