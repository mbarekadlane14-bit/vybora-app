-- ============================================================================
-- VYBORA BATCH 5 — MULTI-ACCOUNT (UP TO 3 ACCOUNTS PER VERIFIED EMAIL),
-- PASSWORD RECOVERY LOOKUP, AND DEVICE SAVED-ACCOUNT METADATA MIGRATION
-- ============================================================================
-- Safe, additive, idempotent SQL migration for the existing Supabase project.
-- Do NOT reset or delete any existing tables, users, or application data.
-- Run this script in Supabase Dashboard -> SQL Editor.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Helper: Normalize base_email (strip +acc2 / +acc3 suffix, lowercase)
-- ----------------------------------------------------------------------------
create or replace function public.vy_normalize_base_email(p_email text)
returns text
language plpgsql
immutable
as $$
declare
  v_clean text;
  v_at int;
  v_local text;
  v_domain text;
begin
  v_clean := lower(btrim(coalesce(p_email, '')));
  if v_clean = '' then
    return '';
  end if;
  v_at := position('@' in v_clean);
  if v_at <= 1 then
    return v_clean;
  end if;
  v_local := substring(v_clean from 1 for v_at - 1);
  v_domain := substring(v_clean from v_at);
  v_local := regexp_replace(v_local, '\+acc\d+$', '', 'i');
  return v_local || v_domain;
end;
$$;

-- Helper: Mask email for privacy in UI (e.g. a***@gmail.com)
create or replace function public.vy_mask_email(p_email text)
returns text
language plpgsql
immutable
as $$
declare
  v_clean text := public.vy_normalize_base_email(p_email);
  v_at int;
  v_local text;
  v_domain text;
  v_stars int;
begin
  if v_clean = '' then
    return '';
  end if;
  v_at := position('@' in v_clean);
  if v_at <= 1 then
    return left(v_clean, 1) || '***';
  end if;
  v_local := substring(v_clean from 1 for v_at - 1);
  v_domain := substring(v_clean from v_at);
  v_stars := greatest(1, least(4, length(v_local) - 1));
  return left(v_local, 1) || repeat('*', v_stars) || v_domain;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Additive columns & indexes on public.profiles
-- ----------------------------------------------------------------------------
alter table public.profiles add column if not exists base_email text;
alter table public.profiles add column if not exists account_slot smallint;

create index if not exists idx_profiles_base_email
  on public.profiles (lower(base_email));

create index if not exists idx_profiles_username_ci
  on public.profiles (lower(username));

-- Enforce unique non-empty usernames when existing data has no duplicates.
do $$
begin
  if not exists (
    select 1 from pg_indexes
     where schemaname = 'public' and indexname = 'ux_profiles_username_ci'
  ) then
    begin
      execute 'create unique index ux_profiles_username_ci on public.profiles (lower(username)) where username is not null and btrim(username) <> ''''';
    exception when unique_violation then
      raise notice 'Skipped ux_profiles_username_ci due to existing duplicate usernames; non-unique idx_profiles_username_ci remains active.';
    end;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. Multi-Account Identity Table (up to 3 accounts per verified base_email)
-- ----------------------------------------------------------------------------
create table if not exists public.vy_email_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  base_email text not null,
  auth_email text not null,
  slot_number smallint not null check (slot_number between 1 and 3),
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_vy_email_accounts_base_slot unique (base_email, slot_number),
  constraint uq_vy_email_accounts_auth_email unique (auth_email)
);

create index if not exists idx_vy_email_accounts_base_email
  on public.vy_email_accounts (lower(base_email));

create index if not exists idx_vy_email_accounts_auth_email
  on public.vy_email_accounts (lower(auth_email));

alter table public.vy_email_accounts enable row level security;

-- Helper: returns the caller's base_email only when their email is confirmed.
create or replace function public.vy_current_user_base_email()
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select ea.base_email
    from public.vy_email_accounts ea
    join auth.users u on u.id = ea.user_id
   where ea.user_id = auth.uid()
     and u.email_confirmed_at is not null
   limit 1;
$$;

revoke all on function public.vy_current_user_base_email() from public;
grant execute on function public.vy_current_user_base_email() to authenticated;

drop policy if exists "Users can view their own or linked email accounts" on public.vy_email_accounts;
create policy "Users can view their own or linked email accounts"
  on public.vy_email_accounts
  for select
  to authenticated
  using (
    auth.uid() = user_id
    or lower(base_email) = lower(coalesce(public.vy_current_user_base_email(), ''))
  );

-- ----------------------------------------------------------------------------
-- 4. Device Saved Accounts Metadata Table (never stores passwords or tokens)
-- ----------------------------------------------------------------------------
create table if not exists public.vy_device_saved_accounts (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  base_email text not null,
  remember_enabled boolean not null default true,
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint uq_vy_device_saved_account unique (device_id, user_id)
);

create index if not exists idx_vy_device_saved_accounts_user
  on public.vy_device_saved_accounts (user_id, device_id);

alter table public.vy_device_saved_accounts enable row level security;

drop policy if exists "Users manage their own saved device metadata" on public.vy_device_saved_accounts;
create policy "Users manage their own saved device metadata"
  on public.vy_device_saved_accounts
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. Backfill existing auth.users & profiles into vy_email_accounts
-- ----------------------------------------------------------------------------
do $$
declare
  r record;
  v_base text;
  v_auth text;
  v_slot smallint;
  v_verified boolean;
begin
  for r in
    select
      u.id as user_id,
      lower(btrim(coalesce(u.email, ''))) as auth_email,
      u.email_confirmed_at is not null as is_verified,
      nullif(lower(btrim(coalesce(p.base_email, u.raw_user_meta_data->>'base_email', ''))), '') as meta_base
    from auth.users u
    left join public.profiles p on p.id = u.id
    where coalesce(u.email, '') <> ''
    order by u.created_at asc
  loop
    v_auth := r.auth_email;
    v_base := coalesce(r.meta_base, public.vy_normalize_base_email(v_auth));
    v_verified := r.is_verified;

    if v_auth ~* '\+acc2@' then
      v_slot := 2;
    elsif v_auth ~* '\+acc3@' then
      v_slot := 3;
    else
      v_slot := 1;
    end if;

    -- If slot is already taken by another legacy user, find next free slot 1..3.
    if exists (
      select 1 from public.vy_email_accounts
       where lower(base_email) = lower(v_base)
         and slot_number = v_slot
         and user_id <> r.user_id
    ) then
      select s into v_slot
        from generate_series(1, 3) as s
       where not exists (
         select 1 from public.vy_email_accounts
          where lower(base_email) = lower(v_base)
            and slot_number = s
       )
       limit 1;
    end if;

    if v_slot is not null then
      insert into public.vy_email_accounts (user_id, base_email, auth_email, slot_number, is_verified)
      values (r.user_id, v_base, v_auth, v_slot, v_verified)
      on conflict (user_id) do update
        set base_email = excluded.base_email,
            auth_email = excluded.auth_email,
            is_verified = excluded.is_verified,
            updated_at = now();

      update public.profiles
         set base_email = coalesce(nullif(base_email, ''), v_base),
             account_slot = coalesce(account_slot, v_slot)
       where id = r.user_id;
    end if;
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 6. Trigger: Sync new signups / email confirmations & enforce max 3 accounts
-- ----------------------------------------------------------------------------
create or replace function public.vy_sync_email_account_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_auth text;
  v_base text;
  v_slot smallint;
  v_verified boolean;
begin
  v_auth := lower(btrim(coalesce(new.email, '')));
  if v_auth = '' then
    return new;
  end if;

  v_base := coalesce(
    nullif(lower(btrim(coalesce(new.raw_user_meta_data->>'base_email', ''))), ''),
    public.vy_normalize_base_email(v_auth)
  );
  v_verified := (new.email_confirmed_at is not null);

  select slot_number into v_slot
    from public.vy_email_accounts
   where user_id = new.id;

  if v_slot is null then
    if v_auth ~* '\+acc2@' then
      v_slot := 2;
    elsif v_auth ~* '\+acc3@' then
      v_slot := 3;
    else
      v_slot := 1;
    end if;

    if exists (
      select 1 from public.vy_email_accounts
       where lower(base_email) = lower(v_base)
         and slot_number = v_slot
         and user_id <> new.id
    ) then
      select s into v_slot
        from generate_series(1, 3) as s
       where not exists (
         select 1 from public.vy_email_accounts
          where lower(base_email) = lower(v_base)
            and slot_number = s
       )
       limit 1;
    end if;

    if v_slot is null then
      raise exception 'Maximum of 3 accounts per email address (%) reached.', v_base;
    end if;
  end if;

  insert into public.vy_email_accounts (user_id, base_email, auth_email, slot_number, is_verified)
  values (new.id, v_base, v_auth, v_slot, v_verified)
  on conflict (user_id) do update
    set base_email = excluded.base_email,
        auth_email = excluded.auth_email,
        is_verified = excluded.is_verified,
        updated_at = now();

  update public.profiles
     set base_email = coalesce(nullif(base_email, ''), v_base),
         account_slot = coalesce(account_slot, v_slot)
   where id = new.id;

  return new;
end;
$$;

drop trigger if exists trg_vy_sync_email_account_from_auth on auth.users;
create trigger trg_vy_sync_email_account_from_auth
  after insert or update of email, email_confirmed_at, raw_user_meta_data
  on auth.users
  for each row
  execute function public.vy_sync_email_account_from_auth();

-- Keep profiles.base_email normalized on insert/update
create or replace function public.vy_sync_profile_base_email()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_auth_email text;
begin
  if new.base_email is null or btrim(new.base_email) = '' then
    select lower(u.email) into v_auth_email from auth.users u where u.id = new.id;
    new.base_email := public.vy_normalize_base_email(v_auth_email);
  else
    new.base_email := public.vy_normalize_base_email(new.base_email);
  end if;

  if new.account_slot is null then
    select slot_number into new.account_slot
      from public.vy_email_accounts
     where user_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_vy_sync_profile_base_email on public.profiles;
create trigger trg_vy_sync_profile_base_email
  before insert or update on public.profiles
  for each row
  execute function public.vy_sync_profile_base_email();

-- ----------------------------------------------------------------------------
-- 7. RPCs: Password Recovery, Login Candidates, Slot Check, Account Switcher
-- ----------------------------------------------------------------------------

-- 7a. Updated username -> auth_email lookup (fixes Account 2 & 3 recovery!)
create or replace function public.vybora_email_by_username(p_username text)
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean text;
  v_email text;
begin
  v_clean := ltrim(btrim(coalesce(p_username, '')), '@');
  if v_clean = '' then
    return null;
  end if;
  select u.email
    into v_email
    from public.profiles p
    join auth.users u on u.id = p.id
   where lower(p.username) = lower(v_clean)
   limit 1;
  return v_email;
end;
$$;

revoke all on function public.vybora_email_by_username(text) from public;
grant execute on function public.vybora_email_by_username(text) to anon, authenticated;

-- 7b. Lookup accounts for Forgot Password (supports email OR @username, returns 1..3 matching accounts)
create or replace function public.vybora_lookup_recovery_accounts(p_identifier text)
returns table (
  user_id uuid,
  auth_email text,
  masked_email text,
  username text,
  full_name text,
  avatar_url text,
  slot_number smallint
)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_raw text := btrim(coalesce(p_identifier, ''));
  v_base text;
  v_clean_user text;
begin
  if v_raw = '' then
    return;
  end if;

  if position('@' in v_raw) > 1 then
    v_base := public.vy_normalize_base_email(v_raw);
    return query
      select
        u.id as user_id,
        lower(u.email) as auth_email,
        public.vy_mask_email(coalesce(ea.base_email, u.email)) as masked_email,
        p.username,
        coalesce(nullif(p.full_name, ''), p.username, split_part(v_base, '@', 1)) as full_name,
        p.avatar_url,
        coalesce(ea.slot_number, p.account_slot, 1::smallint) as slot_number
      from auth.users u
      left join public.vy_email_accounts ea on ea.user_id = u.id
      left join public.profiles p on p.id = u.id
      where lower(u.email) = lower(v_raw)
         or lower(coalesce(ea.base_email, public.vy_normalize_base_email(u.email))) = v_base
      order by coalesce(ea.slot_number, p.account_slot, 1) asc, u.created_at asc
      limit 3;
  else
    v_clean_user := ltrim(v_raw, '@');
    return query
      select
        u.id as user_id,
        lower(u.email) as auth_email,
        public.vy_mask_email(coalesce(ea.base_email, u.email)) as masked_email,
        p.username,
        coalesce(nullif(p.full_name, ''), p.username, 'VYBORA User') as full_name,
        p.avatar_url,
        coalesce(ea.slot_number, p.account_slot, 1::smallint) as slot_number
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.vy_email_accounts ea on ea.user_id = u.id
      where lower(p.username) = lower(v_clean_user)
      limit 1;
  end if;
end;
$$;

revoke all on function public.vybora_lookup_recovery_accounts(text) from public;
grant execute on function public.vybora_lookup_recovery_accounts(text) to anon, authenticated;

-- 7c. Resolve login candidates (supports Email OR @username + up to 3 accounts)
create or replace function public.vybora_resolve_login_candidates(p_identifier text)
returns table (
  user_id uuid,
  auth_email text,
  base_email text,
  username text,
  full_name text,
  avatar_url text,
  slot_number smallint
)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_raw text := btrim(coalesce(p_identifier, ''));
  v_base text;
  v_clean_user text;
begin
  if v_raw = '' then
    return;
  end if;

  if position('@' in v_raw) > 1 then
    v_base := public.vy_normalize_base_email(v_raw);
    return query
      select
        u.id as user_id,
        lower(u.email) as auth_email,
        coalesce(ea.base_email, v_base) as base_email,
        p.username,
        coalesce(nullif(p.full_name, ''), p.username, split_part(v_base, '@', 1)) as full_name,
        p.avatar_url,
        coalesce(ea.slot_number, p.account_slot, 1::smallint) as slot_number
      from auth.users u
      left join public.vy_email_accounts ea on ea.user_id = u.id
      left join public.profiles p on p.id = u.id
      where lower(u.email) = lower(v_raw)
         or lower(coalesce(ea.base_email, public.vy_normalize_base_email(u.email))) = v_base
      order by coalesce(ea.slot_number, p.account_slot, 1) asc, u.created_at asc
      limit 3;
  else
    v_clean_user := ltrim(v_raw, '@');
    return query
      select
        u.id as user_id,
        lower(u.email) as auth_email,
        coalesce(ea.base_email, public.vy_normalize_base_email(u.email)) as base_email,
        p.username,
        coalesce(nullif(p.full_name, ''), p.username, 'VYBORA User') as full_name,
        p.avatar_url,
        coalesce(ea.slot_number, p.account_slot, 1::smallint) as slot_number
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.vy_email_accounts ea on ea.user_id = u.id
      where lower(p.username) = lower(v_clean_user)
      limit 1;
  end if;
end;
$$;

revoke all on function public.vybora_resolve_login_candidates(text) from public;
grant execute on function public.vybora_resolve_login_candidates(text) to anon, authenticated;

-- 7d. Check available account slots for an email (max 3 per base_email)
create or replace function public.vybora_check_email_slots(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_base text := public.vy_normalize_base_email(p_email);
  v_at int;
  v_local text;
  v_domain text;
  v_used int := 0;
  v_next_slot int := null;
  v_next_alias text := null;
begin
  if v_base = '' or position('@' in v_base) <= 1 then
    return jsonb_build_object('valid', false, 'can_create', false, 'used_count', 0, 'max_slots', 3);
  end if;

  v_at := position('@' in v_base);
  v_local := substring(v_base from 1 for v_at - 1);
  v_domain := substring(v_base from v_at);

  select count(*)
    into v_used
    from auth.users u
    left join public.vy_email_accounts ea on ea.user_id = u.id
   where lower(coalesce(ea.base_email, public.vy_normalize_base_email(u.email))) = v_base;

  if not exists (select 1 from auth.users u where lower(u.email) = v_base) then
    v_next_slot := 1;
    v_next_alias := v_base;
  elsif not exists (select 1 from auth.users u where lower(u.email) = v_local || '+acc2' || v_domain) then
    v_next_slot := 2;
    v_next_alias := v_local || '+acc2' || v_domain;
  elsif not exists (select 1 from auth.users u where lower(u.email) = v_local || '+acc3' || v_domain) then
    v_next_slot := 3;
    v_next_alias := v_local || '+acc3' || v_domain;
  end if;

  return jsonb_build_object(
    'valid', true,
    'base_email', v_base,
    'used_count', least(v_used, 3),
    'max_slots', 3,
    'next_slot', v_next_slot,
    'next_auth_email', v_next_alias,
    'can_create', (v_used < 3 and v_next_alias is not null)
  );
end;
$$;

revoke all on function public.vybora_check_email_slots(text) from public;
grant execute on function public.vybora_check_email_slots(text) to anon, authenticated;

-- 7e. Get all linked accounts sharing the current user's verified base_email
create or replace function public.vybora_my_linked_accounts()
returns table (
  user_id uuid,
  auth_email text,
  base_email text,
  slot_number smallint,
  username text,
  full_name text,
  avatar_url text,
  is_verified boolean
)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_base text;
begin
  if auth.uid() is null then
    return;
  end if;

  select coalesce(ea.base_email, public.vy_normalize_base_email(u.email))
    into v_base
    from auth.users u
    left join public.vy_email_accounts ea on ea.user_id = u.id
   where u.id = auth.uid();

  if v_base is null or v_base = '' then
    return;
  end if;

  return query
    select
      u.id as user_id,
      lower(u.email) as auth_email,
      coalesce(ea.base_email, v_base) as base_email,
      coalesce(ea.slot_number, p.account_slot, 1::smallint) as slot_number,
      p.username,
      coalesce(nullif(p.full_name, ''), p.username, split_part(v_base, '@', 1)) as full_name,
      p.avatar_url,
      (u.email_confirmed_at is not null) as is_verified
    from auth.users u
    left join public.vy_email_accounts ea on ea.user_id = u.id
    left join public.profiles p on p.id = u.id
    where lower(coalesce(ea.base_email, public.vy_normalize_base_email(u.email))) = lower(v_base)
    order by coalesce(ea.slot_number, p.account_slot, 1) asc, u.created_at asc
    limit 3;
end;
$$;

revoke all on function public.vybora_my_linked_accounts() from public;
grant execute on function public.vybora_my_linked_accounts() to authenticated;

-- 7f. Device saved-account metadata sync (never deletes actual account)
create or replace function public.vybora_upsert_device_saved_account(
  p_device_id text,
  p_remember_enabled boolean default true
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_base text;
begin
  if v_uid is null or btrim(coalesce(p_device_id, '')) = '' then
    return;
  end if;
  select coalesce(ea.base_email, public.vy_normalize_base_email(u.email))
    into v_base
    from auth.users u
    left join public.vy_email_accounts ea on ea.user_id = u.id
   where u.id = v_uid;

  insert into public.vy_device_saved_accounts (device_id, user_id, base_email, remember_enabled, last_used_at)
  values (btrim(p_device_id), v_uid, coalesce(v_base, ''), coalesce(p_remember_enabled, true), now())
  on conflict (device_id, user_id) do update
    set remember_enabled = excluded.remember_enabled,
        last_used_at = now();
end;
$$;

revoke all on function public.vybora_upsert_device_saved_account(text, boolean) from public;
grant execute on function public.vybora_upsert_device_saved_account(text, boolean) to authenticated;

create or replace function public.vybora_remove_device_saved_account(
  p_device_id text,
  p_user_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or btrim(coalesce(p_device_id, '')) = '' then
    return;
  end if;
  delete from public.vy_device_saved_accounts
   where device_id = btrim(p_device_id)
     and user_id = coalesce(p_user_id, v_uid)
     and user_id = v_uid;
end;
$$;

revoke all on function public.vybora_remove_device_saved_account(text, uuid) from public;
grant execute on function public.vybora_remove_device_saved_account(text, uuid) to authenticated;

commit;
