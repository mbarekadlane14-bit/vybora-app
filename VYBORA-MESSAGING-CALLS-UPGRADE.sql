-- ============================================================================
-- VYBORA — MESSAGING SYSTEM, CALL SIGNALING & SEARCH UPGRADE MIGRATION
-- ============================================================================
-- Safe, additive, idempotent SQL migration for the existing Supabase project.
-- Preserves all existing conversations, messages, profiles, and RLS policies.
-- Run in Supabase Dashboard -> SQL Editor.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. WebRTC Call Signaling Table (vy_call_signals) & Strict Participant RLS
-- ----------------------------------------------------------------------------
create table if not exists public.vy_call_signals (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  caller_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'audio' check (kind in ('audio', 'video')),
  status text not null default 'ringing' check (status in ('ringing', 'accepted', 'rejected', 'declined', 'ended')),
  offer text,
  answer text,
  caller_ice text,
  callee_ice text,
  receiver_id uuid references auth.users(id) on delete set null,
  ended_by text,
  ended_at timestamptz,
  duration_seconds integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vy_call_signals_conv_status
  on public.vy_call_signals (conversation_id, status, created_at desc);

-- Additive upgrades for projects created before call history was introduced.
alter table public.vy_call_signals add column if not exists receiver_id uuid references auth.users(id) on delete set null;
alter table public.vy_call_signals add column if not exists ended_by text;
alter table public.vy_call_signals add column if not exists ended_at timestamptz;
alter table public.vy_call_signals add column if not exists duration_seconds integer;

create index if not exists idx_vy_call_signals_history
  on public.vy_call_signals (conversation_id, created_at desc)
  where status in ('accepted', 'rejected', 'declined', 'ended');

alter table public.vy_call_signals enable row level security;

drop policy if exists "Conversation members can view call signals" on public.vy_call_signals;
create policy "Conversation members can view call signals"
  on public.vy_call_signals
  for select
  to authenticated
  using (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = vy_call_signals.conversation_id
         and cm.user_id = auth.uid()
    )
  );

drop policy if exists "Conversation members can start call signals" on public.vy_call_signals;
create policy "Conversation members can start call signals"
  on public.vy_call_signals
  for insert
  to authenticated
  with check (
    caller_id = auth.uid()
    and exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = vy_call_signals.conversation_id
         and cm.user_id = auth.uid()
    )
  );

drop policy if exists "Conversation members can update call signals" on public.vy_call_signals;
create policy "Conversation members can update call signals"
  on public.vy_call_signals
  for update
  to authenticated
  using (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = vy_call_signals.conversation_id
         and cm.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.conversation_members cm
       where cm.conversation_id = vy_call_signals.conversation_id
         and cm.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 2. Conversation Organization Columns (Pin, Archive, Hide, Mute, Read)
-- ----------------------------------------------------------------------------
alter table public.conversation_members add column if not exists is_pinned boolean not null default false;
alter table public.conversation_members add column if not exists is_archived boolean not null default false;
alter table public.conversation_members add column if not exists is_hidden boolean not null default false;
alter table public.conversation_members add column if not exists muted_until timestamptz;
alter table public.conversation_members add column if not exists last_read_at timestamptz;

create index if not exists idx_conv_members_user_org
  on public.conversation_members (user_id, is_hidden, is_archived, is_pinned);

-- ----------------------------------------------------------------------------
-- 3. Message Editing, Deletion & Search Indexes
-- ----------------------------------------------------------------------------
alter table public.messages add column if not exists edited_at timestamptz;
alter table public.messages add column if not exists deleted_at timestamptz;
alter table public.messages add column if not exists deleted_for_everyone boolean not null default false;

create index if not exists idx_messages_conv_created_desc
  on public.messages (conversation_id, created_at desc);

create index if not exists idx_messages_conv_type
  on public.messages (conversation_id, message_type);

-- ----------------------------------------------------------------------------
-- 4. Per-User Message Deletion Table (Delete for Me)
-- ----------------------------------------------------------------------------
create table if not exists public.message_deletions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uq_message_deletions_msg_user unique (message_id, user_id)
);

alter table public.message_deletions enable row level security;

drop policy if exists "Users manage their own message deletions" on public.message_deletions;
create policy "Users manage their own message deletions"
  on public.message_deletions
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. Realtime publication for live chat, deletion sync & call signaling
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'messages', 'conversation_members', 'message_deletions', 'vy_call_signals'
  ] loop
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
