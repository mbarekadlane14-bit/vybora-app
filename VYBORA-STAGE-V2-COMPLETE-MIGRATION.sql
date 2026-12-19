-- ============================================================
-- VYBORA STAGE V2 — COMPLETE ADDITIVE MIGRATION
-- Supersedes the proposed "PART 6" draft. Apply after PART2–PART5.
-- Safe to re-run. No destructive ALTER/DROP of Stage records.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 0) Schema-safe owner resolution + helper signatures
-- ------------------------------------------------------------
-- PART2 uses owner_user_id. Older databases may use owner_id. This helper
-- resolves the column dynamically so no helper/policy hard-codes a missing one.
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_owner_id(p_stage_id uuid)
      RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
      DECLARE v_owner uuid;
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema='public' AND table_name='vy_stages' AND column_name='owner_user_id'
        ) THEN
          EXECUTE 'SELECT owner_user_id FROM public.vy_stages WHERE id = $1' INTO v_owner USING p_stage_id;
        ELSIF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema='public' AND table_name='vy_stages' AND column_name='owner_id'
        ) THEN
          EXECUTE 'SELECT owner_id FROM public.vy_stages WHERE id = $1' INTO v_owner USING p_stage_id;
        END IF;
        RETURN v_owner;
      END $fn$
    $ddl$;
  END IF;
END $$;

-- Owner-or-admin helper for configuration authority. Editors/moderators can
-- manage content but cannot change Stage identity, settings or ownership.
-- Equivalent to PART5's helper, but schema-safe for both owner column names.
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL
     AND to_regclass('public.vy_stage_members') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_can_administer(
        p_stage_id uuid, p_user_id uuid DEFAULT auth.uid()
      )
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
        SELECT public.vy_stage_owner_id(p_stage_id) = p_user_id
        OR EXISTS (
          SELECT 1 FROM public.vy_stage_members m
          WHERE m.stage_id = p_stage_id
            AND m.user_id = p_user_id
            AND m.status = 'active'
            AND m.role IN ('owner','administrator')
        )
      $fn$
    $ddl$;
  END IF;
END $$;

-- Can publish a post/story/live session with this Stage identity.
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL
     AND to_regclass('public.vy_stage_members') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_can_publish(
        p_stage_id uuid, p_user_id uuid DEFAULT auth.uid()
      )
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
        SELECT public.vy_stage_owner_id(p_stage_id) = p_user_id
        OR EXISTS (
          SELECT 1 FROM public.vy_stage_members m
          WHERE m.stage_id = p_stage_id
            AND m.user_id = p_user_id
            AND m.status = 'active'
            AND m.role IN ('owner','administrator','editor')
        )
      $fn$
    $ddl$;
  END IF;
END $$;

-- Can moderate Stage-owned audience content.
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL
     AND to_regclass('public.vy_stage_members') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_can_moderate(
        p_stage_id uuid, p_user_id uuid DEFAULT auth.uid()
      )
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
        SELECT public.vy_stage_owner_id(p_stage_id) = p_user_id
        OR EXISTS (
          SELECT 1 FROM public.vy_stage_members m
          WHERE m.stage_id = p_stage_id
            AND m.user_id = p_user_id
            AND m.status = 'active'
            AND m.role IN ('owner','administrator','moderator')
        )
      $fn$
    $ddl$;
  END IF;
END $$;

-- Ensure vy_safe_uuid exists even if storage policies were not installed.
DO $$
BEGIN
  IF to_regprocedure('public.vy_safe_uuid(text)') IS NULL THEN
    CREATE FUNCTION public.vy_safe_uuid(p text)
    RETURNS uuid LANGUAGE plpgsql IMMUTABLE AS $fn$
    BEGIN
      RETURN p::uuid;
    EXCEPTION WHEN others THEN
      RETURN NULL;
    END $fn$;
  END IF;
END $$;

-- ------------------------------------------------------------
-- 1) Persistent Personal <-> Stage active identity (additive)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public.vy_user_active_identity (
      user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      mode text NOT NULL DEFAULT 'personal' CHECK (mode IN ('personal','stage')),
      stage_id uuid REFERENCES public.vy_stages(id) ON DELETE SET NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    ALTER TABLE public.vy_user_active_identity ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS vy_user_active_identity_self_select ON public.vy_user_active_identity;
    CREATE POLICY vy_user_active_identity_self_select ON public.vy_user_active_identity
      FOR SELECT TO authenticated USING (user_id = auth.uid());
    DROP POLICY IF EXISTS vy_user_active_identity_self_insert ON public.vy_user_active_identity;
    CREATE POLICY vy_user_active_identity_self_insert ON public.vy_user_active_identity
      FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
    DROP POLICY IF EXISTS vy_user_active_identity_self_update ON public.vy_user_active_identity;
    CREATE POLICY vy_user_active_identity_self_update ON public.vy_user_active_identity
      FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
    DROP POLICY IF EXISTS vy_user_active_identity_self_delete ON public.vy_user_active_identity;
    CREATE POLICY vy_user_active_identity_self_delete ON public.vy_user_active_identity
      FOR DELETE TO authenticated USING (user_id = auth.uid());

    EXECUTE 'REVOKE ALL ON TABLE public.vy_user_active_identity FROM anon';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.vy_user_active_identity TO authenticated';

    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vybora_set_active_identity(
        p_mode text, p_stage_id uuid DEFAULT NULL
      )
      RETURNS public.vy_user_active_identity
      LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
      AS $fn$
      DECLARE
        v_mode text := lower(coalesce(p_mode,'personal'));
        v_user uuid := auth.uid();
        v_row public.vy_user_active_identity;
      BEGIN
        IF v_user IS NULL THEN
          RAISE EXCEPTION 'Not authenticated';
        END IF;
        IF v_mode NOT IN ('personal','stage') THEN
          RAISE EXCEPTION 'Invalid identity mode';
        END IF;
        IF v_mode = 'stage' THEN
          IF p_stage_id IS NULL
             OR NOT (
               public.vy_stage_owner_id(p_stage_id) = v_user
               OR public.vy_stage_has_role(
                    p_stage_id,
                    ARRAY['owner','administrator','editor','moderator','analyst'],
                    v_user
                  )
             )
          THEN
            RAISE EXCEPTION 'Stage is unavailable to this user';
          END IF;
        END IF;

        INSERT INTO public.vy_user_active_identity (user_id, mode, stage_id, updated_at)
        VALUES (v_user, v_mode, CASE WHEN v_mode='stage' THEN p_stage_id ELSE NULL END, now())
        ON CONFLICT (user_id) DO UPDATE
          SET mode = EXCLUDED.mode,
              stage_id = EXCLUDED.stage_id,
              updated_at = now()
        RETURNING * INTO v_row;
        RETURN v_row;
      END $fn$
    $ddl$;

    EXECUTE 'REVOKE ALL ON FUNCTION public.vybora_set_active_identity(text, uuid) FROM PUBLIC';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.vybora_set_active_identity(text, uuid) TO authenticated';
  END IF;
END $$;

-- ------------------------------------------------------------
-- 2) AS RESTRICTIVE SELECT narrowers
-- Permissive USING(true) SELECT policies on posts/stories/comments neutralize
-- Stage read isolation on their own; restrictive policies intersect them.
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.posts') IS NOT NULL
     AND to_regclass('public.vy_stages') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_can_read_post(p_post public.posts)
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
        SELECT
          p_post.user_id = auth.uid()
          OR p_post.stage_id IS NULL
          OR public.vy_stage_can_manage(p_post.stage_id, auth.uid())
          OR (
            public.vy_stage_is_public(p_post.stage_id)
            AND COALESCE(p_post.post_status,'published') = 'published'
            AND COALESCE(p_post.stage_visibility, p_post.privacy, 'public') <> 'private'
            AND COALESCE(p_post.privacy,'public') <> 'only_me'
            AND (
              COALESCE(p_post.stage_visibility, 'public') = 'public'
              OR EXISTS (
                SELECT 1 FROM public.vy_stage_followers f
                WHERE f.stage_id = p_post.stage_id
                  AND f.user_id = auth.uid()
                  AND f.status = 'active'
              )
            )
          )
      $fn$
    $ddl$;

    DROP POLICY IF EXISTS vy_stage_post_read_narrow ON public.posts;
    CREATE POLICY vy_stage_post_read_narrow ON public.posts
      AS RESTRICTIVE FOR SELECT TO authenticated, anon
      USING (public.vy_stage_can_read_post(posts));
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stories') IS NOT NULL
     AND to_regclass('public.vy_stages') IS NOT NULL
     AND to_regclass('public.vy_stage_followers') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_can_read_story(p_story public.stories)
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
        SELECT
          p_story.user_id = auth.uid()
          OR p_story.stage_id IS NULL
          OR public.vy_stage_can_manage(p_story.stage_id, auth.uid())
          OR (
            public.vy_stage_is_public(p_story.stage_id)
            AND COALESCE(p_story.visibility, p_story.privacy, 'public') <> 'private'
            AND COALESCE(p_story.privacy,'public') <> 'only_me'
            AND (
              COALESCE(p_story.visibility, 'public') = 'public'
              OR EXISTS (
                SELECT 1 FROM public.vy_stage_followers f
                WHERE f.stage_id = p_story.stage_id
                  AND f.user_id = auth.uid()
                  AND f.status = 'active'
              )
            )
          )
      $fn$
    $ddl$;

    DROP POLICY IF EXISTS vy_stage_story_read_narrow ON public.stories;
    CREATE POLICY vy_stage_story_read_narrow ON public.stories
      AS RESTRICTIVE FOR SELECT TO authenticated, anon
      USING (public.vy_stage_can_read_story(stories));
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.comments') IS NOT NULL
     AND to_regclass('public.posts') IS NOT NULL
     AND to_regclass('public.vy_stages') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_can_read_comment(p_comment public.comments)
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
        SELECT
          p_comment.user_id = auth.uid()
          OR NOT EXISTS (
            SELECT 1 FROM public.posts p
            WHERE p.id = p_comment.post_id AND p.stage_id IS NOT NULL
          )
          OR public.vy_stage_can_manage(
               (SELECT p.stage_id FROM public.posts p WHERE p.id = p_comment.post_id LIMIT 1),
               auth.uid()
             )
          OR EXISTS (
            SELECT 1 FROM public.posts p
            WHERE p.id = p_comment.post_id
              AND p.stage_id IS NOT NULL
              AND public.vy_stage_can_read_post(p)
          )
      $fn$
    $ddl$;

    DROP POLICY IF EXISTS vy_stage_comment_read_narrow ON public.comments;
    CREATE POLICY vy_stage_comment_read_narrow ON public.comments
      AS RESTRICTIVE FOR SELECT TO authenticated, anon
      USING (public.vy_stage_can_read_comment(comments));
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stage_live_sessions') IS NOT NULL
     AND to_regclass('public.vy_stages') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_can_read_live(p_live public.vy_stage_live_sessions)
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
        SELECT
          p_live.created_by = auth.uid()
          OR public.vy_stage_is_public(p_live.stage_id)
          OR public.vy_stage_can_manage(p_live.stage_id, auth.uid())
          OR EXISTS (
            SELECT 1 FROM public.vy_stage_followers f
            WHERE f.stage_id = p_live.stage_id
              AND f.user_id = auth.uid()
              AND f.status = 'active'
          )
      $fn$
    $ddl$;

    DROP POLICY IF EXISTS vy_stage_live_read_narrow ON public.vy_stage_live_sessions;
    CREATE POLICY vy_stage_live_read_narrow ON public.vy_stage_live_sessions
      AS RESTRICTIVE FOR SELECT TO authenticated, anon
      USING (public.vy_stage_can_read_live(vy_stage_live_sessions));
  END IF;
END $$;

-- ------------------------------------------------------------
-- 3) Stage config write policies (owner / administrator only)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.vy_stage_settings') IS NOT NULL
     AND to_regprocedure('public.vy_stage_can_administer(uuid, uuid)') IS NOT NULL THEN
    DROP POLICY IF EXISTS vy_stage_settings_update_v2 ON public.vy_stage_settings;
    CREATE POLICY vy_stage_settings_update_v2 ON public.vy_stage_settings
      FOR UPDATE TO authenticated
      USING (public.vy_stage_can_administer(stage_id, auth.uid()))
      WITH CHECK (public.vy_stage_can_administer(stage_id, auth.uid()));
    DROP POLICY IF EXISTS vy_stage_settings_insert_v2 ON public.vy_stage_settings;
    CREATE POLICY vy_stage_settings_insert_v2 ON public.vy_stage_settings
      FOR INSERT TO authenticated
      WITH CHECK (public.vy_stage_can_administer(stage_id, auth.uid()));
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL
     AND to_regprocedure('public.vy_stage_can_administer(uuid, uuid)') IS NOT NULL THEN
    DROP POLICY IF EXISTS vy_stages_update_owner_admin_v2 ON public.vy_stages;
    CREATE POLICY vy_stages_update_owner_admin_v2 ON public.vy_stages
      FOR UPDATE TO authenticated
      USING (public.vy_stage_can_administer(id, auth.uid()))
      WITH CHECK (public.vy_stage_can_administer(id, auth.uid()));
  END IF;
END $$;

-- ------------------------------------------------------------
-- 4) Stage-owned content write policies (no cross-identity posting)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.posts') IS NOT NULL
     AND to_regprocedure('public.vy_stage_can_publish(uuid, uuid)') IS NOT NULL
     AND to_regprocedure('public.vy_stage_can_moderate(uuid, uuid)') IS NOT NULL THEN
    DROP POLICY IF EXISTS vy_stage_post_insert_v2 ON public.posts;
    CREATE POLICY vy_stage_post_insert_v2 ON public.posts
      FOR INSERT TO authenticated
      WITH CHECK (
        stage_id IS NULL
        OR public.vy_stage_can_publish(stage_id, auth.uid())
      );
    DROP POLICY IF EXISTS vy_stage_post_update_v2 ON public.posts;
    CREATE POLICY vy_stage_post_update_v2 ON public.posts
      FOR UPDATE TO authenticated
      USING (
        (stage_id IS NULL AND user_id = auth.uid())
        OR public.vy_stage_can_publish(stage_id, auth.uid())
        OR public.vy_stage_can_moderate(stage_id, auth.uid())
      )
      WITH CHECK (
        (stage_id IS NULL AND user_id = auth.uid())
        OR public.vy_stage_can_publish(stage_id, auth.uid())
        OR public.vy_stage_can_moderate(stage_id, auth.uid())
      );
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stories') IS NOT NULL
     AND to_regprocedure('public.vy_stage_can_publish(uuid, uuid)') IS NOT NULL
     AND to_regprocedure('public.vy_stage_can_moderate(uuid, uuid)') IS NOT NULL THEN
    DROP POLICY IF EXISTS vy_stage_story_insert_v2 ON public.stories;
    CREATE POLICY vy_stage_story_insert_v2 ON public.stories
      FOR INSERT TO authenticated
      WITH CHECK (
        stage_id IS NULL
        OR public.vy_stage_can_publish(stage_id, auth.uid())
      );
    DROP POLICY IF EXISTS vy_stage_story_update_v2 ON public.stories;
    CREATE POLICY vy_stage_story_update_v2 ON public.stories
      FOR UPDATE TO authenticated
      USING (
        (stage_id IS NULL AND user_id = auth.uid())
        OR public.vy_stage_can_publish(stage_id, auth.uid())
        OR public.vy_stage_can_moderate(stage_id, auth.uid())
      )
      WITH CHECK (
        (stage_id IS NULL AND user_id = auth.uid())
        OR public.vy_stage_can_publish(stage_id, auth.uid())
        OR public.vy_stage_can_moderate(stage_id, auth.uid())
      );
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stage_live_sessions') IS NOT NULL
     AND to_regprocedure('public.vy_stage_can_publish(uuid, uuid)') IS NOT NULL THEN
    DROP POLICY IF EXISTS vy_stage_live_insert_v2 ON public.vy_stage_live_sessions;
    CREATE POLICY vy_stage_live_insert_v2 ON public.vy_stage_live_sessions
      FOR INSERT TO authenticated
      WITH CHECK (public.vy_stage_can_publish(stage_id, auth.uid()));
  END IF;
END $$;

-- ------------------------------------------------------------
-- 5) stage-private storage: require real Stage UUID + authority
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL
     AND to_regclass('public.vy_stages') IS NOT NULL
     AND to_regprocedure('public.vy_stage_can_publish(uuid, uuid)') IS NOT NULL THEN
    EXECUTE $ddl$
      CREATE OR REPLACE FUNCTION public.vy_stage_private_path_allowed(
        p_path text, p_user_id uuid DEFAULT auth.uid()
      )
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $fn$
        SELECT
          p_user_id IS NOT NULL
          AND (storage.foldername(p_path))[1] = p_user_id::text
          AND (storage.foldername(p_path))[2] = 'stages'
          AND public.vy_safe_uuid((storage.foldername(p_path))[3]) IS NOT NULL
          AND public.vy_stage_can_publish(
                public.vy_safe_uuid((storage.foldername(p_path))[3]), p_user_id
              )
      $fn$
    $ddl$;

    DROP POLICY IF EXISTS vy_stage_private_insert ON storage.objects;
    CREATE POLICY vy_stage_private_insert ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'stage-private'
        AND public.vy_stage_private_path_allowed(name, auth.uid())
      );

    DROP POLICY IF EXISTS vy_stage_private_update ON storage.objects;
    CREATE POLICY vy_stage_private_update ON storage.objects
      FOR UPDATE TO authenticated
      USING (
        bucket_id = 'stage-private'
        AND public.vy_stage_private_path_allowed(name, auth.uid())
      )
      WITH CHECK (
        bucket_id = 'stage-private'
        AND public.vy_stage_private_path_allowed(name, auth.uid())
      );
  END IF;
END $$;

-- Refresh PostgREST's schema cache so the new table and RPC are usable at once.
NOTIFY pgrst, 'reload schema';

COMMIT;

-- ============================================================
-- ROLLBACK (manual, only if explicitly required)
-- Policies that reference a function must be dropped before it.
-- BEGIN;
-- DROP POLICY IF EXISTS vy_stage_private_update ON storage.objects;
-- DROP POLICY IF EXISTS vy_stage_private_insert ON storage.objects;
--   -- (re-run PART4's storage block if its original insert policy is needed)
-- DROP POLICY IF EXISTS vy_stage_live_insert_v2 ON public.vy_stage_live_sessions;
-- DROP POLICY IF EXISTS vy_stage_story_update_v2 ON public.stories;
-- DROP POLICY IF EXISTS vy_stage_story_insert_v2 ON public.stories;
-- DROP POLICY IF EXISTS vy_stage_post_update_v2 ON public.posts;
-- DROP POLICY IF EXISTS vy_stage_post_insert_v2 ON public.posts;
-- DROP POLICY IF EXISTS vy_stages_update_owner_admin_v2 ON public.vy_stages;
-- DROP POLICY IF EXISTS vy_stage_settings_insert_v2 ON public.vy_stage_settings;
-- DROP POLICY IF EXISTS vy_stage_settings_update_v2 ON public.vy_stage_settings;
-- DROP POLICY IF EXISTS vy_stage_live_read_narrow ON public.vy_stage_live_sessions;
-- DROP POLICY IF EXISTS vy_stage_comment_read_narrow ON public.comments;
-- DROP POLICY IF EXISTS vy_stage_story_read_narrow ON public.stories;
-- DROP POLICY IF EXISTS vy_stage_post_read_narrow ON public.posts;
-- DROP FUNCTION IF EXISTS public.vy_stage_private_path_allowed(text, uuid);
-- DROP FUNCTION IF EXISTS public.vy_stage_can_read_live(public.vy_stage_live_sessions);
-- DROP FUNCTION IF EXISTS public.vy_stage_can_read_comment(public.comments);
-- DROP FUNCTION IF EXISTS public.vy_stage_can_read_story(public.stories);
-- DROP FUNCTION IF EXISTS public.vy_stage_can_read_post(public.posts);
-- DROP FUNCTION IF EXISTS public.vy_stage_can_publish(uuid, uuid);
-- DROP FUNCTION IF EXISTS public.vy_stage_can_moderate(uuid, uuid);
-- DROP FUNCTION IF EXISTS public.vybora_set_active_identity(text, uuid);
-- DROP TABLE IF EXISTS public.vy_user_active_identity;
-- -- Re-run PART5 before dropping the owner helper it now depends on.
-- DROP FUNCTION IF EXISTS public.vy_stage_owner_id(uuid);
-- COMMIT;
-- ============================================================
