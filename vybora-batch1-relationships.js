/* VYBORA Batch 1 — Relationships (vybora-batch1-relationships.js)
 * Part B: Personal Friend Management
 *   - Friends, Incoming requests, Sent requests, Suggestions, Blocked users
 *   - Uses vy_b1_friend_relationships / vy_b1_friend_action / vy_b1_open_personal_dm
 *   - Avatars with initials fallback, 300ms debounced search, refresh, restore suggestions
 * Part C: Independent Stage Follower / Following Management
 *   - Followers, Pending follow requests (managers), Following Stages, Suggested Stages
 *   - Follow / Unfollow as Personal or managed Stage, Remove follower, Approve/Reject
 *   - Zero friend requests in Stages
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
  function rpcFail(res, fallback) {
    if (res && res.ok === false) throw new Error((res && (res.error || res.message)) || fallback);
  }

  let _globalBound = false;

  /* ------------------------------------------------------------------ */
  /* Personal Friend Management State                                   */
  /* ------------------------------------------------------------------ */
  const state = {
    tab: 'friends',
    search: '',
    debounceTimer: null,
    friends: [],
    incoming: [],
    sent: [],
    suggestions: [],
    blocked: [],
    profiles: {},
    counts: { friends: 0, incoming: 0, sent: 0, suggestions: 0, blocked: 0 },
    stageRelationshipsPending: null
  };

  async function fetchProfiles(ids) {
    const map = {};
    const uniq = [...new Set((ids || []).filter(Boolean))];
    if (!uniq.length) return map;
    try {
      const q = uniq.map(encodeURIComponent).join(',');
      const rows = await api(`/rest/v1/profiles?id=in.(${q})&select=id,full_name,username,avatar_url,is_verified`);
      (rows || []).forEach(p => { map[p.id] = p; });
    } catch (e) {}
    return map;
  }

  async function fetchLists() {
    const me = uid(); if (!me) return;

    // Primary path: single RPC returning exact Personal relationships
    try {
      const res = await api('/rest/v1/rpc/vy_b1_friend_relationships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });
      if (res && res.ok !== false && Array.isArray(res.friends)) {
        state.friends = res.friends || [];
        state.incoming = res.incoming || [];
        state.sent = res.sent || [];
        state.suggestions = res.suggestions || [];
        state.blocked = res.blocked || [];
        state.counts = res.counts || {
          friends: state.friends.length,
          incoming: state.incoming.length,
          sent: state.sent.length,
          suggestions: state.suggestions.length,
          blocked: state.blocked.length
        };
        const map = {};
        [...state.friends, ...state.incoming, ...state.sent, ...state.suggestions, ...state.blocked].forEach(r => {
          const id = r.user_id || r.sender_id || r.receiver_id;
          if (id) map[id] = { id, full_name: r.full_name, username: r.username, avatar_url: r.avatar_url, is_verified: r.is_verified };
        });
        state.profiles = map;
        return;
      }
    } catch (e) {}

    // Fallback: query real tables directly (friend_requests & blocked_users)
    try {
      const [reqs, blockedRows] = await Promise.all([
        api(`/rest/v1/friend_requests?or=(sender_id.eq.${encodeURIComponent(me)},receiver_id.eq.${encodeURIComponent(me)})&select=*`).catch(() => []),
        api(`/rest/v1/blocked_users?blocker_id=eq.${encodeURIComponent(me)}&select=blocked_id,created_at`).catch(() => [])
      ]);
      const allReqs = Array.isArray(reqs) ? reqs : [];
      const blockedList = Array.isArray(blockedRows) ? blockedRows : [];
      const blockedIds = new Set(blockedList.map(b => String(b.blocked_id)));

      state.friends = allReqs
        .filter(r => r.status === 'accepted')
        .map(r => ({
          ...r,
          user_id: String(r.sender_id) === String(me) ? r.receiver_id : r.sender_id
        }))
        .filter(r => !blockedIds.has(String(r.user_id)));

      state.incoming = allReqs
        .filter(r => r.status === 'pending' && String(r.receiver_id) === String(me))
        .map(r => ({ ...r, user_id: r.sender_id }))
        .filter(r => !blockedIds.has(String(r.user_id)));

      state.sent = allReqs
        .filter(r => r.status === 'pending' && String(r.sender_id) === String(me))
        .map(r => ({ ...r, user_id: r.receiver_id }));

      state.blocked = blockedList.map(b => ({ user_id: b.blocked_id, created_at: b.created_at }));
      state.suggestions = [];

      const ids = [];
      [...state.friends, ...state.incoming, ...state.sent, ...state.blocked].forEach(r => ids.push(r.user_id));
      state.profiles = await fetchProfiles(ids);
      state.counts = {
        friends: state.friends.length,
        incoming: state.incoming.length,
        sent: state.sent.length,
        suggestions: state.suggestions.length,
        blocked: state.blocked.length
      };
    } catch (e) {}
  }

  async function refreshFriends() {
    await fetchLists();
    renderListForTab(state.tab);
    renderBlockedSection();
    updateCounts();
  }

  /* ------------------------------------------------------------------ */
  /* Page rebuild: #friendsPage with #b1FriendsRoot + hidden sinks      */
  /* ------------------------------------------------------------------ */
  function bindGlobalActions() {
    if (_globalBound) return;
    _globalBound = true;
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-b1-action]');
      if (!btn) return;
      const a = btn.dataset.b1Action;
      if (a === 'refreshPeople') { refreshFriends(); return; }
      if (a === 'restoreSuggestions') { restoreSuggestions(); return; }
      if (a === 'stageBack') {
        if (window.VYBORA_STAGE && typeof window.VYBORA_STAGE.openStage === 'function' && stageState.stageId) {
          window.VYBORA_STAGE.openStage(stageState.stageId);
        }
      }
    });
  }

  function rebuildFriendsPage() {
    const page = $('friendsPage');
    if (!page) return;
    page.innerHTML = `<div class="page-head"><h2>${esc(L('الأصدقاء', 'Friends', 'Amis', 'Arkadaşlar'))}</h2><button type="button" class="btn secondary" id="refreshPeople" data-b1-action="refreshPeople">${esc(L('تحديث', 'Refresh', 'Actualiser', 'Yenile'))}</button></div><div id="b1FriendsRoot"></div><div id="peopleList" style="display:none!important"></div><div id="vySocialPanel" style="display:none!important"></div>`;
    renderFriendsInto($('b1FriendsRoot'));
  }

  function renderFriendsInto(el) {
    if (!el) return null;
    el.innerHTML = friendsHTML();
    bindFriends(el);
    fetchLists().then(() => {
      renderListForTab(state.tab);
      renderBlockedSection();
      updateCounts();
    });
    return el;
  }

  function friendsHTML() {
    return `<div class="b1-friends">
      <div class="b1-friends-search"><input type="text" id="b1FriendSearch" value="${esc(state.search)}" placeholder="${esc(L('ابحث عن أشخاص…', 'Search people…', 'Rechercher des personnes…', 'Kişi ara…'))}"></div>
      <div class="b1-friends-tabs">
        <button type="button" class="b1-ftab ${state.tab === 'friends' ? 'active' : ''}" data-b1-ftab="friends">${esc(L('الأصدقاء', 'Friends', 'Amis', 'Arkadaşlar'))} <span class="b1-count" data-b1-count="friends">${state.counts.friends || 0}</span></button>
        <button type="button" class="b1-ftab ${state.tab === 'incoming' ? 'active' : ''}" data-b1-ftab="incoming">${esc(L('الواردة', 'Incoming', 'Reçues', 'Gelen'))} <span class="b1-count" data-b1-count="incoming">${state.counts.incoming || 0}</span></button>
        <button type="button" class="b1-ftab ${state.tab === 'sent' ? 'active' : ''}" data-b1-ftab="sent">${esc(L('المرسلة', 'Sent', 'Envoyées', 'Gönderilen'))} <span class="b1-count" data-b1-count="sent">${state.counts.sent || 0}</span></button>
        <button type="button" class="b1-ftab ${state.tab === 'suggestions' ? 'active' : ''}" data-b1-ftab="suggestions">${esc(L('اقتراحات', 'Suggestions', 'Suggestions', 'Öneriler'))} <span class="b1-count" data-b1-count="suggestions">${state.counts.suggestions || 0}</span></button>
      </div>
      <div id="b1FriendsList"></div>
      <div class="b1-friends-footer">
        <button type="button" class="btn secondary" id="b1RestoreSuggestions" data-b1-action="restoreSuggestions">${esc(L('استعادة الاقتراحات المخفية', 'Restore removed suggestions', 'Restaurer les suggestions', 'Önerileri geri yükle'))}</button>
      </div>
      <div id="b1BlockedHost"></div>
    </div>`;
  }

  function avatarHTML(p, fallbackName) {
    const name = String((p && (p.full_name || p.name || p.username)) || fallbackName || '?');
    const initial = (name.trim()[0] || '?').toUpperCase();
    const url = p && p.avatar_url;
    return `<div class="b1-avatar"><span>${esc(initial)}</span>${url ? `<img src="${esc(url)}" alt="" onerror="this.style.display='none'">` : ''}</div>`;
  }

  function profileOf(row) {
    if (!row) return null;
    const id = row.user_id || row.sender_id || row.receiver_id || row.id;
    return state.profiles[id] || { id, full_name: row.full_name, username: row.username, avatar_url: row.avatar_url };
  }

  function matchesSearch(obj, q) {
    if (!q) return true;
    const hay = [obj.full_name, obj.name, obj.username, obj.handle].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  }

  function friendRowHTML(row, kind) {
    const p = profileOf(row) || {};
    const uidv = row.user_id || row.sender_id || row.receiver_id || row.id;
    const name = p.full_name || p.username || uidv;
    const handle = p.username ? `@${p.username}` : '';
    let actions = `<button type="button" class="b1-fact" data-b1-fact="open_profile" data-b1-uid="${esc(uidv)}">${esc(L('الملف الشخصي', 'Profile', 'Profil', 'Profil'))}</button>`;
    if (kind === 'friends') {
      actions += `<button type="button" class="b1-fact" data-b1-fact="message" data-b1-uid="${esc(uidv)}">${esc(L('مراسلة', 'Message', 'Message', 'Mesaj'))}</button>`;
      actions += `<button type="button" class="b1-fact" data-b1-fact="remove" data-b1-uid="${esc(uidv)}">${esc(L('إزالة', 'Remove', 'Retirer', 'Kaldır'))}</button>`;
      actions += `<button type="button" class="b1-fact b1-danger-btn" data-b1-fact="block" data-b1-uid="${esc(uidv)}">${esc(L('حظر', 'Block', 'Bloquer', 'Engelle'))}</button>`;
    } else if (kind === 'incoming') {
      actions += `<button type="button" class="b1-fact b1-primary-btn" data-b1-fact="accept" data-b1-uid="${esc(uidv)}">${esc(L('قبول', 'Accept', 'Accepter', 'Kabul et'))}</button>`;
      actions += `<button type="button" class="b1-fact" data-b1-fact="reject" data-b1-uid="${esc(uidv)}">${esc(L('رفض', 'Reject', 'Refuser', 'Reddet'))}</button>`;
    } else if (kind === 'sent') {
      actions += `<button type="button" class="b1-fact" data-b1-fact="cancel" data-b1-uid="${esc(uidv)}">${esc(L('إلغاء الطلب', 'Cancel', 'Annuler', 'İptal'))}</button>`;
    } else if (kind === 'suggestions') {
      actions += `<button type="button" class="b1-fact b1-primary-btn" data-b1-fact="send" data-b1-uid="${esc(uidv)}">${esc(L('إضافة صديق', 'Add friend', 'Ajouter', 'Arkadaş ekle'))}</button>`;
      actions += `<button type="button" class="b1-fact" data-b1-fact="dismiss_suggestion" data-b1-uid="${esc(uidv)}">${esc(L('إخفاء', 'Remove', 'Masquer', 'Gizle'))}</button>`;
    } else if (kind === 'blocked') {
      actions += `<button type="button" class="b1-fact" data-b1-fact="unblock" data-b1-uid="${esc(uidv)}">${esc(L('إلغاء الحظر', 'Unblock', 'Débloquer', 'Engeli kaldır'))}</button>`;
    }
    return `<div class="b1-row" data-b1-row-id="${esc(uidv)}">
      ${avatarHTML(p, name)}
      <div class="b1-row-main"><b>${esc(name)}</b>${handle ? `<span>${esc(handle)}</span>` : ''}</div>
      <div class="b1-row-actions">${actions}</div>
    </div>`;
  }

  function renderListForTab(tab) {
    const list = $('b1FriendsList');
    if (!list) return;
    const q = (state.search || '').trim().toLowerCase();
    let rows = [];
    if (tab === 'friends') rows = state.friends;
    else if (tab === 'incoming') rows = state.incoming;
    else if (tab === 'sent') rows = state.sent;
    else if (tab === 'suggestions') rows = state.suggestions;
    const filtered = rows.filter(r => matchesSearch(profileOf(r) || r, q));
    list.innerHTML = filtered.map(r => friendRowHTML(r, tab)).join('') || `<div class="b1-empty">${esc(L('لا توجد عناصر هنا بعد.', 'Nothing here yet.', 'Rien ici pour le moment.', 'Henüz burada bir şey yok.'))}</div>`;
  }

  function renderBlockedSection() {
    const host = $('b1BlockedHost');
    if (!host) return;
    if (!state.blocked || !state.blocked.length) {
      host.innerHTML = '';
      return;
    }
    host.innerHTML = `<div class="b1-blocked">
      <h4>${esc(L('المستخدمون المحظورون', 'Blocked users', 'Utilisateurs bloqués', 'Engellenen kullanıcılar'))} (${state.blocked.length})</h4>
      <div id="b1BlockedList">${state.blocked.map(r => friendRowHTML(r, 'blocked')).join('')}</div>
    </div>`;
  }

  function updateCounts() {
    document.querySelectorAll('[data-b1-count]').forEach(el => {
      const k = el.dataset.b1Count;
      if (k && state.counts[k] != null) el.textContent = String(state.counts[k]);
    });
  }

  function bindFriends(root) {
    if (!root || root.dataset.b1FriendsBound === '1') return;
    root.dataset.b1FriendsBound = '1';
    root.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-b1-ftab]');
      if (tabBtn) {
        state.tab = tabBtn.dataset.b1Ftab;
        root.querySelectorAll('[data-b1-ftab]').forEach(el => {
          el.classList.toggle('active', el.dataset.b1Ftab === state.tab);
        });
        renderListForTab(state.tab);
        updateCounts();
        return;
      }
      const factBtn = e.target.closest('[data-b1-fact]');
      if (factBtn) {
        const action = factBtn.dataset.b1Fact;
        const uidv = factBtn.dataset.b1Uid;
        if (!uidv) return;
        if (action === 'open_profile') { openProfile(uidv); return; }
        if (action === 'message') {
          const p = profileOf({ user_id: uidv });
          openMessage(uidv, p ? (p.full_name || p.username || uidv) : uidv);
          return;
        }
        friendAction(uidv, action);
      }
    });
    root.addEventListener('input', (e) => {
      const inp = e.target.closest('#b1FriendSearch');
      if (!inp) return;
      if (state.debounceTimer) clearTimeout(state.debounceTimer);
      state.debounceTimer = setTimeout(() => {
        state.search = inp.value;
        renderListForTab(state.tab);
      }, 300);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Personal Row Actions                                               */
  /* ------------------------------------------------------------------ */
  function confirmText(action) {
    const map = {
      remove: L('إزالة هذا الصديق؟', 'Remove this friend?', 'Retirer cet ami ?', 'Bu arkadaş kaldırılsın mı?'),
      block: L('حظر هذا المستخدم؟', 'Block this user?', 'Bloquer cet utilisateur ?', 'Bu kullanıcı engellensin mi?'),
      delete_request: L('حذف طلب الصداقة؟', 'Delete this friend request?', 'Supprimer la demande ?', 'İstek silinsin mi?'),
      cancel: L('إلغاء طلب الصداقة المرسل؟', 'Cancel this sent request?', 'Annuler la demande ?', 'Gönderilen istek iptal edilsin mi?'),
      dismiss_suggestion: L('إزالة هذا الاقتراح؟', 'Remove this suggestion?', 'Masquer cette suggestion ?', 'Öneri kaldırılsın mı?'),
      reject: L('رفض طلب الصداقة؟', 'Reject this friend request?', 'Refuser cette demande ?', 'İstek reddedilsin mi?'),
      unblock: L('إلغاء حظر هذا المستخدم؟', 'Unblock this user?', 'Débloquer cet utilisateur ?', 'Engel kaldırılsın mı?')
    };
    return map[action] || '';
  }

  function openProfile(uidv) {
    const b = BR();
    if (b && typeof b.vyOpenProfile === 'function') { b.vyOpenProfile(uidv); return; }
    if (typeof window.vyOpenProfile === 'function') { window.vyOpenProfile(uidv); }
  }

  async function openMessage(uidv, name) {
    try {
      const r = await api('/rest/v1/rpc/vy_b1_open_personal_dm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_target_user_id: uidv })
      });
      if (r && r.ok !== false) {
        const cid = r.cid || r.conversation_id || r.id || null;
        if (cid) {
          if (window.VYBORA_B1_NOTIFICATIONS && typeof window.VYBORA_B1_NOTIFICATIONS.exitStageModeClean === 'function') {
            window.VYBORA_B1_NOTIFICATIONS.exitStageModeClean();
          }
          const b = BR();
          if (b && typeof b.navigate === 'function') b.navigate('messages');
          if (b && typeof b.openChat === 'function') b.openChat(cid, name);
          return;
        }
      }
    } catch (e) {}
    toast('Could not open message');
  }

  async function friendAction(uidv, action) {
    const msg = confirmText(action);
    if (msg && !window.confirm(msg)) return;
    try {
      const res = await api('/rest/v1/rpc/vy_b1_friend_action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_action: action, p_user_id: uidv })
      });
      rpcFail(res, L('تعذر تنفيذ الإجراء', 'Action failed', 'Échec de l’action', 'İşlem başarısız'));
      await refreshFriends();
    } catch (e) {
      toast(L('تعذر تنفيذ الإجراء: ', 'Action failed: ', 'Échec: ', 'Hata: ') + (e && e.message ? e.message : e));
    }
  }

  async function restoreSuggestions() {
    try {
      const res = await api('/rest/v1/rpc/vy_b1_friend_action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_action: 'restore_suggestions', p_user_id: uid() })
      });
      if (res && res.ok === false) {
        await api(`/rest/v1/vy_friend_suggestion_dismissals?user_id=eq.${encodeURIComponent(uid())}`, { method: 'DELETE' });
      }
      toast(L('تمت استعادة الاقتراحات', 'Suggestions restored', 'Suggestions restaurées', 'Öneriler geri yüklendi'));
      await refreshFriends();
    } catch (e) {
      toast(L('تعذر استعادة الاقتراحات', 'Failed to restore suggestions', 'Échec', 'Geri yüklenemedi'));
    }
  }

  /* ------------------------------------------------------------------ */
  /* Part C: Independent Stage Relationships (zero friend requests)     */
  /* ------------------------------------------------------------------ */
  const stageState = {
    stageId: null,
    stage: null,
    tab: 'followers',
    search: '',
    debounceTimer: null,
    counts: { followers_active: 0, pending: 0, following: 0, suggested_stages: 0 },
    followers: [],
    pending: [],
    following: [],
    suggested: [],
    myStatus: null,
    canManage: false
  };

  function stageRelationsHTML() {
    const followLabel = stageState.myStatus === 'active'
      ? L('إلغاء المتابعة', 'Unfollow Stage', 'Ne plus suivre', 'Takibi bırak')
      : stageState.myStatus === 'pending'
        ? L('تم إرسال الطلب', 'Request Sent', 'Demande envoyée', 'İstek gönderildi')
        : L('متابعة المسرح', 'Follow Stage', 'Suivre la Stage', 'Stage’i takip et');
    return `<div class="b1-stage-rels">
      <div class="b1-stage-rels-head">
        <button type="button" class="btn secondary" id="b1StageRelsBack" data-b1-action="stageBack">${esc(L('رجوع', 'Back', 'Retour', 'Geri'))}</button>
        <h3>${esc(L('علاقات المسرح', 'Stage relationships', 'Relations de la Stage', 'Stage ilişkileri'))}</h3>
        <span id="b1StageRelsName" class="muted"></span>
        <div class="b1-stage-follow-bar">
          <select id="b1StageRelsFollowAs" class="b1-form-select"><option value="">${esc(L('الحساب الشخصي', 'Personal', 'Personnel', 'Kişisel'))}</option></select>
          <button type="button" class="btn ${stageState.myStatus ? 'secondary' : ''}" id="b1StageRelsFollowBtn">${esc(followLabel)}</button>
        </div>
      </div>
      <div class="b1-friends-search"><input type="text" id="b1StageRelsSearch" value="${esc(state.search)}" placeholder="${esc(L('ابحث في المتابعين أو المسارح…', 'Search followers or stages…', 'Rechercher…', 'Ara…'))}"></div>
      <div class="b1-stage-rels-subtabs">
        <button type="button" class="b1-stab ${stageState.tab === 'followers' ? 'active' : ''}" data-b1-stab="followers">${esc(L('المتابعون', 'Followers', 'Abonnés', 'Takipçiler'))} <span class="b1-count" data-b1-scount="followers_active">${stageState.counts.followers_active || 0}</span></button>
        <button type="button" class="b1-stab ${stageState.tab === 'following' ? 'active' : ''}" data-b1-stab="following">${esc(L('يتابع', 'Following', 'Abonnements', 'Takip edilen'))} <span class="b1-count" data-b1-scount="following">${stageState.counts.following || 0}</span></button>
        <button type="button" class="b1-stab ${stageState.tab === 'suggestions' ? 'active' : ''}" data-b1-stab="suggestions">${esc(L('مسارح مقترحة', 'Suggested Stages', 'Stages suggérées', 'Önerilen Stage’ler'))} <span class="b1-count" data-b1-scount="suggested_stages">${stageState.counts.suggested_stages || 0}</span></button>
      </div>
      <div id="b1StageRelsList"></div>
    </div>`;
  }

  async function fetchStageRelationsData(stageId) {
    if (!stageId) return;
    stageState.stageId = stageId;

    // Fetch stage metadata
    try {
      const rows = await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stageId)}&select=*`);
      if (Array.isArray(rows) && rows[0]) stageState.stage = rows[0];
    } catch (e) {}
    const nameEl = $('b1StageRelsName');
    if (nameEl) nameEl.textContent = stageState.stage ? (stageState.stage.name || stageState.stage.handle || '') : '';

    // Primary path: vy_b1_stage_relationships RPC
    let loadedViaRpc = false;
    try {
      const res = await api('/rest/v1/rpc/vy_b1_stage_relationships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_stage_id: stageId })
      });
      if (res && res.ok !== false) {
        stageState.canManage = !!res.can_manage;
        stageState.myStatus = res.my_status || null;
        stageState.followers = Array.isArray(res.followers) ? res.followers : [];
        stageState.pending = Array.isArray(res.pending) ? res.pending : [];
        stageState.following = Array.isArray(res.following) ? res.following : [];
        stageState.suggested = Array.isArray(res.suggested_stages) ? res.suggested_stages : [];
        stageState.counts = res.counts || {
          followers_active: stageState.followers.length,
          pending: stageState.pending.length,
          following: stageState.following.length,
          suggested_stages: stageState.suggested.length
        };
        loadedViaRpc = true;
      }
    } catch (e) {}

    // Fallback: direct table read
    if (!loadedViaRpc) {
      const me = uid();
      let rows = [];
      try {
        const r = await api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stageId)}&select=*`);
        if (Array.isArray(r)) rows = r;
      } catch (e) {}
      stageState.followers = rows.filter(r => (r.status || 'active') === 'active').map(r => ({
        row_id: r.id, user_id: r.user_id, follower_stage_id: r.follower_stage_id, actor_type: r.follower_stage_id ? 'stage' : 'personal', status: r.status
      }));
      stageState.pending = rows.filter(r => r.status === 'pending').map(r => ({
        row_id: r.id, user_id: r.user_id, follower_stage_id: r.follower_stage_id, actor_type: r.follower_stage_id ? 'stage' : 'personal', status: r.status
      }));
      const mine = rows.find(r => String(r.user_id) === String(me) && !r.follower_stage_id);
      stageState.myStatus = mine ? mine.status : null;
      stageState.canManage = !!(stageState.stage && me && String(stageState.stage.owner_user_id) === String(me));
      stageState.following = [];
      stageState.suggested = [];
      stageState.counts = {
        followers_active: stageState.followers.length,
        pending: stageState.pending.length,
        following: 0,
        suggested_stages: 0
      };
    }

    // Update counts & follow button
    document.querySelectorAll('[data-b1-scount]').forEach(el => {
      const k = el.dataset.b1Scount;
      if (k && stageState.counts[k] != null) el.textContent = String(stageState.counts[k]);
    });
    const followBtn = $('b1StageRelsFollowBtn');
    if (followBtn) {
      followBtn.textContent = stageState.myStatus === 'active'
        ? 'Unfollow Stage'
        : stageState.myStatus === 'pending'
          ? 'Request Sent'
          : 'Follow Stage';
      followBtn.classList.toggle('secondary', !!stageState.myStatus);
    }

    // Populate "Follow as" selector with Personal + manageable Stages (excluding self)
    const sel = $('b1StageRelsFollowAs');
    if (sel && sel.options.length <= 1) {
      sel.innerHTML = '<option value="">Personal</option>';
      const me = uid();
      if (me) {
        try {
          const st = await api(`/rest/v1/vy_stages?owner_user_id=eq.${encodeURIComponent(me)}&status=neq.deleted&select=id,name,handle`);
          if (Array.isArray(st)) {
            st.forEach(s => {
              if (String(s.id) === String(stageId)) return;
              const o = document.createElement('option');
              o.value = s.id;
              o.textContent = s.name || s.handle || 'Stage';
              sel.appendChild(o);
            });
          }
        } catch (e) {}
      }
    }
  }

  async function renderStageRelationshipsInto(root, stageId) {
    if (!root || !stageId) return null;
    stageState.stageId = stageId;
    stageState.tab = 'followers';
    stageState.search = '';
    root.innerHTML = stageRelationsHTML();
    bindStageRelationships(root);
    await fetchStageRelationsData(stageId);
    renderStageTab(stageState.tab);
    return root;
  }

  function bindStageRelationships(root) {
    if (!root || root.dataset.b1StageRelsBound === '1') return;
    root.dataset.b1StageRelsBound = '1';
    root.addEventListener('click', (e) => {
      if (e.target.closest('#b1StageRelsFollowBtn')) {
        const actor = ($('b1StageRelsFollowAs') || {}).value || null;
        if (!actor && (stageState.myStatus === 'active' || stageState.myStatus === 'pending')) {
          stageRelationshipAction('unfollow_current', stageState.stageId);
        } else {
          stageRelationshipAction('follow', stageState.stageId);
        }
        return;
      }
      const tabBtn = e.target.closest('[data-b1-stab]');
      if (tabBtn) {
        stageState.tab = tabBtn.dataset.b1Stab;
        root.querySelectorAll('[data-b1-stab]').forEach(el => {
          el.classList.toggle('active', el.dataset.b1Stab === stageState.tab);
        });
        renderStageTab(stageState.tab);
        return;
      }
      const factBtn = e.target.closest('[data-b1-sfact]');
      if (factBtn) {
        const action = factBtn.dataset.b1Sfact;
        const id = factBtn.dataset.b1Uid || factBtn.dataset.b1RowId;
        const approve = factBtn.dataset.b1Approve === 'true';
        if (id) stageRelationshipAction(action, id, approve);
      }
    });
    root.addEventListener('input', (e) => {
      const inp = e.target.closest('#b1StageRelsSearch');
      if (!inp) return;
      if (stageState.debounceTimer) clearTimeout(stageState.debounceTimer);
      stageState.debounceTimer = setTimeout(() => {
        stageState.search = inp.value;
        renderStageTab(stageState.tab);
      }, 300);
    });
  }

  function renderStageTab(tab) {
    const list = $('b1StageRelsList');
    if (!list) return;
    const q = (stageState.search || '').trim().toLowerCase();

    if (tab === 'followers') {
      let html = '';
      if (stageState.canManage && stageState.pending.length) {
        const pend = stageState.pending.filter(p => matchesSearch({ name: p.display_name, handle: p.handle }, q));
        if (pend.length) {
          html += `<h4 class="b1-subhead">Pending Requests (${pend.length})</h4>`;
          html += pend.map(p => `<div class="b1-row">
            ${avatarHTML({ full_name: p.display_name, username: p.handle, avatar_url: p.avatar_url })}
            <div class="b1-row-main"><b>${esc(p.display_name || p.user_id || 'User')}</b><span>${p.handle ? '@' + esc(p.handle) : ''} ${p.actor_type === 'stage' ? '· Stage' : ''}</span></div>
            <div class="b1-row-actions">
              <button type="button" class="b1-fact b1-primary-btn" data-b1-sfact="follow_decision" data-b1-uid="${esc(p.row_id)}" data-b1-approve="true">Approve</button>
              <button type="button" class="b1-fact b1-danger-btn" data-b1-sfact="follow_decision" data-b1-uid="${esc(p.row_id)}" data-b1-approve="false">Reject</button>
            </div>
          </div>`).join('');
        }
      }
      const fol = stageState.followers.filter(f => matchesSearch({ name: f.display_name, handle: f.handle }, q));
      if (fol.length) {
        html += fol.map(f => `<div class="b1-row">
          ${avatarHTML({ full_name: f.display_name, username: f.handle, avatar_url: f.avatar_url })}
          <div class="b1-row-main"><b>${esc(f.display_name || f.user_id || 'Follower')}</b><span>${f.handle ? '@' + esc(f.handle) : ''}${f.actor_type === 'stage' ? ' · Stage' : ''}</span></div>
          <div class="b1-row-actions">
            ${f.actor_type === 'stage' && f.follower_stage_id
              ? `<button type="button" class="b1-fact" data-b1-sfact="open_stage" data-b1-uid="${esc(f.follower_stage_id)}">Open Stage</button>`
              : f.user_id ? `<button type="button" class="b1-fact" data-b1-sfact="open_profile" data-b1-uid="${esc(f.user_id)}">Profile</button>` : ''}
            ${stageState.canManage ? `<button type="button" class="b1-fact b1-danger-btn" data-b1-sfact="remove_follower" data-b1-uid="${esc(f.row_id)}">Remove</button>` : ''}
          </div>
        </div>`).join('');
      }
      list.innerHTML = html || '<div class="b1-empty">No followers yet.</div>';
      return;
    }

    if (tab === 'following') {
      const items = stageState.following.filter(r => matchesSearch({ name: r.name, handle: r.handle }, q));
      list.innerHTML = items.map(r => `<div class="b1-row">
        ${avatarHTML({ full_name: r.name, username: r.handle, avatar_url: r.avatar_url })}
        <div class="b1-row-main"><b>${esc(r.name || r.target_stage_id)}</b><span>${r.handle ? '@' + esc(r.handle) : ''} · Stage</span></div>
        <div class="b1-row-actions">
          <button type="button" class="b1-fact" data-b1-sfact="open_stage" data-b1-uid="${esc(r.target_stage_id)}">Open Stage</button>
          ${stageState.canManage ? `<button type="button" class="b1-fact b1-danger-btn" data-b1-sfact="unfollow" data-b1-uid="${esc(r.target_stage_id)}">Unfollow</button>` : ''}
        </div>
      </div>`).join('') || '<div class="b1-empty">Not following any Stages yet.</div>';
      return;
    }

    if (tab === 'suggestions') {
      const items = stageState.suggested.filter(r => matchesSearch({ name: r.name, handle: r.handle }, q));
      list.innerHTML = items.map(r => `<div class="b1-row">
        ${avatarHTML({ full_name: r.name, username: r.handle, avatar_url: r.avatar_url })}
        <div class="b1-row-main"><b>${esc(r.name || r.stage_id)}</b><span>${r.handle ? '@' + esc(r.handle) : ''} · Stage</span></div>
        <div class="b1-row-actions">
          <button type="button" class="b1-fact" data-b1-sfact="open_stage" data-b1-uid="${esc(r.stage_id)}">Open Stage</button>
          <button type="button" class="b1-fact b1-primary-btn" data-b1-sfact="follow" data-b1-uid="${esc(r.stage_id)}">Follow</button>
        </div>
      </div>`).join('') || '<div class="b1-empty">No suggested Stages right now.</div>';
    }
  }

  async function stageRelationshipAction(action, id, approve) {
    if (action === 'open_profile') { openProfile(id); return; }
    if (action === 'open_stage') {
      if (window.VYBORA_STAGE && typeof window.VYBORA_STAGE.openStage === 'function') window.VYBORA_STAGE.openStage(id);
      return;
    }
    if (action === 'follow_decision') {
      try {
        const res = await api('/rest/v1/rpc/vy_b1_stage_follow_decision', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_row_id: id, p_approve: !!approve })
        });
        rpcFail(res, 'Failed to process request');
      } catch (e) { toast(String(e && e.message ? e.message : e)); }
      await fetchStageRelationsData(stageState.stageId);
      renderStageTab('followers');
      return;
    }
    if (action === 'unfollow' || action === 'unfollow_current') {
      const actorStageId = action === 'unfollow' ? stageState.stageId : null;
      try {
        const res = await api('/rest/v1/rpc/vy_b1_stage_unfollow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_stage_id: id, p_actor_stage_id: actorStageId })
        });
        rpcFail(res, 'Failed to unfollow');
      } catch (e) { toast(String(e && e.message ? e.message : e)); }
      await fetchStageRelationsData(stageState.stageId);
      renderStageTab(stageState.tab);
      return;
    }
    if (action === 'remove_follower') {
      if (!window.confirm('Remove this follower from the Stage?')) return;
      try {
        const res = await api('/rest/v1/rpc/vy_b1_stage_remove_follower', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_stage_id: stageState.stageId, p_follower_row_id: id })
        });
        rpcFail(res, 'Failed to remove follower');
      } catch (e) { toast(String(e && e.message ? e.message : e)); }
      await fetchStageRelationsData(stageState.stageId);
      renderStageTab('followers');
      return;
    }
    if (action === 'follow') {
      const actor = ($('b1StageRelsFollowAs') || {}).value || null;
      try {
        const res = await api('/rest/v1/rpc/vy_b1_stage_follow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_stage_id: id, p_actor_stage_id: actor })
        });
        rpcFail(res, 'Failed to follow Stage');
        toast(res && res.status === 'pending' ? 'Follow request sent' : 'Followed Stage');
      } catch (e) { toast(String(e && e.message ? e.message : e)); }
      await fetchStageRelationsData(stageState.stageId);
      renderStageTab(stageState.tab);
    }
  }

  async function openStageRelationships(stageId) {
    state.stageRelationshipsPending = { stageId };
    if (window.VYBORA_STAGE && typeof window.VYBORA_STAGE.restoreStageView === 'function') {
      await window.VYBORA_STAGE.restoreStageView(stageId, 'b1-relationships');
    }
  }

  /* ------------------------------------------------------------------ */
  /* renderFriendsActive + BR.navigate wrapper                          */
  /* ------------------------------------------------------------------ */
  function renderFriendsActive() {
    const root = $('b1FriendsRoot');
    if (root) renderFriendsInto(root);
    return root || null;
  }

  let prevNav = null;
  let _navInstalled = false;
  function ourNavigate() {
    const page = arguments[0];
    if (page !== 'friends') {
      return prevNav ? prevNav.apply(this, arguments) : undefined;
    }
    if (window.__VY_NAV_ACTIVE__) {
      return typeof window.__VY_BASE_NAVIGATE__ === 'function'
        ? window.__VY_BASE_NAVIGATE__.apply(this, arguments)
        : undefined;
    }
    window.__VY_NAV_ACTIVE__ = true;
    try {
      if (window.VYBORA_B1_NOTIFICATIONS && typeof window.VYBORA_B1_NOTIFICATIONS.exitStageModeClean === 'function') {
        window.VYBORA_B1_NOTIFICATIONS.exitStageModeClean();
      }
      try {
        const base = prevNav || window.__VY_BASE_NAVIGATE__;
        if (typeof base === 'function') base.apply(this, arguments);
      } catch (e) {}
      rebuildFriendsPage();
      const b = BR();
      if (b) b.loadPeople = () => { refreshFriends(); return Promise.resolve(); };
      return undefined;
    } finally {
      window.__VY_NAV_ACTIVE__ = false;
    }
  }
  ourNavigate._b1RelWrapped = true;

  function installBridge() {
    const b = BR();
    if (!b || typeof b.navigate !== 'function') return;
    if (_navInstalled || b.navigate._b1RelWrapped) return;
    if (typeof window.__VY_BASE_NAVIGATE__ !== 'function') {
      window.__VY_BASE_NAVIGATE__ = b.navigate;
    }
    prevNav = b.navigate;
    _navInstalled = true;
    try { b.navigate = ourNavigate; } catch (e) {}
  }

  function boot() {
    bindGlobalActions();
    installBridge();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0));
  } else {
    boot();
  }
  window.addEventListener('load', () => setTimeout(boot, 0));

  /* ------------------------------------------------------------------ */
  /* Exports                                                            */
  /* ------------------------------------------------------------------ */
  window.VYBORA_B1_RELATIONSHIPS = {
    renderFriendsInto,
    renderFriendsActive,
    rebuildFriendsPage,
    renderStageRelationshipsInto,
    openStageRelationships,
    refresh: refreshFriends,
    exitStageModeClean: (window.VYBORA_B1_NOTIFICATIONS && window.VYBORA_B1_NOTIFICATIONS.exitStageModeClean) || null
  };

  bindGlobalActions();
  if ($('b1FriendsRoot')) renderFriendsActive();
})();
