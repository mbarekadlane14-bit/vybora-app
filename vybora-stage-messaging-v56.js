/* VYBORA — STAGE vs PERSONAL MESSAGING IDENTITY SEPARATION (v56)
 * Dedicated Stage inbox, Stage identity routing, self-messaging, and per-Stage AI.
 * Additive module: preserves existing personal messaging and Stage features.
 * Requires VYBORA-STAGE-MESSAGING-SEPARATION-V56.sql.
 */
(() => {
  'use strict';
  if (window.VYBORA_STAGE_MESSAGING_V56) return;

  let BR = null;
  const SVG = (name, size = 18) => window.VYBORA_ICONS?.ico
    ? window.VYBORA_ICONS.ico(name, size)
    : `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="9"/></svg>`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const enc = encodeURIComponent;
  const uid = () => BR?.state?.user?.id || null;
  const token = () => BR?.state?.session?.access_token || '';
  const lang = () => BR?.state?.lang || document.documentElement.lang || 'en';
  const T = (ar, en, fr, tr) => {
    const l = String(lang()).slice(0, 2);
    if (l === 'ar') return ar;
    if (l === 'fr') return fr || en;
    if (l === 'tr') return tr || en;
    return en;
  };
  const $ = (id) => document.getElementById(id);
  const api = (...a) => BR.api(...a);
  const rpc = (fn, body) => api('/rest/v1/rpc/' + encodeURIComponent(fn), {
    method: 'POST', body: JSON.stringify(body || {})
  });
  const AI_SIGNATURE = 'مولّد بواسطة VYBORA AI';
  const EMOJI = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '✨'];

  const S = {
    mounted: false, open: false,
    myStages: [], activeStage: null, activeStageId: null,
    visitorStage: null, view: 'manager',
    convs: [], conv: null, messages: [], profiles: new Map(),
    tab: 'all', query: '', convQuery: '',
    aiSettings: null, settingsCache: new Map(),
    replyTo: null, sendAs: 'stage', bulk: false, selected: new Set(),
    drawer: null, sub: null, poll: null, typingTimer: null,
    unreadTotal: 0, notifUnread: 0, notifs: [],
    welcomeShownFor: new Set(), loading: false, setupMissing: false
  };

  function toast(msg, bad) {
    try { BR?.toast?.(String(msg || ''), bad); } catch { }
  }
  function safe(fn) { return (...a) => { try { return fn(...a); } catch (e) { console.warn('[VYBORA V56]', e); } }; }
  function fmtTime(ts) {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      const now = new Date();
      const sameDay = d.toDateString() === now.toDateString();
      return sameDay
        ? d.toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString(lang(), { month: 'short', day: 'numeric' });
    } catch { return ''; }
  }
  function fmtDay(ts) {
    try { return new Date(ts).toLocaleDateString(lang(), { weekday: 'long', day: 'numeric', month: 'long' }); }
    catch { return ''; }
  }
  function isVideoUrl(u) { return /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(String(u || '')) || /\/video\//i.test(String(u || '')); }
  function isAudioUrl(u) { return /\.(mp3|wav|ogg|m4a|aac|webm)(\?|#|$)/i.test(String(u || '')) || /\/audio\//i.test(String(u || '')); }
  function isImageUrl(u) { return /\.(png|jpe?g|gif|webp|avif|bmp)(\?|#|$)/i.test(String(u || '')) || /^data:image\//i.test(String(u || '')); }

  /* ---------------------------- Data helpers ---------------------------- */
  async function fetchProfiles(ids) {
    const clean = [...new Set((ids || []).filter(Boolean))].filter(id => !S.profiles.has(id));
    if (!clean.length) return;
    const q = clean.map(enc).join(',');
    const tries = [
      `/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url,last_seen,show_activity,is_verified,username`,
      `/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url,is_verified`,
      `/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url`
    ];
    for (const path of tries) {
      try {
        const rows = await api(path);
        (rows || []).forEach(p => S.profiles.set(p.id, p));
        if ((rows || []).length) return;
      } catch { }
    }
  }
  function profileOf(id) { return S.profiles.get(id) || {}; }
  function displayName(id) {
    if (!id) return T('مسرح', 'Stage', 'Stage', 'Stage');
    if (id === uid()) return T('أنت', 'You', 'Vous', 'Siz');
    const p = profileOf(id);
    return p.full_name || p.username || String(id).slice(0, 8);
  }
  function avatarHTML(url, name, cls = '') {
    const initials = esc(String(name || 'V').trim().slice(0, 1).toUpperCase());
    return url
      ? `<img class="vysm56-av ${cls}" src="${esc(url)}" alt="${esc(name || '')}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="vysm56-av-fb ${cls}" style="display:none">${initials}</span>`
      : `<span class="vysm56-av-fb ${cls}">${initials}</span>`;
  }

  async function loadMyStages() {
    const me = uid();
    if (!me) { S.myStages = []; return []; }
    let list = [];
    try {
      const owned = await api(`/rest/v1/vy_stages?owner_user_id=eq.${enc(me)}&select=*&order=created_at.desc&limit=100`);
      list = (owned || []).slice();
    } catch (e) { if (e?.status === 404) S.setupMissing = true; }
    try {
      const mems = await api(`/rest/v1/vy_stage_members?user_id=eq.${enc(me)}&status=eq.active&select=stage_id,role&limit=100`);
      const ids = [...new Set((mems || []).map(m => m.stage_id).filter(Boolean))];
      if (ids.length) {
        const rows = await api(`/rest/v1/vy_stages?id=in.(${ids.map(enc).join(',')})&select=*&limit=100`);
        const seen = new Set(list.map(s => s.id));
        (rows || []).forEach(s => { if (!seen.has(s.id)) { list.push(s); seen.add(s.id); } });
      }
    } catch { }
    S.myStages = list;
    return list;
  }
  async function loadAiSettings(stageId, force = false) {
    if (!stageId) return null;
    if (!force && S.settingsCache.has(stageId)) return S.settingsCache.get(stageId);
    try {
      const rows = await api(`/rest/v1/stage_ai_settings?stage_id=eq.${enc(stageId)}&select=*&limit=1`);
      const s = (rows && rows[0]) || null;
      S.settingsCache.set(stageId, s);
      return s;
    } catch { return null; }
  }
  async function loadStageSettings(stageId) {
    const map = S.settingsCache.get('stage-settings:' + stageId);
    if (map) return map;
    try {
      const rows = await api(`/rest/v1/vy_stage_settings?stage_id=eq.${enc(stageId)}&select=*&limit=1`);
      const s = (rows && rows[0]) || null;
      S.settingsCache.set('stage-settings:' + stageId, s);
      return s;
    } catch { return null; }
  }
  async function loadNotifications() {
    const me = uid();
    if (!me) { S.notifs = []; return; }
    try {
      const mk = (q) => api(q).catch(() => []);
      const [r1, r2] = await Promise.all([
        mk(`/rest/v1/vy_stage_message_notifications?recipient_user_id=eq.${enc(me)}&select=*&order=created_at.desc&limit=40`),
        mk(`/rest/v1/vy_stage_message_notifications?recipient_stage_id=eq.${enc(me)}&select=*&order=created_at.desc&limit=40`)
      ]);
      S.notifs = [...(r1 || []), ...(r2 || [])].slice(0, 40);
    } catch { S.notifs = []; }
    S.notifUnread = S.notifs.filter(n => !n.is_read).length;
    updateStageBadge();
  }
  function updateStageBadge() {
    let el = $('vysm56TopBadge');
    if (!el) {
      const btn = $('vysm56StageInboxBtn');
      if (!btn) return;
      el = document.createElement('span');
      el.id = 'vysm56TopBadge';
      el.className = 'vysm56-top-badge hidden';
      btn.appendChild(el);
    }
    const total = S.unreadTotal;
    el.textContent = total > 99 ? '99+' : String(total);
    el.classList.toggle('hidden', total <= 0);
  }

  /* --------------------------- Conversation list --------------------------- */
  async function loadConversations() {
    const me = uid();
    const stage = S.activeStage;
    if (!stage || !me) { S.convs = []; renderList(); return; }
    try {
      let path = `/rest/v1/vy_stage_conversations?stage_id=eq.${enc(stage.id)}&select=*&order=last_message_at.desc.nullslast&limit=100`;
      if (S.view === 'visitor') path += `&participant_user_id=eq.${enc(me)}`;
      const rows = await api(path);
      S.convs = rows || [];
      S.setupMissing = false;
    } catch (e) {
      if (e?.status === 404) S.setupMissing = true;
      S.convs = [];
    }
    await fetchProfiles(S.convs.map(c => c.participant_user_id));
    S.unreadTotal = S.view === 'manager'
      ? S.convs.reduce((n, c) => n + (Number(c.unread_for_stage) || 0), 0)
      : S.convs.reduce((n, c) => n + (Number(c.unread_for_user) || 0), 0);
    updateStageBadge();
    await loadNotifications();
    renderList();
  }

  function filteredConvs() {
    let list = S.convs.slice();
    const tab = S.tab;
    if (tab === 'unread') list = list.filter(c => (S.view === 'manager' ? (c.unread_for_stage || 0) : (c.unread_for_user || 0)) > 0);
    else if (tab === 'requests') list = list.filter(c => c.status === 'request');
    else if (tab === 'archived') list = list.filter(c => c.is_archived);
    else if (tab === 'blocked') list = list.filter(c => c.status === 'blocked');
    else list = list.filter(c => !c.is_archived && c.status !== 'blocked');
    if (S.query) {
      const q = S.query.toLowerCase();
      list = list.filter(c => {
        const p = profileOf(c.participant_user_id);
        return [p.full_name, p.username, c.last_message, c.nickname, S.activeStage?.name]
          .some(x => String(x || '').toLowerCase().includes(q));
      });
    }
    return list.sort((a, b) => (Number(b.is_pinned) - Number(a.is_pinned)) || (new Date(b.last_message_at || b.created_at) - new Date(a.last_message_at || a.created_at)));
  }

  function convTitle(c) {
    if (S.view === 'visitor') return S.activeStage?.name || T('مسرح', 'Stage', 'Stage', 'Stage');
    const p = profileOf(c.participant_user_id);
    return c.nickname || p.full_name || p.username || T('زائر', 'Visitor', 'Visiteur', 'Ziyaretçi');
  }
  function convAvatar(c) {
    if (S.view === 'visitor') return S.activeStage?.avatar_url || '';
    return profileOf(c.participant_user_id).avatar_url || '';
  }
  function renderList() {
    const box = $('vysm56Convs');
    if (!box) return;
    const list = filteredConvs();
    if (S.setupMissing) {
      box.innerHTML = `<div class="vysm56-empty">${SVG('info', 26)}<p>${esc(T('طبّق ملف الترحيل VYBORA-STAGE-MESSAGING-SEPARATION-V56.sql في Supabase لتفعيل صناديق المسارح المنفصلة.', 'Apply VYBORA-STAGE-MESSAGING-SEPARATION-V56.sql in Supabase to enable isolated Stage inboxes.', 'Appliquez la migration V56.', 'Ayrı Stage kutuları için V56 SQL göçünü uygulayın.'))}</p></div>`;
      return;
    }
    if (!list.length) {
      box.innerHTML = `<div class="vysm56-empty">${SVG('note', 26)}<p>${esc(T('لا توجد محادثات هنا بعد.', 'No conversations here yet.', 'Aucune conversation.', 'Henüz sohbet yok.'))}</p></div>`;
      return;
    }
    box.innerHTML = list.map(c => {
      const unread = S.view === 'manager' ? (c.unread_for_stage || 0) : (c.unread_for_user || 0);
      const title = convTitle(c);
      const preview = c.last_message ? String(c.last_message).slice(0, 70) : T('ابدأ المحادثة', 'Start a conversation', 'Commencer', 'Sohbeti başlat');
      const badges = [
        c.is_pinned ? `<span class="vysm56-mini-ico" title="Pinned">${SVG('pin', 13)}</span>` : '',
        c.is_muted ? `<span class="vysm56-mini-ico" title="Muted">${SVG('bell-off', 13)}</span>` : '',
        c.status === 'request' ? `<span class="vysm56-chip">${esc(T('طلب', 'Request', 'Demande', 'İstek'))}</span>` : '',
        c.ai_takeover ? `<span class="vysm56-chip ai">${esc(T('يدوي', 'Human', 'Humain', 'İnsan'))}</span>` : ''
      ].join('');
      return `<div class="vysm56-conv ${S.conv?.id === c.id ? 'active' : ''} ${unread ? 'unread' : ''}" data-conv="${esc(c.id)}" role="button" tabindex="0">
        ${avatarHTML(convAvatar(c), title, 'vysm56-av-sm')}
        <div class="vysm56-conv-main">
          <div class="vysm56-conv-top"><b>${esc(title)}</b><span>${esc(fmtTime(c.last_message_at || c.created_at))}</span></div>
          <div class="vysm56-conv-bot"><span class="vysm56-preview">${esc(preview)}</span>${badges}${unread ? `<span class="vysm56-unread">${unread > 99 ? '99+' : unread}</span>` : ''}</div>
        </div>
      </div>`;
    }).join('');
    box.querySelectorAll('[data-conv]').forEach(el => {
      el.onclick = () => openConversation(el.dataset.conv);
      el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openConversation(el.dataset.conv); } };
    });
  }

  /* ----------------------------- Messages load ----------------------------- */
  async function loadMessages(scroll = true) {
    const c = S.conv;
    if (!c) { S.messages = []; renderChat(); return; }
    try {
      let path = `/rest/v1/vy_stage_messages?conversation_id=eq.${enc(c.id)}&select=*&order=created_at.asc&limit=200`;
      if (S.convQuery) {
        const q = String(S.convQuery).replace(/[%_,]/g, ' ').trim();
        if (q) path = `/rest/v1/vy_stage_messages?conversation_id=eq.${enc(c.id)}&select=*&body=ilike.*${enc(q)}*&order=created_at.asc&limit=200`;
      }
      const rows = await api(path);
      S.messages = rows || [];
    } catch { S.messages = []; }
    await fetchProfiles(S.messages.map(m => m.sender_user_id));
    await loadReactions(S.messages.map(m => m.id));
    renderChat(scroll);
    markRead(false);
  }
  async function markRead(asStage = S.view === 'manager') {
    const c = S.conv;
    if (!c) return;
    const field = asStage ? 'unread_for_stage' : 'unread_for_user';
    const readField = asStage ? 'last_read_by_stage_at' : 'last_read_by_user_at';
    if (!(Number(c[field]) || 0)) return;
    try {
      await rpc('vybora_v56_mark_stage_read', { p_conversation_id: c.id, p_as_stage: asStage });
      c[field] = 0;
      c[readField] = new Date().toISOString();
      const idx = S.convs.findIndex(x => x.id === c.id);
      if (idx >= 0) S.convs[idx] = { ...S.convs[idx], [field]: 0 };
      renderList();
    } catch { }
  }

  /* -------------------------- Conversation ensure -------------------------- */
  async function ensureConversation(stageId, participantUserId = uid(), opts = {}) {
    let row;
    try {
      row = await rpc('vybora_v56_ensure_stage_conversation', {
        p_stage_id: stageId,
        p_participant_user_id: participantUserId || uid()
      });
    } catch (e) {
      const m = String(e?.message || e || '');
      if (/is_self.*not-null|violates not-null/i.test(m)) {
        throw new Error(T(
          'يجب تشغيل ملف التحديث VYBORA-PART3-REPAIR-STAGE-IS-SELF-AND-COMMENT-REACTIONS.sql في Supabase لإصلاح مراسلة المنصة.',
          'Please run VYBORA-PART3-REPAIR-STAGE-IS-SELF-AND-COMMENT-REACTIONS.sql in Supabase to repair Stage messaging.',
          'Exécutez VYBORA-PART3-REPAIR-STAGE-IS-SELF-AND-COMMENT-REACTIONS.sql dans Supabase.',
          'Lütfen Supabase içinde VYBORA-PART3-REPAIR-STAGE-IS-SELF-AND-COMMENT-REACTIONS.sql dosyasını çalıştırın.'
        ));
      }
      throw e;
    }
    const c = Array.isArray(row) ? row[0] : row;
    if (!c || !c.id) throw new Error('conversation_unavailable');
    c.is_self = Boolean(c.is_self);
    const existing = S.convs.find(x => x.id === c.id);
    if (existing) Object.assign(existing, c);
    else S.convs.unshift(c);
    renderList();
    return c;
  }

  /* ---------------------------- Chat rendering ---------------------------- */
  function senderIsStage(m) { return m.sender_type === 'stage' || m.sender_type === 'ai'; }
  function mineSide(m) {
    if (S.view === 'visitor') return m.sender_type === 'user' && m.sender_user_id === uid();
    if (S.conv?.is_self) {
      return S.sendAs === 'stage'
        ? senderIsStage(m)
        : (m.sender_type === 'user' && m.sender_user_id === uid());
    }
    return senderIsStage(m);
  }
  function messageSenderLabel(m) {
    if (m.sender_type === 'ai') return (S.activeStage?.name || T('مسرح', 'Stage', 'Stage', 'Stage')) + ' · AI';
    if (m.sender_type === 'stage') return S.activeStage?.name || T('مسرح', 'Stage', 'Stage', 'Stage');
    return displayName(m.sender_user_id);
  }
  function messageMediaHTML(m) {
    if (!m.media_url) return '';
    const u = esc(m.media_url);
    if (m.message_type === 'image' || isImageUrl(u)) return `<a class="vysm56-media" href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="${esc(m.file_name || '')}" loading="lazy"></a>`;
    if (m.message_type === 'video' || m.message_type === 'audio' && isVideoUrl(u) || isVideoUrl(u)) return `<video class="vysm56-media" src="${u}" controls preload="metadata"></video>`;
    if (m.message_type === 'audio' || isAudioUrl(u)) return `<audio class="vysm56-audio" src="${u}" controls preload="metadata"></audio>`;
    return `<a class="vysm56-file" href="${u}" target="_blank" rel="noopener">${SVG('file', 18)}<span>${esc(m.file_name || T('مرفق', 'Attachment', 'Pièce jointe', 'Ek'))}</span></a>`;
  }
  const readStatusIcon = (m, c) => {
    if ((m.sender_type === 'user' && m.sender_user_id === uid()) || senderIsStage(m)) {
      if (m.read_at || (m.sender_type === 'user' ? c?.last_read_by_stage_at : c?.last_read_by_user_at)) return SVG('check-double', 14);
      if (m.delivered_at) return SVG('check', 14);
      return SVG('clock', 14);
    }
    return '';
  };
  function bubbleHTML(m, c) {
    const mine = mineSide(m);
    const ai = m.sender_type === 'ai' || m.ai_generated === true;
    const delAll = !!m.deleted_for_all || !!m.is_deleted;
    const delMe = Array.isArray(m.deleted_for_user_ids) && m.deleted_for_user_ids.includes(uid());
    if (delMe && !delAll) return '';
    const reply = m.reply_to_id ? S.messages.find(x => x.id === m.reply_to_id) : null;
    const reactionRows = S.reactions || [];
    const reacts = reactionRows.filter(r => r.message_id === m.id);
    const myReact = reacts.find(r => r.user_id === uid());
    const isSel = S.selected.has(m.id);
    const body = delAll
      ? `<em>${esc(T('تم حذف هذه الرسالة', 'This message was deleted', 'Message supprimé', 'Bu mesaj silindi'))}</em>`
      : `${reply ? `<div class="vysm56-quote"><span>${esc(messageSenderLabel(reply))}</span><i>${esc(String(reply.body || reply.content || '[media]').slice(0, 90))}</i></div>` : ''}
         ${m.is_forwarded || m.metadata?.forwarded ? `<div class="vysm56-fwd">${SVG('forward', 12)} ${esc(T('مُعاد توجيهها', 'Forwarded', 'Transféré', 'İletildi'))}</div>` : ''}
         ${m.body || m.content ? `<div class="vysm56-text">${esc(m.body || m.content)}</div>` : ''}
         ${messageMediaHTML(m)}
         ${ai ? `<div class="vysm56-ai-sig" title="AI-generated / ${esc(AI_SIGNATURE)}">${SVG('sparkles', 12)}<span>${esc(m.ai_signature || AI_SIGNATURE)}</span></div>` : ''}
         <div class="vysm56-sender-tag">${esc(messageSenderLabel(m))}</div>`;
    return `<div class="vysm56-msg ${mine ? 'mine' : 'theirs'} ${ai ? 'ai' : ''} ${isSel ? 'selected' : ''}" data-mid="${esc(m.id)}">
      ${S.bulk ? `<button type="button" class="vysm56-check" data-act="select-msg" data-mid="${esc(m.id)}">${isSel ? SVG('check', 14) : ''}</button>` : ''}
      <div class="vysm56-bubble">
        ${body}
        <div class="vysm56-meta"><span>${esc(fmtTime(m.created_at))}</span>${m.is_edited ? `<span>${esc(T('معدّلة', 'edited', 'modifié', 'düzenlendi'))}</span>` : ''}${readStatusIcon(m, c)}
          ${!delAll ? `<button type="button" class="vysm56-msg-menu" data-act="msg-menu" data-mid="${esc(m.id)}" aria-label="More">${SVG('more-v', 14)}</button>` : ''}
        </div>
      </div>
      ${reacts.length ? `<div class="vysm56-reacts">${reacts.map(r => `<button type="button" data-act="react" data-mid="${esc(m.id)}" data-emoji="${esc(r.emoji)}" class="${r.user_id === uid() ? 'mine' : ''}">${esc(r.emoji)} <small>${reacts.filter(x => x.emoji === r.emoji).length}</small></button>`).join('')}</div>` : ''}
    </div>`;
  }
  function renderChat(scroll = true) {
    const pane = $('vysm56ChatPane');
    if (!pane) return;
    const c = S.conv;
    if (!c) {
      pane.innerHTML = `<div class="vysm56-no-chat">${SVG('send', 42)}<h3>${esc(T('صناديق المسارح المنفصلة', 'Isolated Stage Inboxes', 'Boîtes Stage séparées', 'Ayrı Stage Kutuları'))}</h3><p>${esc(T('اختر محادثة من القائمة، أو افتح مسرحك لمراسلة المتابعين بهوية المسرح.', 'Select a conversation, or open your Stage to message visitors with the Stage identity.', 'Choisissez une conversation ou ouvrez votre Stage.', 'Bir sohbet seçin veya Stage kimliğiyle mesajlaşın.'))}</p></div>`;
      $('vysm56Root')?.classList.remove('has-conv');
      return;
    }
    $('vysm56Root')?.classList.add('has-conv');
    const stage = S.activeStage || {};
    const otherName = S.view === 'visitor' ? (stage.name || '') : convTitle(c);
    const otherAvatar = S.view === 'visitor' ? (stage.avatar_url || '') : convAvatar(c);
    const aiActive = !!S.aiSettings && (S.aiSettings.messaging_enabled || S.aiSettings.enabled) && !c.ai_takeover;
    const canManage = S.view === 'manager';
    const sendAsLabel = S.sendAs === 'stage' ? (stage.name || T('المسرح', 'Stage', 'Stage', 'Stage')) : T('هويتي الشخصية', 'My Personal Profile', 'Mon profil', 'Kişisel Profilim');
    const welcome = (!S.messages.length && S.aiSettings?.greeting_enabled && S.aiSettings?.greeting_message)
      ? `<div class="vysm56-msg theirs"><div class="vysm56-bubble"><div class="vysm56-text">${esc(S.aiSettings.greeting_message)}</div><div class="vysm56-ai-sig">${SVG('sparkles', 12)}<span>${esc(AI_SIGNATURE)}</span></div></div></div>` : '';
    let lastDay = '';
    const bodyParts = S.messages.map(m => {
      const day = fmtDay(m.created_at);
      const divider = day !== lastDay ? `<div class="vysm56-day"><span>${esc(day)}</span></div>` : '';
      lastDay = day;
      return divider + bubbleHTML(m, c);
    }).join('');
    const bg = esc(c.custom_background || '');
    pane.innerHTML = `
      <div class="vysm56-chat-head">
        <button type="button" class="vysm56-icon" data-act="back-list" aria-label="Back">${SVG('back', 19)}</button>
        ${avatarHTML(otherAvatar, otherName, 'vysm56-av-sm')}
        <div class="vysm56-chat-head-main">
          <b>${esc(otherName)}</b>
          <small>${canManage
            ? `${esc(stage.name || '')} · ${c.ai_takeover ? esc(T('تدخل بشري — AI متوقف', 'Human takeover — AI paused', 'Reprise humaine', 'İnsan devraldı')) : aiActive ? esc(T('مساعد المسرح AI نشط', 'Stage AI active', 'IA Stage active', 'Stage AI aktif')) : esc(T('صندوق المسرح', 'Stage inbox', 'Boîte Stage', 'Stage kutusu'))}`
            : esc(T('تراسل بهوية المسرح', 'Messaging the Stage identity', 'Messagerie avec le Stage', 'Stage kimliğiyle sohbet'))}</small>
        </div>
        <div class="vysm56-chat-tools">
          <button type="button" class="vysm56-icon" data-act="conv-search" title="Search">${SVG('search', 18)}</button>
          <button type="button" class="vysm56-icon" data-act="bulk" title="Select">${SVG('check-double', 18)}</button>
          <button type="button" class="vysm56-icon" data-act="conv-menu" title="Conversation options">${SVG('more-v', 19)}</button>
        </div>
      </div>
      ${S.convQuery ? `<div class="vysm56-findbar">${SVG('search', 15)}<input id="vysm56FindInp" value="${esc(S.convQuery)}" placeholder="${esc(T('بحث داخل المحادثة…', 'Search in conversation…', 'Rechercher…', 'Sohbette ara…'))}"><button type="button" data-act="clear-conv-search">${SVG('close', 14)}</button></div>` : ''}
      <div class="vysm56-msgs" id="vysm56Msgs" style="${bg ? `background-image:url('${bg}')` : ''}">
        ${S.convQuery ? `<div class="vysm56-find-count">${S.messages.length} ${esc(T('نتيجة', 'results', 'résultats', 'sonuç'))}</div>` : ''}
        ${welcome || bodyParts || `<div class="vysm56-empty">${SVG('note', 24)}<p>${esc(T('لا توجد رسائل بعد.', 'No messages yet.', 'Aucun message.', 'Henüz mesaj yok.'))}</p></div>`}
      </div>
      ${S.bulk ? `<div class="vysm56-bulkbar"><b>${S.selected.size} ${esc(T('محددة', 'selected', 'sélectionnés', 'seçili'))}</b>
        <button type="button" data-act="bulk-forward">${SVG('forward', 15)} ${esc(T('توجيه', 'Forward', 'Transférer', 'İlet'))}</button>
        <button type="button" data-act="bulk-delete">${SVG('trash', 15)} ${esc(T('حذف', 'Delete', 'Supprimer', 'Sil'))}</button>
        <button type="button" data-act="bulk-exit">${SVG('close', 15)}</button>
      </div>` : ''}
      ${S.replyTo ? `<div class="vysm56-replybar"><div><b>${esc(messageSenderLabel(S.replyTo))}</b><span>${esc(String(S.replyTo.body || S.replyTo.content || '[media]').slice(0, 100))}</span></div><button type="button" data-act="cancel-reply">${SVG('close', 15)}</button></div>` : ''}
      <div class="vysm56-compose">
        ${canManage && c.is_self ? `<button type="button" class="vysm56-ident-toggle" data-act="toggle-send-as" title="${esc(T('تبديل هوية الإرسال', 'Switch sending identity', 'Changer d’identité', 'Gönderen kimliğini değiştir'))}">${SVG('switch-cam', 15)}<span>${esc(sendAsLabel)}</span></button>` : ''}
        <div class="vysm56-compose-row">
          <button type="button" class="vysm56-icon" data-act="attach" title="Attach">${SVG('attach', 19)}</button>
          <input type="file" id="vysm56File" class="hidden" multiple accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.zip,.txt">
          <input id="vysm56Input" placeholder="${esc(T('اكتب رسالة باسم المسرح…', 'Write as the Stage…', 'Écrire en tant que Stage…', 'Stage olarak yaz…'))}" autocomplete="off">
          <button type="button" class="vysm56-icon" data-act="emoji" title="Emoji">${SVG('smile', 19)}</button>
          <button type="button" class="vysm56-icon" data-act="voice" title="Voice">${SVG('mic', 19)}</button>
          <button type="button" class="vysm56-send" data-act="send" title="Send">${SVG('send', 18)}</button>
        </div>
        <div id="vysm56EmojiBar" class="vysm56-emoji-bar hidden"></div>
      </div>`;
    wireChatInputs();
    if (scroll) {
      const box = $('vysm56Msgs');
      if (box) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
    }
    const findInp = $('vysm56FindInp');
    if (findInp) findInp.oninput = safe(() => { S.convQuery = findInp.value; loadMessages(false); });
  }

  function wireChatInputs() {
    const inp = $('vysm56Input');
    if (inp) {
      inp.onkeydown = e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendText(); }
      };
    }
  }

  /* ------------------------------- Sending -------------------------------- */
  async function sendStageMessage(fields = {}) {
    const c = S.conv;
    if (!c || !uid()) return null;
    const body = fields.body ?? '';
    const asStage = c.is_self ? (S.sendAs === 'stage') : (S.view === 'manager');
    const payload = {
      p_conversation_id: c.id,
      p_body: body,
      p_message_type: fields.message_type || (fields.media_url ? (fields.message_type || 'file') : 'text'),
      p_media_url: fields.media_url || null,
      p_metadata: fields.metadata || {},
      p_reply_to_id: S.replyTo?.id || fields.reply_to_id || null,
      p_as_stage: asStage
    };
    const row = await rpc('vybora_v56_send_stage_message', payload);
    const m = Array.isArray(row) ? row[0] : row;
    if (!m || !m.id) throw new Error('send_failed');
    S.messages.push(m);
    if (asStage) {
      c.ai_takeover = true;
      c.ai_enabled = false;
    }
    S.replyTo = null;
    c.last_message = body || (fields.media_url ? `[${payload.p_message_type}]` : '');
    c.last_message_at = m.created_at;
    c.last_message_sender_type = m.sender_type;
    const idx = S.convs.findIndex(x => x.id === c.id);
    if (idx >= 0) S.convs[idx] = { ...c };
    renderList();
    renderChat(true);
    if (!asStage) triggerStageAi(m);
    return m;
  }
  async function sendText() {
    const inp = $('vysm56Input');
    const txt = String(inp?.value || '').trim();
    if (!txt || S.loading) return;
    S.loading = true;
    try { await sendStageMessage({ body: txt }); if (inp) inp.value = ''; }
    catch (e) { toast(T('تعذّر إرسال الرسالة', 'Could not send message', 'Échec de l’envoi', 'Mesaj gönderilemedi') + ': ' + (e?.message || '')); }
    finally { S.loading = false; }
  }
  async function sendAttachment(file) {
    if (!file || !BR.uploadMedia) return;
    S.loading = true;
    try {
      const kind = /^image\//.test(file.type) ? 'image' : /^video\//.test(file.type) ? 'video' : /^audio\//.test(file.type) ? 'audio' : 'file';
      const url = await BR.uploadMedia(file, kind);
      await sendStageMessage({
        body: kind === 'file' ? file.name : '',
        media_url: url,
        message_type: kind,
        metadata: { file_name: file.name, mime_type: file.type, file_size: file.size }
      });
    } catch (e) { toast(e?.message || T('فشل رفع المرفق', 'Upload failed', 'Échec du téléversement', 'Yükleme başarısız')); }
    finally { S.loading = false; const f = $('vysm56File'); if (f) f.value = ''; }
  }
  async function callStageAi(payload) {
    const t = token();
    if (!t) return null;
    const r = await fetch('/api/stage-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
      body: JSON.stringify(payload)
    });
    return await r.json().catch(() => ({}));
  }
  async function triggerStageAi(visitorMsg) {
    const c = S.conv;
    const st = S.activeStage;
    if (!c || !st || c.ai_takeover) return;
    const ai = await loadAiSettings(st.id, true);
    if (!ai || !(ai.messaging_enabled || ai.enabled) || !ai.auto_reply_enabled) return;
    try {
      await callStageAi({
        action: 'stage_messaging_reply',
        stage_id: st.id,
        conversation_id: c.id,
        message_id: visitorMsg.id
      });
      await loadMessages(true);
      await loadConversations();
    } catch { }
  }

  /* ----------------------------- Voice record ----------------------------- */
  let rec = null, recChunks = [], recTimer = null;
  async function toggleVoice() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return toast(T('التسجيل الصوتي غير مدعوم', 'Voice recording not supported', 'Enregistrement vocal indisponible', 'Ses kaydı desteklenmiyor'));
    }
    if (rec && rec.state === 'recording') {
      try { rec.stop(); } catch { }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      rec = new MediaRecorder(stream);
      recChunks = [];
      rec.ondataavailable = e => { if (e.data?.size) recChunks.push(e.data); };
      rec.onstop = async () => {
        clearInterval(recTimer);
        stream.getTracks().forEach(t => t.stop());
        if (!recChunks.length) return;
        const blob = new Blob(recChunks, { type: rec.mimeType || 'audio/webm' });
        const file = new File([blob], 'voice-' + Date.now() + '.webm', { type: blob.type });
        await sendAttachment(file);
      };
      rec.start();
      toast(T('جاري التسجيل… اضغط مرة أخرى للإرسال', 'Recording… tap again to send', 'Enregistrement…', 'Kayıt… göndermek için tekrar dokunun'));
      recTimer = setInterval(() => { if (rec && rec.state !== 'recording') clearInterval(recTimer); }, 1000);
    } catch { toast(T('تعذّر الوصول إلى الميكروفون', 'Microphone unavailable', 'Microphone indisponible', 'Mikrofon kullanılamıyor')); }
  }

  /* --------------------------- Message actions ---------------------------- */
  async function loadReactions(ids) {
    if (!ids?.length) { S.reactions = []; return; }
    try {
      const rows = await api(`/rest/v1/vy_stage_message_reactions?message_id=in.(${ids.map(enc).join(',')})&select=*`);
      S.reactions = rows || [];
    } catch { S.reactions = []; }
  }
  async function toggleReaction(mid, emoji) {
    const mine = (S.reactions || []).find(r => r.message_id === mid && r.user_id === uid() && r.emoji === emoji);
    try {
      if (mine) await api(`/rest/v1/vy_stage_message_reactions?id=eq.${enc(mine.id)}`, { method: 'DELETE' });
      else await api('/rest/v1/vy_stage_message_reactions', { method: 'POST', body: JSON.stringify({ conversation_id: S.conv.id, message_id: mid, user_id: uid(), emoji }) });
      await loadReactions(S.messages.map(m => m.id));
      renderChat(false);
    } catch (e) { toast(e?.message || 'error'); }
  }
  function openMessageMenu(mid) {
    const m = S.messages.find(x => x.id === mid);
    if (!m) return;
    const mine = mineSide(m);
    BR.modal?.(`
      <div class="vysm56-sheet">
        <h3>${esc(T('خيارات الرسالة', 'Message options', 'Options du message', 'Mesaj seçenekleri'))}</h3>
        <div class="vysm56-emoji-pick">${EMOJI.map(e => `<button type="button" data-react="${e}">${e}</button>`).join('')}</div>
        <button type="button" data-mact="reply">${SVG('reply', 17)} ${esc(T('رد', 'Reply', 'Répondre', 'Yanıtla'))}</button>
        <button type="button" data-mact="forward">${SVG('forward', 17)} ${esc(T('إعادة توجيه', 'Forward', 'Transférer', 'İlet'))}</button>
        <button type="button" data-mact="copy">${SVG('copy', 17)} ${esc(T('نسخ النص', 'Copy text', 'Copier', 'Kopyala'))}</button>
        ${mine ? `<button type="button" data-mact="edit">${SVG('edit', 17)} ${esc(T('تعديل', 'Edit', 'Modifier', 'Düzenle'))}</button>` : ''}
        ${mine ? `<button type="button" data-mact="del-me">${SVG('trash', 17)} ${esc(T('حذف عندي فقط', 'Delete for me', 'Supprimer pour moi', 'Bende sil'))}</button>` : ''}
        ${mine ? `<button type="button" data-mact="del-all" class="danger">${SVG('trash', 17)} ${esc(T('حذف للجميع', 'Delete for everyone', 'Supprimer pour tous', 'Herkes için sil'))}</button>` : ''}
        <button type="button" data-mact="close">${SVG('close', 17)} ${esc(T('إلغاء', 'Cancel', 'Annuler', 'İptal'))}</button>
      </div>`, true);
    document.querySelectorAll('.vysm56-sheet [data-mact], .vysm56-sheet [data-react]').forEach(btn => {
      btn.onclick = async () => {
        const act = btn.dataset.mact;
        const em = btn.dataset.react;
        BR.closeModal?.();
        if (em) return toggleReaction(mid, em);
        if (act === 'close') return;
        if (act === 'reply') { S.replyTo = m; renderChat(false); return; }
        if (act === 'copy') {
          try { await navigator.clipboard.writeText(String(m.body || m.content || '')); toast(T('تم النسخ', 'Copied', 'Copié', 'Kopyalandı')); } catch { }
          return;
        }
        if (act === 'edit') {
          const val = prompt(T('تعديل الرسالة', 'Edit message', 'Modifier le message', 'Mesajı düzenle'), String(m.body || m.content || ''));
          if (val == null || !val.trim()) return;
          try {
            await api(`/rest/v1/vy_stage_messages?id=eq.${enc(mid)}`, { method: 'PATCH', body: JSON.stringify({ body: val.trim(), content: val.trim(), is_edited: true }) });
            await loadMessages(false);
          } catch (e) { toast(e?.message || 'error'); }
          return;
        }
        if (act === 'del-me') {
          const others = (m.deleted_for_user_ids || []).filter(x => x !== uid());
          others.push(uid());
          try { await api(`/rest/v1/vy_stage_messages?id=eq.${enc(mid)}`, { method: 'PATCH', body: JSON.stringify({ deleted_for_user_ids: others }) }); await loadMessages(false); } catch { }
          return;
        }
        if (act === 'del-all') {
          try { await api(`/rest/v1/vy_stage_messages?id=eq.${enc(mid)}`, { method: 'PATCH', body: JSON.stringify({ deleted_for_all: true, is_deleted: true, body: '', content: '', media_url: null }) }); await loadMessages(false); } catch { }
          return;
        }
        if (act === 'forward') return openForward([mid]);
      };
    });
  }
  async function openForward(mids) {
    const items = mids.map(id => S.messages.find(m => m.id === id)).filter(Boolean);
    if (!items.length) return;
    let targets = [];
    try {
      const rows = await api('/rest/v1/vy_stage_conversations?select=id,stage_id,participant_user_id,status&limit=100');
      targets = (rows || []).filter(c => c.status !== 'blocked' && c.id !== S.conv?.id);
    } catch { }
    const opts = targets.map(c => `<label class="vysm56-fwd-row"><input type="checkbox" value="${esc(c.id)}"><span>${esc(c.stage_id === S.activeStageId ? 'Stage · ' : 'Personal · ' + displayName(c.participant_user_id))}</span></label>`).join('');
    BR.modal?.(`<div class="vysm56-sheet"><h3>${esc(T('إعادة توجيه إلى', 'Forward to', 'Transférer vers', 'İletilecekler'))}</h3>
      <div class="vysm56-fwd-list">${opts || `<p>${esc(T('لا توجد محادثات متاحة', 'No available conversations', 'Aucune conversation', 'Uygun sohbet yok'))}</p>`}</div>
      <div class="vysm56-sheet-row"><button type="button" data-f="cancel">${esc(T('إلغاء', 'Cancel', 'Annuler', 'İptal'))}</button><button type="button" class="primary" data-f="send">${esc(T('إرسال', 'Send', 'Envoyer', 'Gönder'))}</button></div>
    </div>`, true);
    document.querySelectorAll('.vysm56-sheet [data-f]').forEach(b => b.onclick = async () => {
      const f = b.dataset.f;
      BR.closeModal?.();
      if (f !== 'send') return;
      const ids = [...document.querySelectorAll('.vysm56-fwd-row input:checked')].map(x => x.value);
      for (const cid of ids) {
        for (const m of items) {
          try {
            await rpc('vybora_v56_send_stage_message', {
              p_conversation_id: cid,
              p_body: String(m.body || m.content || ''),
              p_message_type: m.message_type || 'text',
              p_media_url: m.media_url || null,
              p_metadata: Object.assign({}, m.metadata || {}, { forwarded: true, forwarded_from_id: m.id }),
              p_as_stage: S.view === 'manager'
            });
          } catch { }
        }
      }
      toast(T('تمت إعادة التوجيه', 'Forwarded', 'Transféré', 'İletildi'));
      await loadConversations();
    });
  }

  /* -------------------------- Conversation options ------------------------ */
  async function patchConv(changes) {
    if (!S.conv) return;
    try {
      const rows = await api(`/rest/v1/vy_stage_conversations?id=eq.${enc(S.conv.id)}`, { method: 'PATCH', body: JSON.stringify(changes) });
      Object.assign(S.conv, (rows && rows[0]) || changes);
      const idx = S.convs.findIndex(x => x.id === S.conv.id);
      if (idx >= 0) S.convs[idx] = { ...S.conv };
      renderList();
      renderChat(false);
      return true;
    } catch (e) { toast(e?.message || 'error'); return false; }
  }
  function openConvMenu() {
    const c = S.conv;
    if (!c) return;
    const canManage = S.view === 'manager';
    BR.modal?.(`<div class="vysm56-sheet">
      <h3>${esc(T('خيارات المحادثة', 'Conversation options', 'Options de la conversation', 'Sohbet seçenekleri'))}</h3>
      <button type="button" data-cact="pin">${SVG(c.is_pinned ? 'pin-off' : 'pin', 17)} ${esc(c.is_pinned ? T('إلغاء التثبيت', 'Unpin', 'Désépingler', 'Sabitlemeyi kaldır') : T('تثبيت', 'Pin', 'Épingler', 'Sabitle'))}</button>
      <button type="button" data-cact="mute">${SVG(c.is_muted ? 'bell' : 'bell-off', 17)} ${esc(c.is_muted ? T('إلغاء الكتم', 'Unmute', 'Réactiver', 'Sesi aç') : T('كتم', 'Mute', 'Couper', 'Sessize al'))}</button>
      <button type="button" data-cact="unread">${SVG('mark-unread', 17)} ${esc(T('تحديد كغير مقروء', 'Mark unread', 'Marquer non lu', 'Okunmadı işaretle'))}</button>
      <button type="button" data-cact="archive">${SVG('archive', 17)} ${esc(c.is_archived ? T('استرجاع من الأرشيف', 'Restore', 'Restaurer', 'Arşivden geri al') : T('أرشفة', 'Archive', 'Archiver', 'Arşivle'))}</button>
      <button type="button" data-cact="nickname">${SVG('edit', 17)} ${esc(T('لقبParticipant', 'Nickname', 'Surnom', 'Takma ad'))}</button>
      <button type="button" data-cact="background">${SVG('palette', 17)} ${esc(T('خلفية المحادثة', 'Background', 'Fond', 'Arka plan'))}</button>
      <button type="button" data-cact="screenshot">${SVG('screenshot', 17)} ${esc(T('لقطة المحادثة', 'Conversation screenshot', 'Capture', 'Sohbet ekran görüntüsü'))}</button>
      ${canManage && c.ai_takeover ? `<button type="button" data-cact="resume-ai">${SVG('sparkles', 17)} ${esc(T('استئناف مساعد المسرح AI', 'Resume Stage AI', 'Réactiver l’IA', 'Stage AI’yı sürdür'))}</button>` : ''}
      ${canManage ? `<button type="button" data-cact="request">${SVG(c.status === 'request' ? 'check' : 'shield', 17)} ${esc(c.status === 'request' ? T('قبول طلب المراسلة', 'Accept request', 'Accepter', 'İsteği kabul et') : T('خصوصية / طلبات', 'Privacy / requests', 'Confidentialité', 'Gizlilik'))}</button>` : ''}
      <button type="button" data-cact="block" class="danger">${SVG('block', 17)} ${esc(c.status === 'blocked' ? T('إلغاء الحظر', 'Unblock', 'Débloquer', 'Engeli kaldır') : T('حظر', 'Block', 'Bloquer', 'Engelle'))}</button>
      <button type="button" data-cact="report" class="danger">${SVG('info', 17)} ${esc(T('إبلاغ', 'Report', 'Signaler', 'Bildir'))}</button>
      <button type="button" data-cact="clear">${SVG('trash', 17)} ${esc(T('مسح السجل', 'Clear history', 'Effacer l’historique', 'Geçmişi temizle'))}</button>
      <button type="button" data-cact="close">${SVG('close', 17)} ${esc(T('إلغاء', 'Cancel', 'Annuler', 'İptal'))}</button>
    </div>`, true);
    document.querySelectorAll('.vysm56-sheet [data-cact]').forEach(b => b.onclick = async () => {
      const a = b.dataset.cact;
      BR.closeModal?.();
      if (a === 'close') return;
      if (a === 'pin') return patchConv({ is_pinned: !c.is_pinned });
      if (a === 'mute') return patchConv({ is_muted: !c.is_muted });
      if (a === 'unread') {
        const field = S.view === 'manager' ? 'unread_for_stage' : 'unread_for_user';
        await patchConv({ [field]: (Number(c[field]) || 0) + 1 });
        return;
      }
      if (a === 'archive') return patchConv({ is_archived: !c.is_archived });
      if (a === 'nickname') {
        const v = prompt(T('لقب لهذاParticipant', 'Nickname for this visitor', 'Surnom', 'Takma ad'), c.nickname || '');
        if (v != null) await patchConv({ nickname: v.trim() || null });
        return;
      }
      if (a === 'background') {
        const v = prompt(T('رابط صورة الخلفية (اتركه فارغاً للإزالة)', 'Background image URL (blank to remove)'), c.custom_background || '');
        if (v != null) await patchConv({ custom_background: v.trim() || null });
        return;
      }
      if (a === 'screenshot') return openScreenshot();
      if (a === 'resume-ai') return patchConv({ ai_takeover: false, ai_enabled: true });
      if (a === 'request') {
        if (c.status === 'request') return patchConv({ status: 'active' });
        return openSettings('privacy');
      }
      if (a === 'block') {
        if (c.status === 'blocked') {
          await api(`/rest/v1/vy_stage_blocked_conversations?stage_id=eq.${enc(c.stage_id)}&user_id=eq.${enc(c.participant_user_id)}`, { method: 'DELETE' });
          return patchConv({ status: 'active' });
        }
        try { await api('/rest/v1/vy_stage_blocked_conversations', { method: 'POST', body: JSON.stringify({ stage_id: c.stage_id, user_id: c.participant_user_id, conversation_id: c.id, blocked_by: uid() }) }); } catch { }
        return patchConv({ status: 'blocked' });
      }
      if (a === 'report') {
        const reason = prompt(T('سبب الإبلاغ', 'Report reason', 'Motif', 'Bildirim nedeni'), '');
        if (!reason) return;
        try { await api('/rest/v1/vy_stage_message_reports', { method: 'POST', body: JSON.stringify({ stage_id: c.stage_id, conversation_id: c.id, reporter_user_id: uid(), reason }) }); toast(T('تم إرسال البلاغ', 'Report submitted', 'Signalement envoyé', 'Bildirim gönderildi')); } catch (e) { toast(e?.message || 'error'); }
        return;
      }
      if (a === 'clear') {
        if (!confirm(T('مسح كل رسائل هذه المحادثة؟', 'Clear all messages in this conversation?', 'Effacer tous les messages ?', 'Tüm mesajlar temizlensin mi?'))) return;
        try { await api(`/rest/v1/vy_stage_messages?conversation_id=eq.${enc(c.id)}`, { method: 'DELETE' }); S.messages = []; renderChat(false); } catch (e) { toast(e?.message || 'error'); }
      }
    });
  }
  function openScreenshot() {
    try {
      if (window.VYBORA_CHAT_UI?.openScreenshot) {
        window.VYBORA_CHAT_UI.openScreenshot({
          title: S.view === 'visitor' ? S.activeStage?.name : convTitle(S.conv),
          messages: S.messages.map(m => ({ sender_id: senderIsStage(m) ? 'stage' : m.sender_user_id, body: m.body || m.content || '', created_at: m.created_at }))
        });
        return;
      }
    } catch { }
    const lines = S.messages.slice(-40).map(m => `[${fmtTime(m.created_at)}] ${messageSenderLabel(m)}: ${m.body || m.content || '[media]'}`).join('\n');
    const canvas = document.createElement('canvas');
    canvas.width = 900; canvas.height = Math.max(300, 80 + lines.split('\n').length * 26);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#10121c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff'; ctx.font = '600 20px sans-serif';
    ctx.fillText((S.activeStage?.name || 'VYBORA Stage') + ' — ' + T('لقطة المحادثة', 'Conversation screenshot', 'Capture', 'Sohbet görüntüsü'), 28, 42);
    ctx.font = '15px sans-serif';
    lines.split('\n').forEach((l, i) => ctx.fillText(l.slice(0, 110), 28, 80 + i * 26));
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'vybora-stage-chat.png';
    a.click();
  }
  async function bulkDelete() {
    if (!S.selected.size) return;
    const ids = [...S.selected];
    try {
      for (const id of ids) {
        const m = S.messages.find(x => x.id === id);
        if (!m || !mineSide(m)) continue;
        const others = (m.deleted_for_user_ids || []).filter(x => x !== uid());
        others.push(uid());
        await api(`/rest/v1/vy_stage_messages?id=eq.${enc(id)}`, { method: 'PATCH', body: JSON.stringify({ deleted_for_user_ids: others }) });
      }
      S.selected.clear(); S.bulk = false;
      await loadMessages(false);
    } catch (e) { toast(e?.message || 'error'); }
  }

  /* --------------------------- Settings drawer --------------------------- */
  async function openSettings(section = 'general') {
    const stage = S.activeStage;
    if (!stage || S.view !== 'manager') return;
    const ai = await loadAiSettings(stage.id, true);
    const ss = await loadStageSettings(stage.id);
    S.drawer = section;
    const el = $('vysm56Drawer');
    if (!el) return;
    const perm = ss?.privacy?.allow_messages || stage.allow_messages || 'followers';
    const aiOn = !!ai && (ai.messaging_enabled || ai.enabled);
    const autoOn = ai ? ai.auto_reply_enabled !== false : true;
    const wh = ai?.working_hours || {};
    const sections = [
      ['general', T('عام', 'General', 'Général', 'Genel')],
      ['ai', T('مساعد المسرح AI', 'Stage AI Assistant', 'IA du Stage', 'Stage AI')],
      ['auto', T('الردود التلقائية', 'Auto replies', 'Réponses auto', 'Otomatik yanıt')],
      ['hours', T('ساعات العمل', 'Working hours', 'Horaires', 'Çalışma saatleri')],
      ['privacy', T('الخصوصية والصلاحيات', 'Privacy & permissions', 'Confidentialité', 'Gizlilik')],
      ['activity', T('سجل AI والنشاط', 'AI history & activity', 'Historique IA', 'AI geçmişi')]
    ];
    let content = '';
    if (section === 'general') {
      content = `<div class="vysm56-field"><label>${esc(T('رسالة الترحيب', 'Welcome message', 'Message de bienvenue', 'Karşılama mesajı'))}</label>
        <textarea id="vysm56Welcome" rows="3">${esc(ss?.welcome_message || ai?.greeting_message || '')}</textarea></div>
        <div class="vysm56-field"><label>${esc(T('الإشعارات', 'Notifications', 'Notifications', 'Bildirimler'))}</label>
        <label class="vysm56-check"><input type="checkbox" id="vysm56NotifyStage" ${ss?.notifications?.stage_messages !== false ? 'checked' : ''}> ${esc(T('إشعار عند وصول رسالة إلى صندوق المسرح', 'Notify on new Stage inbox message', 'Notifier pour un nouveau message Stage', 'Stage kutusuna mesaj gelince bildir'))}</label></div>
        <div class="vysm56-sheet-row"><button type="button" class="primary" data-sact="save-general">${esc(T('حفظ', 'Save', 'Enregistrer', 'Kaydet'))}</button></div>`;
    } else if (section === 'ai') {
      content = `<div class="vysm56-field"><label>${esc(T('تفعيل مساعد المسرح للمراسلة', 'Enable Stage AI for messaging', 'Activer l’IA du Stage', 'Stage AI mesajlaşmasını aç'))}</label>
        <label class="vysm56-check"><input type="checkbox" id="vysm56AiEnabled" ${aiOn ? 'checked' : ''}> ${esc(T('يرد AI بهوية المسرح مع وسم «مولّد بواسطة VYBORA AI»', 'AI replies with Stage identity and a discreet AI-generated label', 'L’IA répond au nom du Stage avec mention IA', 'AI Stage kimliğiyle ve AI etiketiyle yanıtlar'))}</label></div>
        <div class="vysm56-field"><label>${esc(T('الرد التلقائي', 'Automatic replies', 'Réponses automatiques', 'Otomatik yanıtlar'))}</label>
        <label class="vysm56-check"><input type="checkbox" id="vysm56AutoReply" ${autoOn ? 'checked' : ''}> ${esc(T('الرد تلقائياً على رسائل الزوار', 'Reply automatically to visitor messages', 'Répondre automatiquement', 'Ziyaretçilere otomatik yanıt'))}</label></div>
        <div class="vysm56-field"><label>${esc(T('اسم المساعد', 'Assistant name', 'Nom de l’assistant', 'Asistan adı'))}</label>
          <input id="vysm56AiName" value="${esc(ai?.assistant_name || '')}"></div>
        <div class="vysm56-field"><label>${esc(T('شخصية المسرح / الأسلوب', 'Personality & style', 'Personnalité / style', 'Kişilik / üslup'))}</label>
          <select id="vysm56AiPreset">${[['friendly','ودود','Friendly'],['professional','احترافي','Professional'],['formal','رسمي','Formal'],['playful','مرح','Playful'],['firm','حازم','Firm'],['custom','مخصص','Custom']].map(([v,a,e]) => `<option value="${v}" ${ai?.personality_preset === v ? 'selected' : ''}>${esc(T(a,e))}</option>`).join('')}</select></div>
        <div class="vysm56-field"><label>${esc(T('تعليمات الأسلوب / معرفة المسرح', 'Style instructions / Stage knowledge', 'Instructions / connaissances', 'Üslup / Stage bilgisi'))}</label>
          <textarea id="vysm56AiStyle" rows="3">${esc(ai?.speaking_style || ai?.extra_instructions || '')}</textarea>
          <small>${esc(T('لا يخترع AI أسعاراً أو خدماتاً أو سياسات أو وعوداً؛ يستخدم فقط المعرفة المعتمدة في Stage AI.', 'AI never invents prices, services, policies or promises; it only uses approved Stage AI knowledge.', 'L’IA n’invente jamais de prix ou promesses.', 'AI onaylı bilgi dışında fiyat veya söz uydurmaz.'))}</small></div>
        <div class="vysm56-field"><label>${esc(T('الرد الاحتياطي', 'Fallback message', 'Message de repli', 'Yedek mesaj'))}</label>
          <textarea id="vysm56Fallback" rows="2">${esc(ai?.fallback_message || '')}</textarea></div>
        <div class="vysm56-field"><label>${esc(T('التدخل البشري', 'Human takeover', 'Reprise humaine', 'İnsan devralma'))}</label>
          <div class="vysm56-takeover-row"><span>${S.conv?.ai_takeover ? esc(T('AI متوقف حالياً — رد بشري نشط', 'AI paused — human handling active', 'IA en pause', 'AI duraklatıldı')) : esc(T('AI نشط', 'AI active', 'IA active', 'AI aktif'))}</span>
            <button type="button" data-sact="toggle-takeover">${esc(S.conv?.ai_takeover ? T('استئناف AI', 'Resume AI', 'Réactiver l’IA', 'AI’yı sürdür') : T('تولّي الرد يدوياً', 'Take over manually', 'Prendre la main', 'Elle al'))}</button></div></div>
        <div class="vysm56-sheet-row"><button type="button" class="primary" data-sact="save-ai">${esc(T('حفظ إعدادات AI', 'Save AI settings', 'Enregistrer l’IA', 'AI ayarlarını kaydet'))}</button></div>`;
    } else if (section === 'auto') {
      content = `<p class="vysm56-hint">${esc(T('تُدار الردود الجاهزة والأسئلة الشائعة من مكتبة Stage AI، وتُطبّق هنا تلقائياً على محادثات المسرح.', 'Predefined replies and FAQs are managed in the Stage AI library and applied automatically to Stage messaging.', 'Les réponses prédéfinies viennent de la bibliothèque IA du Stage.', 'Hazır yanıtlar Stage AI kütüphanesinden yönetilir.'))}</p>
        <div id="vysm56FaqList" class="vysm56-faq-list">${esc(T('جاري التحميل…', 'Loading…', 'Chargement…', 'Yükleniyor…'))}</div>`;
    } else if (section === 'hours') {
      const days = Array.isArray(wh.days) ? wh.days : [1, 2, 3, 4, 5];
      const dayNames = [[0,'الأحد','Sun'],[1,'الإثنين','Mon'],[2,'الثلاثاء','Tue'],[3,'الأربعاء','Wed'],[4,'الخميس','Thu'],[5,'الجمعة','Fri'],[6,'السبت','Sat']];
      content = `<div class="vysm56-field"><label class="vysm56-check"><input type="checkbox" id="vysm56HoursOn" ${ai?.working_hours_enabled ? 'checked' : ''}> ${esc(T('تقييد الردود التلقائية بساعات العمل', 'Limit automatic replies to working hours', 'Limiter aux horaires', 'Çalışma saatleriyle sınırla'))}</label></div>
        <div class="vysm56-field"><label>${esc(T('أيام العمل', 'Working days', 'Jours', 'Günler'))}</label>
          <div class="vysm56-days">${dayNames.map(([i,a,e]) => `<label><input type="checkbox" data-day="${i}" ${days.includes(i) ? 'checked' : ''}> ${esc(T(a,e))}</label>`).join('')}</div></div>
        <div class="vysm56-two"><div class="vysm56-field"><label>${esc(T('من', 'From', 'De', 'Başlangıç'))}</label><input type="time" id="vysm56From" value="${esc(wh.start || '09:00')}"></div>
        <div class="vysm56-field"><label>${esc(T('إلى', 'To', 'À', 'Bitiş'))}</label><input type="time" id="vysm56To" value="${esc(wh.end || '18:00')}"></div></div>
        <div class="vysm56-field"><label>${esc(T('رسالة خارج ساعات العمل', 'Outside-hours message', 'Message hors horaires', 'Saat dışı mesaj'))}</label>
          <textarea id="vysm56Outside" rows="2">${esc(wh.outside_message || '')}</textarea></div>
        <div class="vysm56-sheet-row"><button type="button" class="primary" data-sact="save-hours">${esc(T('حفظ', 'Save', 'Enregistrer', 'Kaydet'))}</button></div>`;
    } else if (section === 'privacy') {
      content = `<div class="vysm56-field"><label>${esc(T('من يمكنه مراسلة المسرح', 'Who can message this Stage', 'Qui peut écrire au Stage', 'Stage’e kim yazabilir'))}</label>
        <select id="vysm56Perm">${[['public',T('الجميع','Everyone'),'public'],['followers',T('المتابعون فقط','Followers only'),'followers'],['none',T('لا أحد','No one'),'none']].map(([v,l]) => `<option value="${v}" ${perm === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
        <div class="vysm56-field"><label>${esc(T('طلبات المراسلة', 'Message requests', 'Demandes', 'Mesaj istekleri'))}</label>
          <div id="vysm56Requests">${esc(T('جاري التحميل…', 'Loading…', 'Chargement…', 'Yükleniyor…'))}</div></div>
        <div class="vysm56-field"><label>${esc(T('المحظورون', 'Blocked', 'Bloqués', 'Engellenenler'))}</label>
          <div id="vysm56Blocks">${esc(T('جاري التحميل…', 'Loading…', 'Chargement…', 'Yükleniyor…'))}</div></div>
        <div class="vysm56-sheet-row"><button type="button" class="primary" data-sact="save-privacy">${esc(T('حفظ الصلاحية', 'Save permission', 'Enregistrer', 'İzni kaydet'))}</button></div>`;
      loadPrivacyLists();
    } else if (section === 'activity') {
      content = `<div class="vysm56-field"><label>${esc(T('نشاط مساعد المسرح AI', 'Stage AI history & activity', 'Historique IA', 'AI geçmişi'))}</label>
        <div id="vysm56AiHistory">${esc(T('جاري التحميل…', 'Loading…', 'Chargement…', 'Yükleniyor…'))}</div></div>`;
      loadAiHistory();
    }
    el.innerHTML = `<div class="vysm56-drawer-head"><b>${esc(stage.name)}</b><button type="button" class="vysm56-icon" data-sact="close">${SVG('close', 18)}</button></div>
      <div class="vysm56-drawer-tabs">${sections.map(([k,l]) => `<button type="button" data-sact="tab" data-tab="${k}" class="${k === section ? 'active' : ''}">${esc(l)}</button>`).join('')}</div>
      <div class="vysm56-drawer-body">${content}</div>`;
    el.classList.remove('hidden');
    el.querySelectorAll('[data-sact]').forEach(b => b.onclick = safe(() => handleSettingsAction(b.dataset.sact, b)));
  }
  async function loadPrivacyLists() {
    const stage = S.activeStage;
    if (!stage) return;
    const reqBox = $('vysm56Requests');
    const blockBox = $('vysm56Blocks');
    try {
      const rows = await api(`/rest/v1/vy_stage_conversations?stage_id=eq.${enc(stage.id)}&status=eq.request&select=*&limit=50`);
      if (reqBox) reqBox.innerHTML = (rows || []).length
        ? rows.map(c => `<div class="vysm56-list-row"><span>${esc(displayName(c.participant_user_id))}</span><button type="button" data-accept-req="${esc(c.id)}">${esc(T('قبول', 'Accept', 'Accepter', 'Kabul'))}</button></div>`).join('')
        : `<p class="vysm56-hint">${esc(T('لا توجد طلبات معلّقة', 'No pending requests', 'Aucune demande', 'Bekleyen istek yok'))}</p>`;
      reqBox?.querySelectorAll('[data-accept-req]').forEach(b => b.onclick = safe(async () => {
        await api(`/rest/v1/vy_stage_conversations?id=eq.${enc(b.dataset.acceptReq)}`, { method: 'PATCH', body: JSON.stringify({ status: 'active' }) });
        await loadConversations(); openSettings('privacy');
      }));
    } catch { }
    try {
      const rows = await api(`/rest/v1/vy_stage_blocked_conversations?stage_id=eq.${enc(stage.id)}&select=*&limit=50`);
      if (blockBox) blockBox.innerHTML = (rows || []).length
        ? rows.map(b => `<div class="vysm56-list-row"><span>${esc(displayName(b.user_id))}</span><button type="button" data-unblock="${esc(b.id)}" data-uid="${esc(b.user_id)}">${esc(T('إلغاء الحظر', 'Unblock', 'Débloquer', 'Engeli kaldır'))}</button></div>`).join('')
        : `<p class="vysm56-hint">${esc(T('لا مستخدمين محظورين', 'No blocked users', 'Aucun bloqué', 'Engellenen yok'))}</p>`;
      blockBox?.querySelectorAll('[data-unblock]').forEach(b => b.onclick = safe(async () => {
        await api(`/rest/v1/vy_stage_blocked_conversations?id=eq.${enc(b.dataset.unblock)}`, { method: 'DELETE' });
        await api(`/rest/v1/vy_stage_conversations?stage_id=eq.${enc(S.activeStage.id)}&participant_user_id=eq.${enc(b.dataset.uid)}`, { method: 'PATCH', body: JSON.stringify({ status: 'active' }) });
        await loadConversations(); openSettings('privacy');
      }));
    } catch { }
  }
  async function loadAiHistory() {
    const box = $('vysm56AiHistory');
    const stage = S.activeStage;
    if (!box || !stage) return;
    try {
      const rows = await api(`/rest/v1/vy_stage_messages?stage_id=eq.${enc(stage.id)}&sender_type=eq.ai&select=id,conversation_id,body,created_at,ai_signature&order=created_at.desc&limit=40`);
      box.innerHTML = (rows || []).length ? rows.map(m => `<div class="vysm56-hist-row"><span>${esc(fmtTime(m.created_at))}</span><i>${esc(String(m.body || '').slice(0, 120))}</i></div>`).join('')
        : `<p class="vysm56-hint">${esc(T('لا توجد ردود AI بعد.', 'No AI replies yet.', 'Aucune réponse IA.', 'Henüz AI yanıtı yok.'))}</p>`;
    } catch { box.innerHTML = `<p class="vysm56-hint">${esc(T('تعذّر تحميل السجل', 'Could not load history', 'Historique indisponible', 'Geçmiş yüklenemedi'))}</p>`; }
  }
  async function handleSettingsAction(act, btn) {
    const stage = S.activeStage;
    if (act === 'close') { $('vysm56Drawer')?.classList.add('hidden'); S.drawer = null; return; }
    if (act === 'tab') return openSettings(btn.dataset.tab);
    if (!stage) return;
    const ai = S.aiSettings || {};
    const val = (id) => $(id)?.value;
    const chk = (id) => !!$(id)?.checked;
    if (act === 'save-general') {
      const welcome = val('vysm56Welcome') || '';
      try {
        await api('/rest/v1/vy_stage_settings', { method: 'POST', body: JSON.stringify({ stage_id: stage.id, welcome_message: welcome }) });
      } catch {
        await api(`/rest/v1/vy_stage_settings?stage_id=eq.${enc(stage.id)}`, { method: 'PATCH', body: JSON.stringify({ welcome_message: welcome }) });
      }
      await api('/rest/v1/stage_ai_settings', { method: 'POST', prefer: 'resolution=merge-duplicates', body: JSON.stringify({ stage_id: stage.id, greeting_message: welcome, greeting_enabled: !!welcome }) });
      S.settingsCache.delete('stage-settings:' + stage.id);
      S.settingsCache.delete(stage.id);
      toast(T('تم الحفظ', 'Saved', 'Enregistré', 'Kaydedildi'));
      return;
    }
    if (act === 'save-ai') {
      const payload = {
        stage_id: stage.id,
        messaging_enabled: chk('vysm56AiEnabled'),
        enabled: chk('vysm56AiEnabled'),
        auto_reply_enabled: chk('vysm56AutoReply'),
        assistant_name: val('vysm56AiName') || null,
        personality_preset: val('vysm56AiPreset') || 'friendly',
        speaking_style: val('vysm56AiStyle') || null,
        fallback_message: val('vysm56Fallback') || null
      };
      await api('/rest/v1/stage_ai_settings', { method: 'POST', prefer: 'resolution=merge-duplicates', body: JSON.stringify(payload) });
      S.settingsCache.delete(stage.id);
      S.aiSettings = await loadAiSettings(stage.id, true);
      renderChat(false);
      toast(T('تم حفظ إعدادات AI', 'AI settings saved', 'IA enregistrée', 'AI ayarları kaydedildi'));
      return;
    }
    if (act === 'toggle-takeover') {
      const next = !S.conv?.ai_takeover;
      await patchConv({ ai_takeover: next, ai_enabled: !next });
      toast(next ? T('تم تولّي الرد يدوياً — AI متوقف', 'Manual takeover — AI paused', 'Reprise humaine', 'İnsan devraldı — AI durdu') : T('تم استئناف AI', 'AI resumed', 'IA réactivée', 'AI sürdürüldü'));
      openSettings('ai');
      return;
    }
    if (act === 'save-hours') {
      const days = [...document.querySelectorAll('.vysm56-drawer [data-day]:checked')].map(x => Number(x.dataset.day));
      const wh = {
        days, start: val('vysm56From') || '09:00', end: val('vysm56To') || '18:00',
        outside_message: val('vysm56Outside') || null, timezone: ai.working_hours?.timezone || 'UTC'
      };
      await api('/rest/v1/stage_ai_settings', { method: 'POST', prefer: 'resolution=merge-duplicates', body: JSON.stringify({ stage_id: stage.id, working_hours_enabled: chk('vysm56HoursOn'), working_hours: wh }) });
      S.settingsCache.delete(stage.id);
      toast(T('تم حفظ ساعات العمل', 'Working hours saved', 'Horaires enregistrés', 'Çalışma saatleri kaydedildi'));
      return;
    }
    if (act === 'save-privacy') {
      const p = val('vysm56Perm') || 'followers';
      await api(`/rest/v1/vy_stages?id=eq.${enc(stage.id)}`, { method: 'PATCH', body: JSON.stringify({ allow_messages: p }) });
      await api('/rest/v1/stage_ai_settings', { method: 'POST', prefer: 'resolution=merge-duplicates', body: JSON.stringify({ stage_id: stage.id, message_permission: p }) });
      stage.allow_messages = p;
      toast(T('تم حفظ الصلاحية', 'Permission saved', 'Permission enregistrée', 'İzin kaydedildi'));
      return;
    }
  }

  /* ------------------------------ Notifications --------------------------- */
  function openNotifications() {
    BR.modal?.(`<div class="vysm56-sheet">
      <h3>${SVG('bell', 18)} ${esc(T('إشعارات صندوق المسرح', 'Stage inbox notifications', 'Notifications Stage', 'Stage kutusu bildirimleri'))}</h3>
      <div class="vysm56-notifs">${S.notifs.length ? S.notifs.map(n => `<div class="vysm56-notif ${n.is_read ? '' : 'unread'}" data-nid="${esc(n.id)}" data-cid="${esc(n.conversation_id || '')}" data-sid="${esc(n.stage_id || '')}">
        <div><b>${esc(n.title || T('رسالة مسرح', 'Stage message', 'Message Stage', 'Stage mesajı'))}</b><p>${esc(n.body || '')}</p></div>
        <span>${esc(fmtTime(n.created_at))}</span>
      </div>`).join('') : `<p class="vysm56-hint">${esc(T('لا توجد إشعارات مسرح بعد.', 'No Stage notifications yet.', 'Aucune notification Stage.', 'Henüz Stage bildirimi yok.'))}</p>`}</div>
      <div class="vysm56-sheet-row"><button type="button" data-nact="close">${esc(T('إغلاق', 'Close', 'Fermer', 'Kapat'))}</button><button type="button" data-nact="read-all">${esc(T('تحديد الكل كمقروء', 'Mark all read', 'Tout lire', 'Tümünü okundu işaretle'))}</button></div>
    </div>`, true);
    document.querySelectorAll('.vysm56-notif').forEach(el => el.onclick = safe(async () => {
      if (el.dataset.nid) {
        try { await api(`/rest/v1/vy_stage_message_notifications?id=eq.${enc(el.dataset.nid)}`, { method: 'PATCH', body: JSON.stringify({ is_read: true }) }); } catch { }
      }
      BR.closeModal?.();
      if (el.dataset.sid) {
        const st = S.myStages.find(x => x.id === el.dataset.sid) || { id: el.dataset.sid, name: S.activeStage?.name };
        await openStageInbox({ stageId: el.dataset.sid, conversationId: el.dataset.cid || null });
      }
    }));
    document.querySelectorAll('.vysm56-sheet [data-nact]').forEach(b => b.onclick = safe(async () => {
      BR.closeModal?.();
      if (b.dataset.nact === 'read-all' && S.notifs.length) {
        await api(`/rest/v1/vy_stage_message_notifications?or=(recipient_user_id.eq.${enc(uid())},recipient_stage_id.eq.${enc(uid())})&is_read=eq.false`, { method: 'PATCH', body: JSON.stringify({ is_read: true }) });
        await loadNotifications();
      }
    }));
  }

  /* ----------------------- Identity switcher + mount ---------------------- */
  function mount() {
    if (S.mounted || $('vysm56Root')) { S.mounted = !!$('vysm56Root'); return; }
    const root = document.createElement('div');
    root.id = 'vysm56Root';
    root.className = 'vysm56 hidden';
    root.dir = 'auto';
    root.innerHTML = `
      <div class="vysm56-shell">
        <header class="vysm56-head">
          <button type="button" class="vysm56-icon" data-act="close" aria-label="Close">${SVG('close', 20)}</button>
          <div class="vysm56-head-title">
            <strong>${esc(T('صندوق المسارح', 'Stage Inbox', 'Boîte Stage', 'Stage Kutusu'))}</strong>
            <button type="button" class="vysm56-ident-btn" data-act="switch-stage"><span id="vysm56IdentName">${esc(T('اختر مسرحاً', 'Select a Stage', 'Choisir un Stage', 'Stage seçin'))}</span> ${SVG('chevron-down', 13)}</button>
          </div>
          <div class="vysm56-head-actions">
            <button type="button" class="vysm56-icon" data-act="notifs" title="Stage notifications">${SVG('bell', 19)}<i id="vysm56NotifDot" class="vysm56-dot hidden"></i></button>
            <button type="button" class="vysm56-icon" data-act="settings" title="Messaging settings">${SVG('settings', 19)}</button>
            <button type="button" class="vysm56-personal-btn" data-act="personal">${SVG('user', 16)} <span>${esc(T('ملفي الشخصي', 'Personal', 'Personnel', 'Kişisel'))}</span></button>
          </div>
        </header>
        <div class="vysm56-body">
          <aside class="vysm56-list-pane">
            <div class="vysm56-search">${SVG('search', 17)}<input id="vysm56Search" placeholder="${esc(T('بحث في المحادثات…', 'Search conversations…', 'Rechercher…', 'Sohbetlerde ara…'))}" autocomplete="off"></div>
            <div class="vysm56-tabs" id="vysm56Tabs">
              <button type="button" data-tab="all" class="active">${esc(T('الكل', 'All', 'Tous', 'Tümü'))}</button>
              <button type="button" data-tab="unread">${esc(T('غير مقروء', 'Unread', 'Non lus', 'Okunmadı'))}</button>
              <button type="button" data-tab="requests">${esc(T('الطلبات', 'Requests', 'Demandes', 'İstekler'))}</button>
              <button type="button" data-tab="archived">${esc(T('الأرشيف', 'Archived', 'Archivés', 'Arşiv'))}</button>
              <button type="button" data-tab="blocked">${esc(T('المحظورون', 'Blocked', 'Bloqués', 'Engel'))}</button>
            </div>
            <div class="vysm56-convs" id="vysm56Convs"></div>
          </aside>
          <section class="vysm56-chat-pane" id="vysm56ChatPane"></section>
          <aside class="vysm56-drawer hidden" id="vysm56Drawer"></aside>
        </div>
      </div>`;
    document.body.appendChild(root);
    S.mounted = true;
    // Single delegated listener on root — never duplicated.
    root.addEventListener('click', safe((e) => {
      const btn = e.target.closest('[data-act]');
      if (btn) return handleRootAction(btn.dataset.act, btn);
      const tab = e.target.closest('#vysm56Tabs [data-tab]');
      if (tab) {
        S.tab = tab.dataset.tab;
        root.querySelectorAll('#vysm56Tabs [data-tab]').forEach(b => b.classList.toggle('active', b === tab));
        renderList();
      }
    }));
    $('vysm56Search').oninput = safe(e => { S.query = e.target.value.trim(); renderList(); });
    mountGlobalEntry();
  }
  function mountGlobalEntry() {
    if ($('vysm56StageInboxBtn')) return;
    const notifBtn = $('notifBtn');
    if (!notifBtn?.parentElement) return;
    const btn = document.createElement('button');
    btn.id = 'vysm56StageInboxBtn';
    btn.className = 'iconbtn vysm56-stage-entry';
    btn.title = T('صندوق المسارح', 'Stage Inbox', 'Boîte Stage', 'Stage Kutusu');
    btn.setAttribute('aria-label', btn.title);
    btn.innerHTML = SVG('sparkles', 19);
    notifBtn.parentElement.insertBefore(btn, notifBtn);
    btn.onclick = safe(() => openStageInbox());
  }
  async function openIdentityMenu() {
    await loadMyStages();
    const list = S.myStages;
    BR.modal?.(`<div class="vysm56-sheet">
      <h3>${esc(T('اختر هوية المراسلة', 'Choose messaging identity', 'Choisir l’identité', 'Mesajlaşma kimliği'))}</h3>
      <button type="button" data-sid="personal">${SVG('user', 17)} ${esc(T('ملفك الشخصي', 'Your Personal Profile', 'Votre profil', 'Kişisel Profiliniz'))}</button>
      ${list.map(s => `<button type="button" data-sid="${esc(s.id)}">${avatarHTML(s.avatar_url, s.name, 'vysm56-av-xs')} ${esc(s.name)} <small>@${esc(s.handle || '')}</small></button>`).join('')}
      <button type="button" data-sid="close">${SVG('close', 17)} ${esc(T('إغلاق', 'Close', 'Fermer', 'Kapat'))}</button>
    </div>`, true);
    document.querySelectorAll('.vysm56-sheet [data-sid]').forEach(b => b.onclick = safe(async () => {
      const id = b.dataset.sid;
      BR.closeModal?.();
      if (id === 'close') return;
      if (id === 'personal') return startPersonalSelfMessage();
      await openStageInbox({ stageId: id });
    }));
  }
  function goPersonal() {
    close();
    BR.navigate?.('messages');
    BR.loadChats?.();
  }
  async function handleRootAction(act, btn) {
    if (act === 'close') return close();
    if (act === 'personal') return goPersonal();
    if (act === 'switch-stage') return openIdentityMenu();
    if (act === 'notifs') return openNotifications();
    if (act === 'settings') return openSettings(S.drawer || 'general');
    if (act === 'back-list') { S.conv = null; S.replyTo = null; S.convQuery = ''; $('vysm56Root')?.classList.remove('has-conv'); renderChat(false); return; }
    if (act === 'conv-menu') return openConvMenu();
    if (act === 'bulk') { S.bulk = !S.bulk; S.selected.clear(); renderChat(false); return; }
    if (act === 'bulk-exit') { S.bulk = false; S.selected.clear(); renderChat(false); return; }
    if (act === 'bulk-delete') return bulkDelete();
    if (act === 'bulk-forward') return openForward([...S.selected]);
    if (act === 'conv-search') { S.convQuery = ' '; renderChat(false); $('vysm56FindInp')?.focus(); return; }
    if (act === 'clear-conv-search') { S.convQuery = ''; loadMessages(false); return; }
    if (act === 'cancel-reply') { S.replyTo = null; renderChat(false); return; }
    if (act === 'send') return sendText();
    if (act === 'toggle-send-as') { S.sendAs = S.sendAs === 'stage' ? 'personal' : 'stage'; renderChat(false); return; }
    if (act === 'attach') { $('vysm56File')?.click(); return; }
    if (act === 'voice') return toggleVoice();
    if (act === 'emoji') {
      const bar = $('vysm56EmojiBar');
      if (!bar) return;
      bar.classList.toggle('hidden');
      bar.innerHTML = EMOJI.map(e => `<button type="button" data-em="${e}">${e}</button>`).join('');
      bar.querySelectorAll('[data-em]').forEach(b => b.onclick = () => {
        const inp = $('vysm56Input');
        if (inp) inp.value += b.dataset.em;
        inp?.focus();
      });
      return;
    }
    if (act === 'msg-menu') return openMessageMenu(btn.dataset.mid);
    if (act === 'select-msg') {
      const id = btn.dataset.mid;
      if (S.selected.has(id)) S.selected.delete(id); else S.selected.add(id);
      renderChat(false);
      return;
    }
    if (act === 'react') return toggleReaction(btn.dataset.mid, btn.dataset.emoji);
  }

  /* ---------------------- Realtime isolated subscription ------------------ */
  function stopLive() {
    if (S.poll) { clearInterval(S.poll); S.poll = null; }
    if (S.sub) {
      try { window.supabase?.removeChannel?.(S.sub); } catch { }
      if (S.sub.unsubscribe) { try { S.sub.unsubscribe(); } catch { } }
      S.sub = null;
    }
  }
  function startLive() {
    stopLive();
    const stage = S.activeStage;
    if (!stage || !window.supabase?.channel) return;
    const chan = window.supabase.channel('vysm56-stage-' + stage.id + '-' + Math.random().toString(36).slice(2, 7))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vy_stage_messages', filter: 'stage_id=eq.' + stage.id }, safe(() => { loadMessages(false); loadConversations(); }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vy_stage_conversations', filter: 'stage_id=eq.' + stage.id }, safe(() => loadConversations()))
      .subscribe();
    S.sub = chan;
    S.poll = setInterval(safe(() => {
      if (!S.open || document.hidden) return;
      if (S.conv) loadMessages(false);
      loadConversations();
    }), 6000);
  }

  /* --------------------------- Public open / close ------------------------ */
  async function openStageInbox(opts = {}) {
    const me = uid();
    if (!me) { toast(T('سجّل الدخول أولاً', 'Log in first', 'Connectez-vous', 'Önce giriş yapın')); return; }
    mount();
    S.open = true;
    $('vysm56Root').classList.remove('hidden');
    document.body.classList.add('vysm56-open');
    await loadMyStages();
    let stage = null;
    if (opts.stageId) stage = S.myStages.find(s => s.id === opts.stageId) || (opts.stage ? opts.stage : null);
    if (!stage && S.myStages.length) stage = S.myStages[0];
    if (!stage && opts.stage) stage = opts.stage;
    S.activeStage = stage;
    S.activeStageId = stage?.id || null;
    S.view = opts.view || (stage && S.myStages.some(s => s.id === stage.id) ? 'manager' : 'visitor');
    S.visitorStage = S.view === 'visitor' ? stage : null;
    S.conv = null;
    S.messages = [];
    S.replyTo = null;
    S.bulk = false;
    S.selected.clear();
    S.convQuery = '';
    S.sendAs = 'stage';
    S.tab = 'all';
    $('vysm56Root').classList.remove('has-conv');
    $('vysm56Root').querySelectorAll('#vysm56Tabs [data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === 'all'));
    const ident = $('vysm56IdentName');
    if (ident) ident.textContent = stage ? (stage.name + (S.view === 'visitor' ? ' · ' + T('زائر', 'Visitor', 'Visiteur', 'Ziyaretçi') : '')) : T('اختر مسرحاً', 'Select a Stage', 'Choisir un Stage', 'Stage seçin');
    $('vysm56Drawer')?.classList.add('hidden');
    S.aiSettings = stage ? await loadAiSettings(stage.id, true) : null;
    await loadConversations();
    renderChat(false);
    if (stage) {
      if (opts.conversationId) {
        const found = S.convs.find(c => c.id === opts.conversationId);
        if (found) await openConversation(found.id);
        else if (opts.createIfMissing && S.view === 'visitor') {
          const c = await ensureConversation(stage.id, uid());
          await openConversation(c.id);
        }
      } else if (opts.createIfMissing && S.view === 'visitor') {
        const c = await ensureConversation(stage.id, uid());
        await openConversation(c.id);
      }
      startLive();
    }
  }
  async function openConversation(id) {
    const c = S.convs.find(x => x.id === id);
    if (!c) return;
    S.conv = c;
    S.messages = [];
    S.replyTo = null;
    S.convQuery = '';
    S.selected.clear();
    S.bulk = false;
    if (c.is_self) S.sendAs = 'stage';
    await loadMessages(true);
    await markRead(S.view === 'manager');
  }
  function close() {
    S.open = false;
    stopLive();
    $('vysm56Root')?.classList.add('hidden');
    document.body.classList.remove('vysm56-open');
  }

  /* --------------------------- Self-messaging ---------------------------- */
  async function startPersonalSelfMessage() {
    if (!uid()) { toast(T('سجّل الدخول أولاً', 'Log in first', 'Connectez-vous', 'Önce giriş yapın')); return; }
    try {
      const row = await rpc('vybora_v56_ensure_self_conversation', {});
      const id = Array.isArray(row) ? row[0] : row;
      if (!id) throw new Error('self_conversation_unavailable');
      BR.navigate?.('messages');
      await BR.loadChats?.();
      await BR.openChat?.(id, T('نفسي', 'Myself', 'Moi-même', 'Kendim'));
      toast(T('محادثة ملفك الشخصي مع نفسك', 'Your Personal Profile self-conversation', 'Conversation avec vous-même', 'Kişisel profil kendi sohbetiniz'));
    } catch (e) {
      toast(T('طبّق ترحيل V56 لفعّل مراسلة الملف الشخصي مع نفسه', 'Apply the V56 migration to enable personal self-messaging', 'Appliquez la migration V56', 'Kendiyle mesajlaşma için V56 SQL uygulayın') + ': ' + (e?.message || ''));
    }
  }
  async function messageMyStage(stageId) {
    await loadMyStages();
    const stage = stageId ? S.myStages.find(s => s.id === stageId) : S.myStages[0];
    if (!stage) { toast(T('أنشئ مسرحاً أولاً', 'Create a Stage first', 'Créez d’abord un Stage', 'Önce bir Stage oluşturun')); return; }
    await openStageInbox({ stageId: stage.id, view: 'manager', createIfMissing: false });
    let c = S.convs.find(x => x.stage_id === stage.id && x.is_self);
    if (!c) c = await ensureConversation(stage.id, uid());
    await openConversation(c.id);
  }

  /* ------------------------------- install ------------------------------- */
  function install(bridge) {
    BR = bridge;
    if (!BR) return;
    // Mount the global Stage inbox button once the topbar exists.
    mountGlobalEntry();
    document.addEventListener('visibilitychange', safe(() => {
      if (S.open && !document.hidden) { loadConversations(); if (S.conv) loadMessages(false); }
    }));
    // Keep Stage notification badge refreshed when the app enters.
    const origEnter = BR.enterApp;
    if (typeof origEnter === 'function' && !origEnter.__vysm56) {
      const wrapped = function (...a) {
        const r = origEnter.apply(this, a);
        setTimeout(safe(() => { mountGlobalEntry(); loadNotifications(); }), 400);
        return r;
      };
      wrapped.__vysm56 = true;
      try { BR.enterApp = wrapped; } catch { }
    }
    // Expose identity-aware helpers for other modules.
    window.VYBORA_STAGE_MESSAGING_V56 = {
      install, openStageInbox, close, openConversation,
      startPersonalSelfMessage, messageMyStage,
      startDirectMessage: (stageOrId) => {
        const st = typeof stageOrId === 'object' ? stageOrId : S.myStages.find(s => s.id === stageOrId) || S.visitorStage;
        return openStageInbox({ stageId: st?.id, stage: st, view: st && S.myStages.some(s => s.id === st.id) ? 'manager' : 'visitor', createIfMissing: true });
      },
      loadConversations, loadNotifications,
      getActiveStageId: () => S.activeStageId,
      getActiveConversationId: () => S.conv?.id || null,
      isOpen: () => S.open
    };
  }

  window.VYBORA_STAGE_MESSAGING_V56 = { install };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
