-- ============================================================
-- VYBORA STAGE — PART 4 MIGRATION (ADDITIVE, IDEMPOTENT, SAFE)
-- Finalization: performance indexes, stage search helper, safe
-- compatibility helpers. NO destructive operations.
-- Uses valid DO $$ ... END $$; blocks.
-- ============================================================

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pgcrypto;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

-- Performance indexes (idempotent)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='posts') THEN
    CREATE INDEX IF NOT EXISTS posts_stage_created_idx ON public.posts(stage_id, created_at DESC) WHERE stage_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS posts_stage_status2_idx ON public.posts(stage_id, post_status, is_pinned DESC, created_at DESC) WHERE stage_id IS NOT NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='stories') THEN
    CREATE INDEX IF NOT EXISTS stories_stage_created_idx ON public.stories(stage_id, created_at DESC) WHERE stage_id IS NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='vy_stages') THEN
    CREATE INDEX IF NOT EXISTS vy_stages_public_active_idx ON public.vy_stages(status, visibility, created_at DESC);
    CREATE INDEX IF NOT EXISTS vy_stages_name_idx ON public.vy_stages (lower(name));
  END IF;
END $$;

-- Safe stage search RPC (public active stages only; no private data leakage)
DO $$
BEGIN
  CREATE OR REPLACE FUNCTION public.vybora_search_stages(p_query text, p_limit integer DEFAULT 20)
  RETURNS TABLE (
    id uuid,
    name text,
    handle text,
    stage_type text,
    category text,
    description text,
    avatar_url text,
    cover_url text,
    is_verified boolean,
    follower_count integer,
    visibility text,
    status text,
    created_at timestamptz
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $fn$
    SELECT s.id, s.name, s.handle, s.stage_type, s.category, s.description, s.avatar_url, s.cover_url,
           s.is_verified, s.follower_count, s.visibility, s.status, s.created_at
    FROM public.vy_stages s
    WHERE s.status = 'active'
      AND s.visibility = 'public'
      AND (
        p_query IS NULL OR btrim(p_query) = ''
        OR s.name ILIKE '%' || p_query || '%'
        OR s.handle ILIKE '%' || p_query || '%'
        OR COALESCE(s.category,'') ILIKE '%' || p_query || '%'
        OR COALESCE(s.description,'') ILIKE '%' || p_query || '%'
      )
    ORDER BY s.is_verified DESC, s.follower_count DESC NULLS LAST, s.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit,20),1), 50);
  $fn$;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'vybora_search_stages not created: %', SQLERRM;
END $$;

DO $$
BEGIN
  GRANT EXECUTE ON FUNCTION public.vybora_search_stages(text, integer) TO authenticated;
EXCEPTION WHEN others THEN NULL;
END $$;

-- Ensure updated_at trigger exists for PART 3 tables (safe)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='vy_stage_settings') THEN
    DROP TRIGGER IF EXISTS trg_vy_stage_settings_updated_at ON public.vy_stage_settings;
    CREATE TRIGGER trg_vy_stage_settings_updated_at BEFORE UPDATE ON public.vy_stage_settings
    FOR EACH ROW EXECUTE FUNCTION public.vy_set_updated_at();
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='vy_stage_events') THEN
    DROP TRIGGER IF EXISTS trg_vy_stage_events_updated_at ON public.vy_stage_events;
    CREATE TRIGGER trg_vy_stage_events_updated_at BEFORE UPDATE ON public.vy_stage_events
    FOR EACH ROW EXECUTE FUNCTION public.vy_set_updated_at();
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='vy_stage_live_sessions') THEN
    DROP TRIGGER IF EXISTS trg_vy_stage_live_updated_at ON public.vy_stage_live_sessions;
    CREATE TRIGGER trg_vy_stage_live_updated_at BEFORE UPDATE ON public.vy_stage_live_sessions
    FOR EACH ROW EXECUTE FUNCTION public.vy_set_updated_at();
  END IF;
END $$;

-- ============================================================
-- PART 4B: SERVER-SIDE SECURITY ENFORCEMENT (additive, idempotent)
-- RLS policies alone allowed three escalation paths:
--   member role -> owner, follower status self-approval, transfer tampering.
-- ============================================================

DO $$
BEGIN
  IF to_regclass('public.vy_stage_members') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_members_guard()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE v_owner uuid;
    BEGIN
      SELECT owner_user_id INTO v_owner FROM public.vy_stages WHERE id = COALESCE(NEW.stage_id, OLD.stage_id);
      IF TG_OP = 'INSERT' THEN
        IF NEW.role = 'owner' AND (v_owner IS DISTINCT FROM NEW.user_id OR auth.uid() IS DISTINCT FROM v_owner) THEN
          RAISE EXCEPTION 'owner role can only be granted by the stage owner to themselves';
        END IF;
      ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.stage_id IS DISTINCT FROM OLD.stage_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
          RAISE EXCEPTION 'member identity cannot be changed';
        END IF;
        IF coalesce(current_setting('vy.stage_transfer', true), '') <> 'on' THEN
          IF OLD.role = 'owner' AND (NEW.role <> 'owner' OR auth.uid() IS DISTINCT FROM v_owner) THEN
            RAISE EXCEPTION 'only the stage owner can modify the owner member row';
          END IF;
          IF NEW.role = 'owner' AND OLD.role <> 'owner' AND auth.uid() IS DISTINCT FROM v_owner THEN
            RAISE EXCEPTION 'only the stage owner can grant the owner role';
          END IF;
        END IF;
      END IF;
      RETURN COALESCE(NEW, OLD);
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_members_guard ON public.vy_stage_members;
    CREATE TRIGGER trg_vy_stage_members_guard BEFORE INSERT OR UPDATE ON public.vy_stage_members
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_members_guard();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'members guard skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stages_guard_owner()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    BEGIN
      IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
         AND coalesce(current_setting('vy.stage_transfer', true), '') <> 'on' THEN
        RAISE EXCEPTION 'ownership transfer must be completed through an accepted request';
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stages_guard_owner ON public.vy_stages;
    CREATE TRIGGER trg_vy_stages_guard_owner BEFORE UPDATE ON public.vy_stages
    FOR EACH ROW EXECUTE FUNCTION public.vy_stages_guard_owner();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'owner guard skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stage_ownership_transfers') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_transfers_guard()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    BEGIN
      IF NEW.stage_id IS DISTINCT FROM OLD.stage_id
         OR NEW.from_user_id IS DISTINCT FROM OLD.from_user_id
         OR NEW.to_user_id IS DISTINCT FROM OLD.to_user_id THEN
        RAISE EXCEPTION 'transfer participants cannot be changed';
      END IF;
      IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF NEW.status = 'canceled' AND auth.uid() IS DISTINCT FROM OLD.from_user_id THEN
          RAISE EXCEPTION 'only the sender can cancel the transfer';
        END IF;
        IF NEW.status IN ('accepted','rejected') AND auth.uid() IS DISTINCT FROM OLD.to_user_id THEN
          RAISE EXCEPTION 'only the recipient can respond to the transfer';
        END IF;
        IF NEW.status = 'completed' AND coalesce(current_setting('vy.stage_transfer', true), '') <> 'on' THEN
          RAISE EXCEPTION 'use vybora_stage_complete_transfer to complete a transfer';
        END IF;
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_transfers_guard ON public.vy_stage_ownership_transfers;
    CREATE TRIGGER trg_vy_stage_transfers_guard BEFORE UPDATE ON public.vy_stage_ownership_transfers
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_transfers_guard();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'transfer guard skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stage_followers') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_followers_guard()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE v_vis text; v_allow text;
    BEGIN
      IF TG_OP = 'INSERT' THEN
        SELECT visibility, allow_follow INTO v_vis, v_allow FROM public.vy_stages WHERE id = NEW.stage_id;
        IF NOT public.vy_stage_can_manage(NEW.stage_id, auth.uid()) THEN
          IF NEW.status NOT IN ('pending','active') THEN
            RAISE EXCEPTION 'invalid follower status';
          END IF;
          IF NEW.status = 'active' AND (coalesce(v_vis,'public') <> 'public' OR coalesce(v_allow,'public') = 'approval') THEN
            NEW.status := 'pending';
          END IF;
        END IF;
        RETURN NEW;
      END IF;
      IF NEW.stage_id IS DISTINCT FROM OLD.stage_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION 'follower identity cannot be changed';
      END IF;
      IF NEW.status IS DISTINCT FROM OLD.status
         AND NOT public.vy_stage_can_manage(NEW.stage_id, auth.uid()) THEN
        RAISE EXCEPTION 'only stage managers can change follower status';
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_followers_guard ON public.vy_stage_followers;
    CREATE TRIGGER trg_vy_stage_followers_guard BEFORE INSERT OR UPDATE ON public.vy_stage_followers
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_followers_guard();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'follower guard skipped: %', SQLERRM;
END $$;

-- Secure ownership transfer completion (recipient must have accepted first)
DO $$
BEGIN
  IF to_regclass('public.vy_stage_ownership_transfers') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vybora_stage_complete_transfer(p_transfer_id uuid)
    RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE t public.vy_stage_ownership_transfers; v_uid uuid := auth.uid();
    BEGIN
      IF v_uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
      SELECT * INTO t FROM public.vy_stage_ownership_transfers WHERE id = p_transfer_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'transfer not found'; END IF;
      IF t.to_user_id <> v_uid THEN RAISE EXCEPTION 'only the recipient can complete the transfer'; END IF;
      IF t.status <> 'accepted' THEN RAISE EXCEPTION 'transfer must be accepted first'; END IF;
      PERFORM set_config('vy.stage_transfer', 'on', true);
      UPDATE public.vy_stages SET owner_user_id = t.to_user_id, updated_at = now() WHERE id = t.stage_id;
      INSERT INTO public.vy_stage_members(stage_id, user_id, role, status)
        VALUES (t.stage_id, t.to_user_id, 'owner', 'active')
        ON CONFLICT (stage_id, user_id) DO UPDATE SET role = 'owner', status = 'active', updated_at = now();
      UPDATE public.vy_stage_members SET role = 'administrator', updated_at = now()
        WHERE stage_id = t.stage_id AND user_id = t.from_user_id AND role = 'owner';
      UPDATE public.vy_stage_ownership_transfers SET status = 'completed', completed_at = now() WHERE id = t.id;
      INSERT INTO public.vy_stage_audit_log(stage_id, actor_user_id, action, target_type, target_id, details)
        VALUES (t.stage_id, v_uid, 'ownership_transferred', 'stage', t.stage_id::text,
                jsonb_build_object('from', t.from_user_id, 'to', t.to_user_id));
      RETURN jsonb_build_object('ok', true);
    END $fn$;
    REVOKE ALL ON FUNCTION public.vybora_stage_complete_transfer(uuid) FROM public, anon;
    GRANT EXECUTE ON FUNCTION public.vybora_stage_complete_transfer(uuid) TO authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'complete transfer RPC skipped: %', SQLERRM;
END $$;

-- ============================================================
-- PART 4C: NOTIFICATIONS FANOUT (real, de-duplicated, opt-out aware)
-- ============================================================

DO $$
BEGIN
  IF to_regclass('public.notifications') IS NOT NULL AND to_regclass('public.vy_stages') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_notify(
      p_stage_id uuid, p_recipient uuid, p_actor uuid, p_type text, p_message text, p_meta jsonb DEFAULT '{}'::jsonb)
    RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE v_pref text;
    BEGIN
      IF p_recipient IS NULL OR p_recipient = p_actor THEN RETURN; END IF;
      BEGIN
        SELECT coalesce(notifications->>p_type, notifications->>'all')
          INTO v_pref FROM public.vy_stage_settings WHERE stage_id = p_stage_id;
      EXCEPTION WHEN others THEN v_pref := NULL;
      END;
      IF v_pref = 'false' THEN RETURN; END IF;
      IF EXISTS (
        SELECT 1 FROM public.notifications n
        WHERE n.recipient_id = p_recipient
          AND n.notification_type = p_type
          AND coalesce(n.actor_id, '00000000-0000-0000-0000-000000000000'::uuid)
              = coalesce(p_actor, '00000000-0000-0000-0000-000000000000'::uuid)
          AND coalesce(n.metadata->>'stage_id', '') = p_stage_id::text
          AND n.created_at > now() - interval '24 hours'
      ) THEN RETURN; END IF;
      INSERT INTO public.notifications(recipient_id, actor_id, notification_type, message, metadata)
      VALUES (p_recipient, p_actor, p_type, p_message, coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('stage_id', p_stage_id));
    END $fn$;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'notify helper skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stage_followers') IS NOT NULL AND to_regclass('public.notifications') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_notify_follower()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE v_owner uuid; v_name text;
    BEGIN
      SELECT owner_user_id, name INTO v_owner, v_name FROM public.vy_stages WHERE id = NEW.stage_id;
      IF NEW.status = 'pending' THEN
        PERFORM public.vy_stage_notify(NEW.stage_id, v_owner, NEW.user_id, 'stage_follow_request',
          'New follow request for ' || coalesce(v_name, 'your stage'), jsonb_build_object('follower_id', NEW.user_id));
      ELSIF NEW.status = 'active' THEN
        PERFORM public.vy_stage_notify(NEW.stage_id, v_owner, NEW.user_id, 'stage_follower',
          'New follower on ' || coalesce(v_name, 'your stage'), jsonb_build_object('follower_id', NEW.user_id));
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_notify_follower ON public.vy_stage_followers;
    CREATE TRIGGER trg_vy_stage_notify_follower AFTER INSERT ON public.vy_stage_followers
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_notify_follower();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'follower notify skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stage_members') IS NOT NULL AND to_regclass('public.notifications') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_notify_member()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE v_name text;
    BEGIN
      IF NEW.role = 'owner' THEN RETURN NEW; END IF;
      SELECT name INTO v_name FROM public.vy_stages WHERE id = NEW.stage_id;
      IF TG_OP = 'INSERT' THEN
        PERFORM public.vy_stage_notify(NEW.stage_id, NEW.user_id, NEW.invited_by, 'stage_team_invite',
          'You were added to ' || coalesce(v_name, 'a stage') || ' as ' || NEW.role,
          jsonb_build_object('role', NEW.role, 'member_id', NEW.id));
      ELSIF NEW.role IS DISTINCT FROM OLD.role THEN
        PERFORM public.vy_stage_notify(NEW.stage_id, NEW.user_id, auth.uid(), 'stage_role_changed',
          'Your role in ' || coalesce(v_name, 'a stage') || ' is now ' || NEW.role,
          jsonb_build_object('role', NEW.role, 'previous_role', OLD.role));
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_notify_member ON public.vy_stage_members;
    CREATE TRIGGER trg_vy_stage_notify_member AFTER INSERT OR UPDATE ON public.vy_stage_members
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_notify_member();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'member notify skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stage_verification_requests') IS NOT NULL AND to_regclass('public.notifications') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_notify_verification()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    BEGIN
      IF NEW.status IS DISTINCT FROM OLD.status THEN
        PERFORM public.vy_stage_notify(NEW.stage_id, NEW.requested_by, NEW.reviewed_by, 'stage_verification',
          'Your verification request is now ' || NEW.status, jsonb_build_object('status', NEW.status, 'request_id', NEW.id));
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_notify_verification ON public.vy_stage_verification_requests;
    CREATE TRIGGER trg_vy_stage_notify_verification AFTER UPDATE ON public.vy_stage_verification_requests
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_notify_verification();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'verification notify skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stage_reports') IS NOT NULL AND to_regclass('public.notifications') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_notify_report()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE v_owner uuid;
    BEGIN
      IF TG_OP = 'INSERT' THEN
        SELECT owner_user_id INTO v_owner FROM public.vy_stages WHERE id = NEW.stage_id;
        PERFORM public.vy_stage_notify(NEW.stage_id, v_owner, NEW.reporter_id, 'stage_report',
          'New report on your stage: ' || NEW.reason, jsonb_build_object('report_id', NEW.id, 'target_type', NEW.target_type));
      ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
        PERFORM public.vy_stage_notify(NEW.stage_id, NEW.reporter_id, NEW.resolved_by, 'stage_report_decision',
          'Your report is now ' || NEW.status, jsonb_build_object('report_id', NEW.id, 'status', NEW.status));
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_notify_report ON public.vy_stage_reports;
    CREATE TRIGGER trg_vy_stage_notify_report AFTER INSERT OR UPDATE ON public.vy_stage_reports
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_notify_report();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'report notify skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.vy_stage_appeals') IS NOT NULL AND to_regclass('public.notifications') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_notify_appeal()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    BEGIN
      IF NEW.status IS DISTINCT FROM OLD.status THEN
        PERFORM public.vy_stage_notify(NEW.stage_id, NEW.user_id, NEW.decided_by, 'stage_appeal_decision',
          'Your appeal is now ' || NEW.status, jsonb_build_object('appeal_id', NEW.id, 'status', NEW.status));
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_notify_appeal ON public.vy_stage_appeals;
    CREATE TRIGGER trg_vy_stage_notify_appeal AFTER UPDATE ON public.vy_stage_appeals
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_notify_appeal();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'appeal notify skipped: %', SQLERRM;
END $$;

-- Stage comments: notify stage owner and post author (only if the columns exist)
DO $$
BEGIN
  IF to_regclass('public.comments') IS NOT NULL AND to_regclass('public.notifications') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='comments' AND column_name='post_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='comments' AND column_name='user_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='posts' AND column_name='stage_id') THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_notify_comment()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE v_stage uuid; v_post_author uuid; v_owner uuid;
    BEGIN
      SELECT stage_id, user_id INTO v_stage, v_post_author FROM public.posts WHERE id = NEW.post_id;
      IF v_stage IS NULL THEN RETURN NEW; END IF;
      SELECT owner_user_id INTO v_owner FROM public.vy_stages WHERE id = v_stage;
      PERFORM public.vy_stage_notify(v_stage, v_owner, NEW.user_id, 'stage_comment',
        'New comment on your stage post', jsonb_build_object('post_id', NEW.post_id, 'comment_id', NEW.id));
      IF v_post_author IS DISTINCT FROM v_owner THEN
        PERFORM public.vy_stage_notify(v_stage, v_post_author, NEW.user_id, 'stage_comment',
          'New comment on your post', jsonb_build_object('post_id', NEW.post_id, 'comment_id', NEW.id));
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_notify_comment ON public.comments;
    CREATE TRIGGER trg_vy_stage_notify_comment AFTER INSERT ON public.comments
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_notify_comment();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'comment notify skipped: %', SQLERRM;
END $$;

-- Stage stories: notify stage owner of new story activity
DO $$
BEGIN
  IF to_regclass('public.stories') IS NOT NULL AND to_regclass('public.notifications') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='stories' AND column_name='stage_id') THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_notify_story()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE v_owner uuid;
    BEGIN
      IF NEW.stage_id IS NULL THEN RETURN NEW; END IF;
      SELECT owner_user_id INTO v_owner FROM public.vy_stages WHERE id = NEW.stage_id;
      PERFORM public.vy_stage_notify(NEW.stage_id, v_owner, NEW.user_id, 'stage_story',
        'New story on your stage', jsonb_build_object('story_id', NEW.id));
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS trg_vy_stage_notify_story ON public.stories;
    CREATE TRIGGER trg_vy_stage_notify_story AFTER INSERT ON public.stories
    FOR EACH ROW EXECUTE FUNCTION public.vy_stage_notify_story();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'story notify skipped: %', SQLERRM;
END $$;

-- Stage content isolation: a post/story can only be attached to a stage the author
-- manages, and stage followers can read follower-level stage content.
DO $$
BEGIN
  IF to_regclass('public.posts') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='posts' AND column_name='stage_id') THEN
    DROP POLICY IF EXISTS vy_stage_posts_guard_insert ON public.posts;
    CREATE POLICY vy_stage_posts_guard_insert ON public.posts AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (stage_id IS NULL OR public.vy_stage_can_manage(stage_id, auth.uid()));
    DROP POLICY IF EXISTS vy_stage_posts_guard_update ON public.posts;
    CREATE POLICY vy_stage_posts_guard_update ON public.posts AS RESTRICTIVE FOR UPDATE TO authenticated
    WITH CHECK (stage_id IS NULL OR public.vy_stage_can_manage(stage_id, auth.uid()));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'posts stage guard skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.posts') IS NOT NULL AND to_regclass('public.vy_stage_followers') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='posts' AND column_name='stage_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='posts' AND column_name='stage_visibility')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='posts' AND column_name='post_status') THEN
    DROP POLICY IF EXISTS vy_stage_posts_read ON public.posts;
    CREATE POLICY vy_stage_posts_read ON public.posts FOR SELECT TO authenticated
    USING (
      stage_id IS NOT NULL AND (
        public.vy_stage_can_manage(stage_id, auth.uid())
        OR (
          coalesce(stage_visibility,'public') IN ('public','followers')
          AND coalesce(post_status,'published') = 'published'
          AND EXISTS (SELECT 1 FROM public.vy_stage_followers f WHERE f.stage_id = posts.stage_id AND f.user_id = auth.uid() AND f.status = 'active')
        )
        OR (
          coalesce(stage_visibility,'public') = 'public'
          AND coalesce(post_status,'published') = 'published'
          AND public.vy_stage_is_public(stage_id)
        )
      )
    );
    DROP POLICY IF EXISTS vy_stage_posts_moderate_update ON public.posts;
    CREATE POLICY vy_stage_posts_moderate_update ON public.posts FOR UPDATE TO authenticated
    USING (stage_id IS NOT NULL AND public.vy_stage_can_manage(stage_id, auth.uid()))
    WITH CHECK (stage_id IS NOT NULL AND public.vy_stage_can_manage(stage_id, auth.uid()));
    DROP POLICY IF EXISTS vy_stage_posts_moderate_delete ON public.posts;
    CREATE POLICY vy_stage_posts_moderate_delete ON public.posts FOR DELETE TO authenticated
    USING (stage_id IS NOT NULL AND public.vy_stage_can_manage(stage_id, auth.uid()));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'posts read policy skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stories') IS NOT NULL AND to_regclass('public.vy_stage_followers') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='stories' AND column_name='stage_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='stories' AND column_name='visibility') THEN
    DROP POLICY IF EXISTS vy_stage_stories_guard_insert ON public.stories;
    CREATE POLICY vy_stage_stories_guard_insert ON public.stories AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (stage_id IS NULL OR public.vy_stage_can_manage(stage_id, auth.uid()));
    DROP POLICY IF EXISTS vy_stage_stories_read ON public.stories;
    CREATE POLICY vy_stage_stories_read ON public.stories FOR SELECT TO authenticated
    USING (
      stage_id IS NOT NULL AND (
        public.vy_stage_can_manage(stage_id, auth.uid())
        OR (
          coalesce(visibility,'public') IN ('public','followers')
          AND EXISTS (SELECT 1 FROM public.vy_stage_followers f WHERE f.stage_id = stories.stage_id AND f.user_id = auth.uid() AND f.status = 'active')
        )
        OR (coalesce(visibility,'public') = 'public' AND public.vy_stage_is_public(stage_id))
      )
    );
    DROP POLICY IF EXISTS vy_stage_stories_moderate_delete ON public.stories;
    CREATE POLICY vy_stage_stories_moderate_delete ON public.stories FOR DELETE TO authenticated
    USING (stage_id IS NOT NULL AND public.vy_stage_can_manage(stage_id, auth.uid()));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stories policy skipped: %', SQLERRM;
END $$;

-- Stage managers may moderate comments on their own stage posts (additive policy).
DO $$
BEGIN
  IF to_regclass('public.comments') IS NOT NULL AND to_regclass('public.posts') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='posts' AND column_name='stage_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='comments' AND column_name='post_id') THEN
    DROP POLICY IF EXISTS vy_stage_comments_moderate_update ON public.comments;
    CREATE POLICY vy_stage_comments_moderate_update ON public.comments FOR UPDATE TO authenticated
    USING (EXISTS (SELECT 1 FROM public.posts p WHERE p.id = comments.post_id AND p.stage_id IS NOT NULL AND public.vy_stage_can_manage(p.stage_id, auth.uid())))
    WITH CHECK (EXISTS (SELECT 1 FROM public.posts p WHERE p.id = comments.post_id AND p.stage_id IS NOT NULL AND public.vy_stage_can_manage(p.stage_id, auth.uid())));
    DROP POLICY IF EXISTS vy_stage_comments_moderate_delete ON public.comments;
    CREATE POLICY vy_stage_comments_moderate_delete ON public.comments FOR DELETE TO authenticated
    USING (EXISTS (SELECT 1 FROM public.posts p WHERE p.id = comments.post_id AND p.stage_id IS NOT NULL AND public.vy_stage_can_manage(p.stage_id, auth.uid())));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'comment moderation policy skipped: %', SQLERRM;
END $$;

-- Event registrations: only for events that allow registration (or managers).
DO $$
BEGIN
  IF to_regclass('public.vy_stage_event_registrations') IS NOT NULL AND to_regclass('public.vy_stage_events') IS NOT NULL THEN
    DROP POLICY IF EXISTS vy_stage_event_regs_insert ON public.vy_stage_event_registrations;
    CREATE POLICY vy_stage_event_regs_insert ON public.vy_stage_event_registrations FOR INSERT TO authenticated
    WITH CHECK (
      user_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.vy_stage_events e
        WHERE e.id = event_id AND e.stage_id = stage_id
          AND (e.registration_enabled OR public.vy_stage_can_manage(stage_id, auth.uid()))
      )
    );
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'event registration policy skipped: %', SQLERRM;
END $$;

-- ============================================================
-- PART 4D: PRIVATE STAGE MEDIA BUCKET (storage policies)
-- Path convention: <uploader uid>/stages/<stage id>/<folder>/<file>
-- The client still uploads to the existing public media bucket;
-- using this private bucket requires the upload-path follow-up noted
-- in the delivery report. Policies are ready and additive.
-- ============================================================

DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public) VALUES ('stage-private', 'stage-private', false)
    ON CONFLICT (id) DO NOTHING;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'private bucket skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL AND to_regclass('public.vy_stages') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vy_safe_uuid(p text)
    RETURNS uuid LANGUAGE plpgsql IMMUTABLE AS $fn$
    BEGIN
      RETURN p::uuid;
    EXCEPTION WHEN others THEN
      RETURN NULL;
    END $fn$;

    DROP POLICY IF EXISTS vy_stage_private_select ON storage.objects;
    CREATE POLICY vy_stage_private_select ON storage.objects FOR SELECT TO authenticated
    USING (
      bucket_id = 'stage-private'
      AND (storage.foldername(name))[2] = 'stages'
      AND (
        public.vy_stage_can_manage(public.vy_safe_uuid((storage.foldername(name))[3]), auth.uid())
        OR public.vy_stage_is_public(public.vy_safe_uuid((storage.foldername(name))[3]))
        OR EXISTS (
          SELECT 1 FROM public.vy_stage_followers f
          WHERE f.stage_id = public.vy_safe_uuid((storage.foldername(name))[3])
            AND f.user_id = auth.uid() AND f.status = 'active'
        )
      )
    );
    DROP POLICY IF EXISTS vy_stage_private_insert ON storage.objects;
    CREATE POLICY vy_stage_private_insert ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'stage-private' AND (storage.foldername(name))[1] = auth.uid()::text);
    DROP POLICY IF EXISTS vy_stage_private_delete ON storage.objects;
    CREATE POLICY vy_stage_private_delete ON storage.objects FOR DELETE TO authenticated
    USING (
      bucket_id = 'stage-private'
      AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR public.vy_stage_can_manage(public.vy_safe_uuid((storage.foldername(name))[3]), auth.uid())
      )
    );
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'storage policies skipped: %', SQLERRM;
END $$;

-- SECURITY DEFINER trigger helpers must never be callable directly by clients.
DO $$
BEGIN
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_notify(uuid,uuid,uuid,text,text,jsonb) FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_members_guard() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stages_guard_owner() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_transfers_guard() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_followers_guard() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_notify_follower() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_notify_member() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_notify_verification() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_notify_report() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_notify_appeal() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_notify_comment() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
  BEGIN REVOKE ALL ON FUNCTION public.vy_stage_notify_story() FROM public, anon, authenticated; EXCEPTION WHEN undefined_function THEN NULL; END;
END $$;

-- END PART 4 MIGRATION
