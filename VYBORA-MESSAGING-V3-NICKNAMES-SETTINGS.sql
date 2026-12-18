-- ============================================================================
-- VYBORA — MESSAGING V3: NICKNAMES · SETTINGS · WALLPAPERS · EXTRAS
-- ============================================================================
-- Safe, additive, idempotent migration for the existing Supabase project.
-- Preserves ALL existing conversations, messages, members, profiles and data.
-- Run in Supabase Dashboard -> SQL Editor (safe to run repeatedly).
--
-- Adds:
--   1. Nicknames: per-viewer nicknames + owner nickname lock (server-enforced).
--   2. Server-side messaging preferences (privacy / activity / notifications).
--   3. Wallpaper settings (global + per-conversation, personal + shared refs)
--      and a PRIVATE Storage bucket `vy-wallpapers` (owner-only).
--   4. Private notes, message reminders, scheduled messages, drafts,
--      saved (important) messages, conversation folders, secret conversations.
--   5. RPCs (SECURITY DEFINER, self-guarded) + Realtime publication entries.
--
-- NOTE: No existing RLS policy is disabled or weakened. No destructive change.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 0. Defensive prerequisites
-- ----------------------------------------------------------------------------
alter table public.conversation_members add column if not exists nickname_locked boolean not null default false;

-- ----------------------------------------------------------------------------
-- 1. NICKNAMES — per-viewer nicknames + owner lock
--    conversation_members.nickname  = the member's OWN nickname (visible to all)
--    vy_conversation_nicknames      = nicknames ONE member assigns to another
--    conversation_members.nickname_locked = owner lockdown (others cannot set)
-- ----------------------------------------------------------------------------
create table if not exists public.vy_conversation_nicknames (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  target_user_id uuid not null references auth.users(id) on delete cascade,
  setter_user_id uuid not null references auth.users(id) on delete cascade,
  nickname text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_vy_conv_nick unique (conversation_id, target_user_id, setter_user_id)
);
create index if not exists idx_vy_conv_nick_conv on public.vy_conversation_nicknames (conversation_id, setter_user_id);

alter table public.vy_conversation_nicknames enable row level security;

-- Only the setter may read / write their OWN nickname rows.
drop policy if exists "vy_conv_nick_select" on public.vy_conversation_nicknames;
create policy "vy_conv_nick_select"
  on public.vy_conversation_nicknames for select to authenticated
  using (setter_user_id = auth.uid());

drop policy if exists "vy_conv_nick_insert" on public.vy_conversation_nicknames;
create policy "vy_conv_nick_insert"
  on public.vy_conversation_nicknames for insert to authenticated
  with check (
    setter_user_id = auth.uid()
    and target_user_id <> auth.uid()
    and exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = vy_conversation_nicknames.conversation_id
         and cm.user_id = auth.uid()
    )
    and not exists (
      select 1 from public.conversation_members tm
       where tm.conversation_id = vy_conversation_nicknames.conversation_id
         and tm.user_id = vy_conversation_nicknames.target_user_id
         and coalesce(tm.nickname_locked, false) = true
    )
  );

drop policy if exists "vy_conv_nick_update" on public.vy_conversation_nicknames;
create policy "vy_conv_nick_update"
  on public.vy_conversation_nicknames for update to authenticated
  using (setter_user_id = auth.uid())
  with check (
    setter_user_id = auth.uid()
    and not exists (
      select 1 from public.conversation_members tm
       where tm.conversation_id = vy_conversation_nicknames.conversation_id
         and tm.user_id = vy_conversation_nicknames.target_user_id
         and coalesce(tm.nickname_locked, false) = true
    )
  );

drop policy if exists "vy_conv_nick_delete" on public.vy_conversation_nicknames;
create policy "vy_conv_nick_delete"
  on public.vy_conversation_nicknames for delete to authenticated
  using (setter_user_id = auth.uid());

-- RPC: set a nickname (self -> own member row, other -> per-viewer row).
create or replace function public.vybora_set_nickname(
  p_conversation_id uuid, p_target_user_id uuid, p_nickname text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_member boolean;
  v_locked boolean;
  v_clean  text := nullif(btrim(coalesce(p_nickname, '')), '');
begin
  select exists (
    select 1 from public.conversation_members
     where conversation_id = p_conversation_id and user_id = auth.uid()
  ) into v_member;
  if not v_member then raise exception 'not_allowed'; end if;

  if p_target_user_id = auth.uid() then
    -- Editing my own nickname is always allowed.
    update public.conversation_members
       set nickname = v_clean
     where conversation_id = p_conversation_id and user_id = auth.uid();
    return;
  end if;

  select coalesce(nickname_locked, false) into v_locked
    from public.conversation_members
   where conversation_id = p_conversation_id and user_id = p_target_user_id;
  if coalesce(v_locked, false) then raise exception 'nickname_locked'; end if;

  if v_clean is null then
    delete from public.vy_conversation_nicknames
     where conversation_id = p_conversation_id
       and target_user_id = p_target_user_id
       and setter_user_id = auth.uid();
  else
    insert into public.vy_conversation_nicknames
      (conversation_id, target_user_id, setter_user_id, nickname)
    values (p_conversation_id, p_target_user_id, auth.uid(), v_clean)
    on conflict (conversation_id, target_user_id, setter_user_id)
    do update set nickname = excluded.nickname, updated_at = now();
  end if;
end;
$$;

-- RPC: toggle MY nickname lock (owner-controlled).
create or replace function public.vybora_set_nickname_lock(
  p_conversation_id uuid, p_locked boolean)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.conversation_members
     set nickname_locked = coalesce(p_locked, false)
   where conversation_id = p_conversation_id and user_id = auth.uid();
end;
$$;

grant execute on function public.vybora_set_nickname(uuid, uuid, text) to authenticated;
grant execute on function public.vybora_set_nickname_lock(uuid, boolean) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. MESSAGING PREFERENCES — server-side, own-row only
-- ----------------------------------------------------------------------------
create table if not exists public.vy_messaging_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint chk_vy_msg_prefs_object check (jsonb_typeof(prefs) = 'object')
);
alter table public.vy_messaging_preferences enable row level security;

drop policy if exists "vy_msg_prefs_select_own" on public.vy_messaging_preferences;
create policy "vy_msg_prefs_select_own"
  on public.vy_messaging_preferences for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "vy_msg_prefs_upsert_own" on public.vy_messaging_preferences;
create policy "vy_msg_prefs_upsert_own"
  on public.vy_messaging_preferences for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "vy_msg_prefs_update_own" on public.vy_messaging_preferences;
create policy "vy_msg_prefs_update_own"
  on public.vy_messaging_preferences for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.vybora_get_message_prefs()
returns jsonb
language sql security definer set search_path = public
as $$ select coalesce((select prefs from public.vy_messaging_preferences where user_id = auth.uid()), '{}'::jsonb); $$;

create or replace function public.vybora_save_message_prefs(p_prefs jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare v_merged jsonb;
begin
  if p_prefs is null or jsonb_typeof(p_prefs) <> 'object' then
    raise exception 'invalid_prefs';
  end if;
  if octet_length(p_prefs::text) > 65536 then
    raise exception 'prefs_too_large';
  end if;
  insert into public.vy_messaging_preferences (user_id, prefs, updated_at)
  values (auth.uid(), p_prefs, now())
  on conflict (user_id) do update
    set prefs = public.vy_messaging_preferences.prefs || p_prefs,
        updated_at = now();
  select prefs into v_merged from public.vy_messaging_preferences where user_id = auth.uid();
  return coalesce(v_merged, '{}'::jsonb);
end;
$$;

grant execute on function public.vybora_get_message_prefs() to authenticated;
grant execute on function public.vybora_save_message_prefs(jsonb) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. WALLPAPER SETTINGS — personal (private) + shared (built-in refs only)
--    * personal rows: visible ONLY to their owner.
--    * shared rows:   stored on the conversation itself (conversations.settings)
--                     and therefore readable/writable by all members (existing RLS).
-- ----------------------------------------------------------------------------
create table if not exists public.vy_wallpaper_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists uq_vy_wp_global on public.vy_wallpaper_settings (user_id) where conversation_id is null;
create unique index if not exists uq_vy_wp_conv   on public.vy_wallpaper_settings (user_id, conversation_id) where conversation_id is not null;

alter table public.vy_wallpaper_settings enable row level security;

drop policy if exists "vy_wp_own" on public.vy_wallpaper_settings;
create policy "vy_wp_own"
  on public.vy_wallpaper_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- RPCs for personal wallpaper read/write (validated, self-guarded).
create or replace function public.vybora_get_wallpaper(p_conversation_id uuid default null)
returns jsonb
language sql security definer set search_path = public
as $$
  select coalesce((
    select config from public.vy_wallpaper_settings
     where user_id = auth.uid()
       and ((p_conversation_id is null and conversation_id is null)
            or conversation_id = p_conversation_id)
     limit 1
  ), '{}'::jsonb);
$$;

create or replace function public.vybora_set_wallpaper(p_conversation_id uuid, p_config jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_config is null or jsonb_typeof(p_config) <> 'object' then raise exception 'invalid_config'; end if;
  if octet_length(p_config::text) > 32768 then raise exception 'config_too_large'; end if;
  if p_conversation_id is not null and not exists (
    select 1 from public.conversation_members
     where conversation_id = p_conversation_id and user_id = auth.uid()
  ) then raise exception 'not_allowed'; end if;

  insert into public.vy_wallpaper_settings (user_id, conversation_id, config, updated_at)
  values (auth.uid(), p_conversation_id, p_config, now())
  on conflict (user_id, conversation_id) do update
    set config = excluded.config, updated_at = now();
end;
$$;

grant execute on function public.vybora_get_wallpaper(uuid) to authenticated;
grant execute on function public.vybora_set_wallpaper(uuid, jsonb) to authenticated;

-- Shared wallpaper: stored on conversations.settings -> 'wallpaper' (members only).
create or replace function public.vybora_set_shared_wallpaper(p_conversation_id uuid, p_config jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_kind text;
begin
  if p_config is null or jsonb_typeof(p_config) <> 'object' then raise exception 'invalid_config'; end if;
  -- Shared wallpapers may only reference BUILT-IN gallery ids (never private uploads).
  v_kind := coalesce(p_config->>'kind', 'builtin');
  if v_kind <> 'builtin' then raise exception 'shared_builtin_only'; end if;
  if not exists (
    select 1 from public.conversation_members
     where conversation_id = p_conversation_id and user_id = auth.uid()
  ) then raise exception 'not_allowed'; end if;

  update public.conversations
     set settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object('wallpaper', p_config)
   where id = p_conversation_id;
end;
$$;
grant execute on function public.vybora_set_shared_wallpaper(uuid, jsonb) to authenticated;

-- --- Private Storage bucket for personal wallpaper uploads (owner-only) -----
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vy-wallpapers', 'vy-wallpapers', false, 8388608,
        array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict (id) do nothing;

drop policy if exists "vy_wp_obj_select_own" on storage.objects;
create policy "vy_wp_obj_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'vy-wallpapers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "vy_wp_obj_insert_own" on storage.objects;
create policy "vy_wp_obj_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'vy-wallpapers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "vy_wp_obj_update_own" on storage.objects;
create policy "vy_wp_obj_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'vy-wallpapers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "vy_wp_obj_delete_own" on storage.objects;
create policy "vy_wp_obj_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'vy-wallpapers' and (storage.foldername(name))[1] = auth.uid()::text);

-- ----------------------------------------------------------------------------
-- 4. EXTRAS — notes, reminders, scheduled, drafts, saved, folders, secret
-- ----------------------------------------------------------------------------

-- 4.1 Private notes (owner only)
create table if not exists public.vy_conversation_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  note text,
  updated_at timestamptz not null default now(),
  constraint uq_vy_note unique (user_id, conversation_id)
);
alter table public.vy_conversation_notes enable row level security;
drop policy if exists "vy_note_own" on public.vy_conversation_notes;
create policy "vy_note_own" on public.vy_conversation_notes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 4.2 Message reminders (owner only)
create table if not exists public.vy_message_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  message_id uuid references public.messages(id) on delete cascade,
  note text,
  remind_at timestamptz not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_vy_reminders_due on public.vy_message_reminders (user_id, done, remind_at);
alter table public.vy_message_reminders enable row level security;
drop policy if exists "vy_reminders_own" on public.vy_message_reminders;
create policy "vy_reminders_own" on public.vy_message_reminders for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 4.3 Scheduled messages (owner only; dispatched server-side when due)
create table if not exists public.vy_scheduled_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  send_at timestamptz not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists idx_vy_scheduled_due on public.vy_scheduled_messages (status, send_at);
alter table public.vy_scheduled_messages enable row level security;
drop policy if exists "vy_scheduled_own" on public.vy_scheduled_messages;
create policy "vy_scheduled_own" on public.vy_scheduled_messages for all to authenticated
  using (sender_id = auth.uid()) with check (sender_id = auth.uid());

-- RPC: schedule a message for a conversation the caller belongs to.
create or replace function public.vybora_schedule_message(
  p_conversation_id uuid, p_payload jsonb, p_send_at timestamptz)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then raise exception 'invalid_payload'; end if;
  if p_send_at is null or p_send_at <= now() then raise exception 'invalid_time'; end if;
  if not exists (
    select 1 from public.conversation_members
     where conversation_id = p_conversation_id and user_id = auth.uid()
  ) then raise exception 'not_allowed'; end if;

  insert into public.vy_scheduled_messages (conversation_id, sender_id, payload, send_at)
  values (p_conversation_id, auth.uid(), p_payload, p_send_at)
  returning id into v_id;
  return v_id;
end;
$$;
grant execute on function public.vybora_schedule_message(uuid, jsonb, timestamptz) to authenticated;

-- RPC: dispatch all due scheduled messages (safe to call repeatedly;
-- wire to pg_cron if available, otherwise the client triggers it on load).
create or replace function public.vybora_dispatch_due_scheduled_messages()
returns integer
language plpgsql security definer set search_path = public
as $$
declare r record; n integer := 0;
begin
  for r in
    select * from public.vy_scheduled_messages
     where status = 'pending' and send_at <= now()
     order by send_at asc
     limit 200
  loop
    insert into public.messages (conversation_id, sender_id, message_type, body, content, metadata)
    values (
      r.conversation_id,
      r.sender_id,
      coalesce(r.payload->>'message_type', 'text'),
      coalesce(r.payload->>'body', r.payload->>'content', ''),
      coalesce(r.payload->>'content', r.payload->>'body', ''),
      coalesce(r.payload->'metadata', '{}'::jsonb) || jsonb_build_object('scheduled', true)
    );
    update public.vy_scheduled_messages set status = 'sent', sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;
-- Dispatch inserts messages on behalf of every sender: server/scheduler only.
revoke all on function public.vybora_dispatch_due_scheduled_messages() from public, anon, authenticated;
grant execute on function public.vybora_dispatch_due_scheduled_messages() to service_role;

-- 4.4 Drafts (owner only)
create table if not exists public.vy_message_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  body text,
  reply_to_id uuid references public.messages(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint uq_vy_draft unique (user_id, conversation_id)
);
alter table public.vy_message_drafts enable row level security;
drop policy if exists "vy_drafts_own" on public.vy_message_drafts;
create policy "vy_drafts_own" on public.vy_message_drafts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 4.5 Saved / important messages (owner only; searchable collection)
create table if not exists public.vy_saved_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  saved_at timestamptz not null default now(),
  constraint uq_vy_saved unique (user_id, message_id)
);
alter table public.vy_saved_messages enable row level security;
drop policy if exists "vy_saved_own" on public.vy_saved_messages;
create policy "vy_saved_own" on public.vy_saved_messages for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 4.6 Conversation folders (owner only) + mapping
create table if not exists public.vy_conversation_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  icon text,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.vy_conversation_folders enable row level security;
drop policy if exists "vy_folders_own" on public.vy_conversation_folders;
create policy "vy_folders_own" on public.vy_conversation_folders for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.vy_conversation_folder_map (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null references public.vy_conversation_folders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uq_vy_folder_map unique (folder_id, conversation_id)
);
alter table public.vy_conversation_folder_map enable row level security;
drop policy if exists "vy_folder_map_own" on public.vy_conversation_folder_map;
create policy "vy_folder_map_own" on public.vy_conversation_folder_map for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 4.7 Secret conversations (access controlled: PIN hash is stored CLIENT-side only;
--     the server only records which conversations the user marked as secret).
create table if not exists public.vy_secret_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uq_vy_secret unique (user_id, conversation_id)
);
alter table public.vy_secret_conversations enable row level security;
drop policy if exists "vy_secret_own" on public.vy_secret_conversations;
create policy "vy_secret_own" on public.vy_secret_conversations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 5. Disappearing messages — set TTL on the conversation + purge expired
-- ----------------------------------------------------------------------------
create or replace function public.vybora_set_disappearing(p_conversation_id uuid, p_seconds integer)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_seconds is null or p_seconds < 0 then raise exception 'invalid_ttl'; end if;
  if not exists (
    select 1 from public.conversation_members
     where conversation_id = p_conversation_id and user_id = auth.uid()
  ) then raise exception 'not_allowed'; end if;

  update public.conversations
     set settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object('disappearingTtl', coalesce(p_seconds, 0))
   where id = p_conversation_id;

  -- Stamp expiry on existing messages when a TTL is enabled.
  if p_seconds > 0 then
    update public.messages
       set expires_at = created_at + make_interval(secs => p_seconds)
     where conversation_id = p_conversation_id
       and expires_at is null;
  else
    update public.messages set expires_at = null where conversation_id = p_conversation_id;
  end if;
end;
$$;
grant execute on function public.vybora_set_disappearing(uuid, integer) to authenticated;

create or replace function public.vybora_purge_expired_messages()
returns integer
language plpgsql security definer set search_path = public
as $$
declare n integer;
begin
  update public.messages
     set is_deleted = true, deleted_for_everyone = true, deleted_at = now(),
         body = '', content = null, media_url = null, metadata = '{}'::jsonb
   where expires_at is not null and expires_at <= now() and coalesce(is_deleted, false) = false;
  get diagnostics n = row_count;
  return n;
end;
$$;
-- Purge rewrites message bodies globally: server/scheduler only.
revoke all on function public.vybora_purge_expired_messages() from public, anon, authenticated;
grant execute on function public.vybora_purge_expired_messages() to service_role;

-- ----------------------------------------------------------------------------
-- 6. Realtime publication (guarded, non-destructive)
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'vy_conversation_nicknames', 'vy_messaging_preferences',
    'vy_wallpaper_settings', 'vy_saved_messages', 'vy_conversation_notes'
  ] loop
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (
         select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
       ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;


-- ----------------------------------------------------------------------------
-- V35 hardening: explicit authenticated privileges + RLS verification (additive)
-- ----------------------------------------------------------------------------
-- Ensures PostgREST authenticated role can access V3 messaging tables under RLS.
-- No policies are weakened; no existing data is changed.

grant usage on schema public to authenticated;

do $$
declare
  t text;
  tables text[] := array[
    'vy_conversation_nicknames',
    'vy_messaging_preferences',
    'vy_wallpaper_settings',
    'vy_message_reminders',
    'vy_scheduled_messages',
    'vy_conversation_notes',
    'vy_message_drafts',
    'vy_saved_messages',
    'vy_conversation_folders',
    'vy_conversation_folder_map',
    'vy_secret_conversations',
    'vy_message_requests'
  ];
begin
  foreach t in array tables loop
    if exists (
      select 1 from information_schema.tables
      where table_schema='public' and table_name=t
    ) then
      execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    end if;
  end loop;
end $$;

-- Message requests table (additive; used by Messaging Settings inbox)
create table if not exists public.vy_message_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  preview text,
  status text not null default 'pending' check (status in ('pending','accepted','deleted','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_vy_msgreq_recipient on public.vy_message_requests (recipient_id, status, created_at desc);
create index if not exists idx_vy_msgreq_sender on public.vy_message_requests (sender_id, created_at desc);
alter table public.vy_message_requests enable row level security;

drop policy if exists "vy_msgreq_select_own" on public.vy_message_requests;
create policy "vy_msgreq_select_own" on public.vy_message_requests
  for select to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists "vy_msgreq_insert_sender" on public.vy_message_requests;
create policy "vy_msgreq_insert_sender" on public.vy_message_requests
  for insert to authenticated
  with check (sender_id = auth.uid());

drop policy if exists "vy_msgreq_update_parties" on public.vy_message_requests;
create policy "vy_msgreq_update_parties" on public.vy_message_requests
  for update to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid())
  with check (sender_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists "vy_msgreq_delete_parties" on public.vy_message_requests;
create policy "vy_msgreq_delete_parties" on public.vy_message_requests
  for delete to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());

grant select, insert, update, delete on table public.vy_message_requests to authenticated;

-- Re-assert RLS enabled (idempotent) for V3 tables
do $$
declare t text;
begin
  foreach t in array array[
    'vy_conversation_nicknames','vy_messaging_preferences','vy_wallpaper_settings',
    'vy_message_reminders','vy_scheduled_messages','vy_conversation_notes',
    'vy_message_drafts','vy_saved_messages','vy_conversation_folders',
    'vy_conversation_folder_map','vy_secret_conversations','vy_message_requests'
  ] loop
    if exists (select 1 from information_schema.tables where table_schema='public' and table_name=t) then
      execute format('alter table public.%I enable row level security', t);
    end if;
  end loop;
end $$;

-- Ensure RPC execute grants (idempotent)
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='vybora_set_nickname') then
    execute 'grant execute on function public.vybora_set_nickname(uuid, uuid, text) to authenticated';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='vybora_set_nickname_lock') then
    execute 'grant execute on function public.vybora_set_nickname_lock(uuid, boolean) to authenticated';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='vybora_get_message_prefs') then
    execute 'grant execute on function public.vybora_get_message_prefs() to authenticated';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='vybora_save_message_prefs') then
    execute 'grant execute on function public.vybora_save_message_prefs(jsonb) to authenticated';
  end if;
  -- Dispatch/purge must stay scheduler-only; explicitly keep them away from clients.
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='vybora_dispatch_due_scheduled_messages') then
    execute 'revoke all on function public.vybora_dispatch_due_scheduled_messages() from public, anon, authenticated';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='vybora_purge_expired_messages') then
    execute 'revoke all on function public.vybora_purge_expired_messages() from public, anon, authenticated';
  end if;
end $$;

-- Add vy_message_requests to realtime publication if present (additive)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and exists (select 1 from information_schema.tables where table_schema='public' and table_name='vy_message_requests')
     and not exists (
       select 1 from pg_publication_tables
        where pubname='supabase_realtime' and schemaname='public' and tablename='vy_message_requests'
     ) then
    execute 'alter publication supabase_realtime add table public.vy_message_requests';
  end if;
end $$;

commit;
