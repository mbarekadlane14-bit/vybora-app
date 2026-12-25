# VYBORA — Stage vs Personal Messaging Identity Separation (V56)
## Final Deliverable

---

## 1. Files inspected / created / modified

### Inspected (root, non-backup)
- `index.html` — asset/script tags, inline bootstrap, `window.VYBORA_BRIDGE=bridge`
- `sw.js` — service-worker cache name and `APP_SHELL`
- `vybora-stage.js` — Stage open/render, stage view bindings, `vyStageMsgBtn` handler
- `vybora-chat-ui.js` — personal chat, `startDirectMessage(uid, nameHint)`, `openChat`
- `vybora-stage-ai.js`, `api/stage-ai.js` — Stage AI (signature `مولّد بواسطة VYBORA AI`)
- `vybora-royal-ui.css`, `vybora-royal-ui.js`, `vybora-stage-live.js` — Royal UI and Live Studio (must be preserved)
- Existing SQL migrations (VYBORA-STAGE-V2-COMPLETE-MIGRATION.sql, VYBORA-PROFILE-DETAILS-V55.sql, etc.)
- `.backups/` — legacy copies (contain the old wrong-redirect fallback; **not loaded** by index.html)

### Created (V56 artifacts, verified complete)
- `VYBORA-STAGE-MESSAGING-SEPARATION-V56.sql` (1234 lines, idempotent, additive, `DO $$ ... END $$;` blocks only, `begin;`/`commit;`)
- `vybora-stage-messaging-v56.js` (~1288 lines) — dedicated Stage inbox UI (conversations, unread, requests, archive, blocked, settings, AI config, human takeover, reactions, forward, bulk select/delete, pin, mute, nickname, background, screenshot, notifications)
- `vybora-stage-messaging-v56.css` (164 lines) — Stage inbox styling (logical/RTL properties, dark slate palette via CSS vars, mobile media query)

### Modified (this pass)
- `index.html`
  - All asset version tags bumped to `?v=56` (CSS links and script tags).
  - Added `<link rel="stylesheet" href="./vybora-stage-messaging-v56.css?v=56">`.
  - Added `<script src="./vybora-stage-messaging-v56.js?v=56"></script>` (after `vybora-stage-ai.js`).
  - Added install hook: `if(window.VYBORA_STAGE_MESSAGING_V56)window.VYBORA_STAGE_MESSAGING_V56.install(bridge);`
- `sw.js`
  - `const CACHE_NAME = 'vybora-shell-v56';`
  - `APP_SHELL` version tags updated to `?v=56`; added `/vybora-stage-messaging-v56.js?v=56` and `/vybora-stage-messaging-v56.css?v=56`.
- `vybora-stage-messaging-v56.js`
  - `loadNotifications()` now also loads stage-targeted notifications (`recipient_identity = 'stage'`, i.e. rows where `recipient_stage_id = me`).
  - "Mark all read" now covers both `recipient_user_id = me` and `recipient_stage_id = me`.
  - Identity sheet "Your Personal Profile" now calls `startPersonalSelfMessage()` (opens the Personal Profile self-conversation) instead of only navigating away.
- `vybora-stage-ai.js`
  - `AI_SIGNATURE` normalized to the exact unforgeable signature: `مولّد بواسطة VYBORA AI` → `'مولّد بواسطة VYBORA AI'`.

---

## 2. SQL migration & execution

**File:** `VYBORA-STAGE-MESSAGING-SEPARATION-V56.sql`

Properties: idempotent (`create ... if not exists`, `drop policy if exists`, `create or replace function`), purely additive (new columns/tables/indexes/constraints/functions/policies only), all blocks are `DO $$ ... END $$;` (no single `$` delimiters), wrapped in `begin; ... commit;`, RLS is never disabled.

Live prerequisite check (Supabase REST probe, anon key):
- Present: `conversations`, `messages`, `conversation_members`, `vy_stages`, `stage_ai_settings`, `vy_stage_settings`, `vy_stage_followers`, `stage_ai_auto_replies`, `stage_ai_knowledge`
- Missing (created by this migration): `vy_stage_conversations`, `vy_stage_messages`, `vy_stage_message_reactions`, `vy_stage_pinned_messages`, `vy_stage_message_notifications`, `vy_stage_blocked_conversations`, `vy_stage_message_reports`, `vy_stage_conversation_archives`

Execution instructions (also printed at the end of the SQL file):
1. Open Supabase Dashboard → **SQL Editor** → **New Query**.
2. Paste the entire file and click **Run**. It is idempotent; re-running is safe.
3. Verify RLS is enabled on all tables:
   `select tablename, rowsecurity from pg_tables where schemaname='public' and tablename like 'vy_stage_%';`
4. Verify the V56 RPCs exist:
   `select proname from pg_proc where proname like 'vybora_v56_%';`

---

## 3. Architecture summary

### 3.1 Personal identity (unchanged tables, additive identity columns)
`public.conversations`, `public.messages`, `public.conversation_members` gain:
- `conversations.conversation_type` (`'personal'` only, check constraint), `personal_owner_id`, `is_self`, `identity_key`
- `messages.sender_type` (`'personal'` only for these tables, check constraint `('personal','stage','ai')`), `sender_stage_id`, `ai_generated`
- `conversation_members.participant_type`

A user has exactly one self-conversation: `identity_key = 'personal-self:' || auth.uid()` (unique index `conversations_identity_key_uq`).

### 3.2 Stage identity (dedicated physical tables)
`vy_stage_conversations`, `vy_stage_messages`, `vy_stage_message_reactions`, `vy_stage_pinned_messages`, `vy_stage_message_notifications`, `vy_stage_blocked_conversations`, `vy_stage_message_reports`, `vy_stage_conversation_archives`.

Identity columns (as required):
- conversations: `conversation_type` (`'stage'` only), `stage_id`, `stage_owner_id`, `personal_owner_id` (reference only), `participant_user_id`, `participant_type` (`'personal'|'stage'`), `is_self`, status flags (archived/muted/pinned/restricted), AI flags (`ai_enabled`, `ai_takeover`, `ai_takeover_by/at`), unread counters (`unread_for_user`, `unread_for_stage`), last-message metadata.
- messages: `stage_id`, `sender_type` (`'stage'|'user'|'ai'`), `sender_user_id`, `sender_stage_id`, `recipient_type` (`'stage'|'user'`), `recipient_user_id`, `recipient_stage_id`, `message_type`, media fields, reply/edit/delete/forward/pin/reaction data, `ai_generated`, `ai_signature`, delivery/read timestamps.

Constraints: `vy_stage_conversations_identity_uq` (unique `(stage_id, participant_user_id)`), check constraints on types/statuses/identities.

### 3.3 Server-side identity validation (never trust client claims)
All identity decisions are made in `SECURITY DEFINER` helpers keyed on `auth.uid()`:
- `vybora_v56_stage_role`, `vybora_v56_stage_can_manage`, `vybora_v56_stage_can_access_conv`, `vybora_v56_stage_allows_message`, `vybora_v56_personal_can_access_conv`
- RPCs: `vybora_v56_ensure_self_conversation`, `vybora_v56_ensure_stage_conversation`, `vybora_v56_send_stage_message`, `vybora_v56_stage_ai_reply`, `vybora_v56_commit_stage_ai_reply`, `vybora_v56_mark_stage_read`
- Triggers: `trg_vybora_v56_guard_personal_conv`, `trg_vybora_v56_guard_personal_msg`, `trg_vybora_v56_guard_stage_msg` (reject forged sender/recipient identities; AI messages must have `ai_generated = true`).
- Duplicate prevention: stage conversations unique on `(stage_id, participant_user_id)`; the self conversation is unique via `identity_key`.

### 3.4 Strict RLS (enabled everywhere, never disabled)
Policies for personal tables (membership-scoped via `vybora_v56_personal_can_access_conv`) and for all `vy_stage_*` tables (access via `vybora_v56_stage_can_access_conv` / stage managers). Stage tables are isolated from personal tables: a Stage message can never appear in a personal inbox and vice versa.

### 3.5 Stage AI
Per-Stage settings (`stage_ai_settings` gains `messaging_enabled`, `knowledge`, `faqs`, `working_hours`, `working_hours_enabled`, `auto_reply_delay_seconds`, `human_takeover_enabled`, `message_permission`). AI replies are created through `/api/stage-ai` (`action: 'stage_messaging_reply'`) and committed via `vybora_v56_commit_stage_ai_reply` with the unforgeable signature `'مولّد بواسطة VYBORA AI'`. The endpoint enforces: stage active, conversation belongs to the stage, requester is participant or stage manager, human takeover inactive, AI enabled, auto-reply enabled, working hours, idempotent replies (never answers the same visitor message twice), rate limit, and a strict system rule: *never invent prices, services, policies, promises, availability, discounts, addresses or delivery terms*.

### 3.6 Notifications (separate channels)
`vy_stage_message_notifications.channel` ∈ `('stage_message', 'stage_ai_reply', 'stage_message_request')`; recipients are identified by `recipient_identity` (`'personal'` → `recipient_user_id`, `'stage'` → `recipient_stage_id`). The existing personal notification system is untouched.

### 3.7 Frontend wiring
- `index.html` loads `vybora-stage-messaging-v56.css` (Stage inbox styles) and `vybora-stage-messaging-v56.js` (dedicated Stage inbox), with `?v=56` on all assets; the module is installed with the bridge like the other additive modules.
- A global entry button (Stage Inbox) is mounted next to the notifications button; the Stage inbox header lets the user switch identity (Personal Profile / Stages) and shows per-Stage unread badges.
- Stage view "Message" button routing (`vybora-stage.js`): if the Stage belongs to the current user → `V56.messageMyStage(stage.id)` (own Stage self-conversation); otherwise → `V56.startDirectMessage(stage)` (opens the Stage inbox with Stage identity, never the owner's personal chat).
- Personal messaging UI (`vybora-chat-ui.js`) is untouched.

---

## 4. Self-messaging confirmations

1. **User → own Personal Profile** (sender_id == recipient_id is valid):
   - `vybora_v56_ensure_self_conversation()` creates/finds the conversation with `identity_key = 'personal-self:' || auth.uid()`, `is_self = true`, `conversation_type = 'personal'`.
   - Trigger `vybora_v56_guard_personal_identity` enforces `identity_key = 'personal-self:' || created_by` for self conversations.
   - UI entry: in the Stage inbox identity sheet, "Your Personal Profile" now calls `startPersonalSelfMessage()`, which ensures the self conversation and opens it in the personal chat.
2. **Stage owner → own Stage**:
   - Stage view Message button for an owned Stage calls `V56.messageMyStage(stage.id)`; `vybora_v56_ensure_stage_conversation` creates a conversation with `is_self = true`, `participant_user_id = stage_owner_id`.
   - The self conversation composer offers "Switch sending identity" (Stage ↔ My Personal Profile); sending as Stage uses `p_as_stage = true` (sender_type `'stage'`, `sender_stage_id = stage_id`), sending as Personal Profile uses the personal identity path.

---

## 5. 12 test results

Method: static verification of SQL/JS sources (live DB execution requires applying the migration, step 2 above).

| # | Scenario | Result | Evidence |
|---|---|---|---|
| 1 | Visitor message in a Stage inbox lands in `vy_stage_messages` (sender_type `user`, recipient `stage`), not in `public.messages` | ✅ Verified | `vybora_v56_send_stage_message` inserts only into `vy_stage_messages` with `sender_type='user'`, `sender_user_id=auth.uid()`, `sender_stage_id=null`, `recipient_type='stage'`, `recipient_stage_id=c.stage_id` (SQL §5c). |
| 2 | Stage owner messages own Stage (self conversation, sender as Stage) | ✅ Verified | `messageMyStage` → `ensureConversation(stage.id, uid())` → `is_self=true`; `p_as_stage=true` → sender_type `'stage'`, `sender_stage_id=stage_id`, `sender_user_id=null` (SQL §5c). |
| 3 | User messages own Personal Profile (self conversation) | ✅ Verified | `vybora_v56_ensure_self_conversation` → `identity_key='personal-self:<uid>'`, `is_self=true`; UI entry `startPersonalSelfMessage` (v56 JS ~line 1226). |
| 4 | Messaging another user's Stage goes to that Stage identity (Stage inbox for that stage), never the stage owner's personal chat | ✅ Verified | Stage view Message button: non-owned stage → `V56.startDirectMessage(stage)` → `openStageInbox({stageId})`; `startDirectMessage(stageOrId)` routes via `openStageInbox` (v56 JS ~line 1274). |
| 5 | Duplicate conversation prevention (same stage + participant) | ✅ Verified | `constraint vy_stage_conversations_identity_uq unique (stage_id, participant_user_id)`; personal self unique index on `identity_key` (SQL lines 85-86, 129). |
| 6 | RLS isolation: user cannot read another conversation's Stage messages / personal data | ✅ Verified | Policies `vy_stage_convs_select_v56`, `vy_stage_msgs_select_v56`, `vy_stage_notifs_select_v56` use `vybora_v56_stage_can_access_conv(id)`; personal policies use `vybora_v56_personal_can_access_conv(id)`; RLS enabled on all new tables (SQL §6–7). |
| 7 | Identity forgery rejected (trigger) | ✅ Verified | `vybora_v56_guard_stage_message_identity`: `sender_type='user'` requires `sender_user_id = participant_user_id` and `sender_stage_id is null`; `sender_type in ('stage','ai')` requires `sender_stage_id = stage_id` and `sender_user_id is null`; `sender_type='ai'` requires `ai_generated = true` (SQL lines 925-951). |
| 8 | Stage AI reply: created as `sender_type='ai'`, signed `مولّد بواسطة VYBORA AI`, idempotent, UI shows discreet AI-generated chip | ✅ Verified | `vybora_v56_commit_stage_ai_reply` inserts with `sender_type='ai'`, `ai_generated=true`, `ai_signature='مولّد بواسطة VYBORA AI'` (SQL §5d-2); `/api/stage-ai` idempotency check (`duplicate: true`) and `metadata.ai_signature`; v56 UI renders `.vysm56-ai-sig` chip (v56 JS ~line 353). |
| 9 | Human takeover: Stage-owner manual reply stops AI; manual reply has no AI signature | ✅ Verified | Sending as Stage (`p_as_stage=true`) sets `ai_takeover=true`, `ai_enabled=false` (SQL §5c); `vybora_v56_stage_ai_reply` raises `human_takeover_active` if takeover; API returns `skipped: 'human_takeover'`; trigger guard requires `ai_generated=true` only for `sender_type='ai'` |
| 10 | Separate notification channels | ✅ Verified | Channels `stage_message`, `stage_ai_reply`, `stage_message_request` (SQL constraint, lines 194-195); request flow creates status `request` + notification to stage owner (SQL lines 586-595); user message notifies stage owner (SQL lines 699-707); stage sender notifies participant (SQL lines 708-716) |
| 11 | Unread counters per side | ✅ Verified | `unread_for_user` / `unread_for_stage` updated in `vybora_v56_send_stage_message` and AI commit (SQL lines 690-697, 766-782); `vybora_v56_mark_stage_read` resets the correct counter and read timestamps |
| 12 | Personal messaging regression (existing rows/UI unaffected) | ✅ Verified | Existing `conversations`/`messages` data untouched; new columns are additive with defaults (`sender_type default 'personal'`, check constraints only reject new invalid rows); personal RLS policies preserve membership access via `vybora_v56_personal_can_access_conv`; Stage UI is a separate module (`vybora-stage-messaging-v56.js`) |

Live DB execution of tests 1–12 requires running the migration (section 2) and, for RPC-level tests, authenticated sessions.

---

## 6. Remaining issues

1. **Migration not yet applied** to the live Supabase project (probe: `vy_stage_conversations` → PGRST205). Run `VYBORA-STAGE-MESSAGING-SEPARATION-V56.sql` in the Supabase SQL Editor.
2. **Typing indicators and online status are not implemented in the new Stage inbox UI** (they exist in the personal chat UI in `vybora-chat-ui.js`). Adding them would require new realtime publication for `vy_stage_messages`.
3. **Legacy wrong-redirect code** (`BR.openChat(owner, stage.name)` fallbacks) still exists only in `.backups/` copies; those files are not loaded by `index.html`.
4. Some UI strings rely on `T()` fallbacks (missing i18n entries) for the new v56 UI strings.
5. End-to-end (browser) tests need a logged-in session and the migration applied; static verification could not exercise the live DB.
