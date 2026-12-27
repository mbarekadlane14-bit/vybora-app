/* ==========================================================================
 * VYBORA — BATCH 3: Dedicated Full-Screen Comment Reactions Page
 * --------------------------------------------------------------------------
 * Full-screen Facebook-inspired reactions interface styled with VYBORA's
 * purple/slate identity and Crystal Mode support.
 *
 * Features:
 *  - Right-side back arrow in RTL (left-side in LTR)
 *  - Title: Reactions / التفاعلات
 *  - Horizontal filter tabs: All, Like, Love, Haha, Wow, Sad, Angry with real counts
 *  - Paginated user list with avatar, display name, @username, reaction icon
 *  - Profile interaction on row click
 *  - Realtime updates via Supabase Realtime WebSocket (public.comment_reactions)
 *  - Respects blocked_users privacy
 *  - Preserves original comment & scroll position on return
 * ========================================================================== */
(() => {
  'use strict';
  if (window.__VYBORA_COMMENT_REACTIONS_PAGE__) return;
  window.__VYBORA_COMMENT_REACTIONS_PAGE__ = true;

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const PAGE_SIZE = 25;
  const TYPES = ['like', 'love', 'haha', 'wow', 'sad', 'angry'];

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
    all: () => T('الكل', 'All', 'Tous', 'Tümü'),
    like: () => T('أعجبني', 'Like', 'J’aime', 'Beğen'),
    love: () => T('أحببته', 'Love', 'J’adore', 'Harika'),
    haha: () => T('أضحكني', 'Haha', 'Haha', 'Haha'),
    wow: () => T('أدهشني', 'Wow', 'Wouah', 'İnanılmaz'),
    sad: () => T('أحزنني', 'Sad', 'Triste', 'Üzgün'),
    angry: () => T('أغضبني', 'Angry', 'Grrr', 'Kızgın')
  };
  const EMOJI = { like: '👍', love: '❤️', haha: '😂', wow: '😮', sad: '😢', angry: '😡' };

  function renderIcon(type, size = 'sm') {
    if (window.VYBORA_REACTIONS?.renderIcon) {
      return window.VYBORA_REACTIONS.renderIcon(type || 'like', size);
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

  let pageEl = null;
  let activeCommentId = null;
  let activeFilter = 'all';
  let counts = { all: 0, like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 };
  let rows = [];
  let offset = 0;
  let hasMore = false;
  let loading = false;
  let savedScrollY = 0;
  let originCommentEl = null;
  let blockedSet = new Set();
  let rtWs = null;
  let rtHeartbeat = null;
  let rtRef = 0;

  function injectCSS() {
    if ($('vyRxPageCss')) return;
    const style = document.createElement('style');
    style.id = 'vyRxPageCss';
    style.textContent = `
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
        position: relative;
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
      .vy-rxp-av-badge {
        position: absolute;
        bottom: -2px;
        inset-inline-end: -2px;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--surface, #1b1d29);
        border: 2px solid var(--bg, #0c061b);
        display: grid;
        place-items: center;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
      }
      .vy-rxp-av-badge .vy-rx-ico.sm {
        width: 13px;
        height: 13px;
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
        display: flex;
        align-items: center;
        gap: 5px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .vy-rxp-handle {
        font-size: 12px;
        color: var(--muted, #b6aad6);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        direction: ltr;
        text-align: start;
      }
      .vy-rxp-trailing {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        gap: 8px;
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

  async function loadCounts() {
    if (!activeCommentId) return;
    const next = { all: 0, like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 };
    try {
      const allRows = await api(`/rest/v1/comment_reactions?comment_id=eq.${encodeURIComponent(activeCommentId)}&select=user_id,reaction_type&limit=1000`);
      (allRows || []).forEach(r => {
        if (blockedSet.has(String(r.user_id))) return;
        const t = String(r.reaction_type || 'like').toLowerCase();
        if (TYPES.includes(t)) {
          next[t] += 1;
          next.all += 1;
        }
      });
    } catch {}
    counts = next;
    renderTabs();
  }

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
        renderTabs();
        loadPage(true);
      };
    });
  }

  async function loadProfiles(list) {
    const ids = [...new Set(list.map(r => r.user_id).filter(Boolean))];
    if (!ids.length) return new Map();
    const q = ids.map(encodeURIComponent).join(',');
    try {
      const ps = await api(`/rest/v1/profiles?id=in.(${q})&select=id,full_name,username,avatar_url,is_verified`)
        .catch(() => api(`/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url`));
      return new Map((ps || []).map(p => [String(p.id), p]));
    } catch {
      return new Map();
    }
  }

  async function loadPage(reset = false) {
    if (!pageEl || !activeCommentId || loading) return;
    loading = true;
    const body = pageEl.querySelector('#vyRxpBody');
    if (reset) {
      rows = [];
      offset = 0;
      hasMore = false;
      if (body) body.innerHTML = `<div class="vy-rxp-empty">${esc(T('جارٍ التحميل…', 'Loading…', 'Chargement…', 'Yükleniyor…'))}</div>`;
    }
    try {
      const filter = activeFilter !== 'all' ? `&reaction_type=eq.${encodeURIComponent(activeFilter)}` : '';
      const data = await api(
        `/rest/v1/comment_reactions?comment_id=eq.${encodeURIComponent(activeCommentId)}${filter}&select=id,user_id,reaction_type,created_at&order=created_at.desc&limit=${PAGE_SIZE}&offset=${offset}`
      );
      const batch = (Array.isArray(data) ? data : []).filter(r => !blockedSet.has(String(r.user_id)));
      const pMap = await loadProfiles(batch);
      const enriched = batch.map(r => ({ ...r, profile: pMap.get(String(r.user_id)) || null }));
      rows = reset ? enriched : rows.concat(enriched);
      offset += Array.isArray(data) ? data.length : 0;
      hasMore = Array.isArray(data) && data.length === PAGE_SIZE;
      renderList();
    } catch (err) {
      if (body) {
        body.innerHTML = `<div class="vy-rxp-empty">${esc(T('تعذّر تحميل التفاعلات: ', 'Failed to load reactions: ') + (err?.message || err))}</div>`;
      }
    } finally {
      loading = false;
    }
  }

  function renderList() {
    const body = pageEl?.querySelector('#vyRxpBody');
    if (!body) return;
    if (!rows.length) {
      body.innerHTML = `<div class="vy-rxp-empty">${esc(T('لا توجد تفاعلات بعد', 'No reactions yet', 'Aucune réaction pour le moment', 'Henüz tepki yok'))}</div>`;
      return;
    }
    const itemsHtml = rows.map(r => {
      const p = r.profile || {};
      const name = p.full_name || T('عضو VYBORA', 'VYBORA member');
      const handle = p.username ? '@' + String(p.username).replace(/^@+/, '') : '';
      const badge = BR()?.vyBadgeIf ? BR().vyBadgeIf(p) : '';
      const rt = String(r.reaction_type || 'like').toLowerCase();
      const av = p.avatar_url
        ? `<div class="avatar"><img src="${esc(p.avatar_url)}" alt="" loading="lazy" onerror="this.remove()"></div>`
        : `<div class="avatar">${esc(name.charAt(0).toUpperCase() || 'V')}</div>`;
      return `
        <button type="button" class="vy-rxp-row" data-rx-user="${esc(r.user_id)}">
          <div class="vy-rxp-av-wrap">
            ${av}
            <span class="vy-rxp-av-badge">${renderIcon(rt, 'sm')}</span>
          </div>
          <div class="vy-rxp-meta">
            <div class="vy-rxp-name">${esc(name)}${badge}</div>
            ${handle ? `<div class="vy-rxp-handle">${esc(handle)}</div>` : ''}
          </div>
          <div class="vy-rxp-trailing">${renderIcon(rt, 'sm')}</div>
        </button>`;
    }).join('');

    const moreHtml = hasMore
      ? `<button type="button" class="btn secondary vy-rxp-more" id="vyRxpMoreBtn">${esc(T('عرض المزيد', 'Load more', 'Charger plus', 'Daha fazla'))}</button>`
      : '';

    body.innerHTML = itemsHtml + moreHtml;

    body.querySelectorAll('[data-rx-user]').forEach(btn => {
      btn.onclick = () => {
        const targetUid = btn.dataset.rxUser;
        close(true);
        document.querySelectorAll('.vy-v55-sheet-back').forEach(x => x.remove());
        if (targetUid && uid() && String(targetUid) === String(uid())) {
          BR()?.navigate?.('profile');
          return;
        }
        // Trigger existing profile view delegation
        const proxy = document.createElement('a');
        proxy.setAttribute('data-profile-id', targetUid);
        document.body.appendChild(proxy);
        proxy.click();
        proxy.remove();
      };
    });

    const moreBtn = body.querySelector('#vyRxpMoreBtn');
    if (moreBtn) {
      moreBtn.onclick = () => {
        moreBtn.disabled = true;
        moreBtn.textContent = T('جارٍ التحميل…', 'Loading…');
        loadPage(false);
      };
    }
  }

  function startRealtime() {
    stopRealtime();
    const token = st().session?.access_token;
    if (!token || !activeCommentId) return;
    const base = BR()?.supabaseUrl || SUPABASE_URL;
    const key = BR()?.supabaseKey || SUPABASE_KEY;
    const wsUrl = base.replace(/^https/i, 'wss') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(key) + '&vsn=1.0.0';
    try {
      rtWs = new WebSocket(wsUrl);
    } catch { return; }

    rtWs.onopen = () => {
      try {
        rtWs.send(JSON.stringify({
          topic: 'realtime:public:comment_reactions:' + activeCommentId,
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { self: false },
              presence: { key: '' },
              postgres_changes: [{
                event: '*',
                schema: 'public',
                table: 'comment_reactions',
                filter: 'comment_id=eq.' + activeCommentId
              }]
            },
            access_token: token
          },
          ref: String(++rtRef)
        }));
      } catch {}
      rtHeartbeat = setInterval(() => {
        if (rtWs && rtWs.readyState === 1) {
          try { rtWs.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++rtRef) })); } catch {}
        }
      }, 28000);
    };

    rtWs.onmessage = ev => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.event === 'postgres_changes' && pageEl) {
          loadCounts();
          loadPage(true);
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

  async function open(commentId, opts = {}) {
    if (!commentId) return;
    injectCSS();
    close(true);

    savedScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    originCommentEl = opts.commentEl || document.querySelector(`.comment[data-comment="${CSS.escape(String(commentId))}"]`);
    activeCommentId = String(commentId);
    activeFilter = opts.filter && TYPES.includes(opts.filter) ? opts.filter : 'all';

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
        <h2 class="vy-rxp-title">${esc(T('التفاعلات', 'Reactions', 'Réactions', 'Tepkiler'))}</h2>
      </header>
      <div class="vy-rxp-tabs" id="vyRxpTabs"></div>
      <div class="vy-rxp-body" id="vyRxpBody">
        <div class="vy-rxp-empty">${esc(T('جارٍ التحميل…', 'Loading…'))}</div>
      </div>
    `;
    pageEl.querySelector('#vyRxpBack').onclick = () => close(false);
    document.body.appendChild(pageEl);
    document.body.classList.add('vy-overlay-open');

    // Infinite scroll pagination inside the dedicated list
    const body = pageEl.querySelector('#vyRxpBody');
    body.addEventListener('scroll', () => {
      if (hasMore && !loading && (body.scrollHeight - body.scrollTop - body.clientHeight < 140)) {
        loadPage(false);
      }
    }, { passive: true });

    await loadBlockedSet();
    renderTabs();
    await Promise.all([loadCounts(), loadPage(true)]);
    startRealtime();
  }

  function close(silent = false) {
    stopRealtime();
    if (pageEl) {
      pageEl.remove();
      pageEl = null;
    }
    const y = savedScrollY;
    const el = originCommentEl;
    activeCommentId = null;
    originCommentEl = null;
    if (!silent) {
      requestAnimationFrame(() => {
        if (y) window.scrollTo(0, y);
        if (el && el.isConnected) {
          el.classList.add('vy-cm-selected');
          setTimeout(() => el.classList.remove('vy-cm-selected'), 900);
        }
      });
    }
  }

  function isOpen() {
    return !!pageEl;
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && pageEl) close(false);
  });

  window.VYBORA_COMMENT_REACTIONS_PAGE = { open, close, isOpen };
})();
