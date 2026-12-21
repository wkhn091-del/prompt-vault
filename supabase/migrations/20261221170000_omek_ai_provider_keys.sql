-- Omek OS · keys for extra AI providers (OpenRouter first).
-- Same rules as omek_ai_keys: encrypted by the server, never readable by the browser.

create table if not exists public.omek_ai_provider_keys (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('openrouter')),
  ciphertext text not null,
  fingerprint text not null,
  last4 text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.omek_ai_provider_keys enable row level security;
-- No policies on purpose: only the service role (server) reads or writes.
