-- ============================================================
-- VYBORA STAGE — PART 3 MIGRATION (ADDITIVE, IDEMPOTENT)
-- Complete stage features: content, backstage, voice drops, realm,
-- events, moderation, reports/appeals, activity, recycle/archive,
-- ownership transfer, exports, settings/support tables.
-- SAFE: no drops, no deletes, no truncates, no existing data changes.
-- ============================================================

DO $$ BEGIN CREATE EXTENSION IF NOT EXISTS pgcrypto; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;

-- 1) Extend existing posts/stories with nullable stage linkage (additive only)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='posts') THEN
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS stage_id uuid;
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS stage_visibility text DEFAULT 'public';
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS is_pinned boolean DEFAULT false;
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS is_featured boolean DEFAULT false;
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS post_status text DEFAULT 'published'; -- draft|scheduled|published|hidden|archived|deleted
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS published_at timestamptz;
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS allow_comments boolean DEFAULT true;
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS comments_locked boolean DEFAULT false;
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS stage_collection text;
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS content_kind text DEFAULT 'post'; -- post|announcement|audio|music|backstage
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
    ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS archived_at timestamptz;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='stories') THEN
    ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS stage_id uuid;
    ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS visibility text DEFAULT 'public';
    ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS is_highlight boolean DEFAULT false;
    ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS highlight_title text;
    ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
    ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS archived_at timestamptz;
  END IF;
END $$;

-- Add FK only if vy_stages exists and constraint not present
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='vy_stages') THEN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='posts' AND column_name='stage_id') THEN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='posts_stage_id_fkey') THEN
        ALTER TABLE public.posts ADD CONSTRAINT posts_stage_id_fkey FOREIGN KEY (stage_id) REFERENCES public.vy_stages(id) ON DELETE SET NULL;
      END IF;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='stories' AND column_name='stage_id') THEN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='stories_stage_id_fkey') THEN
        ALTER TABLE public.stories ADD CONSTRAINT stories_stage_id_fkey FOREIGN KEY (stage_id) REFERENCES public.vy_stages(id) ON DELETE SET NULL;
      END IF;
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS posts_stage_id_idx ON public.posts(stage_id, created_at DESC) WHERE stage_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS posts_stage_status_idx ON public.posts(stage_id, post_status) WHERE stage_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS stories_stage_id_idx ON public.stories(stage_id, created_at DESC) WHERE stage_id IS NOT NULL;

-- 2) Stage settings (one row per stage)
CREATE TABLE IF NOT EXISTS public.vy_stage_settings (
  stage_id uuid PRIMARY KEY REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  general jsonb NOT NULL DEFAULT '{}'::jsonb,
  privacy jsonb NOT NULL DEFAULT '{}'::jsonb,
  audience jsonb NOT NULL DEFAULT '{}'::jsonb,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  notifications jsonb NOT NULL DEFAULT '{}'::jsonb,
  security jsonb NOT NULL DEFAULT '{}'::jsonb,
  accessibility jsonb NOT NULL DEFAULT '{}'::jsonb,
  moderation jsonb NOT NULL DEFAULT '{"banned_words":[],"auto_hide_reports":3,"allow_comments":true}'::jsonb,
  appearance jsonb NOT NULL DEFAULT '{}'::jsonb,
  links jsonb NOT NULL DEFAULT '[]'::jsonb,
  maintenance_mode boolean NOT NULL DEFAULT false,
  welcome_message text,
  announcement_banner text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3) Stage collections (REALM / content organization)
CREATE TABLE IF NOT EXISTS public.vy_stage_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  kind text NOT NULL DEFAULT 'collection', -- collection|gallery|playlist|project|music
  cover_url text,
  is_public boolean NOT NULL DEFAULT true,
  is_pinned boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vy_stage_collections_stage_idx ON public.vy_stage_collections(stage_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.vy_stage_collection_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL REFERENCES public.vy_stage_collections(id) ON DELETE CASCADE,
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  post_id bigint,
  media_url text,
  media_type text,
  title text,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vy_stage_collection_items_col_idx ON public.vy_stage_collection_items(collection_id, sort_order, created_at DESC);

-- 4) Voice Drops
CREATE TABLE IF NOT EXISTS public.vy_stage_voice_drops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text,
  description text,
  audio_url text NOT NULL,
  cover_url text,
  duration_seconds integer,
  visibility text NOT NULL DEFAULT 'public', -- public|followers|members|private
  is_featured boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'published', -- published|hidden|deleted
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS vy_stage_voice_drops_stage_idx ON public.vy_stage_voice_drops(stage_id, created_at DESC);

-- 5) Backstage memberships / access (no real payment processing)
CREATE TABLE IF NOT EXISTS public.vy_stage_membership_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  price_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  interval text NOT NULL DEFAULT 'monthly', -- monthly|yearly|one_time|free
  is_active boolean NOT NULL DEFAULT true,
  benefits jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vy_stage_membership_plans_stage_idx ON public.vy_stage_membership_plans(stage_id, is_active);

CREATE TABLE IF NOT EXISTS public.vy_stage_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.vy_stage_membership_plans(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending', -- pending|active|expired|canceled
  provider text, -- stripe/manual/etc (not activated)
  provider_ref text,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vy_stage_subscriptions_unique UNIQUE(stage_id, user_id, plan_id)
);
CREATE INDEX IF NOT EXISTS vy_stage_subscriptions_stage_idx ON public.vy_stage_subscriptions(stage_id, status);

-- 6) Events
CREATE TABLE IF NOT EXISTS public.vy_stage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  cover_url text,
  location_text text,
  online_url text,
  timezone text,
  starts_at timestamptz,
  ends_at timestamptz,
  status text NOT NULL DEFAULT 'scheduled', -- draft|scheduled|live|ended|canceled
  visibility text NOT NULL DEFAULT 'public',
  registration_enabled boolean NOT NULL DEFAULT false,
  capacity integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vy_stage_events_stage_idx ON public.vy_stage_events(stage_id, starts_at DESC);

CREATE TABLE IF NOT EXISTS public.vy_stage_event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.vy_stage_events(id) ON DELETE CASCADE,
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'registered', -- registered|canceled|attended
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vy_stage_event_reg_unique UNIQUE(event_id, user_id)
);
CREATE INDEX IF NOT EXISTS vy_stage_event_regs_event_idx ON public.vy_stage_event_registrations(event_id, status);

-- 7) Live sessions (real-architecture records; provider integration external)
CREATE TABLE IF NOT EXISTS public.vy_stage_live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'scheduled', -- scheduled|live|ended|canceled
  provider text, -- e.g. livekit/agora/custom (config required)
  provider_room_id text,
  provider_playback_url text,
  scheduled_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  viewer_count integer NOT NULL DEFAULT 0, -- only valid when provider reports; default 0
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vy_stage_live_stage_idx ON public.vy_stage_live_sessions(stage_id, created_at DESC);

-- 8) Reports / moderation / appeals
CREATE TABLE IF NOT EXISTS public.vy_stage_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL, -- post|comment|user|story|voice_drop|event
  target_id text NOT NULL,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'open', -- open|reviewing|resolved|rejected
  resolution_note text,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vy_stage_reports_stage_idx ON public.vy_stage_reports(stage_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.vy_stage_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  report_id uuid REFERENCES public.vy_stage_reports(id) ON DELETE SET NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open', -- open|reviewing|accepted|rejected
  decision_note text,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vy_stage_appeals_stage_idx ON public.vy_stage_appeals(stage_id, status, created_at DESC);

-- 9) Ownership transfer requests
CREATE TABLE IF NOT EXISTS public.vy_stage_ownership_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  from_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  to_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending', -- pending|accepted|rejected|canceled|completed
  confirmation_code text,
  requested_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  completed_at timestamptz,
  note text
);
CREATE INDEX IF NOT EXISTS vy_stage_transfer_stage_idx ON public.vy_stage_ownership_transfers(stage_id, status);

-- 10) Export requests
CREATE TABLE IF NOT EXISTS public.vy_stage_export_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending', -- pending|processing|ready|failed|expired
  export_type text NOT NULL DEFAULT 'full',
  file_url text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS vy_stage_export_stage_idx ON public.vy_stage_export_requests(stage_id, created_at DESC);

-- 11) Extend audit log columns safely (table created in PART 2)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='vy_stage_audit_log') THEN
    ALTER TABLE public.vy_stage_audit_log ADD COLUMN IF NOT EXISTS target_type text;
    ALTER TABLE public.vy_stage_audit_log ADD COLUMN IF NOT EXISTS target_id text;
  END IF;
END $$;

-- 12) RLS enable
ALTER TABLE public.vy_stage_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_voice_drops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_live_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_ownership_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_export_requests ENABLE ROW LEVEL SECURITY;
-- 13) Policies (idempotent)
-- settings
DROP POLICY IF EXISTS vy_stage_settings_select ON public.vy_stage_settings;
CREATE POLICY vy_stage_settings_select ON public.vy_stage_settings FOR SELECT TO authenticated
USING (public.vy_stage_is_public(stage_id) OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_settings_write ON public.vy_stage_settings;
CREATE POLICY vy_stage_settings_write ON public.vy_stage_settings FOR ALL TO authenticated
USING (public.vy_stage_is_owner(stage_id, auth.uid()) OR public.vy_stage_has_role(stage_id, ARRAY['owner','administrator'], auth.uid()))
WITH CHECK (public.vy_stage_is_owner(stage_id, auth.uid()) OR public.vy_stage_has_role(stage_id, ARRAY['owner','administrator'], auth.uid()));

-- collections
DROP POLICY IF EXISTS vy_stage_collections_select ON public.vy_stage_collections;
CREATE POLICY vy_stage_collections_select ON public.vy_stage_collections FOR SELECT TO authenticated
USING (is_public = true AND public.vy_stage_is_public(stage_id) OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_collections_write ON public.vy_stage_collections;
CREATE POLICY vy_stage_collections_write ON public.vy_stage_collections FOR ALL TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()))
WITH CHECK (public.vy_stage_can_manage(stage_id, auth.uid()));

DROP POLICY IF EXISTS vy_stage_collection_items_select ON public.vy_stage_collection_items;
CREATE POLICY vy_stage_collection_items_select ON public.vy_stage_collection_items FOR SELECT TO authenticated
USING (public.vy_stage_is_public(stage_id) OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_collection_items_write ON public.vy_stage_collection_items;
CREATE POLICY vy_stage_collection_items_write ON public.vy_stage_collection_items FOR ALL TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()))
WITH CHECK (public.vy_stage_can_manage(stage_id, auth.uid()));

-- voice drops
DROP POLICY IF EXISTS vy_stage_voice_drops_select ON public.vy_stage_voice_drops;
CREATE POLICY vy_stage_voice_drops_select ON public.vy_stage_voice_drops FOR SELECT TO authenticated
USING ((status='published' AND (visibility='public' AND public.vy_stage_is_public(stage_id) OR (visibility='followers' AND EXISTS(SELECT 1 FROM public.vy_stage_followers f WHERE f.stage_id=stage_id AND f.user_id=auth.uid() AND f.status='active')))) OR public.vy_stage_can_manage(stage_id, auth.uid()) OR user_id=auth.uid());
DROP POLICY IF EXISTS vy_stage_voice_drops_insert ON public.vy_stage_voice_drops;
CREATE POLICY vy_stage_voice_drops_insert ON public.vy_stage_voice_drops FOR INSERT TO authenticated
WITH CHECK (user_id=auth.uid() AND public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_voice_drops_update ON public.vy_stage_voice_drops;
CREATE POLICY vy_stage_voice_drops_update ON public.vy_stage_voice_drops FOR UPDATE TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()) OR user_id=auth.uid())
WITH CHECK (public.vy_stage_can_manage(stage_id, auth.uid()) OR user_id=auth.uid());
DROP POLICY IF EXISTS vy_stage_voice_drops_delete ON public.vy_stage_voice_drops;
CREATE POLICY vy_stage_voice_drops_delete ON public.vy_stage_voice_drops FOR DELETE TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()) OR user_id=auth.uid());

-- membership plans/subscriptions
DROP POLICY IF EXISTS vy_stage_membership_plans_select ON public.vy_stage_membership_plans;
CREATE POLICY vy_stage_membership_plans_select ON public.vy_stage_membership_plans FOR SELECT TO authenticated
USING (is_active=true OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_membership_plans_write ON public.vy_stage_membership_plans;
CREATE POLICY vy_stage_membership_plans_write ON public.vy_stage_membership_plans FOR ALL TO authenticated
USING (public.vy_stage_is_owner(stage_id, auth.uid()) OR public.vy_stage_has_role(stage_id, ARRAY['owner','administrator'], auth.uid()))
WITH CHECK (public.vy_stage_is_owner(stage_id, auth.uid()) OR public.vy_stage_has_role(stage_id, ARRAY['owner','administrator'], auth.uid()));

DROP POLICY IF EXISTS vy_stage_subscriptions_select ON public.vy_stage_subscriptions;
CREATE POLICY vy_stage_subscriptions_select ON public.vy_stage_subscriptions FOR SELECT TO authenticated
USING (user_id=auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_subscriptions_insert ON public.vy_stage_subscriptions;
CREATE POLICY vy_stage_subscriptions_insert ON public.vy_stage_subscriptions FOR INSERT TO authenticated
WITH CHECK (user_id=auth.uid());
DROP POLICY IF EXISTS vy_stage_subscriptions_update ON public.vy_stage_subscriptions;
CREATE POLICY vy_stage_subscriptions_update ON public.vy_stage_subscriptions FOR UPDATE TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()) OR user_id=auth.uid())
WITH CHECK (public.vy_stage_can_manage(stage_id, auth.uid()) OR user_id=auth.uid());

-- events
DROP POLICY IF EXISTS vy_stage_events_select ON public.vy_stage_events;
CREATE POLICY vy_stage_events_select ON public.vy_stage_events FOR SELECT TO authenticated
USING (visibility='public' OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_events_write ON public.vy_stage_events;
CREATE POLICY vy_stage_events_write ON public.vy_stage_events FOR ALL TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()))
WITH CHECK (public.vy_stage_can_manage(stage_id, auth.uid()));

DROP POLICY IF EXISTS vy_stage_event_regs_select ON public.vy_stage_event_registrations;
CREATE POLICY vy_stage_event_regs_select ON public.vy_stage_event_registrations FOR SELECT TO authenticated
USING (user_id=auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_event_regs_insert ON public.vy_stage_event_registrations;
CREATE POLICY vy_stage_event_regs_insert ON public.vy_stage_event_registrations FOR INSERT TO authenticated
WITH CHECK (user_id=auth.uid());
DROP POLICY IF EXISTS vy_stage_event_regs_update ON public.vy_stage_event_registrations;
CREATE POLICY vy_stage_event_regs_update ON public.vy_stage_event_registrations FOR UPDATE TO authenticated
USING (user_id=auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));

-- live sessions
DROP POLICY IF EXISTS vy_stage_live_select ON public.vy_stage_live_sessions;
CREATE POLICY vy_stage_live_select ON public.vy_stage_live_sessions FOR SELECT TO authenticated
USING (true);
DROP POLICY IF EXISTS vy_stage_live_write ON public.vy_stage_live_sessions;
CREATE POLICY vy_stage_live_write ON public.vy_stage_live_sessions FOR ALL TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()))
WITH CHECK (public.vy_stage_can_manage(stage_id, auth.uid()));

-- reports/appeals
DROP POLICY IF EXISTS vy_stage_reports_select ON public.vy_stage_reports;
CREATE POLICY vy_stage_reports_select ON public.vy_stage_reports FOR SELECT TO authenticated
USING (reporter_id=auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_reports_insert ON public.vy_stage_reports;
CREATE POLICY vy_stage_reports_insert ON public.vy_stage_reports FOR INSERT TO authenticated
WITH CHECK (reporter_id=auth.uid());
DROP POLICY IF EXISTS vy_stage_reports_update ON public.vy_stage_reports;
CREATE POLICY vy_stage_reports_update ON public.vy_stage_reports FOR UPDATE TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()));

DROP POLICY IF EXISTS vy_stage_appeals_select ON public.vy_stage_appeals;
CREATE POLICY vy_stage_appeals_select ON public.vy_stage_appeals FOR SELECT TO authenticated
USING (user_id=auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_appeals_insert ON public.vy_stage_appeals;
CREATE POLICY vy_stage_appeals_insert ON public.vy_stage_appeals FOR INSERT TO authenticated
WITH CHECK (user_id=auth.uid());
DROP POLICY IF EXISTS vy_stage_appeals_update ON public.vy_stage_appeals;
CREATE POLICY vy_stage_appeals_update ON public.vy_stage_appeals FOR UPDATE TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()));

-- ownership transfers
DROP POLICY IF EXISTS vy_stage_transfers_select ON public.vy_stage_ownership_transfers;
CREATE POLICY vy_stage_transfers_select ON public.vy_stage_ownership_transfers FOR SELECT TO authenticated
USING (from_user_id=auth.uid() OR to_user_id=auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_transfers_insert ON public.vy_stage_ownership_transfers;
CREATE POLICY vy_stage_transfers_insert ON public.vy_stage_ownership_transfers FOR INSERT TO authenticated
WITH CHECK (from_user_id=auth.uid() AND public.vy_stage_is_owner(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_transfers_update ON public.vy_stage_ownership_transfers;
CREATE POLICY vy_stage_transfers_update ON public.vy_stage_ownership_transfers FOR UPDATE TO authenticated
USING (from_user_id=auth.uid() OR to_user_id=auth.uid());

-- export requests
DROP POLICY IF EXISTS vy_stage_exports_select ON public.vy_stage_export_requests;
CREATE POLICY vy_stage_exports_select ON public.vy_stage_export_requests FOR SELECT TO authenticated
USING (requested_by=auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_exports_insert ON public.vy_stage_export_requests;
CREATE POLICY vy_stage_exports_insert ON public.vy_stage_export_requests FOR INSERT TO authenticated
WITH CHECK (requested_by=auth.uid() AND public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_exports_update ON public.vy_stage_export_requests;
CREATE POLICY vy_stage_exports_update ON public.vy_stage_export_requests FOR UPDATE TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()));

-- grants
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_settings TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_collections TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_collection_items TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_voice_drops TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_membership_plans TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_subscriptions TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_events TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_event_registrations TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_live_sessions TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_reports TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_appeals TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_ownership_transfers TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vy_stage_export_requests TO authenticated;
