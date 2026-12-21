-- Omek OS — saved AI conversations (architect + skill builder), per user.
-- Safe to re-run. Touches no existing table. Access is server-side only (service role).

create extension if not exists "pgcrypto";

create table if not exists public.omek_ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  variant text not null check (variant in ('architect', 'skills')),
  title text not null default 'שיחה חדשה',
  messages jsonb not null default '[]'::jsonb,
  message_count integer not null default 0,
  project_type text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists omek_ai_conversations_user_idx
  on public.omek_ai_conversations (user_id, variant, updated_at desc);

alter table public.omek_ai_conversations enable row level security;
