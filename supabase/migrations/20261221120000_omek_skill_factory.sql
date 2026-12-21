-- Omek OS — skill factory: library skills, private skills from the skill builder,
-- versions, building blocks and an audit log.
-- Run once in the Supabase SQL Editor, after 20261220120000_omek_os.sql.
-- Safe to re-run: every statement is idempotent. Touches no existing table.
-- All tables are server-only: RLS is on with no policies, so only the service role reads or writes.

create extension if not exists "pgcrypto";

-- ─── Skills (one row per skill; the text lives in versions) ──────────────
create table if not exists public.omek_skills (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  title text not null,
  summary text,
  kind text not null default 'site'
    check (kind in ('site', 'app', 'game', 'video', 'image', 'brand', 'agent', 'course', 'other')),
  domain text,
  styles text[] not null default '{}',
  tags text[] not null default '{}',
  access text not null default 'pro' check (access in ('free', 'course', 'pro')),
  status text not null default 'review' check (status in ('draft', 'review', 'published', 'archived')),
  source_kind text not null default 'upload' check (source_kind in ('drive', 'upload', 'ai', 'factory', 'user')),
  -- null = a library skill (admin-reviewed). A user id = a private skill that user built with the skill builder.
  owner_id uuid references auth.users (id) on delete cascade,
  source_ref text,
  current_version integer not null default 1 check (current_version > 0),
  quality_score integer not null default 0 check (quality_score between 0 and 100),
  quality_report jsonb not null default '{}'::jsonb,
  submitted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index if not exists omek_skills_status_idx on public.omek_skills (status);
create index if not exists omek_skills_kind_idx on public.omek_skills (kind);
create index if not exists omek_skills_owner_idx on public.omek_skills (owner_id) where owner_id is not null;
alter table public.omek_skills enable row level security;

-- ─── Versions (full text; never overwritten, a change adds a version) ────
create table if not exists public.omek_skill_versions (
  id uuid primary key default gen_random_uuid(),
  skill_id uuid not null references public.omek_skills (id) on delete cascade,
  version integer not null check (version > 0),
  skill_md text not null,
  files jsonb not null default '[]'::jsonb,
  dna jsonb not null default '{}'::jsonb,
  content_hash text not null,
  changelog text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (skill_id, version)
);
create index if not exists omek_skill_versions_hash_idx on public.omek_skill_versions (content_hash);
alter table public.omek_skill_versions enable row level security;

-- ─── Building blocks pulled out of each skill (hero, motion, booking …) ──
create table if not exists public.omek_skill_atoms (
  id uuid primary key default gen_random_uuid(),
  skill_id uuid not null references public.omek_skills (id) on delete cascade,
  version integer not null,
  kind text not null,
  title text not null,
  body text not null,
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists omek_skill_atoms_skill_idx on public.omek_skill_atoms (skill_id, version);
create index if not exists omek_skill_atoms_kind_idx on public.omek_skill_atoms (kind);
alter table public.omek_skill_atoms enable row level security;

-- ─── Audit log: imports, reviews, deliveries ─────────────────────────────
create table if not exists public.omek_skill_events (
  id bigserial primary key,
  skill_id uuid references public.omek_skills (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  action text not null
    check (action in ('import', 'new_version', 'submit', 'status', 'edit', 'get_skill', 'download', 'blocked', 'save')),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists omek_skill_events_user_idx on public.omek_skill_events (user_id, created_at desc);
create index if not exists omek_skill_events_skill_idx on public.omek_skill_events (skill_id, created_at desc);
alter table public.omek_skill_events enable row level security;

-- Video → skill: a private bucket for the videos the studio uploads to learn
-- from. Only the server (service role) reads or writes it; uploads go through
-- one-time signed URLs, and each file is removed right after Gemini reads it.
-- Note: on the Supabase free plan the per-file limit is 50MB regardless of this setting.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('omek-videos', 'omek-videos', false, 524288000, array['video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do nothing;

-- ─── Brand kits: a user's brand (colours, type, voice) that every format and skill can use ───
-- Server-only (service role). One row per kit; data holds the validated kit JSON.
create table if not exists public.omek_brand_kits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists omek_brand_kits_owner_idx on public.omek_brand_kits (owner_id, updated_at desc);
alter table public.omek_brand_kits enable row level security;
