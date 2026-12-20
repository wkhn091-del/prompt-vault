-- Omek OS · AI assistant in /forge
-- 1) Each user's own Gemini API key, encrypted by the server (AES-256-GCM).
--    The browser never reads this table; only the service role does.
-- 2) Daily "taste" counter for users without their own key (runs on the
--    studio's server key).

create table if not exists public.omek_ai_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  provider text not null default 'gemini',
  ciphertext text not null,
  fingerprint text not null,
  -- Only the last 4 characters, to show the key masked (••••abcd).
  last4 text not null default '',
  models text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.omek_ai_keys enable row level security;
-- No policies on purpose: the browser can never read this table, not even its own row.
-- The server checks the signed-in user and reads/writes only that user's row.

create table if not exists public.omek_ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count integer not null default 0,
  primary key (user_id, day)
);

alter table public.omek_ai_usage enable row level security;
-- No policies: only the service role (server) reads or writes.

create or replace function public.omek_ai_take(p_user_id uuid, p_limit integer)
returns table (allowed boolean, used integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  d date := (now() at time zone 'Asia/Jerusalem')::date;
  c integer;
begin
  insert into public.omek_ai_usage (user_id, day, count)
  values (p_user_id, d, 0)
  on conflict (user_id, day) do nothing;

  update public.omek_ai_usage
     set count = count + 1
   where user_id = p_user_id and day = d and count < p_limit
  returning count into c;

  if c is null then
    select u.count into c from public.omek_ai_usage u where u.user_id = p_user_id and u.day = d;
    return query select false, coalesce(c, 0);
  else
    return query select true, c;
  end if;
end;
$$;

create or replace function public.omek_ai_refund(p_user_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.omek_ai_usage
     set count = greatest(count - 1, 0)
   where user_id = p_user_id
     and day = (now() at time zone 'Asia/Jerusalem')::date;
$$;

revoke all on function public.omek_ai_take(uuid, integer) from public, anon, authenticated;
revoke all on function public.omek_ai_refund(uuid) from public, anon, authenticated;
grant execute on function public.omek_ai_take(uuid, integer) to service_role;
grant execute on function public.omek_ai_refund(uuid) to service_role;
