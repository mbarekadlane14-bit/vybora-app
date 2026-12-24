-- ============================================================================
-- VYBORA — STAGE INDEPENDENCE & PERSONAL PROFILE LIVE MIGRATION
-- 100% Additive & Idempotent. Preserves all existing data and RLS policies.
-- Run in Supabase Dashboard -> SQL Editor.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Allow Stage owner_user_id to be NULL when disconnected from personal account
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL THEN
    ALTER TABLE public.vy_stages ALTER COLUMN owner_user_id DROP NOT NULL;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Owner-only Stage Delete RPC (from Personal Account or Stage Management)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vybora_stage_delete_owned(p_stage_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT owner_user_id INTO v_owner
  FROM public.vy_stages
  WHERE id = p_stage_id AND status <> 'deleted';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stage not found';
  END IF;

  IF v_owner IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Only the Stage owner can delete this Stage';
  END IF;

  UPDATE public.vy_stages
  SET status = 'deleted',
      deleted_at = now(),
      updated_at = now()
  WHERE id = p_stage_id;

  IF to_regclass('public.vy_user_active_identity') IS NOT NULL THEN
    UPDATE public.vy_user_active_identity
    SET mode = 'personal', stage_id = NULL, updated_at = now()
    WHERE stage_id = p_stage_id;
  END IF;

  IF to_regclass('public.vy_stage_audit_log') IS NOT NULL THEN
    INSERT INTO public.vy_stage_audit_log(stage_id, actor_user_id, action, details)
    VALUES (p_stage_id, v_uid, 'stage_deleted_by_owner', jsonb_build_object('via', 'personal_ownership'));
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.vybora_stage_delete_owned(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vybora_stage_delete_owned(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Owner-only Stage Disconnect RPC (detach from personal account)
--    If an active administrator exists (or p_new_owner_id is provided), promotes
--    them to owner; otherwise detaches owner_user_id = NULL and deactivates.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vybora_stage_disconnect_owner(
  p_stage_id uuid,
  p_new_owner_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_next_owner uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT owner_user_id INTO v_owner
  FROM public.vy_stages
  WHERE id = p_stage_id AND status <> 'deleted';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stage not found';
  END IF;

  IF v_owner IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Only the Stage owner can disconnect this Stage';
  END IF;

  IF p_new_owner_id IS NOT NULL AND p_new_owner_id <> v_uid THEN
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_new_owner_id) THEN
      RAISE EXCEPTION 'Target user not found';
    END IF;
    v_next_owner := p_new_owner_id;
  ELSE
    SELECT user_id INTO v_next_owner
    FROM public.vy_stage_members
    WHERE stage_id = p_stage_id
      AND user_id <> v_uid
      AND status = 'active'
      AND role = 'administrator'
    ORDER BY created_at ASC
    LIMIT 1;
  END IF;

  IF v_next_owner IS NOT NULL THEN
    UPDATE public.vy_stages
    SET owner_user_id = v_next_owner,
        updated_at = now()
    WHERE id = p_stage_id;

    INSERT INTO public.vy_stage_members(stage_id, user_id, role, status)
    VALUES (p_stage_id, v_next_owner, 'owner', 'active')
    ON CONFLICT (stage_id, user_id) DO UPDATE
      SET role = 'owner', status = 'active', updated_at = now();
  ELSE
    UPDATE public.vy_stages
    SET owner_user_id = NULL,
        status = 'deactivated',
        deactivated_at = now(),
        updated_at = now()
    WHERE id = p_stage_id;
  END IF;

  DELETE FROM public.vy_stage_members
  WHERE stage_id = p_stage_id AND user_id = v_uid;

  IF to_regclass('public.vy_user_active_identity') IS NOT NULL THEN
    UPDATE public.vy_user_active_identity
    SET mode = 'personal', stage_id = NULL, updated_at = now()
    WHERE user_id = v_uid AND stage_id = p_stage_id;
  END IF;

  IF to_regclass('public.vy_stage_audit_log') IS NOT NULL THEN
    INSERT INTO public.vy_stage_audit_log(stage_id, actor_user_id, action, target_user_id, details)
    VALUES (
      p_stage_id,
      v_uid,
      'owner_disconnected',
      v_next_owner,
      jsonb_build_object('promoted_owner', v_next_owner)
    );
  END IF;

  RETURN jsonb_build_object(
    'disconnected', true,
    'new_owner_id', v_next_owner
  );
END;
$$;

REVOKE ALL ON FUNCTION public.vybora_stage_disconnect_owner(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vybora_stage_disconnect_owner(uuid, uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Personal Profile LIVE Support in vy_stage_live_sessions
--    Strictly separates personal LIVE sessions (identity_type='personal',
--    stage_id IS NULL, host_user_id = auth.uid()) from Stage LIVE sessions.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.vy_stage_live_sessions') IS NOT NULL THEN
    ALTER TABLE public.vy_stage_live_sessions ALTER COLUMN stage_id DROP NOT NULL;
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS identity_type text NOT NULL DEFAULT 'stage';
    ALTER TABLE public.vy_stage_live_sessions ADD COLUMN IF NOT EXISTS host_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'vy_live_identity_chk'
    ) THEN
      ALTER TABLE public.vy_stage_live_sessions
        ADD CONSTRAINT vy_live_identity_chk CHECK (
          (identity_type = 'stage' AND stage_id IS NOT NULL)
          OR (identity_type = 'personal' AND stage_id IS NULL AND host_user_id IS NOT NULL)
        );
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS vy_live_personal_host_idx
  ON public.vy_stage_live_sessions(host_user_id, created_at DESC)
  WHERE identity_type = 'personal';

-- Update Gatekeeper function for both Stage and Personal LIVE sessions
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
        -- Stage LIVE visibility
        (
          coalesce(l.identity_type, 'stage') = 'stage'
          AND l.stage_id IS NOT NULL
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
        )
        OR
        -- Personal LIVE visibility (completely independent from Stages)
        (
          l.identity_type = 'personal'
          AND l.stage_id IS NULL
          AND (
            l.host_user_id = p_user_id
            OR l.created_by = p_user_id
            OR l.privacy = 'public'
            OR (
              l.privacy = 'followers'
              AND (
                EXISTS (
                  SELECT 1 FROM public.follows f
                  WHERE f.following_id = l.host_user_id AND f.follower_id = p_user_id
                )
                OR EXISTS (
                  SELECT 1 FROM public.friend_requests fr
                  WHERE fr.status = 'accepted'
                    AND ((fr.sender_id = l.host_user_id AND fr.receiver_id = p_user_id)
                      OR (fr.receiver_id = l.host_user_id AND fr.sender_id = p_user_id))
                )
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
        )
      )
  );
$$;

-- Update vy_stage_can_read_live restrictive narrower if present
DO $$
BEGIN
  IF to_regclass('public.vy_stage_live_sessions') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_can_read_live(p_live public.vy_stage_live_sessions)
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
        SELECT public.vy_stage_live_can_view(p_live.id, auth.uid())
      $fn$
    $ddl$;
  END IF;
END $$;

-- Personal LIVE insert/update/delete policies (strictly owner-scoped)
DO $$
BEGIN
  IF to_regclass('public.vy_stage_live_sessions') IS NOT NULL THEN
    DROP POLICY IF EXISTS vy_personal_live_insert ON public.vy_stage_live_sessions;
    CREATE POLICY vy_personal_live_insert ON public.vy_stage_live_sessions
      FOR INSERT TO authenticated
      WITH CHECK (
        identity_type = 'personal'
        AND stage_id IS NULL
        AND host_user_id = auth.uid()
        AND created_by = auth.uid()
      );

    DROP POLICY IF EXISTS vy_personal_live_update ON public.vy_stage_live_sessions;
    CREATE POLICY vy_personal_live_update ON public.vy_stage_live_sessions
      FOR UPDATE TO authenticated
      USING (identity_type = 'personal' AND stage_id IS NULL AND host_user_id = auth.uid())
      WITH CHECK (identity_type = 'personal' AND stage_id IS NULL AND host_user_id = auth.uid());

    DROP POLICY IF EXISTS vy_personal_live_delete ON public.vy_stage_live_sessions;
    CREATE POLICY vy_personal_live_delete ON public.vy_stage_live_sessions
      FOR DELETE TO authenticated
      USING (identity_type = 'personal' AND stage_id IS NULL AND host_user_id = auth.uid());
  END IF;
END $$;

-- Allow personal live hosts to manage their own session's allowed viewers & moderators
DO $$
BEGIN
  IF to_regclass('public.vy_stage_live_allowed_viewers') IS NOT NULL THEN
    DROP POLICY IF EXISTS vy_personal_live_allowed_write ON public.vy_stage_live_allowed_viewers;
    CREATE POLICY vy_personal_live_allowed_write ON public.vy_stage_live_allowed_viewers
      FOR ALL TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.vy_stage_live_sessions l
          WHERE l.id = session_id AND l.identity_type = 'personal' AND l.host_user_id = auth.uid()
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.vy_stage_live_sessions l
          WHERE l.id = session_id AND l.identity_type = 'personal' AND l.host_user_id = auth.uid()
        )
      );
  END IF;

  IF to_regclass('public.vy_stage_live_moderators') IS NOT NULL THEN
    DROP POLICY IF EXISTS vy_personal_live_mod_write ON public.vy_stage_live_moderators;
    CREATE POLICY vy_personal_live_mod_write ON public.vy_stage_live_moderators
      FOR ALL TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.vy_stage_live_sessions l
          WHERE l.id = session_id AND l.identity_type = 'personal' AND l.host_user_id = auth.uid()
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.vy_stage_live_sessions l
          WHERE l.id = session_id AND l.identity_type = 'personal' AND l.host_user_id = auth.uid()
        )
      );
  END IF;
END $$;

COMMIT;
