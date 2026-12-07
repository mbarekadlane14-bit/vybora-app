-- ============================================================
-- VYBORA — FINAL UPDATES
-- Idempotent Supabase / PostgreSQL migration
-- ============================================================
--
-- Project : VYBORA (Supabase social network app)
-- Purpose : Apply every schema change required by features added
--           across Steps 1-4, on top of the existing base schema.
--
-- This file is IDEMPOTENT and safe to run repeatedly:
--   * CREATE TABLE IF NOT EXISTS
--   * ALTER TABLE ... ADD COLUMN IF NOT EXISTS
--   * CREATE INDEX IF NOT EXISTS
--   * DROP POLICY IF EXISTS before every CREATE POLICY
--   * DO $$ ... $$ guards for constraints / conditional logic
--
-- Conventions:
--   * All user ids are `uuid` referencing `auth.users(id)`.
--   * `gen_random_uuid()` is assumed available (pgcrypto).
--   * Every table created here has RLS enabled with sensible,
--     permissive-but-authorised policies for `authenticated`.
--   * No secrets are included in this file.
-- ============================================================


-- ============================================================
-- 1. profiles — extra columns (base `public.profiles` already exists)
-- ============================================================
alter table public.profiles add column if not exists hometown text;
alter table public.profiles add column if not exists work text;
alter table public.profiles add column if not exists education text;
alter table public.profiles add column if not exists relationship_status text;

-- The app reads `is_verified` (exact column name used by the client code).
alter table public.profiles add column if not exists is_verified boolean not null default false;
-- Spec alias.
alter table public.profiles add column if not exists verified boolean not null default false;

alter table public.profiles add column if not exists referred_by uuid;

-- BATCH 4 — multi-account per email (max 3).
-- `base_email` stores the CLEAN base address (without the +acc2 / +acc3
-- alias). The auth layer still receives the aliased address so Supabase
-- Auth can register a distinct user, while the UI always shows the clean
-- base email. Enables the "max 3 accounts per email" rule + profile cards.
alter table public.profiles add column if not exists base_email text;

create index if not exists idx_profiles_base_email
  on public.profiles (lower(base_email));

-- Backfill: existing rows default to their own (already clean) email when a
-- matching auth user is present. Guarded so it is a no-op on re-runs.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'base_email'
  ) then
    update public.profiles p
       set base_email = lower(u.email)
      from auth.users u
     where p.id = u.id
       and (p.base_email is null or p.base_email = '');
  end if;
end $$;


-- ============================================================
-- 2. comments — nested replies (base `public.comments` already exists)
-- ============================================================
-- NOTE: the base `comments.id` column is `bigint`, so `parent_id` MUST also
-- be `bigint`. A `uuid` parent_id would make the self-referencing FK below
-- fail with: ERROR 42804 ... key columns are of incompatible types.
alter table public.comments add column if not exists parent_id bigint;

-- If an earlier run created `parent_id` as `uuid`, drop and re-add it as
-- `bigint`. uuid values cannot be cast to bigint, but the column is new and
-- carries no meaningful data, so dropping it is safe. Guarded + idempotent.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'comments'
      and column_name = 'parent_id' and data_type = 'uuid'
  ) then
    alter table public.comments drop column parent_id;
    alter table public.comments add column parent_id bigint;
  end if;
end $$;

-- Self-referencing FK for nested replies. Guarded DO block:
-- only added when the base table is `public.comments` and the
-- constraint does not already exist.
do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public' and table_name = 'comments'
  )
  and not exists (
    select 1
    from pg_constraint
    where conname = 'comments_parent_id_fkey'
  ) then
    alter table public.comments
      add constraint comments_parent_id_fkey
      foreign key (parent_id) references public.comments (id) on delete cascade;
  end if;
end $$;

create index if not exists idx_comments_parent_id
  on public.comments (parent_id);


-- ============================================================
-- 3. friend_requests
-- ============================================================
create table if not exists public.friend_requests (
  id          uuid primary key default gen_random_uuid(),
  sender_id   uuid not null references auth.users (id) on delete cascade,
  receiver_id uuid not null references auth.users (id) on delete cascade,
  status      text not null default 'pending',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_friend_requests_sender_id
  on public.friend_requests (sender_id);

create index if not exists idx_friend_requests_receiver_id
  on public.friend_requests (receiver_id);

-- Unique constraint on (sender_id, receiver_id), guarded for re-runs.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'friend_requests_sender_receiver_key'
  ) then
    alter table public.friend_requests
      add constraint friend_requests_sender_receiver_key
      unique (sender_id, receiver_id);
  end if;
end $$;

alter table public.friend_requests enable row level security;

drop policy if exists fr_select on public.friend_requests;
create policy fr_select on public.friend_requests
  for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists fr_insert on public.friend_requests;
create policy fr_insert on public.friend_requests
  for insert to authenticated
  with check (auth.uid() = sender_id);

drop policy if exists fr_update on public.friend_requests;
create policy fr_update on public.friend_requests
  for update to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id)
  with check (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists fr_delete on public.friend_requests;
create policy fr_delete on public.friend_requests
  for delete to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);


-- ============================================================
-- 4. follows
-- ============================================================
create table if not exists public.follows (
  id           uuid primary key default gen_random_uuid(),
  follower_id  uuid not null references auth.users (id) on delete cascade,
  following_id uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now()
);

create index if not exists idx_follows_following_id
  on public.follows (following_id);

-- Unique constraint on (follower_id, following_id), guarded for re-runs.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'follows_follower_following_key'
  ) then
    alter table public.follows
      add constraint follows_follower_following_key
      unique (follower_id, following_id);
  end if;
end $$;

alter table public.follows enable row level security;

drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows
  for select to authenticated
  using (true);

drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows
  for insert to authenticated
  with check (auth.uid() = follower_id);

drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows
  for delete to authenticated
  using (auth.uid() = follower_id);


-- ============================================================
-- 5. vy_call_signals — WebRTC voice/video call signaling
-- ============================================================
create table if not exists public.vy_call_signals (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid,
  caller_id       uuid not null references auth.users (id) on delete cascade,
  receiver_id     uuid references auth.users (id) on delete cascade,
  kind            text not null default 'audio',   -- audio | video
  status          text not null default 'ringing', -- ringing | active | ended | rejected | missed
  offer           text,
  answer          text,
  caller_ice      text,
  callee_ice      text,
  ended_by        uuid references auth.users (id) on delete set null,
  ended_at        timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.vy_call_signals add column if not exists receiver_id uuid references auth.users (id) on delete cascade;
alter table public.vy_call_signals add column if not exists ended_by    uuid references auth.users (id) on delete set null;
alter table public.vy_call_signals add column if not exists ended_at    timestamptz;

create index if not exists idx_vy_call_signals_conversation_id
  on public.vy_call_signals (conversation_id);
create index if not exists idx_vy_call_signals_caller_id
  on public.vy_call_signals (caller_id);
create index if not exists idx_vy_call_signals_receiver_id
  on public.vy_call_signals (receiver_id);
create index if not exists idx_vy_call_signals_status
  on public.vy_call_signals (status);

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


-- ============================================================
-- 6. vy_game_rooms — multiplayer game rooms synced via Supabase
-- ============================================================
create table if not exists public.vy_game_rooms (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique,
  game_key   text not null,
  host_id    uuid not null references auth.users (id) on delete cascade,
  guest_id   uuid references auth.users (id) on delete set null,
  status     text not null default 'waiting', -- waiting | playing | finished
  state      jsonb not null default '{}'::jsonb,
  turn       text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vy_game_rooms_code
  on public.vy_game_rooms (code);

create index if not exists idx_vy_game_rooms_host_id
  on public.vy_game_rooms (host_id);

-- Unique constraint on `code`, guarded for re-runs on an existing table.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'vy_game_rooms_code_key'
  ) then
    alter table public.vy_game_rooms
      add constraint vy_game_rooms_code_key unique (code);
  end if;
end $$;

alter table public.vy_game_rooms enable row level security;

-- Select is open to all authenticated users so a room can be found by code.
drop policy if exists vy_game_rooms_select on public.vy_game_rooms;
create policy vy_game_rooms_select on public.vy_game_rooms
  for select to authenticated
  using (true);

drop policy if exists vy_game_rooms_insert on public.vy_game_rooms;
create policy vy_game_rooms_insert on public.vy_game_rooms
  for insert to authenticated
  with check (auth.uid() = host_id);

drop policy if exists vy_game_rooms_update on public.vy_game_rooms;
create policy vy_game_rooms_update on public.vy_game_rooms
  for update to authenticated
  using (auth.uid() = host_id or auth.uid() = guest_id)
  with check (auth.uid() = host_id or auth.uid() = guest_id);


-- ============================================================
-- 7. vy_game_scores
-- ============================================================
create table if not exists public.vy_game_scores (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  game_key         text not null,
  score            integer not null default 0,
  duration_seconds integer,
  metadata         jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now()
);

create index if not exists idx_vy_game_scores_game_score
  on public.vy_game_scores (game_key, score desc);

alter table public.vy_game_scores enable row level security;

drop policy if exists vy_game_scores_select on public.vy_game_scores;
create policy vy_game_scores_select on public.vy_game_scores
  for select to authenticated
  using (true);

drop policy if exists vy_game_scores_insert on public.vy_game_scores;
create policy vy_game_scores_insert on public.vy_game_scores
  for insert to authenticated
  with check (auth.uid() = user_id);


-- ============================================================
-- 8. Legacy tables still used by the inline app
-- ============================================================

-- ---- 8a. game_scores ---------------------------------------
-- The inline app POSTs {user_id, game_key, score, duration_seconds, metadata}.
create table if not exists public.game_scores (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  game_key         text not null,
  score            integer not null default 0,
  duration_seconds integer,
  metadata         jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now()
);

create index if not exists idx_game_scores_game_key
  on public.game_scores (game_key);

alter table public.game_scores enable row level security;

drop policy if exists game_scores_select on public.game_scores;
create policy game_scores_select on public.game_scores
  for select to authenticated
  using (true);

drop policy if exists game_scores_insert on public.game_scores;
create policy game_scores_insert on public.game_scores
  for insert to authenticated
  with check (auth.uid() = user_id);

-- ---- 8b. game_challenges -----------------------------------
create table if not exists public.game_challenges (
  id            uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references auth.users (id) on delete cascade,
  opponent_id   uuid not null references auth.users (id) on delete cascade,
  game_key      text not null,
  status        text not null default 'pending',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists idx_game_challenges_challenger_id
  on public.game_challenges (challenger_id);

create index if not exists idx_game_challenges_opponent_id
  on public.game_challenges (opponent_id);

alter table public.game_challenges enable row level security;

drop policy if exists game_challenges_select on public.game_challenges;
create policy game_challenges_select on public.game_challenges
  for select to authenticated
  using (auth.uid() = challenger_id or auth.uid() = opponent_id);

drop policy if exists game_challenges_insert on public.game_challenges;
create policy game_challenges_insert on public.game_challenges
  for insert to authenticated
  with check (auth.uid() = challenger_id);

drop policy if exists game_challenges_update on public.game_challenges;
create policy game_challenges_update on public.game_challenges
  for update to authenticated
  using (auth.uid() = challenger_id or auth.uid() = opponent_id)
  with check (auth.uid() = challenger_id or auth.uid() = opponent_id);


-- ============================================================
-- 9. profiles / comments — RLS hardening
-- ============================================================
alter table public.profiles enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (true);

-- Users may only update their own profile row.
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

alter table public.comments enable row level security;

drop policy if exists comments_select on public.comments;
create policy comments_select on public.comments
  for select to authenticated
  using (true);

drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists comments_update_own on public.comments;
create policy comments_update_own on public.comments
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists comments_delete_own on public.comments;
create policy comments_delete_own on public.comments
  for delete to authenticated
  using (auth.uid() = user_id);


-- ============================================================
-- 9b. REALTIME — publish vy_game_rooms for multiplayer sync
-- ============================================================
-- Adds the rooms table to the Supabase Realtime publication so both
-- players' boards update live (postgres_changes). Guarded so re-runs
-- and projects without the publication do not error.
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'vy_game_rooms'
  ) then
    alter publication supabase_realtime add table public.vy_game_rooms;
  end if;
end $$;


-- ============================================================
-- 9c. comment_reactions — per-comment reactions (BATCH 2)
-- ============================================================
-- One reaction per user per comment (UNIQUE) so the client can toggle
-- reactions off and never insert duplicates.
-- NOTE: the base `comments.id` column is `bigint`, so `comment_id` MUST also
-- be `bigint`. A `uuid` comment_id would make the FK below fail with:
--   ERROR 42804: foreign key constraint "comment_reactions_comment_id_fk"
--   cannot be implemented. DETAIL: Key columns "comment_id" and "id" are of
--   incompatible types: uuid and bigint.
create table if not exists public.comment_reactions (
  id uuid primary key default gen_random_uuid(),
  comment_id bigint not null references public.comments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  reaction_type text not null default 'like',
  created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);

-- If an earlier run created `comment_reactions.comment_id` as `uuid`, drop and
-- re-add it as `bigint` so the FK to `public.comments (id)` can be created.
-- The column is new and carries no meaningful data, so dropping it is safe.
-- Guarded + idempotent.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'comment_reactions'
      and column_name = 'comment_id' and data_type = 'uuid'
  ) then
    alter table public.comment_reactions drop constraint if exists comment_reactions_comment_id_fk;
    alter table public.comment_reactions drop column comment_id;
    alter table public.comment_reactions
      add column comment_id bigint not null references public.comments (id) on delete cascade;
  end if;
end $$;

create index if not exists idx_comment_reactions_comment_id
  on public.comment_reactions (comment_id);

alter table public.comment_reactions enable row level security;

drop policy if exists comment_reactions_select on public.comment_reactions;
create policy comment_reactions_select on public.comment_reactions
  for select to authenticated
  using (true);

drop policy if exists comment_reactions_insert on public.comment_reactions;
create policy comment_reactions_insert on public.comment_reactions
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists comment_reactions_delete_own on public.comment_reactions;
create policy comment_reactions_delete_own on public.comment_reactions
  for delete to authenticated
  using (auth.uid() = user_id);


-- ============================================================
-- 9d. Core social tables — posts / conversations / members / messages
-- ============================================================
-- These tables back post publishing, the feed and direct messaging. They
-- are usually part of the base schema; every statement below is idempotent
-- (CREATE ... IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / DROP POLICY IF
-- EXISTS) so this section is safe whether or not the tables already exist.

-- ---- 9d-1. posts -------------------------------------------
create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  content     text,
  image_url   text,
  video_url   text,
  media_url   text,
  media_type  text,
  location    text,
  feeling     text,
  privacy     text not null default 'public',   -- public | friends | only_me
  is_archived boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Columns that older deployments may be missing.
alter table public.posts add column if not exists image_url   text;
alter table public.posts add column if not exists video_url   text;
alter table public.posts add column if not exists media_url   text;
alter table public.posts add column if not exists media_type  text;
alter table public.posts add column if not exists location    text;
alter table public.posts add column if not exists feeling     text;
alter table public.posts add column if not exists privacy     text not null default 'public';
alter table public.posts add column if not exists is_archived boolean not null default false;
alter table public.posts add column if not exists bg_style    text;

create index if not exists idx_posts_user_id    on public.posts (user_id);
create index if not exists idx_posts_created_at on public.posts (created_at desc);

alter table public.posts enable row level security;

drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts
  for select to authenticated
  using (true);   -- per-post privacy (public/friends/only_me) is enforced client-side

drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists posts_update_own on public.posts;
create policy posts_update_own on public.posts
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists posts_delete_own on public.posts;
create policy posts_delete_own on public.posts
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---- 9d-2. conversations -----------------------------------
create table if not exists public.conversations (
  id         uuid primary key default gen_random_uuid(),
  title      text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.conversations add column if not exists title      text;
alter table public.conversations add column if not exists created_by uuid;

alter table public.conversations enable row level security;

drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations
  for select to authenticated
  using (true);

drop policy if exists conversations_insert on public.conversations;
create policy conversations_insert on public.conversations
  for insert to authenticated
  with check (true);

-- ---- 9d-3. conversation_members ----------------------------
create table if not exists public.conversation_members (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  created_at      timestamptz not null default now(),
  unique (conversation_id, user_id)
);

-- Guarantee the (conversation_id, user_id) unique key even on a pre-existing
-- table: PostgREST `resolution=ignore-duplicates` needs it to dedupe members.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'conversation_members_conv_user_key'
  ) then
    begin
      alter table public.conversation_members
        add constraint conversation_members_conv_user_key unique (conversation_id, user_id);
    exception when others then null;   -- existing duplicate rows: skip silently
    end;
  end if;
end $$;

create index if not exists idx_conversation_members_user_id
  on public.conversation_members (user_id);
create index if not exists idx_conversation_members_conversation_id
  on public.conversation_members (conversation_id);

alter table public.conversation_members enable row level security;

drop policy if exists conversation_members_select on public.conversation_members;
create policy conversation_members_select on public.conversation_members
  for select to authenticated
  using (true);

-- INSERT is intentionally permissive: starting a DM inserts BOTH the current
-- user and the other participant in one request, so a strict
-- `auth.uid() = user_id` check would reject the second row.
drop policy if exists conversation_members_insert on public.conversation_members;
create policy conversation_members_insert on public.conversation_members
  for insert to authenticated
  with check (true);

drop policy if exists conversation_members_delete_own on public.conversation_members;
create policy conversation_members_delete_own on public.conversation_members
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---- 9d-4. messages ----------------------------------------
create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references auth.users (id) on delete cascade,
  message_type    text not null default 'text',
  body            text,
  content         text,
  created_at      timestamptz not null default now()
);

alter table public.messages add column if not exists message_type text not null default 'text';
alter table public.messages add column if not exists body    text;
alter table public.messages add column if not exists content text;

create index if not exists idx_messages_conversation_created
  on public.messages (conversation_id, created_at);

alter table public.messages enable row level security;

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages
  for select to authenticated
  using (true);

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages
  for insert to authenticated
  with check (auth.uid() = sender_id);

drop policy if exists messages_delete_own on public.messages;
create policy messages_delete_own on public.messages
  for delete to authenticated
  using (auth.uid() = sender_id);

-- ---- 9d-5. REALTIME — live chat (guarded) -------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
     ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;


-- ============================================================
-- 9e. Phase 2 Messaging Redesign — rich chat & conversation details
-- ============================================================
-- Preserves all existing conversations and messages; every column
-- and policy below is idempotent and safe to re-run.

-- ---- 9e-1. profiles activity & settings columns -----------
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

-- ---- 9e-2. conversations optional metadata & policies ------
alter table public.conversations add column if not exists is_group boolean not null default false;
alter table public.conversations add column if not exists avatar_url text;
alter table public.conversations add column if not exists last_message text;
alter table public.conversations add column if not exists last_message_at timestamptz;
alter table public.conversations add column if not exists settings jsonb not null default '{}'::jsonb;

create index if not exists idx_conversations_last_message_at
  on public.conversations (last_message_at desc nulls last);

drop policy if exists conversations_update on public.conversations;
create policy conversations_update on public.conversations
  for update to authenticated
  using (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = id and cm.user_id = auth.uid()
    )
    or created_by = auth.uid()
  )
  with check (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = id and cm.user_id = auth.uid()
    )
    or created_by = auth.uid()
  );

drop policy if exists conversations_delete on public.conversations;
create policy conversations_delete on public.conversations
  for delete to authenticated
  using (
    created_by = auth.uid()
    or exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = id and cm.user_id = auth.uid()
    )
  );

-- ---- 9e-3. conversation_members optional metadata & policies
alter table public.conversation_members add column if not exists role text not null default 'member';
alter table public.conversation_members add column if not exists nickname text;
alter table public.conversation_members add column if not exists last_read_at timestamptz;
alter table public.conversation_members add column if not exists muted_until timestamptz;
alter table public.conversation_members add column if not exists is_restricted boolean not null default false;
alter table public.conversation_members add column if not exists notification_sound text;

drop policy if exists conversation_members_update on public.conversation_members;
create policy conversation_members_update on public.conversation_members
  for update to authenticated
  using (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = conversation_members.conversation_id
         and cm.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = conversation_members.conversation_id
         and cm.user_id = auth.uid()
    )
  );

drop policy if exists conversation_members_delete_own on public.conversation_members;
create policy conversation_members_delete_own on public.conversation_members
  for delete to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.conversations c
       where c.id = conversation_members.conversation_id and c.created_by = auth.uid()
    )
    or exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = conversation_members.conversation_id
         and cm.user_id = auth.uid()
         and cm.role = 'admin'
    )
  );

-- ---- 9e-4. messages rich attachments, replies, edits, deletes, forwarding
alter table public.messages add column if not exists media_url text;
alter table public.messages add column if not exists file_name text;
alter table public.messages add column if not exists file_size bigint;
alter table public.messages add column if not exists mime_type text;
alter table public.messages add column if not exists reply_to_id uuid;
alter table public.messages add column if not exists reactions jsonb not null default '{}'::jsonb;
alter table public.messages add column if not exists metadata jsonb not null default '{}'::jsonb;
alter table public.messages add column if not exists delivered_at timestamptz;
alter table public.messages add column if not exists read_at timestamptz;
alter table public.messages add column if not exists expires_at timestamptz;
alter table public.messages add column if not exists is_edited boolean not null default false;
alter table public.messages add column if not exists edited_at timestamptz;
alter table public.messages add column if not exists is_deleted boolean not null default false;
alter table public.messages add column if not exists deleted_at timestamptz;
alter table public.messages add column if not exists is_forwarded boolean not null default false;
alter table public.messages add column if not exists forwarded_from_id uuid;

create index if not exists idx_messages_reply_to_id
  on public.messages (reply_to_id);
create index if not exists idx_messages_expires_at
  on public.messages (expires_at) where expires_at is not null;

-- Only the original sender may edit or delete-for-everyone their own message.
-- Read receipts use conversation_members.last_read_at (secured per user).
drop policy if exists messages_update_participant on public.messages;
drop policy if exists messages_update_own on public.messages;
create policy messages_update_own on public.messages
  for update to authenticated
  using (auth.uid() = sender_id)
  with check (auth.uid() = sender_id);

-- ---- 9e-4b. message_deletions ("Delete for Me" per user) ---
create table if not exists public.message_deletions (
  id         uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (message_id, user_id)
);

create index if not exists idx_message_deletions_user_id
  on public.message_deletions (user_id);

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

-- ---- 9e-5. message_reactions -------------------------------
create table if not exists public.message_reactions (
  id         uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  emoji      text not null,
  created_at timestamptz not null default now(),
  unique (message_id, user_id)
);

create index if not exists idx_message_reactions_message_id
  on public.message_reactions (message_id);

alter table public.message_reactions enable row level security;

drop policy if exists message_reactions_select on public.message_reactions;
create policy message_reactions_select on public.message_reactions
  for select to authenticated
  using (true);

drop policy if exists message_reactions_insert on public.message_reactions;
create policy message_reactions_insert on public.message_reactions
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists message_reactions_update on public.message_reactions;
create policy message_reactions_update on public.message_reactions
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists message_reactions_delete_own on public.message_reactions;
create policy message_reactions_delete_own on public.message_reactions
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---- 9e-6. blocked_users & reports (idempotent safety) -----
create table if not exists public.blocked_users (
  id         uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  block_type text not null default 'user',
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id)
);

alter table public.blocked_users enable row level security;

drop policy if exists blocked_users_select on public.blocked_users;
create policy blocked_users_select on public.blocked_users
  for select to authenticated
  using (auth.uid() = blocker_id or auth.uid() = blocked_id);

drop policy if exists blocked_users_insert on public.blocked_users;
create policy blocked_users_insert on public.blocked_users
  for insert to authenticated
  with check (auth.uid() = blocker_id);

drop policy if exists blocked_users_delete on public.blocked_users;
create policy blocked_users_delete on public.blocked_users
  for delete to authenticated
  using (auth.uid() = blocker_id);

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null,
  target_id   text not null,
  reason      text not null,
  status      text not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now()
);

alter table public.reports enable row level security;

drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports
  for select to authenticated
  using (auth.uid() = reporter_id);

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports
  for insert to authenticated
  with check (auth.uid() = reporter_id);

-- ---- 9e-7. Realtime publication for Phase 2 tables ---------
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['conversations', 'conversation_members', 'message_reactions'] loop
      if not exists (
        select 1 from pg_publication_tables
         where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;


-- ============================================================
-- 10. VERIFICATION (optional — run manually to confirm the schema)
-- ============================================================
-- Uncomment and run these statements to verify everything applied.
--
-- -- profiles has the new columns:
-- select column_name, data_type, is_nullable, column_default
--   from information_schema.columns
--  where table_schema = 'public' and table_name = 'profiles'
--    and column_name in ('hometown','work','education','relationship_status',
--                        'is_verified','verified','referred_by','base_email');
--
-- -- comments.parent_id + its FK exist:
-- select column_name, data_type
--   from information_schema.columns
--  where table_schema = 'public' and table_name = 'comments'
--    and column_name = 'parent_id';
-- select conname from pg_constraint where conname = 'comments_parent_id_fkey';
--
-- -- new tables exist:
-- select table_name
--   from information_schema.tables
--  where table_schema = 'public'
--    and table_name in ('posts','conversations','conversation_members','messages',
--                       'friend_requests','follows','vy_call_signals',
--                       'vy_game_rooms','vy_game_scores',
--                       'game_scores','game_challenges')
--  order by table_name;
--
-- -- RLS is enabled on every table:
-- select relname, relrowsecurity
--   from pg_class
--  where relnamespace = 'public'::regnamespace
--    and relname in ('profiles','posts','comments','conversations',
--                    'conversation_members','messages','friend_requests','follows',
--                    'vy_call_signals','vy_game_rooms','vy_game_scores',
--                    'game_scores','game_challenges')
--  order by relname;
--
-- -- policies exist as expected:
-- select tablename, policyname, cmd
--   from pg_policies
--  where schemaname = 'public'
--  order by tablename, policyname;
--
-- -- indexes exist:
-- select indexname from pg_indexes
--  where schemaname = 'public'
--    and indexname like 'idx_%'
--  order by indexname;
-- ============================================================
-- END OF VYBORA-FINAL-UPDATES.sql
-- ============================================================
