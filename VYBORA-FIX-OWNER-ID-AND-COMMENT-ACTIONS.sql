-- ============================================================================
-- VYBORA — HOTFIX MIGRATION: Fix "column owner_id does not exist" on vy_stages
-- + Stage Notification target CHECK fix + Facebook-style Comment Delete RLS
-- Safe & idempotent. Run in Supabase SQL Editor.
-- ============================================================================

-- 1. Fix vy_can_act_as_stage to strictly use vy_stages.owner_user_id (no owner_id!)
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
  select owner_user_id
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

-- 2. Fix vybora_v56_ensure_stage_conversation (uses owner_user_id + sets recipient_stage_id)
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
        select owner_user_id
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

-- 3. Fix vybora_ensure_unified_stage_conversation (strictly owner_user_id, zero owner_id)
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
  v_meta jsonb;
  v_personal_uid uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if p_stage_id is null then
    raise exception 'Stage ID is required';
  end if;

  select id, name, avatar_url, handle, owner_user_id
    into v_stage
    from public.vy_stages
   where id = p_stage_id;

  if v_stage.id is null then
    raise exception 'Stage not found';
  end if;

  v_owner := v_stage.owner_user_id;

  if p_actor_stage_id is not null then
    if not public.vy_can_act_as_stage(p_actor_stage_id, v_uid) then
      raise exception 'Not authorized to message as this Stage';
    end if;
    select id, name, avatar_url, handle, owner_user_id
      into v_actor_stage
      from public.vy_stages
     where id = p_actor_stage_id;
  end if;

  -- Stage -> Stage
  if p_actor_stage_id is not null and p_actor_stage_id <> p_stage_id then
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

  -- Personal <-> Stage
  v_personal_uid := coalesce(p_target_user_id, v_uid);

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
$$;

revoke all on function public.vybora_ensure_unified_stage_conversation(uuid, uuid, uuid) from public, anon;
grant execute on function public.vybora_ensure_unified_stage_conversation(uuid, uuid, uuid) to authenticated;

-- 4. Facebook-style Comment DELETE RLS:
--    Allow deletion by comment author OR parent Post/Photo/Reel owner (Personal AND Stage Mode)
alter table public.comments enable row level security;

drop policy if exists vy_comments_delete_own_or_post_owner_b2 on public.comments;
create policy vy_comments_delete_own_or_post_owner_b2 on public.comments
  for delete to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1
        from public.posts p
       where p.id = comments.post_id
         and (
           p.user_id = auth.uid()
           or (p.stage_id is not null and public.vy_can_act_as_stage(p.stage_id, auth.uid()))
         )
    )
  );
