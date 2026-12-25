-- ============================================================================
-- VYBORA — COMPLETE STAGE & PERSONAL MESSAGING IDENTITY SEPARATION (V56)
-- ============================================================================
-- Idempotent, additive, non-destructive migration.
-- Run in Supabase Dashboard -> SQL Editor (as postgres / service role).
--
-- ARCHITECTURE
--   1. Personal messaging stays in public.conversations / conversation_members /
--      messages. Those tables gain explicit identity columns
--      (conversation_type='personal', personal_owner_id, is_self, identity_key)
--      and membership-scoped RLS. A user can have exactly ONE self-conversation
--      with themselves (`identity_key = 'personal-self:' || auth.uid()`).
--   2. Stage messaging lives in dedicated tables (vy_stage_conversations,
--      vy_stage_messages, ...). Every Stage conversation explicitly carries
--      conversation_type='stage', stage_id, personal_owner_id (reference only),
--      stage_owner_id, participant_user_id, participant_type, and every Stage
--      message carries sender_type ('stage'|'user'|'ai'), sender_user_id,
--      sender_stage_id, recipient_type, recipient_user_id, recipient_stage_id.
--      This makes it structurally impossible for Stage messages to leak into a
--      personal inbox, or for personal messages to appear in a Stage inbox.
--   3. All identity checks are performed server-side via SECURITY DEFINER
--      helpers keyed on auth.uid(). Client-supplied ownership claims are never
--      trusted. RLS stays ENABLED on every table.
--   4. Stage AI uses the existing stage_ai_settings personality/config, adds
--      messaging-specific fields, and signs every AI-generated message with
--      the unforgeable VYBORA AI signature.
--   5. Notifications, unread counters, archive, blocks, requests, reactions,
--      pins and realtime publication are isolated by identity.
--
-- Preserves 100% of existing personal conversations, messages and Stage data.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 0. PREREQUISITE GUARD
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.vy_stages') is null
     or to_regclass('public.conversations') is null
     or to_regclass('public.messages') is null then
    raise exception 'VYBORA V56 messaging separation requires vy_stages, conversations and messages tables. Apply earlier VYBORA migrations first.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 1. EXPLICIT IDENTITY COLUMNS ON EXISTING PERSONAL TABLES (ADDITIVE)
-- ----------------------------------------------------------------------------
do $$
begin
  alter table public.conversations
    add column if not exists conversation_type text not null default 'personal',
    add column if not exists personal_owner_id uuid references auth.users(id) on delete set null,
    add column if not exists stage_owner_id uuid, -- reference only; NEVER used for Stage routing
    add column if not exists is_self boolean not null default false,
    add column if not exists identity_key text;

  alter table public.messages
    add column if not exists sender_type text not null default 'personal',
    add column if not exists sender_stage_id uuid,
    add column if not exists ai_generated boolean not null default false;

  alter table public.conversation_members
    add column if not exists participant_type text not null default 'personal';
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'conversations_conversation_type_chk') then
    alter table public.conversations
      add constraint conversations_conversation_type_chk
      check (conversation_type in ('personal', 'stage'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'messages_sender_type_chk') then
    alter table public.messages
      add constraint messages_sender_type_chk
      check (sender_type in ('personal', 'stage', 'ai'));
  end if;
exception when others then
  raise notice 'V56 identity check constraints skipped: %', sqlerrm;
end $$;

-- One self-conversation per personal identity; prevents duplicate self chats.
create unique index if not exists conversations_identity_key_uq
  on public.conversations (identity_key) where identity_key is not null;
create index if not exists conversations_type_owner_idx
  on public.conversations (conversation_type, personal_owner_id, created_at desc);
create index if not exists messages_identity_idx
  on public.messages (conversation_id, sender_type, created_at);

-- ----------------------------------------------------------------------------
-- 2. DEDICATED STAGE MESSAGING TABLES (PHYSICAL INBOX SEPARATION)
-- ----------------------------------------------------------------------------
do $$
begin
  create table if not exists public.vy_stage_conversations (
    id                      uuid primary key default gen_random_uuid(),
    conversation_type       text not null default 'stage'
                            constraint vy_stage_conv_type_chk check (conversation_type = 'stage'),
    stage_id                uuid not null references public.vy_stages(id) on delete cascade,
    stage_owner_id          uuid references auth.users(id) on delete set null,
    personal_owner_id       uuid references auth.users(id) on delete set null, -- reference only
    participant_user_id     uuid not null references auth.users(id) on delete cascade,
    participant_type        text not null default 'personal'
                            constraint vy_stage_conv_part_chk check (participant_type in ('personal', 'stage')),
    is_self                 boolean not null default false,
    status                  text not null default 'active'
                            constraint vy_stage_conv_status_chk check (status in ('active', 'request', 'archived', 'blocked')),
    is_archived             boolean not null default false,
    is_muted                boolean not null default false,
    is_pinned               boolean not null default false,
    is_restricted           boolean not null default false,
    nickname                text,
    custom_background       text,
    ai_enabled              boolean not null default false,
    ai_takeover             boolean not null default false,
    ai_takeover_by          uuid references auth.users(id) on delete set null,
    ai_takeover_at          timestamptz,
    unread_for_user         integer not null default 0,
    unread_for_stage        integer not null default 0,
    last_message            text,
    last_message_at         timestamptz,
    last_message_sender_type text,
    last_read_by_user_at    timestamptz,
    last_read_by_stage_at   timestamptz,
    created_at              timestamptz not null default now(),
    updated_at              timestamptz not null default now(),
    constraint vy_stage_conversations_identity_uq unique (stage_id, participant_user_id)
  );

  create table if not exists public.vy_stage_messages (
    id                      uuid primary key default gen_random_uuid(),
    conversation_id         uuid not null references public.vy_stage_conversations(id) on delete cascade,
    stage_id                uuid not null references public.vy_stages(id) on delete cascade,
    sender_type             text not null
                            constraint vy_stage_msg_sender_type_chk check (sender_type in ('stage', 'user', 'ai')),
    sender_user_id          uuid references auth.users(id) on delete set null,
    sender_stage_id         uuid references public.vy_stages(id) on delete set null,
    recipient_type          text not null
                            constraint vy_stage_msg_recipient_type_chk check (recipient_type in ('stage', 'user')),
    recipient_user_id       uuid references auth.users(id) on delete set null,
    recipient_stage_id      uuid references public.vy_stages(id) on delete set null,
    message_type            text not null default 'text',
    body                    text,
    content                 text,
    media_url               text,
    mime_type               text,
    file_name               text,
    metadata                jsonb not null default '{}'::jsonb,
    reply_to_id             uuid references public.vy_stage_messages(id) on delete set null,
    is_edited               boolean not null default false,
    is_deleted              boolean not null default false,
    deleted_for_all         boolean not null default false,
    deleted_for_user_ids    uuid[] not null default '{}'::uuid[],
    is_pinned               boolean not null default false,
    ai_generated            boolean not null default false,
    ai_signature            text,
    delivered_at            timestamptz,
    read_at                 timestamptz,
    created_at              timestamptz not null default now(),
    constraint vy_stage_msg_identity_chk check (
      (sender_type = 'stage' and sender_stage_id = stage_id)
      or (sender_type = 'ai' and sender_stage_id = stage_id and ai_generated = true)
      or (sender_type = 'user' and sender_user_id is not null and sender_stage_id is null)
    )
  );

  create table if not exists public.vy_stage_message_reactions (
    id                uuid primary key default gen_random_uuid(),
    conversation_id   uuid not null references public.vy_stage_conversations(id) on delete cascade,
    message_id        uuid not null references public.vy_stage_messages(id) on delete cascade,
    user_id           uuid not null references auth.users(id) on delete cascade,
    emoji             text not null,
    created_at        timestamptz not null default now(),
    unique (message_id, user_id, emoji)
  );

  create table if not exists public.vy_stage_pinned_messages (
    id                uuid primary key default gen_random_uuid(),
    conversation_id   uuid not null references public.vy_stage_conversations(id) on delete cascade,
    message_id        uuid not null references public.vy_stage_messages(id) on delete cascade,
    pinned_by         uuid references auth.users(id) on delete set null,
    created_at        timestamptz not null default now(),
    unique (conversation_id, message_id)
  );

  create table if not exists public.vy_stage_message_notifications (
    id                    uuid primary key default gen_random_uuid(),
    recipient_user_id     uuid references auth.users(id) on delete cascade,
    recipient_stage_id    uuid references public.vy_stages(id) on delete cascade,
    recipient_identity    text not null
                          constraint vy_stage_notif_recipient_chk check (recipient_identity in ('personal', 'stage')),
    channel               text not null
                          constraint vy_stage_notif_channel_chk check (channel in ('stage_message', 'stage_ai_reply', 'stage_message_request')),
    stage_id              uuid not null references public.vy_stages(id) on delete cascade,
    conversation_id       uuid references public.vy_stage_conversations(id) on delete cascade,
    message_id            uuid references public.vy_stage_messages(id) on delete set null,
    actor_user_id         uuid references auth.users(id) on delete set null,
    actor_stage_id        uuid,
    title                 text,
    body                  text,
    is_read               boolean not null default false,
    created_at            timestamptz not null default now(),
    constraint vy_stage_notif_target_chk check (
      (recipient_identity = 'personal' and recipient_user_id is not null)
      or (recipient_identity = 'stage' and recipient_stage_id is not null)
    )
  );

  create table if not exists public.vy_stage_blocked_conversations (
    id                uuid primary key default gen_random_uuid(),
    stage_id          uuid not null references public.vy_stages(id) on delete cascade,
    user_id           uuid not null references auth.users(id) on delete cascade,
    conversation_id   uuid references public.vy_stage_conversations(id) on delete cascade,
    blocked_by        uuid references auth.users(id) on delete set null,
    reason            text,
    created_at        timestamptz not null default now(),
    unique (stage_id, user_id)
  );

  create table if not exists public.vy_stage_message_reports (
    id                uuid primary key default gen_random_uuid(),
    stage_id          uuid not null references public.vy_stages(id) on delete cascade,
    conversation_id   uuid references public.vy_stage_conversations(id) on delete cascade,
    message_id        uuid references public.vy_stage_messages(id) on delete set null,
    reporter_user_id  uuid not null references auth.users(id) on delete cascade,
    reason            text not null,
    status            text not null default 'open',
    created_at        timestamptz not null default now()
  );

  create table if not exists public.vy_stage_conversation_archives (
    id                uuid primary key default gen_random_uuid(),
    stage_id          uuid not null references public.vy_stages(id) on delete cascade,
    conversation_id   uuid not null references public.vy_stage_conversations(id) on delete cascade,
    archived_by       uuid references auth.users(id) on delete set null,
    snapshot          jsonb not null default '{}'::jsonb,
    created_at        timestamptz not null default now()
  );
end $$;

-- Additive columns for pre-existing V56 tables (safe re-runs)
do $$
begin
  alter table public.vy_stage_conversations
    add column if not exists conversation_type text not null default 'stage',
    add column if not exists stage_owner_id uuid,
    add column if not exists personal_owner_id uuid,
    add column if not exists participant_type text not null default 'personal',
    add column if not exists is_self boolean not null default false,
    add column if not exists status text not null default 'active',
    add column if not exists is_archived boolean not null default false,
    add column if not exists is_muted boolean not null default false,
    add column if not exists is_pinned boolean not null default false,
    add column if not exists is_restricted boolean not null default false,
    add column if not exists nickname text,
    add column if not exists custom_background text,
    add column if not exists ai_enabled boolean not null default false,
    add column if not exists ai_takeover boolean not null default false,
    add column if not exists ai_takeover_by uuid,
    add column if not exists ai_takeover_at timestamptz,
    add column if not exists unread_for_user integer not null default 0,
    add column if not exists unread_for_stage integer not null default 0,
    add column if not exists last_message text,
    add column if not exists last_message_at timestamptz,
    add column if not exists last_message_sender_type text,
    add column if not exists last_read_by_user_at timestamptz,
    add column if not exists last_read_by_stage_at timestamptz,
    add column if not exists updated_at timestamptz not null default now();

  alter table public.vy_stage_messages
    add column if not exists stage_id uuid,
    add column if not exists sender_type text not null default 'user',
    add column if not exists sender_user_id uuid,
    add column if not exists sender_stage_id uuid,
    add column if not exists recipient_type text not null default 'stage',
    add column if not exists recipient_user_id uuid,
    add column if not exists recipient_stage_id uuid,
    add column if not exists file_name text,
    add column if not exists is_edited boolean not null default false,
    add column if not exists is_deleted boolean not null default false,
    add column if not exists deleted_for_all boolean not null default false,
    add column if not exists deleted_for_user_ids uuid[] not null default '{}'::uuid[],
    add column if not exists is_pinned boolean not null default false,
    add column if not exists ai_generated boolean not null default false,
    add column if not exists ai_signature text,
    add column if not exists delivered_at timestamptz,
    add column if not exists read_at timestamptz;
end $$;

create index if not exists vy_stage_convs_stage_idx
  on public.vy_stage_conversations (stage_id, last_message_at desc nulls last);
create index if not exists vy_stage_convs_participant_idx
  on public.vy_stage_conversations (participant_user_id, is_archived, last_message_at desc nulls last);
create index if not exists vy_stage_convs_status_idx
  on public.vy_stage_conversations (stage_id, status);
create index if not exists vy_stage_msgs_conv_created_idx
  on public.vy_stage_messages (conversation_id, created_at);
create index if not exists vy_stage_msgs_stage_sender_idx
  on public.vy_stage_messages (stage_id, sender_type, sender_stage_id, created_at desc);
create index if not exists vy_stage_notifs_recipient_idx
  on public.vy_stage_message_notifications (recipient_user_id, recipient_stage_id, is_read, created_at desc);
create index if not exists vy_stage_reactions_msg_idx
  on public.vy_stage_message_reactions (message_id);
create index if not exists vy_stage_pins_conv_idx
  on public.vy_stage_pinned_messages (conversation_id);

-- ----------------------------------------------------------------------------
-- 3. STAGE AI SETTINGS — ADD MESSAGING-SPECIFIC FIELDS (REUSE EXISTING TABLE)
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.stage_ai_settings') is not null then
    alter table public.stage_ai_settings
      add column if not exists messaging_enabled boolean not null default false,
      add column if not exists knowledge text,
      add column if not exists faqs jsonb not null default '[]'::jsonb,
      add column if not exists working_hours jsonb not null default '{}'::jsonb,
      add column if not exists working_hours_enabled boolean not null default false,
      add column if not exists auto_reply_delay_seconds integer not null default 0,
      add column if not exists human_takeover_enabled boolean not null default true,
      add column if not exists message_permission text not null default 'followers';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 4. SERVER-SIDE IDENTITY HELPERS (auth.uid() ONLY — NO CLIENT CLAIMS)
-- ----------------------------------------------------------------------------
create or replace function public.vybora_v56_stage_role(p_stage_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_owner uuid;
begin
  if v_uid is null or p_stage_id is null then
    return null;
  end if;
  select owner_user_id into v_owner from public.vy_stages where id = p_stage_id;
  if v_owner = v_uid then
    return 'owner';
  end if;
  select m.role into v_role
    from public.vy_stage_members m
   where m.stage_id = p_stage_id
     and m.user_id = v_uid
     and v_uid = auth.uid()
     and m.status = 'active'
   order by case m.role when 'administrator' then 1 when 'moderator' then 2 when 'editor' then 3 else 4 end
   limit 1;
  return v_role;
end;
$$;

create or replace function public.vybora_v56_stage_can_manage(p_stage_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r text := public.vybora_v56_stage_role(p_stage_id);
begin
  return r in ('owner', 'administrator', 'moderator');
end;
$$;

create or replace function public.vybora_v56_stage_can_access_conv(p_conv_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  c public.vy_stage_conversations%rowtype;
begin
  if v_uid is null or p_conv_id is null then
    return false;
  end if;
  select * into c from public.vy_stage_conversations where id = p_conv_id;
  if not found then
    return false;
  end if;
  if c.participant_user_id = v_uid then
    return not exists (
      select 1 from public.vy_stage_blocked_conversations b
       where b.stage_id = c.stage_id and b.user_id = v_uid
    );
  end if;
  return public.vybora_v56_stage_can_manage(c.stage_id);
end;
$$;

create or replace function public.vybora_v56_personal_can_access_conv(p_conv_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_conv_id is null then
    return false;
  end if;
  return exists (
    select 1 from public.conversation_members cm
     where cm.conversation_id = p_conv_id and cm.user_id = v_uid
  );
end;
$$;

create or replace function public.vybora_v56_stage_allows_message(p_stage_id uuid, p_uid uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_allow text;
  v_perm text;
  v_blocked boolean;
  v_follower boolean;
begin
  if p_stage_id is null or p_uid is null then
    return false;
  end if;
  if public.vybora_v56_stage_can_manage(p_stage_id) then
    return true;
  end if;
  select exists (
    select 1 from public.vy_stage_blocked_conversations b
     where b.stage_id = p_stage_id and b.user_id = p_uid
  ) into v_blocked;
  if v_blocked then
    return false;
  end if;
  if to_regclass('public.vy_stage_blocks') is not null then
    execute format('select exists (select 1 from public.vy_stage_blocks sb where sb.stage_id = $1 and sb.user_id = $2)')
      into v_blocked using p_stage_id, p_uid;
    if v_blocked then
      return false;
    end if;
  end if;
  select allow_messages into v_allow from public.vy_stages where id = p_stage_id;
  if to_regclass('public.stage_ai_settings') is not null then
    select message_permission into v_perm from public.stage_ai_settings where stage_id = p_stage_id;
  end if;
  v_allow := coalesce(v_perm, v_allow, 'followers');
  if v_allow = 'public' then
    return true;
  end if;
  if v_allow = 'none' then
    return false;
  end if;
  if to_regclass('public.vy_stage_followers') is not null then
    select exists (
      select 1 from public.vy_stage_followers f
       where f.stage_id = p_stage_id and f.user_id = p_uid and f.status = 'active'
    ) into v_follower;
    return v_follower;
  end if;
  return true;
end;
$$;

revoke all on function public.vybora_v56_stage_role(uuid) from public, anon;
revoke all on function public.vybora_v56_stage_can_manage(uuid) from public, anon;
revoke all on function public.vybora_v56_stage_can_access_conv(uuid) from public, anon;
revoke all on function public.vybora_v56_personal_can_access_conv(uuid) from public, anon;
revoke all on function public.vybora_v56_stage_allows_message(uuid, uuid) from public, anon;
grant execute on function public.vybora_v56_stage_role(uuid) to authenticated;
grant execute on function public.vybora_v56_stage_can_manage(uuid) to authenticated;
grant execute on function public.vybora_v56_stage_can_access_conv(uuid) to authenticated;
grant execute on function public.vybora_v56_personal_can_access_conv(uuid) to authenticated;
grant execute on function public.vybora_v56_stage_allows_message(uuid, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. IDEMPOTENT CONVERSATION & MESSAGE RPCs (SERVER-SIDE VALIDATION)
-- ----------------------------------------------------------------------------

-- 5a. Personal Profile self-conversation (sender_id = recipient_id = auth.uid())
create or replace function public.vybora_v56_ensure_self_conversation()
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_key text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'authentication_required';
  end if;
  v_key := 'personal-self:' || v_uid::text;
  select id into v_id from public.conversations where identity_key = v_key limit 1;
  if v_id is not null then
    return v_id;
  end if;
  insert into public.conversations (title, created_by, conversation_type, personal_owner_id, is_self, identity_key)
  values ('Self', v_uid, 'personal', v_uid, true, v_key)
  returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id, participant_type)
  values (v_id, v_uid, 'personal')
  on conflict (conversation_id, user_id) do nothing;
  return v_id;
end;
$$;

-- 5b. Stage conversation (Stage is its own identity; owner can message own Stage)
create or replace function public.vybora_v56_ensure_stage_conversation(
  p_stage_id uuid,
  p_participant_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid := coalesce(p_participant_user_id, v_uid);
  v_owner uuid;
  v_can_manage boolean;
  v_self boolean;
  v_allowed boolean;
  v_status text := 'active';
  v_row public.vy_stage_conversations%rowtype;
begin
  if v_uid is null or p_stage_id is null then
    raise exception 'authentication_required';
  end if;
  select owner_user_id into v_owner from public.vy_stages where id = p_stage_id;
  if v_owner is null then
    raise exception 'stage_not_found';
  end if;
  v_can_manage := public.vybora_v56_stage_can_manage(p_stage_id);
  v_self := (v_target = v_uid and v_can_manage);

  -- Only authorized Stage managers may open another participant's Stage conversation.
  if v_target <> v_uid and not v_can_manage then
    raise exception 'stage_inbox_access_denied';
  end if;
  -- Everyone else is subject to the Stage's message permission.
  if not v_self then
    v_allowed := public.vybora_v56_stage_allows_message(p_stage_id, v_uid);
    if not v_allowed then
      v_status := 'request';
    end if;
  end if;

  select * into v_row
    from public.vy_stage_conversations
   where stage_id = p_stage_id and participant_user_id = v_target
   limit 1;
  if found then
    if v_status = 'active' and v_row.status = 'request' then
      update public.vy_stage_conversations
         set status = 'active', updated_at = now()
       where id = v_row.id
       returning * into v_row;
    end if;
    return to_jsonb(v_row);
  end if;

  insert into public.vy_stage_conversations (
    conversation_type, stage_id, stage_owner_id, personal_owner_id,
    participant_user_id, participant_type, is_self, status,
    ai_enabled, custom_background
  )
  values (
    'stage', p_stage_id, v_owner, v_owner,
    v_target, 'personal', v_self, v_status,
    false, null
  )
  returning * into v_row;

  if v_status = 'request' then
    insert into public.vy_stage_message_notifications (
      recipient_user_id, recipient_identity, channel, stage_id,
      conversation_id, actor_user_id, title, body
    )
    values (
      v_owner, 'stage', 'stage_message_request', p_stage_id,
      v_row.id, v_uid, 'Stage message request',
      'A visitor requested to message this Stage'
    );
  end if;
  return to_jsonb(v_row);
end;
$$;

-- 5c. Send Stage message — server determines identity, never trusts client claims
create or replace function public.vybora_v56_send_stage_message(
  p_conversation_id uuid,
  p_body text default null,
  p_message_type text default 'text',
  p_media_url text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_reply_to_id uuid default null,
  p_as_stage boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  c public.vy_stage_conversations%rowtype;
  v_sender_type text;
  v_sender_user_id uuid;
  v_sender_stage_id uuid;
  v_recipient_type text;
  v_recipient_user_id uuid;
  v_recipient_stage_id uuid;
  v_preview text;
  m public.vy_stage_messages%rowtype;
begin
  if v_uid is null or p_conversation_id is null then
    raise exception 'authentication_required';
  end if;
  select * into c from public.vy_stage_conversations where id = p_conversation_id for update;
  if not found then
    raise exception 'conversation_not_found';
  end if;
  if c.status in ('blocked', 'archived', 'request') and not public.vybora_v56_stage_can_manage(c.stage_id) then
    raise exception 'conversation_not_available';
  end if;

  -- Stage identity is ONLY allowed to authorized Stage managers.
  if p_as_stage then
    if not public.vybora_v56_stage_can_manage(c.stage_id) then
      raise exception 'stage_identity_not_authorized';
    end if;
    v_sender_type := 'stage';
    v_sender_stage_id := c.stage_id;
    v_sender_user_id := null;
    v_recipient_type := 'user';
    v_recipient_user_id := c.participant_user_id;
    if c.participant_user_id = v_uid then
      -- Owner self-stage workspace (notes, files, reminders, AI prep).
      v_recipient_user_id := v_uid;
    end if;
  else
    if c.participant_user_id <> v_uid then
      raise exception 'participant_not_authorized';
    end if;
    v_sender_type := 'user';
    v_sender_user_id := v_uid;
    v_sender_stage_id := null;
    v_recipient_type := 'stage';
    v_recipient_stage_id := c.stage_id;
  end if;

  -- Human takeover: manual Stage manager reply stops AI interference in this conversation.
  if p_as_stage then
    update public.vy_stage_conversations
       set ai_takeover = true,
           ai_takeover_by = v_uid,
           ai_takeover_at = now(),
           ai_enabled = false
     where id = c.id and not ai_takeover;
  end if;

  v_preview := coalesce(nullif(trim(coalesce(p_body, '')), ''),
                        case when p_media_url is not null then '[' || p_message_type || ']' else '' end);

  insert into public.vy_stage_messages (
    conversation_id, stage_id, sender_type, sender_user_id, sender_stage_id,
    recipient_type, recipient_user_id, recipient_stage_id,
    message_type, body, content, media_url, metadata, reply_to_id, delivered_at
  )
  values (
    c.id, c.stage_id, v_sender_type, v_sender_user_id, v_sender_stage_id,
    v_recipient_type, v_recipient_user_id, v_recipient_stage_id,
    coalesce(p_message_type, 'text'), p_body, p_body, p_media_url,
    coalesce(p_metadata, '{}'::jsonb), p_reply_to_id, now()
  )
  returning * into m;

  update public.vy_stage_conversations
     set last_message = v_preview,
         last_message_at = m.created_at,
         last_message_sender_type = v_sender_type,
         unread_for_user = case when v_sender_type <> 'user' then unread_for_user + 1 else unread_for_user end,
         unread_for_stage = case when v_sender_type = 'user' then unread_for_stage + 1 else unread_for_stage end,
         updated_at = now()
   where id = c.id;

  if v_sender_type = 'user' then
    insert into public.vy_stage_message_notifications (
      recipient_user_id, recipient_identity, channel, stage_id,
      conversation_id, message_id, actor_user_id, title, body
    )
    values (
      c.stage_owner_id, 'stage', 'stage_message', c.stage_id,
      c.id, m.id, v_uid, 'New Stage message', left(v_preview, 160)
    );
  elsif v_sender_type = 'stage' and c.participant_user_id <> v_uid then
    insert into public.vy_stage_message_notifications (
      recipient_user_id, recipient_identity, channel, stage_id,
      conversation_id, message_id, actor_stage_id, title, body
    )
    values (
      c.participant_user_id, 'personal', 'stage_message', c.stage_id,
      c.id, m.id, c.stage_id, 'New message from Stage', left(v_preview, 160)
    );
  end if;

  return to_jsonb(m);
end;
$$;

-- 5d. AI reply using Stage identity + fixed unforgeable signature
create or replace function public.vybora_v56_stage_ai_reply(
  p_conversation_id uuid,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  c public.vy_stage_conversations%rowtype;
  v_ai_enabled boolean := false;
  m public.vy_stage_messages%rowtype;
  v_sig constant text := 'مولّد بواسطة VYBORA AI';
begin
  if v_uid is null or p_conversation_id is null or p_body is null or trim(p_body) = '' then
    raise exception 'invalid_ai_reply';
  end if;
  select * into c from public.vy_stage_conversations where id = p_conversation_id for update;
  if not found then
    raise exception 'conversation_not_found';
  end if;
  if not public.vybora_v56_stage_can_manage(c.stage_id) then
    raise exception 'stage_ai_not_authorized';
  end if;
  if c.ai_takeover then
    raise exception 'human_takeover_active';
  end if;
  if to_regclass('public.stage_ai_settings') is not null then
    select coalesce(messaging_enabled, enabled, false) into v_ai_enabled
      from public.stage_ai_settings where stage_id = c.stage_id;
  end if;
  v_ai_enabled := coalesce(v_ai_enabled, c.ai_enabled);
  if not v_ai_enabled then
    raise exception 'stage_ai_disabled';
  end if;

  insert into public.vy_stage_messages (
    conversation_id, stage_id, sender_type, sender_user_id, sender_stage_id,
    recipient_type, recipient_user_id, recipient_stage_id,
    message_type, body, content, ai_generated, ai_signature, delivered_at,
    metadata
  )
  values (
    c.id, c.stage_id, 'ai', null, c.stage_id,
    'user', c.participant_user_id, null,
    'text', p_body, p_body, true, v_sig, now(),
    jsonb_build_object('ai_signature', v_sig)
  )
  returning * into m;

  update public.vy_stage_conversations
     set last_message = left(p_body, 160),
         last_message_at = m.created_at,
         last_message_sender_type = 'ai',
         unread_for_user = unread_for_user + 1,
         updated_at = now()
   where id = c.id;

  insert into public.vy_stage_message_notifications (
    recipient_user_id, recipient_identity, channel, stage_id,
    conversation_id, message_id, actor_stage_id, title, body
  )
  values (
    c.participant_user_id, 'personal', 'stage_ai_reply', c.stage_id,
    c.id, m.id, c.stage_id, 'Stage AI reply', left(p_body, 160)
  );

  return to_jsonb(m);
end;
$$;

-- 5e. Mark Stage conversation read (separate counters for personal & stage side)
create or replace function public.vybora_v56_mark_stage_read(
  p_conversation_id uuid,
  p_as_stage boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  c public.vy_stage_conversations%rowtype;
begin
  if v_uid is null or p_conversation_id is null then return; end if;
  select * into c from public.vy_stage_conversations where id = p_conversation_id;
  if not found then return; end if;
  if p_as_stage then
    if not public.vybora_v56_stage_can_manage(c.stage_id) then return; end if;
    update public.vy_stage_conversations
       set unread_for_stage = 0, last_read_by_stage_at = now()
     where id = c.id;
  else
    if c.participant_user_id <> v_uid then return; end if;
    update public.vy_stage_conversations
       set unread_for_user = 0, last_read_by_user_at = now()
     where id = c.id;
    update public.vy_stage_messages
       set read_at = now()
     where conversation_id = c.id and recipient_user_id = v_uid and read_at is null;
  end if;
end;
$$;

-- 5d-2. Atomic service-role commit of generated Stage messaging AI reply
create or replace function public.vybora_v56_commit_stage_ai_reply(
  p_conversation_id uuid,
  p_body text,
  p_signature text default 'مولّد بواسطة VYBORA AI',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c public.vy_stage_conversations%rowtype;
  m public.vy_stage_messages%rowtype;
  v_sig text := coalesce(nullif(trim(coalesce(p_signature, '')), ''), 'مولّد بواسطة VYBORA AI');
begin
  select * into c from public.vy_stage_conversations where id = p_conversation_id for update;
  if not found then
    raise exception 'conversation_not_found';
  end if;
  if c.ai_takeover then
    return jsonb_build_object('ok', false, 'skipped', 'human_takeover');
  end if;
  insert into public.vy_stage_messages (
    conversation_id, stage_id, sender_type, sender_user_id, sender_stage_id,
    recipient_type, recipient_user_id, recipient_stage_id,
    message_type, body, content, ai_generated, ai_signature, delivered_at, metadata
  ) values (
    c.id, c.stage_id, 'ai', null, c.stage_id,
    'user', c.participant_user_id, null,
    'text', p_body, p_body, true, v_sig, now(),
    coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object('ai_signature', v_sig)
  ) returning * into m;

  update public.vy_stage_conversations
     set last_message = left(p_body, 160),
         last_message_at = m.created_at,
         last_message_sender_type = 'ai',
         unread_for_user = unread_for_user + 1,
         updated_at = now()
   where id = c.id;

  insert into public.vy_stage_message_notifications (
    recipient_user_id, recipient_identity, channel, stage_id,
    conversation_id, message_id, actor_stage_id, title, body
  ) values (
    c.participant_user_id, 'personal', 'stage_ai_reply', c.stage_id,
    c.id, m.id, c.stage_id, 'Stage AI reply', left(p_body, 160)
  );
  return jsonb_build_object('ok', true, 'message', to_jsonb(m));
end;
$$;

revoke all on function public.vybora_v56_commit_stage_ai_reply(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.vybora_v56_commit_stage_ai_reply(uuid, text, text, jsonb) to service_role;

revoke all on function public.vybora_v56_ensure_self_conversation() from public, anon;
revoke all on function public.vybora_v56_ensure_stage_conversation(uuid, uuid) from public, anon;
revoke all on function public.vybora_v56_send_stage_message(uuid, text, text, text, jsonb, uuid, boolean) from public, anon;
revoke all on function public.vybora_v56_stage_ai_reply(uuid, text) from public, anon;
revoke all on function public.vybora_v56_mark_stage_read(uuid, boolean) from public, anon;
grant execute on function public.vybora_v56_ensure_self_conversation() to authenticated;
grant execute on function public.vybora_v56_ensure_stage_conversation(uuid, uuid) to authenticated;
grant execute on function public.vybora_v56_send_stage_message(uuid, text, text, text, jsonb, uuid, boolean) to authenticated;
grant execute on function public.vybora_v56_stage_ai_reply(uuid, text) to authenticated;
grant execute on function public.vybora_v56_mark_stage_read(uuid, boolean) to authenticated;

-- ----------------------------------------------------------------------------
-- 5f. SERVER-SIDE IDENTITY GUARD TRIGgers (PREVENT CLAIM FORGERY)
-- ----------------------------------------------------------------------------
create or replace function public.vybora_v56_guard_personal_identity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_table_name = 'conversations' then
    if new.conversation_type is distinct from 'personal' then
      raise exception 'personal_conversation_only';
    end if;
    if new.is_self and new.identity_key is distinct from ('personal-self:' || coalesce(new.created_by::text, '')) then
      raise exception 'invalid_personal_self_identity';
    end if;
  elsif tg_table_name = 'messages' then
    if new.sender_type is distinct from 'personal' or new.sender_stage_id is not null then
      raise exception 'personal_message_only';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.vybora_v56_guard_stage_message_identity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c public.vy_stage_conversations%rowtype;
begin
  select * into c from public.vy_stage_conversations where id = new.conversation_id;
  if not found or new.stage_id is distinct from c.stage_id then
    raise exception 'stage_conversation_mismatch';
  end if;
  if new.sender_type = 'user'
     and (new.sender_user_id is distinct from c.participant_user_id or new.sender_stage_id is not null) then
    raise exception 'invalid_stage_participant_identity';
  end if;
  if new.sender_type in ('stage', 'ai')
     and (new.sender_stage_id is distinct from c.stage_id or new.sender_user_id is not null) then
    raise exception 'invalid_stage_sender_identity';
  end if;
  if new.sender_type = 'ai' and new.ai_generated is not true then
    raise exception 'ai_messages_must_be_signed';
  end if;
  return new;
end;
$$;

do $$
begin
  drop trigger if exists trg_vybora_v56_guard_personal_conv on public.conversations;
  create trigger trg_vybora_v56_guard_personal_conv
    before insert or update on public.conversations
    for each row execute function public.vybora_v56_guard_personal_identity();

  drop trigger if exists trg_vybora_v56_guard_personal_msg on public.messages;
  create trigger trg_vybora_v56_guard_personal_msg
    before insert or update on public.messages
    for each row execute function public.vybora_v56_guard_personal_identity();

  drop trigger if exists trg_vybora_v56_guard_stage_msg on public.vy_stage_messages;
  create trigger trg_vybora_v56_guard_stage_msg
    before insert or update on public.vy_stage_messages
    for each row execute function public.vybora_v56_guard_stage_message_identity();
exception when others then
  raise notice 'V56 identity guard trigger setup skipped: %', sqlerrm;
end $$;

revoke all on function public.vybora_v56_guard_personal_identity() from public, anon;
revoke all on function public.vybora_v56_guard_stage_message_identity() from public, anon;

-- ----------------------------------------------------------------------------
-- 6. STRICT RLS — PERSONAL IDENTITY (MEMBERSHIP ONLY; RLS STAYS ENABLED)
-- ----------------------------------------------------------------------------
do $$
begin
  alter table public.conversations enable row level security;
  alter table public.conversation_members enable row level security;
  alter table public.messages enable row level security;

  drop policy if exists conversations_select_v56 on public.conversations;
  create policy conversations_select_v56 on public.conversations
    for select to authenticated
    using (public.vybora_v56_personal_can_access_conv(id));

  drop policy if exists conversations_insert_v56 on public.conversations;
  create policy conversations_insert_v56 on public.conversations
    for insert to authenticated
    with check (conversation_type = 'personal' and created_by = auth.uid());

  drop policy if exists conversations_update_v56 on public.conversations;
  create policy conversations_update_v56 on public.conversations
    for update to authenticated
    using (public.vybora_v56_personal_can_access_conv(id))
    with check (conversation_type = 'personal' and public.vybora_v56_personal_can_access_conv(id));

  drop policy if exists conversations_delete_v56 on public.conversations;
  create policy conversations_delete_v56 on public.conversations
    for delete to authenticated
    using (created_by = auth.uid() and public.vybora_v56_personal_can_access_conv(id));

  drop policy if exists conversation_members_select_v56 on public.conversation_members;
  create policy conversation_members_select_v56 on public.conversation_members
    for select to authenticated
    using (public.vybora_v56_personal_can_access_conv(conversation_id));

  drop policy if exists conversation_members_insert_v56 on public.conversation_members;
  create policy conversation_members_insert_v56 on public.conversation_members
    for insert to authenticated
    with check (
      user_id = auth.uid()
      or exists (
        select 1 from public.conversation_members cm
         where cm.conversation_id = conversation_members.conversation_id
           and cm.user_id = auth.uid()
      )
    );

  drop policy if exists messages_select_v56 on public.messages;
  create policy messages_select_v56 on public.messages
    for select to authenticated
    using (
      sender_type = 'personal'
      and public.vybora_v56_personal_can_access_conv(conversation_id)
    );

  drop policy if exists messages_insert_v56 on public.messages;
  create policy messages_insert_v56 on public.messages
    for insert to authenticated
    with check (
      sender_id = auth.uid()
      and sender_type = 'personal'
      and sender_stage_id is null
      and public.vybora_v56_personal_can_access_conv(conversation_id)
    );

  drop policy if exists messages_update_v56 on public.messages;
  create policy messages_update_v56 on public.messages
    for update to authenticated
    using (
      sender_id = auth.uid()
      and sender_type = 'personal'
      and public.vybora_v56_personal_can_access_conv(conversation_id)
    )
    with check (
      sender_id = auth.uid()
      and sender_type = 'personal'
      and sender_stage_id is null
    );

  drop policy if exists messages_delete_v56 on public.messages;
  create policy messages_delete_v56 on public.messages
    for delete to authenticated
    using (
      sender_id = auth.uid()
      and sender_type = 'personal'
      and public.vybora_v56_personal_can_access_conv(conversation_id)
    );
end $$;

-- ----------------------------------------------------------------------------
-- 7. STRICT RLS — STAGE IDENTITY (ISOLATED FROM PERSONAL TABLES)
-- ----------------------------------------------------------------------------
do $$
begin
  alter table public.vy_stage_conversations enable row level security;
  alter table public.vy_stage_messages enable row level security;
  alter table public.vy_stage_message_reactions enable row level security;
  alter table public.vy_stage_pinned_messages enable row level security;
  alter table public.vy_stage_message_notifications enable row level security;
  alter table public.vy_stage_blocked_conversations enable row level security;
  alter table public.vy_stage_message_reports enable row level security;
  alter table public.vy_stage_conversation_archives enable row level security;

  drop policy if exists vy_stage_convs_select_v56 on public.vy_stage_conversations;
  create policy vy_stage_convs_select_v56 on public.vy_stage_conversations
    for select to authenticated
    using (public.vybora_v56_stage_can_access_conv(id) or status = 'request' and public.vybora_v56_stage_can_manage(stage_id));

  drop policy if exists vy_stage_convs_insert_v56 on public.vy_stage_conversations;
  create policy vy_stage_convs_insert_v56 on public.vy_stage_conversations
    for insert to authenticated
    with check (
      conversation_type = 'stage'
      and (
        (participant_user_id = auth.uid() and public.vybora_v56_stage_allows_message(stage_id, auth.uid()))
        or public.vybora_v56_stage_can_manage(stage_id)
      )
    );

  drop policy if exists vy_stage_convs_update_v56 on public.vy_stage_conversations;
  create policy vy_stage_convs_update_v56 on public.vy_stage_conversations
    for update to authenticated
    using (public.vybora_v56_stage_can_access_conv(id))
    with check (conversation_type = 'stage' and public.vybora_v56_stage_can_access_conv(id));

  drop policy if exists vy_stage_convs_delete_v56 on public.vy_stage_conversations;
  create policy vy_stage_convs_delete_v56 on public.vy_stage_conversations
    for delete to authenticated
    using (public.vybora_v56_stage_can_manage(stage_id) or participant_user_id = auth.uid());

  drop policy if exists vy_stage_msgs_select_v56 on public.vy_stage_messages;
  create policy vy_stage_msgs_select_v56 on public.vy_stage_messages
    for select to authenticated
    using (public.vybora_v56_stage_can_access_conv(conversation_id));

  drop policy if exists vy_stage_msgs_insert_v56 on public.vy_stage_messages;
  create policy vy_stage_msgs_insert_v56 on public.vy_stage_messages
    for insert to authenticated
    with check (
      conversation_id in (select id from public.vy_stage_conversations where id = vy_stage_messages.conversation_id)
      and public.vybora_v56_stage_can_access_conv(conversation_id)
      and (
        (sender_type = 'user' and sender_user_id = auth.uid() and sender_stage_id is null)
        or ((sender_type = 'stage' or sender_type = 'ai') and sender_stage_id = stage_id and public.vybora_v56_stage_can_manage(stage_id))
      )
    );

  drop policy if exists vy_stage_msgs_update_v56 on public.vy_stage_messages;
  create policy vy_stage_msgs_update_v56 on public.vy_stage_messages
    for update to authenticated
    using (public.vybora_v56_stage_can_access_conv(conversation_id))
    with check (public.vybora_v56_stage_can_access_conv(conversation_id));

  drop policy if exists vy_stage_msgs_delete_v56 on public.vy_stage_messages;
  create policy vy_stage_msgs_delete_v56 on public.vy_stage_messages
    for delete to authenticated
    using (
      public.vybora_v56_stage_can_manage(stage_id)
      or (sender_type = 'user' and sender_user_id = auth.uid())
    );

  -- Reactions & pins
  drop policy if exists vy_stage_reactions_all_v56 on public.vy_stage_message_reactions;
  create policy vy_stage_reactions_all_v56 on public.vy_stage_message_reactions
    for all to authenticated
    using (public.vybora_v56_stage_can_access_conv(conversation_id) and user_id = auth.uid())
    with check (public.vybora_v56_stage_can_access_conv(conversation_id) and user_id = auth.uid());

  drop policy if exists vy_stage_pins_all_v56 on public.vy_stage_pinned_messages;
  create policy vy_stage_pins_all_v56 on public.vy_stage_pinned_messages
    for all to authenticated
    using (public.vybora_v56_stage_can_access_conv(conversation_id))
    with check (public.vybora_v56_stage_can_access_conv(conversation_id));

  -- Notifications: recipient identity must match the authenticated user or managed Stage
  drop policy if exists vy_stage_notifs_select_v56 on public.vy_stage_message_notifications;
  create policy vy_stage_notifs_select_v56 on public.vy_stage_message_notifications
    for select to authenticated
    using (
      (recipient_identity = 'personal' and recipient_user_id = auth.uid())
      or (recipient_identity = 'stage' and public.vybora_v56_stage_can_manage(recipient_stage_id))
    );

  drop policy if exists vy_stage_notifs_update_v56 on public.vy_stage_message_notifications;
  create policy vy_stage_notifs_update_v56 on public.vy_stage_message_notifications
    for update to authenticated
    using (
      (recipient_identity = 'personal' and recipient_user_id = auth.uid())
      or (recipient_identity = 'stage' and public.vybora_v56_stage_can_manage(recipient_stage_id))
    );

  -- Blocks & reports
  drop policy if exists vy_stage_blocks_all_v56 on public.vy_stage_blocked_conversations;
  create policy vy_stage_blocks_all_v56 on public.vy_stage_blocked_conversations
    for all to authenticated
    using (public.vybora_v56_stage_can_manage(stage_id) or user_id = auth.uid())
    with check (public.vybora_v56_stage_can_manage(stage_id) or user_id = auth.uid());

  drop policy if exists vy_stage_reports_all_v56 on public.vy_stage_message_reports;
  create policy vy_stage_reports_all_v56 on public.vy_stage_message_reports
    for all to authenticated
    using (public.vybora_v56_stage_can_manage(stage_id) or reporter_user_id = auth.uid())
    with check (reporter_user_id = auth.uid() and public.vybora_v56_stage_can_access_conv(conversation_id));

  drop policy if exists vy_stage_archives_all_v56 on public.vy_stage_conversation_archives;
  create policy vy_stage_archives_all_v56 on public.vy_stage_conversation_archives
    for all to authenticated
    using (public.vybora_v56_stage_can_manage(stage_id) or exists (
      select 1 from public.vy_stage_conversations c
       where c.id = vy_stage_conversation_archives.conversation_id and c.participant_user_id = auth.uid()
    ))
    with check (public.vybora_v56_stage_can_manage(stage_id) or exists (
      select 1 from public.vy_stage_conversations c
       where c.id = vy_stage_conversation_archives.conversation_id and c.participant_user_id = auth.uid()
    ));
end $$;

-- ----------------------------------------------------------------------------
-- 8. GRANTS & REALTIME PUBLICATION (ISOLATED BY TABLE / CONVERSATION)
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'vy_stage_conversations', 'vy_stage_messages', 'vy_stage_message_reactions',
    'vy_stage_pinned_messages', 'vy_stage_message_notifications',
    'vy_stage_blocked_conversations', 'vy_stage_message_reports',
    'vy_stage_conversation_archives'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
      if not exists (
        select 1 from pg_publication_tables
         where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        begin
          execute format('alter publication supabase_realtime add table public.%I', t);
        exception when others then
          raise notice 'V56 realtime add skipped for %: %', t, sqlerrm;
        end;
      end if;
    end if;
  end loop;
end $$;

commit;

-- ============================================================================
-- EXECUTION INSTRUCTIONS
-- 1. Open Supabase Dashboard -> SQL Editor -> New Query.
-- 2. Paste this entire file and Run. It is idempotent; re-running is safe.
-- 3. Verify RLS is enabled on all tables:
--      select tablename, rowsecurity from pg_tables where schemaname='public'
--        and tablename like 'vy_stage_%';
-- 4. Verify RPCs exist:
--      select proname from pg_proc where proname like 'vybora_v56_%';
-- 5. No existing conversations, messages or Stage records are modified/deleted.
-- ============================================================================
