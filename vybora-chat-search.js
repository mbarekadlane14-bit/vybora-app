/* VYBORA — Conversation Organization (Filters + Context Menu) &
   Messenger-Style Advanced In-Conversation Search.
   Additive module hooking into window.VYBORA_CHAT_UI._ext. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  let BR = null;
  let EXT = null;
  let activeMenu = null;
  let searchMatches = [];
  let searchIdx = -1;

  const lang = () => (EXT && EXT.curLang && EXT.curLang()) || (BR && BR.state && BR.state.lang) || 'en';
  const esc = s => (EXT && EXT.esc ? EXT.esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const L3 = (en, ar, fr) => {
    const l = lang();
    if (l === 'ar') return ar || en;
    if (l === 'fr') return fr || en;
    return en;
  };

  function injectStyles() {
    if ($('vyChatSearchStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyChatSearchStyles';
    st.textContent = `
      .vy-conv-tabs{display:flex;gap:6px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}
      .vy-conv-tabs::-webkit-scrollbar{display:none}
      .vy-conv-tab{flex:0 0 auto;padding:6px 12px;border-radius:999px;border:1px solid var(--line);background:var(--surface2);color:var(--muted);font-size:12px;font-weight:700;cursor:pointer}
      .vy-conv-tab.active{background:var(--accent);color:#fff;border-color:transparent}
      .vy-conv-menu{position:fixed;z-index:2147483500;min-width:210px;background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:0 14px 36px rgba(0,0,0,.32);padding:6px;display:grid;gap:2px}
      .vy-conv-menu button{display:flex;align-items:center;gap:9px;width:100%;padding:9px 11px;border:0;border-radius:10px;background:transparent;color:var(--text);font-size:13px;text-align:start;cursor:pointer}
      .vy-conv-menu button:hover{background:rgba(var(--accent-rgb),.12);color:var(--accent)}
      .vy-conv-menu button.danger{color:#ef4444}
      .vy-csearch-panel{display:none;flex-direction:column;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line);background:var(--surface)}
      .vy-csearch-panel.open{display:flex}
      .vy-csearch-bar{display:flex;align-items:center;gap:6px}
      .vy-csearch-bar input{flex:1;min-width:0;border:1px solid var(--line);background:var(--surface2);border-radius:10px;padding:7px 10px;color:var(--text);font-size:13px}
      .vy-csearch-chips{display:flex;gap:5px;overflow-x:auto;scrollbar-width:none}
      .vy-csearch-chips::-webkit-scrollbar{display:none}
      .vy-csearch-chip{flex:0 0 auto;padding:4px 10px;border-radius:999px;border:1px solid var(--line);background:var(--surface2);color:var(--muted);font-size:11.5px;cursor:pointer}
      .vy-csearch-chip.active{background:var(--accent);color:#fff;border-color:transparent}
      .vy-csearch-filters{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px}
      .vy-csearch-filters select,.vy-csearch-filters input[type=date]{border:1px solid var(--line);background:var(--surface2);color:var(--text);border-radius:8px;padding:4px 7px;font-size:11.5px}
      .vy-csearch-res{max-height:190px;overflow-y:auto;display:grid;gap:4px}
      .vy-csearch-item{display:flex;flex-direction:column;gap:2px;padding:7px 10px;border-radius:10px;background:var(--surface2);border:1px solid transparent;text-align:start;cursor:pointer;color:var(--text)}
      .vy-csearch-item:hover,.vy-csearch-item.active{border-color:var(--accent);background:rgba(var(--accent-rgb),.12)}
      .vy-csearch-item mark{background:rgba(250,204,21,.45);color:inherit;border-radius:3px;padding:0 2px}
      .vy-conv-menu .vy-cm-ico{display:inline-flex;align-items:center;justify-content:center;width:18px;flex:0 0 auto}
      .vy-conv-menu button.danger .vy-cm-ico{color:#ef4444}
      .vy-mi-jump{animation:vyJumpFlash 1.6s ease}
      @keyframes vyJumpFlash{0%{background:rgba(var(--accent-rgb),.30)}100%{background:transparent}}
      .vy-csearch-item mark,.vy-msg-highlight mark{background:rgba(250,204,21,.5)}
    `;
    document.head.appendChild(st);
  }

  function closeConvMenu() {
    if (activeMenu) { activeMenu.remove(); activeMenu = null; }
  }

  function ensureConvTabs() {
    if (window.__VYBORA_UNIFIED_MESSAGING__) {
      $('vyConvFilterTabs')?.remove();
      return;
    }
    const list = $('chatList');
    if (!list || $('vyConvFilterTabs')) return;
    const tabs = document.createElement('div');
    tabs.id = 'vyConvFilterTabs';
    tabs.className = 'vy-conv-tabs';
    const defs = [
      ['all', L3('All', 'الكل', 'Toutes')],
      ['unread', L3('Unread', 'غير مقروءة', 'Non lues')],
      ['pinned', L3('Pinned', 'المثبتة', 'Épinglées')],
      ['groups', L3('Groups', 'المجموعات', 'Groupes')],
      ['archived', L3('Archived', 'المؤرشفة', 'Archivées')]
    ];
    tabs.innerHTML = defs.map(([id, lbl]) =>
      `<button type="button" class="vy-conv-tab ${(EXT.state.chatFilter || 'all') === id ? 'active' : ''}" data-cf="${id}">${esc(lbl)}</button>`
    ).join('');
    list.parentNode.insertBefore(tabs, list);
    tabs.querySelectorAll('.vy-conv-tab').forEach(b => {
      b.onclick = () => {
        EXT.state.chatFilter = b.dataset.cf;
        tabs.querySelectorAll('.vy-conv-tab').forEach(x => x.classList.toggle('active', x === b));
        EXT.renderChatList?.();
      };
    });
  }

  async function updateMemberFlag(cid, localPatch, dbPatch) {
    EXT.saveConvPrefsLocal?.(cid, localPatch);
    try {
      await EXT.resilientWrite?.('conversation_members', 'PATCH',
        `?conversation_id=eq.${encodeURIComponent(cid)}&user_id=eq.${encodeURIComponent(EXT.me().id)}`,
        dbPatch, 'return=minimal');
    } catch {}
    await window.VYBORA_CHAT_UI?.refresh?.();
  }

  const readPrefs = cid => { try { return JSON.parse(localStorage.getItem('vybora_conv_prefs_' + cid) || '{}') || {}; } catch { return {}; } };
  const cmIco = n => (window.VYBORA_ICONS && window.VYBORA_ICONS.ico ? window.VYBORA_ICONS.ico(n, 17) : '');

  async function isUserBlocked(otherId) {
    if (!otherId) return false;
    try {
      const rows = await EXT.api(`/rest/v1/blocked_users?blocker_id=eq.${encodeURIComponent(EXT.me().id)}&blocked_id=eq.${encodeURIComponent(otherId)}&select=id&limit=1`);
      return Array.isArray(rows) && rows.length > 0;
    } catch { return false; }
  }

  function openDeleteConvDialog(cid) {
    closeConvMenu();
    BR.modal(`<div class="modal-head"><h3>${cmIco('trash')} ${esc(L3('Delete conversation', 'حذف المحادثة', 'Supprimer la discussion'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${cmIco('close')}</button></div>
      <p class="muted small" style="margin:4px 0 12px">${esc(L3('Delete this conversation?', 'هل تريد حذف هذه المحادثة؟', 'Supprimer cette discussion ?'))}</p>
      <div class="post-menu" style="display:grid;gap:8px">
        <button class="btn secondary" id="vyConvDelMe">${cmIco('trash')} ${esc(L3('Delete for me', 'حذف لدي فقط', 'Supprimer pour moi'))}</button>
        <button class="btn danger" id="vyConvDelAll">${cmIco('trash')} ${esc(L3('Delete for everyone', 'حذف لدى الجميع', 'Supprimer pour tout le monde'))}</button>
      </div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(L3('Cancel', 'إلغاء', 'Annuler'))}</button></div>`);
    $('vyConvDelMe').onclick = async () => {
      BR.closeModal?.();
      try {
        await EXT.api('/rest/v1/rpc/vybora_delete_conversation_for_me', { method: 'POST', body: JSON.stringify({ p_conversation_id: cid }) });
      } catch {
        EXT.saveConvPrefsLocal?.(cid, { hidden: true });
        try { await EXT.resilientWrite?.('conversation_members', 'PATCH', `?conversation_id=eq.${encodeURIComponent(cid)}&user_id=eq.${encodeURIComponent(EXT.me().id)}`, { is_hidden: true }, 'return=minimal'); } catch { }
      }
      try { localStorage.removeItem('vybora_conv_prefs_' + cid); localStorage.removeItem('vybora_chat_theme_' + cid); } catch { }
      if (EXT.state.convId === cid) window.VYBORA_CHAT_UI?.closeActiveChat?.();
      window.VYBORA_CHAT_UI?.refresh?.();
      BR.toast?.(L3('Conversation deleted for you', 'تم حذف المحادثة لديك', 'Discussion supprimée pour vous'));
    };
    $('vyConvDelAll').onclick = async () => {
      BR.closeModal?.();
      const ok = BR?.vyConfirm ? await BR.vyConfirm(L3('This permanently deletes the conversation and all its messages for every participant. Continue?', 'سيؤدي هذا إلى حذف المحادثة وكل رسائلها نهائيًا لدى جميع المشاركين. متابعة؟', 'Cela supprimera définitivement la discussion et tous ses messages pour tout le monde. Continuer ?')) : window.confirm(L3('Delete for everyone?', 'حذف لدى الجميع؟', 'Supprimer pour tout le monde ?'));
      if (!ok) return;
      try {
        await EXT.api('/rest/v1/rpc/vybora_delete_conversation_everyone', { method: 'POST', body: JSON.stringify({ p_conversation_id: cid }) });
      } catch (e) {
        BR.toast?.(L3('You are not allowed to delete this conversation for everyone', 'غير مسموح لك بحذف هذه المحادثة لدى الجميع', 'Action non autorisée'));
        return;
      }
      try { localStorage.removeItem('vybora_conv_prefs_' + cid); localStorage.removeItem('vybora_chat_theme_' + cid); } catch { }
      if (EXT.state.convId === cid) window.VYBORA_CHAT_UI?.closeActiveChat?.();
      window.VYBORA_CHAT_UI?.refresh?.();
      BR.toast?.(L3('Conversation deleted', 'تم حذف المحادثة', 'Discussion supprimée'));
    };
  }

  async function openConvMenu(cid, anchorEl) {
    closeConvMenu();
    const item = EXT.state.chats.find(x => x.conv.id === cid);
    if (!item) return;
    const prefs = readPrefs(cid);
    const notifOff = !!prefs.notifOff;
    const blocked = (!item.group && item.otherProf?.id) ? await isUserBlocked(item.otherProf.id) : false;

    const menu = document.createElement('div');
    menu.className = 'vy-conv-menu';
    menu.setAttribute('role', 'menu');
    const acts = [
      ['open', cmIco('chevron-left'), L3('Open conversation', 'فتح المحادثة', 'Ouvrir la discussion')],
      [item.pinned ? 'unpin' : 'pin', item.pinned ? cmIco('pin-off') : cmIco('pin'), item.pinned ? L3('Unpin', 'إلغاء التثبيت', 'Désépingler') : L3('Pin conversation', 'تثبيت المحادثة', 'Épingler la discussion')],
      [item.unread ? 'read' : 'unread', item.unread ? cmIco('mark-read') : cmIco('mark-unread'), item.unread ? L3('Mark as read', 'تحديد كمقروءة', 'Marquer comme lu') : L3('Mark as unread', 'تحديد كغير مقروءة', 'Marquer comme non lu')],
      [item.muted ? 'unmute' : 'mute', item.muted ? cmIco('bell') : cmIco('bell-off'), item.muted ? L3('Unmute notifications', 'إلغاء كتم الإشعارات', 'Réactiver les notifications') : L3('Mute notifications', 'كتم الإشعارات', 'Mettre en sourdine')],
      [notifOff ? 'notif_on' : 'notif_off', notifOff ? cmIco('bell') : cmIco('bell-off'), notifOff ? L3('Enable notifications', 'تشغيل الإشعارات', 'Activer les notifications') : L3('Disable notifications', 'إيقاف الإشعارات', 'Désactiver les notifications')],
      [item.archived ? 'unarchive' : 'archive', cmIco('archive'), item.archived ? L3('Unarchive', 'إلغاء الأرشفة', 'Désarchiver') : L3('Archive conversation', 'أرشفة المحادثة', 'Archiver la discussion')],
      ['search', cmIco('search'), L3('Search in conversation', 'بحث في المحادثة', 'Rechercher dans la discussion')]
    ];
    if (!item.group && item.otherProf?.id) {
      acts.push(['profile', cmIco('user'), L3('View profile', 'عرض الملف الشخصي', 'Voir le profil')]);
      acts.push([blocked ? 'unblock' : 'block', cmIco('block'), blocked ? L3('Unblock user', 'إلغاء حظر المستخدم', 'Débloquer') : L3('Block user', 'حظر المستخدم', 'Bloquer')]);
    }
    acts.push(['delete', cmIco('trash'), L3('Delete conversation', 'حذف المحادثة', 'Supprimer la discussion'), true]);

    menu.innerHTML = acts.map(([k, ico, lbl, danger]) =>
      `<button type="button" role="menuitem" class="${danger ? 'danger' : ''}" data-cact="${k}"><span class="vy-cm-ico">${ico}</span><span>${esc(lbl)}</span></button>`
    ).join('');
    document.body.appendChild(menu);
    activeMenu = menu;

    const r = anchorEl.getBoundingClientRect();
    const mw = 240, mh = acts.length * 38 + 12;
    const left = Math.min(window.innerWidth - mw - 8, Math.max(8, r.left - mw + r.width));
    const top = Math.min(window.innerHeight - mh - 8, Math.max(8, r.bottom + 4));
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';

    menu.querySelectorAll('[data-cact]').forEach(btn => {
      btn.onclick = async () => {
        const act = btn.dataset.cact;
        closeConvMenu();
        if (act === 'open') {
          window.VYBORA_CHAT_UI?.openChat?.(cid, item.title);
        } else if (act === 'pin' || act === 'unpin') {
          await updateMemberFlag(cid, { pinned: !item.pinned }, { is_pinned: !item.pinned });
        } else if (act === 'mute' || act === 'unmute') {
          const next = item.muted ? null : new Date(Date.now() + 365 * 86400000).toISOString();
          await updateMemberFlag(cid, { mutedUntil: next }, { muted_until: next });
        } else if (act === 'notif_off' || act === 'notif_on') {
          EXT.saveConvPrefsLocal?.(cid, { notifOff: act === 'notif_off' });
          window.VYBORA_CHAT_UI?.refresh?.();
        } else if (act === 'read') {
          EXT.saveConvPrefsLocal?.(cid, { markedUnread: false, lastReadAt: new Date().toISOString() });
          try { await EXT.resilientWrite?.('conversation_members', 'PATCH', `?conversation_id=eq.${encodeURIComponent(cid)}&user_id=eq.${encodeURIComponent(EXT.me().id)}`, { marked_unread: false }, 'return=minimal'); } catch { }
          window.VYBORA_CHAT_UI?.refresh?.();
        } else if (act === 'unread') {
          EXT.saveConvPrefsLocal?.(cid, { markedUnread: true, lastReadAt: '' });
          try { await EXT.api('/rest/v1/rpc/vybora_mark_conversation_unread', { method: 'POST', body: JSON.stringify({ p_conversation_id: cid }) }); } catch { }
          window.VYBORA_CHAT_UI?.refresh?.();
        } else if (act === 'archive' || act === 'unarchive') {
          await updateMemberFlag(cid, { archived: !item.archived }, { is_archived: !item.archived });
        } else if (act === 'search') {
          window.VYBORA_CHAT_UI?.openChat?.(cid, item.title);
          setTimeout(() => { window.VYBORA_CHAT_SEARCH?.toggleSearchPanel?.(); }, 350);
        } else if (act === 'profile' && item.otherProf?.id) {
          document.querySelector(`[data-profile-id="${item.otherProf.id}"]`)?.click() || BR?.navigate?.('profile');
        } else if (act === 'block' || act === 'unblock') {
          try {
            const uid = EXT.me().id, oid = item.otherProf.id;
            if (act === 'block') {
              await EXT.api('/rest/v1/blocked_users', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ blocker_id: uid, blocked_id: oid, block_type: 'user' }) });
              BR.toast?.(L3('User blocked', 'تم حظر المستخدم', 'Utilisateur bloqué'));
            } else {
              await EXT.api(`/rest/v1/blocked_users?blocker_id=eq.${encodeURIComponent(uid)}&blocked_id=eq.${encodeURIComponent(oid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
              BR.toast?.(L3('User unblocked', 'تم إلغاء الحظر', 'Utilisateur débloqué'));
            }
          } catch (e) { BR.toast?.(e.message || 'Error'); }
        } else if (act === 'delete') {
          openDeleteConvDialog(cid);
        }
      };
    });
  }

  function onListRendered(box) {
    ensureConvTabs();
    box.querySelectorAll('[data-cid-menu]').forEach(btn => {
      btn.onclick = e => { e.stopPropagation(); openConvMenu(btn.dataset.cidMenu, btn); };
    });
    // Right-click (desktop) and long-press (mobile) on the whole row open the same menu.
    box.querySelectorAll('.vy-chat-item').forEach(row => {
      const cid = row.dataset.cid;
      if (!cid || row._vyCtxBound) return;
      row._vyCtxBound = true;
      const anchor = () => row.querySelector('[data-cid-menu]') || row;
      row.addEventListener('contextmenu', e => { e.preventDefault(); openConvMenu(cid, anchor()); });
      let lpTimer = null;
      const cancelLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
      row.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse') return;
        cancelLp();
        lpTimer = setTimeout(() => { lpTimer = null; openConvMenu(cid, anchor()); }, 480);
      });
      ['pointerup', 'pointerleave', 'pointermove', 'pointercancel'].forEach(ev => row.addEventListener(ev, cancelLp, { passive: true }));
    });
  }

  /* ------------------------------------------------------------------ */
  /* In-Conversation Search Panel                                        */
  /* ------------------------------------------------------------------ */
  function ensureSearchUI() {
    const actions = document.querySelector('#chatView .vy-chat-head-actions');
    const infoBtn = $('vyChatInfoBtn');
    if (actions && infoBtn && !$('vyChatMsgSearchBtn')) {
      const btn = document.createElement('button');
      btn.id = 'vyChatMsgSearchBtn';
      btn.type = 'button';
      btn.className = 'iconbtn';
      btn.title = L3('Search in conversation', 'بحث في المحادثة', 'Rechercher');
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
      actions.insertBefore(btn, infoBtn);
      btn.onclick = toggleSearchPanel;
    }

    const msgs = $('chatMessages');
    if (msgs && msgs.parentNode && !$('vyChatMsgSearchPanel')) {
      const panel = document.createElement('div');
      panel.id = 'vyChatMsgSearchPanel';
      panel.className = 'vy-csearch-panel';
      panel.innerHTML = `
        <div class="vy-csearch-bar">
          <input id="vyCSearchInput" type="search" placeholder="${esc(L3('Search messages (Arabic / English)…', 'ابحث في رسائل المحادثة…', 'Rechercher des messages…'))}">
          <span id="vyCSearchCount" class="small muted" style="min-width:44px;text-align:center">0 / 0</span>
          <button type="button" class="iconbtn" id="vyCSearchPrev" title="Previous" aria-label="Previous">${cmIco('chevron-up')}</button>
          <button type="button" class="iconbtn" id="vyCSearchNext" title="Next" aria-label="Next">${cmIco('chevron-down')}</button>
          <button type="button" class="iconbtn" id="vyCSearchClose" title="Close" aria-label="Close">${cmIco('close')}</button>
        </div>
        <div class="vy-csearch-chips">
          ${[
            ['all', L3('All', 'الكل', 'Tout')],
            ['text', L3('Text', 'نصوص', 'Texte')],
            ['image', L3('Photos', 'صور', 'Photos')],
            ['video', L3('Videos', 'فيديو', 'Vidéos')],
            ['audio', L3('Voice', 'صوتيات', 'Audio')],
            ['file', L3('Files', 'ملفات', 'Fichiers')],
            ['link', L3('Links', 'روابط', 'Liens')],
            ['sticker', L3('Stickers', 'ملصقات', 'Stickers')]
          ].map(([k, l], i) => `<button type="button" class="vy-csearch-chip ${i === 0 ? 'active' : ''}" data-cs-type="${k}">${esc(l)}</button>`).join('')}
        </div>
        <div class="vy-csearch-filters">
          <select id="vyCSearchSender"><option value="">${esc(L3('All participants', 'كل المشاركين', 'Tous'))}</option></select>
          <input type="date" id="vyCSearchFrom">
          <input type="date" id="vyCSearchTo">
        </div>
        <div class="vy-csearch-res" id="vyCSearchRes"></div>`;
      msgs.parentNode.insertBefore(panel, msgs);

      $('vyCSearchClose').onclick = () => panel.classList.remove('open');
      $('vyCSearchInput').oninput = () => runSearch();
      $('vyCSearchSender').onchange = () => runSearch();
      $('vyCSearchFrom').onchange = () => runSearch();
      $('vyCSearchTo').onchange = () => runSearch();
      panel.querySelectorAll('[data-cs-type]').forEach(c => {
        c.onclick = () => {
          panel.querySelectorAll('[data-cs-type]').forEach(x => x.classList.toggle('active', x === c));
          runSearch();
        };
      });
      $('vyCSearchPrev').onclick = () => stepResult(-1);
      $('vyCSearchNext').onclick = () => stepResult(1);
    }
  }

  function populateParticipants() {
    const sel = $('vyCSearchSender');
    if (!sel || !EXT?.state?.members) return;
    const cur = sel.value;
    sel.innerHTML = `<option value="">${esc(L3('All participants', 'كل المشاركين', 'Tous'))}</option>` +
      EXT.state.members.map(m => `<option value="${esc(m.user_id)}">${esc(EXT.displayNameFor(m.user_id))}</option>`).join('');
    sel.value = cur;
  }

  function toggleSearchPanel() {
    ensureSearchUI();
    const p = $('vyChatMsgSearchPanel');
    if (!p) return;
    const open = p.classList.toggle('open');
    if (open) {
      populateParticipants();
      $('vyCSearchInput')?.focus();
      runSearch();
    }
  }

  function highlightTerm(text, q) {
    const safeText = esc(text || '');
    if (!q) return safeText;
    const re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    return safeText.replace(re, '<mark>$1</mark>');
  }

  async function runSearch() {
    const cid = EXT?.state?.convId;
    if (!cid) return;
    const q = ($('vyCSearchInput')?.value || '').trim();
    const qLow = q.toLowerCase();
    const typeChip = document.querySelector('#vyChatMsgSearchPanel .vy-csearch-chip.active')?.dataset.csType || 'all';
    const sender = $('vyCSearchSender')?.value || '';
    const dFrom = $('vyCSearchFrom')?.value ? new Date($('vyCSearchFrom').value + 'T00:00:00').getTime() : 0;
    const dTo = $('vyCSearchTo')?.value ? new Date($('vyCSearchTo').value + 'T23:59:59').getTime() : 0;

    let pool = Array.isArray(EXT.state.messages) ? [...EXT.state.messages] : [];
    try {
      const enc = encodeURIComponent(cid);
      const remote = await EXT.api(`/rest/v1/messages?conversation_id=eq.${enc}&select=*&order=created_at.desc&limit=200`);
      if (Array.isArray(remote)) {
        const map = new Map(pool.map(m => [String(m.id), m]));
        remote.forEach(m => { if (!map.has(String(m.id))) map.set(String(m.id), m); });
        pool = [...map.values()].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      }
    } catch {}

    searchMatches = pool.filter(m => {
      if (m.deleted_for_everyone) return false;
      const body = String(m.body || m.content || '');
      const mt = String(m.message_type || 'text').toLowerCase();
      if (sender && m.sender_id !== sender) return false;
      const ts = new Date(m.created_at).getTime();
      if (dFrom && ts < dFrom) return false;
      if (dTo && ts > dTo) return false;
      if (typeChip === 'link' && !/https?:\/\/\S+/i.test(body)) return false;
      else if (typeChip === 'sticker' && mt !== 'sticker' && !(mt === 'text' && /^[\p{Emoji}\s]{1,6}$/u.test(body))) return false;
      else if (typeChip !== 'all' && typeChip !== 'link' && typeChip !== 'sticker' && mt !== typeChip) return false;
      if (qLow && !body.toLowerCase().includes(qLow) && !String(m.file_name || '').toLowerCase().includes(qLow)) return false;
      return true;
    });

    searchIdx = searchMatches.length ? 0 : -1;
    renderSearchResults(q);
  }

  function renderSearchResults(q) {
    const resBox = $('vyCSearchRes');
    const cntEl = $('vyCSearchCount');
    if (cntEl) cntEl.textContent = searchMatches.length ? `${searchIdx + 1} / ${searchMatches.length}` : '0 / 0';
    if (!resBox) return;
    if (!searchMatches.length) {
      resBox.innerHTML = `<div class="small muted" style="padding:6px;text-align:center">${esc(L3('No matching messages', 'لم يتم العثور على رسائل مطابقة', 'Aucun message trouvé'))}</div>`;
      return;
    }
    resBox.innerHTML = searchMatches.slice(0, 40).map((m, i) => {
      const txt = m.body || m.content || m.file_name || `[${m.message_type || 'media'}]`;
      return `<button type="button" class="vy-csearch-item ${i === searchIdx ? 'active' : ''}" data-cs-idx="${i}">
        <div style="display:flex;justify-content:space-between;font-size:11px;opacity:.75"><b>${esc(EXT.displayNameFor(m.sender_id))}</b><span>${esc(new Date(m.created_at).toLocaleString())}</span></div>
        <div dir="auto" style="font-size:12.5px">${highlightTerm(txt.slice(0, 120), q)}</div>
      </button>`;
    }).join('');
    resBox.querySelectorAll('[data-cs-idx]').forEach(b => {
      b.onclick = () => {
        searchIdx = Number(b.dataset.csIdx);
        jumpToMatch(searchMatches[searchIdx]);
        renderSearchResults(q);
      };
    });
  }

  function stepResult(dir) {
    if (!searchMatches.length) return;
    searchIdx = (searchIdx + dir + searchMatches.length) % searchMatches.length;
    const q = ($('vyCSearchInput')?.value || '').trim();
    jumpToMatch(searchMatches[searchIdx]);
    renderSearchResults(q);
  }

  async function jumpToMatch(msg) {
    if (!msg) return;
    const sel = `.vy-mrow[data-mid="${CSS.escape(String(msg.id))}"]`;
    let row = document.querySelector(sel);
    let tries = 0;
    while (!row && EXT?.state?.hasMore && tries < 6) {
      tries++;
      await EXT.loadOlderMessages?.();
      row = document.querySelector(sel);
    }
    if (!row) {
      BR?.toast?.(L3('Message loaded in search results.', 'الرسالة ظاهرة في نتائج البحث.', 'Message affiché dans les résultats.'));
      return;
    }
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.classList.remove('vy-mi-jump');
    void row.offsetWidth;
    row.classList.add('vy-mi-jump');
    setTimeout(() => row.classList.remove('vy-mi-jump'), 1600);
  }

  function install(bridge) {
    if (!bridge || bridge._chatSearchInstalled) return;
    bridge._chatSearchInstalled = true;
    BR = bridge;
    injectStyles();
    document.addEventListener('click', e => {
      if (activeMenu && !activeMenu.contains(e.target) && !e.target.closest('.vy-ci-more')) closeConvMenu();
    });
    const tryHook = () => {
      if (!window.VYBORA_CHAT_UI?._ext) return false;
      EXT = window.VYBORA_CHAT_UI._ext;
      ensureSearchUI();
      ensureConvTabs();
      EXT.onWire?.(() => ensureSearchUI());
      return true;
    };
    if (!tryHook()) {
      const iv = setInterval(() => { if (tryHook()) clearInterval(iv); }, 200);
      setTimeout(() => clearInterval(iv), 8000);
    }
  }

  window.VYBORA_CHAT_SEARCH = { install, onListRendered, toggleSearchPanel };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
