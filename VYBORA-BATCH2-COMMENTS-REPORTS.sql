-- ============================================================================
-- VYBORA — BATCH 2: Advanced Comment Interaction & Reporting Migration
-- Idempotent, safe to run multiple times on an existing Supabase project.
-- Preserves all existing comments, replies, reports, and RLS rules.
-- ============================================================================

-- 1. Track comment edits with updated_at on public.comments
alter table public.comments
  add column if not exists updated_at timestamptz;

-- 2. Ensure public.comments has RLS enabled and safe ownership policies
alter table public.comments enable row level security;

drop policy if exists vy_comments_select_b2 on public.comments;
create policy vy_comments_select_b2 on public.comments
  for select to authenticated
  using (true);

drop policy if exists vy_comments_update_own_b2 on public.comments;
create policy vy_comments_update_own_b2 on public.comments
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists vy_comments_delete_own_or_post_owner_b2 on public.comments;
create policy vy_comments_delete_own_or_post_owner_b2 on public.comments
  for delete to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.posts p
      where p.id = comments.post_id
        and p.user_id = auth.uid()
    )
  );

-- 3. Extend public.reports with structured category & optional explanation details
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null,
  target_id   text not null,
  reason      text not null,
  status      text not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now()
);

alter table public.reports
  add column if not exists category text;

alter table public.reports
  add column if not exists details text;

-- 4. Reporter privacy & RLS on public.reports
alter table public.reports enable row level security;

drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports
  for select to authenticated
  using (auth.uid() = reporter_id);

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports
  for insert to authenticated
  with check (auth.uid() = reporter_id);

-- 5. Prevent duplicate reports from the same user for the same target
-- Only adds the unique index if no duplicate rows already exist.
do $$
begin
  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and indexname = 'idx_reports_unique_user_target'
  ) then
    if not exists (
      select 1
      from public.reports
      group by reporter_id, target_type, target_id
      having count(*) > 1
    ) then
      create unique index idx_reports_unique_user_target
        on public.reports (reporter_id, target_type, target_id);
    end if;
  end if;
end $$;

-- 6. Helpful index for fast nested reply lookup
create index if not exists idx_comments_post_parent_created
  on public.comments (post_id, parent_id, created_at);

-- 7. Ensure public.comments is in supabase_realtime publication
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'comments'
    ) then
      execute 'alter publication supabase_realtime add table public.comments';
    end if;
  end if;
end $$;
