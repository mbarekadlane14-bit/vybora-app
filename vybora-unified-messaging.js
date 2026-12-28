/* ==========================================================================
 * VYBORA — BATCH 4: Unified Messaging Bridge (Personal + Stages in ONE Inbox)
 * --------------------------------------------------------------------------
 * Enforces ONE Messages page, ONE conversation UI, ONE messaging engine:
 *  - Hides the separate floating Stage inbox entry button (.vysm56-stage-entry)
 *  - Routes Stage "Message" button into standard #chatView on the standard
 *    Messages page using vybora_ensure_unified_stage_conversation()
 *  - Displays Stage name, logo, and identity badge inside the standard list
 *    and chat header — keeping the ordinary user experience 100% identical
 *    to messaging a personal profile (same settings, wallpapers, nicknames,
 *    search, mute, archive, delete, reactions, replies, voice, stickers, etc.)
 *  - Preserves graceful fallback to V56 Stage messaging if Batch 4 SQL hasn't
 *    been executed yet in Supabase.
 * ========================================================================== */
(() => {
  'use strict';
  if (window.__VYBORA_UNIFIED_MESSAGING__) return;
  window.__VYBORA_UNIFIED_MESSAGING__ = true;

  let BR = null;
  let installed = false;

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';

  const $ = id => document.getElementById(id);
  const st = () => BR?.state || window.state || {};
  const uid = () => st().user?.id || st().session?.user?.id || null;
  const lang = () => String(st().lang || document.documentElement.lang || 'ar').slice(0, 2).toLowerCase();
  const T = (ar, en, fr, tr) => {
    const l = lang();
    return l === 'ar' ? ar : l === 'fr' ? (fr || en) : l === 'tr' ? (tr || en) : en;
  };

  function api(path, opts) {
    if (BR && typeof BR.api === 'function') return BR.api(path, opts);
    if (typeof window.api === 'function') return window.api(path, opts);
    const token = st().session?.access_token || SUPABASE_KEY;
    const headers = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...((opts && opts.headers) || {}) };
    return fetch(SUPABASE_URL + path, { ...(opts || {}), headers }).then(async r => {
      const txt = await r.text();
      let d = null;
      try { d = txt ? JSON.parse(txt) : null; } catch { d = txt; }
      if (!r.ok) throw new Error((d && (d.message || d.msg || d.error)) || ('HTTP ' + r.status));
      return d;
    });
  }

  function injectCSS() {
    if ($('vyUnifiedMsgCss')) return;
    const style = document.createElement('style');
    style.id = 'vyUnifiedMsgCss';
    style.textContent = `
      /* Prevent duplicate bottom nav bars and duplicate hamburger icons in Stage Mode */
      body.vy-stage-mode #vyStageMobileNav {
        display: none !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      body.vy-stage-mode #vyStageManageBtn {
        display: none !important;
      }
      /* In Personal Mode: hide separate floating Stage inbox button (ONE unified inbox).
         In Stage Mode: show Stage Messages icon prominently for incoming Stage messages & AI/auto-reply settings! */
      body:not(.vy-stage-mode) .vysm56-stage-entry {
        display: none !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      body.vy-stage-mode .vysm56-stage-entry {
        display: grid !important;
        visibility: visible !important;
        pointer-events: auto !important;
        place-items: center !important;
        width: 38px !important;
        height: 38px !important;
        min-width: 38px !important;
        border-radius: 12px !important;
        background: rgba(139, 92, 246, 0.24) !important;
        border: 1px solid rgba(192, 132, 252, 0.5) !important;
        color: #f6f3ff !important;
        position: relative !important;
      }
      /* Subtle Stage identity pill inside the standard Messages list & chat header */
      .vy-um-stage-pill {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 1px 6px;
        margin-inline-start: 4px;
        border-radius: 999px;
        font-size: 9.5px;
        font-weight: 800;
        letter-spacing: 0.2px;
        background: rgba(var(--accent-rgb, 139, 92, 246), 0.16);
        color: var(--accent, #a78bfa);
        border: 1px solid rgba(var(--accent-rgb, 139, 92, 246), 0.3);
        vertical-align: middle;
        flex: 0 0 auto;
      }
      .vy-um-filter-bar {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        scrollbar-width: none;
        padding: 6px 0 8px;
      }
      .vy-um-filter-bar::-webkit-scrollbar { display: none; }
      .vy-um-filter-chip {
        flex: 0 0 auto;
        min-height: 32px;
        padding: 5px 12px;
        border-radius: 999px;
        border: 1px solid var(--line, rgba(168, 85, 247, 0.24));
        background: var(--surface2, rgba(255, 255, 255, 0.05));
        color: var(--muted, #b6aad6);
        font-size: 12px;
        font-weight: 800;
        white-space: nowrap;
        cursor: pointer;
      }
      .vy-um-filter-chip.active {
        background: var(--accent, #8b5cf6);
        border-color: var(--accent, #8b5cf6);
        color: #fff;
      }
    `;
    document.head.appendChild(style);
  }

  function activeActorStageId() {
    try {
      if (window.VYBORA_STAGE?.isActingAsStage?.()) {
        return window.VYBORA_STAGE?.getActive?.()?.stageId || null;
      }
    } catch {}
    return null;
  }

  async function ensureUnifiedStageConversation(stageOrId, opts = {}) {
    const stageId = typeof stageOrId === 'object' ? stageOrId?.id : stageOrId;
    if (!stageId) throw new Error(T('معرّف الستيج غير صالح', 'Invalid Stage ID'));
    const actorStageId = opts.actorStageId !== undefined ? opts.actorStageId : activeActorStageId();
    const targetUserId = opts.targetUserId || null;

    const res = await api('/rest/v1/rpc/vybora_ensure_unified_stage_conversation', {
      method: 'POST',
      body: JSON.stringify({
        p_stage_id: stageId,
        p_actor_stage_id: actorStageId || null,
        p_target_user_id: targetUserId || null
      })
    });
    return res;
  }

  async function openStageConversationUnified(stageOrId, opts = {}) {
    const stageObj = typeof stageOrId === 'object' ? stageOrId : null;
    const stageId = stageObj?.id || stageOrId;
    const fallbackV56 = opts.fallbackV56;
    try {
      const conv = await ensureUnifiedStageConversation(stageOrId, opts);
      if (!conv || !conv.id) throw new Error('No conversation returned');

      // Navigate to the ONE standard Messages page and open in the standard #chatView
      if (typeof BR?.navigate === 'function') BR.navigate('messages');
      else if (typeof window.navigate === 'function') window.navigate('messages');

      const title = stageObj?.name || conv.settings?.stage_name || conv.title || 'VYBORA Stage';
      setTimeout(() => {
        const opener = BR?.openChat || window.openChat || window.VYBORA_CHAT_UI?.openChat;
        if (typeof opener === 'function') {
          opener(conv.id, title, {
            isStage: true,
            stageId,
            stageAvatar: stageObj?.avatar_url || conv.settings?.stage_avatar || ''
          });
        }
        try { (BR?.loadChats || window.loadChats)?.(); } catch {}
      }, 60);
      return conv;
    } catch (err) {
      const msg = String(err?.message || '');
      // Graceful fallback ONLY if the Batch 4 SQL RPC has not been deployed yet
      if (/vybora_ensure_unified_stage_conversation|404|PGRST202/i.test(msg) && typeof fallbackV56 === 'function') {
        console.warn('[VYBORA Unified Messaging] RPC not yet deployed in Supabase; falling back to V56 Stage inbox. Run VYBORA-BATCH4-UNIFIED-MESSAGING.sql to activate unified messaging.');
        return fallbackV56();
      }
      throw err;
    }
  }

  function decorateStageChatHeader(convId) {
    try {
      const chats = window.VYBORA_CHAT_UI?.getChats?.() || [];
      const item = chats.find(x => String(x?.conv?.id) === String(convId));
      const c = item?.conv;
      if (!c || (c.identity_kind !== 'stage' && c.identity_kind !== 'stage_dm' && !c.stage_id)) return;
      const meta = c.settings || {};
      const stageName = meta.stage_name || c.title;
      const stageAvatar = meta.stage_avatar;
      const nameEl = $('vyChatName');
      if (nameEl && stageName) {
        if (!nameEl.querySelector('.vy-um-stage-pill')) {
          const pill = document.createElement('span');
          pill.className = 'vy-um-stage-pill';
          pill.textContent = 'STAGE';
          nameEl.appendChild(pill);
        }
        const firstText = [...nameEl.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
        if (firstText && firstText.textContent.trim() !== stageName) {
          firstText.textContent = stageName + ' ';
        }
      }
      if (stageAvatar) {
        const avEl = document.querySelector('#vyChatHeadUser .avatar');
        if (avEl) {
          avEl.innerHTML = `<img src="${String(stageAvatar).replace(/"/g, '&quot;')}" alt="" onerror="this.remove()">`;
        }
      }
    } catch {}
  }

  function wrapV56Routing() {
    const V56 = window.VYBORA_STAGE_MESSAGING_V56;
    if (!V56 || V56.__vyUnifiedWrapped) return;
    V56.__vyUnifiedWrapped = true;

    const origStartDM = V56.startDirectMessage?.bind(V56);
    const origMsgMyStage = V56.messageMyStage?.bind(V56);

    V56.startDirectMessage = stageOrId =>
      openStageConversationUnified(stageOrId, {
        fallbackV56: origStartDM ? () => origStartDM(stageOrId) : null
      });

    V56.messageMyStage = stageId => {
      // Stage Owner viewing/managing their own Stage inbox opens Stage inbox with all Stage settings & AI rules
      if (document.body.classList.contains('vy-stage-mode') && typeof origMsgMyStage === 'function') {
        return origMsgMyStage(stageId);
      }
      return openStageConversationUnified(stageId, {
        fallbackV56: origMsgMyStage ? () => origMsgMyStage(stageId) : null
      });
    };
  }

  function installUnifiedFilters() {
    const listCard = $('vyChatListCard');
    if (!listCard || $('vyUmFilterBar')) return;
    const chatList = $('chatList');
    if (!chatList) return;
    $('vyConvFilterTabs')?.remove();
    const bar = document.createElement('div');
    bar.id = 'vyUmFilterBar';
    bar.className = 'vy-um-filter-bar';
    const filters = [
      { key: 'all', label: T('الكل', 'All', 'Tous', 'Tümü') },
      { key: 'unread', label: T('غير مقروءة', 'Unread', 'Non lus', 'Okunmamış') },
      { key: 'personal', label: T('شخصية', 'Personal', 'Personnel', 'Kişisel') },
      { key: 'stages', label: T('مسرح', 'Stages', 'Stages', 'Stage') },
      { key: 'pinned', label: T('المثبتة', 'Pinned', 'Épinglées', 'Sabitlenen') },
      { key: 'groups', label: T('المجموعات', 'Groups', 'Groupes', 'Gruplar') },
      { key: 'archived', label: T('المؤرشفة', 'Archived', 'Archivés', 'Arşiv') }
    ];
    bar.innerHTML = filters.map((f, i) =>
      `<button type="button" class="vy-um-filter-chip${i === 0 ? ' active' : ''}" data-um-filter="${f.key}">${f.label}</button>`
    ).join('');
    chatList.parentElement.insertBefore(bar, chatList);

    bar.querySelectorAll('[data-um-filter]').forEach(btn => {
      btn.onclick = () => {
        const key = btn.dataset.umFilter;
        bar.querySelectorAll('[data-um-filter]').forEach(b => b.classList.toggle('active', b === btn));
        if (['all', 'unread', 'pinned', 'groups', 'archived'].includes(key)) {
          window.VYBORA_CHAT_UI?.setFilter?.(key);
        } else {
          window.VYBORA_CHAT_UI?.setFilter?.('all');
        }
        const rows = chatList.querySelectorAll('.vy-chat-item');
        rows.forEach(row => {
          const isStage = !!row.querySelector('.vy-um-stage-pill') || row.dataset.umKind === 'stage' || row.dataset.umKind === 'stage_dm';
          const isUnread = row.classList.contains('unread');
          if (key === 'stages') row.style.display = isStage ? '' : 'none';
          else if (key === 'personal') row.style.display = !isStage ? '' : 'none';
          else if (key === 'unread') row.style.display = isUnread ? '' : 'none';
          else row.style.display = '';
        });
      };
    });
  }

  function install(bridge) {
    if (installed) return;
    installed = true;
    BR = bridge || window.VYBORA_BRIDGE || null;
    injectCSS();
    wrapV56Routing();

    // Hook openChat to decorate Stage header identity without changing any UI controls
    const origOpenChat = BR?.openChat;
    if (typeof origOpenChat === 'function' && !origOpenChat.__vyUm) {
      const wrapped = function (id, titleHint, opts) {
        const r = origOpenChat.apply(this, arguments);
        setTimeout(() => decorateStageChatHeader(id), 180);
        setTimeout(() => decorateStageChatHeader(id), 550);
        return r;
      };
      wrapped.__vyUm = true;
      BR.openChat = wrapped;
    }

    // Install unified filter pills when entering Messages page
    const mo = new MutationObserver(() => {
      if ($('vyChatListCard') && !$('vyUmFilterBar')) installUnifiedFilters();
      if (window.VYBORA_STAGE_MESSAGING_V56 && !window.VYBORA_STAGE_MESSAGING_V56.__vyUnifiedWrapped) {
        wrapV56Routing();
      }
    });
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
  }

  window.VYBORA_UNIFIED_MESSAGING = {
    install,
    ensureStageConversation: ensureUnifiedStageConversation,
    openStageConversation: openStageConversationUnified,
    decorateStageChatHeader
  };

  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => {
    if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  });
})();
