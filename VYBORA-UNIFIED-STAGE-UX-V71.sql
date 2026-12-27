-- ============================================================================
-- VYBORA — UNIFIED STAGE UX & SECURITY VALIDATION (V71)
-- Safe, idempotent migration using DO $$ ... END $$; blocks.
-- Preserves all existing data, tables, constraints, and RLS policies.
-- ============================================================================

DO $$
BEGIN
  -- 1. Ensure Stage notification target autofill trigger keeps vy_stage_notif_target_chk intact
  IF to_regclass('public.vy_stage_message_notifications') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_notif_autofill_target()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public, pg_temp
    AS $fn$
    BEGIN
      IF NEW.recipient_identity = 'stage' AND NEW.recipient_stage_id IS NULL THEN
        NEW.recipient_stage_id := NEW.stage_id;
      END IF;
      RETURN NEW;
    END;
    $fn$;

    DROP TRIGGER IF EXISTS trg_vy_stage_notif_autofill_target
      ON public.vy_stage_message_notifications;
    CREATE TRIGGER trg_vy_stage_notif_autofill_target
      BEFORE INSERT OR UPDATE ON public.vy_stage_message_notifications
      FOR EACH ROW
      EXECUTE FUNCTION public.vy_stage_notif_autofill_target();
  END IF;
END $$;

DO $$
BEGIN
  -- 2. Enforce one active reaction per user per comment + fast lookup index
  IF to_regclass('public.comment_reactions') IS NOT NULL THEN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_comment_reactions_unique_user_comment
      ON public.comment_reactions (comment_id, user_id);
    CREATE INDEX IF NOT EXISTS idx_comment_reactions_comment_type_created
      ON public.comment_reactions (comment_id, reaction_type, created_at DESC);
  END IF;
END $$;

DO $$
BEGIN
  -- 3. Ensure comment DELETE RLS honors both comment author and parent Post/Photo/Reel owner
  --    (in Personal Profile AND in Stage Mode).
  IF to_regclass('public.comments') IS NOT NULL
     AND to_regprocedure('public.vy_can_act_as_stage(uuid,uuid)') IS NOT NULL THEN
    ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS vy_comments_delete_own_or_post_owner_b2 ON public.comments;
    CREATE POLICY vy_comments_delete_own_or_post_owner_b2 ON public.comments
      FOR DELETE TO authenticated
      USING (
        auth.uid() = user_id
        OR EXISTS (
          SELECT 1
            FROM public.posts p
           WHERE p.id = comments.post_id
             AND (
               p.user_id = auth.uid()
               OR (p.stage_id IS NOT NULL AND public.vy_can_act_as_stage(p.stage_id, auth.uid()))
             )
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  -- 4. Ensure Stage notifications remain strictly scoped to authorized Stage members or recipient user
  IF to_regclass('public.vy_stage_message_notifications') IS NOT NULL
     AND to_regprocedure('public.vy_can_act_as_stage(uuid,uuid)') IS NOT NULL THEN
    ALTER TABLE public.vy_stage_message_notifications ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS vy_stage_notifs_select_v71 ON public.vy_stage_message_notifications;
    CREATE POLICY vy_stage_notifs_select_v71 ON public.vy_stage_message_notifications
      FOR SELECT TO authenticated
      USING (
        (recipient_identity = 'personal' AND recipient_user_id = auth.uid())
        OR (recipient_identity = 'stage' AND recipient_stage_id IS NOT NULL AND public.vy_can_act_as_stage(recipient_stage_id, auth.uid()))
      );
  END IF;
END $$;
