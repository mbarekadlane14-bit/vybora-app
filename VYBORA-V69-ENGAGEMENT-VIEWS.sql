-- ============================================================================
-- VYBORA — V69: Real Post View Records (idempotent, RLS-safe)
-- ----------------------------------------------------------------------------
-- Purpose: allow engagement summaries to display a genuine "👁 N" view count
-- sourced exclusively from real database rows (one view per authenticated user
-- per post). No fake, seeded, or inflated numbers are ever inserted.
--
-- Run this file in the Supabase SQL Editor before expecting view counts to
-- appear. Until it is run, the client omits the view indicator completely.
-- ============================================================================

create table if not exists public.post_views (
  id bigserial primary key,
  post_id bigint not null references public.posts (id) on delete cascade,
  viewer_id uuid not null references auth.users (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  unique (post_id, viewer_id)
);

create index if not exists idx_post_views_post_id on public.post_views (post_id);
create index if not exists idx_post_views_viewer_id on public.post_views (viewer_id);

grant select on table public.post_views to anon, authenticated;
grant insert on table public.post_views to authenticated;

alter table public.post_views enable row level security;

drop policy if exists post_views_select on public.post_views;
create policy post_views_select on public.post_views
  for select to anon, authenticated
  using (true);

drop policy if exists post_views_insert_own on public.post_views;
create policy post_views_insert_own on public.post_views
  for insert to authenticated
  with check (auth.uid() = viewer_id);

-- Record a real view for the signed-in user, at most once per post.
create or replace function public.vybora_record_post_view(p_post_id bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_post_id is null then
    return false;
  end if;
  if not exists (select 1 from public.posts where id = p_post_id) then
    return false;
  end if;
  insert into public.post_views (post_id, viewer_id)
  values (p_post_id, v_uid)
  on conflict (post_id, viewer_id) do nothing;
  return true;
end;
$$;

revoke all on function public.vybora_record_post_view(bigint) from public, anon;
grant execute on function public.vybora_record_post_view(bigint) to authenticated;

-- Optional realtime updates for live view counts.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'post_views'
    ) then
      alter publication supabase_realtime add table public.post_views;
    end if;
  end if;
exception when others then
  null;
end $$;
