-- ============================================================
-- VYBORA STAGE — TIKTOK-STYLE LIVE STUDIO & SAFETY MIGRATION
-- 100% Additive & Idempotent. Preserves all existing records & RLS.
-- ============================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='vy_stage_live_sessions') THEN
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS privacy text NOT NULL DEFAULT 'public';
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS broadcast_mode text NOT NULL DEFAULT 'video';
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS topic text;
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS pinned_goal text;
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS peak_viewers integer NOT NULL DEFAULT 0;
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS save_replay boolean NOT NULL DEFAULT false;
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS replay_url text;
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS moderation_settings jsonb NOT NULL DEFAULT '{}'::jsonb;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.vy_stage_live_allowed_viewers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.vy_stage_live_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vy_stage_live_allowed_unique UNIQUE (session_id, user_id)
);
CREATE INDEX IF NOT EXISTS vy_stage_live_allowed_idx ON public.vy_stage_live_allowed_viewers(session_id, user_id);

CREATE TABLE IF NOT EXISTS public.vy_stage_live_moderators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.vy_stage_live_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_moderator boolean NOT NULL DEFAULT true,
  is_muted boolean NOT NULL DEFAULT false,
  is_kicked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vy_stage_live_mod_unique UNIQUE (session_id, user_id)
);
CREATE INDEX IF NOT EXISTS vy_stage_live_mod_idx ON public.vy_stage_live_moderators(session_id, user_id);

CREATE TABLE IF NOT EXISTS public.vy_stage_live_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.vy_stage_live_sessions(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vy_stage_live_audit_idx ON public.vy_stage_live_audit_log(session_id, created_at DESC);

-- Gatekeeper function for live session visibility
CREATE OR REPLACE FUNCTION public.vy_stage_live_can_view(p_session_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.vy_stage_live_sessions l
    WHERE l.id = p_session_id
      AND NOT EXISTS (
        SELECT 1 FROM public.vy_stage_live_moderators m
        WHERE m.session_id = l.id AND m.user_id = p_user_id AND m.is_kicked = true
      )
      AND (
        public.vy_stage_can_manage(l.stage_id, p_user_id)
        OR l.privacy = 'public'
        OR (
          l.privacy = 'followers'
          AND EXISTS (
            SELECT 1 FROM public.vy_stage_followers f
            WHERE f.stage_id = l.stage_id AND f.user_id = p_user_id AND f.status = 'active'
          )
        )
        OR (
          l.privacy = 'specific_followers'
          AND EXISTS (
            SELECT 1 FROM public.vy_stage_live_allowed_viewers av
            WHERE av.session_id = l.id AND av.user_id = p_user_id
          )
        )
      )
  );
$$;

-- Single-argument overload (avoids 42883 function-not-found errors)
CREATE OR REPLACE FUNCTION public.vy_stage_live_can_view(p_session_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.vy_stage_live_can_view(p_session_id, auth.uid());
$$;

ALTER TABLE public.vy_stage_live_allowed_viewers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_live_moderators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_live_audit_log ENABLE ROW LEVEL SECURITY;

-- Update live sessions SELECT policy with Gatekeeper (direct host/creator/manager check first)
DROP POLICY IF EXISTS vy_stage_live_select ON public.vy_stage_live_sessions;
CREATE POLICY vy_stage_live_select ON public.vy_stage_live_sessions FOR SELECT TO authenticated
USING (
  created_by = auth.uid()
  OR (stage_id IS NOT NULL AND public.vy_stage_can_manage(stage_id, auth.uid()))
  OR public.vy_stage_live_can_view(id)
);

-- Allowed viewers policies
DROP POLICY IF EXISTS vy_stage_live_allowed_select ON public.vy_stage_live_allowed_viewers;
CREATE POLICY vy_stage_live_allowed_select ON public.vy_stage_live_allowed_viewers FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.vy_stage_live_sessions l WHERE l.id = session_id AND public.vy_stage_can_manage(l.stage_id, auth.uid()))
);
DROP POLICY IF EXISTS vy_stage_live_allowed_write ON public.vy_stage_live_allowed_viewers;
CREATE POLICY vy_stage_live_allowed_write ON public.vy_stage_live_allowed_viewers FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.vy_stage_live_sessions l WHERE l.id = session_id AND public.vy_stage_can_manage(l.stage_id, auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM public.vy_stage_live_sessions l WHERE l.id = session_id AND public.vy_stage_can_manage(l.stage_id, auth.uid())));

-- Moderators policies
DROP POLICY IF EXISTS vy_stage_live_mod_select ON public.vy_stage_live_moderators;
CREATE POLICY vy_stage_live_mod_select ON public.vy_stage_live_moderators FOR SELECT TO authenticated
USING (public.vy_stage_live_can_view(session_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_live_mod_write ON public.vy_stage_live_moderators;
CREATE POLICY vy_stage_live_mod_write ON public.vy_stage_live_moderators FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.vy_stage_live_sessions l WHERE l.id = session_id AND public.vy_stage_can_manage(l.stage_id, auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM public.vy_stage_live_sessions l WHERE l.id = session_id AND public.vy_stage_can_manage(l.stage_id, auth.uid())));

-- Audit log policies
DROP POLICY IF EXISTS vy_stage_live_audit_select ON public.vy_stage_live_audit_log;
CREATE POLICY vy_stage_live_audit_select ON public.vy_stage_live_audit_log FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.vy_stage_live_sessions l WHERE l.id = session_id AND public.vy_stage_can_manage(l.stage_id, auth.uid())));
DROP POLICY IF EXISTS vy_stage_live_audit_insert ON public.vy_stage_live_audit_log;
CREATE POLICY vy_stage_live_audit_insert ON public.vy_stage_live_audit_log FOR INSERT TO authenticated
WITH CHECK (
  actor_user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.vy_stage_live_sessions l
    WHERE l.id = session_id
      AND (
        public.vy_stage_can_manage(l.stage_id, auth.uid())
        OR EXISTS (SELECT 1 FROM public.vy_stage_live_moderators m WHERE m.session_id = l.id AND m.user_id = auth.uid() AND m.is_moderator = true AND m.is_kicked = false)
      )
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vy_stage_live_allowed_viewers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vy_stage_live_moderators TO authenticated;
GRANT SELECT, INSERT ON public.vy_stage_live_audit_log TO authenticated;
