/* ==========================================================================
 * VYBORA — Unified Reactors List (posts, comments, photo/video/reel)
 * --------------------------------------------------------------------------
 * Single reusable, full-screen "التفاعلات" list. It is shared by:
 *  - Post reactions (post, photo, video, reel targets use the likes table)
 *  - Comment reactions and comment replies (comment/reply targets use the
 *    comment_reactions table)
 * The interface, filters, rows, pagination and row navigation are identical
 * for every target. Each row contains ONLY the reactor's profile avatar
 * and display name, and clicking a row opens that exact user's Personal
 * Profile (never a Stage owner or any unrelated profile).
 * ========================================================================== */
(() => {
  'use strict';
  if (window.__VYBORA_UNIFIED_REACTORS__) return;
  window.__VYBORA_UNIFIED_REACTORS__ = true;

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const PAGE_SIZE = 25;
  const TYPES = ['like', 'love', 'haha', 'wow', 'sad', 'angry'];
  // comment / reply targets read comment_reactions; every other publication
  // type (post, photo, video, reel, ...) reads the likes table.
  const TARGET_TABLE = {
    comment: 'comment_reactions',
    reply: 'comment_reactions'
  };
  const TARGET_COL = {
    comment: 'comment_id',
    reply: 'comment_id'
  };

  const $ = id => document.getElementById(id);
  const BR = () => window.VYBORA_BRIDGE || null;
  const st = () => BR()?.state || window.state || {};
  const uid = () => st().user?.id || st().session?.user?.id || null;
  const lang = () => String(st().lang || document.documentElement.lang || 'ar').slice(0, 2).toLowerCase();
  const isRtl = () => document.documentElement.dir === 'rtl' || lang() === 'ar';
  const esc = v => (BR()?.safe)
    ? BR().safe(v)
    : String(v == null ? '' : v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const T = (ar, en, fr, tr) => {
    const l = lang();
    return l === 'ar' ? ar : l === 'fr' ? (fr || en) : l === 'tr' ? (tr || en) : en;
  };
  const LABEL = {
    all: () => 'الكل',
    like: () => 'أعجبني',
    love: () => 'أحببته',
    haha: () => 'أضحكني',
    wow: () => 'أدهشني',
    sad: () => 'أحزنني',
    angry: () => 'أغضبني'
  };
  const EMOJI = { like: '👍', love: '❤️', haha: '😂', wow: '😮', sad: '😢', angry: '😡' };
  // The unified list is always titled "التفاعلات" and filtered with "الكل"
  // plus the six reaction emojis, as required by the design.
  const LIST_TITLE = 'التفاعلات';

  function renderIcon(type, size = 'sm') {
    if (window.VYBORA_REACTIONS?.renderIcon) {
      try { return window.VYBORA_REACTIONS.renderIcon(type || 'like', size); } catch {}
    }
    return `<span>${EMOJI[type] || '👍'}</span>`;
  }

  function api(path, opts) {
    if (BR() && typeof BR().api === 'function') return BR().api(path, opts);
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

  /* ------------------------------------------------------- target utils */
  const TARGET_TYPES = ['comment', 'reply', 'post', 'photo', 'video', 'reel'];

  function resolveTarget(target, opts) {
    let type = null;
    let id = null;
    if (typeof target === 'string') {
      type = (opts && opts.type) || 'comment';
      id = target;
    } else if (target && typeof target === 'object') {
      type = target.type || (opts && opts.type) || 'comment';
      id = (target.id != null) ? target.id : target.comment_id;
    } else if (opts && opts.id != null) {
      type = opts.type || 'comment';
      id = opts.id;
    } else {
      return null;
    }
    if (id == null || id === '') return null;
    if (!TARGET_TYPES.includes(type)) type = 'comment';
    return { type, id: String(id) };
  }

  function tableFor(type) {
    return TARGET_TABLE[type] || 'likes';
  }

  function colFor(type) {
    return TARGET_COL[type] || 'post_id';
  }

  function normalizeReaction(r) {
    return String(r.reaction_type || r.reaction || 'like').toLowerCase();
  }

  /* ---------------------------------------------------------------- state */
  let pageEl = null;
  let targetId = null;
  let targetType = 'comment';
  let activeFilter = 'all';
  let counts = { all: 0, like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 };
  let allRows = [];   // deduped, non-blocked reaction rows for the target
  let rows = [];      // rows that have a resolvable profile (display list)
  let visibleCount = PAGE_SIZE;
  let hasMore = false;
  let loading = false;
  let savedScrollY = 0;
  let originEl = null;
  let blockedSet = new Set();
  let rtWs = null;
  let rtHeartbeat = null;
  let rtRef = 0;

  function injectCSS() {
    if ($('vyRxPageCss')) return;
    const style = document.createElement('style');
    style.id = 'vyRxPageCss';
    style.textContent = `
      .vy-rxp-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483349;
      }
      #vyRxPage {
        position: fixed;
        inset: 0;
        z-index: 2147483350;
        width: 100%;
        height: var(--vy-vvh, 100dvh);
        max-height: var(--vy-vvh, 100dvh);
        background: var(--bg, #0c061b);
        color: var(--text, #f6f3ff);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: vyRxPageIn 0.18s cubic-bezier(.22, .61, .36, 1);
      }
      html.vy-crystal-mode #vyRxPage {
        background:
          radial-gradient(circle at 12% 8%, rgba(139, 92, 246, 0.22), transparent 40%),
          var(--bg, #0c0e24);
      }
      .vy-rxp-head {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: calc(56px + env(safe-area-inset-top, 0px));
        padding: max(10px, env(safe-area-inset-top, 0px)) max(12px, env(safe-area-inset-right, 0px)) 10px max(12px, env(safe-area-inset-left, 0px));
        background: var(--surface, #1b1d29);
        border-bottom: 1px solid var(--line, rgba(168, 85, 247, 0.25));
      }
      .vy-rxp-back {
        width: 40px;
        height: 40px;
        flex: 0 0 40px;
        border-radius: 12px;
        border: 1px solid var(--line, rgba(168, 85, 247, 0.25));
        background: var(--surface2, rgba(255, 255, 255, 0.06));
        color: var(--text, #f6f3ff);
        display: grid;
        place-items: center;
        cursor: pointer;
      }
      .vy-rxp-back svg {
        width: 20px;
        height: 20px;
        stroke: currentColor;
        fill: none;
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      [dir="rtl"] .vy-rxp-back svg {
        transform: scaleX(-1);
      }
      .vy-rxp-title {
        flex: 1;
        min-width: 0;
        font-size: 17px;
        font-weight: 900;
        margin: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .vy-rxp-tabs {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch;
        padding: 10px max(12px, env(safe-area-inset-right, 0px)) 10px max(12px, env(safe-area-inset-left, 0px));
        background: var(--surface, #1b1d29);
        border-bottom: 1px solid var(--line, rgba(168, 85, 247, 0.2));
      }
      .vy-rxp-tabs::-webkit-scrollbar { display: none; }
      .vy-rxp-tab {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 36px;
        padding: 6px 12px;
        border-radius: 999px;
        border: 1px solid var(--line, rgba(168, 85, 247, 0.22));
        background: var(--surface2, rgba(255, 255, 255, 0.05));
        color: var(--muted, #b6aad6);
        font-size: 13px;
        font-weight: 800;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
      }
      .vy-rxp-tab.active {
        background: rgba(var(--accent-rgb, 139, 92, 246), 0.18);
        border-color: var(--accent, #8b5cf6);
        color: var(--text, #fff);
      }
      .vy-rxp-tab .vy-rxp-cnt {
        font-size: 12px;
        opacity: 0.9;
      }
      .vy-rxp-body {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
        padding: 8px max(12px, env(safe-area-inset-right, 0px)) max(24px, env(safe-area-inset-bottom, 0px)) max(12px, env(safe-area-inset-left, 0px));
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: 100%;
        max-width: 720px;
        margin: 0 auto;
      }
      /* Unified row: ONLY the reactor avatar and display name. */
      .vy-rxp-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 12px;
        border-radius: 14px;
        background: var(--surface, rgba(27, 15, 58, 0.72));
        border: 1px solid var(--line, rgba(168, 85, 247, 0.18));
        cursor: pointer;
        text-align: start;
        width: 100%;
        color: inherit;
        transition: background-color 0.14s ease;
      }
      .vy-rxp-row:hover {
        background: var(--surface2, rgba(44, 24, 90, 0.8));
      }
      .vy-rxp-av-wrap {
        flex: 0 0 44px;
        width: 44px;
        height: 44px;
      }
      .vy-rxp-av-wrap .avatar {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        overflow: hidden;
        display: grid;
        place-items: center;
        background: var(--surface2);
        color: var(--accent);
        font-weight: 800;
      }
      .vy-rxp-av-wrap .avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .vy-rxp-meta {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 2px;
      }
      .vy-rxp-name {
        font-size: 14px;
        font-weight: 800;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .vy-rxp-empty {
        text-align: center;
        padding: 48px 18px;
        color: var(--muted, #b6aad6);
        font-size: 14px;
        font-weight: 700;
      }
      .vy-rxp-more {
        margin: 8px auto 0;
        min-width: 160px;
      }
      @keyframes vyRxPageIn {
        from { opacity: 0; transform: translateY(14px); }
        to { opacity: 1; transform: none; }
      }
    `;
    document.head.appendChild(style);
  }

  /* --------------------------------------------------------------- data */
  async function loadBlockedSet() {
    const me = uid();
    blockedSet = new Set();
    if (!me) return;
    try {
      const [mine, theirs] = await Promise.all([
        api(`/rest/v1/blocked_users?blocker_id=eq.${encodeURIComponent(me)}&select=blocked_id`).catch(() => []),
        api(`/rest/v1/blocked_users?blocked_id=eq.${encodeURIComponent(me)}&select=blocker_id`).catch(() => [])
      ]);
      (mine || []).forEach(r => r.blocked_id && blockedSet.add(String(r.blocked_id)));
      (theirs || []).forEach(r => r.blocker_id && blockedSet.add(String(r.blocker_id)));
    } catch {}
  }

  // Load every reaction row for the target, dedupe by user (never show the
  // same user twice in the result set), then drop blocked users.
  async function fetchAllReactionRows() {
    const table = tableFor(targetType);
    const col = colFor(targetType);
    const out = [];
    let offset = 0;
    for (;;) {
      const path = `/rest/v1/${table}?${col}=eq.${encodeURIComponent(targetId)}&select=user_id,reaction_type,reaction&limit=500&offset=${offset}`;
      const data = await api(path).catch(() => []);
      if (!Array.isArray(data) || !data.length) break;
      out.push(...data);
      if (data.length < 500) break;
      offset += data.length;
    }
    const byUser = new Map();
    out.forEach(r => {
      const k = String(r.user_id);
      if (!byUser.has(k)) byUser.set(k, r);
    });
    return [...byUser.values()];
  }

  async function loadProfilesForUserIds(ids) {
    const clean = [...new Set((ids || []).map(v => String(v)).filter(Boolean))];
    if (!clean.length) return new Map();
    const q = clean.map(encodeURIComponent).join(',');
    try {
      const ps = await api(`/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url`)
        .catch(() => api(`/rest/v1/profiles?id=in.(${q})&select=id,full_name`));
      return new Map((ps || []).map(p => [String(p.id), p]));
    } catch {
      return new Map();
    }
  }

  async function loadData() {
    await loadBlockedSet();
    const raw = await fetchAllReactionRows();
    const visible = raw.filter(r => !blockedSet.has(String(r.user_id)));
    // Dedupe by user again (defensive) and normalize reaction types.
    const byUser = new Map();
    visible.forEach(r => {
      const k = String(r.user_id);
      if (!byUser.has(k)) byUser.set(k, { user_id: k, reaction_type: normalizeReaction(r) });
    });
    allRows = [...byUser.values()].filter(r => TYPES.includes(r.reaction_type));
    // Real counts (from the database rows, never fabricated).
    const next = { all: 0, like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 };
    allRows.forEach(r => {
      next.all += 1;
      if (TYPES.includes(r.reaction_type)) next[r.reaction_type] += 1;
    });
    counts = next;
    // Resolve profiles; rows with a missing/unavailable profile are skipped
    // safely (no fake users, no private data shown).
    const pMap = await loadProfilesForUserIds(allRows.map(r => r.user_id));
    rows = allRows.filter(r => pMap.has(r.user_id));
    profileCache = pMap;
    applyFilterAndRender();
  }

  function applyFilterAndRender() {
    if (activeFilter === 'all') rows = allRows.filter(r => true);
    else rows = allRows.filter(r => r.reaction_type === activeFilter);
    // Re-apply the profile availability filter after filtering.
    const pMap = profileCache;
    rows = rows.filter(r => pMap && pMap.has(r.user_id));
    visibleCount = PAGE_SIZE;
    hasMore = rows.length > visibleCount;
    renderTabs();
    renderList();
  }

  let profileCache = new Map();

  function renderTabs() {
    const tabsEl = pageEl?.querySelector('#vyRxpTabs');
    if (!tabsEl) return;
    const tabKeys = ['all', ...TYPES];
    tabsEl.innerHTML = tabKeys.map(k => {
      const active = activeFilter === k ? ' active' : '';
      const icon = k === 'all' ? '' : renderIcon(k, 'sm');
      const label = k === 'all' ? esc(LABEL.all()) : '';
      return `<button type="button" class="vy-rxp-tab${active}" data-rx-tab="${k}" aria-label="${esc(LABEL[k]())}">
        ${icon}${label}<span class="vy-rxp-cnt">${counts[k] || 0}</span>
      </button>`;
    }).join('');
    tabsEl.querySelectorAll('[data-rx-tab]').forEach(btn => {
      btn.onclick = () => {
        const next = btn.dataset.rxTab;
        if (next === activeFilter) return;
        activeFilter = next;
        applyFilterAndRender();
      };
    });
  }

  function renderList() {
    const body = pageEl?.querySelector('#vyRxpBody');
    if (!body) return;
    if (!rows.length) {
      body.innerHTML = `<div class="vy-rxp-empty">${esc(T('لا توجد تفاعلات بعد', 'No reactions yet', 'Aucune réaction pour le moment', 'Henüz tepki yok'))}</div>`;
      return;
    }
    const shown = rows.slice(0, visibleCount);
    const itemsHtml = shown.map(r => {
      const p = profileCache.get(r.user_id) || {};
      const name = p.full_name || T('عضو VYBORA', 'VYBORA member');
      const av = p.avatar_url
        ? `<div class="avatar"><img src="${esc(p.avatar_url)}" alt="" loading="lazy" onerror="this.remove()"></div>`
        : `<div class="avatar">${esc((name || 'V').charAt(0).toUpperCase())}</div>`;
      return `
        <button type="button" class="vy-rxp-row" data-rx-user="${esc(r.user_id)}">
          <div class="vy-rxp-av-wrap">${av}</div>
          <div class="vy-rxp-meta"><div class="vy-rxp-name">${esc(name)}</div></div>
        </button>`;
    }).join('');
    const moreHtml = hasMore
      ? `<button type="button" class="btn secondary vy-rxp-more" id="vyRxpMoreBtn">${esc(T('عرض المزيد', 'Load more', 'Charger plus', 'Daha fazla'))}</button>`
      : '';
    body.innerHTML = itemsHtml + moreHtml;

    body.querySelectorAll('[data-rx-user]').forEach(btn => {
      btn.onclick = () => openReactorProfile(btn.dataset.rxUser);
    });
    const moreBtn = body.querySelector('#vyRxpMoreBtn');
    if (moreBtn) {
      moreBtn.onclick = () => {
        visibleCount += PAGE_SIZE;
        hasMore = visibleCount < rows.length;
        renderList();
      };
    }
  }

  // Row navigation: open the exact reactor user's Personal Profile via the
  // existing [data-profile-id] profile navigation system.
  function openReactorProfile(userId) {
    if (userId == null) return;
    // Close the list (restoring the previous screen/scroll) before opening
    // the target user's Personal Profile.
    close();
    // Close any stage overlay that might be open.
    document.querySelectorAll('.vy-v55-sheet-back').forEach(x => x.remove());
    if (String(userId) === String(uid())) {
      if (typeof window.navigate === 'function') window.navigate('profile');
      else if (BR()?.navigate) BR().navigate('profile');
      return;
    }
    const proxy = document.createElement('a');
    proxy.setAttribute('data-profile-id', String(userId));
    document.body.appendChild(proxy);
    proxy.click();
    proxy.remove();
  }

  /* ------------------------------------------------------------ realtime */
  function startRealtime() {
    stopRealtime();
    if (!uid() || !targetId) return;
    const token = st().session?.access_token;
    if (!token) return;
    const base = BR()?.supabaseUrl || SUPABASE_URL;
    const key = BR()?.supabaseKey || SUPABASE_KEY;
    const wsUrl = base.replace(/^https/i, 'wss') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(key) + '&vsn=1.0.0';
    try {
      rtWs = new WebSocket(wsUrl);
    } catch { return; }

    rtWs.onopen = () => {
      try {
        rtWs.send(JSON.stringify({
          topic: 'realtime:public:' + tableFor(targetType) + ':' + targetId,
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { self: false },
              presence: { key: '' },
              postgres_changes: [{
                event: '*',
                schema: 'public',
                table: tableFor(targetType),
                filter: colFor(targetType) + '=eq.' + targetId
              }]
            },
            access_token: token
          },
          ref: String(++rtRef)
        }));
      } catch {}
      rtHeartbeat = setInterval(() => {
        if (rtWs && rtWs.readyState === 1) {
          try {
            rtWs.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++rtRef) }));
          } catch {}
        }
      }, 28000);
    };

    rtWs.onmessage = ev => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.event === 'postgres_changes') {
          // Reload from the real database (source of truth).
          loadData();
        }
      } catch {}
    };
  }

  function stopRealtime() {
    clearInterval(rtHeartbeat);
    rtHeartbeat = null;
    if (rtWs) {
      try { rtWs.close(); } catch {}
      rtWs = null;
    }
  }

  /* ---------------------------------------------------------------- open */
  function close(silent = false) {
    stopRealtime();
    if (pageEl) {
      pageEl.remove();
      pageEl = null;
    }
    document.querySelectorAll('.vy-rxp-backdrop').forEach(x => x.remove());
    const y = savedScrollY;
    const el = originEl;
    targetId = null;
    targetType = 'comment';
    activeFilter = 'all';
    originEl = null;
    if (!silent) {
      requestAnimationFrame(() => {
        if (y) window.scrollTo(0, y);
      });
    }
  }

  function isOpen() {
    return !!pageEl;
  }

  function closeAllOverlays() {
    if (typeof window.closeModal === 'function') {
      try { window.closeModal(); } catch {}
    }
    if (window.VYBORA_COMMENTS_V2?.close) {
      try { window.VYBORA_COMMENTS_V2.close(); } catch {}
    }
    if (window.VYBORA_COMMENT_REACTIONS?.closePicker) {
      try { window.VYBORA_COMMENT_REACTIONS.closePicker(); } catch {}
    }
  }

  function open(target, opts = {}) {
    const t = resolveTarget(target, opts);
    if (!t) return;
    injectCSS();
    close(true);
    closeAllOverlays();

    savedScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    originEl = (opts && (opts.originEl || opts.commentEl))
      || document.querySelector(`.comment[data-comment="${CSS.escape(t.id)}"]`)
      || document.querySelector(`.post[data-post="${CSS.escape(t.id)}"]`);
    targetId = t.id;
    targetType = t.type;
    activeFilter = (opts && opts.filter && TYPES.includes(opts.filter)) ? opts.filter : 'all';

    pageEl = document.createElement('section');
    pageEl.id = 'vyRxPage';
    pageEl.setAttribute('role', 'dialog');
    pageEl.setAttribute('aria-modal', 'true');
    pageEl.setAttribute('data-vy-fullscreen', '1');
    pageEl.dir = isRtl() ? 'rtl' : 'ltr';
    pageEl.innerHTML = `
      <header class="vy-rxp-head">
        <button type="button" class="vy-rxp-back" id="vyRxpBack" aria-label="${esc(T('رجوع', 'Back', 'Retour', 'Geri'))}">
          <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <h2 class="vy-rxp-title">${esc(LIST_TITLE)}</h2>
      </header>
      <div class="vy-rxp-tabs" id="vyRxpTabs"></div>
      <div class="vy-rxp-body" id="vyRxpBody">
        <div class="vy-rxp-empty">${esc(T('جارٍ التحميل…', 'Loading…', 'Chargement…', 'Yükleniyor…'))}</div>
      </div>
    `;
    pageEl.querySelector('#vyRxpBack').onclick = () => close(false);
    // Backdrop (below the page) closes the list when clicked outside.
    const back = document.createElement('div');
    back.className = 'vy-rxp-backdrop';
    back.setAttribute('data-vy-fullscreen', '1');
    document.body.appendChild(back);
    back.onclick = () => close(false);
    document.body.appendChild(pageEl);
    document.body.classList.add('vy-overlay-open');

    // Infinite scroll / load more support inside the list body.
    const body = pageEl.querySelector('#vyRxpBody');
    body.addEventListener('scroll', () => {
      if (hasMore && !loading && (body.scrollHeight - body.scrollTop - body.clientHeight < 140)) {
        loadMore();
      }
    }, { passive: true });

    loadData().then(() => {
      startRealtime();
    });
  }

  function loadMore() {
    if (!hasMore) return;
    // Rows are already loaded; just reveal more.
    visibleCount += PAGE_SIZE;
    hasMore = visibleCount < rows.length;
    renderList();
  }

  // Compatibility alias + unified API.
  window.VYBORA_REACTORS_LIST = {
    open,
    close,
    isOpen,
    refreshTarget(id) {
      if (targetId && String(targetId) === String(id) && pageEl) {
        loadData();
      }
    }
  };
  // Legacy entry point keeps working (string id => comment target).
  window.VYBORA_COMMENT_REACTIONS_PAGE = { open, close, isOpen };

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && pageEl) close(false);
  });
})();
