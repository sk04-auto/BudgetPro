-- ============================================================================
-- BudgetPro Ultimate — Supabase / PostgreSQL Schema
-- Multi-tenant personal finance backend with Row Level Security (RLS).
--
-- Design principles:
--   * Every user-owned row carries `user_id uuid references auth.users`.
--   * RLS is enabled on ALL tables; the default posture is DENY.
--   * Policies use `(select auth.uid())` so a user only ever sees their
--     own rows. Household sharing is layered on via `household_members`.
--   * Money is stored in the account's NATIVE currency (numeric(18,2)).
--
-- Apply in the Supabase SQL editor, or via `supabase db push`.
-- ============================================================================

-- Needed for gen_random_uuid()
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- ENUM TYPES
-- ----------------------------------------------------------------------------
do $$ begin
  create type account_kind as enum
    ('checking','savings','cash','credit_card','loan','brokerage','retirement','mortgage');
exception when duplicate_object then null; end $$;

do $$ begin
  create type category_group as enum
    ('income','fixed','variable','sinking','investment','debt');
exception when duplicate_object then null; end $$;

do $$ begin
  create type transaction_type as enum
    ('expense','income','transfer','cc_payment');
exception when duplicate_object then null; end $$;

do $$ begin
  create type license_tier as enum ('free','pro');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- PROFILES (1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text,
  base_currency text not null default 'USD',
  theme         text not null default 'midnight',
  region        text not null default 'US',      -- US | UK | EU
  tier          license_tier not null default 'free',
  created_at    timestamptz not null default now()
);

-- Auto-create a profile row whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', new.email));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- ACCOUNTS
-- ----------------------------------------------------------------------------
create table if not exists public.accounts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  kind         account_kind not null,
  currency     text not null default 'USD',
  balance      numeric(18,2) not null default 0,
  institution  text,
  wrapper      text,                              -- roth_ira | isa | sipp | pea ...
  cost_basis   numeric(18,2),
  off_budget   boolean not null default false,
  color        text,
  archived     boolean not null default false,
  created_at   timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- CATEGORIES
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users(id) on delete cascade,
  name      text not null,
  "group"   category_group not null,
  icon      text,
  rollover  boolean not null default false
);

-- ----------------------------------------------------------------------------
-- TRANSACTIONS
-- ----------------------------------------------------------------------------
create table if not exists public.transactions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  account_id         uuid not null references public.accounts(id) on delete cascade,
  counter_account_id uuid references public.accounts(id) on delete set null,
  category_id        uuid references public.categories(id) on delete set null,
  type               transaction_type not null,
  amount             numeric(18,2) not null,       -- signed, native currency
  currency           text not null default 'USD',
  date               date not null default current_date,
  payee              text not null default '',
  memo               text,
  cleared            boolean not null default false,
  tax_amount         numeric(18,2),
  tax_rate_pct       numeric(6,3),
  split              jsonb,                          -- SplitAllocation[]
  auto_categorized   boolean not null default false,
  created_at         timestamptz not null default now()
);

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, date desc);
create index if not exists transactions_account_idx
  on public.transactions (account_id);

-- ----------------------------------------------------------------------------
-- BUDGET ENVELOPES (zero-based, one row per category per month)
-- ----------------------------------------------------------------------------
create table if not exists public.budget_envelopes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  month       text not null,                        -- 'YYYY-MM'
  assigned    numeric(18,2) not null default 0,
  activity    numeric(18,2) not null default 0,
  carryover   numeric(18,2) not null default 0,
  unique (user_id, category_id, month)
);

-- ----------------------------------------------------------------------------
-- DEBTS
-- ----------------------------------------------------------------------------
create table if not exists public.debts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  balance     numeric(18,2) not null,
  apr_pct     numeric(6,3) not null,
  min_payment numeric(18,2) not null,
  currency    text not null default 'USD'
);

-- ----------------------------------------------------------------------------
-- SINKING FUNDS
-- ----------------------------------------------------------------------------
create table if not exists public.sinking_funds (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  name                 text not null,
  target               numeric(18,2) not null,
  saved                numeric(18,2) not null default 0,
  currency             text not null default 'USD',
  target_date          date,
  monthly_contribution numeric(18,2)
);

-- ----------------------------------------------------------------------------
-- TAX PROFILES (US or EU/UK; region-specific columns are nullable)
-- ----------------------------------------------------------------------------
create table if not exists public.tax_profiles (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  region             text not null,                 -- US | UK | EU
  country            text,                          -- FR | DE | NL | IE | ES | UK
  filing_status      text,                          -- US only
  state              text,                          -- US only
  state_tax_rate_pct numeric(6,3),
  employment_type    text,                          -- w2 | 1099
  annual_gross       numeric(18,2) not null default 0,
  retirement_pct     numeric(6,3) default 0,        -- 401k / pension
  hsa_fsa_annual     numeric(18,2) default 0,
  pay_frequency      text not null default 'monthly',
  created_at         timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- HOUSEHOLD MEMBERSHIP (shared/joint mode)
-- A household is owned by `owner_id`; members are other auth users who
-- are granted read access to the owner's financial rows.
-- ----------------------------------------------------------------------------
create table if not exists public.household_members (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  member_id  uuid not null references auth.users(id) on delete cascade,
  share_pct  numeric(5,2) not null default 50,
  created_at timestamptz not null default now(),
  unique (owner_id, member_id)
);

-- ----------------------------------------------------------------------------
-- LICENSES (Pro key verification)
-- ----------------------------------------------------------------------------
create table if not exists public.licenses (
  key         text primary key,                     -- BPRO-XXXX-XXXX-XXXX
  holder      text,
  claimed_by  uuid references auth.users(id) on delete set null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
alter table public.profiles          enable row level security;
alter table public.accounts          enable row level security;
alter table public.categories        enable row level security;
alter table public.transactions      enable row level security;
alter table public.budget_envelopes  enable row level security;
alter table public.debts             enable row level security;
alter table public.sinking_funds     enable row level security;
alter table public.tax_profiles      enable row level security;
alter table public.household_members enable row level security;
alter table public.licenses          enable row level security;

-- Helper: is `target_user` visible to the current user?
-- True when it's the user themselves OR the user is an accepted household member.
create or replace function public.can_view_user(target_user uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select
    target_user = (select auth.uid())
    or exists (
      select 1 from public.household_members hm
      where hm.owner_id = target_user
        and hm.member_id = (select auth.uid())
    );
$$;

-- ---- profiles ----
create policy "profiles_select_own" on public.profiles
  for select using (id = (select auth.uid()));
create policy "profiles_update_own" on public.profiles
  for update using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---- Generic owner policies via a DO loop over user-owned tables ----
do $$
declare t text;
begin
  foreach t in array array[
    'accounts','categories','transactions','budget_envelopes',
    'debts','sinking_funds','tax_profiles'
  ]
  loop
    -- SELECT: owner or household member (read-only sharing)
    execute format($p$
      create policy %I on public.%I
      for select using (public.can_view_user(user_id));
    $p$, t || '_select', t);

    -- INSERT: only for yourself
    execute format($p$
      create policy %I on public.%I
      for insert with check (user_id = (select auth.uid()));
    $p$, t || '_insert', t);

    -- UPDATE: only your own rows
    execute format($p$
      create policy %I on public.%I
      for update using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
    $p$, t || '_update', t);

    -- DELETE: only your own rows
    execute format($p$
      create policy %I on public.%I
      for delete using (user_id = (select auth.uid()));
    $p$, t || '_delete', t);
  end loop;
end $$;

-- ---- household_members ----
create policy "household_select" on public.household_members
  for select using (
    owner_id = (select auth.uid()) or member_id = (select auth.uid())
  );
create policy "household_insert" on public.household_members
  for insert with check (owner_id = (select auth.uid()));
create policy "household_delete" on public.household_members
  for delete using (owner_id = (select auth.uid()));

-- ---- licenses ----
-- Users may read only a license row that they have claimed.
create policy "licenses_select_claimed" on public.licenses
  for select using (claimed_by = (select auth.uid()));

-- ============================================================================
-- LICENSE VERIFICATION RPC
-- Called by the client (lib/supabase.ts). SECURITY DEFINER so it can read
-- the licenses table under RLS, claim an unclaimed key for the caller, and
-- flip the profile tier to 'pro'. Returns { valid, holder }.
-- ============================================================================
create or replace function public.verify_license(p_key text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.licenses;
begin
  if v_uid is null then
    return jsonb_build_object('valid', false, 'reason', 'not_authenticated');
  end if;

  select * into v_row from public.licenses
    where key = upper(p_key) and active = true
    for update;

  if not found then
    return jsonb_build_object('valid', false, 'reason', 'not_found');
  end if;

  -- Claim if unclaimed; reject if claimed by someone else.
  if v_row.claimed_by is not null and v_row.claimed_by <> v_uid then
    return jsonb_build_object('valid', false, 'reason', 'already_claimed');
  end if;

  update public.licenses set claimed_by = v_uid where key = v_row.key;
  update public.profiles  set tier = 'pro' where id = v_uid;

  return jsonb_build_object('valid', true, 'holder', v_row.holder);
end;
$$;

grant execute on function public.verify_license(text) to authenticated;

-- ============================================================================
-- SEED (optional): a couple of demo Pro keys.
-- Checksum of BPRO-DEMO-2024-PROX also passes the offline sandbox check.
-- ============================================================================
insert into public.licenses (key, holder) values
  ('BPRO-DEMO-2024-PROX', 'Demo User'),
  ('BPRO-TEAM-0000-0007', 'Team Seat')
on conflict (key) do nothing;
