-- ============================================================
-- VYBORA — BATCH 2 MIGRATION
-- Safe, idempotent Supabase / PostgreSQL migration for:
--   1. Storage bucket `media` & owner-scoped RLS policies
--   2. `profiles` avatar_url / cover_url / insert-own RLS safety
--   3. `vy_call_signals` WebRTC call signaling table, FKs,
--      indexes, participant-only RLS, Realtime & expired cleanup
--   4. `notifications.actor_id` for real user avatars in alerts
-- ============================================================
-- Safe to run repeatedly on existing production data.
-- Never drops tables or resets existing data.
-- ============================================================

-- ============================================================
-- 1. Storage bucket `media` & RLS policies
-- ============================================================
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values (
    'media',
    'media',
    true,
    104857600, -- 100 MB (matches client uploadMedia max)
    array[
      'image/jpeg','image/png','image/webp','image/gif','image/avif','image/heic','image/heif',
      'video/mp4','video/webm','video/quicktime',
      'audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav',
      'application/pdf','application/octet-stream'
    ]
  )
  on conflict (id) do update
    set public = true,
        file_size_limit = coalesce(storage.buckets.file_size_limit, 104857600);
exception when insufficient_privilege or undefined_table then
  raise notice 'Skipping storage.buckets upsert (insufficient privileges or table unavailable).';
end $$;

do $$
begin
  -- Public read access for public media URLs (/storage/v1/object/public/media/...)
  drop policy if exists vy_media_public_select on storage.objects;
  create policy vy_media_public_select on storage.objects
    for select to public
    using (bucket_id = 'media');

  -- Authenticated users may upload only inside their own `<auth.uid()>/...` folder
  drop policy if exists vy_media_auth_insert_own on storage.objects;
  create policy vy_media_auth_insert_own on storage.objects
    for insert to authenticated
    with check (
      bucket_id = 'media'
      and (storage.foldername(name))[1] = auth.uid()::text
    );

  -- Authenticated users may update/delete only their own files
  drop policy if exists vy_media_auth_update_own on storage.objects;
  create policy vy_media_auth_update_own on storage.objects
    for update to authenticated
    using (
      bucket_id = 'media'
      and (storage.foldername(name))[1] = auth.uid()::text
    )
    with check (
      bucket_id = 'media'
      and (storage.foldername(name))[1] = auth.uid()::text
    );

  drop policy if exists vy_media_auth_delete_own on storage.objects;
  create policy vy_media_auth_delete_own on storage.objects
    for delete to authenticated
    using (
      bucket_id = 'media'
      and (storage.foldername(name))[1] = auth.uid()::text
    );
exception when insufficient_privilege or undefined_table then
  raise notice 'Skipping storage.objects policies (run as project owner in Supabase Dashboard SQL Editor).';
end $$;


-- ============================================================
-- 2. Profiles — avatar_url, cover_url & RLS completeness
-- ============================================================
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists cover_url text;
alter table public.profiles add column if not exists full_name text;

grant select, insert, update on public.profiles to authenticated;

alter table public.profiles enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (true);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);


-- ============================================================
-- 3. Notifications — optional actor_id for sender avatars
-- ============================================================
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'notifications'
  ) then
    alter table public.notifications
      add column if not exists actor_id uuid references auth.users (id) on delete set null;
    create index if not exists idx_notifications_recipient_created
      on public.notifications (recipient_id, created_at desc);
    grant select, insert, update on public.notifications to authenticated;
  end if;
end $$;


-- ============================================================
-- 4. vy_call_signals — WebRTC voice/video call signaling
-- ============================================================
create table if not exists public.vy_call_signals (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid,
  caller_id       uuid not null references auth.users (id) on delete cascade,
  receiver_id     uuid references auth.users (id) on delete cascade,
  kind            text not null default 'audio',    -- audio | video
  status          text not null default 'ringing',  -- ringing | active | ended | rejected | missed
  offer           text,
  answer          text,
  caller_ice      text,
  callee_ice      text,
  ended_by        uuid references auth.users (id) on delete set null,
  ended_at        timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Safely add any missing columns if the table already existed from an earlier migration
alter table public.vy_call_signals add column if not exists conversation_id uuid;
alter table public.vy_call_signals add column if not exists receiver_id     uuid references auth.users (id) on delete cascade;
alter table public.vy_call_signals add column if not exists kind            text not null default 'audio';
alter table public.vy_call_signals add column if not exists status          text not null default 'ringing';
alter table public.vy_call_signals add column if not exists offer           text;
alter table public.vy_call_signals add column if not exists answer          text;
alter table public.vy_call_signals add column if not exists caller_ice      text;
alter table public.vy_call_signals add column if not exists callee_ice      text;
alter table public.vy_call_signals add column if not exists ended_by        uuid references auth.users (id) on delete set null;
alter table public.vy_call_signals add column if not exists ended_at        timestamptz;
alter table public.vy_call_signals add column if not exists created_at      timestamptz not null default now();
alter table public.vy_call_signals add column if not exists updated_at      timestamptz not null default now();

-- Foreign key to public.conversations(id) when conversations exists and has no orphan rows
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'conversations'
  ) and not exists (
    select 1 from pg_constraint where conname = 'vy_call_signals_conversation_id_fkey'
  ) then
    begin
      alter table public.vy_call_signals
        add constraint vy_call_signals_conversation_id_fkey
        foreign key (conversation_id) references public.conversations (id) on delete cascade;
    exception when others then
      raise notice 'Could not add vy_call_signals_conversation_id_fkey: %', sqlerrm;
    end;
  end if;
end $$;

-- Indexes for fast participant & ringing lookup
create index if not exists idx_vy_call_signals_conversation_id
  on public.vy_call_signals (conversation_id);
create index if not exists idx_vy_call_signals_caller_id
  on public.vy_call_signals (caller_id);
create index if not exists idx_vy_call_signals_receiver_id
  on public.vy_call_signals (receiver_id);
create index if not exists idx_vy_call_signals_status_created
  on public.vy_call_signals (status, created_at desc);

-- Auto-update updated_at timestamp
create or replace function public.vy_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_vy_call_signals_updated_at on public.vy_call_signals;
create trigger trg_vy_call_signals_updated_at
  before update on public.vy_call_signals
  for each row
  execute function public.vy_touch_updated_at();

-- Privileges & Strict Participant-Only Row Level Security
revoke all on public.vy_call_signals from anon;
grant select, insert, update, delete on public.vy_call_signals to authenticated;

alter table public.vy_call_signals enable row level security;

drop policy if exists vy_call_signals_select on public.vy_call_signals;
create policy vy_call_signals_select on public.vy_call_signals
  for select to authenticated
  using (
    auth.uid() = caller_id
    or auth.uid() = receiver_id
    or (
      conversation_id is not null
      and exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = vy_call_signals.conversation_id
          and cm.user_id = auth.uid()
      )
    )
  );

drop policy if exists vy_call_signals_insert on public.vy_call_signals;
create policy vy_call_signals_insert on public.vy_call_signals
  for insert to authenticated
  with check (
    auth.uid() = caller_id
    and (
      conversation_id is null
      or exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = vy_call_signals.conversation_id
          and cm.user_id = auth.uid()
      )
    )
  );

drop policy if exists vy_call_signals_update on public.vy_call_signals;
create policy vy_call_signals_update on public.vy_call_signals
  for update to authenticated
  using (
    auth.uid() = caller_id
    or auth.uid() = receiver_id
    or (
      conversation_id is not null
      and exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = vy_call_signals.conversation_id
          and cm.user_id = auth.uid()
      )
    )
  )
  with check (
    auth.uid() = caller_id
    or auth.uid() = receiver_id
    or (
      conversation_id is not null
      and exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = vy_call_signals.conversation_id
          and cm.user_id = auth.uid()
      )
    )
  );

drop policy if exists vy_call_signals_delete on public.vy_call_signals;
create policy vy_call_signals_delete on public.vy_call_signals
  for delete to authenticated
  using (
    auth.uid() = caller_id
    or auth.uid() = receiver_id
    or (
      conversation_id is not null
      and exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = vy_call_signals.conversation_id
          and cm.user_id = auth.uid()
      )
    )
  );

-- Realtime publication for vy_call_signals (instant offer/answer/ICE delivery)
alter table public.vy_call_signals replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'vy_call_signals'
     ) then
    alter publication supabase_realtime add table public.vy_call_signals;
  end if;
end $$;

-- Cleanup helper for expired/finished signaling records
create or replace function public.vy_cleanup_expired_call_signals()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer := 0;
begin
  delete from public.vy_call_signals
   where (status in ('ended', 'rejected', 'missed') and updated_at < now() - interval '1 hour')
      or (status = 'ringing' and created_at < now() - interval '10 minutes')
      or (created_at < now() - interval '24 hours');
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.vy_cleanup_expired_call_signals() from public;
grant execute on function public.vy_cleanup_expired_call_signals() to authenticated;

-- Optional pg_cron schedule if pg_cron is enabled on the project
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'vybora_cleanup_call_signals',
      '*/15 * * * *',
      $cron$select public.vy_cleanup_expired_call_signals();$cron$
    );
  end if;
exception when others then
  null;
end $$;

-- ============================================================
-- END OF VYBORA-BATCH2-MIGRATION.sql
-- ============================================================
