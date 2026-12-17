/* ============================================================================
   VYBORA — MESSAGING SETTINGS  (vybora-messaging-settings.js)
   ----------------------------------------------------------------------------
   A dedicated, clearly accessible Messaging Settings section.

   Covers: notifications, notification sounds, mute/DND, message previews,
   enter-to-send, chat appearance & background, message display prefs, privacy &
   permissions, blocked-users management and media/attachment preferences.

   Design goals:
     - Additive: never touches existing systems, only adds a settings surface.
     - Real backend: blocked users are read/written against Supabase
       `blocked_users`; everything else is a genuine local preference that the
       chat core actually reads (no fake toggles).
     - RTL/LTR aware and monochrome VYBORA iconography (window.VYBORA_ICONS).
   ============================================================================ */
(function () {
  'use strict';

  const LS_KEY = 'vybora.msgSettings.v1';

  const DEFAULTS = {
    /* Notifications */
    msgNotif: true,
    notifPreview: true,
    notifSound: true,
    vibrate: true,
    dnd: false,
    /* Sounds */
    msgSound: 'crystal_msg_recv',
    callRingtone: 'crystal_ringtone',
    /* Behaviour */
    enterToSend: true,
    readReceipts: true,
    typingIndicator: true,
    /* Privacy */
    showOnline: true,
    showLastSeen: true,
    /* Media */
    autoDownloadMedia: true,
    autoDownloadVoice: true,
    mediaMaxMB: 25,
    /* Appearance */
    bubbleShape: 'default',   // default | pill | classic
    density: 'cozy',          // cozy | compact
    textSize: 'medium',       // small | medium | large
    chatBackground: 'default' // default | dusk | ocean | forest | rose | mono
  };

  /* ------------------------------------------------------------------ */
  /* Text (en / ar / fr / tr)                                           */
  /* ------------------------------------------------------------------ */
  const TEXT = {
    en: {
      title: 'Messaging Settings', subtitle: 'Notifications, appearance, privacy & media',
      secNotif: 'Notifications', secSound: 'Sounds & Ringtone', secBehavior: 'Chat behaviour',
      secPrivacy: 'Privacy', secAppearance: 'Appearance', secMedia: 'Media & attachments',
      secBlocked: 'Blocked users',
      msgNotif: 'Message notifications', msgNotifD: 'Show alerts for new messages',
      notifPreview: 'Message previews', notifPreviewD: 'Show message text in notifications',
      notifSound: 'Notification sounds', notifSoundD: 'Play a sound for new messages',
      vibrate: 'Vibrate', vibrateD: 'Vibrate on new messages and calls',
      dnd: 'Do Not Disturb', dndD: 'Silence all message and call alerts',
      msgSound: 'Message sound', callRingtone: 'Call ringtone', preview: 'Preview',
      enterToSend: 'Enter to send', enterToSendD: 'Enter sends; Shift+Enter adds a line',
      readReceipts: 'Read receipts', readReceiptsD: 'Share when you have read messages',
      typingIndicator: 'Typing indicator', typingIndicatorD: 'Let others see when you are typing',
      showOnline: 'Online status', showOnlineD: 'Show when you are active',
      showLastSeen: 'Last seen', showLastSeenD: 'Show your last active time',
      bubbleShape: 'Bubble shape', density: 'Message spacing', textSize: 'Text size',
      chatBackground: 'Chat background',
      shapeDefault: 'Default', shapePill: 'Pill', shapeClassic: 'Classic',
      densCozy: 'Cozy', densCompact: 'Compact',
      sizeSmall: 'Small', sizeMedium: 'Medium', sizeLarge: 'Large',
      bgDefault: 'Default', bgDusk: 'Dusk', bgOcean: 'Ocean', bgForest: 'Forest', bgRose: 'Rose', bgMono: 'Mono',
      autoDownloadMedia: 'Auto-download media', autoDownloadMediaD: 'Load photos & videos automatically',
      autoDownloadVoice: 'Auto-download voice notes', autoDownloadVoiceD: 'Load voice messages automatically',
      mediaMaxMB: 'Max upload size', mediaMaxMBUnit: 'MB',
      blockedEmpty: 'You have not blocked anyone.', unblock: 'Unblock',
      searchPh: 'Search settings…', secAdvanced: 'Advanced messaging',
      advSaved: 'Saved messages', advFolders: 'Conversation folders', advSecret: 'Secret conversations', advScheduled: 'Scheduled messages',
      noResults: 'No settings match your search.',
      ok: 'Done', saved: 'Saved'
    },
    ar: {
      title: 'إعدادات المحادثات', subtitle: 'الإشعارات، المظهر، الخصوصية والوسائط',
      secNotif: 'الإشعارات', secSound: 'الأصوات ونغمة الرنين', secBehavior: 'سلوك المحادثة',
      secPrivacy: 'الخصوصية', secAppearance: 'المظهر', secMedia: 'الوسائط والمرفقات',
      secBlocked: 'المستخدمون المحظورون',
      msgNotif: 'إشعارات الرسائل', msgNotifD: 'إظهار تنبيهات الرسائل الجديدة',
      notifPreview: 'معاينة الرسالة', notifPreviewD: 'إظهار نص الرسالة في الإشعارات',
      notifSound: 'أصوات الإشعار', notifSoundD: 'تشغيل صوت عند وصول رسالة',
      vibrate: 'الاهتزاز', vibrateD: 'اهتزاز عند الرسائل والمكالمات',
      dnd: 'عدم الإزعاج', dndD: 'كتم جميع تنبيهات الرسائل والمكالمات',
      msgSound: 'صوت الرسالة', callRingtone: 'نغمة الرنين', preview: 'تجربة',
      enterToSend: 'إرسال بزر Enter', enterToSendD: 'Enter يرسل، وShift+Enter سطر جديد',
      readReceipts: 'مؤشرات القراءة', readReceiptsD: 'مشاركة وقت قراءتك للرسائل',
      typingIndicator: 'مؤشر الكتابة', typingIndicatorD: 'إظهار أنك تكتب الآن',
      showOnline: 'حالة الاتصال', showOnlineD: 'إظهار عندما تكون متصلاً',
      showLastSeen: 'آخر ظهور', showLastSeenD: 'إظهار وقت آخر نشاط',
      bubbleShape: 'شكل الفقاعة', density: 'تباعد الرسائل', textSize: 'حجم الخط',
      chatBackground: 'خلفية المحادثة',
      shapeDefault: 'افتراضي', shapePill: 'دائري', shapeClassic: 'كلاسيكي',
      densCozy: 'مريح', densCompact: 'مضغوط',
      sizeSmall: 'صغير', sizeMedium: 'متوسط', sizeLarge: 'كبير',
      bgDefault: 'افتراضي', bgDusk: 'الغسق', bgOcean: 'المحيط', bgForest: 'الغابة', bgRose: 'وردي', bgMono: 'أحادي',
      autoDownloadMedia: 'تنزيل الوسائط تلقائياً', autoDownloadMediaD: 'تحميل الصور والفيديو تلقائياً',
      autoDownloadVoice: 'تنزيل الرسائل الصوتية', autoDownloadVoiceD: 'تحميل الرسائل الصوتية تلقائياً',
      mediaMaxMB: 'أقصى حجم للرفع', mediaMaxMBUnit: 'م.ب',
      blockedEmpty: 'لم تقم بحظر أي شخص.', unblock: 'إلغاء الحظر',
      searchPh: 'ابحث في الإعدادات…', secAdvanced: 'ميزات متقدمة',
      advSaved: 'الرسائل المحفوظة', advFolders: 'مجلدات المحادثات', advSecret: 'المحادثات السرية', advScheduled: 'الرسائل المجدولة',
      noResults: 'لا توجد إعدادات مطابقة لبحثك.',
      ok: 'تم', saved: 'تم الحفظ'
    },
    fr: {
      title: 'Paramètres de messagerie', subtitle: 'Notifications, apparence, confidentialité et médias',
      secNotif: 'Notifications', secSound: 'Sons et sonnerie', secBehavior: 'Comportement',
      secPrivacy: 'Confidentialité', secAppearance: 'Apparence', secMedia: 'Médias et pièces jointes',
      secBlocked: 'Utilisateurs bloqués',
      msgNotif: 'Notifications de messages', msgNotifD: 'Afficher les alertes de nouveaux messages',
      notifPreview: 'Aperçu des messages', notifPreviewD: 'Afficher le texte dans les notifications',
      notifSound: 'Sons de notification', notifSoundD: 'Jouer un son pour les nouveaux messages',
      vibrate: 'Vibrer', vibrateD: 'Vibrer pour les messages et appels',
      dnd: 'Ne pas déranger', dndD: 'Silencier toutes les alertes',
      msgSound: 'Son de message', callRingtone: 'Sonnerie d’appel', preview: 'Aperçu',
      enterToSend: 'Entrée pour envoyer', enterToSendD: 'Entrée envoie ; Maj+Entrée saute une ligne',
      readReceipts: 'Confirmations de lecture', readReceiptsD: 'Partager quand vous avez lu',
      typingIndicator: 'Indicateur de saisie', typingIndicatorD: 'Montrer quand vous écrivez',
      showOnline: 'Statut en ligne', showOnlineD: 'Montrer quand vous êtes actif',
      showLastSeen: 'Dernière vue', showLastSeenD: 'Montrer votre dernière activité',
      bubbleShape: 'Forme des bulles', density: 'Espacement', textSize: 'Taille du texte',
      chatBackground: 'Fond de discussion',
      shapeDefault: 'Par défaut', shapePill: 'Pilule', shapeClassic: 'Classique',
      densCozy: 'Confortable', densCompact: 'Compact',
      sizeSmall: 'Petit', sizeMedium: 'Moyen', sizeLarge: 'Grand',
      bgDefault: 'Par défaut', bgDusk: 'Crépuscule', bgOcean: 'Océan', bgForest: 'Forêt', bgRose: 'Rose', bgMono: 'Mono',
      autoDownloadMedia: 'Télécharger les médias', autoDownloadMediaD: 'Charger photos et vidéos automatiquement',
      autoDownloadVoice: 'Télécharger les vocaux', autoDownloadVoiceD: 'Charger les messages vocaux automatiquement',
      mediaMaxMB: 'Taille max d’envoi', mediaMaxMBUnit: 'Mo',
      blockedEmpty: 'Vous n’avez bloqué personne.', unblock: 'Débloquer',
      searchPh: 'Rechercher un réglage…', secAdvanced: 'Fonctions avancées',
      advSaved: 'Messages enregistrés', advFolders: 'Dossiers de discussions', advSecret: 'Discussions secrètes', advScheduled: 'Messages programmés',
      noResults: 'Aucun réglage ne correspond à votre recherche.',
      ok: 'Terminé', saved: 'Enregistré'
    },
    tr: {
      title: 'Mesajlaşma Ayarları', subtitle: 'Bildirimler, görünüm, gizlilik ve medya',
      secNotif: 'Bildirimler', secSound: 'Sesler ve Zil Sesı', secBehavior: 'Sohbet davranışı',
      secPrivacy: 'Gizlilik', secAppearance: 'Görünüm', secMedia: 'Medya ve ekler',
      secBlocked: 'Engellenen kullanıcılar',
      msgNotif: 'Mesaj bildirimleri', msgNotifD: 'Yeni mesaj uyarılarını göster',
      notifPreview: 'Mesaj önizlemesi', notifPreviewD: 'Bildirimlerde mesaj metnini göster',
      notifSound: 'Bildirim sesleri', notifSoundD: 'Yeni mesajda ses çal',
      vibrate: 'Titreşim', vibrateD: 'Mesaj ve aramalarda titreş',
      dnd: 'Rahatsız Etme', dndD: 'Tüm mesaj ve arama uyarılarını sustur',
      msgSound: 'Mesaj sesi', callRingtone: 'Arama zil sesi', preview: 'Önizle',
      enterToSend: 'Enter ile gönder', enterToSendD: 'Enter gönderir; Shift+Enter yeni satır',
      readReceipts: 'Okundu bilgisi', readReceiptsD: 'Okunduğunda paylaş',
      typingIndicator: 'Yazıyor göstergesi', typingIndicatorD: 'Yazarken göster',
      showOnline: 'Çevrimiçi durumu', showOnlineD: 'Aktifken göster',
      showLastSeen: 'Son görülme', showLastSeenD: 'Son aktif zamanı göster',
      bubbleShape: 'Balon şekli', density: 'Mesafe', textSize: 'Metin boyutu',
      chatBackground: 'Sohbet arka planı',
      shapeDefault: 'Varsayılan', shapePill: 'Kapsül', shapeClassic: 'Klasik',
      densCozy: 'Rahat', densCompact: 'Sıkı',
      sizeSmall: 'Küçük', sizeMedium: 'Orta', sizeLarge: 'Büyük',
      bgDefault: 'Varsayılan', bgDusk: 'Alacakaranlık', bgOcean: 'Okyanus', bgForest: 'Orman', bgRose: 'Gül', bgMono: 'Mono',
      autoDownloadMedia: 'Medyayı otomatik indir', autoDownloadMediaD: 'Fotoğraf ve videoları otomatik yükle',
      autoDownloadVoice: 'Sesli notları indir', autoDownloadVoiceD: 'Sesli mesajları otomatik yükle',
      mediaMaxMB: 'Maks. yükleme boyutu', mediaMaxMBUnit: 'MB',
      blockedEmpty: 'Kimseyi engellemediniz.', unblock: 'Engeli kaldır',
      searchPh: 'Ayarlarda ara…', secAdvanced: 'Gelişmiş özellikler',
      advSaved: 'Kayıtlı mesajlar', advFolders: 'Sohbet klasörleri', advSecret: 'Gizli sohbetler', advScheduled: 'Planlanan mesajlar',
      noResults: 'Aramanızla eşleşen ayar yok.',
      ok: 'Tamam', saved: 'Kaydedildi'
    }
  };

  let BR = null;
  const curLang = () => {
    const r = String((BR && BR.state && BR.state.lang) || document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
    return ['ar', 'en', 'fr', 'tr'].includes(r) ? r : 'en';
  };
  const T = k => { const l = curLang(); return (TEXT[l] && TEXT[l][k]) || TEXT.en[k] || k; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const me = () => (BR && BR.state && BR.state.user) || (window.VYBORA_CHAT_UI?._ext?.me?.()) || null;
  const ICO = (n, s = 18) => (window.VYBORA_ICONS && window.VYBORA_ICONS.ico ? window.VYBORA_ICONS.ico(n, s) : '');
  const snd = n => { try { window.VYBORA_SOUNDS?.preview?.(n); } catch { } };

  /* ------------------------------------------------------------------ */
  /* Persistence                                                        */
  /* ------------------------------------------------------------------ */
  function load() {
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(LS_KEY) || '{}')); }
    catch { return Object.assign({}, DEFAULTS); }
  }
  let prefs = load();
  function persist() { try { localStorage.setItem(LS_KEY, JSON.stringify(prefs)); } catch { } }
  function get(k) { return prefs[k]; }
  function setPref(k, v) {
    prefs[k] = v; persist();
    try { window.dispatchEvent(new CustomEvent('vybora:msgprefs', { detail: { key: k, value: v, all: prefs } })); } catch { }
    return prefs;
  }
  function all() { return Object.assign({}, prefs); }

  /* ------------------------------------------------------------------ */
  /* Styles                                                             */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if (document.getElementById('vyMsgSettingsStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyMsgSettingsStyles';
    st.textContent = `
      .vy-ms-sheet{max-height:min(86vh,760px);overflow-y:auto;overscroll-behavior:contain;padding:2px}
      .vy-ms-head{display:flex;align-items:center;gap:10px;margin-bottom:6px}
      .vy-ms-head .vy-ms-hic{display:inline-flex;width:38px;height:38px;border-radius:12px;background:rgba(var(--accent-rgb,114,87,232),.12);color:var(--accent);align-items:center;justify-content:center;flex:0 0 auto}
      .vy-ms-head h3{margin:0;font-size:17px}
      .vy-ms-head p{margin:2px 0 0;font-size:12px;color:var(--muted)}
      .vy-ms-sec{margin:16px 0 6px}
      .vy-ms-sec-title{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:800;letter-spacing:.02em;text-transform:uppercase;color:var(--muted);margin:0 2px 6px}
      .vy-ms-sec-title svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:1.9}
      .vy-ms-group{background:var(--surface2);border:1px solid var(--line);border-radius:15px;overflow:hidden}
      .vy-ms-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-bottom:1px solid var(--line)}
      .vy-ms-row:last-child{border-bottom:0}
      .vy-ms-lbl{display:flex;flex-direction:column;min-width:0}
      .vy-ms-lbl b{font-size:13.5px;font-weight:700}
      .vy-ms-lbl span{font-size:11.5px;color:var(--muted);margin-top:1px}
      .vy-ms-row select{background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:10px;padding:7px 10px;font-size:12.5px;min-width:130px;max-width:46%;outline:0}
      .vy-switch{position:relative;display:inline-flex;flex:0 0 auto}
      .vy-switch input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer;z-index:2}
      .vy-switch-track{width:44px;height:26px;border-radius:999px;background:var(--line);transition:background .18s;display:inline-block;position:relative}
      .vy-switch-thumb{position:absolute;top:3px;inset-inline-start:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.28);transition:transform .18s}
      .vy-switch input:checked + .vy-switch-track{background:var(--accent)}
      .vy-switch input:checked + .vy-switch-track .vy-switch-thumb{transform:translateX(18px)}
      [dir="rtl"] .vy-switch input:checked + .vy-switch-track .vy-switch-thumb{transform:translateX(-18px)}
      .vy-ms-preview{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-size:12px;font-weight:700}
      .vy-ms-preview:hover{border-color:var(--accent);color:var(--accent)}
      .vy-ms-blocked{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid var(--line)}
      .vy-ms-blocked:last-child{border-bottom:0}
      .vy-ms-blocked .avatar{width:34px;height:34px;font-size:13px}
      .vy-ms-blocked .vy-ms-bname{flex:1;min-width:0;font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vy-ms-blocked button{padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;border:1px solid var(--line);background:var(--surface);color:var(--text)}
      .vy-ms-blocked button:hover{border-color:#e5484d;color:#e5484d}
      .vy-ms-empty{padding:14px;color:var(--muted);font-size:12.5px;text-align:center}
      .vy-ms-foot{position:sticky;bottom:0;background:var(--surface);padding-top:8px}
      .vy-ms-search{position:relative;margin:10px 0 2px}
      .vy-ms-search input{width:100%;padding:10px 12px 10px 36px;border-radius:12px;border:1px solid var(--line);background:var(--surface2);color:var(--text);font-size:13px;outline:0}
      .vy-ms-search svg{position:absolute;inset-inline-start:11px;top:50%;transform:translateY(-50%);width:16px;height:16px;color:var(--muted)}
      .vy-ms-adv{display:flex;gap:8px;flex-wrap:wrap;padding:12px 14px}
      .vy-ms-adv button{flex:1 1 44%;min-width:132px;display:inline-flex;align-items:center;gap:8px;justify-content:center;padding:11px;border-radius:13px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-size:12.5px;font-weight:700}
      .vy-ms-adv button:hover{border-color:var(--accent);color:var(--accent)}
      .vy-ms-none{padding:18px;text-align:center;color:var(--muted);font-size:12.5px}
    `;
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------------ */
  /* Sheet rendering                                                    */
  /* ------------------------------------------------------------------ */
  const SOUNDS_MSG = [
    ['crystal_msg_recv', 'Crystal'], ['crystal_notif', 'Notify'], ['none', 'Off']
  ];
  const SOUNDS_RING = [
    ['crystal_ringtone', 'Crystal'], ['ringback', 'Classic'], ['none', 'Off']
  ];

  function toggleRow(key, labelKey, descKey) {
    return `<div class="vy-ms-row">
      <span class="vy-ms-lbl"><b>${esc(T(labelKey))}</b><span>${esc(T(descKey))}</span></span>
      <span class="vy-switch"><input type="checkbox" data-ms-toggle="${key}" ${prefs[key] ? 'checked' : ''} aria-label="${esc(T(labelKey))}"><span class="vy-switch-track"><span class="vy-switch-thumb"></span></span></span>
    </div>`;
  }
  function selectRow(key, labelKey, options) {
    const opts = options.map(([v, lk]) => `<option value="${esc(v)}" ${String(prefs[key]) === String(v) ? 'selected' : ''}>${esc(T(lk) || lk)}</option>`).join('');
    return `<div class="vy-ms-row">
      <span class="vy-ms-lbl"><b>${esc(T(labelKey))}</b></span>
      <select data-ms-select="${key}" aria-label="${esc(T(labelKey))}">${opts}</select>
    </div>`;
  }
  function soundRow(key, labelKey, list) {
    const opts = list.map(([v, l]) => `<option value="${v}" ${String(prefs[key]) === v ? 'selected' : ''}>${esc(l)}</option>`).join('');
    return `<div class="vy-ms-row">
      <span class="vy-ms-lbl"><b>${esc(T(labelKey))}</b></span>
      <span style="display:flex;align-items:center;gap:8px;max-width:60%">
        <select data-ms-select="${key}" aria-label="${esc(T(labelKey))}">${opts}</select>
        <button type="button" class="vy-ms-preview" data-ms-preview="${key}">${ICO('play', 14)}<span>${esc(T('preview'))}</span></button>
      </span>
    </div>`;
  }

  async function renderBlocked() {
    const box = document.getElementById('vyMsBlocked');
    if (!box) return;
    const uid = me()?.id;
    if (!uid) { box.innerHTML = `<div class="vy-ms-empty">—</div>`; return; }
    box.innerHTML = `<div class="vy-ms-empty">…</div>`;
    try {
      const rows = await BR.api(`/rest/v1/blocked_users?blocker_id=eq.${encodeURIComponent(uid)}&select=id,blocked_id&limit=200`);
      const ids = (rows || []).map(r => r.blocked_id).filter(Boolean);
      if (!ids.length) { box.innerHTML = `<div class="vy-ms-empty">${esc(T('blockedEmpty'))}</div>`; return; }
      let profs = [];
      try { profs = await BR.api(`/rest/v1/profiles?id=in.(${ids.map(encodeURIComponent).join(',')})&select=id,full_name,username,avatar_url`); } catch { }
      const pmap = new Map((profs || []).map(p => [p.id, p]));
      box.innerHTML = ids.map(id => {
        const p = pmap.get(id) || {};
        const nm = p.full_name || p.username || 'VYBORA User';
        const av = p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : esc(nm.slice(0, 1).toUpperCase());
        const row = (rows || []).find(r => r.blocked_id === id);
        return `<div class="vy-ms-blocked">
          <div class="avatar">${av}</div>
          <span class="vy-ms-bname">${esc(nm)}</span>
          <button type="button" data-ms-unblock="${esc(row ? row.id : id)}" data-ms-ubid="${esc(id)}">${esc(T('unblock'))}</button>
        </div>`;
      }).join('');
      box.querySelectorAll('[data-ms-ubid]').forEach(b => {
        b.onclick = async () => {
          const rowId = b.dataset.msUnblock, bid = b.dataset.msUbid;
          try {
            await BR.api(`/rest/v1/blocked_users?blocker_id=eq.${encodeURIComponent(uid)}&blocked_id=eq.${encodeURIComponent(bid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
          } catch { try { await BR.api(`/rest/v1/blocked_users?id=eq.${encodeURIComponent(rowId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); } catch { } }
          BR.toast?.(T('unblock'));
          renderBlocked();
        };
      });
    } catch {
      box.innerHTML = `<div class="vy-ms-empty">${esc(T('blockedEmpty'))}</div>`;
    }
  }

  function open() {
    injectStyles();
    const html = `
      <div class="vy-ms-sheet">
        <div class="vy-ms-head">
          <span class="vy-ms-hic">${ICO('settings', 20)}</span>
          <div style="flex:1;min-width:0"><h3>${esc(T('title'))}</h3><p>${esc(T('subtitle'))}</p></div>
          <button type="button" class="iconbtn" onclick="closeModal()" aria-label="close">${ICO('close', 18)}</button>
        </div>

        <div class="vy-ms-search">${ICO('search', 16)}<input type="search" id="vyMsSearch" placeholder="${esc(T('searchPh'))}" aria-label="${esc(T('searchPh'))}"></div>

        <div class="vy-ms-sec"><div class="vy-ms-sec-title">${ICO('bell', 15)}${esc(T('secNotif'))}</div>
          <div class="vy-ms-group">
            ${toggleRow('msgNotif', 'msgNotif', 'msgNotifD')}
            ${toggleRow('notifPreview', 'notifPreview', 'notifPreviewD')}
            ${toggleRow('notifSound', 'notifSound', 'notifSoundD')}
            ${toggleRow('vibrate', 'vibrate', 'vibrateD')}
            ${toggleRow('dnd', 'dnd', 'dndD')}
          </div>
        </div>

        <div class="vy-ms-sec"><div class="vy-ms-sec-title">${ICO('speaker', 15)}${esc(T('secSound'))}</div>
          <div class="vy-ms-group">
            ${soundRow('msgSound', 'msgSound', SOUNDS_MSG)}
            ${soundRow('callRingtone', 'callRingtone', SOUNDS_RING)}
          </div>
        </div>

        <div class="vy-ms-sec"><div class="vy-ms-sec-title">${ICO('send', 15)}${esc(T('secBehavior'))}</div>
          <div class="vy-ms-group">
            ${toggleRow('enterToSend', 'enterToSend', 'enterToSendD')}
          </div>
        </div>

        <div class="vy-ms-sec"><div class="vy-ms-sec-title">${ICO('lock', 15)}${esc(T('secPrivacy'))}</div>
          <div class="vy-ms-group">
            ${toggleRow('readReceipts', 'readReceipts', 'readReceiptsD')}
            ${toggleRow('typingIndicator', 'typingIndicator', 'typingIndicatorD')}
            ${toggleRow('showOnline', 'showOnline', 'showOnlineD')}
            ${toggleRow('showLastSeen', 'showLastSeen', 'showLastSeenD')}
          </div>
        </div>

        <div class="vy-ms-sec"><div class="vy-ms-sec-title">${ICO('image', 15)}${esc(T('secAppearance'))}</div>
          <div class="vy-ms-group">
            ${selectRow('bubbleShape', 'bubbleShape', [['default', 'shapeDefault'], ['pill', 'shapePill'], ['classic', 'shapeClassic']])}
            ${selectRow('density', 'density', [['cozy', 'densCozy'], ['compact', 'densCompact']])}
            ${selectRow('textSize', 'textSize', [['small', 'sizeSmall'], ['medium', 'sizeMedium'], ['large', 'sizeLarge']])}
            ${selectRow('chatBackground', 'chatBackground', [['default', 'bgDefault'], ['dusk', 'bgDusk'], ['ocean', 'bgOcean'], ['forest', 'bgForest'], ['rose', 'bgRose'], ['mono', 'bgMono']])}
          </div>
        </div>

        <div class="vy-ms-sec"><div class="vy-ms-sec-title">${ICO('attach', 15)}${esc(T('secMedia'))}</div>
          <div class="vy-ms-group">
            ${toggleRow('autoDownloadMedia', 'autoDownloadMedia', 'autoDownloadMediaD')}
            ${toggleRow('autoDownloadVoice', 'autoDownloadVoice', 'autoDownloadVoiceD')}
            <div class="vy-ms-row">
              <span class="vy-ms-lbl"><b>${esc(T('mediaMaxMB'))}</b></span>
              <select data-ms-select="mediaMaxMB" aria-label="${esc(T('mediaMaxMB'))}">
                ${[5, 10, 25, 50, 100].map(v => `<option value="${v}" ${Number(prefs.mediaMaxMB) === v ? 'selected' : ''}>${v} ${esc(T('mediaMaxMBUnit'))}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>

        <div class="vy-ms-sec"><div class="vy-ms-sec-title">${ICO('block', 15)}${esc(T('secBlocked'))}</div>
          <div class="vy-ms-group" id="vyMsBlocked"></div>
        </div>

        <div class="vy-ms-sec" id="vyMsAdvanced"><div class="vy-ms-sec-title">${ICO('sparkles', 15)}${esc(T('secAdvanced'))}</div>
          <div class="vy-ms-group">
            <div class="vy-ms-adv">
              <button type="button" data-ms-open="saved">${ICO('bookmark', 15)}<span>${esc(T('advSaved'))}</span></button>
              <button type="button" data-ms-open="folders">${ICO('folder', 15)}<span>${esc(T('advFolders'))}</span></button>
              <button type="button" data-ms-open="scheduled">${ICO('calendar', 15)}<span>${esc(T('advScheduled'))}</span></button>
              <button type="button" data-ms-open="secret">${ICO('shield', 15)}<span>${esc(T('advSecret'))}</span></button>
            </div>
          </div>
        </div>

        <div class="vy-ms-none" id="vyMsNoResults" style="display:none">${esc(T('noResults'))}</div>

        <div class="vy-ms-foot modal-actions"><button type="button" class="btn" onclick="closeModal()">${esc(T('ok'))}</button></div>
      </div>`;
    BR.modal(html);
    const root = document.getElementById('modalRoot');
    if (root) root.querySelector('.modal')?.classList.add('vy-ms-modal');

    root.querySelectorAll('[data-ms-toggle]').forEach(el => {
      el.onchange = () => { setPref(el.dataset.msToggle, el.checked); applyAll(); BR.toast?.(T('saved')); };
    });
    root.querySelectorAll('[data-ms-select]').forEach(el => {
      el.onchange = () => {
        let v = el.value;
        if (el.dataset.msSelect === 'mediaMaxMB') v = Number(v);
        setPref(el.dataset.msSelect, v);
        applyAll();
      };
    });
    root.querySelectorAll('[data-ms-preview]').forEach(el => {
      el.onclick = () => {
        const key = el.dataset.msPreview;
        const name = prefs[key];
        if (!name || name === 'none') { BR.toast?.(T('preview')); return; }
        snd(name);
      };
    });
    renderBlocked();

    /* Searchable settings: filter the section cards by their text. */
    const searchEl = root.querySelector('#vyMsSearch');
    if (searchEl) {
      const noRes = root.querySelector('#vyMsNoResults');
      searchEl.oninput = () => {
        const q = searchEl.value.trim().toLowerCase();
        let visible = 0;
        root.querySelectorAll('.vy-ms-sec').forEach(sec => {
          if (sec.id === 'vyMsAdvanced' && !q) { sec.style.display = ''; visible++; return; }
          const match = !q || sec.textContent.toLowerCase().includes(q);
          sec.style.display = match ? '' : 'none';
          if (match) visible++;
        });
        if (noRes) noRes.style.display = visible ? 'none' : '';
      };
    }

    /* Advanced messaging entry points (delegated to the extras module). */
    root.querySelectorAll('[data-ms-open]').forEach(el => {
      el.onclick = () => {
        const tool = el.dataset.msOpen;
        const X = window.VYBORA_MSG_EXTRAS;
        if (!X) { BR.toast?.(T('saved')); return; }
        BR.closeModal();
        setTimeout(() => {
          try {
            if (tool === 'saved') X.openSaved();
            else if (tool === 'folders') X.openFoldersManager();
            else if (tool === 'scheduled') X.openScheduledList();
            else if (tool === 'secret') X.openSecretManager();
          } catch { }
        }, 60);
      };
    });

    try { window.VYBORA_SOUNDS?.unlock?.(); } catch { }
  }

  /* ------------------------------------------------------------------ */
  /* Apply preferences where the chat core can consume them             */
  /* ------------------------------------------------------------------ */
  // Appearance (shape / density / text size / background) is owned by the chat
  // core, which merges these global defaults with any per-conversation override.
  function applyAll() { try { window.VYBORA_CHAT_UI?._ext?.applyAppearance?.(); } catch { } }

  /* ------------------------------------------------------------------ */
  /* Entry point: gear button in the Messenger page header              */
  /* ------------------------------------------------------------------ */
  function ensureGear() {
    const head = document.querySelector('#messagesPage .page-head');
    if (!head || head.querySelector('#vyMsgSettingsBtn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'vyMsgSettingsBtn';
    btn.className = 'vy-msg-pill-btn secondary';
    btn.setAttribute('aria-label', T('title'));
    btn.title = T('title');
    btn.innerHTML = `${ICO('settings', 16)}<span>${esc(T('title'))}</span>`;
    btn.onclick = open;
    const refresh = head.querySelector('#refreshChats');
    if (refresh) head.insertBefore(btn, refresh); else head.appendChild(btn);
  }

  function install(bridge) {
    if (!bridge || bridge._msgSettingsInstalled) return;
    bridge._msgSettingsInstalled = true;
    BR = bridge;
    injectStyles();
    applyAll();
    const tryGear = () => { try { ensureGear(); } catch { } };
    tryGear();
    window.VYBORA_CHAT_UI?._ext?.onWire?.(tryGear);
    setInterval(tryGear, 1500);
    document.addEventListener('vybora:msgprefs', () => applyAll());
    setTimeout(() => { try { applyAll(); } catch { } }, 800);
  }

  window.VYBORA_MSG_SETTINGS = { install, open, get, set: setPref, all, applyAll, DEFAULTS };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
