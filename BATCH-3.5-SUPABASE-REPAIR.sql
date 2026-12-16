-- ============================================================================
-- VYBORA — BATCH 3.5 SUPABASE DATABASE AUDIT & SAFE REPAIR MIGRATION
-- ============================================================================
-- Purpose : 100% non-destructive, idempotent repair migration addressing all
--           verified schema, FK, index, RLS, storage, RPC, and Realtime gaps
--           between the VYBORA client codebase and VYBORA-FINAL-UPDATES.sql.
--
-- Safety guarantees:
--   * Never drops, truncates, resets, or recreates existing tables.
--   * Never deletes or overwrites existing user data.
--   * Never weakens RLS security policies.
--   * Safe to run repeatedly in Supabase Dashboard -> SQL Editor.
--
-- Recommended pre-flight step:
--   Take a Supabase Dashboard backup / snapshot before executing, or run the
--   read-only inspection queries in Section 0 first.
-- ============================================================================


-- ============================================================================
-- 0. PRE-FLIGHT READ-ONLY INSPECTION (Optional — uncomment to inspect)
-- ============================================================================
-- select table_name from information_schema.tables where table_schema = 'public' order by table_name;
-- select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname;
-- select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' order by tablename;


-- ============================================================================
-- 1. PROFILES — Missing base/app columns, INSERT RLS, verification sync
-- ============================================================================
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists first_name text;
alter table public.profiles add column if not exists last_name text;
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists cover_url text;
alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists hometown text;
alter table public.profiles add column if not exists work text;
alter table public.profiles add column if not exists education text;
alter table public.profiles add column if not exists relationship_status text;
alter table public.profiles add column if not exists account_status text default 'active';
alter table public.profiles add column if not exists name_updated_at timestamptz;
alter table public.profiles add column if not exists is_verified boolean not null default false;
alter table public.profiles add column if not exists verified boolean not null default false;
alter table public.profiles add column if not exists referred_by uuid;
alter table public.profiles add column if not exists base_email text;
alter table public.profiles add column if not exists last_seen timestamptz;
alter table public.profiles add column if not exists show_activity boolean not null default true;
alter table public.profiles add column if not exists account_locked boolean not null default false;
alter table public.profiles add column if not exists notifications_enabled boolean not null default true;
alter table public.profiles add column if not exists notification_sounds_enabled boolean not null default true;
alter table public.profiles add column if not exists comment_notifications_enabled boolean not null default true;
alter table public.profiles add column if not exists theme_mode text;
alter table public.profiles add column if not exists accent_color text;
alter table public.profiles add column if not exists crystal_mode boolean not null default false;
alter table public.profiles add column if not exists preferred_lang text;
alter table public.profiles add column if not exists created_at timestamptz not null default now();

create index if not exists idx_profiles_base_email
  on public.profiles (lower(base_email));
create index if not exists idx_profiles_username_lower
  on public.profiles (lower(username));

-- Sync `is_verified` and `verified` so neither column ever drifts out of sync.
update public.profiles
   set is_verified = true,
       verified = true
 where (is_verified = true and verified = false)
    or (verified = true and is_verified = false);

create or replace function public.vy_sync_profile_verified()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    new.is_verified := coalesce(new.is_verified, false) or coalesce(new.verified, false);
    new.verified := new.is_verified;
  else
    if new.is_verified is distinct from old.is_verified then
      new.verified := coalesce(new.is_verified, false);
    elsif new.verified is distinct from old.verified then
      new.is_verified := coalesce(new.verified, false);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_sync_verified on public.profiles;
create trigger trg_profiles_sync_verified
  before insert or update on public.profiles
  for each row
  execute function public.vy_sync_profile_verified();

grant select, insert, update on public.profiles to authenticated;

alter table public.profiles enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (true);

-- Required for signup / profile upsert (`POST /rest/v1/profiles` with merge-duplicates).
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);


-- ============================================================================
-- 2. COMMENTS — Missing `audio_url` column & post index
-- ============================================================================
alter table public.comments add column if not exists audio_url text;
alter table public.comments add column if not exists parent_id bigint;

create index if not exists idx_comments_post_id_created
  on public.comments (post_id, created_at asc);
create index if not exists idx_comments_parent_id
  on public.comments (parent_id);


-- ============================================================================
-- 3. STORIES — Missing table / `privacy` / `music_url` columns & RLS
-- ============================================================================
create table if not exists public.stories (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  text_content text,
  media_url    text,
  media_type   text,
  music_title  text,
  music_url    text,
  privacy      text not null default 'public',
  expires_at   timestamptz not null default (now() + interval '24 hours'),
  created_at   timestamptz not null default now()
);

alter table public.stories add column if not exists text_content text;
alter table public.stories add column if not exists media_url    text;
alter table public.stories add column if not exists media_type   text;
alter table public.stories add column if not exists music_title  text;
alter table public.stories add column if not exists music_url    text;
alter table public.stories add column if not exists privacy      text not null default 'public';
alter table public.stories add column if not exists expires_at   timestamptz not null default (now() + interval '24 hours');
alter table public.stories add column if not exists created_at   timestamptz not null default now();

create index if not exists idx_stories_expires_at
  on public.stories (expires_at desc);
create index if not exists idx_stories_user_id
  on public.stories (user_id);

grant select, insert, update, delete on public.stories to authenticated;
alter table public.stories enable row level security;

drop policy if exists stories_select on public.stories;
create policy stories_select on public.stories
  for select to authenticated
  using (true);

drop policy if exists stories_insert_own on public.stories;
create policy stories_insert_own on public.stories
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists stories_update_own on public.stories;
create policy stories_update_own on public.stories
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists stories_delete_own on public.stories;
create policy stories_delete_own on public.stories
  for delete to authenticated
  using (auth.uid() = user_id);


-- ============================================================================
-- 4. LIKES — Ensure table, reaction columns, indexes & RLS exist
-- ============================================================================
do $$
declare
  post_id_type text;
begin
  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'likes'
  ) then
    select data_type into post_id_type
      from information_schema.columns
     where table_schema = 'public' and table_name = 'posts' and column_name = 'id';

    if post_id_type = 'uuid' then
      execute $sql$
        create table public.likes (
          id            bigserial primary key,
          post_id       uuid not null references public.posts (id) on delete cascade,
          user_id       uuid not null references auth.users (id) on delete cascade,
          reaction_type text not null default 'like',
          reaction      text not null default 'like',
          created_at    timestamptz not null default now()
        )
      $sql$;
    else
      execute $sql$
        create table public.likes (
          id            bigserial primary key,
          post_id       bigint not null references public.posts (id) on delete cascade,
          user_id       uuid not null references auth.users (id) on delete cascade,
          reaction_type text not null default 'like',
          reaction      text not null default 'like',
          created_at    timestamptz not null default now()
        )
      $sql$;
    end if;
  end if;
end $$;

alter table public.likes add column if not exists reaction_type text not null default 'like';
alter table public.likes add column if not exists reaction text not null default 'like';
alter table public.likes add column if not exists created_at timestamptz not null default now();

create index if not exists idx_likes_post_id on public.likes (post_id);
create index if not exists idx_likes_user_id on public.likes (user_id);

grant select, insert, update, delete on public.likes to authenticated;
alter table public.likes enable row level security;

drop policy if exists likes_select on public.likes;
create policy likes_select on public.likes
  for select to authenticated
  using (true);

drop policy if exists likes_insert_own on public.likes;
create policy likes_insert_own on public.likes
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists likes_update_own on public.likes;
create policy likes_update_own on public.likes
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists likes_delete_own on public.likes;
create policy likes_delete_own on public.likes
  for delete to authenticated
  using (auth.uid() = user_id);


-- ============================================================================
-- 5. CONVERSATIONS & CONVERSATION_MEMBERS — PostgREST FK & Realtime
-- ============================================================================
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.conversation_members'::regclass
      and contype = 'f'
      and confrelid = 'public.conversations'::regclass
  ) then
    begin
      alter table public.conversation_members
        add constraint conversation_members_conversation_id_fkey
        foreign key (conversation_id) references public.conversations (id) on delete cascade;
    exception when others then
      raise notice 'Skipped conversation_members_conversation_id_fkey: %', sqlerrm;
    end;
  end if;
end $$;

grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, update, delete on public.conversation_members to authenticated;


-- ============================================================================
-- 6. MESSAGES — Safe Read Receipts (`read_at`, `delivered_at`) + Trigger Guard
-- ============================================================================
alter table public.messages add column if not exists delivered_at timestamptz;
alter table public.messages add column if not exists read_at timestamptz;

create index if not exists idx_messages_sender_id
  on public.messages (sender_id);
create index if not exists idx_messages_unread_read_at
  on public.messages (conversation_id, created_at)
  where read_at is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.messages'::regclass
      and contype = 'f'
      and confrelid = 'public.conversations'::regclass
  ) then
    begin
      alter table public.messages
        add constraint messages_conversation_id_fkey
        foreign key (conversation_id) references public.conversations (id) on delete cascade;
    exception when others then
      raise notice 'Skipped messages_conversation_id_fkey: %', sqlerrm;
    end;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'messages_reply_to_id_fkey'
  ) then
    begin
      alter table public.messages
        add constraint messages_reply_to_id_fkey
        foreign key (reply_to_id) references public.messages (id) on delete set null;
    exception when others then
      raise notice 'Skipped messages_reply_to_id_fkey: %', sqlerrm;
    end;
  end if;
end $$;

-- Protect message content/metadata from being altered by non-senders.
-- Read receipts are never granted through direct table RLS: the client calls
-- public.vybora_mark_conversation_read (SECURITY DEFINER, membership-scoped),
-- which is defined in section 15g below. messages_update_own stays sender-only.
create or replace function public.vy_messages_guard_non_sender_update()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and auth.uid() <> old.sender_id then
    if new.id is distinct from old.id
       or new.conversation_id is distinct from old.conversation_id
       or new.sender_id is distinct from old.sender_id
       or new.message_type is distinct from old.message_type
       or new.body is distinct from old.body
       or new.content is distinct from old.content
       or new.media_url is distinct from old.media_url
       or new.file_name is distinct from old.file_name
       or new.file_size is distinct from old.file_size
       or new.mime_type is distinct from old.mime_type
       or new.reply_to_id is distinct from old.reply_to_id
       or new.metadata is distinct from old.metadata
       or new.expires_at is distinct from old.expires_at
       or new.is_edited is distinct from old.is_edited
       or new.edited_at is distinct from old.edited_at
       or new.is_deleted is distinct from old.is_deleted
       or new.deleted_at is distinct from old.deleted_at
       or new.is_forwarded is distinct from old.is_forwarded
       or new.forwarded_from_id is distinct from old.forwarded_from_id
       or new.created_at is distinct from old.created_at then
      raise exception 'Only the message sender may edit message content or metadata.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_messages_guard_non_sender_update on public.messages;
create trigger trg_messages_guard_non_sender_update
  before update on public.messages
  for each row
  execute function public.vy_messages_guard_non_sender_update();

grant select, insert, update, delete on public.messages to authenticated;

drop policy if exists messages_update_own on public.messages;
create policy messages_update_own on public.messages
  for update to authenticated
  using (auth.uid() = sender_id)
  with check (auth.uid() = sender_id);

-- Ensure no earlier migration left a permissive receipt-update policy behind.
drop policy if exists messages_update_receipt on public.messages;

alter table public.messages add column if not exists deleted_for_everyone boolean not null default false;


-- ============================================================================
-- 6b. MESSAGE_DELETIONS — Per-user hides for "Delete for me" + Realtime
-- ============================================================================
create table if not exists public.message_deletions (
  id         uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (message_id, user_id)
);

create index if not exists idx_message_deletions_user_id
  on public.message_deletions (user_id);
create index if not exists idx_message_deletions_message_id
  on public.message_deletions (message_id);

grant select, insert, delete on public.message_deletions to authenticated;
alter table public.message_deletions enable row level security;

drop policy if exists message_deletions_select_own on public.message_deletions;
create policy message_deletions_select_own on public.message_deletions
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists message_deletions_insert_own on public.message_deletions;
create policy message_deletions_insert_own on public.message_deletions
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists message_deletions_delete_own on public.message_deletions;
create policy message_deletions_delete_own on public.message_deletions
  for delete to authenticated
  using (auth.uid() = user_id);


-- ============================================================================
-- 7. NOTIFICATIONS — Table, `actor_id`, Indexes & RLS
-- ============================================================================
create table if not exists public.notifications (
  id                uuid primary key default gen_random_uuid(),
  recipient_id      uuid not null references auth.users (id) on delete cascade,
  actor_id          uuid references auth.users (id) on delete set null,
  notification_type text not null default 'general',
  message           text,
  is_read           boolean not null default false,
  metadata          jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now()
);

alter table public.notifications add column if not exists actor_id uuid references auth.users (id) on delete set null;
alter table public.notifications add column if not exists notification_type text not null default 'general';
alter table public.notifications add column if not exists message text;
alter table public.notifications add column if not exists is_read boolean not null default false;
alter table public.notifications add column if not exists metadata jsonb not null default '{}'::jsonb;
alter table public.notifications add column if not exists created_at timestamptz not null default now();

create index if not exists idx_notifications_recipient_created
  on public.notifications (recipient_id, created_at desc);

grant select, insert, update, delete on public.notifications to authenticated;
alter table public.notifications enable row level security;

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated
  using (auth.uid() = recipient_id);

drop policy if exists notifications_insert_auth on public.notifications;
create policy notifications_insert_auth on public.notifications
  for insert to authenticated
  with check (actor_id is null or auth.uid() = actor_id);

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

drop policy if exists notifications_delete_own on public.notifications;
create policy notifications_delete_own on public.notifications
  for delete to authenticated
  using (auth.uid() = recipient_id);


-- ============================================================================
-- 8. REFERRALS — Missing table, unique constraint & RLS
-- ============================================================================
create table if not exists public.referrals (
  id          uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users (id) on delete cascade,
  referred_id uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (referred_id)
);

create index if not exists idx_referrals_referrer_id on public.referrals (referrer_id);
create index if not exists idx_referrals_referred_id on public.referrals (referred_id);

grant select, insert on public.referrals to authenticated;
alter table public.referrals enable row level security;

drop policy if exists referrals_select_own on public.referrals;
create policy referrals_select_own on public.referrals
  for select to authenticated
  using (auth.uid() = referrer_id or auth.uid() = referred_id);

drop policy if exists referrals_insert_own on public.referrals;
create policy referrals_insert_own on public.referrals
  for insert to authenticated
  with check (auth.uid() = referred_id and referrer_id <> referred_id);


-- ============================================================================
-- 9. VERIFICATION_REQUESTS & REPORTS — Admin & User RLS
-- ============================================================================
create table if not exists public.verification_requests (
  id          bigserial primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  reason      text not null,
  status      text not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now()
);

alter table public.verification_requests add column if not exists reviewed_by uuid references auth.users (id) on delete set null;
alter table public.verification_requests add column if not exists reviewed_at timestamptz;

create index if not exists idx_verification_requests_status_created
  on public.verification_requests (status, created_at desc);

grant select, insert, update on public.verification_requests to authenticated;
alter table public.verification_requests enable row level security;

drop policy if exists verification_requests_select on public.verification_requests;
create policy verification_requests_select on public.verification_requests
  for select to authenticated
  using (
    auth.uid() = user_id
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'mbarekadlane14@gmail.com'
  );

drop policy if exists verification_requests_insert_own on public.verification_requests;
create policy verification_requests_insert_own on public.verification_requests
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists verification_requests_update_admin on public.verification_requests;
create policy verification_requests_update_admin on public.verification_requests
  for update to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'mbarekadlane14@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'mbarekadlane14@gmail.com');

-- Reports: allow admin to view & mark reports as reviewed
grant select, insert, update on public.reports to authenticated;

drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports
  for select to authenticated
  using (
    auth.uid() = reporter_id
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'mbarekadlane14@gmail.com'
  );

drop policy if exists reports_update_admin on public.reports;
create policy reports_update_admin on public.reports
  for update to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'mbarekadlane14@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'mbarekadlane14@gmail.com');


-- ============================================================================
-- 10. VY_ARCHIVE — Missing archive table & owner-only RLS
-- ============================================================================
create table if not exists public.vy_archive (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  item_type   text not null,
  original_id text not null,
  title       text,
  payload     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists idx_vy_archive_user_created
  on public.vy_archive (user_id, created_at desc);

grant select, insert, update, delete on public.vy_archive to authenticated;
alter table public.vy_archive enable row level security;

drop policy if exists vy_archive_select_own on public.vy_archive;
create policy vy_archive_select_own on public.vy_archive
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists vy_archive_insert_own on public.vy_archive;
create policy vy_archive_insert_own on public.vy_archive
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists vy_archive_update_own on public.vy_archive;
create policy vy_archive_update_own on public.vy_archive
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists vy_archive_delete_own on public.vy_archive;
create policy vy_archive_delete_own on public.vy_archive
  for delete to authenticated
  using (auth.uid() = user_id);


-- ============================================================================
-- 11. VY_GAME_ROOMS — Fix guest join RLS policy
-- ============================================================================
drop policy if exists vy_game_rooms_update on public.vy_game_rooms;
create policy vy_game_rooms_update on public.vy_game_rooms
  for update to authenticated
  using (
    auth.uid() = host_id
    or auth.uid() = guest_id
    or (status = 'waiting' and guest_id is null)
  )
  with check (
    auth.uid() = host_id
    or auth.uid() = guest_id
  );


-- ============================================================================
-- 12. VY_CALL_SIGNALS — Call-history columns, FK, updated_at trigger & cleanup
-- ============================================================================
-- Additive history fields used by the in-chat call cards and redial action.
-- ended_by is text so cleanup can record either a user id or 'system'.
alter table public.vy_call_signals add column if not exists receiver_id uuid references auth.users (id) on delete set null;
alter table public.vy_call_signals add column if not exists ended_by text;
alter table public.vy_call_signals add column if not exists ended_at timestamptz;
alter table public.vy_call_signals add column if not exists duration_seconds integer;

create index if not exists idx_vy_call_signals_receiver_id
  on public.vy_call_signals (receiver_id, created_at desc);
create index if not exists idx_vy_call_signals_history
  on public.vy_call_signals (conversation_id, created_at desc)
  where status in ('accepted', 'rejected', 'declined', 'ended');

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
      raise notice 'Skipped vy_call_signals_conversation_id_fkey: %', sqlerrm;
    end;
  end if;
end $$;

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

revoke all on public.vy_call_signals from anon;
grant select, insert, update, delete on public.vy_call_signals to authenticated;


-- ============================================================================
-- 13. REALTIME PUBLICATION & REPLICA IDENTITY FULL
-- ============================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'messages',
    'conversations',
    'conversation_members',
    'message_reactions',
    'message_deletions',
    'vy_call_signals',
    'vy_game_rooms'
  ] loop
    if exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = t
    ) then
      execute format('alter table public.%I replica identity full', t);
      if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
         and not exists (
           select 1 from pg_publication_tables
            where pubname = 'supabase_realtime'
              and schemaname = 'public'
              and tablename = t
         ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end if;
  end loop;
end $$;


-- ============================================================================
-- 14. STORAGE BUCKET `media` & OWNER-SCOPED POLICIES
-- ============================================================================
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values (
    'media',
    'media',
    true,
    104857600,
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
  raise notice 'Skipping storage.buckets upsert (run as project owner in SQL Editor).';
end $$;

do $$
begin
  drop policy if exists vy_media_public_select on storage.objects;
  create policy vy_media_public_select on storage.objects
    for select to public
    using (bucket_id = 'media');

  drop policy if exists vy_media_auth_insert_own on storage.objects;
  create policy vy_media_auth_insert_own on storage.objects
    for insert to authenticated
    with check (
      bucket_id = 'media'
      and (storage.foldername(name))[1] = auth.uid()::text
    );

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
  raise notice 'Skipping storage.objects policies (run as project owner in SQL Editor).';
end $$;


-- ============================================================================
-- 15. MISSING RPC FUNCTIONS USED BY THE CLIENT APPLICATION
-- ============================================================================

-- 15a. Password recovery username -> email lookup (called by anon before login)
create or replace function public.vybora_email_by_username(p_username text)
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email text;
begin
  if p_username is null or btrim(p_username) = '' then
    return null;
  end if;
  select coalesce(nullif(p.base_email, ''), u.email)
    into v_email
    from public.profiles p
    join auth.users u on u.id = p.id
   where lower(p.username) = lower(btrim(p_username))
   limit 1;
  return v_email;
end;
$$;

revoke all on function public.vybora_email_by_username(text) from public;
grant execute on function public.vybora_email_by_username(text) to anon, authenticated;

-- 15b. Save user notification & privacy preferences
create or replace function public.vybora_set_my_preferences(
  p_account_locked boolean default null,
  p_show_activity boolean default null,
  p_notifications_enabled boolean default null,
  p_notification_sounds_enabled boolean default null,
  p_comment_notifications_enabled boolean default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  update public.profiles
     set account_locked = coalesce(p_account_locked, account_locked),
         show_activity = coalesce(p_show_activity, show_activity),
         notifications_enabled = coalesce(p_notifications_enabled, notifications_enabled),
         notification_sounds_enabled = coalesce(p_notification_sounds_enabled, notification_sounds_enabled),
         comment_notifications_enabled = coalesce(p_comment_notifications_enabled, comment_notifications_enabled)
   where id = auth.uid();
end;
$$;

revoke all on function public.vybora_set_my_preferences(boolean, boolean, boolean, boolean, boolean) from public;
grant execute on function public.vybora_set_my_preferences(boolean, boolean, boolean, boolean, boolean) to authenticated;

-- 15c. Archive a post safely into vy_archive + mark is_archived = true
create or replace function public.vybora_archive_post_v2(p_post_id bigint)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post public.posts%rowtype;
  v_archive_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  select * into v_post
    from public.posts
   where id::text = p_post_id::text
     and user_id = auth.uid();

  if not found then
    raise exception 'Post not found or not owned by user';
  end if;

  update public.posts
     set is_archived = true
   where id::text = p_post_id::text
     and user_id = auth.uid();

  insert into public.vy_archive (user_id, item_type, original_id, title, payload)
  values (
    auth.uid(),
    'posts',
    p_post_id::text,
    coalesce(nullif(left(v_post.content, 80), ''), 'Post'),
    to_jsonb(v_post)
  )
  returning id into v_archive_id;

  return v_archive_id;
end;
$$;

revoke all on function public.vybora_archive_post_v2(bigint) from public;
grant execute on function public.vybora_archive_post_v2(bigint) to authenticated;

-- 15d. Restore an archived post from vy_archive
create or replace function public.vybora_restore_archived_post_v2(p_archive_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_arch public.vy_archive%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  select * into v_arch
    from public.vy_archive
   where id = p_archive_id
     and user_id = auth.uid();

  if not found then
    raise exception 'Archive entry not found';
  end if;

  update public.posts
     set is_archived = false
   where id::text = v_arch.original_id
     and user_id = auth.uid();

  delete from public.vy_archive
   where id = p_archive_id
     and user_id = auth.uid();
end;
$$;

revoke all on function public.vybora_restore_archived_post_v2(uuid) from public;
grant execute on function public.vybora_restore_archived_post_v2(uuid) to authenticated;

-- 15e. Admin direct verification toggle (or self-unlock at 100+ referrals)
create or replace function public.vybora_admin_set_user_verification_v2(
  p_user_id uuid,
  p_verified boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin boolean;
  v_ref_count bigint;
begin
  v_is_admin := lower(coalesce(auth.jwt() ->> 'email', '')) = 'mbarekadlane14@gmail.com';
  if not v_is_admin then
    if auth.uid() = p_user_id and p_verified = true then
      select count(*) into v_ref_count
        from public.referrals
       where referrer_id = auth.uid();
      if v_ref_count < 100 then
        raise exception 'Not authorized';
      end if;
    else
      raise exception 'Not authorized';
    end if;
  end if;

  update public.profiles
     set is_verified = p_verified,
         verified = p_verified
   where id = p_user_id;
end;
$$;

revoke all on function public.vybora_admin_set_user_verification_v2(uuid, boolean) from public;
grant execute on function public.vybora_admin_set_user_verification_v2(uuid, boolean) to authenticated;

-- 15f. Admin review verification request
create or replace function public.vybora_admin_review_verification_v2(
  p_request_id bigint,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.verification_requests%rowtype;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'mbarekadlane14@gmail.com' then
    raise exception 'Admin access required';
  end if;

  select * into v_req
    from public.verification_requests
   where id = p_request_id;

  if not found then
    raise exception 'Verification request not found';
  end if;

  update public.verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_by = auth.uid(),
         reviewed_at = now()
   where id = p_request_id;

  if p_approve then
    update public.profiles
       set is_verified = true,
           verified = true
     where id = v_req.user_id;
  end if;
end;
$$;

revoke all on function public.vybora_admin_review_verification_v2(bigint, boolean) from public;
grant execute on function public.vybora_admin_review_verification_v2(bigint, boolean) to authenticated;

-- 15g. Scoped read receipts. This is the only permitted way for a recipient
--      to write read_at/delivered_at on somebody else's messages. It never
--      changes message content and never runs as service_role.
create or replace function public.vybora_mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_now timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.conversation_members cm
     where cm.conversation_id = p_conversation_id
       and cm.user_id = auth.uid()
  ) then
    raise exception 'Not a conversation member';
  end if;

  update public.conversation_members
     set last_read_at = v_now
   where conversation_id = p_conversation_id
     and user_id = auth.uid();

  update public.messages
     set delivered_at = coalesce(delivered_at, v_now),
         read_at = coalesce(read_at, v_now)
   where conversation_id = p_conversation_id
     and sender_id <> auth.uid()
     and read_at is null;
end;
$$;

revoke all on function public.vybora_mark_conversation_read(uuid) from public;
grant execute on function public.vybora_mark_conversation_read(uuid) to authenticated;

-- 15h. Remove direct anonymous table access. Anonymous callers still reach
--      the intentionally exposed vybora_email_by_username RPC; all app data
--      requires an authenticated session and its RLS policy.
do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    begin
      execute format('revoke all on table public.%I from anon', t.tablename);
    exception when others then
      raise notice 'Skipped anon revoke on public.%: %', t.tablename, sqlerrm;
    end;
  end loop;
end $$;


-- ============================================================================
-- 16. POST-MIGRATION VERIFICATION QUERIES
-- ============================================================================
-- Run these after executing the migration to confirm everything succeeded:
--
-- 1) Confirm all expected public tables exist with RLS enabled:
-- select relname, relrowsecurity
--   from pg_class
--  where relnamespace = 'public'::regnamespace and relkind = 'r'
--  order by relname;
--
-- 2) Confirm Realtime publication tables:
-- select tablename from pg_publication_tables
--  where pubname = 'supabase_realtime' and schemaname = 'public'
--  order by tablename;
--
-- 3) Confirm storage bucket `media`:
-- select id, public, file_size_limit from storage.buckets where id = 'media';
--
-- 4) Confirm all 7 RPC functions exist (including read receipts):
-- select proname from pg_proc
--  where pronamespace = 'public'::regnamespace
--    and proname like 'vybora_%'
--  order by proname;
--
-- 5) Confirm read receipts are NOT exposed by direct table RLS:
-- select polname from pg_policy
--  where polrelid = 'public.messages'::regclass and polname = 'messages_update_receipt';
--    -- expected: 0 rows
--
-- 6) Confirm call-history columns exist:
-- select column_name from information_schema.columns
--  where table_schema = 'public' and table_name = 'vy_call_signals'
--    and column_name in ('receiver_id','ended_by','ended_at','duration_seconds')
--  order by column_name;
--
-- 7) Confirm no anon table privileges remain:
-- select table_name, privilege_type from information_schema.role_table_grants
--  where grantee = 'anon' and table_schema = 'public';
--    -- expected: 0 rows
-- ============================================================================
-- END OF BATCH-3.5-SUPABASE-REPAIR.sql
-- ============================================================================
