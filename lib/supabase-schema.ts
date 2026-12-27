export const SUPABASE_SCHEMA_SQL = `-- VidNest Supabase Schema & Storage Setup
-- Run this SQL in your Supabase Project -> SQL Editor
-- Note: Admin login uses Firebase Authentication (Google Sign-In); Supabase is used for videos, categories & media storage.

create extension if not exists "pgcrypto";

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  highlight_phrase text not null default '',
  category text not null,
  category_slug text not null,
  tags text[] not null default '{}',
  creator text not null default 'VidNest Studio',
  creator_slug text not null default 'vidnest-studio',
  duration text not null default '04:00',
  duration_seconds integer not null default 240,
  views integer not null default 0,
  likes integer not null default 0,
  dislikes integer not null default 0,
  is_hd boolean not null default true,
  being_watched boolean not null default false,
  trending boolean not null default false,
  region text check (region in ('sri-lanka', 'india') or region is null),
  status text not null default 'published' check (status in ('published', 'draft')),
  thumbnail_url text not null,
  video_url text,
  embed_url text,
  provider text,
  duration_formatted text,
  metadata_status text not null default 'manual' check (metadata_status in ('complete', 'partial', 'manual', 'failed')),
  crop_position text not null default 'center center',
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Non-destructive migrations for existing databases (preserves all existing records)
alter table public.videos add column if not exists embed_url text;
alter table public.videos add column if not exists provider text;
alter table public.videos add column if not exists duration_formatted text;
alter table public.videos add column if not exists metadata_status text not null default 'manual';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'videos_metadata_status_check'
  ) then
    alter table public.videos
      add constraint videos_metadata_status_check
      check (metadata_status in ('complete', 'partial', 'manual', 'failed'));
  end if;
end $$;

create index if not exists idx_videos_status_published
  on public.videos (status, published_at desc);

create index if not exists idx_videos_category_slug
  on public.videos (category_slug);

create index if not exists idx_videos_region
  on public.videos (region);

-- Dynamic categories managed in Admin Panel
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  thumbnail_url text not null default '/images/travel-coast.jpg',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_sort_name
  on public.categories (sort_order asc, name asc);

-- Site settings (e.g. Adsterra direct link) managed in Admin Panel
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Automatically maintain updated_at timestamp
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_videos_updated_at on public.videos;
create trigger trg_videos_updated_at
  before update on public.videos
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.handle_updated_at();

-- Enable Row Level Security (RLS)
alter table public.videos enable row level security;
alter table public.categories enable row level security;
alter table public.site_settings enable row level security;

-- Public read access for published videos only
drop policy if exists "Public can read published videos" on public.videos;
create policy "Public can read published videos"
  on public.videos
  for select
  using (status = 'published');

-- Public read access for categories
drop policy if exists "Public can read categories" on public.categories;
create policy "Public can read categories"
  on public.categories
  for select
  using (true);

-- Public read access for non-sensitive site settings
drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings
  for select
  using (key in ('ads'));

-- Seed initial default categories if table is empty (safe re-run with on conflict do nothing)
insert into public.categories (name, slug, description, thumbnail_url, sort_order)
select v.name, v.slug, v.description, v.thumbnail_url, v.sort_order
from (values
  ('Travel Films', 'travel-films', 'Scenic road trips, coastal drives, and global destination stories filmed in 4K and HD.', '/images/travel-coast.jpg', 1),
  ('Street Food', 'street-food', 'Wok cooking, night markets, traditional kitchens, and authentic recipes from master cooks.', '/images/cooking-street.jpg', 2),
  ('Filmmaking', 'filmmaking', 'Camera setups, lighting breakdowns, color grading workflows, and editing tutorials.', '/images/tech-studio.jpg', 3),
  ('Nature & Tea Hills', 'nature-and-tea-hills', 'Highland sunrises, rainforest trails, wildlife calm, and slow-cinema landscape films.', '/images/nature-mountain.jpg', 4),
  ('Acoustic Music', 'acoustic-music', 'Intimate studio sessions, live guitar sets, vocal recordings, and analog sound stories.', '/images/music-session.jpg', 5),
  ('Mountain Fitness', 'mountain-fitness', 'Alpine trail running, endurance training guides, trekking logs, and recovery routines.', '/images/fitness-outdoor.jpg', 6),
  ('Documentaries', 'documentaries', 'Long-form storytelling exploring craftspeople, rural journeys, and creative communities.', '/images/nature-mountain.jpg', 7),
  ('Color Grading', 'color-grading', 'Practical DaVinci Resolve looks, film emulation curves, and studio monitor calibration.', '/images/tech-studio.jpg', 8),
  ('Kitchen Gear', 'kitchen-gear', 'Carbon steel woks, chef knives, espresso setups, and cookware maintenance.', '/images/cooking-street.jpg', 9),
  ('Coastal Drives', 'coastal-drives', 'Golden hour highway POVs, cliffside routes, and island-hopping itineraries.', '/images/travel-coast.jpg', 10),
  ('Live Sessions', 'live-sessions', 'Unplugged studio takes recorded with vintage condenser microphones and natural room tone.', '/images/music-session.jpg', 11),
  ('Trail Running', 'trail-running', 'Ridge ascents, altitude pacing tips, and ultramarathon gear breakdowns.', '/images/fitness-outdoor.jpg', 12),
  ('Behind the Scenes', 'behind-the-scenes', 'Director commentary, location scouting diaries, and production breakdowns.', '/images/tech-studio.jpg', 13),
  ('Slow Cinema', 'slow-cinema', 'Ambient long takes of misty valleys, ocean swells, and quiet timber studios.', '/images/nature-mountain.jpg', 14)
) as v(name, slug, description, thumbnail_url, sort_order)
where not exists (select 1 from public.categories)
on conflict (slug) do nothing;

-- All writes and admin reads happen server-side via SUPABASE_SERVICE_ROLE_KEY inside /api/admin/*

-- Storage buckets for uploaded videos and thumbnails
insert into storage.buckets (id, name, public)
values ('videos', 'videos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('thumbnails', 'thumbnails', true)
on conflict (id) do nothing;

-- Public read policy for uploaded media buckets
drop policy if exists "Public read videos bucket" on storage.objects;
create policy "Public read videos bucket"
  on storage.objects for select
  using (bucket_id in ('videos', 'thumbnails'));
`;
