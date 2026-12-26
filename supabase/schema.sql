-- VidNest Supabase Schema & Storage Setup
-- Run this SQL in your Supabase Project -> SQL Editor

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

-- Enable Row Level Security (RLS)
alter table public.videos enable row level security;

-- Public read access for published videos only
drop policy if exists "Public can read published videos" on public.videos;
create policy "Public can read published videos"
  on public.videos
  for select
  using (status = 'published');

-- Writes are handled server-side via SUPABASE_SERVICE_ROLE_KEY inside /api/admin/*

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

-- Optional: grant admin access to an existing Supabase Auth user via app_metadata
-- (Alternatively, set ADMIN_EMAIL in your Cloudflare / server environment secrets.)
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where email = 'admin@yourdomain.com';

