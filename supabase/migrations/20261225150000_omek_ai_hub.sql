-- Omek AI — the all-in-one chat: saved chats, MCP connectors (encrypted credentials),
-- reminders, and a media bucket for generated images.
-- Safe to re-run. Touches no existing table. Access is server-side only (service role).

create extension if not exists "pgcrypto";

create table if not exists public.omek_ai_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'שיחה חדשה',
  agent text not null default 'assistant',
  engine text,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists omek_ai_chats_user_idx on public.omek_ai_chats (user_id, updated_at desc);
alter table public.omek_ai_chats enable row level security;

create table if not exists public.omek_ai_connectors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  url text not null,
  auth_type text not null check (auth_type in ('oauth', 'header', 'none')),
  header_name text,
  -- encrypted JSON: { header?: string, client?: {...}, tokens?: {...}, verifier?: string, discovery?: {...} }
  secret_ciphertext text,
  oauth_state text,
  status text not null default 'pending' check (status in ('pending', 'connected', 'error')),
  tools jsonb not null default '[]'::jsonb,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists omek_ai_connectors_user_idx on public.omek_ai_connectors (user_id, created_at);
create unique index if not exists omek_ai_connectors_state_idx on public.omek_ai_connectors (oauth_state) where oauth_state is not null;
alter table public.omek_ai_connectors enable row level security;

create table if not exists public.omek_ai_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  text text not null,
  due_at timestamptz not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists omek_ai_reminders_user_idx on public.omek_ai_reminders (user_id, done, due_at);
alter table public.omek_ai_reminders enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('omek-ai-media', 'omek-ai-media', true, 20971520, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;
