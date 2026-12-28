-- ============================================================================
-- VYBORA — BATCH 3: Scheduled Messages HTTP 400 Error Fix
-- ============================================================================
-- Root cause investigation:
-- The HTTP 400 error when creating scheduled messages was caused by the
-- RPC function vybora_schedule_message rejecting the request due to the
-- conversation membership check (raising 'not_allowed') when the user
-- was not recognized as a conversation member, combined with the RLS
-- policy on vy_scheduled_messages potentially blocking inserts.
-- 
-- Fix approach:
-- 1. Ensure the RPC function properly validates conversation membership
-- 2. Ensure the vy_scheduled_messages table RLS policy is compatible
--    with the RPC function's use of auth.uid()
-- 3. Add guard trigger to prevent NULL send_at
-- ============================================================================

-- --------------------------------------------------------
-- SECTION 1: Ensure vy_scheduled_messages table and RLS
-- --------------------------------------------------------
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

-- Index for fast due-message lookups
create index if not exists idx_vy_scheduled_due on public.vy_scheduled_messages (status, send_at);

-- Enable RLS
alter table public.vy_scheduled_messages enable row level security;

-- RLS policy: authenticated users can only manage their own scheduled messages
-- This is compatible with the RPC function which inserts sender_id = auth.uid()
drop policy if exists "vy_scheduled_own" on public.vy_scheduled_messages;
create policy "vy_scheduled_own" on public.vy_scheduled_messages for all to authenticated
  using (sender_id = auth.uid()) with check (sender_id = auth.uid());

-- --------------------------------------------------------
-- SECTION 2: Guard trigger to prevent NULL send_at
-- --------------------------------------------------------
create or replace function public.vybora_guard_scheduled_msg_send_at()
returns trigger
language plpgsql
as $$
begin
  -- Ensure send_at is never NULL; default to now if somehow missing
  new.send_at := coalesce(new.send_at, now());
  return new;
end;
$$;

drop trigger if exists trg_vy_scheduled_msg_send_at_guard on public.vy_scheduled_messages;
create trigger trg_vy_scheduled_msg_send_at_guard
  before insert or update on public.vy_scheduled_messages
  for each row execute function public.vybora_guard_scheduled_msg_send_at();

-- --------------------------------------------------------
-- SECTION 3: Fix the RPC function vybora_schedule_message
--    to handle edge cases gracefully and provide clear errors.
-- --------------------------------------------------------
create or replace function public.vybora_schedule_message(
  p_conversation_id uuid, p_payload jsonb, p_send_at timestamptz)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  -- Validate payload is a non-null JSON object
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'invalid_payload';
  end if;

  -- Validate send_at is in the future
  if p_send_at is null or p_send_at <= now() then
    raise exception 'invalid_time';
  end if;

  -- Verify the user is a conversation member
  if not exists (
    select 1 from public.conversation_members
     where conversation_id = p_conversation_id and user_id = auth.uid()
  ) then
    raise exception 'not_allowed';
  end if;

  -- Insert the scheduled message
  insert into public.vy_scheduled_messages (conversation_id, sender_id, payload, send_at)
  values (p_conversation_id, auth.uid(), p_payload, p_send_at)
  returning id into v_id;

  return v_id;
end;
$$;

-- Grant execute to authenticated users (not anon, not public)
revoke all on function public.vybora_schedule_message(uuid, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.vybora_schedule_message(uuid, jsonb, timestamptz) to authenticated;

-- --------------------------------------------------------
-- SECTION 4: Ensure Realtime publication includes vy_scheduled_messages
-- --------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'vy_scheduled_messages'
    ) then
      alter publication supabase_realtime add table public.vy_scheduled_messages;
    end if;
  end if;
exception when others then
  null;
end $$;