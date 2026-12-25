-- =============================================================================
-- VYBORA PROFILE DETAILS + CUSTOM PHOTO ALBUMS (v55) — ADDITIVE & IDEMPOTENT
-- Safe to run multiple times. The frontend uses SELECT * / graceful fallbacks,
-- so the app works with or without this migration.
-- =============================================================================

-- 1) Editable About fields on public.profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS work text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS current_city text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS relationship_status text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS website text;

-- 2) Custom named photo albums (Profile Photos / Cover Photos are derived from
--    profile + profile-picture/cover updates; these tables power Custom Albums)
CREATE TABLE IF NOT EXISTS public.vy_profile_albums (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.vy_profile_album_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id uuid NOT NULL REFERENCES public.vy_profile_albums(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  media_url text NOT NULL,
  caption text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vy_profile_albums_user_idx ON public.vy_profile_albums(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS vy_profile_album_photos_album_idx ON public.vy_profile_album_photos(album_id, created_at DESC);

ALTER TABLE public.vy_profile_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vy_profile_album_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vy_profile_albums_select_all_v55 ON public.vy_profile_albums;
CREATE POLICY vy_profile_albums_select_all_v55 ON public.vy_profile_albums
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS vy_profile_albums_insert_self_v55 ON public.vy_profile_albums;
CREATE POLICY vy_profile_albums_insert_self_v55 ON public.vy_profile_albums
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS vy_profile_albums_delete_self_v55 ON public.vy_profile_albums;
CREATE POLICY vy_profile_albums_delete_self_v55 ON public.vy_profile_albums
  FOR DELETE TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS vy_profile_album_photos_select_all_v55 ON public.vy_profile_album_photos;
CREATE POLICY vy_profile_album_photos_select_all_v55 ON public.vy_profile_album_photos
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS vy_profile_album_photos_insert_self_v55 ON public.vy_profile_album_photos;
CREATE POLICY vy_profile_album_photos_insert_self_v55 ON public.vy_profile_album_photos
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS vy_profile_album_photos_delete_self_v55 ON public.vy_profile_album_photos;
CREATE POLICY vy_profile_album_photos_delete_self_v55 ON public.vy_profile_album_photos
  FOR DELETE TO authenticated USING (user_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON public.vy_profile_albums TO authenticated;
GRANT SELECT ON public.vy_profile_albums TO anon;
GRANT SELECT, INSERT, DELETE ON public.vy_profile_album_photos TO authenticated;
GRANT SELECT ON public.vy_profile_album_photos TO anon;
