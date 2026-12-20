-- Omek OS — tiers, access codes, admin-managed vault assets, video links,
-- personal MCP tokens and the vault-videos bucket.
-- Run once in Supabase SQL Editor (same project for Prompt Vault + SiteForge).
-- Safe to re-run: every statement is idempotent. Touches no existing table.

create extension if not exists "pgcrypto";

-- ─── Plans per user ──────────────────────────────────────────────────────
create table if not exists public.user_tiers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  tier text not null default 'free' check (tier in ('free', 'course', 'pro', 'admin')),
  source text not null default 'admin' check (source in ('admin', 'code', 'purchase', 'course')),
  expires_at timestamptz,
  note text,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_tiers_email_idx on public.user_tiers (lower(email));

alter table public.user_tiers enable row level security;
drop policy if exists "Read own tier" on public.user_tiers;
create policy "Read own tier"
  on public.user_tiers for select to authenticated
  using (auth.uid() = user_id);
-- No insert/update/delete policies: only the service role (server) writes.

-- ─── Access codes (stored as SHA-256 hashes only) ────────────────────────
create table if not exists public.access_codes (
  code_hash text primary key,
  label text,
  tier text not null check (tier in ('course', 'pro')),
  duration_days integer check (duration_days is null or duration_days > 0),
  max_uses integer not null default 1 check (max_uses > 0),
  uses integer not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.access_codes enable row level security;

create table if not exists public.access_code_redemptions (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null references public.access_codes (code_hash) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  unique (code_hash, user_id)
);
alter table public.access_code_redemptions enable row level security;

-- Atomic redeem: validates the code, counts the use, upgrades (never downgrades) the tier.
create or replace function public.omek_redeem_access_code(
  p_code_hash text,
  p_user_id uuid,
  p_email text
) returns table (ok boolean, tier text, message text)
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.access_codes%rowtype;
  current_rank int;
  new_rank int;
  new_expiry timestamptz;
begin
  select * into c from public.access_codes where code_hash = p_code_hash for update;
  if not found or not c.active then
    return query select false, null::text, 'invalid'; return;
  end if;
  if c.expires_at is not null and c.expires_at < now() then
    return query select false, null::text, 'expired'; return;
  end if;
  if exists (select 1 from public.access_code_redemptions r where r.code_hash = p_code_hash and r.user_id = p_user_id) then
    return query select true, c.tier, 'already'; return;
  end if;
  if c.uses >= c.max_uses then
    return query select false, null::text, 'used_up'; return;
  end if;

  update public.access_codes set uses = uses + 1 where code_hash = p_code_hash;
  insert into public.access_code_redemptions (code_hash, user_id) values (p_code_hash, p_user_id);

  new_expiry := case when c.duration_days is null then null else now() + make_interval(days => c.duration_days) end;
  select case t.tier when 'admin' then 3 when 'pro' then 2 when 'course' then 1 else 0 end
    into current_rank from public.user_tiers t where t.user_id = p_user_id;
  new_rank := case c.tier when 'pro' then 2 else 1 end;

  if current_rank is null then
    insert into public.user_tiers (user_id, email, tier, source, expires_at)
    values (p_user_id, p_email, c.tier, 'code', new_expiry);
  elsif new_rank >= current_rank then
    update public.user_tiers
      set tier = c.tier, source = 'code', expires_at = new_expiry, email = coalesce(p_email, email), updated_at = now()
      where user_id = p_user_id;
  end if;

  return query select true, c.tier, 'ok';
end;
$$;
revoke all on function public.omek_redeem_access_code(text, uuid, text) from public, anon, authenticated;
grant execute on function public.omek_redeem_access_code(text, uuid, text) to service_role;

-- ─── Admin-managed vault assets (formats, skills, videos, templates) ─────
create table if not exists public.vault_assets (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('format', 'skill', 'video', 'template')),
  title text not null check (char_length(title) between 2 and 200),
  summary text,
  body text,
  category text,
  project_types text[] not null default '{}',
  stages text[] not null default '{}',
  access text not null default 'pro' check (access in ('free', 'course', 'pro', 'admin')),
  tags text[] not null default '{}',
  href text,
  video_url text,
  published boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists vault_assets_kind_idx on public.vault_assets (kind);
create index if not exists vault_assets_created_idx on public.vault_assets (created_at desc);
alter table public.vault_assets enable row level security;
-- No public policies: bodies are protected and served only through /api/os/*.

-- Links between a tutorial and the formats/skills that go with it.
-- Ids are text so a link can join static catalog ids (fmt:…, vid:lesson:…) and db:<uuid>.
create table if not exists public.vault_asset_links (
  video_id text not null,
  asset_id text not null,
  created_at timestamptz not null default now(),
  primary key (video_id, asset_id)
);
alter table public.vault_asset_links enable row level security;

-- ─── Personal MCP tokens (hash only) ─────────────────────────────────────
create table if not exists public.mcp_personal_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique,
  label text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index if not exists mcp_personal_tokens_user_idx on public.mcp_personal_tokens (user_id);
alter table public.mcp_personal_tokens enable row level security;

-- ─── Tutorial video storage ──────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vault-videos', 'vault-videos', true, 524288000, array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read vault videos" on storage.objects;
create policy "Public read vault videos"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'vault-videos');
-- Uploads go through signed upload URLs minted by the server for admins only.
