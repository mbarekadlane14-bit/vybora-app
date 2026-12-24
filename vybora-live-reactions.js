/* ==========================================================================
 * VYBORA — ADVANCED LIVE REACTIONS & TAPPING SYSTEM (تكبيس)
 * - 5 Selectable Emotions: love, like, laugh, wow, angry
 * - Sticky selection + repeated tap-anywhere on live video area
 * - Floating rising emoji animations + ripple feedback
 * - Accurate separation: Total Taps vs Unique Participants
 * - Host Reaction Analytics Drawer (إحصائيات التفاعلات)
 * - Host-controlled Visibility Permissions: host_only | everyone | totals_only
 * - Combined Guest Requests & Friends Drawer
 * - Zero fake data: all counts come strictly from real taps / DB rows
 * ========================================================================== */
(() => {
  'use strict';

  const REACTIONS = [
    { key: 'love',  emoji: '❤️', ar: 'أحببته',  en: 'Love',  fr: 'J’adore', tr: 'Harika' },
    { key: 'like',  emoji: '👍', ar: 'أعجبني',  en: 'Like',  fr: 'J’aime',  tr: 'Beğen' },
    { key: 'laugh', emoji: '😂', ar: 'أضحكني',  en: 'Laugh', fr: 'Haha',    tr: 'Haha' },
    { key: 'wow',   emoji: '😮', ar: 'أدهشني',  en: 'Wow',   fr: 'Waouh',   tr: 'Vay' },
    { key: 'angry', emoji: '😡', ar: 'أغضبني',  en: 'Angry', fr: 'Colère',  tr: 'Kızgın' }
  ];
  const RX_MAP = Object.fromEntries(REACTIONS.map(r => [r.key, r]));

  function lang() { return String(document.documentElement.lang || 'ar').slice(0, 2); }
  function L(ar, en, fr, tr) {
    const l = lang();
    if (l === 'ar') return ar;
    if (l === 'fr') return fr || en;
    if (l === 'tr') return tr || en;
    return en;
  }
  function rLabel(r) { return r[lang()] || r.en; }
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function fmt(n) {
    const num = Number(n) || 0;
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return String(num);
  }

  function createController({
    hostEl,
    videoWrap,
    session,
    stage,
    isHost = false,
    channelRef,
    getUser,
    guestQueue = [],
    onApproveGuest = null,
    onRejectGuest = null,
    onRequestGuest = null,
    api,
    toast
  }) {
    const state = {
      selected: 'love',
      visibility: session?.reaction_visibility || session?.settings?.reaction_visibility || 'host_only',
      activeDrawerTab: isHost ? 'analytics' : 'guests',
      activeRxCat: 'love',
      // Map<reactionKey, Map<userId, { name: string, taps: number }>>
      buckets: new Map(REACTIONS.map(r => [r.key, new Map()])),
      pendingFlush: new Map(), // Map<reactionKey, number>
      flushTimer: null,
      drawerEl: null,
      destroyed: false
    };

    function getBucket(key) {
      if (!state.buckets.has(key)) state.buckets.set(key, new Map());
      return state.buckets.get(key);
    }

    function addTaps(key, userId, name, delta = 1) {
      if (!RX_MAP[key]) return;
      const uid = String(userId || 'anon');
      const d = Math.max(1, Number(delta) || 1);
      const bucket = getBucket(key);
      const cur = bucket.get(uid) || { name: name || L('مشاهد', 'Viewer'), taps: 0 };
      cur.taps += d;
      if (name) cur.name = name;
      bucket.set(uid, cur);
    }

    function getStats(key) {
      const bucket = getBucket(key);
      let totalTaps = 0;
      const participants = [];
      bucket.forEach((v, uid) => {
        totalTaps += v.taps;
        participants.push({ userId: uid, name: v.name, taps: v.taps });
      });
      participants.sort((a, b) => b.taps - a.taps);
      return { totalTaps, uniqueCount: bucket.size, participants };
    }

    function spawnFloating(key, originX = null) {
      const meta = RX_MAP[key];
      if (!meta || !videoWrap) return;
      const el = document.createElement('span');
      el.className = 'vy-lr-float';
      el.textContent = meta.emoji;
      const drift = (Math.random() * 44 - 22).toFixed(0) + 'px';
      el.style.setProperty('--vy-drift', drift);
      if (originX != null) {
        const rect = videoWrap.getBoundingClientRect();
        const clamped = Math.max(24, Math.min(rect.width - 36, originX - rect.left));
        el.style.left = clamped + 'px';
      } else {
        el.style.right = (14 + Math.random() * 46) + 'px';
      }
      videoWrap.appendChild(el);
      setTimeout(() => el.remove(), 2150);
    }

    function spawnRipple(clientX, clientY) {
      if (!videoWrap) return;
      const rect = videoWrap.getBoundingClientRect();
      const rip = document.createElement('span');
      rip.className = 'vy-lr-tap-ripple';
      rip.style.left = (clientX - rect.left) + 'px';
      rip.style.top = (clientY - rect.top) + 'px';
      videoWrap.appendChild(rip);
      setTimeout(() => rip.remove(), 550);
    }

    // Batch DB persistence to vy_record_live_reaction_taps (atomic upsert)
    function queueDbFlush(key) {
      const prev = state.pendingFlush.get(key) || 0;
      state.pendingFlush.set(key, prev + 1);
      if (state.flushTimer) return;
      state.flushTimer = setTimeout(flushPendingTaps, 1100);
    }

    async function flushPendingTaps() {
      state.flushTimer = null;
      if (state.destroyed || !session?.id || typeof api !== 'function') return;
      const entries = [...state.pendingFlush.entries()];
      state.pendingFlush.clear();
      const me = getUser ? getUser() : {};
      for (const [key, delta] of entries) {
        if (delta <= 0) continue;
        try {
          await api('/rest/v1/rpc/vy_record_live_reaction_taps', {
            method: 'POST',
            body: JSON.stringify({
              p_session_id: session.id,
              p_reaction_type: key,
              p_delta: delta,
              p_display_name: me?.name || null
            })
          });
        } catch {
          // Non-blocking: realtime channel already delivered the taps
        }
      }
    }

    // Load real saved taps from Supabase (no fake data)
    async function hydrateFromDb() {
      if (!session?.id || typeof api !== 'function') return;
      try {
        if (isHost || state.visibility === 'everyone') {
          const rows = await api(`/rest/v1/vy_live_reaction_taps?session_id=eq.${encodeURIComponent(session.id)}&select=user_id,reaction_type,tap_count,display_name&order=tap_count.desc&limit=250`).catch(() => []);
          if (Array.isArray(rows)) {
            rows.forEach(r => {
              const b = getBucket(r.reaction_type);
              b.set(String(r.user_id), { name: r.display_name || L('مشاهد', 'Viewer'), taps: Number(r.tap_count) || 0 });
            });
            updateUI();
          }
        } else if (state.visibility === 'totals_only') {
          const totals = await api('/rest/v1/rpc/vy_get_live_reaction_totals', {
            method: 'POST',
            body: JSON.stringify({ p_session_id: session.id })
          }).catch(() => []);
          if (Array.isArray(totals)) {
            totals.forEach(t => {
              const b = getBucket(t.reaction_type);
              if (b.size === 0 && Number(t.total_taps) > 0) {
                b.set('__agg__', { name: L('إجمالي', 'Total'), taps: Number(t.total_taps) || 0 });
              }
            });
            updateUI();
          }
        }
      } catch {}
    }

    // Build Reaction Selector + Activity Bar inside videoWrap
    const panel = document.createElement('div');
    panel.className = 'vy-lr-panel';
    const actBar = document.createElement('div');
    actBar.className = 'vy-lr-activity-bar';
    const selector = document.createElement('div');
    selector.className = 'vy-lr-selector';
    selector.setAttribute('role', 'radiogroup');
    selector.setAttribute('aria-label', L('اختر تفاعلك', 'Choose reaction'));

    REACTIONS.forEach(r => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vy-lr-btn' + (r.key === state.selected ? ' selected' : '');
      btn.dataset.rx = r.key;
      btn.setAttribute('aria-pressed', r.key === state.selected ? 'true' : 'false');
      btn.innerHTML = `<span class="vy-lr-emo">${r.emoji}</span><span>${esc(rLabel(r))}</span><span class="vy-lr-cnt" data-cnt="${r.key}">0</span>`;
      btn.onclick = (e) => {
        e.stopPropagation();
        state.selected = r.key;
        selector.querySelectorAll('.vy-lr-btn').forEach(x => {
          const active = x.dataset.rx === r.key;
          x.classList.toggle('selected', active);
          x.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        // Selecting a reaction also fires 1 immediate tap for crisp feedback
        sendTap(r.key);
      };
      selector.appendChild(btn);
    });

    panel.appendChild(actBar);
    if (!isHost) {
      panel.appendChild(selector);
    }
    videoWrap?.appendChild(panel);

    // Optional "+ طلب جست / Request Guest" empty slot hint for viewers
    if (!isHost && typeof onRequestGuest === 'function') {
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'vy-live-guest-slot';
      slot.innerHTML = `<span style="font-size:20px;line-height:1">+</span><span>${esc(L('طلب جست', 'Request Guest'))}</span>`;
      slot.onclick = (e) => { e.stopPropagation(); onRequestGuest(); };
      videoWrap?.appendChild(slot);
    }

    function sendTap(key = state.selected, clientX = null, clientY = null) {
      if (state.destroyed || !RX_MAP[key]) return;
      const me = getUser ? getUser() : {};
      const myId = me?.id || 'viewer';
      const myName = me?.name || L('مشاهد', 'Viewer');
      addTaps(key, myId, myName, 1);
      spawnFloating(key, clientX);
      if (clientX != null && clientY != null) spawnRipple(clientX, clientY);
      const ch = typeof channelRef === 'function' ? channelRef() : channelRef;
      ch?.send?.('live_reaction_tap', {
        userId: myId,
        name: myName,
        reaction: key,
        delta: 1
      });
      queueDbFlush(key);
      updateUI();
    }

    // Repeated tap-anywhere (تكبيس) on live video area (viewers only)
    const onVideoTap = (e) => {
      if (isHost) return;
      if (e.target.closest('button, input, textarea, select, .vy-lr-panel, .vys-live-hud-top, .vys-live-chat-overlay, .vy-live-guest-slot')) return;
      sendTap(state.selected, e.clientX, e.clientY);
    };
    videoWrap?.addEventListener('pointerdown', onVideoTap);

    function updateActivityBar() {
      if (!actBar) return;
      const showEveryone = isHost || state.visibility === 'everyone';
      const showTotals = state.visibility === 'totals_only';
      if (!showEveryone && !showTotals) {
        actBar.innerHTML = '';
        return;
      }
      const items = REACTIONS.map(r => {
        const s = getStats(r.key);
        if (s.totalTaps <= 0) return '';
        if (showEveryone) {
          const top = s.participants.slice(0, 3).map(p => `${esc(p.name)} ${fmt(p.taps)}`).join(' · ');
          return `<span class="vy-lr-activity-chip">${r.emoji} <b>${fmt(s.totalTaps)}</b> ${top ? `<span style="opacity:.85">| ${top}</span>` : ''}</span>`;
        }
        return `<span class="vy-lr-activity-chip">${r.emoji} ${esc(rLabel(r))} <b>${fmt(s.totalTaps)}</b></span>`;
      }).filter(Boolean);
      actBar.innerHTML = items.join('');
    }

    function updateUI() {
      REACTIONS.forEach(r => {
        const s = getStats(r.key);
        const cntEl = selector.querySelector(`[data-cnt="${r.key}"]`);
        if (cntEl) cntEl.textContent = fmt(s.totalTaps);
      });
      updateActivityBar();
      if (state.drawerEl) renderDrawerBody();
    }

    function renderDrawerBody() {
      const body = state.drawerEl?.querySelector('#vyLrDrawerBody');
      if (!body) return;
      const canSeeNames = isHost || state.visibility === 'everyone';

      if (state.activeDrawerTab === 'analytics') {
        const statsCards = REACTIONS.map(r => {
          const s = getStats(r.key);
          return `<button type="button" class="vy-lr-stat-card ${state.activeRxCat === r.key ? 'active' : ''}" data-cat="${r.key}">
            <span class="emo">${r.emoji}</span>
            <b>${fmt(s.totalTaps)}</b>
            <small>${esc(rLabel(r))}</small>
            <small>${canSeeNames ? `${s.uniqueCount} ${esc(L('شخص', 'users'))}` : esc(L('إجمالي', 'total'))}</small>
          </button>`;
        }).join('');

        const activeStats = getStats(state.activeRxCat);
        const activeMeta = RX_MAP[state.activeRxCat] || REACTIONS[0];
        let participantsHtml = '';
        if (!canSeeNames) {
          participantsHtml = `<div class="vy-lr-part-row"><span>${esc(state.visibility === 'totals_only' ? L('أسماء المتفاعلين مخفية من قِبل صاحب البث', 'Participant names are hidden by the host') : L('إحصائيات المتفاعلين متاحة لصاحب البث فقط', 'Participant details are visible to the host only'))}</span></div>`;
        } else if (!activeStats.participants.length) {
          participantsHtml = `<div class="vy-lr-part-row"><span style="color:#b9add9">${esc(L('لا توجد تكبيسات لهذا التفاعل بعد.', 'No taps for this reaction yet.'))}</span></div>`;
        } else {
          participantsHtml = activeStats.participants.map(p => `
            <div class="vy-lr-part-row">
              <b>${activeMeta.emoji} ${esc(p.name)}</b>
              <span class="taps">${fmt(p.taps)} ${esc(L('تكبيسة', 'taps'))}</span>
            </div>
          `).join('');
        }

        const visHtml = isHost ? `
          <div class="vy-lr-vis-box">
            <b style="font-size:12.5px">🔐 ${esc(L('من يستطيع رؤية المتفاعلين؟', 'Who can see participants?'))}</b>
            <div class="vy-lr-vis-opts">
              ${[
                ['host_only', L('صاحب البث فقط', 'Host only')],
                ['everyone', L('الجميع', 'Everyone')],
                ['totals_only', L('إخفاء أسماء المتفاعلين', 'Totals only')]
              ].map(([k, lbl]) => `<button type="button" data-vis="${k}" class="${state.visibility === k ? 'active' : ''}">${esc(lbl)}</button>`).join('')}
            </div>
          </div>
        ` : '';

        body.innerHTML = `
          ${visHtml}
          <div class="vy-lr-stats-row">${statsCards}</div>
          <div style="font-size:12px;font-weight:800;color:#d6c9ff">${activeMeta.emoji} ${esc(rLabel(activeMeta))} — ${fmt(activeStats.totalTaps)} ${esc(L('تكبيسة', 'taps'))}${canSeeNames ? ` · ${activeStats.uniqueCount} ${esc(L('مشارك', 'unique'))}` : ''}</div>
          <div class="vy-lr-part-list">${participantsHtml}</div>
        `;

        body.querySelectorAll('[data-cat]').forEach(b => {
          b.onclick = () => { state.activeRxCat = b.dataset.cat; renderDrawerBody(); };
        });
        body.querySelectorAll('[data-vis]').forEach(b => {
          b.onclick = async () => {
            const nextVis = b.dataset.vis;
            const prevVis = state.visibility;
            state.visibility = nextVis;
            renderDrawerBody();
            updateActivityBar();
            const ch = typeof channelRef === 'function' ? channelRef() : channelRef;
            ch?.send?.('reaction_visibility_changed', { visibility: nextVis });
            if (session?.id && typeof api === 'function') {
              try {
                await api(`/rest/v1/vy_stage_live_sessions?id=eq.${encodeURIComponent(session.id)}`, {
                  method: 'PATCH',
                  headers: { Prefer: 'return=minimal' },
                  body: JSON.stringify({ reaction_visibility: nextVis })
                });
                toast?.(L('تم تحديث صلاحيات الرؤية', 'Visibility permission updated'));
              } catch (err) {
                state.visibility = prevVis;
                renderDrawerBody();
                updateActivityBar();
                toast?.(err?.message || L('تعذر حفظ الصلاحية', 'Failed to save permission'));
              }
            }
          };
        });
      } else {
        // Guests & Friends drawer tab
        const listHtml = guestQueue.length ? guestQueue.map((g, idx) => `
          <div class="vy-lr-part-row">
            <div>
              <b>${esc(g.name || L('مستخدم', 'User'))}</b>
              <div style="font-size:11px;color:#b9add9">${esc(g.status === 'accepted' ? L('تم القبول', 'Accepted') : L('بانتظار الموافقة', 'Pending request'))}</div>
            </div>
            ${isHost ? `<div style="display:flex;gap:6px">
              <button type="button" class="btn" style="padding:6px 10px;font-size:11px" data-lr-acc="${idx}">${esc(L('قبول', 'Accept'))}</button>
              <button type="button" class="btn secondary" style="padding:6px 10px;font-size:11px" data-lr-rej="${idx}">${esc(L('رفض', 'Reject'))}</button>
            </div>` : ''}
          </div>
        `).join('') : `<div class="vy-lr-part-row"><span style="color:#b9add9">${esc(L('لا توجد طلبات جست حالياً.', 'No guest requests right now.'))}</span></div>`;

        body.innerHTML = `
          ${!isHost && typeof onRequestGuest === 'function' ? `<button type="button" class="btn" id="vyLrSendGuestReq" style="width:100%;background:linear-gradient(135deg,#7c3aed,#ff214f)">+ ${esc(L('انضمام كـ جست • Request Guest', 'Request Guest'))}</button>` : ''}
          <div class="vy-lr-part-list">${listHtml}</div>
        `;
        body.querySelector('#vyLrSendGuestReq')?.addEventListener('click', () => onRequestGuest());
        body.querySelectorAll('[data-lr-acc]').forEach(b => {
          b.onclick = () => {
            const idx = Number(b.dataset.lrAcc);
            const g = guestQueue[idx];
            if (g) onApproveGuest?.(g, idx);
            renderDrawerBody();
          };
        });
        body.querySelectorAll('[data-lr-rej]').forEach(b => {
          b.onclick = () => {
            const idx = Number(b.dataset.lrRej);
            const g = guestQueue[idx];
            if (g) onRejectGuest?.(g, idx);
            renderDrawerBody();
          };
        });
      }
    }

    function openDrawer(defaultTab = null) {
      if (defaultTab) state.activeDrawerTab = defaultTab;
      if (state.drawerEl) { renderDrawerBody(); return; }
      const back = document.createElement('div');
      back.className = 'vy-lr-drawer-back';
      back.innerHTML = `
        <div class="vy-lr-drawer" role="dialog" aria-modal="true">
          <div class="vy-lr-drawer-head">
            <h3>${esc(isHost ? L('إحصائيات التفاعلات (صاحب البث)', 'Reaction Analytics (Host)') : L('التفاعلات وطلبات الجست', 'Reactions & Guest Drawer'))}</h3>
            <button type="button" class="iconbtn" id="vyLrDrawerClose" aria-label="Close">✕</button>
          </div>
          <div class="vy-lr-drawer-tabs">
            <button type="button" data-dtab="analytics" class="${state.activeDrawerTab === 'analytics' ? 'active' : ''}">📊 ${esc(L('التفاعلات والتكبيس', 'Reactions'))}</button>
            <button type="button" data-dtab="guests" class="${state.activeDrawerTab === 'guests' ? 'active' : ''}">👥 ${esc(L('طلبات الجست والأصدقاء', 'Guests & Friends'))}</button>
          </div>
          <div class="vy-lr-drawer-body" id="vyLrDrawerBody"></div>
        </div>
      `;
      document.body.appendChild(back);
      state.drawerEl = back;
      const close = () => { back.remove(); state.drawerEl = null; };
      back.addEventListener('click', e => { if (e.target === back) close(); });
      back.querySelector('#vyLrDrawerClose').onclick = close;
      back.querySelectorAll('[data-dtab]').forEach(b => {
        b.onclick = () => {
          state.activeDrawerTab = b.dataset.dtab;
          back.querySelectorAll('[data-dtab]').forEach(x => x.classList.toggle('active', x.dataset.dtab === state.activeDrawerTab));
          renderDrawerBody();
        };
      });
      renderDrawerBody();
    }

    function handleEvent(ev, data) {
      if (ev === 'live_reaction_tap' && data?.reaction) {
        addTaps(data.reaction, data.userId || 'viewer', data.name || L('مشاهد', 'Viewer'), Number(data.delta) || 1);
        spawnFloating(data.reaction);
        updateUI();
      } else if (ev === 'reaction_visibility_changed' && data?.visibility) {
        state.visibility = data.visibility;
        if (state.visibility === 'everyone') hydrateFromDb();
        updateUI();
      }
    }

    function destroy() {
      state.destroyed = true;
      if (state.flushTimer) clearTimeout(state.flushTimer);
      flushPendingTaps();
      videoWrap?.removeEventListener('pointerdown', onVideoTap);
      state.drawerEl?.remove();
      panel.remove();
    }

    // Initial real DB hydration
    hydrateFromDb();

    return {
      handleEvent,
      openDrawer,
      sendTap,
      updateUI,
      destroy
    };
  }

  window.VYBORA_LIVE_REACTIONS = {
    REACTIONS,
    createController
  };
})();
