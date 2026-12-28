/* VYBORA Batch 1 — Notifications center (vybora-batch1-notifications.js)
 * Independent Personal & Stage notification center:
 * - Page rebuild for #notificationsPage with #b1NotifCenter
 * - Single fixed 3-dot popover (per-item menu & header bell popover)
 * - Personal / Stage scope chips with strict separation
 * - All / Unread filter tabs & debounced search (300ms)
 * - Optimistic mark read/unread, real DB reporting, delete (with confirm)
 * - Navigate to original source without deleting the source
 * - Unread count badge refresh
 */
(function () {
  'use strict';
  const BR = () => window.VYBORA_BRIDGE || null;
  const $ = id => document.getElementById(id);
  const esc = (s) => {
    const v = String(s == null ? '' : s);
    return v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };
  const toast = (m) => {
    try {
      const b = BR();
      if (b && typeof b.toast === 'function') b.toast(m);
      else console.log(m);
    } catch (e) { console.log(m); }
  };
  const lang = () => {
    const b = BR();
    return String((b && b.state && b.state.lang) || document.documentElement.lang || 'ar').slice(0, 2).toLowerCase();
  };
  const L = (ar, en, fr, tr) => {
    const l = lang();
    if (l === 'ar') return ar;
    if (l === 'fr') return fr || en;
    if (l === 'tr') return tr || en;
    return en;
  };
  const t = (k) => {
    try { if (window.VYBORA_I18N && typeof window.VYBORA_I18N.t === 'function') return window.VYBORA_I18N.t(k); } catch (e) {}
    return k;
  };
  function uid() { const b = BR(); if (b && b.state && b.state.user && b.state.user.id) return b.state.user.id; return null; }
  async function api(path, opts) { const b = BR(); if (!b || typeof b.api !== 'function') return null; return b.api(path, opts || {}); }
  const apiP = (path, opts) => api(path, opts).catch(() => null);
  function rpcFail(res, fallback) {
    if (res && res.ok === false) throw new Error((res && (res.error || res.message)) || fallback);
  }

  /* ------------------------------------------------------------------ */
  /* exitStageModeClean (exported on window.VYBORA_B1_NOTIFICATIONS)    */
  /* ------------------------------------------------------------------ */
  function exitStageModeClean() {
    const S = window.VYBORA_STAGE ? (window.VYBORA_STAGE._state || null) : null;
    if (S) { S.active = { type: 'personal', stageId: null }; S._identityPickedAt = Date.now(); }
    try { localStorage.setItem('vybora_active_identity_v1', JSON.stringify({ type: 'personal', stageId: null })); } catch (e) {}
    document.body.classList.remove('vy-stage-mode');
    ['vyStageTopIdentity', 'vyTopIdentityDropdown', 'vyStageMobileNav', 'vyStageSideNav', 'vyStageDrawerHost'].forEach(id => {
      const el = document.getElementById(id);
      if (el && el.parentNode) el.parentNode.removeChild(el);
    });
    try {
      const b = BR();
      if (b && typeof b.api === 'function') {
        b.api('/rest/v1/rpc/vybora_set_active_identity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_mode: 'personal', p_stage_id: null })
        }).catch(() => {});
      }
    } catch (e) {}
    document.dispatchEvent(new CustomEvent('vy:identity-changed', { detail: { type: 'personal', stageId: null } }));
  }

  /* ------------------------------------------------------------------ */
  /* State                                                              */
  /* ------------------------------------------------------------------ */
  const state = {
    scopeType: 'personal',
    stageId: null,
    centerHost: null,
    filter: 'all',
    search: '',
    items: [],
    limit: 20,
    hasMore: false,
    debounceTimer: null,
    activeCenter: false,
    stages: [],
    popover: null,
    itemMenu: null,
    itemMenuNotifId: null
  };

  let _globalBound = false;

  function isStageNotif(n) {
    if (!n) return false;
    return !!(n.target_stage_id || (n.metadata && n.metadata.stage_id));
  }

  function notifStageId(n) {
    if (!n) return '';
    return String(n.target_stage_id || (n.metadata && n.metadata.stage_id) || '');
  }

  function setScopePersonal() {
    exitStageModeClean();
    state.scopeType = 'personal';
    state.stageId = null;
  }

  function setScopeStage(stageId) {
    state.scopeType = 'stage';
    state.stageId = stageId || null;
  }

  function openCenter(scope, host) {
    if (scope === null || scope === 'personal') setScopePersonal();
    else setScopeStage(scope);
    const target = host || $('b1NotifCenter');
    if (!target) return null;
    state.centerHost = target;
    state.activeCenter = true;
    target.innerHTML = buildCenterHTML();
    bindCenter(target);
    loadNotifications();
    if (!state.stages.length) loadStages();
    return target;
  }

  /* ------------------------------------------------------------------ */
  /* Data loading                                                       */
  /* ------------------------------------------------------------------ */
  async function fetchNotifications(offset) {
    const m = uid(); if (!m) return [];
    const off = Number(offset) || 0;
    const lim = off > 0 ? state.limit : 100;
    let rows = null;

    if (state.scopeType === 'personal') {
      rows = await apiP(`/rest/v1/notifications?recipient_id=eq.${encodeURIComponent(m)}&target_stage_id=is.null&select=*&order=created_at.desc&limit=${lim}&offset=${off}`);
      if (!Array.isArray(rows)) {
        rows = await apiP(`/rest/v1/notifications?recipient_id=eq.${encodeURIComponent(m)}&select=*&order=created_at.desc&limit=${lim}&offset=${off}`);
      }
      return Array.isArray(rows) ? rows.filter(n => !isStageNotif(n)) : [];
    }

    const sid = String(state.stageId || '');
    if (!sid) return [];
    rows = await apiP(`/rest/v1/notifications?recipient_id=eq.${encodeURIComponent(m)}&or=(target_stage_id.eq.${encodeURIComponent(sid)},metadata->>stage_id.eq.${encodeURIComponent(sid)})&select=*&order=created_at.desc&limit=${lim}&offset=${off}`);
    if (!Array.isArray(rows)) {
      rows = await apiP(`/rest/v1/notifications?recipient_id=eq.${encodeURIComponent(m)}&metadata->>stage_id=eq.${encodeURIComponent(sid)}&select=*&order=created_at.desc&limit=${lim}&offset=${off}`);
    }
    return Array.isArray(rows) ? rows.filter(n => notifStageId(n) === sid) : [];
  }

  async function loadNotifications() {
    const rows = await fetchNotifications(0);
    state.items = rows;
    state.hasMore = rows.length >= 100;
    renderList();
    updateLoadMoreBtn();
    refreshUnreadCount();
  }

  async function refreshUnreadCount() {
    const m = uid(); if (!m) return;
    try {
      const res = await api('/rest/v1/rpc/vybora_b1_notifications_unread_count', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_target_stage_id: scopeStageId() })
      });
      const n = (res && res.ok !== false && res.unread_count != null) ? Number(res.unread_count) || 0 : 0;
      const personalUnread = (res && res.personal_unread != null) ? Number(res.personal_unread) || 0 : n;
      document.querySelectorAll('[data-b1-bell]').forEach(el => {
        const badge = el.querySelector('.b1-bell-count') || el.querySelector('#notifBadge');
        if (badge) {
          badge.textContent = n > 99 ? '99+' : String(n);
          badge.classList.toggle('hidden', n === 0);
        }
      });
      const topBadge = $('notifBadge');
      if (topBadge) {
        topBadge.textContent = personalUnread > 99 ? '99+' : String(personalUnread);
        topBadge.classList.toggle('hidden', personalUnread === 0);
      }
      const b = BR();
      if (b && typeof b.mountStageNotificationBadge === 'function') {
        try { b.mountStageNotificationBadge(); } catch (e) {}
      }
    } catch (e) {}
  }

  async function fetchManageableStages() {
    const b = BR(); if (!b || !b.state || !b.state.user || !b.state.user.id) return [];
    try {
      const rows = await api(`/rest/v1/vy_stages?owner_user_id=eq.${encodeURIComponent(b.state.user.id)}&status=neq.deleted&select=id,name,handle`);
      return Array.isArray(rows) ? rows : [];
    } catch (e) { return []; }
  }

  /* ------------------------------------------------------------------ */
  /* Center UI HTML                                                     */
  /* ------------------------------------------------------------------ */
  function buildCenterHTML() {
    const stageChips = state.stages.map(s => {
      const active = state.scopeType === 'stage' && String(state.stageId) === String(s.id);
      return `<button type="button" class="b1-chip ${active ? 'active' : ''}" data-b1-scope="stage" data-b1-stage-id="${esc(s.id)}">${esc(s.name || s.handle || 'Stage')}</button>`;
    }).join('');
    return `<div class="b1-notif-center">
      <div class="b1-notif-head">
        <div class="b1-notif-title">${esc(L('الإشعارات', 'Notifications', 'Notifications', 'Bildirimler'))}</div>
        <div class="b1-notif-chips">
          <button type="button" class="b1-chip ${state.scopeType === 'personal' ? 'active' : ''}" data-b1-scope="personal">${esc(L('شخصي', 'Personal', 'Personnel', 'Kişisel'))}</button>
          ${stageChips}
        </div>
        <div class="b1-notif-tabs">
          <button type="button" class="b1-tab ${state.filter === 'all' ? 'active' : ''}" data-b1-ftab="all">${esc(L('الكل', 'All', 'Tout', 'Tümü'))}</button>
          <button type="button" class="b1-tab ${state.filter === 'unread' ? 'active' : ''}" data-b1-ftab="unread">${esc(L('غير مقروءة', 'Unread', 'Non lues', 'Okunmamış'))}</button>
        </div>
        <input type="text" class="b1-notif-search" id="b1NotifSearch" value="${esc(state.search)}" placeholder="${esc(L('ابحث في الإشعارات…', 'Search notifications…', 'Rechercher…', 'Ara…'))}" autocomplete="off">
        <div class="b1-notif-toolbar">
          <button type="button" class="btn" id="b1NotifMarkAllRead" data-b1-action="markAllRead">${esc(L('تحديد الكل كمقروء', 'Mark all read', 'Tout marquer comme lu', 'Tümünü okundu say'))}</button>
          <button type="button" class="btn secondary" id="b1NotifMarkAllUnread" data-b1-action="markAllUnread">${esc(L('تحديد الكل كغير مقروء', 'Mark all unread', 'Tout marquer non lu', 'Tümünü okunmamış say'))}</button>
          <button type="button" class="btn secondary" id="b1NotifRefreshBtn" data-b1-action="refresh">${esc(L('تحديث', 'Refresh', 'Actualiser', 'Yenile'))}</button>
          <button type="button" class="btn secondary" id="b1NotifLoadMoreBtn" data-b1-action="loadMore" style="${state.hasMore ? '' : 'display:none'}">${esc(L('تحميل المزيد', 'Load more', 'Charger plus', 'Daha fazla'))}</button>
          <button type="button" id="b1NotifBell" class="b1-notif-bell" data-b1-bell="1" title="${esc(L('الإشعارات', 'Notifications', 'Notifications', 'Bildirimler'))}">•••<span class="b1-bell-count hidden">0</span></button>
        </div>
      </div>
      <div id="b1NotifList" class="b1-notif-list"></div>
    </div>`;
  }

  function loadStages() {
    fetchManageableStages().then(rows => {
      state.stages = rows || [];
      if (state.centerHost && state.activeCenter) {
        const chipsHost = state.centerHost.querySelector('.b1-notif-chips');
        if (chipsHost) {
          chipsHost.innerHTML = `<button type="button" class="b1-chip ${state.scopeType === 'personal' ? 'active' : ''}" data-b1-scope="personal">${esc(L('شخصي', 'Personal', 'Personnel', 'Kişisel'))}</button>`
            + state.stages.map(s => {
              const active = state.scopeType === 'stage' && String(state.stageId) === String(s.id);
              return `<button type="button" class="b1-chip ${active ? 'active' : ''}" data-b1-scope="stage" data-b1-stage-id="${esc(s.id)}">${esc(s.name || s.handle || 'Stage')}</button>`;
            }).join('');
        }
      }
    }).catch(() => {});
  }

  function updateLoadMoreBtn() {
    const btn = $('b1NotifLoadMoreBtn');
    if (btn) btn.style.display = state.hasMore ? '' : 'none';
  }

  function bindCenter(root) {
    if (!root || root.dataset.b1NotifBound === '1') return;
    root.dataset.b1NotifBound = '1';
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-b1-scope], [data-b1-ftab], [data-b1-action]');
      if (!btn) return;
      if (btn.dataset.b1Scope) {
        if (btn.dataset.b1Scope === 'personal') setScopePersonal();
        else setScopeStage(btn.dataset.b1StageId);
        state.search = '';
        openCenter(state.scopeType === 'personal' ? null : state.stageId, root);
        return;
      }
      if (btn.dataset.b1Ftab) {
        state.filter = btn.dataset.b1Ftab;
        root.querySelectorAll('[data-b1-ftab]').forEach(el => {
          el.classList.toggle('active', el.dataset.b1Ftab === state.filter);
        });
        renderList();
        return;
      }
      const a = btn.dataset.b1Action;
      if (a === 'refresh') { loadNotifications(); return; }
      if (a === 'loadMore') { loadMore(); return; }
      if (a === 'markAllRead') { markAllRead(); return; }
      if (a === 'markAllUnread') { markAllUnread(); return; }
    });
    root.addEventListener('input', (e) => {
      const inp = e.target.closest('#b1NotifSearch');
      if (!inp) return;
      if (state.debounceTimer) clearTimeout(state.debounceTimer);
      state.debounceTimer = setTimeout(() => {
        state.search = inp.value;
        renderList();
      }, 300);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Filtering, rows, single fixed per-item menu popover                */
  /* ------------------------------------------------------------------ */
  function applyFilters() {
    const q = state.search.trim().toLowerCase();
    const out = [];
    state.items.forEach(n => {
      if (state.filter === 'unread' && n.is_read) return;
      if (q) {
        const hay = [n.message, n.content, n.notification_type, n.actor_name, n.actor_full_name, n.actor && n.actor.full_name].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return;
      }
      out.push(n);
    });
    return out;
  }

  function notifTitle(n) {
    if (isStageNotif(n)) return L('إشعار المسرح', 'Stage notification', 'Notification de Stage', 'Stage bildirimi');
    return L('إشعار', 'Notification', 'Notification', 'Bildirim');
  }

  function notifText(n) {
    const raw = String(n.message || n.content || n.notification_type || '');
    const map = {
      friend_request: L('طلب صداقة جديد', 'New friend request', 'Nouvelle demande d’ami', 'Yeni arkadaşlık isteği'),
      friend_accepted: L('تم قبول طلب الصداقة', 'Friend request accepted', 'Demande d’ami acceptée', 'Arkadaşlık isteği kabul edildi'),
      stage_follow: L('متابعة جديدة للمسرح', 'New Stage follower', 'Nouvel abonné Stage', 'Yeni Stage takipçisi'),
      stage_follow_request: L('طلب متابعة للمسرح', 'New Stage follow request', 'Demande d’abonnement Stage', 'Stage takip isteği'),
      comment: L('تعليق جديد', 'New comment', 'Nouveau commentaire', 'Yeni yorum'),
      like: L('تفاعل جديد', 'New reaction', 'Nouvelle réaction', 'Yeni tepki')
    };
    return map[raw] || raw;
  }

  function rowHTML(n) {
    const unread = n.is_read ? '' : ' unread';
    const time = n.created_at ? new Date(n.created_at).toLocaleString() : '';
    return `<div class="b1-notif-row${unread}" data-b1-notif-id="${esc(n.id)}">
      <div class="b1-notif-row-main" data-b1-notif-action="open_source" data-b1-notif-id="${esc(n.id)}">
        <b>${esc(notifTitle(n))}</b>
        <span>${esc(notifText(n))}</span>
        ${time ? `<small class="muted">${esc(time)}</small>` : ''}
      </div>
      <button type="button" class="b1-notif-menu-btn" aria-label="${esc(L('خيارات الإشعار', 'Notification actions', 'Actions', 'İşlemler'))}" data-b1-notif-menu="${esc(n.id)}">•••</button>
    </div>`;
  }

  function renderList() {
    const items = applyFilters();
    const html = items.map(rowHTML).join('') || `<div class="b1-empty">${esc(L('لا توجد إشعارات بعد.', 'No notifications yet.', 'Aucune notification.', 'Henüz bildirim yok.'))}</div>`;
    const list = $('b1NotifList');
    if (list) list.innerHTML = html;
    const popList = $('b1NotifPopList');
    if (popList) popList.innerHTML = html;
  }

  function closeItemMenu() {
    if (state.itemMenu) state.itemMenu.style.display = 'none';
    state.itemMenuNotifId = null;
  }

  function openItemMenu(anchor, notif) {
    if (!state.itemMenu) {
      const menu = document.createElement('div');
      menu.id = 'b1NotifItemMenu';
      menu.className = 'b1-notif-menu';
      menu.style.display = 'none';
      menu.style.zIndex = '10055';
      document.body.appendChild(menu);
      state.itemMenu = menu;
    }
    const menu = state.itemMenu;
    if (state.itemMenuNotifId === String(notif.id) && menu.style.display === 'block') {
      closeItemMenu();
      return;
    }
    state.itemMenuNotifId = String(notif.id);
    menu.innerHTML = `
      <button type="button" data-b1-notif-action="open_source" data-b1-notif-id="${esc(notif.id)}">${esc(L('فتح المصدر الأصلي', 'Open original source', 'Ouvrir la source', 'Kaynağı aç'))}</button>
      ${notif.is_read
        ? `<button type="button" data-b1-notif-action="mark_unread" data-b1-notif-id="${esc(notif.id)}">${esc(L('تحديد كغير مقروء', 'Mark unread', 'Marquer non lu', 'Okunmamış say'))}</button>`
        : `<button type="button" data-b1-notif-action="mark_read" data-b1-notif-id="${esc(notif.id)}">${esc(L('تحديد كمقروء', 'Mark read', 'Marquer lu', 'Okundu say'))}</button>`}
      <button type="button" data-b1-notif-action="report" data-b1-notif-id="${esc(notif.id)}">${esc(L('إبلاغ', 'Report', 'Signaler', 'Bildir'))}</button>
      <button type="button" class="b1-danger-btn" data-b1-notif-action="delete" data-b1-notif-id="${esc(notif.id)}">${esc(L('حذف', 'Delete', 'Supprimer', 'Sil'))}</button>
    `;
    menu.style.display = 'block';
    const r = anchor.getBoundingClientRect();
    const vw = window.innerWidth || 360;
    const vh = window.innerHeight || 640;
    const mw = menu.offsetWidth || 200;
    const mh = menu.offsetHeight || 160;
    let left = r.right - mw;
    let top = r.bottom + 6;
    if (left < 8) left = 8;
    if (left + mw > vw - 8) left = vw - mw - 8;
    if (top + mh > vh - 8) top = Math.max(8, r.top - mh - 6);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }

  /* ------------------------------------------------------------------ */
  /* Actions with optimistic update + rollback + error toast            */
  /* ------------------------------------------------------------------ */
  async function setNotifRead(n, read) {
    const prev = n.is_read;
    n.is_read = !!read;
    renderList();
    try {
      const res = await api('/rest/v1/notifications?id=eq.' + encodeURIComponent(n.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_read: !!read, read_at: read ? new Date().toISOString() : null })
      });
      rpcFail(res, 'Failed to update notification');
      refreshUnreadCount();
    } catch (e) {
      n.is_read = prev;
      renderList();
      toast('Failed to update notification: ' + (e && e.message ? e.message : e));
    }
  }

  async function deleteNotification(n) {
    if (!window.confirm(L('حذف هذا الإشعار؟ سيتم حذف الإشعار فقط ولن يتأثر المحتوى الأصلي.', 'Delete this notification? Only the notification will be deleted.', 'Supprimer cette notification ?', 'Bu bildirim silinsin mi?'))) return;
    const snapshot = state.items.slice();
    const idx = state.items.indexOf(n);
    if (idx >= 0) state.items.splice(idx, 1);
    renderList();
    try {
      const res = await api('/rest/v1/notifications?id=eq.' + encodeURIComponent(n.id), { method: 'DELETE' });
      rpcFail(res, 'Failed to delete notification');
      refreshUnreadCount();
    } catch (e) {
      state.items = snapshot;
      renderList();
      toast('Failed to delete notification: ' + (e && e.message ? e.message : e));
    }
  }

  function openReportModal(n) {
    const overlay = document.createElement('div');
    overlay.className = 'b1-modal-back';
    overlay.innerHTML = `<div class="b1-modal b1-modal-card">
      <div class="b1-modal-head">${esc(L('الإبلاغ عن إشعار', 'Report notification', 'Signaler la notification', 'Bildirimi şikayet et'))}</div>
      <div class="b1-modal-body">
        <label class="b1-field">${esc(L('السبب', 'Reason', 'Raison', 'Neden'))}
          <select id="b1ReportReason" class="b1-form-select">
            <option value="spam">${esc(L('محتوى مزعج', 'Spam', 'Spam', 'Spam'))}</option>
            <option value="abuse">${esc(L('إساءة', 'Abuse', 'Abus', 'Kötüye kullanım'))}</option>
            <option value="misinformation">${esc(L('معلومات مضللة', 'Misinformation', 'Désinformation', 'Yanlış bilgi'))}</option>
            <option value="other">${esc(L('أخرى', 'Other', 'Autre', 'Diğer'))}</option>
          </select>
        </label>
        <label class="b1-field">${esc(L('الفئة', 'Category', 'Catégorie', 'Kategori'))}
          <select id="b1ReportCategory" class="b1-form-select">
            <option value="spam">${esc(L('محتوى مزعج', 'Spam', 'Spam', 'Spam'))}</option>
            <option value="abuse">${esc(L('إساءة', 'Abuse', 'Abus', 'Kötüye kullanım'))}</option>
            <option value="misinformation">${esc(L('معلومات مضللة', 'Misinformation', 'Désinformation', 'Yanlış bilgi'))}</option>
            <option value="other">${esc(L('أخرى', 'Other', 'Autre', 'Diğer'))}</option>
          </select>
        </label>
        <label class="b1-field">${esc(L('التفاصيل', 'Details', 'Détails', 'Detaylar'))}
          <textarea id="b1ReportDetails" rows="3" placeholder="${esc(L('تفاصيل إضافية (اختياري)…', 'Optional details…', 'Détails (optionnel)…', 'Detaylar…'))}"></textarea>
        </label>
      </div>
      <div class="b1-modal-actions">
        <button type="button" class="btn secondary" id="b1ReportCancel">${esc(L('إلغاء', 'Cancel', 'Annuler', 'İptal'))}</button>
        <button type="button" class="btn" id="b1ReportSubmit">${esc(L('إرسال', 'Send', 'Envoyer', 'Gönder'))}</button>
      </div>
    </div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); };
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    overlay.querySelector('#b1ReportCancel').onclick = close;
    overlay.querySelector('#b1ReportSubmit').onclick = async () => {
      const reason = overlay.querySelector('#b1ReportReason').value;
      const category = overlay.querySelector('#b1ReportCategory').value;
      const details = overlay.querySelector('#b1ReportDetails').value;
      try {
        const res = await api('/rest/v1/rpc/vy_b1_report_notification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            p_notification_id: n.id,
            p_reason: reason,
            p_details: details,
            p_category: category
          })
        });
        rpcFail(res, 'Failed to report notification');
        toast('Report submitted');
        close();
      } catch (e) {
        toast('Failed to report notification: ' + (e && e.message ? e.message : e));
      }
    };
  }

  function openNotificationSource(n) {
    if (!n) return;
    const md = n.metadata || {};
    const type = String(n.notification_type || '');
    const b = BR();
    if (md.stage_id || n.target_stage_id || type.indexOf('stage') >= 0) {
      const sid = n.target_stage_id || md.stage_id || n.stage_id;
      if (sid && window.VYBORA_STAGE && typeof window.VYBORA_STAGE.openStage === 'function') {
        window.VYBORA_STAGE.openStage(sid);
        return;
      }
      if (b && b.navigate) b.navigate('stageView');
      return;
    }
    if (md.post_id || md.comment_id || type.indexOf('comment') >= 0 || type.indexOf('like') >= 0) {
      const pid = md.post_id || n.post_id;
      if (pid && b && typeof b.vyOpenPost === 'function') { b.vyOpenPost(pid); return; }
      if (b && b.navigate) b.navigate('home');
      return;
    }
    if (type.indexOf('friend') >= 0) {
      if (b && b.navigate) b.navigate('friends');
      return;
    }
    const actorId = n.actor_id || n.sender_id || n.from_user_id || md.actor_id;
    if (actorId && b && typeof b.vyOpenProfile === 'function') { b.vyOpenProfile(actorId); return; }
    if (b && b.navigate) b.navigate('messages');
  }

  function scopeStageId() {
    return (state.scopeType === 'stage') ? state.stageId : null;
  }

  async function markAllRead() {
    const stageId = scopeStageId();
    try {
      const res = await api('/rest/v1/rpc/vy_b1_notifications_mark_all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_target_stage_id: stageId, p_all: true, p_read: true })
      });
      rpcFail(res, 'Failed to mark all read');
      state.items.forEach(n => { n.is_read = true; });
      renderList();
      refreshUnreadCount();
    } catch (e) { toast('Failed to mark all read: ' + (e && e.message ? e.message : e)); }
  }

  async function markAllUnread() {
    const stageId = scopeStageId();
    try {
      const res = await api('/rest/v1/rpc/vy_b1_notifications_mark_all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_target_stage_id: stageId, p_all: true, p_read: false })
      });
      rpcFail(res, 'Failed to mark all unread');
      state.items.forEach(n => { n.is_read = false; });
      renderList();
      refreshUnreadCount();
    } catch (e) { toast('Failed to mark all unread: ' + (e && e.message ? e.message : e)); }
  }

  async function loadMore() {
    const rows = await fetchNotifications(state.items.length);
    if (!Array.isArray(rows) || !rows.length) {
      state.hasMore = false;
      updateLoadMoreBtn();
      return;
    }
    const seen = new Set(state.items.map(x => String(x.id)));
    rows.forEach(r => { if (!seen.has(String(r.id))) state.items.push(r); });
    state.hasMore = rows.length >= state.limit;
    renderList();
    updateLoadMoreBtn();
  }

  /* ------------------------------------------------------------------ */
  /* Popover: single fixed bell popover (z-index 10050)                 */
  /* ------------------------------------------------------------------ */
  function positionPopover() {
    const el = state.popover;
    if (!el) return;
    const anchor = $('b1NotifBell');
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    const vw = window.innerWidth || 360;
    const vh = window.innerHeight || 640;
    let left = r.right - Math.min(340, vw - 16);
    let top = r.bottom + 8;
    if (top + (el.offsetHeight || 220) > vh) top = Math.max(8, r.top - (el.offsetHeight || 220) - 8);
    if (left < 8) left = 8;
    if (left + 340 > vw) left = Math.max(8, vw - 348);
    el.style.left = left + 'px';
    el.style.top = top + 'px';
  }

  function mountPopover() {
    if (state.popover) return state.popover;
    const el = document.createElement('div');
    el.id = 'b1NotifPop';
    el.className = 'b1-notif-pop';
    el.style.display = 'none';
    el.style.zIndex = '10050';
    el.innerHTML = '<div id="b1NotifPopList" class="b1-notif-list"></div>';
    document.body.appendChild(el);
    state.popover = el;
    return el;
  }

  function togglePopover() {
    const el = state.popover || mountPopover();
    if (!el) return;
    if (el.style.display === 'none') {
      el.style.display = 'block';
      positionPopover();
      renderList();
    } else {
      el.style.display = 'none';
    }
  }

  function closePopover() {
    if (state.popover) state.popover.style.display = 'none';
  }

  /* ------------------------------------------------------------------ */
  /* Rebuild #notificationsPage with #b1NotifCenter + hidden sink       */
  /* ------------------------------------------------------------------ */
  function bindGlobalEvents() {
    if (_globalBound) return;
    _globalBound = true;

    document.addEventListener('click', (e) => {
      const bell = e.target.closest('#b1NotifBell');
      if (bell) {
        e.stopPropagation();
        togglePopover();
        return;
      }

      const menuBtn = e.target.closest('[data-b1-notif-menu]');
      if (menuBtn) {
        e.stopPropagation();
        const id = menuBtn.dataset.b1NotifMenu;
        const n = state.items.find(x => String(x.id) === String(id));
        if (n) openItemMenu(menuBtn, n);
        return;
      }

      const actBtn = e.target.closest('[data-b1-notif-action]');
      if (actBtn) {
        const id = actBtn.dataset.b1NotifId || actBtn.closest('[data-b1-notif-id]')?.dataset.b1NotifId;
        const n = id ? state.items.find(x => String(x.id) === String(id)) : null;
        if (!n) return;
        const a = actBtn.dataset.b1NotifAction;
        closeItemMenu();
        if (a === 'open_source') openNotificationSource(n);
        else if (a === 'mark_read') setNotifRead(n, true);
        else if (a === 'mark_unread') setNotifRead(n, false);
        else if (a === 'report') openReportModal(n);
        else if (a === 'delete') deleteNotification(n);
        return;
      }

      const b1Btn = e.target.closest('[data-b1-action]');
      if (b1Btn) {
        const a = b1Btn.dataset.b1Action;
        if (a === 'refreshNotifs') { loadNotifications(); }
      }
    });

    document.addEventListener('pointerdown', (e) => {
      if (state.popover && state.popover.style.display !== 'none') {
        const bell = $('b1NotifBell');
        if (!state.popover.contains(e.target) && !(bell && bell.contains(e.target))) {
          closePopover();
        }
      }
      if (state.itemMenu && state.itemMenu.style.display !== 'none') {
        if (!state.itemMenu.contains(e.target) && !e.target.closest('[data-b1-notif-menu]')) {
          closeItemMenu();
        }
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closePopover();
        closeItemMenu();
      }
    });

    window.addEventListener('scroll', () => { closePopover(); closeItemMenu(); }, true);
    window.addEventListener('resize', () => { closePopover(); closeItemMenu(); });
  }

  function rebuildNotificationsPage() {
    const page = $('notificationsPage');
    if (!page) return;
    page.innerHTML = `<div class="page-head"><h2>${esc(L('الإشعارات', 'Notifications', 'Notifications', 'Bildirimler'))}</h2><button type="button" class="btn secondary" id="refreshNotifs" data-b1-action="refreshNotifs">${esc(L('تحديث', 'Refresh', 'Actualiser', 'Yenile'))}</button></div><div id="b1NotifCenter"></div><div id="notificationList" style="display:none!important" aria-hidden="true"></div>`;
    if (state.activeCenter || state.scopeType) {
      openCenter(state.scopeType === 'personal' ? null : state.stageId, $('b1NotifCenter'));
    }
  }

  /* ------------------------------------------------------------------ */
  /* ensureB1Shell (MutationObserver microtask rebuild)                 */
  /* ------------------------------------------------------------------ */
  function ensureB1Shell() {
    const b = BR();
    if (!b || !b.state || !b.state.page) return;
    if (!state.activeCenter) return;
    if (b.state.page === 'notifications') {
      if (!$('b1NotifCenter')) rebuildNotificationsPage();
      return;
    }
    if (b.state.page === 'friends') {
      if (!$('b1FriendsRoot') && window.VYBORA_B1_RELATIONSHIPS && typeof window.VYBORA_B1_RELATIONSHIPS.rebuildFriendsPage === 'function') {
        window.VYBORA_B1_RELATIONSHIPS.rebuildFriendsPage();
      }
    }
  }

  function watchB1Shell() {
    let guard = false;
    function check() { if (guard) return; guard = true; try { ensureB1Shell(); } finally { guard = false; } }
    const mo = new MutationObserver(() => { queueMicrotask(check); });
    ['friendsPage', 'notificationsPage'].forEach(id => {
      const el = document.getElementById(id);
      if (el) mo.observe(el, { childList: true });
    });
  }

  /* ------------------------------------------------------------------ */
  /* BR.navigate wrapper (never intercepts 'stageView')                 */
  /* ------------------------------------------------------------------ */
  let prevNav = null;
  let _navInstalled = false;
  function ourNavigate() {
    const page = arguments[0];
    if (page !== 'notifications') {
      return prevNav ? prevNav.apply(this, arguments) : undefined;
    }
    if (window.__VY_NAV_ACTIVE__) {
      return typeof window.__VY_BASE_NAVIGATE__ === 'function'
        ? window.__VY_BASE_NAVIGATE__.apply(this, arguments)
        : undefined;
    }
    window.__VY_NAV_ACTIVE__ = true;
    try {
      exitStageModeClean();
      try {
        const base = prevNav || window.__VY_BASE_NAVIGATE__;
        if (typeof base === 'function') base.apply(this, arguments);
      } catch (e) {}
      rebuildNotificationsPage();
      openCenter(null, $('b1NotifCenter'));
      return undefined;
    } finally {
      window.__VY_NAV_ACTIVE__ = false;
    }
  }
  ourNavigate._b1NotifWrapped = true;

  function installBridge() {
    const b = BR();
    if (!b || typeof b.navigate !== 'function') return;
    if (_navInstalled || b.navigate._b1NotifWrapped) return;
    if (typeof window.__VY_BASE_NAVIGATE__ !== 'function') {
      window.__VY_BASE_NAVIGATE__ = b.navigate;
    }
    prevNav = b.navigate;
    _navInstalled = true;
    try { b.navigate = ourNavigate; } catch (e) {}
  }

  function boot() {
    bindGlobalEvents();
    installBridge();
    mountPopover();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0));
  } else {
    boot();
  }
  window.addEventListener('load', () => setTimeout(boot, 0));

  /* ------------------------------------------------------------------ */
  /* Stage center render (Stage centers never auto-mark read)           */
  /* ------------------------------------------------------------------ */
  function renderStageInto(root, stageId) {
    bindGlobalEvents();
    setScopeStage(stageId);
    const target = root || $('b1NotifCenter');
    if (!target) return null;
    state.centerHost = target;
    state.activeCenter = true;
    target.innerHTML = buildCenterHTML();
    bindCenter(target);
    loadNotifications();
    if (!state.stages.length) loadStages();
    return target;
  }

  /* ------------------------------------------------------------------ */
  /* Exports                                                            */
  /* ------------------------------------------------------------------ */
  window.VYBORA_B1_NOTIFICATIONS = {
    exitStageModeClean,
    renderStageInto,
    openCenter,
    rebuildNotificationsPage,
    ensureB1Shell,
    fetchManageableStages,
    refreshUnreadCount,
    state
  };

  loadStages();
  watchB1Shell();
  bindGlobalEvents();
})();
