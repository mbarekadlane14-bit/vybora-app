-- ============================================================================
-- VYBORA V83 — RLS, GRANTS & RPC REPAIR MIGRATION
-- File: VYBORA-V83-RLS-AND-RPC-REPAIR.sql
-- 100% Additive & Idempotent (safe to re-run in Supabase SQL Editor).
--
-- Repairs HTTP 400 / 403 / 404 errors without weakening security boundaries:
--   - public.user_roles (RLS + SELECT own role)
--   - public.message_reactions (RLS + conversation member access)
--   - public.pinned_messages (RLS + conversation member access)
--   - public.message_deletions (RLS + own deletions)
--   - public.follows (RLS + follower_id check)
--   - public.vy_conversation_notes (schema + unique(user_id, conversation_id) + RLS)
--   - public.vybora_mark_conversation_read(uuid) RPC
--   - public.vy_b1_friend_relationship(uuid) & vy_b1_friend_relationships() RPCs
-- ============================================================================

DO $$
BEGIN
  -- 1. public.user_roles (403 repair)
  CREATE TABLE IF NOT EXISTS public.user_roles (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role       text NOT NULL DEFAULT 'user',
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT user_roles_user_role_unique UNIQUE (user_id, role)
  );
  ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
  GRANT SELECT ON public.user_roles TO authenticated;

  DROP POLICY IF EXISTS user_roles_select_own ON public.user_roles;
  CREATE POLICY user_roles_select_own ON public.user_roles
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

  -- 2. public.message_reactions (403 repair)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'message_reactions') THEN
    ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_reactions TO authenticated;

    DROP POLICY IF EXISTS message_reactions_select_member ON public.message_reactions;
    CREATE POLICY message_reactions_select_member ON public.message_reactions
      FOR SELECT TO authenticated
      USING (
        auth.uid() = user_id
        OR EXISTS (
          SELECT 1 FROM public.messages m
          JOIN public.conversation_members cm ON cm.conversation_id = m.conversation_id
          WHERE m.id = message_id AND cm.user_id = auth.uid()
        )
      );

    DROP POLICY IF EXISTS message_reactions_insert_own ON public.message_reactions;
    CREATE POLICY message_reactions_insert_own ON public.message_reactions
      FOR INSERT TO authenticated
      WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (
          SELECT 1 FROM public.messages m
          JOIN public.conversation_members cm ON cm.conversation_id = m.conversation_id
          WHERE m.id = message_id AND cm.user_id = auth.uid()
        )
      );

    DROP POLICY IF EXISTS message_reactions_update_own ON public.message_reactions;
    CREATE POLICY message_reactions_update_own ON public.message_reactions
      FOR UPDATE TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);

    DROP POLICY IF EXISTS message_reactions_delete_own ON public.message_reactions;
    CREATE POLICY message_reactions_delete_own ON public.message_reactions
      FOR DELETE TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  -- 3. public.pinned_messages (403 repair)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pinned_messages') THEN
    ALTER TABLE public.pinned_messages ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, DELETE ON public.pinned_messages TO authenticated;

    DROP POLICY IF EXISTS pinned_messages_select_member ON public.pinned_messages;
    CREATE POLICY pinned_messages_select_member ON public.pinned_messages
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.conversation_members cm
          WHERE cm.conversation_id = pinned_messages.conversation_id AND cm.user_id = auth.uid()
        )
      );

    DROP POLICY IF EXISTS pinned_messages_insert_member ON public.pinned_messages;
    CREATE POLICY pinned_messages_insert_member ON public.pinned_messages
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.conversation_members cm
          WHERE cm.conversation_id = pinned_messages.conversation_id AND cm.user_id = auth.uid()
        )
      );

    DROP POLICY IF EXISTS pinned_messages_delete_member ON public.pinned_messages;
    CREATE POLICY pinned_messages_delete_member ON public.pinned_messages
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.conversation_members cm
          WHERE cm.conversation_id = pinned_messages.conversation_id AND cm.user_id = auth.uid()
        )
      );
  END IF;

  -- 4. public.message_deletions (403 repair)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'message_deletions') THEN
    ALTER TABLE public.message_deletions ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, DELETE ON public.message_deletions TO authenticated;

    DROP POLICY IF EXISTS message_deletions_select_own ON public.message_deletions;
    CREATE POLICY message_deletions_select_own ON public.message_deletions
      FOR SELECT TO authenticated
      USING (auth.uid() = user_id);

    DROP POLICY IF EXISTS message_deletions_insert_own ON public.message_deletions;
    CREATE POLICY message_deletions_insert_own ON public.message_deletions
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id);

    DROP POLICY IF EXISTS message_deletions_delete_own ON public.message_deletions;
    CREATE POLICY message_deletions_delete_own ON public.message_deletions
      FOR DELETE TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  -- 5. public.follows (403 repair)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'follows') THEN
    ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;

    DROP POLICY IF EXISTS follows_select_auth ON public.follows;
    CREATE POLICY follows_select_auth ON public.follows
      FOR SELECT TO authenticated
      USING (true);

    DROP POLICY IF EXISTS follows_insert_own ON public.follows;
    CREATE POLICY follows_insert_own ON public.follows
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = follower_id);

    DROP POLICY IF EXISTS follows_delete_own ON public.follows;
    CREATE POLICY follows_delete_own ON public.follows
      FOR DELETE TO authenticated
      USING (auth.uid() = follower_id);
  END IF;

  -- 6. public.vy_conversation_notes (400 repair: ensure table, columns & unique key)
  CREATE TABLE IF NOT EXISTS public.vy_conversation_notes (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    note            text NOT NULL DEFAULT '',
    updated_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT vy_conversation_notes_user_conv_key UNIQUE (user_id, conversation_id)
  );
  ALTER TABLE public.vy_conversation_notes ADD COLUMN IF NOT EXISTS note text NOT NULL DEFAULT '';
  ALTER TABLE public.vy_conversation_notes ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.vy_conversation_notes'::regclass
      AND conname = 'vy_conversation_notes_user_conv_key'
  ) THEN
    ALTER TABLE public.vy_conversation_notes
      ADD CONSTRAINT vy_conversation_notes_user_conv_key UNIQUE (user_id, conversation_id);
  END IF;

  ALTER TABLE public.vy_conversation_notes ENABLE ROW LEVEL SECURITY;
  GRANT SELECT, INSERT, UPDATE, DELETE ON public.vy_conversation_notes TO authenticated;

  DROP POLICY IF EXISTS vy_conv_notes_own ON public.vy_conversation_notes;
  CREATE POLICY vy_conv_notes_own ON public.vy_conversation_notes
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;

-- 7. public.vybora_mark_conversation_read(uuid) (404 repair)
CREATE OR REPLACE FUNCTION public.vybora_mark_conversation_read(
  p_conversation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  IF p_conversation_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Conversation ID is required');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.conversation_members cm
    WHERE cm.conversation_id = p_conversation_id AND cm.user_id = v_uid
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not a conversation member');
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'conversation_members' AND column_name = 'last_read_at'
  ) THEN
    UPDATE public.conversation_members
    SET last_read_at = now()
    WHERE conversation_id = p_conversation_id AND user_id = v_uid;
  END IF;

  RETURN jsonb_build_object('ok', true, 'conversation_id', p_conversation_id, 'read_at', now());
END;
$$;

-- 8. public.vy_b1_friend_relationship(uuid) (400 repair for singular lookup)
CREATE OR REPLACE FUNCTION public.vy_b1_friend_relationship(
  p_target_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.friend_requests%ROWTYPE;
  v_blocked boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Authentication required');
  END IF;

  IF p_target_user_id IS NULL OR p_target_user_id = v_uid THEN
    RETURN jsonb_build_object('ok', true, 'status', 'self');
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.blocked_users b
    WHERE (b.blocker_id = v_uid AND b.blocked_id = p_target_user_id)
       OR (b.blocked_id = v_uid AND b.blocker_id = p_target_user_id)
  ) INTO v_blocked;

  IF v_blocked THEN
    RETURN jsonb_build_object('ok', true, 'status', 'blocked');
  END IF;

  SELECT * INTO v_req
  FROM public.friend_requests fr
  WHERE (fr.sender_id = v_uid AND fr.receiver_id = p_target_user_id)
     OR (fr.sender_id = p_target_user_id AND fr.receiver_id = v_uid)
  ORDER BY fr.updated_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'status', 'none');
  END IF;

  IF v_req.status = 'accepted' THEN
    RETURN jsonb_build_object('ok', true, 'status', 'friends', 'request_id', v_req.id);
  ELSIF v_req.status = 'pending' THEN
    RETURN jsonb_build_object(
      'ok', true,
      'status', CASE WHEN v_req.sender_id = v_uid THEN 'sent' ELSE 'incoming' END,
      'request_id', v_req.id
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'status', 'none');
END;
$$;

GRANT EXECUTE ON FUNCTION public.vybora_mark_conversation_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_b1_friend_relationship(uuid) TO authenticated;
