-- ============================================================
-- VYBORA STAGE — TWO-WAY SOCIAL NETWORK INTEGRATION MIGRATION
-- 100% Additive & Idempotent. Preserves all existing tables,
-- personal profile behavior, and RLS protections.
-- ============================================================

DO $$
BEGIN
  -- 1) likes: allow attributing a reaction to a Stage identity
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='likes') THEN
    ALTER TABLE public.likes ADD COLUMN IF NOT EXISTS actor_stage_id uuid REFERENCES public.vy_stages(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS likes_actor_stage_idx ON public.likes(actor_stage_id) WHERE actor_stage_id IS NOT NULL;
  END IF;

  -- 2) comments: allow attributing a comment/reply to a Stage identity
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='comments') THEN
    ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS actor_stage_id uuid REFERENCES public.vy_stages(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS comments_actor_stage_idx ON public.comments(actor_stage_id) WHERE actor_stage_id IS NOT NULL;
  END IF;

  -- 3) notifications: track both actor_stage_id and target_stage_id
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='notifications') THEN
    ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS actor_stage_id uuid REFERENCES public.vy_stages(id) ON DELETE SET NULL;
    ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS target_stage_id uuid REFERENCES public.vy_stages(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS notifications_target_stage_idx ON public.notifications(target_stage_id, created_at DESC) WHERE target_stage_id IS NOT NULL;
  END IF;

  -- 4) follows: allow a Stage identity to follow a user
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='follows') THEN
    ALTER TABLE public.follows ADD COLUMN IF NOT EXISTS actor_stage_id uuid REFERENCES public.vy_stages(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS follows_actor_stage_idx ON public.follows(actor_stage_id) WHERE actor_stage_id IS NOT NULL;
  END IF;
END $$;

-- 5) Authorization guard: prevent impersonating a Stage you do not own/manage
CREATE OR REPLACE FUNCTION public.vy_stage_actor_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.actor_stage_id IS NOT NULL THEN
    IF auth.uid() IS NULL THEN
      RAISE EXCEPTION 'Authentication required to act as a Stage';
    END IF;
    IF NOT (
      public.vy_stage_is_owner(NEW.actor_stage_id, auth.uid())
      OR public.vy_stage_can_manage(NEW.actor_stage_id, auth.uid())
    ) THEN
      RAISE EXCEPTION 'Not authorized to act as this Stage';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='likes') THEN
    DROP TRIGGER IF EXISTS trg_likes_stage_actor_guard ON public.likes;
    CREATE TRIGGER trg_likes_stage_actor_guard
      BEFORE INSERT OR UPDATE ON public.likes
      FOR EACH ROW EXECUTE FUNCTION public.vy_stage_actor_guard();
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='comments') THEN
    DROP TRIGGER IF EXISTS trg_comments_stage_actor_guard ON public.comments;
    CREATE TRIGGER trg_comments_stage_actor_guard
      BEFORE INSERT OR UPDATE ON public.comments
      FOR EACH ROW EXECUTE FUNCTION public.vy_stage_actor_guard();
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='follows') THEN
    DROP TRIGGER IF EXISTS trg_follows_stage_actor_guard ON public.follows;
    CREATE TRIGGER trg_follows_stage_actor_guard
      BEFORE INSERT OR UPDATE ON public.follows
      FOR EACH ROW EXECUTE FUNCTION public.vy_stage_actor_guard();
  END IF;
END $$;
