-- ============================================================================
-- VYBORA — BATCH 4: Unified Messaging System (Personal Profiles & Stages)
-- Idempotent, NON-DESTRUCTIVE migration.
-- Preserves ALL existing personal conversations, messages, Stage tables,
-- notification records, CHECK constraints, and RLS policies.
-- ============================================================================

-- ============================================================================
-- PART A: FIX vy_stage_notif_target_chk VIOLATION PROPERLY
-- Root cause:
--   vy_stage_message_notifications enforces:
--     (recipient_identity = 'personal' and recipient_user_id is not null)
--     or (recipient_identity = 'stage' and recipient_stage_id is not null)
--   Existing RPCs inserted recipient_identity = 'stage' with recipient_user_id
--   set to the owner, but omitted recipient_stage_id (leaving it NULL).
-- Fix:
--   1. Keep vy_stage_notif_target_chk INTACT (never disable or weaken it).
--   2. Autofill recipient_stage_id = stage_id via BEFORE INSERT/UPDATE trigger
--      if a legacy caller omits it when recipient_identity = 'stage'.
--   3. Fix existing RPCs to explicitly populate recipient_stage_id.
-- ============================================================================

create or replace function public.vy_stage_notif_autofill_target()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.recipient_identity = 'stage' and new.recipient_stage_id is null then
    new.recipient_stage_id := new.stage_id;
  end if;
  return new;
end;
$$;

do $$
begin
  if to_regclass('public.vy_stage_message_notifications') is not null then
    drop trigger if exists trg_vy_stage_notif_autofill_target
      on public.vy_stage_message_notifications;
    create trigger trg_vy_stage_notif_autofill_target
      before insert or update on public.vy_stage_message_notifications
      for each row
      execute function public.vy_stage_notif_autofill_target();
  end if;
end $$;

-- Patch vybora_v56_ensure_stage_conversation to set recipient_stage_id explicitly
do $$
begin
  if to_regclass('public.vy_stage_conversations') is not null then
    execute $fn$
      create or replace function public.vybora_v56_ensure_stage_conversation(
        p_stage_id uuid,
        p_participant_user_id uuid default null
      )
      returns jsonb
      language plpgsql
      security definer
      set search_path = public, pg_temp
      as $body$
      declare
        v_uid uuid := auth.uid();
        v_owner uuid;
        v_target uuid;
        v_self boolean := false;
        v_status text := 'active';
        v_row public.vy_stage_conversations;
      begin
        if v_uid is null then
          raise exception 'Authentication required';
        end if;
        select coalesce(owner_user_id, owner_id)
          into v_owner
          from public.vy_stages
         where id = p_stage_id;
        if v_owner is null then
          raise exception 'Stage not found';
        end if;

        v_target := coalesce(p_participant_user_id, v_uid);
        v_self := (v_target = v_owner and v_uid = v_owner);

        select * into v_row
          from public.vy_stage_conversations
         where stage_id = p_stage_id
           and participant_user_id = v_target
           and conversation_type = 'stage'
         limit 1;

        if v_row.id is not null then
          return to_jsonb(v_row);
        end if;

        if v_uid <> v_owner and exists (
          select 1 from public.vy_stage_blocked_conversations b
           where b.stage_id = p_stage_id and b.user_id = v_uid
        ) then
          raise exception 'You are blocked from messaging this Stage';
        end if;

        insert into public.vy_stage_conversations (
          conversation_type, stage_id, stage_owner_id, personal_owner_id,
          participant_user_id, participant_type, is_self, status,
          ai_enabled, custom_background
        )
        values (
          'stage', p_stage_id, v_owner, v_owner,
          v_target, 'personal', coalesce(v_self, false), v_status,
          false, null
        )
        returning * into v_row;

        if v_status = 'request' then
          insert into public.vy_stage_message_notifications (
            recipient_user_id, recipient_stage_id, recipient_identity, channel,
            stage_id, conversation_id, actor_user_id, title, body
          )
          values (
            v_owner, p_stage_id, 'stage', 'stage_message_request',
            p_stage_id, v_row.id, v_uid, 'Stage message request',
            'A visitor requested to message this Stage'
          );
        end if;

        return to_jsonb(v_row);
      end;
      $body$;
    $fn$;
    revoke all on function public.vybora_v56_ensure_stage_conversation(uuid, uuid) from public, anon;
    grant execute on function public.vybora_v56_ensure_stage_conversation(uuid, uuid) to authenticated;
  end if;
end $$;

-- ============================================================================
-- PART B: UNIFIED IDENTITY COLUMNS ON STANDARD MESSAGING TABLES
-- ============================================================================

alter table public.conversations
  add column if not exists identity_kind text not null default 'personal';

alter table public.conversations
  add column if not exists stage_id uuid references public.vy_stages(id) on delete set null;

alter table public.conversations
  add column if not exists counterpart_stage_id uuid references public.vy_stages(id) on delete set null;

alter table public.conversations
  add column if not exists created_by_identity text not null default 'personal';

alter table public.conversations
  add column if not exists created_by uuid references auth.users(id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'chk_conversations_identity_kind'
       and conrelid = 'public.conversations'::regclass
  ) then
    alter table public.conversations
      add constraint chk_conversations_identity_kind
      check (identity_kind in ('personal', 'stage', 'stage_dm', 'group'));
  end if;
end $$;

alter table public.conversation_members
  add column if not exists member_identity text not null default 'personal';

alter table public.conversation_members
  add column if not exists stage_id uuid references public.vy_stages(id) on delete set null;

alter table public.messages
  add column if not exists sender_identity text not null default 'personal';

alter table public.messages
  add column if not exists sender_stage_id uuid references public.vy_stages(id) on delete set null;

alter table public.messages
  add column if not exists recipient_identity text not null default 'personal';

alter table public.messages
  add column if not exists recipient_stage_id uuid references public.vy_stages(id) on delete set null;

-- Indexes preventing duplicate Stage conversations while keeping:
--   - Personal <-> Personal distinct from Personal <-> Stage
--   - Stage A distinct from Stage B even when owned by the same user
create unique index if not exists idx_conv_unique_personal_stage
  on public.conversations (stage_id, created_by)
  where identity_kind = 'stage' and stage_id is not null and created_by is not null;

create unique index if not exists idx_conv_unique_stage_dm
  on public.conversations (
    least(stage_id::text, counterpart_stage_id::text),
    greatest(stage_id::text, counterpart_stage_id::text)
  )
  where identity_kind = 'stage_dm'
    and stage_id is not null
    and counterpart_stage_id is not null;

create index if not exists idx_conversations_stage_id
  on public.conversations (stage_id)
  where stage_id is not null;

create index if not exists idx_conversation_members_stage_id
  on public.conversation_members (stage_id)
  where stage_id is not null;

create index if not exists idx_messages_sender_stage_id
  on public.messages (sender_stage_id)
  where sender_stage_id is not null;

-- ============================================================================
-- PART C: AUTHORIZED STAGE IDENTITY VALIDATION (PREVENTS IMPERSONATION)
-- ============================================================================

create or replace function public.vy_can_act_as_stage(p_stage_id uuid, p_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid;
begin
  if p_stage_id is null or p_user_id is null then
    return false;
  end if;
  select coalesce(owner_user_id, owner_id)
    into v_owner
    from public.vy_stages
   where id = p_stage_id;
  if v_owner = p_user_id then
    return true;
  end if;
  if to_regclass('public.vy_stage_members') is not null then
    return exists (
      select 1
        from public.vy_stage_members m
       where m.stage_id = p_stage_id
         and m.user_id = p_user_id
         and coalesce(m.status, 'active') = 'active'
         and lower(coalesce(m.role, 'member')) in ('owner', 'admin', 'editor', 'moderator', 'manager')
    );
  end if;
  return false;
end;
$$;

create or replace function public.vy_guard_message_stage_identity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.sender_identity = 'stage' then
    if new.sender_stage_id is null then
      raise exception 'sender_stage_id is required when sender_identity is stage';
    end if;
    if not public.vy_can_act_as_stage(new.sender_stage_id, coalesce(auth.uid(), new.sender_id)) then
      raise exception 'Not authorized to send messages as this Stage';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_vy_guard_message_stage_identity on public.messages;
create trigger trg_vy_guard_message_stage_identity
  before insert or update on public.messages
  for each row
  execute function public.vy_guard_message_stage_identity();

-- ============================================================================
-- PART D: UNIFIED CONVERSATION RPC (SUPPORTS ALL 4 SCENARIOS)
--   1. Personal -> Personal : existing flow (unchanged)
--   2. Personal -> Stage    : p_stage_id set, p_actor_stage_id NULL
--   3. Stage    -> Personal : p_actor_stage_id set (authorized), p_target_user_id set
--   4. Stage    -> Stage    : p_stage_id set, p_actor_stage_id set (different Stage)
-- ============================================================================

create or replace function public.vybora_ensure_unified_stage_conversation(
  p_stage_id uuid,
  p_actor_stage_id uuid default null,
  p_target_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_stage record;
  v_actor_stage record;
  v_owner uuid;
  v_conv public.conversations;
  v_kind text;
  v_meta jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_stage_id is null then
    raise exception 'Stage ID is required';
  end if;

  select id, name, avatar_url, handle, coalesce(owner_user_id, owner_id) as owner_id
    into v_stage
    from public.vy_stages
   where id = p_stage_id;

  if v_stage.id is null then
    raise exception 'Stage not found';
  end if;

  v_owner := v_stage.owner_id;

  -- Validate actor Stage permission if acting as a Stage
  if p_actor_stage_id is not null then
    if not public.vy_can_act_as_stage(p_actor_stage_id, v_uid) then
      raise exception 'Not authorized to message as this Stage';
    end if;
    select id, name, avatar_url, handle, coalesce(owner_user_id, owner_id) as owner_id
      into v_actor_stage
      from public.vy_stages
     where id = p_actor_stage_id;
  end if;

  -- Scenario 4: Stage -> Stage
  if p_actor_stage_id is not null and p_actor_stage_id <> p_stage_id then
    v_kind := 'stage_dm';
    select * into v_conv
      from public.conversations c
     where c.identity_kind = 'stage_dm'
       and least(c.stage_id::text, c.counterpart_stage_id::text) = least(p_stage_id::text, p_actor_stage_id::text)
       and greatest(c.stage_id::text, c.counterpart_stage_id::text) = greatest(p_stage_id::text, p_actor_stage_id::text)
     limit 1;

    if v_conv.id is not null then
      return to_jsonb(v_conv);
    end if;

    v_meta := jsonb_build_object(
      'stage_id', v_stage.id,
      'stage_name', coalesce(v_stage.name, 'VYBORA Stage'),
      'stage_avatar', coalesce(v_stage.avatar_url, ''),
      'stage_handle', coalesce(v_stage.handle, ''),
      'actor_stage_id', v_actor_stage.id,
      'actor_stage_name', coalesce(v_actor_stage.name, 'VYBORA Stage'),
      'actor_stage_avatar', coalesce(v_actor_stage.avatar_url, ''),
      'identity_kind', 'stage_dm'
    );

    insert into public.conversations (
      title, is_group, identity_kind, stage_id, counterpart_stage_id,
      created_by, created_by_identity, settings
    )
    values (
      coalesce(v_stage.name, 'VYBORA Stage'), false, 'stage_dm',
      p_stage_id, p_actor_stage_id, v_uid, 'stage', v_meta
    )
    returning * into v_conv;

    insert into public.conversation_members (conversation_id, user_id, member_identity, stage_id)
    values (v_conv.id, v_uid, 'stage', p_actor_stage_id)
    on conflict do nothing;

    if v_owner is not null then
      insert into public.conversation_members (conversation_id, user_id, member_identity, stage_id)
      values (v_conv.id, v_owner, 'stage', p_stage_id)
      on conflict do nothing;
    end if;

    return to_jsonb(v_conv);
  end if;

  -- Scenario 2 & 3: Personal <-> Stage (strictly separate from owner's personal DM!)
  v_kind := 'stage';
  declare
    v_personal_uid uuid := coalesce(p_target_user_id, v_uid);
  begin
    select * into v_conv
      from public.conversations c
     where c.identity_kind = 'stage'
       and c.stage_id = p_stage_id
       and c.created_by = v_personal_uid
     limit 1;

    if v_conv.id is not null then
      return to_jsonb(v_conv);
    end if;

    v_meta := jsonb_build_object(
      'stage_id', v_stage.id,
      'stage_name', coalesce(v_stage.name, 'VYBORA Stage'),
      'stage_avatar', coalesce(v_stage.avatar_url, ''),
      'stage_handle', coalesce(v_stage.handle, ''),
      'stage_owner_id', v_owner,
      'personal_user_id', v_personal_uid,
      'identity_kind', 'stage'
    );

    insert into public.conversations (
      title, is_group, identity_kind, stage_id,
      created_by, created_by_identity, settings
    )
    values (
      coalesce(v_stage.name, 'VYBORA Stage'), false, 'stage',
      p_stage_id, v_personal_uid,
      case when p_actor_stage_id is not null then 'stage' else 'personal' end,
      v_meta
    )
    returning * into v_conv;

    insert into public.conversation_members (conversation_id, user_id, member_identity, stage_id)
    values (v_conv.id, v_personal_uid, 'personal', null)
    on conflict do nothing;

    if v_owner is not null and v_owner <> v_personal_uid then
      insert into public.conversation_members (conversation_id, user_id, member_identity, stage_id)
      values (v_conv.id, v_owner, 'stage', p_stage_id)
      on conflict do nothing;
    end if;

    -- Also add active Stage admins/managers so they can reply on behalf of the Stage
    if to_regclass('public.vy_stage_members') is not null then
      insert into public.conversation_members (conversation_id, user_id, member_identity, stage_id)
      select v_conv.id, m.user_id, 'stage', p_stage_id
        from public.vy_stage_members m
       where m.stage_id = p_stage_id
         and coalesce(m.status, 'active') = 'active'
         and lower(coalesce(m.role, 'member')) in ('owner', 'admin', 'editor', 'moderator', 'manager')
         and m.user_id <> v_personal_uid
      on conflict do nothing;
    end if;

    return to_jsonb(v_conv);
  end;
end;
$$;

revoke all on function public.vybora_ensure_unified_stage_conversation(uuid, uuid, uuid) from public, anon;
grant execute on function public.vybora_ensure_unified_stage_conversation(uuid, uuid, uuid) to authenticated;
