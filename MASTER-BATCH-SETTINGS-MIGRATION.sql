-- ============================================================================
-- VYBORA MASTER BATCH — SECURE USER SETTINGS & DEVICE METADATA MIGRATION
-- ============================================================================
-- Safe, additive, idempotent SQL migration for the existing Supabase project.
-- Security hardened:
--   * Strictly validates JSONB settings payload (object only, size & type checks).
--   * Reset affects ONLY the caller's vy_user_settings row (never posts/profiles).
--   * vy_user_sessions stores client device metadata ONLY; actual JWT session
--     revocation must be performed via Supabase Auth /auth/v1/logout?scope=others.
--   * Does NOT drop tables, reset data, or weaken RLS policies.
-- Run in Supabase Dashboard -> SQL Editor AFTER BATCH-5-SUPABASE-MULTIACCOUNT.sql.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. User Settings JSONB Store (per-user preferences across all 12 categories)
-- ----------------------------------------------------------------------------
create table if not exists public.vy_user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint chk_vy_user_settings_is_object check (jsonb_typeof(settings) = 'object')
);

alter table public.vy_user_settings enable row level security;

drop policy if exists "Users manage their own settings" on public.vy_user_settings;
create policy "Users manage their own settings"
  on public.vy_user_settings
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and jsonb_typeof(settings) = 'object');

-- ----------------------------------------------------------------------------
-- 2. Device Metadata Log (Informational Only — NOT JWT Session Revocation)
--    Actual session revocation uses Supabase Auth /auth/v1/logout?scope=others.
-- ----------------------------------------------------------------------------
create table if not exists public.vy_user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null,
  device_label text,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint uq_vy_user_sessions_user_device unique (user_id, device_id)
);

create index if not exists idx_vy_user_sessions_user
  on public.vy_user_sessions (user_id, last_active_at desc);

alter table public.vy_user_sessions enable row level security;

drop policy if exists "Users manage their own sessions" on public.vy_user_sessions;
create policy "Users manage their own sessions"
  on public.vy_user_sessions
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. Secure RPCs for Settings Load, Validated Merge-Save, and Safe Reset
-- ----------------------------------------------------------------------------
create or replace function public.vybora_get_my_settings()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_settings jsonb;
begin
  if v_uid is null then
    return '{}'::jsonb;
  end if;
  select settings into v_settings
    from public.vy_user_settings
   where user_id = v_uid;
  return coalesce(v_settings, '{}'::jsonb);
end;
$$;

revoke all on function public.vybora_get_my_settings() from public, anon;
grant execute on function public.vybora_get_my_settings() to authenticated;

create or replace function public.vybora_save_my_settings(p_settings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_merged jsonb;
  v_key text;
  v_val jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_settings is null or jsonb_typeof(p_settings) <> 'object' then
    raise exception 'Invalid settings payload: expected JSON object';
  end if;

  if octet_length(p_settings::text) > 32768 then
    raise exception 'Settings payload exceeds maximum allowed size (32KB)';
  end if;

  -- Reject nested objects/arrays to keep preferences flat, safe primitives.
  for v_key, v_val in select key, value from jsonb_each(p_settings) loop
    if length(v_key) > 64 then
      raise exception 'Invalid setting key length: %', v_key;
    end if;
    if jsonb_typeof(v_val) not in ('string', 'number', 'boolean', 'null') then
      raise exception 'Invalid value type for setting %: expected scalar', v_key;
    end if;
    if jsonb_typeof(v_val) = 'string' and length(v_val #>> '{}') > 1000 then
      raise exception 'Setting % value exceeds 1000 characters', v_key;
    end if;
  end loop;

  insert into public.vy_user_settings (user_id, settings, updated_at)
  values (v_uid, p_settings, now())
  on conflict (user_id) do update
    set settings = coalesce(public.vy_user_settings.settings, '{}'::jsonb) || excluded.settings,
        updated_at = now()
  returning settings into v_merged;

  return coalesce(v_merged, '{}'::jsonb);
end;
$$;

revoke all on function public.vybora_save_my_settings(jsonb) from public, anon;
grant execute on function public.vybora_save_my_settings(jsonb) to authenticated;

create or replace function public.vybora_reset_my_settings(p_keys text[] default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cur jsonb;
  v_key text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  -- Reset affects ONLY the caller's vy_user_settings row; never touches posts,
  -- messages, friends, or profile identity data.
  if p_keys is null or array_length(p_keys, 1) is null then
    insert into public.vy_user_settings (user_id, settings, updated_at)
    values (v_uid, '{}'::jsonb, now())
    on conflict (user_id) do update
      set settings = '{}'::jsonb,
          updated_at = now();
    return '{}'::jsonb;
  end if;

  select coalesce(settings, '{}'::jsonb) into v_cur
    from public.vy_user_settings
   where user_id = v_uid;
  v_cur := coalesce(v_cur, '{}'::jsonb);

  foreach v_key in array p_keys loop
    v_cur := v_cur - v_key;
  end loop;

  insert into public.vy_user_settings (user_id, settings, updated_at)
  values (v_uid, v_cur, now())
  on conflict (user_id) do update
    set settings = v_cur,
        updated_at = now();

  return v_cur;
end;
$$;

revoke all on function public.vybora_reset_my_settings(text[]) from public, anon;
grant execute on function public.vybora_reset_my_settings(text[]) to authenticated;

commit;
