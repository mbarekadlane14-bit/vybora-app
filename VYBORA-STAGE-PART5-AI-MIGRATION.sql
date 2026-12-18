-- ============================================================
-- VYBORA STAGE — PART 5 MIGRATION: STAGE AI (ADDITIVE, IDEMPOTENT)
-- Personalized AI representative per Stage: settings, personality,
-- knowledge library, fixed auto-replies, conversations, messages,
-- mandatory AI signature enforcement, usage analytics, RLS.
--
-- SAFE: no drops of existing tables, no deletes of existing data,
-- no changes to personal messaging tables. Re-runnable.
-- Requires: VYBORA-STAGE-PART2/3 already applied (vy_stages,
-- vy_stage_members, vy_stage_followers, vy_stage_settings).
-- Dollar quoting: $$ for DO blocks, $fn$ for function bodies.
-- ============================================================

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pgcrypto;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'pgcrypto not created (insufficient privilege); gen_random_uuid may already exist.';
END $$;

-- ------------------------------------------------------------
-- 0) Helpers (self-contained, additive)
-- ------------------------------------------------------------

-- Owner or administrator (configuration authority). Analysts/editors
-- can read AI settings through vy_stage_can_manage but cannot change them.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='vy_stages') THEN
    CREATE OR REPLACE FUNCTION public.vy_stage_can_administer(p_stage_id uuid, p_user_id uuid DEFAULT auth.uid())
    RETURNS boolean
    LANGUAGE sql
    STABLE
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
      SELECT EXISTS (
               SELECT 1 FROM public.vy_stages s
               WHERE s.id = p_stage_id AND s.owner_user_id = p_user_id
             )
          OR EXISTS (
               SELECT 1 FROM public.vy_stage_members m
               WHERE m.stage_id = p_stage_id
                 AND m.user_id = p_user_id
                 AND m.status = 'active'
                 AND m.role IN ('owner','administrator')
             );
    $fn$;
    REVOKE ALL ON FUNCTION public.vy_stage_can_administer(uuid, uuid) FROM public, anon;
    GRANT EXECUTE ON FUNCTION public.vy_stage_can_administer(uuid, uuid) TO authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'vy_stage_can_administer skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 1) Stage AI settings (one row per stage)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public.stage_ai_settings (
      stage_id uuid PRIMARY KEY REFERENCES public.vy_stages(id) ON DELETE CASCADE,
      enabled boolean NOT NULL DEFAULT false,
      response_mode text NOT NULL DEFAULT 'fixed',
      auto_reply_enabled boolean NOT NULL DEFAULT true,
      assistant_name text,
      personality_preset text NOT NULL DEFAULT 'friendly',
      custom_personality text,
      owner_bio text,
      speaking_style text,
      extra_instructions text,
      response_length text NOT NULL DEFAULT 'medium',
      preferred_language text NOT NULL DEFAULT 'auto',
      formality text NOT NULL DEFAULT 'natural',
      emoji_usage text NOT NULL DEFAULT 'minimal',
      tone text,
      greeting_enabled boolean NOT NULL DEFAULT true,
      greeting_message text,
      fallback_message text,
      allowed_topics text,
      prohibited_topics text,
      visitor_access text NOT NULL DEFAULT 'followers',
      retention_days integer NOT NULL DEFAULT 90,
      context_messages integer NOT NULL DEFAULT 12,
      max_reply_chars integer NOT NULL DEFAULT 1200,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT stage_ai_settings_mode_chk CHECK (response_mode IN ('fixed','personalized','advanced')),
      CONSTRAINT stage_ai_settings_preset_chk CHECK (personality_preset IN ('firm','playful','friendly','formal','professional','custom')),
      CONSTRAINT stage_ai_settings_length_chk CHECK (response_length IN ('concise','medium','detailed')),
      CONSTRAINT stage_ai_settings_access_chk CHECK (visitor_access IN ('public','followers','none')),
      CONSTRAINT stage_ai_settings_retention_chk CHECK (retention_days BETWEEN 1 AND 3650),
      CONSTRAINT stage_ai_settings_context_chk CHECK (context_messages BETWEEN 4 AND 30),
      CONSTRAINT stage_ai_settings_reply_len_chk CHECK (max_reply_chars BETWEEN 120 AND 4000)
    );
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_settings create skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_settings') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT false;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS response_mode text NOT NULL DEFAULT 'fixed';
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS auto_reply_enabled boolean NOT NULL DEFAULT true;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS assistant_name text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS personality_preset text NOT NULL DEFAULT 'friendly';
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS custom_personality text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS owner_bio text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS speaking_style text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS extra_instructions text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS response_length text NOT NULL DEFAULT 'medium';
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS preferred_language text NOT NULL DEFAULT 'auto';
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS formality text NOT NULL DEFAULT 'natural';
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS emoji_usage text NOT NULL DEFAULT 'minimal';
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS tone text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS greeting_enabled boolean NOT NULL DEFAULT true;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS greeting_message text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS fallback_message text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS allowed_topics text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS prohibited_topics text;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS visitor_access text NOT NULL DEFAULT 'followers';
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS retention_days integer NOT NULL DEFAULT 90;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS context_messages integer NOT NULL DEFAULT 12;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS max_reply_chars integer NOT NULL DEFAULT 1200;
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
    ALTER TABLE public.stage_ai_settings ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_settings columns skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 2) Stage knowledge library
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public.stage_ai_knowledge (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
      category text NOT NULL DEFAULT 'general',
      title text,
      content text NOT NULL,
      language text NOT NULL DEFAULT 'auto',
      is_active boolean NOT NULL DEFAULT true,
      sort_order integer NOT NULL DEFAULT 0,
      created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT stage_ai_knowledge_len_chk CHECK (char_length(content) BETWEEN 1 AND 8000)
    );
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_knowledge create skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_knowledge') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_knowledge ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general';
    ALTER TABLE public.stage_ai_knowledge ADD COLUMN IF NOT EXISTS title text;
    ALTER TABLE public.stage_ai_knowledge ADD COLUMN IF NOT EXISTS content text;
    ALTER TABLE public.stage_ai_knowledge ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'auto';
    ALTER TABLE public.stage_ai_knowledge ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
    ALTER TABLE public.stage_ai_knowledge ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;
    ALTER TABLE public.stage_ai_knowledge ADD COLUMN IF NOT EXISTS created_by uuid;
    ALTER TABLE public.stage_ai_knowledge ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
    ALTER TABLE public.stage_ai_knowledge ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_knowledge columns skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 3) Fixed automatic reply rules
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public.stage_ai_auto_replies (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
      question text,
      answer text NOT NULL,
      keywords text[] NOT NULL DEFAULT '{}'::text[],
      match_mode text NOT NULL DEFAULT 'keywords',
      priority integer NOT NULL DEFAULT 0,
      is_enabled boolean NOT NULL DEFAULT true,
      is_fallback boolean NOT NULL DEFAULT false,
      language text NOT NULL DEFAULT 'auto',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT stage_ai_auto_replies_mode_chk CHECK (match_mode IN ('keywords','exact','contains')),
      CONSTRAINT stage_ai_auto_replies_answer_len_chk CHECK (char_length(answer) BETWEEN 1 AND 4000)
    );
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_auto_replies create skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_auto_replies') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS question text;
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS answer text;
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS keywords text[] NOT NULL DEFAULT '{}'::text[];
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS match_mode text NOT NULL DEFAULT 'keywords';
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS priority integer NOT NULL DEFAULT 0;
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS is_enabled boolean NOT NULL DEFAULT true;
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS is_fallback boolean NOT NULL DEFAULT false;
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'auto';
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
    ALTER TABLE public.stage_ai_auto_replies ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_auto_replies columns skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 4) AI conversations (Stage <-> visitor, isolated)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public.stage_ai_conversations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
      visitor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      control_mode text NOT NULL DEFAULT 'ai',
      ai_paused boolean NOT NULL DEFAULT false,
      controlled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
      assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
      status text NOT NULL DEFAULT 'open',
      visitor_last_seen timestamptz,
      owner_last_seen timestamptz,
      last_message_at timestamptz,
      last_message_preview text,
      last_message_role text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT stage_ai_conversations_control_chk CHECK (control_mode IN ('ai','human')),
      CONSTRAINT stage_ai_conversations_status_chk CHECK (status IN ('open','handled','archived')),
      CONSTRAINT stage_ai_conversations_unique UNIQUE (stage_id, visitor_id)
    );
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_conversations create skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS control_mode text NOT NULL DEFAULT 'ai';
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS ai_paused boolean NOT NULL DEFAULT false;
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS controlled_by uuid;
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS assigned_to uuid;
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open';
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS visitor_last_seen timestamptz;
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS owner_last_seen timestamptz;
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS last_message_at timestamptz;
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS last_message_preview text;
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS last_message_role text;
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
    ALTER TABLE public.stage_ai_conversations ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'stage_ai_conversations_unique' AND conrelid = 'public.stage_ai_conversations'::regclass) THEN
        ALTER TABLE public.stage_ai_conversations ADD CONSTRAINT stage_ai_conversations_unique UNIQUE (stage_id, visitor_id);
      END IF;
    EXCEPTION WHEN others THEN
      RAISE NOTICE 'stage_ai_conversations unique skipped: %', SQLERRM;
    END;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_conversations columns skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 5) AI messages (Stage-scoped; personal messages untouched)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public.stage_ai_messages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      conversation_id uuid NOT NULL REFERENCES public.stage_ai_conversations(id) ON DELETE CASCADE,
      stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
      visitor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
      sender_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
      role text NOT NULL,
      content text NOT NULL,
      is_ai_generated boolean NOT NULL DEFAULT false,
      ai_signature text,
      response_mode text,
      language text,
      client_message_id text,
      metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT stage_ai_messages_role_chk CHECK (role IN ('visitor','assistant','owner','system')),
      CONSTRAINT stage_ai_messages_content_len_chk CHECK (char_length(content) BETWEEN 1 AND 4000),
      CONSTRAINT stage_ai_messages_ai_meta_chk CHECK (
        (role = 'assistant' AND is_ai_generated = true AND ai_signature = 'VYBORA AI')
        OR (role <> 'assistant' AND is_ai_generated = false AND ai_signature IS NULL)
      )
    );
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_messages create skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_messages') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS conversation_id uuid;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS stage_id uuid;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS visitor_id uuid;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS sender_user_id uuid;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS role text;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS content text;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS is_ai_generated boolean NOT NULL DEFAULT false;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS ai_signature text;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS response_mode text;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS language text;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS client_message_id text;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE public.stage_ai_messages ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'stage_ai_messages_ai_meta_chk' AND conrelid = 'public.stage_ai_messages'::regclass) THEN
        ALTER TABLE public.stage_ai_messages
          ADD CONSTRAINT stage_ai_messages_ai_meta_chk CHECK (
            (role = 'assistant' AND is_ai_generated = true AND ai_signature = 'VYBORA AI')
            OR (role <> 'assistant' AND is_ai_generated = false AND ai_signature IS NULL)
          );
      END IF;
    EXCEPTION WHEN others THEN
      RAISE NOTICE 'stage_ai_messages ai meta constraint skipped: %', SQLERRM;
    END;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_messages columns skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 6) Usage records (real analytics only)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.vy_stages') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public.stage_ai_usage (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      stage_id uuid NOT NULL REFERENCES public.vy_stages(id) ON DELETE CASCADE,
      conversation_id uuid,
      message_id uuid,
      mode text,
      model text,
      prompt_tokens integer,
      completion_tokens integer,
      total_tokens integer,
      latency_ms integer,
      success boolean NOT NULL DEFAULT true,
      error_code text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_usage create skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_usage') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS stage_id uuid;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS conversation_id uuid;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS message_id uuid;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS mode text;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS model text;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS prompt_tokens integer;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS completion_tokens integer;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS total_tokens integer;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS latency_ms integer;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS success boolean NOT NULL DEFAULT true;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS error_code text;
    ALTER TABLE public.stage_ai_usage ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_usage columns skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 7) Indexes
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_knowledge') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS stage_ai_knowledge_stage_idx ON public.stage_ai_knowledge(stage_id, category, sort_order, created_at DESC);
  END IF;
  IF to_regclass('public.stage_ai_auto_replies') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS stage_ai_auto_replies_stage_idx ON public.stage_ai_auto_replies(stage_id, is_enabled, priority DESC);
  END IF;
  IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS stage_ai_conversations_stage_idx ON public.stage_ai_conversations(stage_id, last_message_at DESC NULLS LAST);
    CREATE INDEX IF NOT EXISTS stage_ai_conversations_visitor_idx ON public.stage_ai_conversations(visitor_id, updated_at DESC);
  END IF;
  IF to_regclass('public.stage_ai_messages') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS stage_ai_messages_conv_idx ON public.stage_ai_messages(conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS stage_ai_messages_stage_idx ON public.stage_ai_messages(stage_id, created_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS stage_ai_messages_client_uq ON public.stage_ai_messages(conversation_id, client_message_id) WHERE client_message_id IS NOT NULL;
  END IF;
  IF to_regclass('public.stage_ai_usage') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS stage_ai_usage_stage_idx ON public.stage_ai_usage(stage_id, created_at DESC);
  END IF;
END $$;

-- ------------------------------------------------------------
-- 8) updated_at triggers (reuse vy_set_updated_at from PART 2)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.vy_set_updated_at()') IS NOT NULL THEN
    IF to_regclass('public.stage_ai_settings') IS NOT NULL THEN
      DROP TRIGGER IF EXISTS trg_stage_ai_settings_updated_at ON public.stage_ai_settings;
      CREATE TRIGGER trg_stage_ai_settings_updated_at BEFORE UPDATE ON public.stage_ai_settings
      FOR EACH ROW EXECUTE FUNCTION public.vy_set_updated_at();
    END IF;
    IF to_regclass('public.stage_ai_knowledge') IS NOT NULL THEN
      DROP TRIGGER IF EXISTS trg_stage_ai_knowledge_updated_at ON public.stage_ai_knowledge;
      CREATE TRIGGER trg_stage_ai_knowledge_updated_at BEFORE UPDATE ON public.stage_ai_knowledge
      FOR EACH ROW EXECUTE FUNCTION public.vy_set_updated_at();
    END IF;
    IF to_regclass('public.stage_ai_auto_replies') IS NOT NULL THEN
      DROP TRIGGER IF EXISTS trg_stage_ai_auto_replies_updated_at ON public.stage_ai_auto_replies;
      CREATE TRIGGER trg_stage_ai_auto_replies_updated_at BEFORE UPDATE ON public.stage_ai_auto_replies
      FOR EACH ROW EXECUTE FUNCTION public.vy_set_updated_at();
    END IF;
    IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
      DROP TRIGGER IF EXISTS trg_stage_ai_conversations_updated_at ON public.stage_ai_conversations;
      CREATE TRIGGER trg_stage_ai_conversations_updated_at BEFORE UPDATE ON public.stage_ai_conversations
      FOR EACH ROW EXECUTE FUNCTION public.vy_set_updated_at();
    END IF;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage AI updated_at triggers skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 9) Message integrity guard
--    - AI metadata is immutable and can only be created by the
--      service role (server endpoint), never by browsers.
--    - AI replies are rejected atomically if the owner took over.
--    - Visitor identity is bound to the conversation.
--    - Simple per-conversation rate limit.
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_messages') IS NOT NULL AND to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.stage_ai_messages_guard()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    DECLARE
      v_conv public.stage_ai_conversations;
      v_jwt_role text;
      v_recent integer;
    BEGIN
      IF TG_OP = 'UPDATE' THEN
        IF NEW.is_ai_generated IS DISTINCT FROM OLD.is_ai_generated
           OR NEW.ai_signature IS DISTINCT FROM OLD.ai_signature
           OR NEW.role IS DISTINCT FROM OLD.role
           OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
           OR NEW.stage_id IS DISTINCT FROM OLD.stage_id
           OR NEW.visitor_id IS DISTINCT FROM OLD.visitor_id
           OR NEW.sender_user_id IS DISTINCT FROM OLD.sender_user_id THEN
          RAISE EXCEPTION 'AI message identity and signature are immutable';
        END IF;
        RETURN NEW;
      END IF;

      SELECT * INTO v_conv FROM public.stage_ai_conversations WHERE id = NEW.conversation_id FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'conversation not found';
      END IF;
      IF v_conv.stage_id IS DISTINCT FROM NEW.stage_id THEN
        RAISE EXCEPTION 'stage mismatch for conversation';
      END IF;

      IF NEW.role = 'assistant' THEN
        v_jwt_role := coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb->>'role';
        IF v_jwt_role IS DISTINCT FROM 'service_role' THEN
          RAISE EXCEPTION 'AI messages can only be created by the VYBORA AI service';
        END IF;
        IF v_conv.ai_paused OR v_conv.control_mode = 'human' THEN
          RAISE EXCEPTION 'AI is paused for this conversation';
        END IF;
        NEW.visitor_id := v_conv.visitor_id;
        NEW.sender_user_id := NULL;
        NEW.is_ai_generated := true;
        NEW.ai_signature := 'VYBORA AI';
      ELSIF NEW.role = 'visitor' THEN
        IF NEW.visitor_id IS DISTINCT FROM v_conv.visitor_id
           OR NEW.sender_user_id IS DISTINCT FROM v_conv.visitor_id THEN
          RAISE EXCEPTION 'visitor identity mismatch';
        END IF;
        NEW.is_ai_generated := false;
        NEW.ai_signature := NULL;
        SELECT count(*) INTO v_recent
          FROM public.stage_ai_messages
         WHERE conversation_id = NEW.conversation_id
           AND role = 'visitor'
           AND created_at > now() - interval '1 minute';
        IF v_recent >= 12 THEN
          RAISE EXCEPTION 'Too many messages. Please wait a moment.';
        END IF;
      ELSE
        NEW.is_ai_generated := false;
        NEW.ai_signature := NULL;
        IF NEW.role = 'owner' THEN
          NEW.visitor_id := v_conv.visitor_id;
          IF NOT public.vy_stage_can_manage(NEW.stage_id, auth.uid()) THEN
            RAISE EXCEPTION 'not authorized to reply for this stage';
          END IF;
        END IF;
      END IF;
      RETURN NEW;
    END $fn$;

    DROP TRIGGER IF EXISTS trg_stage_ai_messages_guard ON public.stage_ai_messages;
    CREATE TRIGGER trg_stage_ai_messages_guard BEFORE INSERT OR UPDATE ON public.stage_ai_messages
    FOR EACH ROW EXECUTE FUNCTION public.stage_ai_messages_guard();

    REVOKE ALL ON FUNCTION public.stage_ai_messages_guard() FROM public, anon, authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage AI message guard skipped: %', SQLERRM;
END $$;

-- Keep conversation summary fields in sync with real messages.
DO $$
BEGIN
  IF to_regclass('public.stage_ai_messages') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.stage_ai_touch_conversation()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    BEGIN
      UPDATE public.stage_ai_conversations
         SET last_message_at = NEW.created_at,
             last_message_preview = left(NEW.content, 140),
             last_message_role = NEW.role,
             updated_at = now()
       WHERE id = NEW.conversation_id;
      RETURN NEW;
    END $fn$;

    DROP TRIGGER IF EXISTS trg_stage_ai_touch_conversation ON public.stage_ai_messages;
    CREATE TRIGGER trg_stage_ai_touch_conversation AFTER INSERT ON public.stage_ai_messages
    FOR EACH ROW EXECUTE FUNCTION public.stage_ai_touch_conversation();

    REVOKE ALL ON FUNCTION public.stage_ai_touch_conversation() FROM public, anon, authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage AI conversation touch trigger skipped: %', SQLERRM;
END $$;

-- Notify the Stage owner of new visitor messages through the existing
-- notifications helper (only if PART 4 is applied). De-duplicated by PART 4.
DO $$
BEGIN
  IF to_regclass('public.stage_ai_messages') IS NOT NULL
     AND to_regprocedure('public.vy_stage_notify(uuid,uuid,uuid,text,text,jsonb)') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.stage_ai_notify_visitor_message()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    DECLARE
      v_owner uuid;
    BEGIN
      IF NEW.role <> 'visitor' THEN RETURN NEW; END IF;
      SELECT owner_user_id INTO v_owner FROM public.vy_stages WHERE id = NEW.stage_id;
      PERFORM public.vy_stage_notify(
        NEW.stage_id, v_owner, NEW.visitor_id, 'stage_ai_message',
        'New visitor message on your Stage AI',
        jsonb_build_object('conversation_id', NEW.conversation_id, 'message_id', NEW.id)
      );
      RETURN NEW;
    END $fn$;

    DROP TRIGGER IF EXISTS trg_stage_ai_notify_visitor_message ON public.stage_ai_messages;
    CREATE TRIGGER trg_stage_ai_notify_visitor_message AFTER INSERT ON public.stage_ai_messages
    FOR EACH ROW EXECUTE FUNCTION public.stage_ai_notify_visitor_message();

    REVOKE ALL ON FUNCTION public.stage_ai_notify_visitor_message() FROM public, anon, authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage AI notification trigger skipped: %', SQLERRM;
END $$;

-- Conversation identity is immutable; assignees must belong to the stage team.
DO $$
BEGIN
  IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.stage_ai_conversations_guard()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    BEGIN
      IF NEW.stage_id IS DISTINCT FROM OLD.stage_id OR NEW.visitor_id IS DISTINCT FROM OLD.visitor_id THEN
        RAISE EXCEPTION 'conversation identity cannot be changed';
      END IF;
      IF NEW.assigned_to IS NOT NULL AND NOT public.vy_stage_can_manage(NEW.stage_id, NEW.assigned_to) THEN
        RAISE EXCEPTION 'assignee must be a member of this stage';
      END IF;
      IF NEW.controlled_by IS NOT NULL AND NOT public.vy_stage_can_manage(NEW.stage_id, NEW.controlled_by) THEN
        RAISE EXCEPTION 'controller must be a member of this stage';
      END IF;
      RETURN NEW;
    END $fn$;

    DROP TRIGGER IF EXISTS trg_stage_ai_conversations_guard ON public.stage_ai_conversations;
    CREATE TRIGGER trg_stage_ai_conversations_guard BEFORE UPDATE ON public.stage_ai_conversations
    FOR EACH ROW EXECUTE FUNCTION public.stage_ai_conversations_guard();

    REVOKE ALL ON FUNCTION public.stage_ai_conversations_guard() FROM public, anon, authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage AI conversation guard skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 10) Row Level Security
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_settings') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_settings ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS stage_ai_settings_select ON public.stage_ai_settings;
    CREATE POLICY stage_ai_settings_select ON public.stage_ai_settings FOR SELECT TO authenticated
      USING (public.vy_stage_can_manage(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_settings_insert ON public.stage_ai_settings;
    CREATE POLICY stage_ai_settings_insert ON public.stage_ai_settings FOR INSERT TO authenticated
      WITH CHECK (public.vy_stage_can_administer(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_settings_update ON public.stage_ai_settings;
    CREATE POLICY stage_ai_settings_update ON public.stage_ai_settings FOR UPDATE TO authenticated
      USING (public.vy_stage_can_administer(stage_id, auth.uid()))
      WITH CHECK (public.vy_stage_can_administer(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_settings_delete ON public.stage_ai_settings;
    CREATE POLICY stage_ai_settings_delete ON public.stage_ai_settings FOR DELETE TO authenticated
      USING (public.vy_stage_can_administer(stage_id, auth.uid()));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_settings RLS skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_knowledge') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_knowledge ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS stage_ai_knowledge_select ON public.stage_ai_knowledge;
    CREATE POLICY stage_ai_knowledge_select ON public.stage_ai_knowledge FOR SELECT TO authenticated
      USING (public.vy_stage_can_manage(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_knowledge_insert ON public.stage_ai_knowledge;
    CREATE POLICY stage_ai_knowledge_insert ON public.stage_ai_knowledge FOR INSERT TO authenticated
      WITH CHECK (public.vy_stage_can_administer(stage_id, auth.uid()) AND created_by = auth.uid());
    DROP POLICY IF EXISTS stage_ai_knowledge_update ON public.stage_ai_knowledge;
    CREATE POLICY stage_ai_knowledge_update ON public.stage_ai_knowledge FOR UPDATE TO authenticated
      USING (public.vy_stage_can_administer(stage_id, auth.uid()))
      WITH CHECK (public.vy_stage_can_administer(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_knowledge_delete ON public.stage_ai_knowledge;
    CREATE POLICY stage_ai_knowledge_delete ON public.stage_ai_knowledge FOR DELETE TO authenticated
      USING (public.vy_stage_can_administer(stage_id, auth.uid()));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_knowledge RLS skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_auto_replies') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_auto_replies ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS stage_ai_auto_replies_select ON public.stage_ai_auto_replies;
    CREATE POLICY stage_ai_auto_replies_select ON public.stage_ai_auto_replies FOR SELECT TO authenticated
      USING (public.vy_stage_can_manage(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_auto_replies_insert ON public.stage_ai_auto_replies;
    CREATE POLICY stage_ai_auto_replies_insert ON public.stage_ai_auto_replies FOR INSERT TO authenticated
      WITH CHECK (public.vy_stage_can_administer(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_auto_replies_update ON public.stage_ai_auto_replies;
    CREATE POLICY stage_ai_auto_replies_update ON public.stage_ai_auto_replies FOR UPDATE TO authenticated
      USING (public.vy_stage_can_administer(stage_id, auth.uid()))
      WITH CHECK (public.vy_stage_can_administer(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_auto_replies_delete ON public.stage_ai_auto_replies;
    CREATE POLICY stage_ai_auto_replies_delete ON public.stage_ai_auto_replies FOR DELETE TO authenticated
      USING (public.vy_stage_can_administer(stage_id, auth.uid()));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_auto_replies RLS skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_conversations ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS stage_ai_conversations_select ON public.stage_ai_conversations;
    CREATE POLICY stage_ai_conversations_select ON public.stage_ai_conversations FOR SELECT TO authenticated
      USING (visitor_id = auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_conversations_update ON public.stage_ai_conversations;
    CREATE POLICY stage_ai_conversations_update ON public.stage_ai_conversations FOR UPDATE TO authenticated
      USING (public.vy_stage_can_manage(stage_id, auth.uid()))
      WITH CHECK (public.vy_stage_can_manage(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_conversations_delete ON public.stage_ai_conversations;
    CREATE POLICY stage_ai_conversations_delete ON public.stage_ai_conversations FOR DELETE TO authenticated
      USING (public.vy_stage_can_manage(stage_id, auth.uid()));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_conversations RLS skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_messages') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_messages ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS stage_ai_messages_select ON public.stage_ai_messages;
    CREATE POLICY stage_ai_messages_select ON public.stage_ai_messages FOR SELECT TO authenticated
      USING (visitor_id = auth.uid() OR public.vy_stage_can_manage(stage_id, auth.uid()));
    DROP POLICY IF EXISTS stage_ai_messages_insert ON public.stage_ai_messages;
    CREATE POLICY stage_ai_messages_insert ON public.stage_ai_messages FOR INSERT TO authenticated
      WITH CHECK (
        (
          role = 'visitor'
          AND visitor_id = auth.uid()
          AND sender_user_id = auth.uid()
          AND is_ai_generated = false
          AND ai_signature IS NULL
          AND EXISTS (
            SELECT 1 FROM public.stage_ai_conversations c
            WHERE c.id = stage_ai_messages.conversation_id
              AND c.stage_id = stage_ai_messages.stage_id
              AND c.visitor_id = auth.uid()
          )
        )
        OR (
          role = 'owner'
          AND is_ai_generated = false
          AND ai_signature IS NULL
          AND public.vy_stage_can_manage(stage_id, auth.uid())
          AND EXISTS (
            SELECT 1 FROM public.stage_ai_conversations c
            WHERE c.id = stage_ai_messages.conversation_id
              AND c.stage_id = stage_ai_messages.stage_id
          )
        )
      );
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_messages RLS skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.stage_ai_usage') IS NOT NULL THEN
    ALTER TABLE public.stage_ai_usage ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS stage_ai_usage_select ON public.stage_ai_usage;
    CREATE POLICY stage_ai_usage_select ON public.stage_ai_usage FOR SELECT TO authenticated
      USING (public.vy_stage_can_manage(stage_id, auth.uid()));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage_ai_usage RLS skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 11) Grants (RLS still applies to authenticated)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_settings') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.stage_ai_settings FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.stage_ai_settings TO authenticated;
    GRANT ALL ON TABLE public.stage_ai_settings TO service_role;
  END IF;
  IF to_regclass('public.stage_ai_knowledge') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.stage_ai_knowledge FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.stage_ai_knowledge TO authenticated;
    GRANT ALL ON TABLE public.stage_ai_knowledge TO service_role;
  END IF;
  IF to_regclass('public.stage_ai_auto_replies') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.stage_ai_auto_replies FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.stage_ai_auto_replies TO authenticated;
    GRANT ALL ON TABLE public.stage_ai_auto_replies TO service_role;
  END IF;
  IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.stage_ai_conversations FROM anon;
    GRANT SELECT, UPDATE, DELETE ON TABLE public.stage_ai_conversations TO authenticated;
    GRANT ALL ON TABLE public.stage_ai_conversations TO service_role;
  END IF;
  IF to_regclass('public.stage_ai_messages') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.stage_ai_messages FROM anon;
    GRANT SELECT, INSERT ON TABLE public.stage_ai_messages TO authenticated;
    GRANT ALL ON TABLE public.stage_ai_messages TO service_role;
  END IF;
  IF to_regclass('public.stage_ai_usage') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.stage_ai_usage FROM anon;
    GRANT SELECT ON TABLE public.stage_ai_usage TO authenticated;
    GRANT ALL ON TABLE public.stage_ai_usage TO service_role;
  END IF;
  IF to_regclass('public.stage_ai_usage_id_seq') IS NOT NULL THEN
    GRANT USAGE, SELECT ON SEQUENCE public.stage_ai_usage_id_seq TO service_role;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'stage AI grants skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 12) RPC: public assistant info (no private configuration leaked)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_settings') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vybora_stage_ai_public_info(p_stage_id uuid)
    RETURNS jsonb
    LANGUAGE plpgsql
    STABLE
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    DECLARE
      v_uid uuid := auth.uid();
      v_stage public.vy_stages;
      v_set public.stage_ai_settings;
      v_follower boolean := false;
      v_can_chat boolean := false;
      v_reason text := NULL;
    BEGIN
      SELECT * INTO v_stage FROM public.vy_stages WHERE id = p_stage_id AND status = 'active';
      IF NOT FOUND THEN
        RETURN jsonb_build_object('available', false, 'can_chat', false, 'reason', 'stage_unavailable');
      END IF;
      SELECT * INTO v_set FROM public.stage_ai_settings WHERE stage_id = p_stage_id;
      IF v_set.stage_id IS NULL OR NOT v_set.enabled THEN
        RETURN jsonb_build_object('available', false, 'can_chat', false, 'reason', 'disabled',
          'stage', jsonb_build_object('id', v_stage.id, 'name', v_stage.name, 'handle', v_stage.handle, 'avatar_url', v_stage.avatar_url));
      END IF;
      IF v_uid IS NOT NULL THEN
        SELECT EXISTS (
          SELECT 1 FROM public.vy_stage_followers f
          WHERE f.stage_id = p_stage_id AND f.user_id = v_uid AND f.status = 'active'
        ) INTO v_follower;
      END IF;
      IF v_uid IS NULL THEN
        v_reason := 'login_required';
      ELSIF public.vy_stage_can_manage(p_stage_id, v_uid) THEN
        v_can_chat := true;
      ELSIF v_set.visitor_access = 'none' THEN
        v_reason := 'visitors_disabled';
      ELSIF v_stage.visibility = 'private' AND NOT v_follower THEN
        v_reason := 'private_stage';
      ELSIF v_set.visitor_access = 'followers' AND NOT v_follower THEN
        v_reason := 'followers_only';
      ELSE
        v_can_chat := true;
      END IF;
      RETURN jsonb_build_object(
        'available', true,
        'can_chat', v_can_chat,
        'reason', v_reason,
        'assistant_name', coalesce(nullif(v_set.assistant_name, ''), v_stage.name || ' AI'),
        'greeting', CASE WHEN v_set.greeting_enabled THEN v_set.greeting_message ELSE NULL END,
        'response_mode', v_set.response_mode,
        'visitor_access', v_set.visitor_access,
        'stage', jsonb_build_object('id', v_stage.id, 'name', v_stage.name, 'handle', v_stage.handle, 'avatar_url', v_stage.avatar_url)
      );
    END $fn$;
    REVOKE ALL ON FUNCTION public.vybora_stage_ai_public_info(uuid) FROM public, anon;
    GRANT EXECUTE ON FUNCTION public.vybora_stage_ai_public_info(uuid) TO authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'public_info RPC skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 13) RPC: open (or reuse) the visitor's conversation
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vybora_stage_ai_open_conversation(p_stage_id uuid)
    RETURNS jsonb
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    DECLARE
      v_uid uuid := auth.uid();
      v_stage public.vy_stages;
      v_set public.stage_ai_settings;
      v_conv public.stage_ai_conversations;
      v_follower boolean := false;
    BEGIN
      IF v_uid IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
      SELECT * INTO v_stage FROM public.vy_stages WHERE id = p_stage_id AND status = 'active';
      IF NOT FOUND THEN RAISE EXCEPTION 'stage unavailable'; END IF;
      SELECT * INTO v_set FROM public.stage_ai_settings WHERE stage_id = p_stage_id;
      IF NOT public.vy_stage_can_manage(p_stage_id, v_uid) THEN
        IF v_set.stage_id IS NULL OR NOT v_set.enabled THEN RAISE EXCEPTION 'AI assistant is not enabled'; END IF;
        IF v_set.visitor_access = 'none' THEN RAISE EXCEPTION 'visitors cannot chat with this stage'; END IF;
        SELECT EXISTS (
          SELECT 1 FROM public.vy_stage_followers f
          WHERE f.stage_id = p_stage_id AND f.user_id = v_uid AND f.status = 'active'
        ) INTO v_follower;
        IF v_stage.visibility = 'private' AND NOT v_follower THEN RAISE EXCEPTION 'stage is private'; END IF;
        IF v_set.visitor_access = 'followers' AND NOT v_follower THEN RAISE EXCEPTION 'follow the stage to chat'; END IF;
      END IF;
      SELECT * INTO v_conv FROM public.stage_ai_conversations
       WHERE stage_id = p_stage_id AND visitor_id = v_uid FOR UPDATE;
      IF FOUND THEN
        UPDATE public.stage_ai_conversations
           SET visitor_last_seen = now(),
               status = CASE WHEN status = 'archived' THEN 'open' ELSE status END,
               updated_at = now()
         WHERE id = v_conv.id
         RETURNING * INTO v_conv;
      ELSE
        BEGIN
          INSERT INTO public.stage_ai_conversations(stage_id, visitor_id, visitor_last_seen, status)
          VALUES (p_stage_id, v_uid, now(), 'open')
          RETURNING * INTO v_conv;
        EXCEPTION WHEN unique_violation THEN
          SELECT * INTO v_conv FROM public.stage_ai_conversations
           WHERE stage_id = p_stage_id AND visitor_id = v_uid;
        END;
      END IF;
      RETURN jsonb_build_object(
        'conversation_id', v_conv.id,
        'ai_paused', v_conv.ai_paused,
        'control_mode', v_conv.control_mode,
        'status', v_conv.status
      );
    END $fn$;
    REVOKE ALL ON FUNCTION public.vybora_stage_ai_open_conversation(uuid) FROM public, anon;
    GRANT EXECUTE ON FUNCTION public.vybora_stage_ai_open_conversation(uuid) TO authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'open_conversation RPC skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 14) RPC: visitor presence heartbeat
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vybora_stage_ai_touch(p_conversation_id uuid)
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    BEGIN
      UPDATE public.stage_ai_conversations
         SET visitor_last_seen = now()
       WHERE id = p_conversation_id AND visitor_id = auth.uid();
    END $fn$;
    REVOKE ALL ON FUNCTION public.vybora_stage_ai_touch(uuid) FROM public, anon;
    GRANT EXECUTE ON FUNCTION public.vybora_stage_ai_touch(uuid) TO authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'touch RPC skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 15) RPC: real analytics for the stage owner (no fabricated data)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_messages') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vybora_stage_ai_analytics(p_stage_id uuid)
    RETURNS jsonb
    LANGUAGE plpgsql
    STABLE
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    DECLARE
      v_res jsonb;
    BEGIN
      IF NOT public.vy_stage_can_manage(p_stage_id, auth.uid()) THEN
        RAISE EXCEPTION 'not authorized';
      END IF;
      SELECT jsonb_build_object(
        'conversations', (SELECT count(*) FROM public.stage_ai_conversations WHERE stage_id = p_stage_id),
        'open_conversations', (SELECT count(*) FROM public.stage_ai_conversations WHERE stage_id = p_stage_id AND status = 'open'),
        'handled_conversations', (SELECT count(*) FROM public.stage_ai_conversations WHERE stage_id = p_stage_id AND status = 'handled'),
        'takeovers', (SELECT count(*) FROM public.stage_ai_conversations WHERE stage_id = p_stage_id AND (ai_paused OR control_mode = 'human')),
        'messages', (SELECT count(*) FROM public.stage_ai_messages WHERE stage_id = p_stage_id),
        'visitor_messages', (SELECT count(*) FROM public.stage_ai_messages WHERE stage_id = p_stage_id AND role = 'visitor'),
        'ai_messages', (SELECT count(*) FROM public.stage_ai_messages WHERE stage_id = p_stage_id AND role = 'assistant'),
        'human_messages', (SELECT count(*) FROM public.stage_ai_messages WHERE stage_id = p_stage_id AND role = 'owner'),
        'unanswered', (
          SELECT count(*) FROM public.stage_ai_messages m
          WHERE m.stage_id = p_stage_id AND m.role = 'visitor'
            AND NOT EXISTS (
              SELECT 1 FROM public.stage_ai_messages a
              WHERE a.conversation_id = m.conversation_id
                AND a.role IN ('assistant','owner')
                AND a.created_at > m.created_at
                AND a.created_at < m.created_at + interval '15 minutes'
            )
        ),
        'top_questions', (
          SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
            SELECT jsonb_build_object('question', content, 'count', count(*)) AS x
            FROM public.stage_ai_messages
            WHERE stage_id = p_stage_id AND role = 'visitor'
            GROUP BY content
            ORDER BY count(*) DESC, max(created_at) DESC
            LIMIT 8
          ) q
        ),
        'unanswered_questions', (
          SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
            SELECT jsonb_build_object('question', content, 'count', count(*)) AS x
            FROM public.stage_ai_messages m
            WHERE m.stage_id = p_stage_id AND m.role = 'visitor'
              AND NOT EXISTS (
                SELECT 1 FROM public.stage_ai_messages a
                WHERE a.conversation_id = m.conversation_id
                  AND a.role IN ('assistant','owner')
                  AND a.created_at > m.created_at
                  AND a.created_at < m.created_at + interval '15 minutes'
              )
            GROUP BY content
            ORDER BY count(*) DESC, max(created_at) DESC
            LIMIT 8
          ) q
        ),
        'usage_records', (SELECT count(*) FROM public.stage_ai_usage WHERE stage_id = p_stage_id),
        'tokens_total', (SELECT coalesce(sum(total_tokens), 0) FROM public.stage_ai_usage WHERE stage_id = p_stage_id),
        'errors_total', (SELECT count(*) FROM public.stage_ai_usage WHERE stage_id = p_stage_id AND success = false),
        'has_cost_data', false,
        'daily', (
          SELECT coalesce(jsonb_agg(jsonb_build_object('day', day, 'count', cnt) ORDER BY day), '[]'::jsonb) FROM (
            SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day, count(*) AS cnt
            FROM public.stage_ai_messages
            WHERE stage_id = p_stage_id AND created_at > now() - interval '14 days'
            GROUP BY date_trunc('day', created_at)
          ) d
        )
      ) INTO v_res;
      RETURN v_res;
    END $fn$;
    REVOKE ALL ON FUNCTION public.vybora_stage_ai_analytics(uuid) FROM public, anon;
    GRANT EXECUTE ON FUNCTION public.vybora_stage_ai_analytics(uuid) TO authenticated;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'analytics RPC skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------
-- 16) Retention cleanup (service role / scheduled job only)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.stage_ai_conversations') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION public.vybora_stage_ai_cleanup_retention()
    RETURNS integer
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    DECLARE
      r record;
      v_total integer := 0;
      v_deleted integer;
    BEGIN
      FOR r IN SELECT stage_id, retention_days FROM public.stage_ai_settings LOOP
        DELETE FROM public.stage_ai_conversations c
         WHERE c.stage_id = r.stage_id
           AND coalesce(c.last_message_at, c.created_at) < now() - make_interval(days => greatest(r.retention_days, 1));
        GET DIAGNOSTICS v_deleted = ROW_COUNT;
        v_total := v_total + v_deleted;
      END LOOP;
      RETURN v_total;
    END $fn$;
    REVOKE ALL ON FUNCTION public.vybora_stage_ai_cleanup_retention() FROM public, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.vybora_stage_ai_cleanup_retention() TO service_role;
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'retention RPC skipped: %', SQLERRM;
END $$;

-- ============================================================
-- END PART 5 MIGRATION
-- ============================================================
