-- ============================================================================
-- VYBORA — BATCH 1: NOTIFICATIONS & SOCIAL RELATIONSHIPS
-- File: VYBORA-BATCH1-NOTIFICATIONS-RELATIONSHIPS.sql
-- 100% Additive & Idempotent (safe to re-run in Supabase SQL Editor).
--
-- Covers:
--   1. Independent Personal Notifications & Stage Notifications
--      (mark read/unread, delete without deleting source, real DB reporting,
--       strict scope separation via target_stage_id IS NULL vs IS NOT NULL)
--   2. Personal Friend Management (friends, incoming, sent, suggestions,
--      dismiss/restore suggestions, block/unblock, 1:1 personal DM)
--   3. Independent Stage Follower/Following Management (follow/unfollow as
--      Personal or as managed Stage, remove follower, approve/reject pending,
--      suggested Stages, zero friend requests in Stages)
--   4. Strict Row Level Security (RLS) policies on every table touched
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. SCHEMA EXTENSIONS & INDEXES (idempotent)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  -- 0a. public.notifications: ensure Stage scope columns & read_at
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
    ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS actor_stage_id uuid REFERENCES public.vy_stages(id) ON DELETE SET NULL;
    ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS target_stage_id uuid REFERENCES public.vy_stages(id) ON DELETE SET NULL;
    ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS read_at timestamptz;

    CREATE INDEX IF NOT EXISTS idx_notifications_recipient_personal_created
      ON public.notifications (recipient_id, created_at DESC)
      WHERE target_stage_id IS NULL;

    CREATE INDEX IF NOT EXISTS idx_notifications_recipient_stage_created
      ON public.notifications (recipient_id, target_stage_id, created_at DESC)
      WHERE target_stage_id IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
      ON public.notifications (recipient_id, is_read)
      WHERE is_read = false;
  END IF;

  -- 0b. public.reports: ensure structured report columns
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'reports') THEN
    ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS category text;
    ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS details text;
  END IF;

  -- 0c. public.vy_friend_suggestion_dismissals: per-user dismissed suggestions
  CREATE TABLE IF NOT EXISTS public.vy_friend_suggestion_dismissals (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    suggested_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT vy_friend_suggestion_dismissals_unique UNIQUE (user_id, suggested_user_id)
  );
  CREATE INDEX IF NOT EXISTS idx_vy_friend_suggestion_dismissals_user
    ON public.vy_friend_suggestion_dismissals (user_id);

  -- 0d. public.vy_stage_followers: allow Stage-as-actor following independently
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'vy_stage_followers') THEN
    ALTER TABLE public.vy_stage_followers
      ADD COLUMN IF NOT EXISTS follower_stage_id uuid REFERENCES public.vy_stages(id) ON DELETE CASCADE;
    ALTER TABLE public.vy_stage_followers
      ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

    -- Drop legacy single (stage_id, user_id) unique constraint so a user can
    -- follow a Stage both personally AND as each Stage they manage.
    IF EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'vy_stage_followers_unique'
        AND conrelid = 'public.vy_stage_followers'::regclass
    ) THEN
      ALTER TABLE public.vy_stage_followers DROP CONSTRAINT vy_stage_followers_unique;
    END IF;

    -- Prevent a Stage from following itself
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'vy_stage_followers_no_self_stage'
        AND conrelid = 'public.vy_stage_followers'::regclass
    ) THEN
      ALTER TABLE public.vy_stage_followers
        ADD CONSTRAINT vy_stage_followers_no_self_stage
        CHECK (follower_stage_id IS NULL OR follower_stage_id <> stage_id);
    END IF;

    CREATE UNIQUE INDEX IF NOT EXISTS uq_vy_stage_followers_personal
      ON public.vy_stage_followers (stage_id, user_id)
      WHERE follower_stage_id IS NULL;

    CREATE UNIQUE INDEX IF NOT EXISTS uq_vy_stage_followers_stage_actor
      ON public.vy_stage_followers (stage_id, follower_stage_id)
      WHERE follower_stage_id IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_vy_stage_followers_follower_stage
      ON public.vy_stage_followers (follower_stage_id, status)
      WHERE follower_stage_id IS NOT NULL;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 1. INTERNAL STAGE ROLE HELPER (idempotent)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vy_b1_can_moderate_stage(p_stage_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_user_id IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.vy_stages s
      WHERE s.id = p_stage_id AND s.owner_user_id = p_user_id AND s.status <> 'deleted'
    )
    OR EXISTS (
      SELECT 1 FROM public.vy_stage_members m
      WHERE m.stage_id = p_stage_id
        AND m.user_id = p_user_id
        AND m.status = 'active'
        AND m.role IN ('owner', 'administrator', 'moderator')
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.vy_b1_can_act_as_stage(p_stage_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_user_id IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.vy_stages s
      WHERE s.id = p_stage_id AND s.owner_user_id = p_user_id AND s.status <> 'deleted'
    )
    OR EXISTS (
      SELECT 1 FROM public.vy_stage_members m
      WHERE m.stage_id = p_stage_id
        AND m.user_id = p_user_id
        AND m.status = 'active'
        AND m.role IN ('owner', 'administrator', 'editor', 'moderator')
    )
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. STRICT ROW LEVEL SECURITY POLICIES (idempotent)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  -- 2a. notifications
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
    ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
    CREATE POLICY notifications_select_own ON public.notifications
      FOR SELECT TO authenticated
      USING (auth.uid() = recipient_id);

    DROP POLICY IF EXISTS notifications_insert_auth ON public.notifications;
    CREATE POLICY notifications_insert_auth ON public.notifications
      FOR INSERT TO authenticated
      WITH CHECK (
        (actor_id IS NULL OR auth.uid() = actor_id)
        AND (actor_stage_id IS NULL OR public.vy_b1_can_act_as_stage(actor_stage_id, auth.uid()))
      );

    DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
    CREATE POLICY notifications_update_own ON public.notifications
      FOR UPDATE TO authenticated
      USING (auth.uid() = recipient_id)
      WITH CHECK (auth.uid() = recipient_id);

    DROP POLICY IF EXISTS notifications_delete_own ON public.notifications;
    CREATE POLICY notifications_delete_own ON public.notifications
      FOR DELETE TO authenticated
      USING (auth.uid() = recipient_id);

    GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
  END IF;

  -- 2b. reports
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'reports') THEN
    ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS reports_select ON public.reports;
    CREATE POLICY reports_select ON public.reports
      FOR SELECT TO authenticated
      USING (auth.uid() = reporter_id);

    DROP POLICY IF EXISTS reports_insert ON public.reports;
    CREATE POLICY reports_insert ON public.reports
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = reporter_id);

    GRANT SELECT, INSERT ON public.reports TO authenticated;
  END IF;

  -- 2c. vy_friend_suggestion_dismissals
  ALTER TABLE public.vy_friend_suggestion_dismissals ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS vy_fsd_select_own ON public.vy_friend_suggestion_dismissals;
  CREATE POLICY vy_fsd_select_own ON public.vy_friend_suggestion_dismissals
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

  DROP POLICY IF EXISTS vy_fsd_insert_own ON public.vy_friend_suggestion_dismissals;
  CREATE POLICY vy_fsd_insert_own ON public.vy_friend_suggestion_dismissals
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);

  DROP POLICY IF EXISTS vy_fsd_delete_own ON public.vy_friend_suggestion_dismissals;
  CREATE POLICY vy_fsd_delete_own ON public.vy_friend_suggestion_dismissals
    FOR DELETE TO authenticated
    USING (auth.uid() = user_id);

  GRANT SELECT, INSERT, DELETE ON public.vy_friend_suggestion_dismissals TO authenticated;

  -- 2d. friend_requests
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'friend_requests') THEN
    ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS fr_select ON public.friend_requests;
    CREATE POLICY fr_select ON public.friend_requests
      FOR SELECT TO authenticated
      USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

    DROP POLICY IF EXISTS fr_insert ON public.friend_requests;
    CREATE POLICY fr_insert ON public.friend_requests
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = sender_id AND sender_id <> receiver_id);

    DROP POLICY IF EXISTS fr_update ON public.friend_requests;
    CREATE POLICY fr_update ON public.friend_requests
      FOR UPDATE TO authenticated
      USING (auth.uid() = sender_id OR auth.uid() = receiver_id)
      WITH CHECK (auth.uid() = sender_id OR auth.uid() = receiver_id);

    DROP POLICY IF EXISTS fr_delete ON public.friend_requests;
    CREATE POLICY fr_delete ON public.friend_requests
      FOR DELETE TO authenticated
      USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

    GRANT SELECT, INSERT, UPDATE, DELETE ON public.friend_requests TO authenticated;
  END IF;

  -- 2e. blocked_users
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'blocked_users') THEN
    ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS blocked_users_select ON public.blocked_users;
    CREATE POLICY blocked_users_select ON public.blocked_users
      FOR SELECT TO authenticated
      USING (auth.uid() = blocker_id OR auth.uid() = blocked_id);

    DROP POLICY IF EXISTS blocked_users_insert ON public.blocked_users;
    CREATE POLICY blocked_users_insert ON public.blocked_users
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = blocker_id AND blocker_id <> blocked_id);

    DROP POLICY IF EXISTS blocked_users_delete ON public.blocked_users;
    CREATE POLICY blocked_users_delete ON public.blocked_users
      FOR DELETE TO authenticated
      USING (auth.uid() = blocker_id);

    GRANT SELECT, INSERT, DELETE ON public.blocked_users TO authenticated;
  END IF;

  -- 2f. vy_stage_followers
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'vy_stage_followers') THEN
    ALTER TABLE public.vy_stage_followers ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS vy_stage_followers_select ON public.vy_stage_followers;
    CREATE POLICY vy_stage_followers_select ON public.vy_stage_followers
      FOR SELECT TO authenticated
      USING (
        status = 'active'
        OR auth.uid() = user_id
        OR (follower_stage_id IS NOT NULL AND public.vy_b1_can_act_as_stage(follower_stage_id, auth.uid()))
        OR public.vy_b1_can_moderate_stage(stage_id, auth.uid())
      );

    DROP POLICY IF EXISTS vy_stage_followers_insert ON public.vy_stage_followers;
    CREATE POLICY vy_stage_followers_insert ON public.vy_stage_followers
      FOR INSERT TO authenticated
      WITH CHECK (
        auth.uid() = user_id
        AND (follower_stage_id IS NULL OR public.vy_b1_can_act_as_stage(follower_stage_id, auth.uid()))
      );

    DROP POLICY IF EXISTS vy_stage_followers_update ON public.vy_stage_followers;
    CREATE POLICY vy_stage_followers_update ON public.vy_stage_followers
      FOR UPDATE TO authenticated
      USING (
        auth.uid() = user_id
        OR public.vy_b1_can_moderate_stage(stage_id, auth.uid())
      )
      WITH CHECK (
        auth.uid() = user_id
        OR public.vy_b1_can_moderate_stage(stage_id, auth.uid())
      );

    DROP POLICY IF EXISTS vy_stage_followers_delete ON public.vy_stage_followers;
    CREATE POLICY vy_stage_followers_delete ON public.vy_stage_followers
      FOR DELETE TO authenticated
      USING (
        auth.uid() = user_id
        OR (follower_stage_id IS NOT NULL AND public.vy_b1_can_act_as_stage(follower_stage_id, auth.uid()))
        OR public.vy_b1_can_moderate_stage(stage_id, auth.uid())
      );

    GRANT SELECT, INSERT, UPDATE, DELETE ON public.vy_stage_followers TO authenticated;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. NOTIFICATIONS RPCs (Personal & Stage independent)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vybora_b1_notifications_unread_count(
  p_target_stage_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_personal integer := 0;
  v_stage integer := 0;
  v_scoped integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required', 'unread_count', 0);
  END IF;

  SELECT count(*)::integer INTO v_personal
  FROM public.notifications n
  WHERE n.recipient_id = v_uid
    AND n.is_read = false
    AND n.target_stage_id IS NULL
    AND COALESCE(n.metadata->>'stage_id', '') = '';

  SELECT count(*)::integer INTO v_stage
  FROM public.notifications n
  WHERE n.recipient_id = v_uid
    AND n.is_read = false
    AND (n.target_stage_id IS NOT NULL OR COALESCE(n.metadata->>'stage_id', '') <> '');

  IF p_target_stage_id IS NOT NULL THEN
    SELECT count(*)::integer INTO v_scoped
    FROM public.notifications n
    WHERE n.recipient_id = v_uid
      AND n.is_read = false
      AND (n.target_stage_id = p_target_stage_id OR n.metadata->>'stage_id' = p_target_stage_id::text);
  ELSE
    v_scoped := v_personal;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'unread_count', v_scoped,
    'personal_unread', v_personal,
    'stage_unread', v_stage,
    'total_unread', v_personal + v_stage
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.vy_b1_notifications_mark_all(
  p_target_stage_id uuid DEFAULT NULL,
  p_all boolean DEFAULT true,
  p_read boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_updated integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  IF p_target_stage_id IS NOT NULL THEN
    UPDATE public.notifications n
    SET is_read = COALESCE(p_read, true),
        read_at = CASE WHEN COALESCE(p_read, true) THEN now() ELSE NULL END
    WHERE n.recipient_id = v_uid
      AND (n.target_stage_id = p_target_stage_id OR n.metadata->>'stage_id' = p_target_stage_id::text)
      AND n.is_read IS DISTINCT FROM COALESCE(p_read, true);
  ELSE
    UPDATE public.notifications n
    SET is_read = COALESCE(p_read, true),
        read_at = CASE WHEN COALESCE(p_read, true) THEN now() ELSE NULL END
    WHERE n.recipient_id = v_uid
      AND n.target_stage_id IS NULL
      AND COALESCE(n.metadata->>'stage_id', '') = ''
      AND n.is_read IS DISTINCT FROM COALESCE(p_read, true);
  END IF;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  RETURN jsonb_build_object('ok', true, 'updated', v_updated, 'is_read', COALESCE(p_read, true));
END;
$$;

CREATE OR REPLACE FUNCTION public.vy_b1_report_notification(
  p_notification_id uuid,
  p_reason text,
  p_details text DEFAULT NULL,
  p_category text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_notif public.notifications%ROWTYPE;
  v_report_id uuid;
  v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_cat text := NULLIF(btrim(COALESCE(p_category, p_reason, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  IF v_reason IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Reason is required');
  END IF;

  SELECT * INTO v_notif
  FROM public.notifications
  WHERE id = p_notification_id AND recipient_id = v_uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Notification not found');
  END IF;

  INSERT INTO public.reports (reporter_id, target_type, target_id, reason, category, details, status)
  VALUES (
    v_uid,
    CASE WHEN v_notif.target_stage_id IS NOT NULL OR COALESCE(v_notif.metadata->>'stage_id', '') <> ''
         THEN 'stage_notification'
         ELSE 'notification'
    END,
    v_notif.id::text,
    v_reason,
    v_cat,
    NULLIF(btrim(COALESCE(p_details, '')), ''),
    'pending'
  )
  RETURNING id INTO v_report_id;

  RETURN jsonb_build_object('ok', true, 'report_id', v_report_id);
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. PERSONAL FRIEND MANAGEMENT RPCs (zero Stage mixing)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vy_b1_friend_relationships()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_friends jsonb := '[]'::jsonb;
  v_incoming jsonb := '[]'::jsonb;
  v_sent jsonb := '[]'::jsonb;
  v_suggestions jsonb := '[]'::jsonb;
  v_blocked jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  -- Accepted friendships
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.updated_at DESC), '[]'::jsonb) INTO v_friends
  FROM (
    SELECT
      fr.id AS request_id,
      CASE WHEN fr.sender_id = v_uid THEN fr.receiver_id ELSE fr.sender_id END AS user_id,
      fr.status,
      fr.created_at,
      fr.updated_at,
      p.full_name,
      p.username,
      p.avatar_url,
      COALESCE(p.is_verified, false) AS is_verified
    FROM public.friend_requests fr
    LEFT JOIN public.profiles p
      ON p.id = CASE WHEN fr.sender_id = v_uid THEN fr.receiver_id ELSE fr.sender_id END
    WHERE (fr.sender_id = v_uid OR fr.receiver_id = v_uid)
      AND fr.status = 'accepted'
      AND NOT EXISTS (
        SELECT 1 FROM public.blocked_users b
        WHERE (b.blocker_id = v_uid AND b.blocked_id = CASE WHEN fr.sender_id = v_uid THEN fr.receiver_id ELSE fr.sender_id END)
           OR (b.blocked_id = v_uid AND b.blocker_id = CASE WHEN fr.sender_id = v_uid THEN fr.receiver_id ELSE fr.sender_id END)
      )
  ) t;

  -- Incoming pending requests
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.created_at DESC), '[]'::jsonb) INTO v_incoming
  FROM (
    SELECT
      fr.id AS request_id,
      fr.sender_id AS user_id,
      fr.sender_id,
      fr.receiver_id,
      fr.status,
      fr.created_at,
      p.full_name,
      p.username,
      p.avatar_url,
      COALESCE(p.is_verified, false) AS is_verified
    FROM public.friend_requests fr
    LEFT JOIN public.profiles p ON p.id = fr.sender_id
    WHERE fr.receiver_id = v_uid
      AND fr.status = 'pending'
      AND NOT EXISTS (
        SELECT 1 FROM public.blocked_users b
        WHERE (b.blocker_id = v_uid AND b.blocked_id = fr.sender_id)
           OR (b.blocked_id = v_uid AND b.blocker_id = fr.sender_id)
      )
  ) t;

  -- Sent pending requests
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.created_at DESC), '[]'::jsonb) INTO v_sent
  FROM (
    SELECT
      fr.id AS request_id,
      fr.receiver_id AS user_id,
      fr.sender_id,
      fr.receiver_id,
      fr.status,
      fr.created_at,
      p.full_name,
      p.username,
      p.avatar_url,
      COALESCE(p.is_verified, false) AS is_verified
    FROM public.friend_requests fr
    LEFT JOIN public.profiles p ON p.id = fr.receiver_id
    WHERE fr.sender_id = v_uid
      AND fr.status = 'pending'
  ) t;

  -- Suggestions (active personal profiles not self, not blocked, no active request, not dismissed)
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.full_name ASC NULLS LAST), '[]'::jsonb) INTO v_suggestions
  FROM (
    SELECT
      p.id AS user_id,
      p.full_name,
      p.username,
      p.avatar_url,
      COALESCE(p.is_verified, false) AS is_verified
    FROM public.profiles p
    WHERE p.id <> v_uid
      AND NOT EXISTS (
        SELECT 1 FROM public.friend_requests fr
        WHERE ((fr.sender_id = v_uid AND fr.receiver_id = p.id)
            OR (fr.receiver_id = v_uid AND fr.sender_id = p.id))
          AND fr.status IN ('pending', 'accepted')
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.blocked_users b
        WHERE (b.blocker_id = v_uid AND b.blocked_id = p.id)
           OR (b.blocked_id = v_uid AND b.blocker_id = p.id)
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.vy_friend_suggestion_dismissals d
        WHERE d.user_id = v_uid AND d.suggested_user_id = p.id
      )
    LIMIT 40
  ) t;

  -- Blocked users (initiated by current user)
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.created_at DESC), '[]'::jsonb) INTO v_blocked
  FROM (
    SELECT
      b.blocked_id AS user_id,
      b.created_at,
      p.full_name,
      p.username,
      p.avatar_url,
      COALESCE(p.is_verified, false) AS is_verified
    FROM public.blocked_users b
    LEFT JOIN public.profiles p ON p.id = b.blocked_id
    WHERE b.blocker_id = v_uid
  ) t;

  RETURN jsonb_build_object(
    'ok', true,
    'friends', v_friends,
    'incoming', v_incoming,
    'sent', v_sent,
    'suggestions', v_suggestions,
    'blocked', v_blocked,
    'counts', jsonb_build_object(
      'friends', jsonb_array_length(v_friends),
      'incoming', jsonb_array_length(v_incoming),
      'sent', jsonb_array_length(v_sent),
      'suggestions', jsonb_array_length(v_suggestions),
      'blocked', jsonb_array_length(v_blocked)
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.vy_b1_friend_action(
  p_action text,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_act text := lower(btrim(COALESCE(p_action, '')));
  v_sender_name text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  IF v_act = 'restore_suggestions' THEN
    DELETE FROM public.vy_friend_suggestion_dismissals WHERE user_id = v_uid;
    RETURN jsonb_build_object('ok', true, 'action', v_act);
  END IF;

  IF p_user_id IS NULL OR p_user_id = v_uid THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid target user');
  END IF;

  SELECT COALESCE(NULLIF(btrim(full_name), ''), username, 'Someone')
  INTO v_sender_name
  FROM public.profiles WHERE id = v_uid;

  IF v_act = 'send' THEN
    IF EXISTS (
      SELECT 1 FROM public.blocked_users b
      WHERE (b.blocker_id = v_uid AND b.blocked_id = p_user_id)
         OR (b.blocked_id = v_uid AND b.blocker_id = p_user_id)
    ) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Cannot send friend request to a blocked user');
    END IF;

    -- If target already sent us a pending request, accept it cleanly.
    IF EXISTS (
      SELECT 1 FROM public.friend_requests
      WHERE sender_id = p_user_id AND receiver_id = v_uid AND status = 'pending'
    ) THEN
      UPDATE public.friend_requests
      SET status = 'accepted', updated_at = now()
      WHERE sender_id = p_user_id AND receiver_id = v_uid;

      INSERT INTO public.notifications (recipient_id, actor_id, notification_type, message, is_read, metadata)
      VALUES (p_user_id, v_uid, 'friend_accepted', v_sender_name || ' accepted your friend request', false, jsonb_build_object('actor_id', v_uid));

      RETURN jsonb_build_object('ok', true, 'action', 'accept', 'status', 'accepted');
    END IF;

    INSERT INTO public.friend_requests (sender_id, receiver_id, status, updated_at)
    VALUES (v_uid, p_user_id, 'pending', now())
    ON CONFLICT (sender_id, receiver_id)
    DO UPDATE SET status = CASE WHEN public.friend_requests.status = 'accepted' THEN 'accepted' ELSE 'pending' END,
                  updated_at = now();

    DELETE FROM public.vy_friend_suggestion_dismissals
    WHERE user_id = v_uid AND suggested_user_id = p_user_id;

    INSERT INTO public.notifications (recipient_id, actor_id, notification_type, message, is_read, metadata)
    VALUES (p_user_id, v_uid, 'friend_request', v_sender_name || ' sent you a friend request', false, jsonb_build_object('actor_id', v_uid));

    RETURN jsonb_build_object('ok', true, 'action', 'send', 'status', 'pending');

  ELSIF v_act = 'accept' THEN
    UPDATE public.friend_requests
    SET status = 'accepted', updated_at = now()
    WHERE sender_id = p_user_id AND receiver_id = v_uid AND status = 'pending';

    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Pending request not found');
    END IF;

    INSERT INTO public.notifications (recipient_id, actor_id, notification_type, message, is_read, metadata)
    VALUES (p_user_id, v_uid, 'friend_accepted', v_sender_name || ' accepted your friend request', false, jsonb_build_object('actor_id', v_uid));

    RETURN jsonb_build_object('ok', true, 'action', 'accept', 'status', 'accepted');

  ELSIF v_act IN ('reject', 'decline') THEN
    DELETE FROM public.friend_requests
    WHERE sender_id = p_user_id AND receiver_id = v_uid AND status = 'pending';
    RETURN jsonb_build_object('ok', true, 'action', 'reject');

  ELSIF v_act = 'cancel' THEN
    DELETE FROM public.friend_requests
    WHERE sender_id = v_uid AND receiver_id = p_user_id AND status = 'pending';
    RETURN jsonb_build_object('ok', true, 'action', 'cancel');

  ELSIF v_act IN ('remove', 'unfriend', 'delete_request') THEN
    DELETE FROM public.friend_requests
    WHERE (sender_id = v_uid AND receiver_id = p_user_id)
       OR (sender_id = p_user_id AND receiver_id = v_uid);
    RETURN jsonb_build_object('ok', true, 'action', v_act);

  ELSIF v_act = 'block' THEN
    INSERT INTO public.blocked_users (blocker_id, blocked_id, block_type)
    VALUES (v_uid, p_user_id, 'user')
    ON CONFLICT (blocker_id, blocked_id) DO NOTHING;

    DELETE FROM public.friend_requests
    WHERE (sender_id = v_uid AND receiver_id = p_user_id)
       OR (sender_id = p_user_id AND receiver_id = v_uid);

    RETURN jsonb_build_object('ok', true, 'action', 'block');

  ELSIF v_act = 'unblock' THEN
    DELETE FROM public.blocked_users
    WHERE blocker_id = v_uid AND blocked_id = p_user_id;
    RETURN jsonb_build_object('ok', true, 'action', 'unblock');

  ELSIF v_act = 'dismiss_suggestion' THEN
    INSERT INTO public.vy_friend_suggestion_dismissals (user_id, suggested_user_id)
    VALUES (v_uid, p_user_id)
    ON CONFLICT (user_id, suggested_user_id) DO NOTHING;
    RETURN jsonb_build_object('ok', true, 'action', 'dismiss_suggestion');

  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'Unsupported friend action: ' || v_act);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.vy_b1_open_personal_dm(
  p_target_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cid uuid;
  v_target_name text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  IF p_target_user_id IS NULL OR p_target_user_id = v_uid THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid target user');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.blocked_users b
    WHERE (b.blocker_id = v_uid AND b.blocked_id = p_target_user_id)
       OR (b.blocked_id = v_uid AND b.blocker_id = p_target_user_id)
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Cannot message a blocked user');
  END IF;

  -- Reuse existing 1:1 personal conversation
  SELECT cm1.conversation_id INTO v_cid
  FROM public.conversation_members cm1
  JOIN public.conversation_members cm2
    ON cm1.conversation_id = cm2.conversation_id
  WHERE cm1.user_id = v_uid
    AND cm2.user_id = p_target_user_id
    AND (
      SELECT count(*) FROM public.conversation_members cm3
      WHERE cm3.conversation_id = cm1.conversation_id
    ) = 2
  LIMIT 1;

  IF v_cid IS NULL THEN
    SELECT COALESCE(NULLIF(btrim(full_name), ''), username, 'DM')
    INTO v_target_name
    FROM public.profiles WHERE id = p_target_user_id;

    INSERT INTO public.conversations (title, created_by)
    VALUES (COALESCE(v_target_name, 'DM'), v_uid)
    RETURNING id INTO v_cid;

    INSERT INTO public.conversation_members (conversation_id, user_id)
    VALUES (v_cid, v_uid), (v_cid, p_target_user_id)
    ON CONFLICT (conversation_id, user_id) DO NOTHING;
  END IF;

  RETURN jsonb_build_object('ok', true, 'cid', v_cid, 'conversation_id', v_cid);
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. INDEPENDENT STAGE FOLLOWER / FOLLOWING RPCs (zero friend requests)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vy_b1_stage_follow(
  p_stage_id uuid,
  p_actor_stage_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_stage public.vy_stages%ROWTYPE;
  v_status text := 'active';
  v_row_id uuid;
  v_actor_name text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  IF p_stage_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Stage ID is required');
  END IF;

  IF p_actor_stage_id IS NOT NULL THEN
    IF p_actor_stage_id = p_stage_id THEN
      RETURN jsonb_build_object('ok', false, 'error', 'A Stage cannot follow itself');
    END IF;
    IF NOT public.vy_b1_can_act_as_stage(p_actor_stage_id, v_uid) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Not authorized to act as this Stage');
    END IF;
  END IF;

  SELECT * INTO v_stage
  FROM public.vy_stages
  WHERE id = p_stage_id AND status <> 'deleted';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Stage not found');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.vy_stage_blocks b
    WHERE b.stage_id = p_stage_id AND b.user_id = v_uid
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'You are blocked from following this Stage');
  END IF;

  IF v_stage.visibility = 'private' THEN
    v_status := 'pending';
  END IF;

  IF p_actor_stage_id IS NULL THEN
    INSERT INTO public.vy_stage_followers (stage_id, user_id, follower_stage_id, status, updated_at)
    VALUES (p_stage_id, v_uid, NULL, v_status, now())
    ON CONFLICT (stage_id, user_id) WHERE follower_stage_id IS NULL
    DO UPDATE SET status = CASE WHEN public.vy_stage_followers.status = 'blocked' THEN 'blocked' ELSE EXCLUDED.status END,
                  updated_at = now()
    RETURNING id, status INTO v_row_id, v_status;
  ELSE
    INSERT INTO public.vy_stage_followers (stage_id, user_id, follower_stage_id, status, updated_at)
    VALUES (p_stage_id, v_uid, p_actor_stage_id, v_status, now())
    ON CONFLICT (stage_id, follower_stage_id) WHERE follower_stage_id IS NOT NULL
    DO UPDATE SET status = CASE WHEN public.vy_stage_followers.status = 'blocked' THEN 'blocked' ELSE EXCLUDED.status END,
                  updated_at = now()
    RETURNING id, status INTO v_row_id, v_status;
  END IF;

  -- Notify Stage owner if not self
  IF v_stage.owner_user_id IS NOT NULL AND v_stage.owner_user_id <> v_uid AND v_status IN ('active', 'pending') THEN
    IF p_actor_stage_id IS NOT NULL THEN
      SELECT COALESCE(name, handle, 'A Stage') INTO v_actor_name FROM public.vy_stages WHERE id = p_actor_stage_id;
    ELSE
      SELECT COALESCE(NULLIF(btrim(full_name), ''), username, 'Someone') INTO v_actor_name FROM public.profiles WHERE id = v_uid;
    END IF;

    INSERT INTO public.notifications (
      recipient_id, actor_id, actor_stage_id, target_stage_id, notification_type, message, is_read, metadata
    ) VALUES (
      v_stage.owner_user_id,
      v_uid,
      p_actor_stage_id,
      p_stage_id,
      CASE WHEN v_status = 'pending' THEN 'stage_follow_request' ELSE 'stage_follow' END,
      v_actor_name || CASE WHEN v_status = 'pending' THEN ' requested to follow ' ELSE ' followed ' END || COALESCE(v_stage.name, 'your Stage'),
      false,
      jsonb_build_object('stage_id', p_stage_id, 'actor_id', v_uid, 'actor_stage_id', p_actor_stage_id)
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'id', v_row_id, 'status', v_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.vy_b1_stage_unfollow(
  p_stage_id uuid,
  p_actor_stage_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_deleted integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  IF p_actor_stage_id IS NOT NULL THEN
    IF NOT public.vy_b1_can_act_as_stage(p_actor_stage_id, v_uid) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Not authorized to act as this Stage');
    END IF;
    DELETE FROM public.vy_stage_followers
    WHERE stage_id = p_stage_id AND follower_stage_id = p_actor_stage_id;
  ELSE
    DELETE FROM public.vy_stage_followers
    WHERE stage_id = p_stage_id AND user_id = v_uid AND follower_stage_id IS NULL;
  END IF;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN jsonb_build_object('ok', true, 'removed', v_deleted);
END;
$$;

CREATE OR REPLACE FUNCTION public.vy_b1_stage_remove_follower(
  p_stage_id uuid,
  p_follower_row_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_deleted integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  IF NOT public.vy_b1_can_moderate_stage(p_stage_id, v_uid) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not authorized to manage followers for this Stage');
  END IF;

  DELETE FROM public.vy_stage_followers
  WHERE stage_id = p_stage_id AND id = p_follower_row_id;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN jsonb_build_object('ok', true, 'removed', v_deleted);
END;
$$;

CREATE OR REPLACE FUNCTION public.vy_b1_stage_follow_decision(
  p_row_id uuid,
  p_approve boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.vy_stage_followers%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  SELECT * INTO v_row FROM public.vy_stage_followers WHERE id = p_row_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Follow request not found');
  END IF;

  IF NOT public.vy_b1_can_moderate_stage(v_row.stage_id, v_uid) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not authorized to review follow requests');
  END IF;

  IF COALESCE(p_approve, false) THEN
    UPDATE public.vy_stage_followers
    SET status = 'active', updated_at = now()
    WHERE id = p_row_id;
    RETURN jsonb_build_object('ok', true, 'status', 'active');
  ELSE
    DELETE FROM public.vy_stage_followers WHERE id = p_row_id;
    RETURN jsonb_build_object('ok', true, 'status', 'rejected');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.vy_b1_stage_relationships(
  p_stage_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_can_manage boolean := false;
  v_my_status text := NULL;
  v_followers jsonb := '[]'::jsonb;
  v_pending jsonb := '[]'::jsonb;
  v_following jsonb := '[]'::jsonb;
  v_suggested jsonb := '[]'::jsonb;
BEGIN
  IF p_stage_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Stage ID is required');
  END IF;

  v_can_manage := public.vy_b1_can_moderate_stage(p_stage_id, v_uid);

  IF v_uid IS NOT NULL THEN
    SELECT sf.status INTO v_my_status
    FROM public.vy_stage_followers sf
    WHERE sf.stage_id = p_stage_id
      AND sf.user_id = v_uid
      AND sf.follower_stage_id IS NULL
    LIMIT 1;
  END IF;

  -- Active followers (Personal or Stage actors)
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.created_at DESC), '[]'::jsonb) INTO v_followers
  FROM (
    SELECT
      sf.id AS row_id,
      sf.user_id,
      sf.follower_stage_id,
      sf.status,
      sf.created_at,
      CASE WHEN sf.follower_stage_id IS NOT NULL THEN 'stage' ELSE 'personal' END AS actor_type,
      CASE WHEN sf.follower_stage_id IS NOT NULL THEN fs.name ELSE p.full_name END AS display_name,
      CASE WHEN sf.follower_stage_id IS NOT NULL THEN fs.handle ELSE p.username END AS handle,
      CASE WHEN sf.follower_stage_id IS NOT NULL THEN fs.avatar_url ELSE p.avatar_url END AS avatar_url,
      CASE WHEN sf.follower_stage_id IS NOT NULL THEN COALESCE(fs.is_verified, false) ELSE COALESCE(p.is_verified, false) END AS is_verified
    FROM public.vy_stage_followers sf
    LEFT JOIN public.profiles p ON p.id = sf.user_id AND sf.follower_stage_id IS NULL
    LEFT JOIN public.vy_stages fs ON fs.id = sf.follower_stage_id
    WHERE sf.stage_id = p_stage_id AND sf.status = 'active'
  ) t;

  -- Pending follow requests (visible to managers only)
  IF v_can_manage THEN
    SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.created_at DESC), '[]'::jsonb) INTO v_pending
    FROM (
      SELECT
        sf.id AS row_id,
        sf.user_id,
        sf.follower_stage_id,
        sf.status,
        sf.created_at,
        CASE WHEN sf.follower_stage_id IS NOT NULL THEN 'stage' ELSE 'personal' END AS actor_type,
        CASE WHEN sf.follower_stage_id IS NOT NULL THEN fs.name ELSE p.full_name END AS display_name,
        CASE WHEN sf.follower_stage_id IS NOT NULL THEN fs.handle ELSE p.username END AS handle,
        CASE WHEN sf.follower_stage_id IS NOT NULL THEN fs.avatar_url ELSE p.avatar_url END AS avatar_url
      FROM public.vy_stage_followers sf
      LEFT JOIN public.profiles p ON p.id = sf.user_id AND sf.follower_stage_id IS NULL
      LEFT JOIN public.vy_stages fs ON fs.id = sf.follower_stage_id
      WHERE sf.stage_id = p_stage_id AND sf.status = 'pending'
    ) t;
  END IF;

  -- Stages that this Stage follows
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.created_at DESC), '[]'::jsonb) INTO v_following
  FROM (
    SELECT
      sf.id AS row_id,
      sf.stage_id AS target_stage_id,
      sf.status,
      sf.created_at,
      s.name,
      s.handle,
      s.avatar_url,
      COALESCE(s.is_verified, false) AS is_verified
    FROM public.vy_stage_followers sf
    JOIN public.vy_stages s ON s.id = sf.stage_id
    WHERE sf.follower_stage_id = p_stage_id
      AND sf.status = 'active'
      AND s.status <> 'deleted'
  ) t;

  -- Suggested public Stages (not self, not already followed by this Stage)
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.name ASC), '[]'::jsonb) INTO v_suggested
  FROM (
    SELECT
      s.id AS stage_id,
      s.name,
      s.handle,
      s.avatar_url,
      s.stage_type,
      COALESCE(s.is_verified, false) AS is_verified
    FROM public.vy_stages s
    WHERE s.id <> p_stage_id
      AND s.status = 'active'
      AND s.visibility = 'public'
      AND NOT EXISTS (
        SELECT 1 FROM public.vy_stage_followers sf
        WHERE sf.stage_id = s.id
          AND sf.follower_stage_id = p_stage_id
          AND sf.status IN ('active', 'pending')
      )
    LIMIT 24
  ) t;

  RETURN jsonb_build_object(
    'ok', true,
    'stage_id', p_stage_id,
    'can_manage', v_can_manage,
    'my_status', v_my_status,
    'followers', v_followers,
    'pending', v_pending,
    'following', v_following,
    'suggested_stages', v_suggested,
    'counts', jsonb_build_object(
      'followers_active', jsonb_array_length(v_followers),
      'pending', jsonb_array_length(v_pending),
      'following', jsonb_array_length(v_following),
      'suggested_stages', jsonb_array_length(v_suggested)
    )
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. GRANTS
-- ----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.vy_b1_can_moderate_stage(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_can_act_as_stage(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vybora_b1_notifications_unread_count(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_notifications_mark_all(uuid, boolean, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_report_notification(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_friend_relationships() TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_friend_action(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_open_personal_dm(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_stage_follow(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_stage_unfollow(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_stage_remove_follower(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_stage_follow_decision(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_stage_relationships(uuid) TO authenticated;
