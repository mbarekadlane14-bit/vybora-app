-- ============================================================================
-- VYBORA — BATCH 3: Complete Comment Reactions, Like Button & Interaction System
-- ============================================================================
-- Idempotent migration. Preserves all existing comments, replies, posts,
-- reactions, and security policies.
-- ============================================================================

-- --------------------------------------------------------
-- 1. Ensure comment_reactions table exists with strict uniqueness
-- --------------------------------------------------------
create table if not exists public.comment_reactions (
  id uuid primary key default gen_random_uuid(),
  comment_id bigint not null references public.comments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  reaction_type text not null default 'like',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (comment_id, user_id)
);

-- Ensure updated_at column exists
alter table public.comment_reactions
  add column if not exists updated_at timestamptz not null default now();

-- --------------------------------------------------------
-- 2. Normalize any unexpected legacy reaction values safely before check constraint
-- --------------------------------------------------------
update public.comment_reactions
   set reaction_type = 'like'
 where reaction_type is null
    or lower(reaction_type) not in ('like', 'love', 'haha', 'wow', 'sad', 'angry');

update public.comment_reactions
   set reaction_type = lower(reaction_type)
 where reaction_type <> lower(reaction_type);

-- --------------------------------------------------------
-- 3. Remove duplicate rows (keep most recent) only if any exist before enforcing unique index
-- --------------------------------------------------------
delete from public.comment_reactions a
 using public.comment_reactions b
 where a.comment_id = b.comment_id
   and a.user_id = b.user_id
   and (a.created_at < b.created_at or (a.created_at = b.created_at and a.id::text < b.id::text));

create unique index if not exists idx_comment_reactions_unique_user_comment
  on public.comment_reactions (comment_id, user_id);

-- --------------------------------------------------------
-- 4. Restrict reaction_type to the 6 supported types
-- --------------------------------------------------------
do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'chk_comment_reactions_type'
       and conrelid = 'public.comment_reactions'::regclass
  ) then
    alter table public.comment_reactions
      add constraint chk_comment_reactions_type
      check (reaction_type in ('like', 'love', 'haha', 'wow', 'sad', 'angry'));
  end if;
end $$;

-- --------------------------------------------------------
-- 5. Indexes for fast counts, filtering, and pagination
-- --------------------------------------------------------
create index if not exists idx_comment_reactions_comment_type_created
  on public.comment_reactions (comment_id, reaction_type, created_at desc);

create index if not exists idx_comment_reactions_comment_created
  on public.comment_reactions (comment_id, created_at desc);

create index if not exists idx_comment_reactions_user_id
  on public.comment_reactions (user_id);

-- --------------------------------------------------------
-- 6. Grants & RLS
-- --------------------------------------------------------
grant select, insert, update, delete on table public.comment_reactions to authenticated;
grant select on table public.comment_reactions to anon;

alter table public.comment_reactions enable row level security;

-- Select policy: allow anyone to read reactions (respecting blocked users if table exists)
do $$
begin
  drop policy if exists comment_reactions_select on public.comment_reactions;
  if to_regclass('public.blocked_users') is not null then
    execute $pol$
      create policy comment_reactions_select on public.comment_reactions
        for select to authenticated, anon
        using (
          auth.uid() is null
          or not exists (
            select 1
              from public.blocked_users b
             where (b.blocker_id = auth.uid() and b.blocked_id = comment_reactions.user_id)
                or (b.blocker_id = comment_reactions.user_id and b.blocked_id = auth.uid())
          )
        )
    $pol$;
  else
    execute $pol$
      create policy comment_reactions_select on public.comment_reactions
        for select to authenticated, anon
        using (true)
    $pol$;
  end if;
end $$;

-- Insert policy: only the owner can insert
drop policy if exists comment_reactions_insert on public.comment_reactions;
create policy comment_reactions_insert on public.comment_reactions
  for insert to authenticated
  with check (auth.uid() = user_id);

-- Update policy: only the owner can update
drop policy if exists comment_reactions_update_own on public.comment_reactions;
create policy comment_reactions_update_own on public.comment_reactions
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Delete policy: only the owner can delete
drop policy if exists comment_reactions_delete_own on public.comment_reactions;
create policy comment_reactions_delete_own on public.comment_reactions
  for delete to authenticated
  using (auth.uid() = user_id);

-- --------------------------------------------------------
-- 7. Ensure comment_reactions is in supabase_realtime publication
-- --------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'comment_reactions'
    ) then
      alter publication supabase_realtime add table public.comment_reactions;
    end if;
  end if;
exception when others then
  null;
end $$;

-- --------------------------------------------------------
-- 8. Ensure comments table has parent_id for replies
-- --------------------------------------------------------
alter table public.comments add column if not exists parent_id bigint;

create index if not exists idx_comments_post_parent_created
  on public.comments (post_id, parent_id, created_at);

-- --------------------------------------------------------
-- 9. Ensure posts table has necessary columns for Stage support
-- --------------------------------------------------------
alter table public.posts add column if not exists post_status text DEFAULT 'published';
alter table public.posts add column if not exists scheduled_at timestamptz;
alter table public.posts add column if not exists bg_style text;

-- --------------------------------------------------------
-- 10. Ensure likes table exists for post reactions
-- --------------------------------------------------------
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
create policy likes_select on public.likes for select to authenticated using (true);

drop policy if exists likes_insert_own on public.likes;
create policy likes_insert_own on public.likes for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists likes_update_own on public.likes;
create policy likes_update_own on public.likes for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists likes_delete_own on public.likes;
create policy likes_delete_own on public.likes for delete to authenticated using (auth.uid() = user_id);

-- --------------------------------------------------------
-- 11. Ensure post_views table exists for view counters
-- --------------------------------------------------------
create table if not exists public.post_views (
  id uuid primary key default gen_random_uuid(),
  post_id bigint not null references public.posts (id) on delete cascade,
  viewer_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, viewer_id)
);

create index if not exists idx_post_views_post_id on public.post_views (post_id);
create index if not exists idx_post_views_viewer_id on public.post_views (viewer_id);

grant select, insert, delete on public.post_views to authenticated;
alter table public.post_views enable row level security;

drop policy if exists post_views_select on public.post_views;
create policy post_views_select on public.post_views for select to authenticated using (true);

drop policy if exists post_views_insert on public.post_views for insert to authenticated with check (auth.uid() = viewer_id);

drop policy if exists post_views_delete_own on public.post_views;
create policy post_views_delete_own on public.post_views for delete to authenticated using (auth.uid() = viewer_id);

-- --------------------------------------------------------
-- 12. Ensure vy_scheduled_messages table and RPC are correct
-- --------------------------------------------------------
-- Table already created in V3 migration; ensure RLS policy is correct
drop policy if exists "vy_scheduled_own" on public.vy_scheduled_messages;
create policy "vy_scheduled_own" on public.vy_scheduled_messages for all to authenticated
  using (sender_id = auth.uid()) with check (sender_id = auth.uid());

-- Guard trigger to prevent NULL send_at
create or replace function public.vybora_guard_scheduled_msg_send_at()
returns trigger
language plpgsql
as $$
begin
  new.send_at := coalesce(new.send_at, now());
  return new;
end;
$$;

drop trigger if exists trg_vy_scheduled_msg_send_at_guard on public.vy_scheduled_messages;
create trigger trg_vy_scheduled_msg_send_at_guard
  before insert or update on public.vy_scheduled_messages
  for each row execute function public.vybora_guard_scheduled_msg_send_at();

-- Ensure RPC function exists and is correct
create or replace function public.vybora_schedule_message(
  p_conversation_id uuid, p_payload jsonb, p_send_at timestamptz)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'invalid_payload';
  end if;
  if p_send_at is null or p_send_at <= now() then
    raise exception 'invalid_time';
  end if;
  if not exists (
    select 1 from public.conversation_members
     where conversation_id = p_conversation_id and user_id = auth.uid()
  ) then
    raise exception 'not_allowed';
  end if;

  insert into public.vy_scheduled_messages (conversation_id, sender_id, payload, send_at)
  values (p_conversation_id, auth.uid(), p_payload, p_send_at)
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.vybora_schedule_message(uuid, jsonb, timestamptz) to authenticated;

-- --------------------------------------------------------
-- 13. Ensure stories table exists
-- --------------------------------------------------------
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
alter table public.stories add column if not exists media_url text;
alter table public.stories add column if not exists media_type text;
alter table public.stories add column if not exists music_title text;
alter table public.stories add column if not exists music_url text;
alter table public.stories add column if not exists privacy text not null default 'public';
alter table public.stories add column if not exists expires_at timestamptz not null default (now() + interval '24 hours');

grant select, insert, update, delete on public.stories to authenticated;
alter table public.stories enable row level security;

drop policy if exists stories_select on public.stories;
create policy stories_select on public.stories for select to authenticated using (true);

drop policy if exists stories_insert_own on public.stories;
create policy stories_insert_own on public.stories for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists stories_update_own on public.stories;
create policy stories_update_own on public.stories for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists stories_delete_own on public.stories;
create policy stories_delete_own on public.stories for delete to authenticated using (auth.uid() = user_id);

-- --------------------------------------------------------
-- 14. Ensure Realtime publication includes key tables
-- --------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'comments',
    'comment_reactions',
    'posts',
    'likes',
    'post_views',
    'vy_scheduled_messages',
    'conversations',
    'conversation_members',
    'messages',
    'notifications'
  ] loop
    if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = t) then
      execute format('alter table public.%I replica identity full', t);
      if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        if not exists (
          select 1 from pg_publication_tables
          where pubname = 'supabase_realtime'
            and schemaname = 'public'
            and tablename = t
        ) then
          execute format('alter publication supabase_realtime add table public.%I', t);
        end if;
      end if;
    end if;
  end loop;
end $$;