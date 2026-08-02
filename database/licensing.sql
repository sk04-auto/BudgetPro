-- ============================================================================
-- BudgetPro Ultimate — Commercial Licensing + Cloud Data Sync
--
-- Model: the LICENSE KEY is the identity (no email/password login).
--   * You (seller) insert one row per buyer into `licenses`.
--   * The buyer enters their key; the app validates it and syncs their
--     whole budget state into `license_data`, keyed by that license.
--
-- Security: both tables have RLS with NO policies, so the public `anon`
-- key CANNOT read/write them directly. All access goes through three
-- SECURITY DEFINER functions that require a valid, active key. This means
-- exposing the anon key in the client bundle is safe.
--
-- Run this in the Supabase SQL editor (Project -> SQL -> New query).
-- Idempotent: safe to run more than once.
-- ============================================================================

-- ------------------------------------------------------------------ tables
create table if not exists public.licenses (
  key             text primary key,            -- e.g. BPRO-7Q2A-K4M9-XR31
  buyer_email     text,
  buyer_name      text,
  plan            text        not null default 'pro',
  active          boolean     not null default true,
  max_activations int         not null default 3,
  activations     int         not null default 0,
  device_ids      text[]      not null default '{}',
  notes           text,
  created_at      timestamptz not null default now(),
  last_seen       timestamptz
);

-- Upgrade an older `licenses` table (from schema.sql) if it already exists.
alter table public.licenses add column if not exists buyer_email     text;
alter table public.licenses add column if not exists buyer_name      text;
alter table public.licenses add column if not exists plan            text        not null default 'pro';
alter table public.licenses add column if not exists active          boolean     not null default true;
alter table public.licenses add column if not exists max_activations int         not null default 3;
alter table public.licenses add column if not exists activations     int         not null default 0;
alter table public.licenses add column if not exists device_ids      text[]      not null default '{}';
alter table public.licenses add column if not exists notes           text;
alter table public.licenses add column if not exists last_seen       timestamptz;

create table if not exists public.license_data (
  key        text primary key references public.licenses(key) on delete cascade,
  data       jsonb       not null default '{}',
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------- RLS
-- Enable RLS and add NO policies => anon/authenticated are fully denied.
-- Only the SECURITY DEFINER functions below may touch these tables.
alter table public.licenses     enable row level security;
alter table public.license_data enable row level security;

-- --------------------------------------------------------------- functions

-- Validate a key and register the calling device (respecting max_activations).
create or replace function public.verify_license(p_key text, p_device text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.licenses;
begin
  select * into v from public.licenses where key = upper(trim(p_key));

  if not found then
    return jsonb_build_object('valid', false, 'reason', 'not_found');
  end if;
  if not v.active then
    return jsonb_build_object('valid', false, 'reason', 'inactive');
  end if;

  if p_device is not null and p_device <> '' then
    if p_device = any (v.device_ids) then
      update public.licenses set last_seen = now() where key = v.key;
    elsif coalesce(array_length(v.device_ids, 1), 0) >= v.max_activations then
      return jsonb_build_object('valid', false, 'reason', 'activation_limit',
                                'max', v.max_activations);
    else
      update public.licenses
        set device_ids  = array_append(device_ids, p_device),
            activations = activations + 1,
            last_seen   = now()
        where key = v.key;
    end if;
  else
    update public.licenses set last_seen = now() where key = v.key;
  end if;

  return jsonb_build_object(
    'valid', true,
    'buyer_name', v.buyer_name,
    'plan', v.plan,
    'activations', coalesce(array_length(v.device_ids, 1), 0),
    'max_activations', v.max_activations
  );
end;
$$;

-- Load the buyer's saved app state (null if none yet / key invalid).
create or replace function public.load_license_data(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ok boolean;
  d  jsonb;
begin
  select active into ok from public.licenses where key = upper(trim(p_key));
  if ok is distinct from true then
    return null;
  end if;
  select data into d from public.license_data where key = upper(trim(p_key));
  return d;
end;
$$;

-- Save (upsert) the buyer's app state. Returns true on success.
create or replace function public.save_license_data(p_key text, p_data jsonb)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  ok boolean;
begin
  select active into ok from public.licenses where key = upper(trim(p_key));
  if ok is distinct from true then
    return false;
  end if;

  insert into public.license_data (key, data, updated_at)
  values (upper(trim(p_key)), coalesce(p_data, '{}'::jsonb), now())
  on conflict (key) do update
    set data = excluded.data, updated_at = now();

  update public.licenses set last_seen = now() where key = upper(trim(p_key));
  return true;
end;
$$;

-- The client uses the public anon role; grant only the RPCs (not the tables).
grant execute on function public.verify_license(text, text)      to anon, authenticated;
grant execute on function public.load_license_data(text)         to anon, authenticated;
grant execute on function public.save_license_data(text, jsonb)  to anon, authenticated;

-- ------------------------------------------------------------- seed (demo)
-- A demo key you can test with immediately (delete before going live).
insert into public.licenses (key, buyer_name, buyer_email, max_activations, notes)
values ('BPRO-DEMO-TEST-0001', 'Demo Buyer', 'demo@example.com', 5, 'seed demo key')
on conflict (key) do nothing;
