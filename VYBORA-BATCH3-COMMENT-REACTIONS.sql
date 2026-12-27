-- ============================================================================
-- VYBORA — BATCH 3: Complete Comment Reactions & Dedicated Reactions Page
-- Idempotent migration. Preserves all existing reactions, posts reactions,
-- comments, and security policies.
-- ============================================================================

-- 1. Ensure public.comment_reactions table exists with strict uniqueness
create table if not exists public.comment_reactions (
  id uuid primary key default gen_random_uuid(),
  comment_id bigint not null references public.comments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  reaction_type text not null default 'like',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (comment_id, user_id)
);

alter table public.comment_reactions
  add column if not exists updated_at timestamptz not null default now();

-- 2. Normalize any unexpected legacy reaction values safely before check constraint
update public.comment_reactions
   set reaction_type = 'like'
 where reaction_type is null
    or lower(reaction_type) not in ('like', 'love', 'haha', 'wow', 'sad', 'angry');

update public.comment_reactions
   set reaction_type = lower(reaction_type)
 where reaction_type <> lower(reaction_type);

-- 3. Remove duplicate rows (keep most recent) only if any exist before enforcing unique index
delete from public.comment_reactions a
 using public.comment_reactions b
 where a.comment_id = b.comment_id
   and a.user_id = b.user_id
   and (a.created_at < b.created_at or (a.created_at = b.created_at and a.id::text < b.id::text));

create unique index if not exists idx_comment_reactions_unique_user_comment
  on public.comment_reactions (comment_id, user_id);

-- 4. Restrict reaction_type to the 6 supported types
do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'chk_comment_reactions_type'
       and conrelid = 'public.comment_reactions'::regclass
  ) then
    alter table public.comment_reactions
      add constraint chk_comment_reactions_type
      check (reaction_type in ('like', 'love', 'haha', 'wow', 'sad', 'angry'));
  end if;
end $$;

-- 5. Indexes for fast counts, filtering, and pagination
create index if not exists idx_comment_reactions_comment_type_created
  on public.comment_reactions (comment_id, reaction_type, created_at desc);

create index if not exists idx_comment_reactions_comment_created
  on public.comment_reactions (comment_id, created_at desc);

create index if not exists idx_comment_reactions_user_id
  on public.comment_reactions (user_id);

-- 6. Grants & RLS (preserve owner-only mutations, respect blocking on SELECT if blocked_users exists)
grant select, insert, update, delete on table public.comment_reactions to authenticated;
grant select on table public.comment_reactions to anon;

alter table public.comment_reactions enable row level security;

do $$
begin
  drop policy if exists comment_reactions_select on public.comment_reactions;
  if to_regclass('public.blocked_users') is not null then
    execute $pol$
      create policy comment_reactions_select on public.comment_reactions
        for select to authenticated, anon
        using (
          auth.uid() is null
          or not exists (
            select 1
              from public.blocked_users b
             where (b.blocker_id = auth.uid() and b.blocked_id = comment_reactions.user_id)
                or (b.blocker_id = comment_reactions.user_id and b.blocked_id = auth.uid())
          )
        )
    $pol$;
  else
    execute $pol$
      create policy comment_reactions_select on public.comment_reactions
        for select to authenticated, anon
        using (true)
    $pol$;
  end if;
end $$;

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

-- 7. Ensure comment_reactions is in supabase_realtime publication
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
        from pg_publication_tables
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
