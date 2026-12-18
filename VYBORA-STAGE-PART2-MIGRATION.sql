-- ============================================================
-- VYBORA STAGE — PART 2 MIGRATION (ADDITIVE, IDEMPOTENT)
-- Core architecture: stages, memberships/roles, followers, privacy,
-- lifecycle, verification requests, audit log.
-- Safe to re-run. No destructive operations. No existing data touched.
-- ============================================================

-- 0) Extensions (safe)
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pgcrypto;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'pgcrypto extension not created (insufficient privilege); gen_random_uuid() may already exist.';
END $$;

-- 1) Core stages table
DO $$
BEGIN
  CREATE TABLE IF NOT EXISTS public.vy_stages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    stage_type text NOT NULL DEFAULT 'STAGE',
    name text NOT NULL,
    handle text NOT NULL,
    category text,
    description text,
    bio text,
    country text,
    contact_info text,
    avatar_url text,
    cover_url text,
    theme_color text DEFAULT '#7257e8',
    theme_mode text DEFAULT 'cinematic',
    visibility text NOT NULL DEFAULT 'public', -- public | private
    allow_follow text NOT NULL DEFAULT 'public', -- public | approval
    allow_comments text NOT NULL DEFAULT 'public', -- public | followers | none
    allow_mentions text NOT NULL DEFAULT 'public', -- public | followers | none
    allow_messages text NOT NULL DEFAULT 'followers', -- public | followers | none
    default_post_visibility text NOT NULL DEFAULT 'public', -- public | followers | private
    verification_status text NOT NULL DEFAULT 'none', -- none | pending | verified | rejected
    is_verified boolean NOT NULL DEFAULT false,
    status text NOT NULL DEFAULT 'active', -- active | deactivated | deletion_pending | deleted
    deactivated_at timestamptz,
    deletion_requested_at timestamptz,
    deleted_at timestamptz,
    follower_count integer NOT NULL DEFAULT 0,
    settings jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT vy_stages_type_chk CHECK (stage_type IN ('STAGE','CREATOR','BRAND','GROUP')),
    CONSTRAINT vy_stages_visibility_chk CHECK (visibility IN ('public','private')),
    CONSTRAINT vy_stages_status_chk CHECK (status IN ('active','deactivated','deletion_pending','deleted')),
    CONSTRAINT vy_stages_allow_follow_chk CHECK (allow_follow IN ('public','approval')),
    CONSTRAINT vy_stages_allow_comments_chk CHECK (allow_comments IN ('public','followers','none')),
    CONSTRAINT vy_stages_allow_mentions_chk CHECK (allow_mentions IN ('public','followers','none')),
    CONSTRAINT vy_stages_allow_messages_chk CHECK (allow_messages IN ('public','followers','none')),
    CONSTRAINT vy_stages_post_visibility_chk CHECK (default_post_visibility IN ('public','followers','private')),
    CONSTRAINT vy_stages_handle_len_chk CHECK (char_length(handle) BETWEEN 3 AND 40),
    CONSTRAINT vy_stages_name_len_chk CHECK (char_length(name) BETWEEN 2 AND 80)
  );
END $$;

-- Ensure columns exist if table pre-existed (safe additive)
DO $$
BEGIN
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS stage_type text NOT NULL DEFAULT 'STAGE';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS name text;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS handle text;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS category text;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS description text;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS bio text;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS country text;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS contact_info text;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS avatar_url text;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS cover_url text;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS theme_color text DEFAULT '#7257e8';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS theme_mode text DEFAULT 'cinematic';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS allow_follow text NOT NULL DEFAULT 'public';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS allow_comments text NOT NULL DEFAULT 'public';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS allow_mentions text NOT NULL DEFAULT 'public';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS allow_messages text NOT NULL DEFAULT 'followers';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS default_post_visibility text NOT NULL DEFAULT 'public';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'none';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS deactivated_at timestamptz;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS deletion_requested_at timestamptz;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS follower_count integer NOT NULL DEFAULT 0;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}'::jsonb;
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
  ALTER TABLE public.vy_stages ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
END $$;

-- Unique handle (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS vy_stages_handle_ci_uq ON public.vy_stages (lower(handle));
CREATE INDEX IF NOT EXISTS vy_stages_owner_idx ON public.vy_stages (owner_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS vy_stages_status_idx ON public.vy_stages (status, visibility);
CREATE INDEX IF NOT EXISTS vy_stages_type_idx ON public.vy_stages (stage_type);

-- 2) Stage members / roles
DO $$
BEGIN
  CREATE TABLE IF NOT EXISTS public.vy_stage_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL DEFAULT 'editor', -- owner|administrator|editor|moderator|analyst
    permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
    status text NOT NULL DEFAULT 'active', -- active|invited|removed
    invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT vy_stage_members_role_chk CHECK (role IN ('owner','administrator','editor','moderator','analyst')),
    CONSTRAINT vy_stage_members_status_chk CHECK (status IN ('active','invited','removed')),
    CONSTRAINT vy_stage_members_unique UNIQUE (stage_id, user_id)
  );
END $$;

DO $$
BEGIN
  ALTER TABLE public.vy_stage_members ADD COLUMN IF NOT EXISTS stage_id uuid REFERENCES public.vy_stages(id) ON DELETE CASCADE;
  ALTER TABLE public.vy_stage_members ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
  ALTER TABLE public.vy_stage_members ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'editor';
  ALTER TABLE public.vy_stage_members ADD COLUMN IF NOT EXISTS permissions jsonb NOT NULL DEFAULT '{}'::jsonb;
  ALTER TABLE public.vy_stage_members ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
  ALTER TABLE public.vy_stage_members ADD COLUMN IF NOT EXISTS invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
  ALTER TABLE public.vy_stage_members ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
  ALTER TABLE public.vy_stage_members ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
END $$;

CREATE INDEX IF NOT EXISTS vy_stage_members_stage_idx ON public.vy_stage_members(stage_id, role);
CREATE INDEX IF NOT EXISTS vy_stage_members_user_idx ON public.vy_stage_members(user_id, status);

-- 3) Followers (independent from personal follows)
DO $$
BEGIN
  CREATE TABLE IF NOT EXISTS public.vy_stage_followers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'active', -- active|pending|blocked|removed
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT vy_stage_followers_status_chk CHECK (status IN ('active','pending','blocked','removed')),
    CONSTRAINT vy_stage_followers_unique UNIQUE (stage_id, user_id)
  );
END $$;

DO $$
BEGIN
  ALTER TABLE public.vy_stage_followers ADD COLUMN IF NOT EXISTS stage_id uuid REFERENCES public.vy_stages(id) ON DELETE CASCADE;
  ALTER TABLE public.vy_stage_followers ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
  ALTER TABLE public.vy_stage_followers ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
  ALTER TABLE public.vy_stage_followers ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
END $$;

CREATE INDEX IF NOT EXISTS vy_stage_followers_stage_idx ON public.vy_stage_followers(stage_id, status);
CREATE INDEX IF NOT EXISTS vy_stage_followers_user_idx ON public.vy_stage_followers(user_id, status);

-- 4) Stage blocks (independent)
DO $$
BEGIN
  CREATE TABLE IF NOT EXISTS public.vy_stage_blocks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    blocked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    reason text,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT vy_stage_blocks_unique UNIQUE(stage_id, user_id)
  );
END $$;
CREATE INDEX IF NOT EXISTS vy_stage_blocks_stage_idx ON public.vy_stage_blocks(stage_id);

-- 5) Stage verification requests
DO $$
BEGIN
  CREATE TABLE IF NOT EXISTS public.vy_stage_verification_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
    requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'pending', -- pending|approved|rejected
    note text,
    reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT vy_stage_verif_status_chk CHECK (status IN ('pending','approved','rejected'))
  );
END $$;
CREATE INDEX IF NOT EXISTS vy_stage_verif_stage_idx ON public.vy_stage_verification_requests(stage_id, status);

-- 6) Audit log
DO $$
BEGIN
  CREATE TABLE IF NOT EXISTS public.vy_stage_audit_log (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    stage_id uuid REFERENCES public.vy_stages(id) ON DELETE CASCADE,
    actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    action text NOT NULL,
    details jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
  );
END $$;
CREATE INDEX IF NOT EXISTS vy_stage_audit_stage_idx ON public.vy_stage_audit_log(stage_id, created_at DESC);
-- 7) Helper functions (SECURITY DEFINER, stable search_path)
CREATE OR REPLACE FUNCTION public.vy_stage_is_owner(p_stage_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.vy_stages s
    WHERE s.id = p_stage_id AND s.owner_user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.vy_stage_has_role(p_stage_id uuid, p_roles text[], p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.vy_stage_members m
    WHERE m.stage_id = p_stage_id
      AND m.user_id = p_user_id
      AND m.status = 'active'
      AND m.role = ANY(p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.vy_stage_is_public(p_stage_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.vy_stages s
    WHERE s.id = p_stage_id
      AND s.visibility = 'public'
      AND s.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.vy_stage_can_manage(p_stage_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.vy_stage_is_owner(p_stage_id, p_user_id)
      OR public.vy_stage_has_role(p_stage_id, ARRAY['owner','administrator','editor','moderator','analyst'], p_user_id);
$$;

-- 8) updated_at trigger
CREATE OR REPLACE FUNCTION public.vy_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  DROP TRIGGER IF EXISTS trg_vy_stages_updated_at ON public.vy_stages;
  CREATE TRIGGER trg_vy_stages_updated_at BEFORE UPDATE ON public.vy_stages
  FOR EACH ROW EXECUTE FUNCTION public.vy_set_updated_at();
  DROP TRIGGER IF EXISTS trg_vy_stage_members_updated_at ON public.vy_stage_members;
  CREATE TRIGGER trg_vy_stage_members_updated_at BEFORE UPDATE ON public.vy_stage_members
  FOR EACH ROW EXECUTE FUNCTION public.vy_set_updated_at();
END $$;

-- 9) Owner member row auto-create
CREATE OR REPLACE FUNCTION public.vy_stage_ensure_owner_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.vy_stage_members(stage_id, user_id, role, status)
  VALUES (NEW.id, NEW.owner_user_id, 'owner', 'active')
  ON CONFLICT (stage_id, user_id) DO UPDATE SET role='owner', status='active', updated_at=now();
  INSERT INTO public.vy_stage_audit_log(stage_id, actor_user_id, action, details)
  VALUES (NEW.id, NEW.owner_user_id, 'stage_created', jsonb_build_object('name', NEW.name, 'handle', NEW.handle, 'type', NEW.stage_type));
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  DROP TRIGGER IF EXISTS trg_vy_stage_owner_member ON public.vy_stages;
  CREATE TRIGGER trg_vy_stage_owner_member AFTER INSERT ON public.vy_stages
  FOR EACH ROW EXECUTE FUNCTION public.vy_stage_ensure_owner_member();
END $$;

-- 10) Follower count sync
CREATE OR REPLACE FUNCTION public.vy_stage_sync_follower_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stage uuid;
BEGIN
  v_stage := COALESCE(NEW.stage_id, OLD.stage_id);
  UPDATE public.vy_stages s
  SET follower_count = (
    SELECT count(*)::int FROM public.vy_stage_followers f
    WHERE f.stage_id = v_stage AND f.status = 'active'
  ), updated_at = now()
  WHERE s.id = v_stage;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DO $$
BEGIN
  DROP TRIGGER IF EXISTS trg_vy_stage_followers_count ON public.vy_stage_followers;
  CREATE TRIGGER trg_vy_stage_followers_count
  AFTER INSERT OR UPDATE OR DELETE ON public.vy_stage_followers
  FOR EACH ROW EXECUTE FUNCTION public.vy_stage_sync_follower_count();
END $$;

-- 11) RLS
ALTER TABLE public.vy_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_followers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_stage_audit_log ENABLE ROW LEVEL SECURITY;

-- stages policies
DROP POLICY IF EXISTS vy_stages_select_public ON public.vy_stages;
CREATE POLICY vy_stages_select_public ON public.vy_stages
FOR SELECT TO authenticated
USING (
  (visibility = 'public' AND status IN ('active','deactivated'))
  OR owner_user_id = auth.uid()
  OR public.vy_stage_has_role(id, ARRAY['owner','administrator','editor','moderator','analyst'], auth.uid())
);

DROP POLICY IF EXISTS vy_stages_insert_owner ON public.vy_stages;
CREATE POLICY vy_stages_insert_owner ON public.vy_stages
FOR INSERT TO authenticated
WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS vy_stages_update_manage ON public.vy_stages;
CREATE POLICY vy_stages_update_manage ON public.vy_stages
FOR UPDATE TO authenticated
USING (
  owner_user_id = auth.uid()
  OR public.vy_stage_has_role(id, ARRAY['owner','administrator'], auth.uid())
)
WITH CHECK (
  owner_user_id = auth.uid()
  OR public.vy_stage_has_role(id, ARRAY['owner','administrator'], auth.uid())
);

DROP POLICY IF EXISTS vy_stages_delete_owner ON public.vy_stages;
CREATE POLICY vy_stages_delete_owner ON public.vy_stages
FOR DELETE TO authenticated
USING (owner_user_id = auth.uid());

-- members policies
DROP POLICY IF EXISTS vy_stage_members_select ON public.vy_stage_members;
CREATE POLICY vy_stage_members_select ON public.vy_stage_members
FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR public.vy_stage_is_owner(stage_id, auth.uid())
  OR public.vy_stage_has_role(stage_id, ARRAY['owner','administrator'], auth.uid())
  OR public.vy_stage_is_public(stage_id)
);

DROP POLICY IF EXISTS vy_stage_members_insert ON public.vy_stage_members;
CREATE POLICY vy_stage_members_insert ON public.vy_stage_members
FOR INSERT TO authenticated
WITH CHECK (
  public.vy_stage_is_owner(stage_id, auth.uid())
  OR public.vy_stage_has_role(stage_id, ARRAY['owner','administrator'], auth.uid())
);

DROP POLICY IF EXISTS vy_stage_members_update ON public.vy_stage_members;
CREATE POLICY vy_stage_members_update ON public.vy_stage_members
FOR UPDATE TO authenticated
USING (
  public.vy_stage_is_owner(stage_id, auth.uid())
  OR public.vy_stage_has_role(stage_id, ARRAY['owner','administrator'], auth.uid())
)
WITH CHECK (
  public.vy_stage_is_owner(stage_id, auth.uid())
  OR public.vy_stage_has_role(stage_id, ARRAY['owner','administrator'], auth.uid())
);

DROP POLICY IF EXISTS vy_stage_members_delete ON public.vy_stage_members;
CREATE POLICY vy_stage_members_delete ON public.vy_stage_members
FOR DELETE TO authenticated
USING (
  public.vy_stage_is_owner(stage_id, auth.uid())
  OR (public.vy_stage_has_role(stage_id, ARRAY['owner','administrator'], auth.uid()) AND role <> 'owner')
  OR user_id = auth.uid()
);

-- followers policies
DROP POLICY IF EXISTS vy_stage_followers_select ON public.vy_stage_followers;
CREATE POLICY vy_stage_followers_select ON public.vy_stage_followers
FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR public.vy_stage_can_manage(stage_id, auth.uid())
  OR (public.vy_stage_is_public(stage_id) AND status = 'active')
);

DROP POLICY IF EXISTS vy_stage_followers_insert ON public.vy_stage_followers;
CREATE POLICY vy_stage_followers_insert ON public.vy_stage_followers
FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (SELECT 1 FROM public.vy_stages s WHERE s.id = stage_id AND s.status = 'active')
  AND NOT EXISTS (SELECT 1 FROM public.vy_stage_blocks b WHERE b.stage_id = stage_id AND b.user_id = auth.uid())
);

DROP POLICY IF EXISTS vy_stage_followers_update ON public.vy_stage_followers;
CREATE POLICY vy_stage_followers_update ON public.vy_stage_followers
FOR UPDATE TO authenticated
USING (
  user_id = auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid())
)
WITH CHECK (
  user_id = auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid())
);

DROP POLICY IF EXISTS vy_stage_followers_delete ON public.vy_stage_followers;
CREATE POLICY vy_stage_followers_delete ON public.vy_stage_followers
FOR DELETE TO authenticated
USING (
  user_id = auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid())
);

-- blocks policies
DROP POLICY IF EXISTS vy_stage_blocks_select ON public.vy_stage_blocks;
CREATE POLICY vy_stage_blocks_select ON public.vy_stage_blocks
FOR SELECT TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()) OR user_id = auth.uid());
DROP POLICY IF EXISTS vy_stage_blocks_insert ON public.vy_stage_blocks;
CREATE POLICY vy_stage_blocks_insert ON public.vy_stage_blocks
FOR INSERT TO authenticated
WITH CHECK (public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_blocks_delete ON public.vy_stage_blocks;
CREATE POLICY vy_stage_blocks_delete ON public.vy_stage_blocks
FOR DELETE TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()));

-- verification requests
DROP POLICY IF EXISTS vy_stage_verif_select ON public.vy_stage_verification_requests;
CREATE POLICY vy_stage_verif_select ON public.vy_stage_verification_requests
FOR SELECT TO authenticated
USING (requested_by = auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_verif_insert ON public.vy_stage_verification_requests;
CREATE POLICY vy_stage_verif_insert ON public.vy_stage_verification_requests
FOR INSERT TO authenticated
WITH CHECK (requested_by = auth.uid() AND public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_verif_update ON public.vy_stage_verification_requests;
CREATE POLICY vy_stage_verif_update ON public.vy_stage_verification_requests
FOR UPDATE TO authenticated
USING (public.vy_stage_is_owner(stage_id, auth.uid())); -- owner only client-side; admins reviewed via server/RPC in future

-- audit log
DROP POLICY IF EXISTS vy_stage_audit_select ON public.vy_stage_audit_log;
CREATE POLICY vy_stage_audit_select ON public.vy_stage_audit_log
FOR SELECT TO authenticated
USING (public.vy_stage_can_manage(stage_id, auth.uid()));
DROP POLICY IF EXISTS vy_stage_audit_insert ON public.vy_stage_audit_log;
CREATE POLICY vy_stage_audit_insert ON public.vy_stage_audit_log
FOR INSERT TO authenticated
WITH CHECK (actor_user_id = auth.uid() AND public.vy_stage_can_manage(stage_id, auth.uid()));

-- 12) RPCs (safe, server-validated)
CREATE OR REPLACE FUNCTION public.vybora_stage_create(
  p_name text,
  p_handle text,
  p_stage_type text,
  p_category text DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_bio text DEFAULT NULL,
  p_country text DEFAULT NULL,
  p_contact_info text DEFAULT NULL,
  p_avatar_url text DEFAULT NULL,
  p_cover_url text DEFAULT NULL,
  p_theme_color text DEFAULT '#7257e8',
  p_theme_mode text DEFAULT 'cinematic',
  p_visibility text DEFAULT 'public',
  p_allow_follow text DEFAULT 'public',
  p_allow_comments text DEFAULT 'public',
  p_allow_mentions text DEFAULT 'public',
  p_allow_messages text DEFAULT 'followers',
  p_default_post_visibility text DEFAULT 'public'
)
RETURNS public.vy_stages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_handle text := lower(regexp_replace(trim(coalesce(p_handle,'')), '[^a-zA-Z0-9_.]', '', 'g'));
  v_name text := trim(coalesce(p_name,''));
  v_stage public.vy_stages;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF char_length(v_name) < 2 THEN RAISE EXCEPTION 'invalid_stage_name'; END IF;
  IF char_length(v_handle) < 3 THEN RAISE EXCEPTION 'invalid_stage_handle'; END IF;
  IF p_stage_type NOT IN ('STAGE','CREATOR','BRAND','GROUP') THEN RAISE EXCEPTION 'invalid_stage_type'; END IF;
  IF EXISTS (SELECT 1 FROM public.vy_stages s WHERE lower(s.handle)=v_handle AND s.status <> 'deleted') THEN
    RAISE EXCEPTION 'stage_handle_taken';
  END IF;

  INSERT INTO public.vy_stages(
    owner_user_id, stage_type, name, handle, category, description, bio, country, contact_info,
    avatar_url, cover_url, theme_color, theme_mode, visibility, allow_follow, allow_comments,
    allow_mentions, allow_messages, default_post_visibility, status
  ) VALUES (
    v_uid, p_stage_type, v_name, v_handle, nullif(trim(p_category),''), nullif(trim(p_description),''),
    nullif(trim(p_bio),''), nullif(trim(p_country),''), nullif(trim(p_contact_info),''),
    nullif(trim(p_avatar_url),''), nullif(trim(p_cover_url),''), coalesce(nullif(trim(p_theme_color),''),'#7257e8'),
    coalesce(nullif(trim(p_theme_mode),''),'cinematic'),
    CASE WHEN p_visibility='private' THEN 'private' ELSE 'public' END,
    CASE WHEN p_allow_follow='approval' THEN 'approval' ELSE 'public' END,
    CASE WHEN p_allow_comments IN ('followers','none') THEN p_allow_comments ELSE 'public' END,
    CASE WHEN p_allow_mentions IN ('followers','none') THEN p_allow_mentions ELSE 'public' END,
    CASE WHEN p_allow_messages IN ('public','none') THEN p_allow_messages ELSE 'followers' END,
    CASE WHEN p_default_post_visibility IN ('followers','private') THEN p_default_post_visibility ELSE 'public' END,
    'active'
  ) RETURNING * INTO v_stage;

  RETURN v_stage;
END;
$$;

CREATE OR REPLACE FUNCTION public.vybora_stage_set_status(p_stage_id uuid, p_status text)
RETURNS public.vy_stages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_stage public.vy_stages;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.vy_stage_is_owner(p_stage_id, v_uid) THEN RAISE EXCEPTION 'not_owner'; END IF;
  IF p_status NOT IN ('active','deactivated','deletion_pending','deleted') THEN RAISE EXCEPTION 'invalid_status'; END IF;

  UPDATE public.vy_stages
  SET status = p_status,
      deactivated_at = CASE WHEN p_status='deactivated' THEN now() ELSE deactivated_at END,
      deletion_requested_at = CASE WHEN p_status='deletion_pending' THEN now() ELSE deletion_requested_at END,
      deleted_at = CASE WHEN p_status='deleted' THEN now() ELSE deleted_at END,
      updated_at = now()
  WHERE id = p_stage_id
  RETURNING * INTO v_stage;

  INSERT INTO public.vy_stage_audit_log(stage_id, actor_user_id, action, details)
  VALUES (p_stage_id, v_uid, 'status_changed', jsonb_build_object('status', p_status));

  RETURN v_stage;
END;
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vy_stages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vy_stage_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vy_stage_followers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vy_stage_blocks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vy_stage_verification_requests TO authenticated;
GRANT SELECT, INSERT ON public.vy_stage_audit_log TO authenticated;

GRANT EXECUTE ON FUNCTION public.vybora_stage_create(text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vybora_stage_set_status(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_stage_is_owner(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_stage_has_role(uuid,text[],uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vy_stage_can_manage(uuid,uuid) TO authenticated;

-- END VYBORA STAGE PART 2 MIGRATION
