-- ============================================================================
-- VYBORA — MESSAGING V2 UPGRADE MIGRATION
-- ============================================================================
-- Safe, additive, idempotent migration for the existing Supabase project.
-- Preserves ALL existing conversations, messages, members, profiles and data.
-- Run in Supabase Dashboard -> SQL Editor.
--
-- Adds:
--   1. Per-user server-side "unread" marker + hidden (delete-for-me) support.
--   2. Message-level pinning table (shared within a conversation).
--   3. "Delete for everyone" RLS + RPCs, authorized server-side:
--        - message  -> original sender only.
--        - conversation -> creator only (1:1: either member).
--   4. Tightened conversation delete RLS (prevents permission bypass).
--   5. Realtime publication for pinned_messages.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 0. Defensive prerequisites — ensure every column/RPC below has a home.
--    All statements are IF NOT EXISTS so re-running is safe and no existing
--    data is touched. (These columns also exist in earlier VYBORA migrations.)
-- ----------------------------------------------------------------------------
alter table public.conversation_members add column if not exists is_hidden   boolean not null default false;
alter table public.conversation_members add column if not exists is_pinned   boolean not null default false;
alter table public.conversation_members add column if not exists is_archived boolean not null default false;
alter table public.conversation_members add column if not exists muted_until timestamptz;
alter table public.conversation_members add column if not exists last_read_at timestamptz;
alter table public.messages add column if not exists is_deleted           boolean not null default false;
alter table public.messages add column if not exists deleted_at           timestamptz;
alter table public.messages add column if not exists deleted_for_everyone boolean not null default false;
alter table public.messages add column if not exists is_edited            boolean not null default false;
alter table public.messages add column if not exists content              text;
alter table public.messages add column if not exists metadata             jsonb not null default '{}'::jsonb;

-- ----------------------------------------------------------------------------
-- 1. Per-user conversation state (unread marker; is_hidden already exists)
-- ----------------------------------------------------------------------------
alter table public.conversation_members
  add column if not exists marked_unread boolean not null default false;

-- ----------------------------------------------------------------------------
-- 2. Message-level pinning (shared with all conversation members)
-- ----------------------------------------------------------------------------
create table if not exists public.pinned_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  pinned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint uq_pinned_messages_conv_msg unique (conversation_id, message_id)
);

create index if not exists idx_pinned_messages_conv
  on public.pinned_messages (conversation_id, created_at desc);

alter table public.pinned_messages enable row level security;

drop policy if exists "pinned_messages_select" on public.pinned_messages;
create policy "pinned_messages_select"
  on public.pinned_messages for select to authenticated
  using (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = pinned_messages.conversation_id
         and cm.user_id = auth.uid()
    )
  );

drop policy if exists "pinned_messages_insert" on public.pinned_messages;
create policy "pinned_messages_insert"
  on public.pinned_messages for insert to authenticated
  with check (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = pinned_messages.conversation_id
         and cm.user_id = auth.uid()
    )
  );

drop policy if exists "pinned_messages_delete" on public.pinned_messages;
create policy "pinned_messages_delete"
  on public.pinned_messages for delete to authenticated
  using (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = pinned_messages.conversation_id
         and cm.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 3. Message "delete for everyone" — sender-only RLS
-- ----------------------------------------------------------------------------
alter table public.messages enable row level security;

drop policy if exists "messages_delete_own" on public.messages;
create policy "messages_delete_own"
  on public.messages for delete to authenticated
  using (auth.uid() = sender_id);

-- ----------------------------------------------------------------------------
-- 4. Tightened conversation delete RLS (no permission bypass)
--    - Creator may delete the whole conversation.
--    - Either member may delete a 1:1 conversation for everyone.
-- ----------------------------------------------------------------------------
drop policy if exists "conversations_delete" on public.conversations;
create policy "conversations_delete"
  on public.conversations for delete to authenticated
  using (
    auth.uid() = created_by
    or (
      coalesce(is_group, false) = false
      and exists (
        select 1 from public.conversation_members cm
         where cm.conversation_id = conversations.id
           and cm.user_id = auth.uid()
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 5. RPCs — server-authorised deletion (SECURITY DEFINER, self-guarded)
-- ----------------------------------------------------------------------------

-- Delete a single message for everyone. Only the original sender may call this.
create or replace function public.vybora_delete_message_everyone(p_message_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender uuid;
begin
  select sender_id into v_sender from public.messages where id = p_message_id;
  if v_sender is null then
    return; -- already gone
  end if;
  if v_sender <> auth.uid() then
    raise exception 'not_allowed';
  end if;
  update public.messages
     set is_deleted = true,
         deleted_for_everyone = true,
         deleted_at = now(),
         body = '',
         content = null,
         media_url = null,
         metadata = '{}'::jsonb
   where id = p_message_id;
end;
$$;

-- Hide a conversation for the current user only. Other participants are unaffected.
create or replace function public.vybora_delete_conversation_for_me(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversation_members
     set is_hidden = true
   where conversation_id = p_conversation_id
     and user_id = auth.uid();
end;
$$;

-- Delete a conversation for everyone.
-- Authorised: the conversation creator, or either member of a 1:1 conversation.
create or replace function public.vybora_delete_conversation_everyone(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_creator uuid;
  v_group   boolean;
  v_member  boolean;
begin
  select created_by, coalesce(is_group, false)
    into v_creator, v_group
    from public.conversations
   where id = p_conversation_id;
  if v_creator is null then
    return; -- already gone
  end if;
  select exists (
    select 1 from public.conversation_members
     where conversation_id = p_conversation_id
       and user_id = auth.uid()
  ) into v_member;
  if not (auth.uid() = v_creator or (not v_group and v_member)) then
    raise exception 'not_allowed';
  end if;
  delete from public.conversations where id = p_conversation_id;
end;
$$;

-- Mark a conversation as unread for the current user (multi-device safe).
create or replace function public.vybora_mark_conversation_unread(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversation_members
     set marked_unread = true,
         last_read_at = null
   where conversation_id = p_conversation_id
     and user_id = auth.uid();
end;
$$;

grant execute on function public.vybora_delete_message_everyone(uuid) to authenticated;
grant execute on function public.vybora_delete_conversation_for_me(uuid) to authenticated;
grant execute on function public.vybora_delete_conversation_everyone(uuid) to authenticated;
grant execute on function public.vybora_mark_conversation_unread(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. Realtime publication (pinning sync)
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['pinned_messages', 'messages', 'conversation_members', 'message_deletions'] loop
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (
         select 1 from pg_publication_tables
          where pubname = 'supabase_realtime'
            and schemaname = 'public'
            and tablename = t
       ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;
