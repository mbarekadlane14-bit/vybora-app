-- ============================================================================
-- VYBORA — PART 3 REPAIR MIGRATION (SAFE & IDEMPOTENT)
-- 1. Permanently fixes:
--    null value in column "is_self" of relation "vy_stage_conversations"
--    violates not-null constraint
--    (preserves NOT NULL constraint, strict Stage vs Personal separation)
-- 2. Permanently fixes:
--    permission denied for table comment_reactions
--    (adds missing GRANTs, UPDATE policy, Realtime publication, safe FK/index)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SECTION A: public.vy_stage_conversations.is_self repair
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'vy_stage_conversations'
  ) then
    -- Ensure column exists with safe default and backfill any NULLs
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'vy_stage_conversations'
        and column_name = 'is_self'
    ) then
      execute 'alter table public.vy_stage_conversations alter column is_self set default false';
      execute 'update public.vy_stage_conversations set is_self = false where is_self is null';
      execute 'alter table public.vy_stage_conversations alter column is_self set not null';
    else
      execute 'alter table public.vy_stage_conversations add column is_self boolean not null default false';
    end if;
  end if;
end $$;

-- Guard trigger so NO insert or update can ever pass NULL into is_self
create or replace function public.vybora_guard_stage_conv_is_self()
returns trigger
language plpgsql
as $$
begin
  new.is_self := coalesce(new.is_self, false);
  return new;
end;
$$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'vy_stage_conversations'
  ) then
    drop trigger if exists trg_vy_stage_conversations_is_self_guard on public.vy_stage_conversations;
    create trigger trg_vy_stage_conversations_is_self_guard
      before insert or update on public.vy_stage_conversations
      for each row execute function public.vybora_guard_stage_conv_is_self();
  end if;
end $$;

-- Replace vybora_v56_ensure_stage_conversation with NULL-safe boolean logic
-- Root cause: TRUE AND NULL evaluates to NULL in PostgreSQL when
-- vybora_v56_stage_can_manage() returns NULL for a non-member visitor.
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
  v_can_manage boolean := false;
  v_self boolean := false;
  v_allowed boolean := false;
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

  v_can_manage := coalesce(public.vybora_v56_stage_can_manage(p_stage_id), false);
  v_self := coalesce(v_target = v_uid and v_can_manage, false);

  -- Only authorized Stage managers may open another participant's Stage conversation.
  if v_target <> v_uid and not v_can_manage then
    raise exception 'stage_inbox_access_denied';
  end if;

  -- Everyone else is subject to the Stage's message permission.
  if not v_self then
    v_allowed := coalesce(public.vybora_v56_stage_allows_message(p_stage_id, v_uid), false);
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
         set status = 'active',
             is_self = coalesce(is_self, false),
             updated_at = now()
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
    v_target, 'personal', coalesce(v_self, false), v_status,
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

revoke all on function public.vybora_v56_ensure_stage_conversation(uuid, uuid) from public, anon;
grant execute on function public.vybora_v56_ensure_stage_conversation(uuid, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- SECTION B: public.comment_reactions GRANTs, UPDATE policy, Realtime & safety
-- ----------------------------------------------------------------------------
create table if not exists public.comment_reactions (
  id uuid primary key default gen_random_uuid(),
  comment_id bigint not null references public.comments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  reaction_type text not null default 'like',
  created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);

-- Ensure index exists for fast comment reaction lookups
create index if not exists idx_comment_reactions_comment_id
  on public.comment_reactions (comment_id);

create index if not exists idx_comment_reactions_user_id
  on public.comment_reactions (user_id);

-- Fix missing PostgreSQL privileges (root cause of ERROR 42501:
-- "permission denied for table comment_reactions")
grant select, insert, update, delete on table public.comment_reactions to authenticated;
grant select on table public.comment_reactions to anon;

-- Keep Row Level Security enabled
alter table public.comment_reactions enable row level security;

drop policy if exists comment_reactions_select on public.comment_reactions;
create policy comment_reactions_select on public.comment_reactions
  for select to authenticated, anon
  using (true);

drop policy if exists comment_reactions_insert on public.comment_reactions;
create policy comment_reactions_insert on public.comment_reactions
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists comment_reactions_update_own on public.comment_reactions;
create policy comment_reactions_update_own on public.comment_reactions
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists comment_reactions_delete_own on public.comment_reactions;
create policy comment_reactions_delete_own on public.comment_reactions
  for delete to authenticated
  using (auth.uid() = user_id);

-- Add to Realtime publication safely if not already included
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
