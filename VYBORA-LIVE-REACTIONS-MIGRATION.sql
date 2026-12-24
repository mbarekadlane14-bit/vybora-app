-- ============================================================================
-- VYBORA — ADVANCED LIVE REACTIONS & TAPPING SYSTEM MIGRATION (تكبيس)
-- 100% Additive & Idempotent. Preserves all existing data and RLS policies.
-- ============================================================================

BEGIN;

-- 1) Add host-controlled reaction visibility permission to live sessions
DO $$
BEGIN
  IF to_regclass('public.vy_stage_live_sessions') IS NOT NULL THEN
    ALTER TABLE public.vy_stage_live_sessions
      ADD COLUMN IF NOT EXISTS reaction_visibility text NOT NULL DEFAULT 'host_only';

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'vy_live_reaction_visibility_chk'
    ) THEN
      ALTER TABLE public.vy_stage_live_sessions
        ADD CONSTRAINT vy_live_reaction_visibility_chk
        CHECK (reaction_visibility IN ('host_only', 'everyone', 'totals_only'));
    END IF;
  END IF;
END $$;

-- 2) Reaction taps table: 1 row per (session_id, user_id, reaction_type)
--    Unique participants = COUNT(DISTINCT user_id)
--    Total taps          = SUM(tap_count)
CREATE TABLE IF NOT EXISTS public.vy_live_reaction_taps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.vy_stage_live_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reaction_type text NOT NULL CHECK (reaction_type IN ('love', 'like', 'laugh', 'wow', 'angry')),
  tap_count bigint NOT NULL DEFAULT 0 CHECK (tap_count >= 0),
  display_name text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vy_live_reaction_taps_unique UNIQUE (session_id, user_id, reaction_type)
);

CREATE INDEX IF NOT EXISTS vy_live_reaction_taps_session_idx
  ON public.vy_live_reaction_taps(session_id, reaction_type, tap_count DESC);

ALTER TABLE public.vy_live_reaction_taps ENABLE ROW LEVEL SECURITY;

-- 3) RLS Policies honoring host-controlled reaction_visibility
DROP POLICY IF EXISTS vy_live_reaction_taps_select ON public.vy_live_reaction_taps;
CREATE POLICY vy_live_reaction_taps_select ON public.vy_live_reaction_taps
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.vy_stage_live_sessions l
      WHERE l.id = session_id
        AND (
          l.host_user_id = auth.uid()
          OR l.created_by = auth.uid()
          OR (l.stage_id IS NOT NULL AND public.vy_stage_can_manage(l.stage_id, auth.uid()))
          OR (l.reaction_visibility = 'everyone' AND public.vy_stage_live_can_view(l.id))
        )
    )
  );

DROP POLICY IF EXISTS vy_live_reaction_taps_write_self ON public.vy_live_reaction_taps;
CREATE POLICY vy_live_reaction_taps_write_self ON public.vy_live_reaction_taps
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.vy_stage_live_can_view(session_id)
  );

DROP POLICY IF EXISTS vy_live_reaction_taps_update_self ON public.vy_live_reaction_taps;
CREATE POLICY vy_live_reaction_taps_update_self ON public.vy_live_reaction_taps
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE ON public.vy_live_reaction_taps TO authenticated;

-- 4) Atomic RPC to record repeated taps (تكبيس)
CREATE OR REPLACE FUNCTION public.vy_record_live_reaction_taps(
  p_session_id uuid,
  p_reaction_type text,
  p_delta integer DEFAULT 1,
  p_display_name text DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_delta integer := greatest(1, least(coalesce(p_delta, 1), 200));
  v_total bigint;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_reaction_type NOT IN ('love', 'like', 'laugh', 'wow', 'angry') THEN
    RAISE EXCEPTION 'Invalid reaction type';
  END IF;

  IF NOT public.vy_stage_live_can_view(p_session_id) THEN
    RAISE EXCEPTION 'Not authorized for this live session';
  END IF;

  INSERT INTO public.vy_live_reaction_taps (session_id, user_id, reaction_type, tap_count, display_name, updated_at)
  VALUES (p_session_id, v_uid, p_reaction_type, v_delta, nullif(trim(coalesce(p_display_name, '')), ''), now())
  ON CONFLICT (session_id, user_id, reaction_type)
  DO UPDATE SET
    tap_count = public.vy_live_reaction_taps.tap_count + v_delta,
    display_name = coalesce(nullif(trim(coalesce(p_display_name, '')), ''), public.vy_live_reaction_taps.display_name),
    updated_at = now()
  RETURNING tap_count INTO v_total;

  RETURN v_total;
END;
$$;

REVOKE ALL ON FUNCTION public.vy_record_live_reaction_taps(uuid, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vy_record_live_reaction_taps(uuid, text, integer, text) TO authenticated;

-- 5) Public totals RPC (safe even when reaction_visibility = 'totals_only')
CREATE OR REPLACE FUNCTION public.vy_get_live_reaction_totals(p_session_id uuid)
RETURNS TABLE (
  reaction_type text,
  total_taps bigint,
  unique_participants bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    t.reaction_type,
    coalesce(sum(t.tap_count), 0)::bigint AS total_taps,
    count(DISTINCT t.user_id)::bigint AS unique_participants
  FROM public.vy_live_reaction_taps t
  WHERE t.session_id = p_session_id
    AND (
      public.vy_stage_live_can_view(p_session_id)
    )
  GROUP BY t.reaction_type;
$$;

REVOKE ALL ON FUNCTION public.vy_get_live_reaction_totals(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vy_get_live_reaction_totals(uuid) TO authenticated;

COMMIT;
