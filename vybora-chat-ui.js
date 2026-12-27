/* VYBORA Phase 2 — Modern Messenger Chat UI (Header, Message Area, Composer, Realtime)
   Additive modular script hooking into window.VYBORA_BRIDGE and cooperating with
   window.VYBORA_CHAT (calls, handwriting, chat heads, themes) and window.VYBORA_CHAT_DETAILS. */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let BR = null;

  /* ------------------------------------------------------------------ */
  /* Localization (AR, EN, FR, TR)                                      */
  /* ------------------------------------------------------------------ */
  const TEXT = {
    en: {
      messenger: 'Messenger', searchChats: 'Search conversations…', newChat: 'New chat', newGroup: 'New group',
      activeNow: 'Active now', activeAgo: 'Active {t} ago', offline: 'Offline', membersCount: '{n} members',
      activeMembers: '{n} active', back: 'Back', chatInfo: 'Conversation details', messagingSettings: 'Messaging Settings',
      voiceCall: 'Voice call', videoCall: 'Video call', loadOlder: 'Load older messages',
      loadingOlder: 'Loading older messages…', unreadDivider: 'Unread messages',
      today: 'Today', yesterday: 'Yesterday', writeMsg: 'Write a message…',
      send: 'Send', emoji: 'Emoji', camera: 'Camera', photo: 'Photo', file: 'File',
      handwriting: 'Handwrite', voiceNote: 'Voice note', recording: 'Recording…',
      cancel: 'Cancel', reply: 'Reply', react: 'React', copy: 'Copy', copied: 'Copied',
      deleteMsg: 'Delete message', deleteMsgConfirm: 'Delete this message for everyone?',
      replyingTo: 'Replying to {name}', you: 'You', sent: 'Sent', delivered: 'Delivered', seen: 'Seen',
      photoLabel: 'Photo', videoLabel: 'Video', audioLabel: 'Voice message',
      fileLabel: 'Attachment', strokeLabel: 'Handwritten note', contactLabel: 'Contact',
      noMessages: 'No messages yet. Say hello!', noChats: 'No conversations yet. Start a new chat!',
      uploading: 'Uploading…', uploadFailed: 'Upload failed', pickFriend: 'Start a conversation',
      searchPeople: 'Search people…', noPeople: 'No people found',
      blockedBanner: 'You blocked this user. Unblock to send messages.', unblock: 'Unblock',
      restrictedBanner: 'This conversation is restricted.', unrestrict: 'Unrestrict',
      viewProfile: 'View Profile', messageBtn: 'Message', download: 'Download',
      muted: 'Muted', restricted: 'Restricted', groupChat: 'Group chat',
      scrollBottom: 'Jump to latest', micDenied: 'Microphone permission denied',
      emptyRecording: 'Recording was empty', justNow: 'just now',
      minShort: 'm', hourShort: 'h', dayShort: 'd', openChatErr: 'Could not open conversation',
      typing: 'typing…', seenBy: 'Seen', screenshot: 'Screenshot', shotFull: 'Full conversation screenshot',
      shotSelected: 'Selected messages screenshot', saveImage: 'Save image', sendAsImage: 'Send as image',
      shotReady: 'Screenshot ready', noSelectionForShot: 'Select at least one message first', shotFailed: 'Screenshot failed',
      requestSent: 'Message request sent',
      edited: 'edited', msgDeleted: 'This message was deleted', draft: 'Draft',
      shotVisible: 'Capture visible screen', shotEntireLbl: 'Capture entire conversation', loadingAll: 'Loading full history…'
    },
    ar: {
      messenger: 'المحادثات', searchChats: 'ابحث في المحادثات…', newChat: 'محادثة جديدة', newGroup: 'مجموعة جديدة',
      activeNow: 'متصل الآن', activeAgo: 'نشط منذ {t}', offline: 'غير متصل', membersCount: '{n} أعضاء',
      activeMembers: '{n} متصلون', back: 'رجوع', chatInfo: 'تفاصيل المحادثة', messagingSettings: 'إعدادات المراسلة',
      voiceCall: 'مكالمة صوتية', videoCall: 'مكالمة فيديو', loadOlder: 'تحميل الرسائل الأقدم',
      loadingOlder: 'جارٍ تحميل الرسائل الأقدم…', unreadDivider: 'رسائل غير مقروءة',
      today: 'اليوم', yesterday: 'أمس', writeMsg: 'اكتب رسالة…',
      send: 'إرسال', emoji: 'رموز', camera: 'كاميرا', photo: 'صورة', file: 'ملف',
      handwriting: 'كتابة يدوية', voiceNote: 'رسالة صوتية', recording: 'جارٍ التسجيل…',
      cancel: 'إلغاء', reply: 'رد', react: 'تفاعل', copy: 'نسخ', copied: 'تم النسخ',
      deleteMsg: 'حذف الرسالة', deleteMsgConfirm: 'هل تريد حذف هذه الرسالة؟',
      replyingTo: 'رد على {name}', you: 'أنت', sent: 'تم الإرسال', delivered: 'تم التسليم', seen: 'تمت القراءة',
      photoLabel: 'صورة', videoLabel: 'فيديو', audioLabel: 'رسالة صوتية',
      fileLabel: 'مرفق', strokeLabel: 'رسالة يدوية', contactLabel: 'جهة اتصال',
      noMessages: 'لا توجد رسائل بعد. ألقِ التحية!', noChats: 'لا توجد محادثات بعد. ابدأ محادثة جديدة!',
      uploading: 'جارٍ الرفع…', uploadFailed: 'فشل الرفع', pickFriend: 'بدء محادثة جديدة',
      searchPeople: 'ابحث عن أشخاص…', noPeople: 'لم يتم العثور على أشخاص',
      blockedBanner: 'لقد حظرت هذا المستخدم. قم بإلغاء الحظر للمراسلة.', unblock: 'إلغاء الحظر',
      restrictedBanner: 'تم تقييد هذه المحادثة.', unrestrict: 'إلغاء التقييد',
      viewProfile: 'عرض الملف الشخصي', messageBtn: 'مراسلة', download: 'تنزيل',
      muted: 'مكتومة', restricted: 'مقيّدة', groupChat: 'مجموعة',
      scrollBottom: 'الانتقال للأحدث', micDenied: 'تم رفض إذن الميكروفون',
      emptyRecording: 'التسجيل فارغ', justNow: 'الآن',
      minShort: 'د', hourShort: 'س', dayShort: 'ي', openChatErr: 'تعذر فتح المحادثة',
      typing: 'يكتب…', seenBy: 'تمت القراءة', screenshot: 'لقطة شاشة', shotFull: 'لقطة للمحادثة كاملة',
      shotSelected: 'لقطة لجزء محدد', saveImage: 'حفظ الصورة', sendAsImage: 'إرسال كصورة',
      shotReady: 'اللقطة جاهزة', noSelectionForShot: 'اختر رسالة واحدة على الأقل أولاً', shotFailed: 'تعذّر التقاط اللقطة',
      requestSent: 'تم إرسال طلب المراسلة',
      edited: 'معدّلة', msgDeleted: 'تم حذف هذه الرسالة', draft: 'مسودة',
      shotVisible: 'لقطة للشاشة الحالية', shotEntireLbl: 'لقطة للمحادثة كاملة', loadingAll: 'جارٍ تحميل السجل كاملاً…'
    },
    fr: {
      messenger: 'Messenger', searchChats: 'Rechercher une conversation…', newChat: 'Nouvelle discussion', newGroup: 'Nouveau groupe',
      activeNow: 'En ligne', activeAgo: 'Actif il y a {t}', offline: 'Hors ligne', membersCount: '{n} membres',
      activeMembers: '{n} en ligne', back: 'Retour', chatInfo: 'Détails de la discussion', messagingSettings: 'Paramètres de messagerie',
      voiceCall: 'Appel vocal', videoCall: 'Appel vidéo', loadOlder: 'Charger les anciens messages',
      loadingOlder: 'Chargement…', unreadDivider: 'Messages non lus',
      today: "Aujourd'hui", yesterday: 'Hier', writeMsg: 'Écrire un message…',
      send: 'Envoyer', emoji: 'Émoji', camera: 'Caméra', photo: 'Photo', file: 'Fichier',
      handwriting: 'Écrire à la main', voiceNote: 'Note vocale', recording: 'Enregistrement…',
      cancel: 'Annuler', reply: 'Répondre', react: 'Réagir', copy: 'Copier', copied: 'Copié',
      deleteMsg: 'Supprimer', deleteMsgConfirm: 'Supprimer ce message ?',
      replyingTo: 'En réponse à {name}', you: 'Vous', sent: 'Envoyé', delivered: 'Distribué', seen: 'Vu',
      photoLabel: 'Photo', videoLabel: 'Vidéo', audioLabel: 'Message vocal',
      fileLabel: 'Fichier', strokeLabel: 'Dessin', contactLabel: 'Contact',
      noMessages: 'Aucun message. Dites bonjour !', noChats: 'Aucune conversation.',
      uploading: 'Envoi…', uploadFailed: "Échec de l'envoi", pickFriend: 'Démarrer une discussion',
      searchPeople: 'Rechercher…', noPeople: 'Aucun résultat',
      blockedBanner: 'Utilisateur bloqué. Débloquez pour discuter.', unblock: 'Débloquer',
      restrictedBanner: 'Conversation restreinte.', unrestrict: 'Lever la restriction',
      viewProfile: 'Voir le profil', messageBtn: 'Message', download: 'Télécharger',
      muted: 'Muet', restricted: 'Restreinte', groupChat: 'Groupe',
      scrollBottom: 'Aller en bas', micDenied: 'Microphone refusé',
      emptyRecording: 'Enregistrement vide', justNow: "à l'instant",
      minShort: 'min', hourShort: 'h', dayShort: 'j', openChatErr: "Impossible d'ouvrir",
      typing: 'écrit…', seenBy: 'Vu', screenshot: 'Capture', shotFull: 'Capture de toute la conversation',
      shotSelected: 'Capture de la sélection', saveImage: 'Enregistrer l’image', sendAsImage: 'Envoyer comme image',
      shotReady: 'Capture prête', noSelectionForShot: 'Sélectionnez d’abord un message', shotFailed: 'Échec de la capture',
      edited: 'modifié', msgDeleted: 'Ce message a été supprimé', draft: 'Brouillon',
      shotVisible: 'Capturer l’écran visible', shotEntireLbl: 'Capturer toute la conversation', loadingAll: 'Chargement de l’historique…'
    },
    tr: {
      messenger: 'Mesajlar', searchChats: 'Sohbetlerde ara…', newChat: 'Yeni sohbet', newGroup: 'Yeni grup',
      activeNow: 'Şimdi aktif', activeAgo: '{t} önce aktifti', offline: 'Çevrimdışı', membersCount: '{n} üye',
      activeMembers: '{n} aktif', back: 'Geri', chatInfo: 'Sohbet bilgileri', messagingSettings: 'Mesajlaşma ayarları',
      voiceCall: 'Sesli arama', videoCall: 'Görüntülü arama', loadOlder: 'Eski mesajları yükle',
      loadingOlder: 'Yükleniyor…', unreadDivider: 'Okunmamış mesajlar',
      today: 'Bugün', yesterday: 'Dün', writeMsg: 'Bir mesaj yazın…',
      send: 'Gönder', emoji: 'Emoji', camera: 'Kamera', photo: 'Fotoğraf', file: 'Dosya',
      handwriting: 'El yazısı', voiceNote: 'Sesli not', recording: 'Kaydediliyor…',
      cancel: 'İptal', reply: 'Yanıtla', react: 'Tepki ver', copy: 'Kopyala', copied: 'Kopyalandı',
      deleteMsg: 'Mesajı sil', deleteMsgConfirm: 'Bu mesaj silinsin mi?',
      replyingTo: '{name} yanıtlanıyor', you: 'Sen', sent: 'Gönderildi', delivered: 'İletildi', seen: 'Görüldü',
      photoLabel: 'Fotoğraf', videoLabel: 'Video', audioLabel: 'Sesli mesaj',
      fileLabel: 'Dosya', strokeLabel: 'El yazısı', contactLabel: 'Kişi',
      noMessages: 'Henüz mesaj yok. Merhaba deyin!', noChats: 'Henüz sohbet yok.',
      uploading: 'Yükleniyor…', uploadFailed: 'Yükleme başarısız', pickFriend: 'Sohbet başlat',
      searchPeople: 'Kişi ara…', noPeople: 'Kimse bulunamadı',
      blockedBanner: 'Bu kullanıcıyı engellediniz.', unblock: 'Engeli kaldır',
      restrictedBanner: 'Bu sohbet kısıtlandı.', unrestrict: 'Kısıtlamayı kaldır',
      viewProfile: 'Profili gör', messageBtn: 'Mesaj', download: 'İndir',
      muted: 'Sessizde', restricted: 'Kısıtlı', groupChat: 'Grup',
      scrollBottom: 'En alta git', micDenied: 'Mikrofon izni reddedildi',
      emptyRecording: 'Kayıt boş', justNow: 'şimdi',
      minShort: 'dk', hourShort: 'sa', dayShort: 'g', openChatErr: 'Sohbet açılamadı',
      typing: 'yazıyor…', seenBy: 'Görüldü', screenshot: 'Ekran görüntüsü', shotFull: 'Tüm sohbetin ekran görüntüsü',
      shotSelected: 'Seçili mesajların ekran görüntüsü', saveImage: 'Görseli kaydet', sendAsImage: 'Görsel olarak gönder',
      shotReady: 'Ekran görüntüsü hazır', noSelectionForShot: 'Önce en az bir mesaj seçin', shotFailed: 'Ekran görüntüsü alınamadı',
      edited: 'düzenlendi', msgDeleted: 'Bu mesaj silindi', draft: 'Taslak',
      shotVisible: 'Görünen ekranı yakala', shotEntireLbl: 'Tüm sohbeti yakala', loadingAll: 'Tüm geçmiş yükleniyor…'
    }
  };

  function curLang() {
    const r = String((BR && BR.state && BR.state.lang) || document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
    return ['ar', 'en', 'fr', 'tr'].includes(r) ? r : 'en';
  }
  function T(k, vars) {
    const l = curLang();
    let s = (TEXT[l] && TEXT[l][k]) || TEXT.en[k] || k;
    if (vars) Object.entries(vars).forEach(([a, b]) => { s = s.replace('{' + a + '}', b); });
    return s;
  }
  const me = () => (BR && BR.state && BR.state.user) || null;
  const api = (...a) => BR.api(...a);
  const freshApi = (path, opts) => {
    try { if (BR && typeof BR.invalidateCache === 'function') BR.invalidateCache(); } catch { }
    return api(path, opts);
  };

  /* ------------------------------------------------------------------ */
  /* Schema-resilient Supabase helpers                                  */
  /* ------------------------------------------------------------------ */
  const missingCols = new Set();
  function stripMissing(payload, table) {
    const out = {};
    Object.entries(payload || {}).forEach(([k, v]) => {
      if (v !== undefined && !missingCols.has(table + '.' + k)) out[k] = v;
    });
    return out;
  }
  async function resilientWrite(table, method, query, payload, prefer = 'return=representation') {
    let bodyObj = stripMissing(payload, table);
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return await api(`/rest/v1/${table}${query}`, {
          method,
          headers: { Prefer: prefer },
          body: JSON.stringify(bodyObj)
        });
      } catch (err) {
        const msg = String(err && err.message || '');
        const m = msg.match(/column\s+"?([a-zA-Z0-9_]+)"?\s+of|Could not find the '([a-zA-Z0-9_]+)' column/i);
        const col = m && (m[1] || m[2]);
        if (col && col in bodyObj) {
          missingCols.add(table + '.' + col);
          delete bodyObj[col];
          continue;
        }
        throw err;
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Conversation preferences & appearance storage                      */
  /* ------------------------------------------------------------------ */
  function convPrefsKey(cid) { return 'vybora_conv_prefs_' + cid; }
  function getConvPrefs(cid) {
    if (!cid) return {};
    try { return JSON.parse(localStorage.getItem(convPrefsKey(cid)) || '{}') || {}; }
    catch { return {}; }
  }
  function saveConvPrefsLocal(cid, patch) {
    if (!cid) return {};
    const next = Object.assign({}, getConvPrefs(cid), patch);
    try { localStorage.setItem(convPrefsKey(cid), JSON.stringify(next)); } catch { }
    return next;
  }
  function getDisplayEmoji(cid) {
    return getConvPrefs(cid).defaultEmoji || (state.conv?.settings?.defaultEmoji) || '👍';
  }
  function isMuted(cid, memberRow) {
    const p = getConvPrefs(cid);
    const val = (memberRow && memberRow.muted_until) || p.mutedUntil;
    if (!val) return false;
    if (val === 'forever' || val === '9999-12-31T23:59:59.000Z') return true;
    const t = new Date(val).getTime();
    return Number.isFinite(t) && t > Date.now();
  }
  function isRestricted(cid, memberRow) {
    const p = getConvPrefs(cid);
    return !!(memberRow?.is_restricted || p.restricted);
  }

  /* ------------------------------------------------------------------ */
  /* Active conversation state                                          */
  /* ------------------------------------------------------------------ */
  const PAGE_SIZE = 30;
  const wireHooks = [];
  const state = {
    chats: [],
    chatSearch: '',
    convId: null,
    conv: null,
    members: [],
    profiles: new Map(), // userId -> profile
    privateNicks: new Map(), // userId -> my private nickname for them (per-viewer)
    messages: [],
    reactions: new Map(), // messageId -> [{ user_id, emoji }]
    oldestCursor: null,
    hasMore: false,
    loadingOlder: false,
    replyTo: null,
    prevLastReadAt: null,
    unreadAnchorId: null,
    blockedOther: false,
    blockedRowId: null,
    rtSockets: [],
    pollTimer: null,
    rec: null,
    recStream: null,
    recChunks: [],
    recTimer: null,
    recSeconds: 0,
    recAudioCtx: null,
    recAnalyser: null,
    recWaveData: null,
    recWaveRaf: null,
    audioEls: new Set(),
    typingBy: new Map(),     // userId -> { convId, at }
    typingSentAt: 0,
    typingStopTimer: null
  };

  /* ------------------------------------------------------------------ */
  /* SVG Icons                                                          */
  /* ------------------------------------------------------------------ */
  const IC = {
    back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8.1 9.7a16 16 0 0 0 6.2 6.2l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></svg>',
    video: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 10 6-3v10l-6-3z"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4m0-4h.01"/></svg>',
    shot: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="14" rx="2"/><circle cx="12" cy="14" r="3.5"/><path d="M8 7l1.5-2h5L16 7"/></svg>',
    emoji: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg>',
    camera: '<svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
    file: '<svg viewBox="0 0 24 24"><path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2m7 9v3"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
    reply: '<svg viewBox="0 0 24 24"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    group: '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87m-4-12a4 4 0 0 1 0 7.75"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a1.65 1.65 0 0 1 0 2.34 1.65 1.65 0 0 1-2.34 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a1.65 1.65 0 0 1-3.3 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a1.65 1.65 0 0 1-2.34-2.34l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a1.65 1.65 0 0 1 0-3.3h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a1.65 1.65 0 0 1 2.34-2.34l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a1.65 1.65 0 0 1 3.3 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a1.65 1.65 0 0 1 2.34 2.34l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a1.65 1.65 0 0 1 0 3.3h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>'
  };
  const svg = (name, size = 16) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[name] || ''}</svg>`;
  // Unified VYBORA icon system (vybora-icons.js). Falls back to inline IC glyphs.
  const SVGI = (n, s = 16) => (window.VYBORA_ICONS && window.VYBORA_ICONS.ico ? window.VYBORA_ICONS.ico(n, s) : '');

  /* ------------------------------------------------------------------ */
  /* Styles                                                             */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if ($('vyChatPhase2Styles')) return;
    const st = document.createElement('style');
    st.id = 'vyChatPhase2Styles';
    st.textContent = `
      /* ===== VYBORA Phase 2 Messenger Shell ===== */
      #messagesPage.page.active{gap:12px}
      .vy-msg-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .vy-msg-top-actions{display:flex;align-items:center;gap:6px}
      .vy-msg-pill-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:999px;font-size:13px;font-weight:700;background:linear-gradient(135deg,var(--accent),#9a7cff);color:#fff;box-shadow:0 4px 14px rgba(var(--accent-rgb),.28);transition:transform .15s,filter .15s}
      .vy-msg-pill-btn:hover{transform:translateY(-1px);filter:brightness(1.06)}
      .vy-msg-pill-btn.secondary{background:var(--surface2);color:var(--text);box-shadow:none;border:1px solid var(--line)}
      .vy-msg-pill-btn svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2}
      .vy-msg-pill-btn .vy-msg-pill-lbl{white-space:nowrap}
      @media (max-width: 680px){ .vy-msg-top{flex-wrap:wrap;gap:8px} .vy-msg-top-actions{flex-wrap:wrap;justify-content:flex-start;width:100%} }
      @media (max-width: 520px){ .vy-msg-pill-btn{padding:8px 10px;font-size:12px} .vy-msg-pill-btn .vy-msg-pill-lbl{display:none} .vy-msg-pill-btn svg{width:18px;height:18px} #vyGlobalMsgSettingsBtn .vy-msg-pill-lbl{display:inline} }
      @media (max-width: 420px){ #vyGlobalMsgSettingsBtn .vy-msg-pill-lbl{display:none} #vyGlobalMsgSettingsBtn{padding:9px 10px} }

      .vy-chat-search{display:flex;align-items:center;gap:8px;background:var(--surface2);border:1px solid var(--line);border-radius:14px;padding:0 12px;height:40px;margin-bottom:10px}
      .vy-chat-search svg{width:17px;height:17px;stroke:var(--muted);fill:none;stroke-width:2;flex:0 0 auto}
      .vy-chat-search input{border:0;outline:0;background:transparent;color:var(--text);width:100%;font-size:13.5px}

      /* Chat list items */
      .vy-chat-item{display:flex;align-items:center;gap:11px;padding:10px 11px;border-radius:15px;background:transparent;transition:background .15s;cursor:pointer;position:relative;border:1px solid transparent}
      .vy-chat-item:hover{background:var(--surface2)}
      .vy-chat-item.active{background:rgba(var(--accent-rgb),.11);border-color:rgba(var(--accent-rgb),.28)}
      .vy-chat-item.unread .vy-ci-name,.vy-chat-item.unread .vy-ci-preview{font-weight:800;color:var(--text)}
      .vy-av-wrap{position:relative;flex:0 0 auto}
      .vy-av-wrap .avatar{width:46px;height:46px;font-size:17px;border:2px solid rgba(var(--accent-rgb),.15)}
      .vy-online-dot{position:absolute;bottom:1px;inset-inline-end:1px;width:12px;height:12px;border-radius:50%;background:#22c55e;border:2.5px solid var(--surface);box-shadow:0 0 0 1px rgba(0,0,0,.08)}
      .vy-ci-body{flex:1;min-width:0;display:grid;gap:3px}
      .vy-ci-row1{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .vy-ci-name{font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:4px}
      .vy-ci-time{font-size:11px;color:var(--muted);flex:0 0 auto}
      .vy-ci-row2{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .vy-ci-preview{font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vy-ci-flags{display:flex;align-items:center;gap:5px;flex:0 0 auto}
      .vy-ci-ic{display:inline-flex;align-items:center;color:var(--muted)}
      .vy-ci-ic svg{width:14px;height:14px}
      .vy-tick{display:inline-flex;align-items:center}
      .vy-voice-play svg{width:15px;height:15px}
      .vy-voice-play{display:inline-flex;align-items:center;justify-content:center}
      .vy-unread-dot{width:10px;height:10px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px rgba(var(--accent-rgb),.2)}
      .vy-unread-badge{min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--accent);color:#fff;font-size:10px;font-weight:800;display:inline-grid;place-items:center;box-shadow:0 0 0 2px rgba(var(--accent-rgb),.15)}

      /* Active Chat Room container */
      #chatView.vy-chat-room{position:relative;display:flex;flex-direction:column;height:min(78vh,700px);padding:0;overflow:hidden;border-radius:20px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow)}
      @media (min-width:761px) and (min-height:860px){#chatView.vy-chat-room{height:min(84vh,820px)}}
      @media(max-width:760px){
        body.vy-chat-open .mobile-nav{display:none!important}
        body.vy-chat-open .topbar{display:none!important}
        #chatView.vy-chat-room{
          position:fixed!important;inset:0!important;z-index:55!important;
          width:100%!important;max-width:100%!important;
          height:var(--vy-vvh, 100dvh)!important;max-height:var(--vy-vvh, 100dvh)!important;
          border-radius:0!important;border:0!important;margin:0!important;
        }
        .vy-ch-head{padding-top:max(10px,env(safe-area-inset-top,0px))!important;padding-inline:max(10px,env(safe-area-inset-right,0px))!important}
      }

      /* 1. Chat Header */
      .vy-ch-head{display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--surface);border-bottom:1px solid var(--line);z-index:5;flex:0 0 auto;min-height:62px}
      .vy-ch-back{width:36px;height:36px;border-radius:12px;background:var(--surface2);color:var(--text);display:grid;place-items:center;flex:0 0 auto;transition:background .15s}
      .vy-ch-back:hover{background:rgba(var(--accent-rgb),.14);color:var(--accent)}
      .vy-ch-back svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2.2}
      [dir="rtl"] .vy-ch-back svg{transform:scaleX(-1)}
      .vy-ch-user{display:flex;align-items:center;gap:10px;flex:1;min-width:0;cursor:pointer;padding:3px 4px;border-radius:12px;transition:background .15s}
      .vy-ch-user:hover{background:var(--surface2)}
      .vy-ch-user .vy-av-wrap .avatar{width:40px;height:40px;font-size:15px}
      .vy-ch-meta{flex:1;min-width:0;display:grid;gap:1px}
      .vy-ch-name{font-weight:800;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:4px}
      .vy-ch-status{font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:5px}
      .vy-ch-status.online{color:#16a34a;font-weight:600}
      .vy-ch-actions{display:flex;align-items:center;gap:4px;flex:0 0 auto;flex-wrap:nowrap;justify-content:flex-end;max-width:44%;min-width:0}
      .vy-ch-btn{width:36px;height:36px;min-width:36px;border-radius:12px;background:rgba(var(--accent-rgb),.1);color:var(--accent);display:grid;place-items:center;transition:transform .14s,background .14s}
      .vy-ch-btn:hover{background:var(--accent);color:#fff;transform:translateY(-1px)}
      .vy-ch-btn svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}

      /* 2. Message Area */
      .vy-msg-wrap{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
      #chatMessages.vy-messages{flex:1;min-height:0;max-height:none!important;overflow-y:auto;overflow-x:hidden;padding:14px 12px 16px;display:flex;flex-direction:column;gap:4px;scroll-behavior:smooth;background:var(--vy-chat-bg,var(--bg));background-size:cover;background-position:center;overscroll-behavior:contain}
      #chatMessages.vy-density-compact{gap:2px;padding:10px 10px 12px}
      #chatMessages.vy-density-compact .vy-bubble{padding:7px 11px}
      #chatMessages.vy-size-small .vy-bubble{font-size:13px}
      #chatMessages.vy-size-large .vy-bubble{font-size:16px}

      .vy-older-bar{display:flex;justify-content:center;padding:4px 0 10px}
      .vy-older-btn{font-size:12px;font-weight:700;color:var(--accent);background:var(--surface);border:1px solid var(--line);padding:6px 14px;border-radius:999px;box-shadow:var(--shadow)}

      .vy-date-sep{align-self:center;margin:10px 0 6px;padding:4px 12px;border-radius:999px;background:rgba(125,125,155,.16);backdrop-filter:blur(6px);color:var(--muted);font-size:11px;font-weight:700}
      .vy-unread-sep{display:flex;align-items:center;gap:10px;margin:10px 0;color:var(--accent);font-size:11.5px;font-weight:800}
      .vy-unread-sep::before,.vy-unread-sep::after{content:"";flex:1;height:1.5px;background:linear-gradient(90deg,transparent,rgba(var(--accent-rgb),.55),transparent)}

      .vy-sys-msg{align-self:center;max-width:85%;text-align:center;font-size:11.5px;color:var(--muted);padding:4px 10px;margin:4px 0}

      .vy-mrow{display:flex;align-items:flex-end;gap:7px;max-width:100%;animation:vyMsgIn .18s ease-out}
      @keyframes vyMsgIn{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
      .vy-mrow.mine{flex-direction:row-reverse}
      .vy-mrow.new-group{margin-top:8px}
      .vy-mrow-av{width:28px;flex:0 0 28px;display:flex;align-items:flex-end}
      .vy-mrow-av .avatar{width:28px;height:28px;font-size:11px}
      .vy-mrow-col{display:flex;flex-direction:column;max-width:min(78%,500px);min-width:0;align-items:flex-start}
      .vy-mrow.mine .vy-mrow-col{align-items:flex-end}
      .vy-sender-lbl{font-size:11px;font-weight:700;color:var(--muted);margin:0 8px 3px}

      .vy-bub-shell{display:flex;align-items:center;gap:5px;max-width:100%;position:relative}
      .vy-mrow.mine .vy-bub-shell{flex-direction:row-reverse}
      .vy-bubble{position:relative;padding:9px 13px;border-radius:18px;background:var(--vy-bub-in,var(--surface));color:var(--vy-bub-in-txt,var(--text));border:1px solid var(--line);box-shadow:0 2px 8px rgba(15,15,35,.04);line-height:1.45;font-size:14px;word-break:break-word;overflow-wrap:anywhere;max-width:100%}
      .vy-mrow.mine .vy-bubble{background:var(--vy-bub-out,linear-gradient(135deg,var(--accent),#8b6eff));color:var(--vy-bub-out-txt,#fff);border-color:transparent;box-shadow:0 4px 14px rgba(var(--accent-rgb),.24)}
      /* Grouped corners */
      .vy-mrow.grouped-mid:not(.mine) .vy-bubble{border-start-start-radius:7px}
      .vy-mrow.grouped-mid.mine .vy-bubble{border-start-end-radius:7px}
      /* Shape variants */
      #chatMessages.vy-shape-pill .vy-bubble{border-radius:24px}
      #chatMessages.vy-shape-classic .vy-bubble{border-radius:12px}
      .vy-bubble.jumbo{background:transparent!important;border:0!important;box-shadow:none!important;font-size:38px;line-height:1.15;padding:2px 4px}
      .vy-sticker-msg{width:min(158px,48vw);max-width:158px;line-height:0}
      .vy-sticker-msg svg{width:100%;height:auto;display:block}
      .vy-sticker-missing{font-size:12px;color:var(--muted);padding:8px;line-height:1.4}
      .vy-bubble a{text-decoration:underline;color:inherit;font-weight:600}

      .vy-reply-box{font-size:12px;padding:6px 10px;margin-bottom:4px;border-radius:12px;background:rgba(var(--accent-rgb),.1);border-inline-start:3px solid var(--accent);color:var(--text);cursor:pointer;max-width:100%;opacity:.92}
      .vy-mrow.mine .vy-reply-box{background:rgba(255,255,255,.16);border-inline-start-color:#fff;color:#fff}
      .vy-reply-box b{display:block;font-size:11px;margin-bottom:1px}
      .vy-reply-box span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.85}
      .vy-msg-highlight .vy-bubble{animation:vyPulseRing 1.3s ease}
      @keyframes vyPulseRing{0%,100%{box-shadow:0 0 0 0 rgba(var(--accent-rgb),0)}35%{box-shadow:0 0 0 5px rgba(var(--accent-rgb),.45)}}

      .vy-bubble .vy-msg-img{width:auto;max-width:min(260px,68vw);max-height:360px;border-radius:13px;display:block;cursor:zoom-in;object-fit:cover}
      .vy-bubble .vy-msg-video{max-width:min(260px,68vw);max-height:320px;border-radius:13px;display:block;background:#000}
      .vy-bubble .vy-msg-stroke{background:#fff;border-radius:13px;max-width:min(220px,60vw);display:block}
      .vy-msg-cap{margin-top:5px;font-size:13.5px}

      /* Voice player */
      .vy-voice-card{display:flex;align-items:center;gap:9px;min-width:185px;max-width:250px}
      .vy-voice-play{width:34px;height:34px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;flex:0 0 auto;font-size:13px}
      .vy-mrow.mine .vy-voice-play{background:#fff;color:var(--accent)}
      .vy-voice-track{flex:1;display:grid;gap:3px;min-width:0}
      .vy-voice-bar{height:6px;border-radius:99px;background:rgba(128,128,160,.28);overflow:hidden;cursor:pointer}
      .vy-mrow.mine .vy-voice-bar{background:rgba(255,255,255,.32)}
      .vy-voice-fill{height:100%;width:0%;background:var(--accent);border-radius:99px;transition:width .1s linear}
      .vy-mrow.mine .vy-voice-fill{background:#fff}
      .vy-voice-time{font-size:10.5px;opacity:.8;display:flex;justify-content:space-between}

      /* File attachment card */
      .vy-file-card{display:flex;align-items:center;gap:10px;padding:4px 2px;min-width:180px;max-width:260px;text-decoration:none!important}
      .vy-file-ic{width:38px;height:38px;border-radius:11px;background:rgba(var(--accent-rgb),.16);color:var(--accent);display:grid;place-items:center;flex:0 0 auto}
      .vy-mrow.mine .vy-file-ic{background:rgba(255,255,255,.22);color:#fff}
      .vy-file-ic svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:2}
      .vy-file-info{flex:1;min-width:0}
      .vy-file-name{font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vy-file-size{font-size:11px;opacity:.75}

      /* Contact card */
      .vy-contact-card{display:grid;gap:8px;min-width:190px;padding:2px}
      .vy-contact-head{display:flex;align-items:center;gap:9px}
      .vy-contact-head .avatar{width:38px;height:38px;font-size:14px}
      .vy-contact-acts{display:flex;gap:6px}
      .vy-contact-acts button{flex:1;padding:6px 8px;border-radius:9px;font-size:11.5px;font-weight:700;background:rgba(var(--accent-rgb),.15);color:var(--accent)}
      .vy-mrow.mine .vy-contact-acts button{background:rgba(255,255,255,.22);color:#fff}

      /* Hover / tap message actions */
      .vy-msg-acts{display:flex;align-items:center;gap:2px;opacity:0;transition:opacity .15s}
      .vy-mrow:hover .vy-msg-acts,.vy-mrow.acts-open .vy-msg-acts{opacity:1}
      @media(hover:none){.vy-msg-acts{opacity:.72}}
      .vy-msg-act{width:27px;height:27px;border-radius:50%;background:var(--surface);border:1px solid var(--line);color:var(--muted);display:grid;place-items:center;font-size:13px}
      .vy-msg-act:hover{color:var(--accent);border-color:var(--accent)}
      .vy-msg-act svg{width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2}

      /* Reactions */
      .vy-react-pills{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px;padding:0 4px;z-index:2;max-width:100%;overflow:hidden}
      .vy-react-pill{display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:999px;background:var(--surface);border:1px solid var(--line);font-size:11.5px;box-shadow:0 2px 6px rgba(0,0,0,.12);color:var(--text)}
      .vy-react-pill.mine{border-color:var(--accent);background:rgba(var(--accent-rgb),.18);font-weight:700}
      .vy-react-picker{position:fixed;z-index:2147483200;display:flex;gap:4px;padding:6px 8px;border-radius:999px;background:var(--surface);border:1px solid var(--line);box-shadow:0 10px 28px rgba(15,15,40,.32);animation:vyMsgIn .14s ease;max-width:calc(100vw - 16px);overflow-x:auto;scrollbar-width:none}
      .vy-react-picker::-webkit-scrollbar{display:none}
      .vy-react-picker button{width:34px;height:34px;border-radius:50%;background:transparent;font-size:20px;display:grid;place-items:center;transition:transform .12s}
      .vy-react-picker button:hover{transform:scale(1.25);background:var(--surface2)}

      /* Screenshot / export menu (header camera button) */
      .vy-shot-menu{position:fixed;z-index:2147483500;min-width:236px;max-height:75vh;overflow-y:auto;overscroll-behavior:contain;background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:0 14px 36px rgba(0,0,0,.32);padding:6px;display:grid;gap:2px;animation:vyMsgIn .13s ease}
      .vy-shot-menu button{display:flex;align-items:center;gap:10px;width:100%;padding:10px 11px;border:0;border-radius:10px;background:transparent;color:var(--text);font-size:13px;text-align:start;cursor:pointer}
      .vy-shot-menu button:hover{background:rgba(var(--accent-rgb),.12);color:var(--accent)}
      .vy-shot-menu .vy-cm-ico{display:inline-flex;align-items:center;justify-content:center;width:18px;flex:0 0 auto}
      .vy-shot-menu .vy-cm-ico svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.75}

      /* Metadata & read receipts */
      .vy-msg-meta{display:flex;align-items:center;gap:5px;margin:2px 6px 0;font-size:10.5px;color:var(--muted)}
      .vy-edited-lbl{font-style:italic;opacity:.85}
      .vy-mrow-deleted .vy-bubble-deleted{display:inline-flex;align-items:center;gap:6px;background:transparent;border:1px dashed var(--line);color:var(--muted);font-style:italic;font-size:12.5px;padding:7px 12px}
      .vy-mrow-deleted .vy-del-ic{display:inline-flex;opacity:.7}
      .vy-mrow-deleted .vy-del-ic svg{width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:1.75}
      .vy-tick{font-weight:800;letter-spacing:-1px}
      .vy-tick.sent{color:rgba(120,130,160,.9)}
      .vy-tick.delivered{color:rgba(120,130,160,.95)}
      .vy-tick.seen{color:var(--accent)}
      .vy-read-row{display:flex;justify-content:flex-end;margin-top:3px;padding-inline-end:2px}
      .vy-read-avatars{display:inline-flex;align-items:center;gap:2px}
      .vy-read-av{width:14px;height:14px;border-radius:50%;overflow:hidden;display:inline-grid;place-items:center;background:var(--surface2);border:1px solid var(--surface);margin-inline-start:-2px}
      .vy-read-av img{width:100%;height:100%;object-fit:cover;display:block}
      .vy-read-av-fb{width:100%;height:100%;display:none;place-items:center;font-size:7px;font-weight:800;color:var(--muted);background:linear-gradient(135deg,rgba(var(--accent-rgb),.18),rgba(var(--accent-rgb),.06))}
      /* Messenger-style typing + seen mini avatar (green dot stays on the main avatar) */
      .vy-typing-dots{display:inline-flex;align-items:center;gap:3px;font-weight:900;letter-spacing:1px;color:var(--accent);font-size:13px;line-height:1}
      .vy-typing-dots i{width:4px;height:4px;border-radius:50%;background:currentColor;display:inline-block;animation:vyTypingPulse 1.05s infinite ease-in-out}
      .vy-typing-dots i:nth-child(2){animation-delay:.16s}
      .vy-typing-dots i:nth-child(3){animation-delay:.32s}
      @keyframes vyTypingPulse{0%,60%,100%{opacity:.35;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}
      .vy-ch-status.typing-now{color:var(--accent);font-weight:800;display:inline-flex;align-items:center;gap:6px}
      .vy-typing-bubble{position:absolute;bottom:6px;inset-inline-start:12px;z-index:7;display:flex;align-items:center;gap:7px;
        padding:5px 10px;border-radius:999px;background:var(--surface);border:1px solid var(--line);box-shadow:0 6px 18px rgba(15,15,40,.18);font-size:11px;color:var(--muted)}
      .vy-typing-bubble.hidden{display:none}
      .vy-typing-bubble .vy-ta{width:20px;height:20px;border-radius:50%;object-fit:cover;background:var(--surface2);display:grid;place-items:center;font-size:9px;font-weight:900;color:var(--accent)}
      .vy-seen-mini{display:inline-grid;place-items:center;width:15px;height:15px;border-radius:50%;overflow:hidden;border:1.5px solid var(--surface);background:var(--surface2);flex:0 0 auto}
      .vy-seen-mini img{width:100%;height:100%;object-fit:cover;display:block}
      .vy-seen-mini span{font-size:7px;font-weight:900;color:var(--accent)}
      .vy-ci-preview.typing-now{display:inline-flex;align-items:center;gap:6px;color:var(--accent);font-weight:700}
      /* Harmonized chat spacing / RTL-safe padding */
      .vy-ch-status{padding-inline-start:6px;min-width:0}
      .vy-msg-wrap{padding-inline:clamp(10px,2.2vw,20px)}
      .vy-msg-wrap .vy-mrow{padding-block:3px}
      .vy-msg-wrap .vy-bubble{max-width:min(78vw,640px)}
      .vy-compose{padding:10px clamp(10px,2.2vw,20px) calc(10px + env(safe-area-inset-bottom))}
      .vy-compose .vy-compose-row{gap:8px;align-items:flex-end}
      @media (max-width:560px){
        .vy-msg-wrap .vy-bubble{max-width:82vw}
        .vy-compose .vy-ct-btn{flex:1 1 auto;min-width:0}
      }

      .vy-scroll-down{position:absolute;bottom:14px;inset-inline-end:14px;width:38px;height:38px;border-radius:50%;background:var(--surface);border:1px solid var(--line);color:var(--accent);box-shadow:0 6px 18px rgba(0,0,0,.16);display:grid;place-items:center;z-index:6}
      .vy-scroll-down svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:2.3}

      /* 3. Composer */
      .vy-banner-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 14px;background:var(--surface2);border-top:1px solid var(--line);font-size:12.5px}
      .vy-reply-banner{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 14px;background:var(--surface2);border-top:1px solid var(--line);border-inline-start:3px solid var(--accent)}
      .vy-reply-banner-txt{min-width:0;flex:1}
      .vy-reply-banner-txt b{display:block;font-size:12px;color:var(--accent)}
      .vy-reply-banner-txt span{display:block;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

      .vy-compose-wrap{position:relative;flex:0 0 auto;background:var(--surface);border-top:1px solid var(--line);padding:8px 10px calc(12px + env(safe-area-inset-bottom));z-index:6}
      .vy-compose-tools{display:flex;align-items:center;gap:5px;margin-bottom:6px;overflow-x:auto;scrollbar-width:none}
      .vy-compose-tools::-webkit-scrollbar{display:none}
      .vy-ct-btn{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:999px;background:var(--surface2);color:var(--text);font-size:12px;font-weight:600;flex:0 0 auto;transition:background .14s,color .14s}
      .vy-ct-btn:hover{background:rgba(var(--accent-rgb),.14);color:var(--accent)}
      .vy-ct-btn svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:2}
      .vy-compose-main{display:flex;align-items:flex-end;gap:7px}
      .vy-mic-main-btn{width:40px;height:40px;border-radius:50%;background:var(--surface2);color:var(--accent);display:grid;place-items:center;flex:0 0 auto;border:1px solid var(--line)}
      .vy-mic-main-btn svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2}
      .vy-mic-main-btn:hover,.vy-mic-main-btn:active{background:rgba(var(--accent-rgb),.12)}
      .vy-input-box{flex:1;min-width:0;display:flex;align-items:flex-end;gap:6px;background:var(--surface2);border:1px solid var(--line);border-radius:22px;padding:5px 10px}
      .vy-input-box textarea{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--text);resize:none;max-height:110px;line-height:1.4;padding:5px 2px;font-size:14.5px}
      .vy-in-icon{width:32px;height:32px;border-radius:50%;background:transparent;color:var(--muted);display:grid;place-items:center;flex:0 0 auto}
      .vy-in-icon:hover{color:var(--accent);background:rgba(var(--accent-rgb),.1)}
      .vy-in-icon svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:2}
      .vy-send-btn{width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,var(--accent),#9678ff);color:#fff;display:grid;place-items:center;flex:0 0 auto;box-shadow:0 4px 12px rgba(var(--accent-rgb),.3)}
      .vy-send-btn svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2.2}
      [dir="rtl"] .vy-send-btn svg{transform:scaleX(-1)}
      .vy-quick-emoji-btn{width:38px;height:38px;border-radius:50%;background:var(--surface2);font-size:19px;display:grid;place-items:center;flex:0 0 auto}

      .vy-rec-bar{display:flex;align-items:center;gap:10px;padding:4px 6px}
      .vy-rec-dot{width:10px;height:10px;border-radius:50%;background:var(--danger);animation:vyBlink 1s infinite;flex:0 0 auto}
      @keyframes vyBlink{50%{opacity:.25}}
      .vy-rec-wave{display:flex;align-items:flex-end;gap:2px;height:24px;flex:1;min-width:56px;max-width:220px;padding:0 2px}
      .vy-rec-wave span{width:3px;height:6px;border-radius:3px;background:linear-gradient(180deg,var(--accent),#ff7ac8);opacity:.85;animation:vyWave 1s ease-in-out infinite;transition:height .08s linear,opacity .08s linear}
      .vy-rec-wave span:nth-child(2){animation-delay:.05s}.vy-rec-wave span:nth-child(3){animation-delay:.1s}.vy-rec-wave span:nth-child(4){animation-delay:.15s}.vy-rec-wave span:nth-child(5){animation-delay:.2s}.vy-rec-wave span:nth-child(6){animation-delay:.25s}.vy-rec-wave span:nth-child(7){animation-delay:.3s}.vy-rec-wave span:nth-child(8){animation-delay:.35s}.vy-rec-wave span:nth-child(9){animation-delay:.4s}.vy-rec-wave span:nth-child(10){animation-delay:.45s}.vy-rec-wave span:nth-child(11){animation-delay:.5s}.vy-rec-wave span:nth-child(12){animation-delay:.55s}
      @keyframes vyWave{0%,100%{height:5px;opacity:.45}50%{height:20px;opacity:1}}
      .vy-rec-time{font-weight:800;font-variant-numeric:tabular-nums;flex:0 0 auto}
      .vy-up-bar{display:flex;align-items:center;gap:10px;padding:5px 6px}
      .vy-up-name{font-size:12px;color:var(--muted);max-width:38%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:0 1 auto}
      .vy-up-track{flex:1;height:6px;border-radius:6px;background:var(--surface2);overflow:hidden;min-width:60px}
      .vy-up-fill{display:block;height:100%;width:0;border-radius:6px;background:linear-gradient(90deg,var(--accent),#ff7ac8);transition:width .18s ease}
      .vy-up-pct{font-size:12px;font-weight:800;font-variant-numeric:tabular-nums;flex:0 0 auto;color:var(--muted)}
      @media(max-width:640px){
        .vy-compose-wrap{padding:8px 8px calc(12px + env(safe-area-inset-bottom))}
        .vy-compose-tools{gap:4px;padding-bottom:2px;-webkit-overflow-scrolling:touch}
        .vy-ct-btn span{display:none}
        .vy-ct-btn{padding:8px 10px}
        .vy-compose-main{gap:6px}
        .vy-input-box{padding:4px 6px 4px 10px}
        .vy-send-btn,.vy-mic-main-btn,.vy-quick-emoji-btn{width:38px;height:38px}
        .vy-rec-bar{gap:8px}
        .vy-rec-wave{min-width:40px;max-width:110px}
      }

      .vy-emoji-drawer{position:absolute;bottom:calc(100% + 6px);inset-inline-start:8px;z-index:45;width:min(320px,calc(100% - 16px));background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:10px;box-shadow:0 12px 32px rgba(15,15,40,.22)}
      .vy-emoji-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;max-height:200px;overflow-y:auto}
      .vy-emoji-grid button{font-size:21px;background:transparent;padding:4px;border-radius:9px}
      .vy-emoji-grid button:hover{background:var(--surface2)}

      /* Lightbox */
      .vy-lightbox{position:fixed;inset:0;z-index:160;background:rgba(8,8,18,.92);display:grid;place-items:center;padding:18px}
      .vy-lightbox img{max-width:96vw;max-height:86vh;border-radius:14px;object-fit:contain}
      .vy-lightbox-bar{position:fixed;top:14px;inset-inline-end:14px;display:flex;gap:8px}
      .vy-lightbox-bar button,.vy-lightbox-bar a{background:rgba(255,255,255,.16);color:#fff;padding:9px 14px;border-radius:999px;font-weight:700;font-size:13px}
    `;
    document.head.append(st);
  }

  /* ------------------------------------------------------------------ */
  /* Helpers                                                            */
  /* ------------------------------------------------------------------ */
  function fmtDuration(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function fmtTime(iso) {
    if (!iso) return '';
    try { return new Date(iso).toLocaleTimeString(curLang(), { hour: '2-digit', minute: '2-digit' }); }
    catch { return ''; }
  }
  function fmtDateLabel(iso) {
    if (!iso) return '';
    const d = new Date(iso), now = new Date();
    const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (sameDay(d, now)) return T('today');
    const yest = new Date(now); yest.setDate(now.getDate() - 1);
    if (sameDay(d, yest)) return T('yesterday');
    return d.toLocaleDateString(curLang(), { month: 'short', day: 'numeric', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
  }
  function fmtRelativeShort(iso) {
    if (!iso) return '';
    const diff = Math.max(0, Date.now() - new Date(iso).getTime());
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return T('justNow');
    if (mins < 60) return mins + T('minShort');
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + T('hourShort');
    const days = Math.floor(hrs / 24);
    if (days < 7) return days + T('dayShort');
    return new Date(iso).toLocaleDateString(curLang(), { month: 'short', day: 'numeric' });
  }
  function isOnline(profile) {
    if (!profile || profile.show_activity === false || !profile.last_seen) return false;
    return (Date.now() - new Date(profile.last_seen).getTime()) < 5 * 60 * 1000;
  }
  function statusLabel(profile) {
    if (!profile) return '';
    if (profile.show_activity === false) return '';
    if (!profile.last_seen) return T('offline');
    if (isOnline(profile)) return T('activeNow');
    return T('activeAgo', { t: fmtRelativeShort(profile.last_seen) });
  }
  function fmtBytes(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  function isJumboEmoji(txt) {
    const s = String(txt || '').trim();
    if (!s || s.length > 16) return false;
    if (/[a-zA-Z0-9\u0600-\u06FF]/.test(s)) return false;
    try {
      const seg = typeof Intl !== 'undefined' && Intl.Segmenter
        ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)]
        : [...s];
      return seg.length >= 1 && seg.length <= 3;
    } catch { return false; }
  }
  function linkify(txt) {
    const escaped = esc(txt);
    return escaped.replace(/(https?:\/\/[^\s<]+)/gi, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  }
  function fallbackGlyph(name) {
    if (BR && typeof BR.vyFallbackAvatarContent === 'function') return BR.vyFallbackAvatarContent(name);
    const clean = String(name || '').replace(/^@/, '').trim();
    if (!clean || /^v$/i.test(clean) || /^vybora(\s+(member|user|player|group))?$/i.test(clean) || /^(user|member|caller|unknown)$/i.test(clean)) {
      return '<svg viewBox="0 0 24 24" width="60%" height="60%" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>';
    }
    return esc(clean.slice(0, 1).toUpperCase());
  }
  function avatarNode(url, name, online) {
    const cleanUrl = String(url || '').trim();
    const cleanName = String(name || '').trim();
    const av = cleanUrl
      ? `<div class="avatar" data-vy-fallback="${esc(cleanName)}"><img src="${esc(cleanUrl)}" alt="" loading="lazy" onerror="window.vyOnAvatarError&&window.vyOnAvatarError(this)"></div>`
      : `<div class="avatar">${fallbackGlyph(cleanName)}</div>`;
    return `<div class="vy-av-wrap">${av}${online ? '<span class="vy-online-dot"></span>' : ''}</div>`;
  }
  function msgPreviewText(m) {
    if (!m) return '';
    const t = m.message_type || 'text';
    if (t === 'image') return T('photoLabel');
    if (t === 'video') return T('videoLabel');
    if (t === 'audio') return T('audioLabel');
    if (t === 'file') return (m.file_name || T('fileLabel'));
    if (t === 'stroke') return T('strokeLabel');
    if (t === 'contact') return T('contactLabel');
    if (t === 'sticker' || (m.metadata && m.metadata.sticker)) return T('stickerLabel');
    return String(m.content || m.body || '').slice(0, 60);
  }
  function nicknameFor(uid) {
    if (!uid) return '';
    // 1) My private nickname for this member (per-viewer, RLS-protected).
    const priv = state.privateNicks && state.privateNicks.get(uid);
    if (priv) return priv;
    // 2) The member's OWN nickname (visible to everyone), then legacy fallbacks.
    const m = state.members.find(x => x.user_id === uid);
    if (m && m.nickname) return m.nickname;
    const sNick = state.conv?.settings?.nicknames?.[uid];
    if (sNick) return sNick;
    const local = getConvPrefs(state.convId).nicknames?.[uid];
    return local || '';
  }
  // True when a member has locked their nickname (others cannot change it).
  function nicknameLockedFor(uid) {
    const m = state.members.find(x => x.user_id === uid);
    return !!(m && (m.nickname_locked === true || m.nickname_locked === 'true'));
  }
  // Load the per-viewer nicknames I have assigned in this conversation.
  // RLS guarantees only my own rows are returned. Best-effort (table optional).
  async function loadPrivateNicknames(cid) {
    state.privateNicks.clear();
    const uid = me()?.id;
    if (!cid || !uid) return;
    try {
      const rows = await freshApi(`/rest/v1/vy_conversation_nicknames?conversation_id=eq.${encodeURIComponent(cid)}&setter_user_id=eq.${encodeURIComponent(uid)}&select=target_user_id,nickname`);
      (rows || []).forEach(r => { if (r && r.target_user_id && r.nickname) state.privateNicks.set(r.target_user_id, r.nickname); });
    } catch { /* migration not applied yet — fall back to legacy storage */ }
  }
  function displayNameFor(uid) {
    const nick = nicknameFor(uid);
    if (nick) return nick;
    if (uid === me()?.id) return T('you');
    const p = state.profiles.get(uid);
    return (p && p.full_name) || 'VYBORA User';
  }
  function isGroupConv(c, members) {
    return !!(c?.is_group || (members && members.length > 2));
  }

  /* ------------------------------------------------------------------ */
  /* Profile & Contacts Lookup                                          */
  /* ------------------------------------------------------------------ */
  const PROFILE_TTL = 30000;
  const profileFetchedAt = new Map();
  async function fetchProfiles(ids, force = false) {
    const now = Date.now();
    const clean = [...new Set((ids || []).filter(Boolean))].filter(id => {
      if (force) return true;
      const p = state.profiles.get(id);
      const ts = profileFetchedAt.get(id) || 0;
      return !p || (now - ts) > PROFILE_TTL;
    });
    if (!clean.length) return;
    const q = clean.map(encodeURIComponent).join(',');
    const req = force ? freshApi : api;
    try {
      const rows = await req(`/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url,last_seen,show_activity,is_verified,bio,username`);
      (rows || []).forEach(p => { state.profiles.set(p.id, p); profileFetchedAt.set(p.id, Date.now()); });
    } catch {
      try {
        const rows = await req(`/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url,last_seen,is_verified`);
        (rows || []).forEach(p => { state.profiles.set(p.id, p); profileFetchedAt.set(p.id, Date.now()); });
      } catch {
        try {
          const rows = await req(`/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url`);
          (rows || []).forEach(p => { state.profiles.set(p.id, p); profileFetchedAt.set(p.id, Date.now()); });
        } catch { }
      }
    }
  }

  function openUserProfile(uid) {
    if (!uid || !me()) return;
    if (uid === me().id) {
      if (BR.state) BR.state.viewingProfile = null;
      BR.navigate('profile');
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = '#profile-' + uid;
    anchor.dataset.profileId = uid;
    anchor.style.display = 'none';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  }

  /* ------------------------------------------------------------------ */
  /* Messenger Page Scaffold & Mobile Keyboard Viewport Handling        */
  /* ------------------------------------------------------------------ */
  function ensureScaffold() {
    const page = $('messagesPage');
    if (!page || page.dataset.vyPhase2 === '1') return;
    page.dataset.vyPhase2 = '1';

    const head = page.querySelector('.page-head');
    if (head) {
      head.classList.add('vy-msg-top');
      if (!head.querySelector('.vy-msg-top-actions')) {
        const acts = document.createElement('div');
        acts.className = 'vy-msg-top-actions';
        acts.innerHTML = `
          <button type="button" class="vy-msg-pill-btn secondary" id="vyNewChatBtn">${IC.plus}<span>${esc(T('newChat'))}</span></button>
          <button type="button" class="vy-msg-pill-btn" id="vyNewGroupBtn">${IC.group}<span>${esc(T('newGroup'))}</span></button>
          <button type="button" class="vy-msg-pill-btn secondary" id="vyGlobalMsgSettingsBtn" title="${esc(T('messagingSettings'))}" aria-label="${esc(T('messagingSettings'))}">${svg('settings', 16)}<span class="vy-msg-pill-lbl">${esc(T('messagingSettings'))}</span></button>
        `;
        const ref = $('refreshChats');
        if (ref) acts.append(ref);
        head.append(acts);
        $('vyNewChatBtn').onclick = openNewChatModal;
        $('vyNewGroupBtn').onclick = () => window.VYBORA_CHAT_DETAILS?.openCreateGroup?.();
        const msBtn = $('vyGlobalMsgSettingsBtn');
        if (msBtn) msBtn.onclick = () => {
          const api = window.VYBORA_MESSAGING_SETTINGS || window.VYBORA_MSG_SETTINGS;
          if (api && typeof api.open === 'function') { try { api.open(); return; } catch (e) { console.warn('[vy-msg-settings]', e); } }
          try { BR.toast(T('messagingSettings')); } catch {}
        };
      }
    }

    const listCard = $('chatList')?.parentElement;
    if (listCard && !listCard.id) listCard.id = 'vyChatListCard';
    if (listCard && !$('vyChatSearchInput')) {
      const sbox = document.createElement('div');
      sbox.className = 'vy-chat-search';
      sbox.innerHTML = `${IC.search}<input id="vyChatSearchInput" type="search" placeholder="${esc(T('searchChats'))}">`;
      listCard.insertBefore(sbox, $('chatList'));
      $('vyChatSearchInput').oninput = e => {
        state.chatSearch = e.target.value.trim().toLowerCase();
        renderChatList();
      };
    }

    const view = $('chatView');
    if (view) {
      view.classList.add('vy-chat-room');
      view.innerHTML = `
        <div class="vy-ch-head" id="vyChatHeader">
          <button type="button" class="vy-ch-back" id="vyChatBackBtn" aria-label="${esc(T('back'))}">${IC.back}</button>
          <div class="vy-ch-user" id="vyChatHeadUser">
            <div id="vyChatHeadAv"></div>
            <div class="vy-ch-meta">
              <div class="vy-ch-name" id="chatTitle"></div>
              <div class="vy-ch-status" id="vyChatStatus"></div>
            </div>
          </div>
          <div class="vy-ch-actions">
            <button type="button" class="vy-ch-btn" id="vyCallAudio" title="${esc(T('voiceCall'))}">${IC.phone}</button>
            <button type="button" class="vy-ch-btn" id="vyCallVideo" title="${esc(T('videoCall'))}">${IC.video}</button>
            <button type="button" class="vy-ch-btn" id="vyChatShotBtn" title="${esc(T('screenshot'))}" aria-label="${esc(T('screenshot'))}">${IC.shot}</button>
            <button type="button" class="vy-ch-btn" id="vyChatInfoBtn" title="${esc(T('chatInfo'))}">${IC.info}</button>
          </div>
        </div>
        <div class="vy-msg-wrap">
          <div id="chatMessages" class="messages vy-messages"></div>
          <div id="vyTypingBubble" class="vy-typing-bubble hidden" aria-live="polite"></div>
          <button type="button" class="vy-scroll-down hidden" id="vyScrollDown" title="${esc(T('scrollBottom'))}">${IC.down}</button>
        </div>
        <div id="vyChatBanner" class="vy-banner-bar hidden"></div>
        <div id="vyReplyBanner" class="vy-reply-banner hidden"></div>
        <div class="vy-compose-wrap" id="vyComposeWrap">
          <input type="file" id="vyImgFile" accept="image/*" class="hidden">
          <input type="file" id="vyAnyFile" accept="*/*" class="hidden">
          <input type="file" id="vyCamFallback" accept="image/*,video/*" capture="environment" class="hidden">
          <div class="vy-compose-tools" id="vyComposeTools">
            <button type="button" class="vy-ct-btn" id="vyCamBtn">${IC.camera}<span>${esc(T('camera'))}</span></button>
            <button type="button" class="vy-ct-btn" id="vyImgBtn">${IC.image}<span>${esc(T('photo'))}</span></button>
            <button type="button" class="vy-ct-btn" id="vyFileBtn">${IC.file}<span>${esc(T('file'))}</span></button>
            <button type="button" class="vy-ct-btn" id="vyHandBtn">${IC.pen}<span>${esc(T('handwriting'))}</span></button>
            <button type="button" class="vy-ct-btn" id="recordVoice">${IC.mic}<span>${esc(T('voiceNote'))}</span></button>
          </div>
          <div class="vy-compose-main" id="vyComposeMain">
            <div class="vy-input-box">
              <textarea id="chatInput" rows="1" placeholder="${esc(T('writeMsg'))}" dir="auto"></textarea>
              <button type="button" class="vy-in-icon" id="vyStickerBtn" title="${esc(T('stickers'))}" aria-label="${esc(T('stickers'))}">${SVGI('sticker', 19)}</button>
              <button type="button" class="vy-in-icon" id="vyEmojiBtn" title="${esc(T('emoji'))}">${IC.emoji}</button>
            </div>
            <button type="button" class="vy-quick-emoji-btn" id="vyQuickEmojiBtn" title="${esc(T('emoji'))}" aria-label="${esc(T('emoji'))}">${SVGI('smile', 21)}</button>
            <button type="button" class="vy-mic-main-btn" id="vyMicBtn" title="${esc(T('voiceNote'))}" aria-label="${esc(T('voiceNote'))}">${IC.mic}</button>
            <button type="button" class="vy-send-btn" id="sendMessage" title="${esc(T('send'))}">${IC.send}</button>
          </div>
          <div class="vy-rec-bar hidden" id="vyRecBar">
            <span class="vy-rec-dot"></span>
            <div class="vy-rec-wave" id="vyRecWave" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
            <span class="vy-rec-time" id="vyRecTime">0:00</span>
            <button type="button" class="btn secondary" id="vyRecCancel" style="padding:7px 12px;font-size:12px">${esc(T('cancel'))}</button>
            <button type="button" class="btn" id="vyRecSend" style="padding:7px 14px;font-size:12px">${esc(T('send'))}</button>
          </div>
          <div class="vy-up-bar hidden" id="vyUploadBar">
            <span class="vy-up-name" id="vyUploadName"></span>
            <div class="vy-up-track"><span class="vy-up-fill" id="vyUploadFill"></span></div>
            <span class="vy-up-pct" id="vyUploadPct">0%</span>
          </div>
          <div class="small muted hidden" id="voiceStatus"></div>
        </div>
      `;
      bindRoomEvents();
    }
  }

  function bindViewportKeyboard() {
    if (window._vyChatViewportBound) return;
    window._vyChatViewportBound = true;
    const sync = () => {
      const vv = window.visualViewport;
      const h = vv ? vv.height : window.innerHeight;
      document.documentElement.style.setProperty('--vy-vvh', Math.round(h) + 'px');
      if (document.body.classList.contains('vy-chat-open')) {
        const box = $('chatMessages');
        if (box && (box.scrollHeight - box.scrollTop - box.clientHeight) < 140) {
          box.scrollTop = box.scrollHeight;
        }
      }
    };
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', sync);
      window.visualViewport.addEventListener('scroll', sync);
    }
    window.addEventListener('resize', sync);
    sync();
  }

  function bindRoomEvents() {
    $('vyChatBackBtn').onclick = closeActiveChat;
    $('vyChatHeadUser').onclick = () => {
      if (!state.conv) return;
      if (isGroupConv(state.conv, state.members)) {
        window.VYBORA_CHAT_DETAILS?.open(getDetailsContext());
      } else {
        const other = state.members.find(m => m.user_id !== me()?.id);
        if (other) openUserProfile(other.user_id);
      }
    };
    $('vyCallAudio').onclick = () => window.VYBORA_CHAT?.startCall?.('audio', state.convId);
    $('vyCallVideo').onclick = () => window.VYBORA_CHAT?.startCall?.('video', state.convId);
    $('vyChatShotBtn').onclick = e => openShotMenu(e.currentTarget);
    $('vyChatInfoBtn').onclick = () => window.VYBORA_CHAT_DETAILS?.open(getDetailsContext());

    $('vyImgBtn').onclick = () => $('vyImgFile').click();
    $('vyImgFile').onchange = () => {
      const f = $('vyImgFile').files?.[0]; $('vyImgFile').value = '';
      if (f) sendAttachment(f);
    };
    $('vyFileBtn').onclick = () => $('vyAnyFile').click();
    $('vyAnyFile').onchange = () => {
      const f = $('vyAnyFile').files?.[0]; $('vyAnyFile').value = '';
      if (f) sendAttachment(f);
    };
    $('vyCamBtn').onclick = () => {
      if (window.VYBORA_CAMFILTER && typeof window.VYBORA_CAMFILTER.openStudio === 'function') {
        window.VYBORA_CAMFILTER.openStudio(file => sendAttachment(file), 'image/*,video/*');
      } else {
        $('vyCamFallback').click();
      }
    };
    $('vyCamFallback').onchange = () => {
      const f = $('vyCamFallback').files?.[0]; $('vyCamFallback').value = '';
      if (f) sendAttachment(f);
    };
    $('vyHandBtn').onclick = () => window.VYBORA_CHAT?.openHandwriting?.();
    $('vyEmojiBtn').onclick = toggleEmojiDrawer;
    const stickerBtn = $('vyStickerBtn');
    if (stickerBtn) stickerBtn.onclick = () => {
      const S = window.VYBORA_STICKERS;
      if (!S) { BR.toast(T('stickers')); return; }
      S.open({
        onPick: ({ id }) => {
          try { sendPayload({ message_type: 'sticker', body: id, metadata: { sticker: id } }); }
          catch (e) { BR.toast(e.message || T('sendFailed')); }
        }
      });
    };
    $('vyQuickEmojiBtn').onclick = () => {
      const emoji = getDisplayEmoji(state.convId);
      sendPayload({ message_type: 'text', body: emoji });
    };

    const inp = $('chatInput');
    inp.oninput = () => {
      inp.style.height = 'auto';
      inp.style.height = Math.min(110, inp.scrollHeight) + 'px';
      try { localTyped(); } catch (e) { }
      try { saveDraft(state.convId, inp.value); } catch (e) { }
    };
    inp.onkeydown = e => {
      if (e.key !== 'Enter') return;
      const MS = window.VYBORA_MSG_SETTINGS;
      const wantSend = MS && MS.get ? MS.get('enterToSend') !== false : true;
      if (wantSend && !e.shiftKey) { e.preventDefault(); sendText(); }
      else if (!wantSend && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendText(); }
    };
    $('sendMessage').onclick = sendText;

    $('recordVoice').onclick = startVoiceRecording;
    const vyMicBtn = $('vyMicBtn');
    if (vyMicBtn) vyMicBtn.onclick = startVoiceRecording;
    $('vyRecCancel').onclick = () => stopVoiceRecording(false);
    $('vyRecSend').onclick = () => stopVoiceRecording(true);

    const box = $('chatMessages');
    box.onscroll = () => {
      const distBottom = box.scrollHeight - box.scrollTop - box.clientHeight;
      $('vyScrollDown').classList.toggle('hidden', distBottom < 220);
      if (box.scrollTop <= 48 && state.hasMore && !state.loadingOlder) {
        loadOlderMessages();
      }
    };
    $('vyScrollDown').onclick = () => { box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' }); };
  }

  /* ------------------------------------------------------------------ */
  /* Chat List                                                          */
  /* ------------------------------------------------------------------ */
  async function loadChats() {
    ensureScaffold();
    const box = $('chatList');
    if (!box || !me()) return;
    box.innerHTML = `<div class="empty">${esc(BR.tr('loading'))}</div>`;
    try {
      const memberships = await freshApi(`/rest/v1/conversation_members?user_id=eq.${encodeURIComponent(me().id)}&select=*`);
      if (!memberships || !memberships.length) {
        state.chats = [];
        renderChatList();
        return;
      }
      const myMemMap = new Map(memberships.map(m => [m.conversation_id, m]));
      const ids = memberships.map(m => m.conversation_id).filter(Boolean);

      const [convs, allMems, latestMsgs] = await Promise.all([
        freshApi(`/rest/v1/conversations?id=in.(${ids.map(encodeURIComponent).join(',')})&select=*&order=created_at.desc`),
        freshApi(`/rest/v1/conversation_members?conversation_id=in.(${ids.map(encodeURIComponent).join(',')})&select=*`).catch(() => []),
        freshApi(`/rest/v1/messages?conversation_id=in.(${ids.map(encodeURIComponent).join(',')})&select=id,conversation_id,sender_id,message_type,body,content,file_name,created_at,expires_at&order=created_at.desc&limit=${Math.max(40, ids.length * 3)}`).catch(() => [])
      ]);

      const memberIds = [...new Set((allMems || []).map(x => x.user_id).filter(Boolean))];
      await fetchProfiles(memberIds, true);

      const memByConv = new Map();
      (allMems || []).forEach(m => {
        if (!memByConv.has(m.conversation_id)) memByConv.set(m.conversation_id, []);
        memByConv.get(m.conversation_id).push(m);
      });
      const lastMsgByConv = new Map();
      (latestMsgs || []).forEach(m => {
        if (m.expires_at && new Date(m.expires_at).getTime() <= Date.now()) return;
        if (!lastMsgByConv.has(m.conversation_id)) lastMsgByConv.set(m.conversation_id, m);
      });

      state.chats = (convs || []).map(c => {
        const mems = memByConv.get(c.id) || [];
        const myMem = myMemMap.get(c.id) || null;
        const lastMsg = lastMsgByConv.get(c.id) || null;
        const isStageConv = c.identity_kind === 'stage' || c.identity_kind === 'stage_dm' || !!c.stage_id;
        const stageMeta = c.settings || {};
        const group = !isStageConv && isGroupConv(c, mems);
        const otherMem = !group ? mems.find(x => x.user_id !== me().id) : null;
        const otherProf = otherMem ? state.profiles.get(otherMem.user_id) : null;
        const nick = (otherMem && otherMem.nickname) || c.settings?.nicknames?.[otherMem?.user_id] || getConvPrefs(c.id).nicknames?.[otherMem?.user_id];
        const title = isStageConv
          ? (nick || stageMeta.stage_name || c.title || 'VYBORA Stage')
          : group
            ? (c.title || T('groupChat'))
            : (nick || otherProf?.full_name || c.title || T('messenger'));
        const avatar = isStageConv
          ? (stageMeta.stage_avatar || c.avatar_url || otherProf?.avatar_url || '')
          : group ? (c.avatar_url || '') : (otherProf?.avatar_url || '');
        const lastAt = lastMsg?.created_at || c.last_message_at || c.created_at;
        const lastRead = myMem?.last_read_at || getConvPrefs(c.id).lastReadAt;
        const lastReadTs = lastRead ? new Date(lastRead).getTime() : 0;
        const unread = !!(lastMsg && lastMsg.sender_id !== me().id && (!lastReadTs || new Date(lastMsg.created_at).getTime() > lastReadTs));
        // best-effort unread count from loaded latest messages (real records only; no fake state)
        let unreadCount = 0;
        if (unread) {
          unreadCount = (latestMsgs || []).filter(m => m.conversation_id === c.id && m.sender_id !== me().id && (!m.expires_at || new Date(m.expires_at).getTime() > Date.now()) && (!lastReadTs || new Date(m.created_at).getTime() > lastReadTs)).length || 1;
        }
        const restricted = isRestricted(c.id, myMem);
        const muted = isMuted(c.id, myMem);
        const prefs = getConvPrefs(c.id);
        const pinned = !!(myMem?.is_pinned || prefs.pinned);
        const archived = !!(myMem?.is_archived || prefs.archived);
        const hidden = !!(myMem?.is_hidden || prefs.hidden);
        const unreadMarked = !!prefs.markedUnread;
        const myLastOut = (latestMsgs || []).find(m => m.conversation_id === c.id && m.sender_id === me()?.id) || null;
        const otherReadTs = (mems || []).reduce((mx, m) => {
          if (!m || m.user_id === me()?.id || !m.last_read_at) return mx;
          return Math.max(mx, new Date(m.last_read_at).getTime() || 0);
        }, 0);
        const seenMini = !!(myLastOut && myLastOut.created_at && otherReadTs && new Date(myLastOut.created_at).getTime() <= otherReadTs);
        const _draft = getDraft(c.id);
        return {
          conv: c, mems, myMem, otherProf, group, isStage: isStageConv, identityKind: isStageConv ? (c.identity_kind || 'stage') : (group ? 'group' : 'personal'), title, avatar,
          online: !group && isOnline(otherProf),
          verified: !group && BR.vyIsVerifiedRow?.(otherProf),
          preview: _draft ? (T('draft') + ': ' + _draft) : (restricted ? T('restricted') : (lastMsg ? msgPreviewText(lastMsg) : (c.last_message || ''))),
          lastAt, unread: unread || unreadMarked, unreadCount: unreadMarked && !unreadCount ? 1 : unreadCount,
          muted, restricted, pinned, archived, hidden, seenMini
        };
      }).filter(x => !x.hidden).sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.lastAt || 0) - new Date(a.lastAt || 0);
      });

      renderChatList();
    } catch (e) {
      box.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  function renderChatList() {
    const box = $('chatList');
    if (!box) return;
    const q = state.chatSearch;
    const filter = state.chatFilter || 'all';
    let list = state.chats.filter(x => {
      if (filter === 'archived') return x.archived;
      if (x.archived) return false;
      if (filter === 'unread') return x.unread;
      if (filter === 'pinned') return x.pinned;
      if (filter === 'groups') return x.group;
      return true;
    });
    if (q) list = list.filter(x => x.title.toLowerCase().includes(q) || x.preview.toLowerCase().includes(q));
    if (!list.length) {
      box.innerHTML = `<div class="empty">${esc(T('noChats'))}</div>`;
      if (typeof window.VYBORA_CHAT_SEARCH?.onListRendered === 'function') window.VYBORA_CHAT_SEARCH.onListRendered(box);
      return;
    }
    box.innerHTML = list.map(x => `
      <div class="vy-chat-item ${x.conv.id === state.convId ? 'active' : ''} ${x.unread ? 'unread' : ''}" data-cid="${esc(x.conv.id)}" data-um-kind="${esc(x.identityKind || 'personal')}">
        ${avatarNode(x.avatar, x.title, x.online)}
        <div class="vy-ci-body">
          <div class="vy-ci-row1">
            <span class="vy-ci-name">${x.group ? '<span class="vy-ci-ic" title="' + esc(T('groupChat')) + '" style="margin-inline-end:4px">' + SVGI('group', 14) + '</span>' : ''}${esc(x.title)}${x.isStage ? '<span class="vy-um-stage-pill">STAGE</span>' : ''}${x.verified ? BR.vyBadgeHTML() : ''}</span>
            <span class="vy-ci-time">${esc(fmtRelativeShort(x.lastAt))}</span>
          </div>
          <div class="vy-ci-row2">
            ${(() => {
              const t = typingUsersFor(x.conv.id)[0];
              return t
                ? '<span class="vy-ci-preview typing-now">' + typingDotsHTML() + '<span>' + esc(T('typing')) + '</span></span>'
                : '<span class="vy-ci-preview" dir="auto">' + esc(x.preview || T('noMessages')) + '</span>';
            })()}
            <span class="vy-ci-flags">
              ${(!typingUsersFor(x.conv.id).length && x.seenMini) ? `<span class="vy-seen-mini" title="${esc(T('seenBy'))}">${x.avatar ? '<img src="' + esc(x.avatar) + '" alt="">' : '<span>V</span>'}</span>` : ''}
              ${x.pinned ? '<span class="vy-ci-ic" title="Pinned">' + SVGI('pin', 14) + '</span>' : ''}
              ${x.muted ? '<span class="vy-ci-ic" title="' + esc(T('muted')) + '">' + SVGI('bell-off', 14) + '</span>' : ''}
              ${x.restricted ? '<span class="vy-ci-ic" title="' + esc(T('restricted')) + '">' + SVGI('lock', 14) + '</span>' : ''}
              ${x.unread ? `<span class="vy-unread-badge" aria-label="unread">${x.unreadCount > 99 ? '99+' : (x.unreadCount || 1)}</span>` : ''}
              <button type="button" class="vy-ci-more" data-cid-menu="${esc(x.conv.id)}" aria-label="More" style="border:0;background:none;color:var(--muted);cursor:pointer;padding:2px 5px">${SVGI('more-v', 18)}</button>
            </span>
          </div>
        </div>
      </div>
    `).join('');

    box.querySelectorAll('.vy-chat-item').forEach(row => {
      row.onclick = e => {
        if (e.target.closest('.vy-ci-more')) return;
        const item = state.chats.find(x => x.conv.id === row.dataset.cid);
        openChat(row.dataset.cid, item ? item.title : '');
      };
    });
    if (typeof window.VYBORA_CHAT_SEARCH?.onListRendered === 'function') window.VYBORA_CHAT_SEARCH.onListRendered(box);
  }

  /* ------------------------------------------------------------------ */
  /* Open / Close Conversation                                          */
  /* ------------------------------------------------------------------ */
  const draftKey = cid => 'vybora_draft_' + cid;
  function saveDraft(cid, val) {
    if (!cid) return;
    try { if (val && val.trim()) localStorage.setItem(draftKey(cid), val); else localStorage.removeItem(draftKey(cid)); } catch (e) { }
  }
  function getDraft(cid) { try { return cid ? (localStorage.getItem(draftKey(cid)) || '') : ''; } catch (e) { return ''; } }
  function clearDraft(cid) { try { if (cid) localStorage.removeItem(draftKey(cid)); } catch (e) { } }

  function closeActiveChat() {
    stopLocalTyping();
    stopLiveSync();
    if (state.rec && state.rec.state === 'recording') stopVoiceRecording(false);
    state.convId = null;
    if (BR && BR.state) BR.state.activeChat = null;
    $('chatView')?.classList.add('hidden');
    $('vyChatListCard')?.classList.remove('hidden');
    document.body.classList.remove('vy-chat-open');
    window.VYBORA_CHAT_DETAILS?.close?.();
    loadChats();
  }

  async function openChat(id, titleHint = '', opts = {}) {
    ensureScaffold();
    if (!id || !me()) return;
    stopLiveSync();
    state.convId = id;
    state.replyTo = null;
    state.messages = [];
    state.reactions = new Map();
    state.privateNicks.clear();
    state.oldestCursor = null;
    state.hasMore = false;
    state.unreadAnchorId = null;
    if (BR && BR.state) BR.state.activeChat = id;

    $('chatView')?.classList.remove('hidden');
    if (window.innerWidth <= 760) {
      document.body.classList.add('vy-chat-open');
      $('vyChatListCard')?.classList.add('hidden');
    }
    if (!opts.keepDetails) window.VYBORA_CHAT_DETAILS?.close?.();
    renderReplyBanner();
    // Restore any unsent draft for this conversation.
    {
      const inp = $('chatInput');
      const d = getDraft(id);
      if (inp) {
        inp.value = d || '';
        inp.style.height = 'auto';
        if (d) inp.style.height = Math.min(110, inp.scrollHeight) + 'px';
      }
    }

    const box = $('chatMessages');
    if (box) box.innerHTML = `<div class="empty">${esc(BR.tr('loading'))}</div>`;

    try {
      const [convRows, memRows] = await Promise.all([
        freshApi(`/rest/v1/conversations?id=eq.${encodeURIComponent(id)}&select=*&limit=1`),
        freshApi(`/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(id)}&select=*`)
      ]);
      state.conv = (convRows && convRows[0]) || { id, title: titleHint };
      state.members = memRows || [];
      await fetchProfiles(state.members.map(m => m.user_id), true);
      await loadPrivateNicknames(id);

      // Sync cloud conversation settings into local prefs if present
      if (state.conv.settings && typeof state.conv.settings === 'object') {
        if (state.conv.settings.theme) window.VYBORA_CHAT?.themeSave?.(id, state.conv.settings.theme);
        saveConvPrefsLocal(id, {
          defaultEmoji: state.conv.settings.defaultEmoji || getConvPrefs(id).defaultEmoji,
          appearance: state.conv.settings.appearance || getConvPrefs(id).appearance,
          disappearingTtl: state.conv.settings.disappearingTtl ?? getConvPrefs(id).disappearingTtl,
          nicknames: state.conv.settings.nicknames || getConvPrefs(id).nicknames
        });
      }

      const myMem = state.members.find(m => m.user_id === me().id);
      state.prevLastReadAt = myMem?.last_read_at || getConvPrefs(id).lastReadAt || null;

      await refreshBlockStatus();
      renderChatHeader();
      applyAppearance();
      window.VYBORA_CHAT?.applyChatTheme?.();
      await loadMessages(true);
      startLiveSync(id);
    } catch (e) {
      if (box) box.innerHTML = `<div class="empty">${esc(e.message || T('openChatErr'))}</div>`;
    }
  }

  async function refreshBlockStatus() {
    state.blockedOther = false;
    state.blockedRowId = null;
    if (!state.conv || isGroupConv(state.conv, state.members)) { renderBanner(); return; }
    const other = state.members.find(m => m.user_id !== me()?.id);
    if (!other) { renderBanner(); return; }
    try {
      const rows = await freshApi(`/rest/v1/blocked_users?blocker_id=eq.${encodeURIComponent(me().id)}&blocked_id=eq.${encodeURIComponent(other.user_id)}&select=id&limit=1`);
      if (rows && rows[0]) {
        state.blockedOther = true;
        state.blockedRowId = rows[0].id;
      }
    } catch { }
    renderBanner();
  }

  function renderBanner() {
    const banner = $('vyChatBanner');
    const comp = $('vyComposeMain');
    const tools = $('vyComposeTools');
    if (!banner) return;
    const myMem = state.members.find(m => m.user_id === me()?.id);
    const restricted = isRestricted(state.convId, myMem);

    if (state.blockedOther) {
      banner.classList.remove('hidden');
      banner.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px">${SVGI('block', 15)}${esc(T('blockedBanner'))}</span><button type="button" class="btn secondary" id="vyBannerUnblock" style="padding:5px 11px;font-size:12px">${esc(T('unblock'))}</button>`;
      $('vyBannerUnblock').onclick = async () => {
        try {
          await api(`/rest/v1/blocked_users?id=eq.${encodeURIComponent(state.blockedRowId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
          await refreshBlockStatus();
        } catch (e) { BR.toast(e.message); }
      };
      comp?.classList.add('hidden');
      tools?.classList.add('hidden');
      return;
    }

    comp?.classList.remove('hidden');
    tools?.classList.remove('hidden');

    if (restricted) {
      banner.classList.remove('hidden');
      banner.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px">${SVGI('lock', 15)}${esc(T('restrictedBanner'))}</span><button type="button" class="btn secondary" id="vyBannerUnrestrict" style="padding:5px 11px;font-size:12px">${esc(T('unrestrict'))}</button>`;
      $('vyBannerUnrestrict').onclick = async () => {
        saveConvPrefsLocal(state.convId, { restricted: false });
        try { await resilientWrite('conversation_members', 'PATCH', `?conversation_id=eq.${encodeURIComponent(state.convId)}&user_id=eq.${encodeURIComponent(me().id)}`, { is_restricted: false }, 'return=minimal'); } catch { }
        const m = state.members.find(x => x.user_id === me().id);
        if (m) m.is_restricted = false;
        renderBanner();
      };
      return;
    }

    banner.classList.add('hidden');
  }

  /* ---- live typing indicator (Realtime broadcast, additive to postgres_changes) ---- */
  function typingDotsHTML() { return '<span class="vy-typing-dots"><i></i><i></i><i></i></span>'; }
  function typingUsersFor(convId) {
    if (!convId) return [];
    const now = Date.now();
    return [...state.typingBy.entries()]
      .filter(([uid, v]) => v && v.convId === convId && uid !== me()?.id && (now - v.at) < 5000)
      .map(([uid, v]) => ({ uid, ...v }));
  }
  /* Phoenix broadcast sender shared with the call module. */
  function sendRealtimeBroadcast(convId, event, data) {
    if (!convId) return;
    state.rtSockets.forEach(s => {
      try {
        if (!s.ws || s.ws.readyState !== 1) return;
        s.ws.send(JSON.stringify({
          topic: 'realtime:vy-chat-' + convId,
          event: 'broadcast',
          payload: { event, payload: data },
          ref: String(++s.ref)
        }));
      } catch (e) { }
    });
  }
  window.VYBORA_REALTIME_SEND = sendRealtimeBroadcast;

  function broadcastTyping(on) {
    const conv = state.convId;
    if (!conv || !me()) return;
    sendRealtimeBroadcast(conv, 'vy_typing', { convId: conv, userId: me().id, typing: !!on, avatar: BR.state?.profile?.avatar_url || '' });
  }
  function localTyped() {
    const now = Date.now();
    if (!state.typingSentAt || (now - state.typingSentAt) > 1400) {
      state.typingSentAt = now;
      broadcastTyping(true);
    }
    clearTimeout(state.typingStopTimer);
    state.typingStopTimer = setTimeout(() => { broadcastTyping(false); state.typingSentAt = 0; }, 2800);
  }
  function stopLocalTyping() {
    clearTimeout(state.typingStopTimer);
    if (state.typingSentAt) { broadcastTyping(false); state.typingSentAt = 0; }
  }
  function markTyping(convId, uid, on, avatar) {
    if (!convId || !uid || uid === me()?.id) return;
    if (on) {
      state.typingBy.set(uid, { convId, at: Date.now(), avatar: avatar || '' });
      if (avatar && !state.profiles.has(uid)) state.profiles.set(uid, { avatar_url: avatar, full_name: '' });
    } else state.typingBy.delete(uid);
    renderTypingIndicators();
    renderChatList();
  }
  function renderTypingIndicators() {
    const bubble = $('vyTypingBubble');
    const typing = state.convId ? typingUsersFor(state.convId) : [];
    if (bubble) {
      if (typing.length) {
        const t = typing[0];
        const prof = state.profiles.get(t.uid) || {};
        const av = (t.avatar || prof.avatar_url)
          ? '<img class="vy-ta" src="' + esc(t.avatar || prof.avatar_url) + '" alt="">'
          : '<span class="vy-ta">' + esc(((displayNameFor(t.uid) || 'V').charAt(0) || 'V').toUpperCase()) + '</span>';
        bubble.innerHTML = av + typingDotsHTML() + '<span>' + esc(T('typing')) + '</span>';
        bubble.classList.remove('hidden');
      } else bubble.classList.add('hidden');
    }
    renderChatHeader();
  }

  function renderChatHeader() {
    if (!state.conv) return;
    const group = isGroupConv(state.conv, state.members);
    const otherMem = !group ? state.members.find(m => m.user_id !== me()?.id) : null;
    const otherProf = otherMem ? state.profiles.get(otherMem.user_id) : null;

    const title = group
      ? (state.conv.title || T('groupChat'))
      : (nicknameFor(otherMem?.user_id) || otherProf?.full_name || state.conv.title || T('messenger'));
    const avatar = group ? (state.conv.avatar_url || '') : (otherProf?.avatar_url || '');
    const online = !group && isOnline(otherProf);

    const avEl = $('vyChatHeadAv');
    if (avEl) avEl.innerHTML = avatarNode(avatar, title, online);

    const titleEl = $('chatTitle');
    if (titleEl) {
      const badge = (!group && BR.vyIsVerifiedRow?.(otherProf)) ? BR.vyBadgeHTML() : '';
      titleEl.innerHTML = `<span>${esc(title)}</span>${badge}`;
    }

    const statusEl = $('vyChatStatus');
    const activeTypers = group
      ? typingUsersFor(state.convId).filter(t => state.members.some(m => m.user_id === t.uid))
      : (otherMem ? typingUsersFor(state.convId).filter(t => t.uid === otherMem.user_id) : []);
    if (statusEl && activeTypers.length) {
      statusEl.className = 'vy-ch-status typing-now';
      statusEl.innerHTML = typingDotsHTML() + '<span>' + esc(T('typing')) + '</span>';
    } else if (statusEl) {
      if (group) {
        const activeCount = state.members.filter(m => m.user_id !== me()?.id && isOnline(state.profiles.get(m.user_id))).length;
        statusEl.className = 'vy-ch-status' + (activeCount > 0 ? ' online' : '');
        statusEl.textContent = activeCount > 0
          ? `${T('membersCount', { n: state.members.length })} · ${T('activeMembers', { n: activeCount })}`
          : T('membersCount', { n: state.members.length });
      } else {
        const st = statusLabel(otherProf);
        statusEl.className = 'vy-ch-status' + (online ? ' online' : '');
        statusEl.textContent = st;
      }
    }

    const qBtn = $('vyQuickEmojiBtn');
    if (qBtn) qBtn.textContent = getDisplayEmoji(state.convId);
  }

  const VY_BG_PRESETS = {
    default: '',
    dusk: 'radial-gradient(120% 90% at 12% 0%, rgba(114,87,232,.20), transparent 55%), radial-gradient(120% 90% at 100% 100%, rgba(56,189,248,.16), transparent 60%), var(--bg)',
    ocean: 'linear-gradient(160deg, rgba(14,116,144,.22), rgba(8,47,73,.10)), var(--bg)',
    forest: 'linear-gradient(160deg, rgba(22,101,52,.20), rgba(6,78,59,.10)), var(--bg)',
    rose: 'linear-gradient(160deg, rgba(190,24,93,.18), rgba(131,24,67,.08)), var(--bg)',
    mono: 'linear-gradient(160deg, rgba(120,120,140,.14), rgba(60,60,80,.08)), var(--bg)'
  };
  function applyAppearance() {
    const box = $('chatMessages');
    if (!box) return;
    const convApp = getConvPrefs(state.convId).appearance || {};
    const MS = window.VYBORA_MSG_SETTINGS;
    const g = (MS && MS.get) ? { shape: MS.get('bubbleShape'), density: MS.get('density'), textSize: MS.get('textSize'), background: MS.get('chatBackground') } : {};
    const shape = convApp.shape || g.shape || 'default';
    const density = convApp.density || g.density || 'cozy';
    const textSize = convApp.textSize || g.textSize || 'medium';
    const background = convApp.background || g.background || 'default';
    box.classList.remove('vy-shape-pill', 'vy-shape-classic', 'vy-density-compact', 'vy-size-small', 'vy-size-large');
    if (shape === 'pill') box.classList.add('vy-shape-pill');
    if (shape === 'classic') box.classList.add('vy-shape-classic');
    if (density === 'compact') box.classList.add('vy-density-compact');
    if (textSize === 'small') box.classList.add('vy-size-small');
    if (textSize === 'large') box.classList.add('vy-size-large');
    const bg = VY_BG_PRESETS[background];
    if (bg) box.style.setProperty('--vy-chat-bg', bg);
    else box.style.removeProperty('--vy-chat-bg');
  }

  /* ------------------------------------------------------------------ */
  /* Messages: Load, Pagination, Reactions, Read Receipts               */
  /* ------------------------------------------------------------------ */
  async function fetchMessageBatch(beforeIso = null) {
    const base = `/rest/v1/messages?conversation_id=eq.${encodeURIComponent(state.convId)}&select=*`;
    const filter = beforeIso ? `&created_at=lt.${encodeURIComponent(beforeIso)}` : '';
    const rows = await freshApi(`${base}${filter}&order=created_at.desc&limit=${PAGE_SIZE}`);
    const now = Date.now();
    const valid = (rows || []).filter(m => !m.expires_at || new Date(m.expires_at).getTime() > now);
    valid.reverse();
    return { rows: valid, rawCount: (rows || []).length };
  }

  async function fetchReactionsFor(messageIds) {
    if (!messageIds.length) return;
    try {
      const rows = await freshApi(`/rest/v1/message_reactions?message_id=in.(${messageIds.map(encodeURIComponent).join(',')})&select=message_id,user_id,emoji`);
      const byMsg = new Map();
      (rows || []).forEach(r => {
        if (!byMsg.has(r.message_id)) byMsg.set(r.message_id, []);
        byMsg.get(r.message_id).push(r);
      });
      messageIds.forEach(id => {
        if (byMsg.has(id)) state.reactions.set(id, byMsg.get(id));
      });
    } catch {
      // Fallback to reactions column on message objects if table is absent
      state.messages.forEach(m => {
        if (m.reactions && typeof m.reactions === 'object') {
          const list = [];
          Object.entries(m.reactions).forEach(([uid, emoji]) => {
            if (emoji) list.push({ user_id: uid, emoji });
          });
          if (list.length) state.reactions.set(m.id, list);
        }
      });
    }
  }

  async function loadMessages(scrollToBottom = false) {
    if (!state.convId || !me()) return;
    const { rows, rawCount } = await fetchMessageBatch(null);
    state.messages = rows;
    state.hasMore = rawCount >= PAGE_SIZE;
    state.oldestCursor = rows.length ? rows[0].created_at : null;

    await fetchProfiles(rows.map(m => m.sender_id));
    await fetchReactionsFor(rows.map(m => m.id));

    // Identify unread divider position once when opening
    if (!state.unreadAnchorId && state.prevLastReadAt) {
      const prevTs = new Date(state.prevLastReadAt).getTime();
      const firstUnread = rows.find(m => m.sender_id !== me().id && new Date(m.created_at).getTime() > prevTs);
      if (firstUnread) state.unreadAnchorId = firstUnread.id;
    }

    renderMessagesList(scrollToBottom);
    markConversationRead();
  }

  async function loadOlderMessages() {
    if (!state.convId || !state.hasMore || state.loadingOlder || !state.oldestCursor) return;
    state.loadingOlder = true;
    const box = $('chatMessages');
    const prevHeight = box ? box.scrollHeight : 0;
    const prevTop = box ? box.scrollTop : 0;
    renderMessagesList(false);

    try {
      const { rows, rawCount } = await fetchMessageBatch(state.oldestCursor);
      state.hasMore = rawCount >= PAGE_SIZE;
      if (rows.length) {
        const existingIds = new Set(state.messages.map(m => m.id));
        const fresh = rows.filter(m => !existingIds.has(m.id));
        state.messages = [...fresh, ...state.messages];
        state.oldestCursor = state.messages[0].created_at;
        await fetchProfiles(fresh.map(m => m.sender_id));
        await fetchReactionsFor(fresh.map(m => m.id));
      }
    } catch (e) {
      BR.toast(e.message);
    } finally {
      state.loadingOlder = false;
      renderMessagesList(false);
      if (box) {
        const diff = box.scrollHeight - prevHeight;
        box.scrollTop = prevTop + diff;
      }
    }
  }

  async function markConversationRead() {
    if (!state.convId || !me()) return;
    const nowIso = new Date().toISOString();
    saveConvPrefsLocal(state.convId, { lastReadAt: nowIso });
    const myMem = state.members.find(m => m.user_id === me().id);
    if (myMem) myMem.last_read_at = nowIso;
    try {
      await BR.api('/rest/v1/rpc/vybora_mark_conversation_read', {
        method: 'POST',
        body: JSON.stringify({ p_conversation_id: state.convId })
      });
    } catch (e) {
      // Backward-compatible fallback: membership timestamp only. Message
      // receipts are written by the scoped RPC, never by a relaxed RLS policy.
      try {
        await resilientWrite(
          'conversation_members', 'PATCH',
          `?conversation_id=eq.${encodeURIComponent(state.convId)}&user_id=eq.${encodeURIComponent(me().id)}`,
          { last_read_at: nowIso }, 'return=minimal'
        );
      } catch { }
    }
    state.messages.forEach(m => {
      if (m.sender_id !== me().id && !m.read_at) {
        m.read_at = nowIso;
        if (!m.delivered_at) m.delivered_at = nowIso;
      }
    });
  }

  function otherReadTimestamp() {
    let latest = 0;
    state.members.forEach(m => {
      if (m.user_id !== me()?.id && m.last_read_at) {
        const t = new Date(m.last_read_at).getTime();
        if (t > latest) latest = t;
      }
    });
    return latest;
  }

  // Messenger-style reader avatars: a member's avatar appears only under the
  // latest outgoing message they have actually read (DB-backed timestamps only).
  function buildReaderMap(messages, isGroup) {
    const map = new Map();
    if (!messages || !messages.length || !me()) return map;
    const mineMsgs = messages.filter(m => m && m.sender_id === me().id && m.created_at);
    if (!mineMsgs.length) return map;
    const myId = me().id;

    const readers = [];
    state.members.forEach(mem => {
      if (!mem || !mem.user_id || mem.user_id === myId) return;
      const readTs = mem.last_read_at ? new Date(mem.last_read_at).getTime() : 0;
      if (!readTs) return;
      const prof = state.profiles.get(mem.user_id) || {};
      readers.push({
        id: mem.user_id,
        name: displayNameFor(mem.user_id),
        avatar: prof.avatar_url || '',
        readTs
      });
    });

    // 1:1 fallback when member timestamps are unavailable but message.read_at is.
    if (!readers.length && !isGroup) {
      const other = state.members.find(mem => mem && mem.user_id && mem.user_id !== myId);
      const lastReadMine = [...mineMsgs].reverse().find(m => !!m.read_at);
      if (other && lastReadMine) {
        const prof = state.profiles.get(other.user_id) || {};
        map.set(lastReadMine.id, [{
          id: other.user_id,
          name: displayNameFor(other.user_id),
          avatar: prof.avatar_url || ''
        }]);
      }
      return map;
    }

    readers.forEach(r => {
      let last = null;
      mineMsgs.forEach(m => {
        const ts = new Date(m.created_at).getTime();
        if (ts && ts <= r.readTs) last = m;
      });
      if (!last) return;
      const arr = map.get(last.id) || [];
      if (!arr.some(x => x.id === r.id)) arr.push({ id: r.id, name: r.name, avatar: r.avatar });
      map.set(last.id, arr);
    });

    return map;
  }

  function renderReaderAvatars(readers) {
    if (!readers || !readers.length) return '';
    const items = readers.slice(0, 4).map(r => {
      const initial = esc(((r.name || 'V').trim().charAt(0) || 'V').toUpperCase());
      if (r.avatar) {
        return `<span class="vy-read-av" title="${esc(r.name || '')}"><img src="${esc(r.avatar)}" alt="" loading="lazy" onerror="this.style.display='none';var n=this.nextElementSibling;if(n)n.style.display='grid'"><span class="vy-read-av-fb">${initial}</span></span>`;
      }
      return `<span class="vy-read-av" title="${esc(r.name || '')}"><span class="vy-read-av-fb" style="display:grid">${initial}</span></span>`;
    }).join('');
    return `<span class="vy-read-avatars" aria-label="Seen by">${items}</span>`;
  }

  function renderBubbleContent(m) {
    const type = m.message_type || 'text';
    const text = m.content || m.body || '';
    const meta = (m.metadata && typeof m.metadata === 'object') ? m.metadata : {};

    if (type === 'image' || (!type && m.media_url && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(m.media_url))) {
      return `<img class="vy-msg-img" src="${esc(m.media_url)}" alt="" loading="lazy" data-lightbox="${esc(m.media_url)}">${text ? `<div class="vy-msg-cap" dir="auto">${linkify(text)}</div>` : ''}`;
    }
    if (type === 'video' || (type !== 'audio' && m.media_url && /\.(mp4|m4v|mov|webm|ogv)(\?|$)/i.test(m.media_url))) {
      return `<video class="vy-msg-video" src="${esc(m.media_url)}" controls playsinline preload="metadata"></video>${text ? `<div class="vy-msg-cap" dir="auto">${linkify(text)}</div>` : ''}`;
    }
    if (type === 'audio' || (m.media_url && /\.(webm|ogg|mp3|m4a|wav)(\?|$)/i.test(m.media_url))) {
      return `<div class="vy-voice-card" data-audio-src="${esc(m.media_url)}">
        <button type="button" class="vy-voice-play" aria-label="Play">${SVGI('play', 15)}</button>
        <div class="vy-voice-track">
          <div class="vy-voice-bar"><div class="vy-voice-fill"></div></div>
          <div class="vy-voice-time"><span class="vy-vt-cur">0:00</span><span class="vy-vt-dur">${meta.duration ? fmtDuration(meta.duration) : SVGI('mic', 13)}</span></div>
        </div>
      </div>`;
    }
    if (type === 'file') {
      const name = m.file_name || meta.file_name || text || 'Attachment';
      const size = fmtBytes(m.file_size || meta.file_size);
      return `<a class="vy-file-card" href="${esc(m.media_url)}" target="_blank" rel="noopener noreferrer" download="${esc(name)}">
        <span class="vy-file-ic">${IC.doc}</span>
        <span class="vy-file-info">
          <div class="vy-file-name">${esc(name)}</div>
          <div class="vy-file-size">${esc(size || T('download'))}</div>
        </span>
      </a>`;
    }
    if (type === 'stroke' || (m.body && /"strokes"/.test(String(m.body)))) {
      return window.VYBORA_CHAT?.strokeSVG?.(m.body || m.content) || esc(T('strokeLabel'));
    }
    if (type === 'contact') {
      let c = meta.contact;
      if (!c) { try { c = JSON.parse(text); } catch { c = {}; } }
      return `<div class="vy-contact-card">
        <div class="vy-contact-head">
          ${avatarNode(c.avatar_url, c.full_name || 'User', false)}
          <div><b>${esc(c.full_name || 'VYBORA User')}</b><div class="small" style="opacity:.75">${esc(T('contactLabel'))}</div></div>
        </div>
        <div class="vy-contact-acts">
          <button type="button" data-cprof="${esc(c.id)}">${esc(T('viewProfile'))}</button>
          <button type="button" data-cmsg="${esc(c.id)}" data-cname="${esc(c.full_name || '')}">${esc(T('messageBtn'))}</button>
        </div>
      </div>`;
    }
    if (type === 'sticker' || (meta.sticker && !m.media_url)) {
      const sid = meta.sticker || text;
      const svg = window.VYBORA_STICKERS?.svgFor?.(sid, curLang()) || '';
      if (svg) return `<div class="vy-sticker-msg" dir="auto">${svg}</div>`;
      return `<div class="vy-sticker-msg vy-sticker-missing">${esc(T('stickerLabel'))}</div>`;
    }
    return linkify(text);
  }

  function renderReplyQuoteHTML(m) {
    const rid = m.reply_to_id || (m.metadata && m.metadata.reply_to && m.metadata.reply_to.id);
    if (!rid && !(m.metadata && m.metadata.reply_to)) return '';
    const refMsg = state.messages.find(x => x.id === rid);
    const snap = m.metadata && m.metadata.reply_to;
    const senderId = refMsg ? refMsg.sender_id : snap?.sender_id;
    const senderName = senderId ? displayNameFor(senderId) : (snap?.sender_name || '');
    const snippet = refMsg ? msgPreviewText(refMsg) : (snap?.snippet || '');
    if (!senderName && !snippet) return '';
    return `<div class="vy-reply-box" data-jump="${esc(rid || '')}"><b>${esc(senderName)}</b><span>${esc(snippet)}</span></div>`;
  }

  function renderReactionsHTML(msgId) {
    const list = state.reactions.get(msgId) || [];
    if (!list.length) return '';
    const counts = new Map();
    const mine = new Set();
    list.forEach(r => {
      counts.set(r.emoji, (counts.get(r.emoji) || 0) + 1);
      if (r.user_id === me()?.id) mine.add(r.emoji);
    });
    return `<div class="vy-react-pills">${[...counts.entries()].map(([em, n]) => {
      const ico = window.VYBORA_REACTIONS?.normalizeKey(em)
        ? window.VYBORA_REACTIONS.renderIcon(em, 'sm')
        : esc(em);
      return `<button type="button" class="vy-react-pill ${mine.has(em) ? 'mine' : ''}" data-react-toggle="${esc(msgId)}" data-emoji="${esc(em)}">${ico}${n > 1 ? ' <span>' + n + '</span>' : ''}</button>`;
    }).join('')}</div>`;
  }

  function renderMessagesList(scrollToBottom = false) {
    const box = $('chatMessages');
    if (!box) return;
    const wasAtBottom = (box.scrollHeight - box.scrollTop - box.clientHeight) < 90;
    const group = isGroupConv(state.conv, state.members);
    const otherReadTs = otherReadTimestamp();
    state._readerMap = buildReaderMap(state.messages, group);
    const lastMineIdx = (() => {
      for (let i = state.messages.length - 1; i >= 0; i--) {
        if (state.messages[i].sender_id === me()?.id) return i;
      }
      return -1;
    })();

    const parts = [];
    if (state.hasMore) {
      parts.push(`<div class="vy-older-bar"><button type="button" class="vy-older-btn" id="vyLoadOlderBtn">${esc(state.loadingOlder ? T('loadingOlder') : T('loadOlder'))}</button></div>`);
    }

    if (!state.messages.length) {
      parts.push(`<div class="empty">${esc(T('noMessages'))}</div>`);
    } else {
      let lastDate = '';
      state.messages.forEach((m, idx) => {
        const dLabel = fmtDateLabel(m.created_at);
        if (dLabel && dLabel !== lastDate) {
          lastDate = dLabel;
          parts.push(`<div class="vy-date-sep">${esc(dLabel)}</div>`);
        }
        if (state.unreadAnchorId && m.id === state.unreadAnchorId) {
          parts.push(`<div class="vy-unread-sep" id="vyUnreadDivider">${esc(T('unreadDivider'))}</div>`);
        }
        if (m.message_type === 'system') {
          parts.push(`<div class="vy-sys-msg">${esc(m.body || m.content || '')}</div>`);
          return;
        }

        const mine = m.sender_id === me()?.id;
        const prev = state.messages[idx - 1];
        const next = state.messages[idx + 1];
        const samePrev = prev && prev.message_type !== 'system' && prev.sender_id === m.sender_id && (new Date(m.created_at) - new Date(prev.created_at) < 180000);
        const sameNext = next && next.message_type !== 'system' && next.sender_id === m.sender_id && (new Date(next.created_at) - new Date(m.created_at) < 180000);

        // Deleted-for-everyone tombstone: real server state (is_deleted), never
        // simulated. Body/media are blanked server-side; we only show the marker.
        if (m.is_deleted) {
          parts.push(`
            <div class="vy-mrow vy-mrow-deleted ${mine ? 'mine' : ''} ${samePrev ? 'grouped-mid' : 'new-group'}" data-mid="${esc(m.id)}">
              ${!mine ? `<div class="vy-mrow-av"></div>` : ''}
              <div class="vy-mrow-col">
                <div class="vy-bub-shell">
                  <div class="vy-bubble vy-bubble-deleted" dir="auto"><span class="vy-del-ic">${SVGI('trash', 13)}</span> ${esc(T('msgDeleted'))}</div>
                </div>
                <div class="vy-msg-meta"><span>${esc(fmtTime(m.created_at))}</span></div>
              </div>
            </div>`);
          return;
        }

        const prof = state.profiles.get(m.sender_id);
        const sName = displayNameFor(m.sender_id);
        const text = m.content || m.body || '';
        const isStickerMsg = m.message_type === 'sticker' || !!(m.metadata && m.metadata.sticker);
        const jumbo = isStickerMsg || ((m.message_type === 'text' || !m.message_type) && isJumboEmoji(text));

        // Read / delivered / sent state on outgoing messages. Only real DB-backed
        // timestamps are used; we never simulate delivery or read receipts.
        let tickHtml = '';
        let readerHtml = '';
        if (mine) {
          const msgTs = new Date(m.created_at).getTime();
          const isRead = !!m.read_at || (otherReadTs > 0 && otherReadTs >= msgTs);
          const isDelivered = isRead || !!m.delivered_at;
          if (isRead) {
            tickHtml = `<span class="vy-tick seen" title="${esc(T('seen'))}" aria-label="${esc(T('seen'))}">${SVGI('check-double', 13)}</span>`;
            const readers = (state._readerMap && state._readerMap.get(m.id)) || [];
            if (readers.length) readerHtml = renderReaderAvatars(readers);
          } else if (isDelivered) {
            tickHtml = `<span class="vy-tick delivered" title="${esc(T('delivered'))}" aria-label="${esc(T('delivered'))}">${SVGI('check-double', 13)}</span>`;
          } else {
            tickHtml = `<span class="vy-tick sent" title="${esc(T('sent'))}" aria-label="${esc(T('sent'))}">${SVGI('check', 13)}</span>`;
          }
        }

        const showMeta = !sameNext || idx === lastMineIdx;
        const canCopy = (m.message_type === 'text' || !m.message_type) && text;

        parts.push(`
          <div class="vy-mrow ${mine ? 'mine' : ''} ${samePrev ? 'grouped-mid' : 'new-group'}" data-mid="${esc(m.id)}">
            ${!mine ? `<div class="vy-mrow-av">${!sameNext ? avatarNode(prof?.avatar_url, sName, false) : ''}</div>` : ''}
            <div class="vy-mrow-col">
              ${!mine && group && !samePrev ? `<div class="vy-sender-lbl">${esc(sName)}</div>` : ''}
              <div class="vy-bub-shell">
                <div class="vy-bubble ${jumbo ? 'jumbo' : ''}" dir="auto">
                  ${renderReplyQuoteHTML(m)}
                  ${renderBubbleContent(m)}
                </div>
                <div class="vy-msg-acts">
                  <button type="button" class="vy-msg-act" data-act="react" data-mid="${esc(m.id)}" title="${esc(T('react'))}" aria-label="${esc(T('react'))}">${SVGI('heart', 15) || IC.emoji}</button>
                  <button type="button" class="vy-msg-act" data-act="reply" data-mid="${esc(m.id)}" title="${esc(T('reply'))}" aria-label="${esc(T('reply'))}">${IC.reply}</button>
                  ${canCopy ? `<button type="button" class="vy-msg-act" data-act="copy" data-mid="${esc(m.id)}" title="${esc(T('copy'))}" aria-label="${esc(T('copy'))}">${SVGI('copy', 15) || '📋'}</button>` : ''}
                  ${mine ? `<button type="button" class="vy-msg-act" data-act="del" data-mid="${esc(m.id)}" title="${esc(T('deleteMsg'))}" aria-label="${esc(T('deleteMsg'))}">${IC.trash}</button>` : ''}
                </div>
              </div>
              ${renderReactionsHTML(m.id)}
              ${showMeta ? `<div class="vy-msg-meta">${m.is_edited ? `<span class="vy-edited-lbl">${esc(T('edited'))}</span>` : ''}<span>${esc(fmtTime(m.created_at))}</span>${tickHtml}</div>` : ''}
              ${readerHtml ? `<div class="vy-read-row">${readerHtml}</div>` : ''}
            </div>
          </div>
        `);
      });
    }

    box.innerHTML = parts.join('');
    wireRenderedMessages(box);

    if (scrollToBottom) {
      const unread = $('vyUnreadDivider');
      if (unread && state.unreadAnchorId) {
        unread.scrollIntoView({ behavior: 'smooth', block: 'center' });
        state.unreadAnchorId = null;
      } else {
        box.scrollTop = box.scrollHeight;
      }
    } else if (wasAtBottom) {
      box.scrollTop = box.scrollHeight;
    }
  }

  function wireRenderedMessages(box) {
    const olderBtn = $('vyLoadOlderBtn');
    if (olderBtn) olderBtn.onclick = loadOlderMessages;

    box.querySelectorAll('[data-lightbox]').forEach(img => {
      img.onclick = () => openLightbox(img.dataset.lightbox);
    });
    box.querySelectorAll('[data-jump]').forEach(el => {
      el.onclick = () => {
        const target = box.querySelector(`.vy-mrow[data-mid="${CSS.escape(el.dataset.jump)}"]`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.classList.remove('vy-msg-highlight');
          void target.offsetWidth;
          target.classList.add('vy-msg-highlight');
        }
      };
    });
    box.querySelectorAll('[data-act]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        const mid = btn.dataset.mid;
        const msg = state.messages.find(m => m.id === mid);
        if (!msg) return;
        const act = btn.dataset.act;
        if (act === 'reply') {
          state.replyTo = msg;
          renderReplyBanner();
          $('chatInput')?.focus();
        } else if (act === 'react') {
          openReactionPicker(btn, mid);
        } else if (act === 'copy') {
          navigator.clipboard?.writeText(msg.content || msg.body || '');
          BR.toast(T('copied'));
        } else if (act === 'del') {
          deleteMessage(mid);
        }
      };
    });
    box.querySelectorAll('[data-react-toggle]').forEach(pill => {
      pill.onclick = () => toggleReaction(pill.dataset.reactToggle, pill.dataset.emoji);
    });
    box.querySelectorAll('[data-cprof]').forEach(b => {
      b.onclick = () => openUserProfile(b.dataset.cprof);
    });
    box.querySelectorAll('[data-cmsg]').forEach(b => {
      b.onclick = () => startDirectMessage(b.dataset.cmsg, b.dataset.cname);
    });
    box.querySelectorAll('.vy-voice-card').forEach(card => wireVoiceCard(card));
    wireHooks.forEach(fn => { try { fn(box); } catch (e) { console.warn('vy-chat hook', e); } });
  }

  function wireVoiceCard(card) {
    const src = card.dataset.audioSrc;
    const playBtn = card.querySelector('.vy-voice-play');
    const fill = card.querySelector('.vy-voice-fill');
    const bar = card.querySelector('.vy-voice-bar');
    const curEl = card.querySelector('.vy-vt-cur');
    const durEl = card.querySelector('.vy-vt-dur');
    let audio = null;

    const ensureAudio = () => {
      if (audio) return audio;
      audio = new Audio(src);
      state.audioEls.add(audio);
      audio.onloadedmetadata = () => { if (Number.isFinite(audio.duration)) durEl.textContent = fmtDuration(audio.duration); };
      audio.ontimeupdate = () => {
        curEl.textContent = fmtDuration(audio.currentTime);
        if (audio.duration) fill.style.width = ((audio.currentTime / audio.duration) * 100) + '%';
      };
      audio.onended = () => { playBtn.innerHTML = SVGI('play', 15); fill.style.width = '0%'; curEl.textContent = '0:00'; };
      return audio;
    };

    playBtn.onclick = () => {
      const a = ensureAudio();
      if (a.paused) {
        state.audioEls.forEach(x => { if (x !== a) { try { x.pause(); } catch { } } });
        a.play().then(() => { playBtn.innerHTML = SVGI('pause', 15); }).catch(() => { });
      } else {
        a.pause();
        playBtn.innerHTML = SVGI('play', 15);
      }
    };
    bar.onclick = e => {
      const a = ensureAudio();
      if (!a.duration) return;
      const r = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      a.currentTime = ratio * a.duration;
    };
  }

  /* ------------------------------------------------------------------ */
  /* High-resolution chat screenshots (self-contained canvas renderer)   */
  /* ------------------------------------------------------------------ */
  function wrapText(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const out = [];
    let line = '';
    words.forEach(w => {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && line) { out.push(line); line = w; }
      else line = test;
    });
    if (line) out.push(line);
    return out.length ? out : [''];
  }
  function loadImageSafe(url) {
    return new Promise(resolve => {
      let done = false;
      const finish = v => { if (!done) { done = true; resolve(v); } };
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => finish(img);
      img.onerror = () => finish(null);
      img.src = url;
      setTimeout(() => finish(null), 5000);
    });
  }
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
  async function makeScreenshotCanvas(list, title) {
    const W = 1080, SCALE = 2, PAD = 48, HEAD = 132, FOOT = 74, LINE = 38, BUBBLE_W = 760;
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = '500 27px system-ui, -apple-system, Segoe UI, Tahoma, sans-serif';

    const imageUrls = [...new Set(list.filter(m => m.message_type === 'image' && m.media_url).map(m => m.media_url))];
    const loaded = await Promise.all(imageUrls.map(loadImageSafe));
    const byUrl = new Map(imageUrls.map((u, i) => [u, loaded[i]]));

    const items = list.map(m => {
      const text = String(m.content || m.body || '');
      const lines = wrapText(measure, text, BUBBLE_W - 56);
      const img = byUrl.get(m.media_url) || null;
      const mediaH = img ? Math.min(320, Math.round(320 * img.height / Math.max(1, img.width))) : 0;
      const bubbleH = 30 + lines.length * LINE + (img ? mediaH + 18 : 0) + 24;
      return { m, lines, img, mediaH, bubbleH, h: bubbleH + 58 };
    });
    const H = HEAD + PAD + items.reduce((a, b) => a + b.h, 0) + FOOT;
    const canvas = document.createElement('canvas');
    canvas.width = W * SCALE;
    canvas.height = H * SCALE;
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.textBaseline = 'top';

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#f6f4ff'); bg.addColorStop(1, '#e9e5fb');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const head = ctx.createLinearGradient(0, 0, W, HEAD);
    head.addColorStop(0, '#6d4ee6'); head.addColorStop(1, '#3b2b7a');
    ctx.fillStyle = head; ctx.fillRect(0, 0, W, HEAD);
    ctx.fillStyle = '#fff';
    ctx.font = '800 36px system-ui, -apple-system, Segoe UI, Tahoma, sans-serif';
    ctx.fillText(String(title || T('messenger')).slice(0, 42), PAD, 38);
    ctx.font = '500 21px system-ui, -apple-system, Segoe UI, Tahoma, sans-serif';
    ctx.globalAlpha = .82;
    ctx.fillText('VYBORA · ' + new Date().toLocaleString(), PAD, 88);
    ctx.globalAlpha = 1;

    let y = HEAD + PAD;
    items.forEach(it => {
      const m = it.m;
      const mine = m.sender_id === me()?.id;
      ctx.font = '700 19px system-ui, -apple-system, Segoe UI, Tahoma, sans-serif';
      ctx.fillStyle = '#5a5570';
      ctx.textAlign = mine ? 'right' : 'left';
      const when = m.created_at ? new Date(m.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
      ctx.fillText(displayNameFor(m.sender_id) + '   ·   ' + when, mine ? W - PAD : PAD, y);
      y += 34;

      const bx = mine ? W - PAD - BUBBLE_W : PAD;
      ctx.fillStyle = mine ? '#7257e8' : '#ffffff';
      roundRect(ctx, bx, y, BUBBLE_W, it.bubbleH, 22); ctx.fill();
      if (!mine) { ctx.strokeStyle = '#d9d3ee'; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.textAlign = 'left';
      ctx.font = '500 27px system-ui, -apple-system, Segoe UI, Tahoma, sans-serif';
      ctx.fillStyle = mine ? '#ffffff' : '#222036';
      let ty = y + 26;
      it.lines.forEach(line => { ctx.fillText(line, bx + 28, ty); ty += LINE; });
      if (it.img) {
        const iw = BUBBLE_W - 56;
        const ih = Math.min(320, Math.round(320 * it.img.height / Math.max(1, it.img.width)));
        try {
          ctx.save();
          roundRect(ctx, bx + 28, ty + 6, iw, ih, 14); ctx.clip();
          ctx.drawImage(it.img, bx + 28, ty + 6, iw, ih);
          ctx.restore();
        } catch (e) { }
      } else if (m.media_url && m.message_type !== 'text') {
        ctx.font = '600 22px system-ui, sans-serif';
        ctx.fillStyle = mine ? '#e9e2ff' : '#6d6686';
        ctx.fillText(String(m.file_name || m.message_type), bx + 28, ty + 8);
      }
      y += it.bubbleH + 24;
    });

    ctx.fillStyle = '#7b7593';
    ctx.font = '600 20px system-ui, -apple-system, Segoe UI, Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦ VYBORA', W / 2, H - 44);
    return canvas;
  }

  // Screenshot / export menu: capture only what is on screen, or the whole history.
  let shotMenuEl = null;
  function openShotMenu(anchorEl) {
    closeShotMenu();
    const menu = document.createElement('div');
    menu.className = 'vy-shot-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = `
      <button type="button" role="menuitem" data-shot="visible"><span class="vy-cm-ico">${IC.shot}</span><span>${esc(T('shotVisible'))}</span></button>
      <button type="button" role="menuitem" data-shot="entire"><span class="vy-cm-ico">${IC.doc}</span><span>${esc(T('shotEntireLbl'))}</span></button>`;
    document.body.appendChild(menu);
    shotMenuEl = menu;
    const r = anchorEl.getBoundingClientRect();
    const mw = 250, mh = 96;
    let left = Math.min(window.innerWidth - mw - 10, r.left - mw + r.width);
    if (left < 10) left = 10;
    const top = Math.min(window.innerHeight - mh - 10, r.bottom + 6);
    menu.style.left = left + 'px';
    menu.style.top = Math.max(10, top) + 'px';
    menu.querySelectorAll('[data-shot]').forEach(b => {
      b.onclick = () => { closeShotMenu(); openScreenshot(b.dataset.shot); };
    });
    setTimeout(() => document.addEventListener('click', onShotMenuOutside, { once: true }), 0);
  }
  function onShotMenuOutside(e) { if (shotMenuEl && !shotMenuEl.contains(e.target)) closeShotMenu(); }
  function closeShotMenu() { if (shotMenuEl) { shotMenuEl.remove(); shotMenuEl = null; } }

  // Messages actually visible in the conversation viewport right now (for the
  // "capture visible screen" option). Uses rendered rows, not the OS screen.
  function visibleMessages() {
    const box = $('chatMessages');
    if (!box) return [...(state.messages || [])];
    const boxRect = box.getBoundingClientRect();
    const rows = [...box.querySelectorAll('.vy-mrow[data-mid]')];
    if (!rows.length) return [...(state.messages || [])];
    const ids = rows.filter(r => {
      const rr = r.getBoundingClientRect();
      return rr.bottom > boxRect.top + 2 && rr.top < boxRect.bottom - 2;
    }).map(r => r.dataset.mid);
    if (!ids.length) return [...(state.messages || [])].slice(-12);
    const set = new Set(ids);
    return (state.messages || []).filter(m => set.has(m.id));
  }

  // Load the full conversation history (paginated) for the "entire" export.
  // Bounded so very long threads cannot freeze the browser; each page yields to
  // the event loop before the next fetch.
  async function loadEntireHistory(maxPages = 40) {
    let pages = 0;
    while (state.hasMore && pages < maxPages) {
      pages++;
      await loadOlderMessages();
      await new Promise(r => setTimeout(r, 0));
    }
    return [...(state.messages || [])];
  }

  async function openScreenshot(mode) {
    if (!state.convId) { BR.toast(T('shotFailed')); return; }
    if (mode === 'full') mode = 'entire';
    let list;
    if (mode === 'selected') {
      const sel = window.VYBORA_MSG_INTERACTIONS?.selectedIds?.() || [];
      if (!sel.length) { BR.toast(T('noSelectionForShot')); return; }
      list = (state.messages || []).filter(m => sel.includes(m.id));
    } else if (mode === 'visible') {
      list = visibleMessages();
    } else {
      list = [...(state.messages || [])];
    }
    if (!list.length) { BR.toast(T('shotFailed')); return; }
    if (mode === 'entire' && state.hasMore) {
      BR.toast(T('loadingAll'));
      try { list = await loadEntireHistory(); } catch { }
    }
    const titleTxt = mode === 'selected' ? T('shotSelected') : mode === 'visible' ? T('shotVisible') : T('shotEntireLbl');
    try {
      BR.modal(`<div class="modal-head"><h3>${esc(titleTxt)}</h3><button class="iconbtn" onclick="closeModal()" aria-label="close">${SVGI('close', 18)}</button></div>
        <div style="display:grid;place-items:center;gap:12px">
          <div id="vyShotLoading" class="small muted">${esc(T('shotReady'))}…</div>
          <img id="vyShotPreview" alt="VYBORA screenshot" style="display:none;max-width:100%;max-height:56vh;border-radius:12px;border:1px solid var(--line)">
        </div>
        <div class="modal-actions" id="vyShotActions" style="display:none">
          <button class="btn secondary" id="vyShotSave">${esc(T('saveImage'))}</button>
          <button class="btn" id="vyShotSend">${esc(T('sendAsImage'))}</button>
        </div>`);
      const title = state.conv?.title || (state.members.length ? displayNameFor(state.members.find(m => m.user_id !== me()?.id)?.user_id) : '') || T('messenger');
      const canvas = await makeScreenshotCanvas(list, title);
      const dataUrl = canvas.toDataURL('image/png');
      const loading = $('vyShotLoading'); if (loading) loading.remove();
      const prev = $('vyShotPreview');
      if (prev) { prev.src = dataUrl; prev.style.display = 'block'; }
      const actions = $('vyShotActions'); if (actions) actions.style.display = 'flex';
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      $('vyShotSave').onclick = () => {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = 'vybora-chat-' + Date.now() + '.png';
        a.click();
        BR.toast(T('shotReady'));
      };
      $('vyShotSend').onclick = async () => {
        if (!blob) return;
        try {
          BR.toast(T('uploading'));
          const file = new File([blob], 'vybora-chat.png', { type: 'image/png' });
          const url = await BR.uploadMedia(file, 'chat');
          await sendPayload({ message_type: 'image', body: '', media_url: url, mime_type: 'image/png', file_name: 'vybora-chat.png' });
          BR.closeModal();
          BR.toast(T('sent'));
        } catch (e) { BR.toast(e.message || T('shotFailed')); }
      };
    } catch (e) {
      BR.toast(e.message || T('shotFailed'));
    }
  }

  function openLightbox(url) {
    const lb = document.createElement('div');
    lb.className = 'vy-lightbox';
    lb.innerHTML = `
      <div class="vy-lightbox-bar">
        <a href="${esc(url)}" download target="_blank" rel="noopener">${esc(T('download'))}</a>
        <button type="button" id="vyLbClose" aria-label="close">${SVGI('close', 18)}</button>
      </div>
      <img src="${esc(url)}" alt="">
    `;
    lb.onclick = e => { if (e.target === lb || e.target.id === 'vyLbClose') lb.remove(); };
    document.body.append(lb);
  }

  /* ------------------------------------------------------------------ */
  /* Reactions & Replies & Delete                                       */
  /* ------------------------------------------------------------------ */
  function openReactionPicker(anchor, msgId) {
    document.querySelectorAll('.vy-react-picker').forEach(x => x.remove());
    const def = getDisplayEmoji(state.convId);
    const list = [...new Set(['❤️', '😂', '😮', '😢', '😡', '👍', def])].slice(0, 7);
    const pop = document.createElement('div');
    pop.className = 'vy-react-picker';
    pop.innerHTML = list.map(em => {
      const ico = window.VYBORA_REACTIONS?.normalizeKey(em)
        ? window.VYBORA_REACTIONS.renderIcon(em, 'sm')
        : esc(em);
      return `<button type="button" data-e="${em}" aria-label="${esc(em)}">${ico}</button>`;
    }).join('');
    document.body.append(pop);

    const r = anchor.getBoundingClientRect();
    const pw = pop.offsetWidth || 260;
    const ph = pop.offsetHeight || 48;
    const left = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left + r.width / 2 - pw / 2));
    const above = r.top - ph - 8;
    const below = r.bottom + 8;
    const top = above >= 8 ? above : Math.min(window.innerHeight - ph - 8, below);
    pop.style.left = left + 'px';
    pop.style.top = Math.max(8, top) + 'px';

    pop.querySelectorAll('button').forEach(b => b.onclick = () => {
      window.VYBORA_REACTIONS?.burst(anchor, b.dataset.e);
      pop.remove();
      toggleReaction(msgId, b.dataset.e);
    });
    setTimeout(() => {
      document.addEventListener('click', function outside(ev) {
        if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('click', outside); }
      });
    }, 0);
  }

  async function toggleReaction(msgId, emoji) {
    if (!me()) return;
    const uid = me().id;
    const cur = state.reactions.get(msgId) || [];
    const existing = cur.find(r => r.user_id === uid);
    const removeOnly = existing && existing.emoji === emoji;

    // Optimistic update
    const next = cur.filter(r => r.user_id !== uid);
    if (!removeOnly) next.push({ user_id: uid, emoji });
    state.reactions.set(msgId, next);
    renderMessagesList(false);

    try {
      if (removeOnly) {
        await api(`/rest/v1/message_reactions?message_id=eq.${encodeURIComponent(msgId)}&user_id=eq.${encodeURIComponent(uid)}`, {
          method: 'DELETE', headers: { Prefer: 'return=minimal' }
        });
      } else {
        await api('/rest/v1/message_reactions', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ message_id: msgId, user_id: uid, emoji })
        });
      }
    } catch {
      // Fallback to messages.reactions JSONB if table does not exist yet
      try {
        const mapObj = {};
        next.forEach(r => { mapObj[r.user_id] = r.emoji; });
        await resilientWrite('messages', 'PATCH', `?id=eq.${encodeURIComponent(msgId)}`, { reactions: mapObj }, 'return=minimal');
      } catch { }
    }
  }

  async function deleteMessage(msgId) {
    if (!await BR.vyConfirm(T('deleteMsgConfirm'))) return;
    try {
      // Prefer the server-authorised RPC (sender-only, sets is_deleted tombstone).
      // Fall back to a raw DELETE for older databases.
      try {
        await api('/rest/v1/rpc/vybora_delete_message_everyone', {
          method: 'POST', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ p_message_id: msgId })
        });
        const m = state.messages.find(x => x.id === msgId);
        if (m) { m.is_deleted = true; m.is_deleted_everyone = true; m.content = ''; m.body = ''; m.media_url = null; }
      } catch (e) {
        const msg = String(e?.message || e);
        if (!/404|not found|could not find/i.test(msg)) throw e;
        await api(`/rest/v1/messages?id=eq.${encodeURIComponent(msgId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        state.messages = state.messages.filter(m => m.id !== msgId);
      }
      renderMessagesList(false);
    } catch (e) { BR.toast(e.message); }
  }

  function renderReplyBanner() {
    const bar = $('vyReplyBanner');
    if (!bar) return;
    if (!state.replyTo) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <div class="vy-reply-banner-txt">
        <b>${esc(T('replyingTo', { name: displayNameFor(state.replyTo.sender_id) }))}</b>
        <span>${esc(msgPreviewText(state.replyTo))}</span>
      </div>
      <button type="button" class="iconbtn" id="vyCancelReply" style="width:30px;height:30px" aria-label="${esc(T('cancel'))}">${SVGI('close', 16)}</button>
    `;
    $('vyCancelReply').onclick = () => { state.replyTo = null; renderReplyBanner(); };
  }

  /* ------------------------------------------------------------------ */
  /* Sending Messages, Files, Voice & Emoji Drawer                      */
  /* ------------------------------------------------------------------ */
  async function sendPayload(fields) {
    if (!state.convId || !me() || state.blockedOther) return false;
    const ttl = getConvPrefs(state.convId).disappearingTtl || state.conv?.settings?.disappearingTtl || 0;
    const payload = Object.assign({ conversation_id: state.convId, sender_id: me().id }, fields);
    if (ttl > 0) payload.expires_at = new Date(Date.now() + ttl * 1000).toISOString();

    if (state.replyTo) {
      payload.reply_to_id = state.replyTo.id;
      payload.metadata = Object.assign({}, payload.metadata || {}, {
        reply_to: {
          id: state.replyTo.id,
          sender_id: state.replyTo.sender_id,
          sender_name: displayNameFor(state.replyTo.sender_id),
          snippet: msgPreviewText(state.replyTo)
        }
      });
    }

    const created = await resilientWrite('messages', 'POST', '', payload, 'return=representation');
    const row = Array.isArray(created) ? created[0] : created;
    state.replyTo = null;
    renderReplyBanner();

    if (row) {
      state.messages.push(row);
      renderMessagesList(true);
    } else {
      await loadMessages(true);
    }

    // Best-effort update conversation last_message preview
    try {
      const preview = msgPreviewText(row || payload);
      await resilientWrite('conversations', 'PATCH', `?id=eq.${encodeURIComponent(state.convId)}`, {
        last_message: preview,
        last_message_at: (row && row.created_at) || new Date().toISOString()
      }, 'return=minimal');
    } catch { }
    try { window.VYBORA_SOUNDS?.play?.('messageSent'); } catch { }
    return true;
  }

  async function sendText() {
    const inp = $('chatInput');
    const txt = inp ? inp.value.trim() : '';
    if (!txt) return;
    stopLocalTyping();
    inp.value = '';
    inp.style.height = 'auto';
    clearDraft(state.convId);
    try { await sendPayload({ message_type: 'text', body: txt }); }
    catch (e) { BR.toast(e.message); }
  }

  function setUploadProgress(pct, fill, pctEl) {
    fill = fill || $('vyUploadFill');
    pctEl = pctEl || $('vyUploadPct');
    const v = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    if (fill) fill.style.width = v + '%';
    if (pctEl) pctEl.textContent = v + '%';
  }

  async function sendAttachment(file) {
    if (!file || !state.convId) return;
    if (state.uploading) { BR.toast(T('uploading')); return; }
    state.uploading = true;
    const bar = $('vyUploadBar'), fill = $('vyUploadFill'), pctEl = $('vyUploadPct'), nameEl = $('vyUploadName');
    const showBar = () => { if (nameEl) nameEl.textContent = file.name || ''; if (bar) bar.classList.remove('hidden'); setUploadProgress(0); };
    const hideBar = () => { if (bar) bar.classList.add('hidden'); if (fill) fill.style.width = '0%'; if (pctEl) pctEl.textContent = '0%'; };
    showBar();
    try {
      const url = await BR.uploadMedia(file, 'chat', pct => setUploadProgress(pct, fill, pctEl));
      if (file.type.startsWith('image/')) {
        await sendPayload({ message_type: 'image', body: '', media_url: url, mime_type: file.type });
      } else if (file.type.startsWith('video/')) {
        await sendPayload({ message_type: 'video', body: '', media_url: url, mime_type: file.type });
      } else if (file.type.startsWith('audio/')) {
        await sendPayload({ message_type: 'audio', body: '', media_url: url, mime_type: file.type });
      } else {
        await sendPayload({
          message_type: 'file',
          body: file.name,
          media_url: url,
          file_name: file.name,
          file_size: file.size,
          mime_type: file.type || 'application/octet-stream',
          metadata: { file_name: file.name, file_size: file.size }
        });
      }
      BR.toast(T('sent'));
    } catch (e) {
      BR.toast(e.message || T('uploadFailed'));
    } finally {
      state.uploading = false;
      hideBar();
    }
  }

  const EMOJIS = ['😀','😁','😂','🤣','😊','😍','🥰','😘','😎','🤩','🥳','😇','😉','😌','🤗','🤔','🤨','😏','😢','😭','😡','🥺','😱','👍','👎','👏','🙌','🙏','💪','🤝','✌️','👋','❤️','💜','🔥','✨','🎉','💯','💔','⭐','🌟','🌈','☀️','🌙','⚡','🍀','🌸','🎁','🎵','🎮','⚽','🏆','📷','🎙️','💬','📍','✅','❌','💡','🚀'];
  function toggleEmojiDrawer() {
    let drawer = $('vyEmojiDrawer');
    if (drawer) { drawer.remove(); return; }
    const wrap = $('vyComposeWrap');
    if (!wrap) return;
    drawer = document.createElement('div');
    drawer.id = 'vyEmojiDrawer';
    drawer.className = 'vy-emoji-drawer';
    drawer.innerHTML = `<div class="vy-emoji-grid">${EMOJIS.map(e => `<button type="button" data-e="${e}">${e}</button>`).join('')}</div>`;
    wrap.append(drawer);
    drawer.querySelectorAll('button').forEach(b => b.onclick = () => {
      const inp = $('chatInput');
      if (inp) {
        const start = inp.selectionStart ?? inp.value.length;
        inp.value = inp.value.slice(0, start) + b.dataset.e + inp.value.slice(start);
        inp.focus();
      }
    });
    setTimeout(() => document.addEventListener('click', function outside(ev) {
      if (drawer && !drawer.contains(ev.target) && !ev.target.closest('#vyEmojiBtn')) {
        drawer.remove(); document.removeEventListener('click', outside);
      }
    }), 0);
  }

  /* ------------------------------------------------------------------ */
  /* Voice Recording                                                    */
  /* ------------------------------------------------------------------ */
  function stopRecWaveform() {
    if (state.recWaveRaf) {
      try { cancelAnimationFrame(state.recWaveRaf); } catch { }
      state.recWaveRaf = null;
    }
    if (state.recAudioCtx) {
      try { state.recAudioCtx.close(); } catch { }
      state.recAudioCtx = null;
    }
    state.recAnalyser = null;
    state.recWaveData = null;
    const wave = $('vyRecWave');
    if (wave) {
      wave.querySelectorAll('span').forEach(bar => {
        bar.style.height = '';
        bar.style.opacity = '';
        bar.style.animation = '';
      });
    }
  }

  function startRecWaveform(stream) {
    const wave = $('vyRecWave');
    if (!wave) return;
    const bars = [...wave.querySelectorAll('span')];
    if (!bars.length) return;

    // Prefer real microphone levels; the CSS animation stays as a fallback.
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        state.recAudioCtx = ctx;
        state.recAnalyser = analyser;
        state.recWaveData = new Uint8Array(analyser.frequencyBinCount);
        if (ctx.state === 'suspended') ctx.resume().catch(() => { });
      }
    } catch {
      state.recAudioCtx = null;
      state.recAnalyser = null;
      state.recWaveData = null;
    }

    const paint = () => {
      if (!state.rec || state.rec.state !== 'recording') return;
      if (state.recAnalyser && state.recWaveData) {
        state.recAnalyser.getByteFrequencyData(state.recWaveData);
        bars.forEach((bar, i) => {
          const idx = Math.min(state.recWaveData.length - 1, Math.floor(i * state.recWaveData.length / bars.length));
          const level = state.recWaveData[idx] / 255;
          bar.style.animation = 'none';
          bar.style.height = (5 + level * 17).toFixed(1) + 'px';
          bar.style.opacity = (0.45 + level * 0.55).toFixed(2);
        });
      }
      state.recWaveRaf = requestAnimationFrame(paint);
    };
    if (state.recAnalyser) state.recWaveRaf = requestAnimationFrame(paint);
  }

  async function startVoiceRecording() {
    if (!state.convId) return;
    if (state.rec && state.rec.state === 'recording') { stopVoiceRecording(true); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      BR.toast(T('micDenied')); return;
    }
    stopRecWaveform();
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(x => MediaRecorder.isTypeSupported?.(x));
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      state.rec = rec;
      state.recStream = stream;
      state.recChunks = [];
      state.recSeconds = 0;

      $('vyComposeMain').classList.add('hidden');
      $('vyRecBar').classList.remove('hidden');
      $('vyRecTime').textContent = '0:00';
      startRecWaveform(stream);

      rec.ondataavailable = e => { if (e.data.size) state.recChunks.push(e.data); };
      state.recTimer = setInterval(() => {
        state.recSeconds++;
        if ($('vyRecTime')) $('vyRecTime').textContent = fmtDuration(state.recSeconds);
      }, 1000);
      rec.start();
    } catch {
      try { stream?.getTracks().forEach(t => t.stop()); } catch { }
      stopRecWaveform();
      BR.toast(T('micDenied'));
    }
  }

  function stopVoiceRecording(sendIt) {
    const rec = state.rec;
    if (!rec) return;
    clearInterval(state.recTimer);
    state.recTimer = null;
    const dur = state.recSeconds;
    stopRecWaveform();
    $('vyRecBar')?.classList.add('hidden');
    $('vyComposeMain')?.classList.remove('hidden');

    rec.onstop = async () => {
      try { state.recStream?.getTracks().forEach(t => t.stop()); } catch { }
      state.rec = null;
      state.recStream = null;
      if (!sendIt) return;
      const blob = new Blob(state.recChunks, { type: rec.mimeType || 'audio/webm' });
      if (!blob.size) { BR.toast(T('emptyRecording')); return; }
      const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type });
      try {
        BR.toast(T('uploading'));
        const url = await BR.uploadMedia(file, 'voice');
        await sendPayload({ message_type: 'audio', body: '', media_url: url, metadata: { duration: dur } });
      } catch (e) { BR.toast(e.message); }
    };
    if (rec.state === 'recording') rec.stop();
  }

  /* ------------------------------------------------------------------ */
  /* Start DM & New Chat Modal                                          */
  /* ------------------------------------------------------------------ */
  async function startDirectMessage(uid, nameHint = '') {
    if (!uid || !me()) return;
    try {
      const mine = await freshApi(`/rest/v1/conversation_members?user_id=eq.${encodeURIComponent(me().id)}&select=conversation_id`);
      const cids = (mine || []).map(x => x.conversation_id).filter(Boolean);
      if (cids.length) {
        const [convs, allMems] = await Promise.all([
          freshApi(`/rest/v1/conversations?id=in.(${cids.map(encodeURIComponent).join(',')})&select=id,is_group`),
          freshApi(`/rest/v1/conversation_members?conversation_id=in.(${cids.map(encodeURIComponent).join(',')})&select=conversation_id,user_id`)
        ]);
        const groupSet = new Set((convs || []).filter(c => c.is_group).map(c => c.id));
        const byConv = new Map();
        (allMems || []).forEach(m => {
          if (!byConv.has(m.conversation_id)) byConv.set(m.conversation_id, []);
          byConv.get(m.conversation_id).push(m.user_id);
        });
        for (const [cid, uids] of byConv.entries()) {
          if (!groupSet.has(cid) && uids.includes(uid) && uids.length <= 2) {
            BR.navigate('messages');
            await openChat(cid, nameHint);
            return;
          }
        }
      }

      /* Non-friends go through a message request when the requests table is
         available. If the migration is not installed, fall back to the legacy
         direct-chat behaviour so existing functionality is preserved. */
      let isFriend = true;
      try {
        const friends = BR.vyFriendIds ? await BR.vyFriendIds() : null;
        if (friends && typeof friends.has === 'function') isFriend = friends.has(uid);
      } catch { }
      if (!isFriend) {
        try {
          await api('/rest/v1/vy_message_requests', {
            method: 'POST',
            headers: { Prefer: 'return=minimal', 'Content-Type': 'application/json' },
            body: JSON.stringify({ sender_id: me().id, recipient_id: uid, preview: nameHint || T('newChat'), status: 'pending' })
          });
          BR.toast?.(T('requestSent'));
          return;
        } catch { /* table/policy unavailable: keep legacy direct-chat flow */ }
      }

      const created = await resilientWrite('conversations', 'POST', '', { title: nameHint || 'Chat', created_by: me().id, is_group: false });
      const conv = Array.isArray(created) ? created[0] : created;
      if (!conv?.id) throw new Error(T('openChatErr'));
      await api('/rest/v1/conversation_members', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify([{ conversation_id: conv.id, user_id: me().id }, { conversation_id: conv.id, user_id: uid }])
      });
      BR.navigate('messages');
      await openChat(conv.id, nameHint);
    } catch (e) { BR.toast(e.message); }
  }

  async function openNewChatModal() {
    if (!me()) return;
    BR.modal(`<div class="modal-head"><h3 style="display:inline-flex;align-items:center;gap:8px">${SVGI('user', 18)}${esc(T('pickFriend'))}</h3><button class="iconbtn" onclick="closeModal()" aria-label="close">${SVGI('close', 18)}</button></div>
      <div class="field"><input id="vyNewChatSearch" placeholder="${esc(T('searchPeople'))}"></div>
      <div id="vyNewChatPeople" style="max-height:55vh;overflow:auto"><div class="empty">${esc(BR.tr('loading'))}</div></div>`);
    try {
      const rows = await api(`/rest/v1/profiles?id=neq.${encodeURIComponent(me().id)}&select=id,full_name,avatar_url,last_seen,show_activity,is_verified&limit=50`);
      const render = q => {
        const list = q ? rows.filter(p => (p.full_name || '').toLowerCase().includes(q)) : rows;
        $('vyNewChatPeople').innerHTML = list.map(p => `
          <div class="person" style="cursor:pointer" data-uid="${esc(p.id)}" data-name="${esc(p.full_name || '')}">
            ${avatarNode(p.avatar_url, p.full_name, isOnline(p))}
            <div class="meta"><b>${esc(p.full_name || 'VYBORA User')}${BR.vyBadgeIf?.(p) || ''}</b><span>${esc(statusLabel(p))}</span></div>
          </div>
        `).join('') || `<div class="empty">${esc(T('noPeople'))}</div>`;
        $('vyNewChatPeople').querySelectorAll('[data-uid]').forEach(el => {
          el.onclick = () => { BR.closeModal(); startDirectMessage(el.dataset.uid, el.dataset.name); };
        });
      };
      render('');
      $('vyNewChatSearch').oninput = e => render(e.target.value.trim().toLowerCase());
    } catch (e) {
      $('vyNewChatPeople').innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Realtime WebSocket + Polling Fallback & Presence Heartbeat         */
  /* ------------------------------------------------------------------ */
  function stopLiveSync() {
    state.rtSockets.forEach(s => { try { clearInterval(s.hb); s.ws.close(); } catch { } });
    state.rtSockets = [];
    if (state.pollTimer) { clearInterval(state.pollTimer); state.pollTimer = null; }
  }

  function startLiveSync(convId) {
    stopLiveSync();
    const key = BR.supabaseKey || '';
    const token = BR.state?.session?.access_token;
    const base = BR.supabaseUrl || SUPABASE_URL;
    const wsUrl = base.replace(/^https/i, 'wss') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(key) + '&vsn=1.0.0';

    try {
      const ws = new WebSocket(wsUrl);
      const topic = 'realtime:vy-chat-' + convId;
      let ref = 0;
      const sock = { ws, hb: null, ref: 0 };
      state.rtSockets.push(sock);
      ws.onopen = () => {
        ws.send(JSON.stringify({
          topic,
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { self: false },
              presence: { key: '' },
              postgres_changes: [
                { event: '*', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + convId },
                { event: '*', schema: 'public', table: 'message_reactions' },
                { event: '*', schema: 'public', table: 'message_deletions' },
                { event: '*', schema: 'public', table: 'conversation_members', filter: 'conversation_id=eq.' + convId },
                { event: '*', schema: 'public', table: 'vy_call_signals', filter: 'conversation_id=eq.' + convId }
              ]
            },
            access_token: token
          },
          ref: String(++ref)
        }));
        sock.hb = setInterval(() => {
          try { ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++ref) })); } catch { }
        }, 25000);
      };
      ws.onmessage = async ev => {
        try {
          const m = JSON.parse(ev.data);
          if (m.event === 'broadcast' && m.payload) {
            // Phoenix broadcast payload: { event: 'vy_typing', payload: {...} }.
            // Some Realtime versions wrap it once more, so accept both shapes.
            let ev = m.payload.event;
            let data = m.payload.payload;
            if (!ev && data && data.event) { ev = data.event; data = data.payload || data; }
            if (ev === 'vy_typing' && data) {
              if (data.convId === convId && data.userId !== me()?.id) markTyping(convId, data.userId, !!data.typing, data.avatar);
            } else if (ev === 'vy_call_signal' && data) {
              window.dispatchEvent(new CustomEvent('vybora-call-signal', { detail: data }));
            }
            return;
          }
          if (m.event === 'postgres_changes' && m.payload && m.payload.data) {
            const d = m.payload.data;
            if (d.table === 'messages') {
              await loadMessages(d.type === 'INSERT');
              if (d.type === 'INSERT' && d.record?.sender_id !== me()?.id) {
                const myMem = state.members.find(x => x.user_id === me()?.id);
                if (!isMuted(convId, myMem)) {
                  const snd = myMem?.notification_sound || getConvPrefs(convId).sound;
                  window.VYBORA_CHAT?.playVySound?.(snd || undefined);
                }
              }
            } else if (d.table === 'message_reactions') {
              await fetchReactionsFor(state.messages.map(x => x.id));
              renderMessagesList(false);
            } else if (d.table === 'message_deletions') {
              window.VYBORA_MSG_INTERACTIONS?.reloadHidden?.();
              renderMessagesList(false);
            } else if (d.table === 'conversation_members') {
              try {
                const memRows = await freshApi(`/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(convId)}&select=*`);
                if (memRows) state.members = memRows;
              } catch (e) { }
              renderChatHeader();
              renderMessagesList(false);
            } else if (d.table === 'vy_call_signals') {
              window.VYBORA_CHAT?.refreshCallHistory?.();
            }
          }
        } catch { }
      };
      ws.onclose = () => clearInterval(sock.hb);
      ws.onerror = () => { try { ws.close(); } catch { } };
    } catch { }

    // Fallback refresh while chat is active
    state.pollTimer = setInterval(async () => {
      if (state.convId !== convId || BR.state?.page !== 'messages') return;
      try {
        const memRows = await freshApi(`/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(convId)}&select=*`);
        if (memRows) state.members = memRows;
        const { rows } = await fetchMessageBatch(null);
        const lastLocal = state.messages[state.messages.length - 1]?.id;
        const lastRemote = rows[rows.length - 1]?.id;
        if (rows.length && (lastRemote !== lastLocal || rows.length > state.messages.length)) {
          const existing = new Map(state.messages.map(x => [x.id, x]));
          rows.forEach(r => existing.set(r.id, r));
          state.messages = [...existing.values()].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
          await fetchProfiles(rows.map(m => m.sender_id));
          await fetchReactionsFor(rows.map(m => m.id));
          renderMessagesList(lastRemote !== lastLocal);
          markConversationRead();
        } else {
          renderChatHeader();
        }
      } catch { }
    }, 5500);
  }

  function startPresenceHeartbeat() {
    const beat = async () => {
      if (!me() || BR.state?.profile?.show_activity === false || localStorage.getItem('vy_show_activity') === '0') return;
      try {
        await resilientWrite('profiles', 'PATCH', `?id=eq.${encodeURIComponent(me().id)}`, { last_seen: new Date().toISOString() }, 'return=minimal');
      } catch { }
    };
    setTimeout(beat, 3000);
    setInterval(beat, 60000);
  }

  function getDetailsContext() {
    return {
      convId: state.convId,
      conv: state.conv,
      members: state.members,
      profiles: state.profiles,
      messages: state.messages,
      isGroup: isGroupConv(state.conv, state.members),
      displayNameFor,
      nicknameFor,
      nicknameLockedFor,
      privateNicks: state.privateNicks,
      statusLabel,
      isOnline,
      avatarNode,
      openUserProfile,
      startDirectMessage,
      openLightbox,
      refreshChat: async (opts = {}) => { await openChat(state.convId, '', opts); },
      closeChat: closeActiveChat,
      applyAppearance,
      renderChatHeader,
      renderBanner,
      getConvPrefs,
      saveConvPrefsLocal,
      resilientWrite,
      freshApi,
      isMuted,
      isRestricted,
      getDisplayEmoji
    };
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                            */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    if (!bridge || bridge._chatUiInstalled) return;
    bridge._chatUiInstalled = true;
    BR = bridge;
    injectStyles();
    bindViewportKeyboard();
    ensureScaffold();

    bridge.loadChats = loadChats;
    bridge.openChat = openChat;
    bridge.loadMessages = () => loadMessages(true);

    const baseNav = bridge.navigate;
    bridge.navigate = function (...args) {
      baseNav.apply(null, args);
      const page = bridge.state.page;
      if (page === 'messages') {
        ensureScaffold();
        loadChats();
      } else {
        document.body.classList.remove('vy-chat-open');
        stopLiveSync();
      }
    };

    const refBtn = $('refreshChats');
    if (refBtn) refBtn.onclick = loadChats;

    startPresenceHeartbeat();

    // Expire stale typing flags even if a "stopped typing" broadcast is missed.
    setInterval(() => {
      const before = state.typingBy.size;
      const now = Date.now();
      [...state.typingBy.entries()].forEach(([uid, t]) => { if (now - (t?.at || 0) >= 5000) state.typingBy.delete(uid); });
      if (state.typingBy.size !== before) {
        renderTypingIndicators();
        if (BR?.state?.page === 'messages') renderChatList();
      }
    }, 3000);
  }

  window.VYBORA_CHAT_UI = {
    install,
    loadChats,
    openChat,
    closeActiveChat,
    sendPayload,
    startDirectMessage,
    openScreenshot,
    getDetailsContext,
    updateCachedProfile(uid, profile) {
      if (!uid || !profile) return;
      const cur = state.profiles.get(uid) || {};
      state.profiles.set(uid, { ...cur, ...profile });
      profileFetchedAt.set(uid, Date.now());
      if (state.convId) {
        renderChatHeader();
        renderMessagesList(false);
      }
      if (BR?.state?.page === 'messages') renderChatList();
    },
    hasDetailsOpen: () => !!window.VYBORA_CHAT_DETAILS?.isOpen?.(),
    getConvId: () => state.convId,
    /* Additive extension surface for vybora-message-interactions.js & vybora-chat-search.js. */
    _ext: {
      state,
      api,
      resilientWrite,
      esc,
      T,
      curLang,
      me,
      renderChatList,
      renderMessagesList,
      loadOlderMessages,
      renderReplyBanner,
      msgPreviewText,
      displayNameFor,
      nicknameFor,
      nicknameLockedFor,
      privateNicks: state.privateNicks,
      toggleReaction,
      openScreenshot,
      typingDotsHTML,
      getDisplayEmoji,
      saveConvPrefsLocal,
      getConvPrefs,
      applyAppearance,
      onWire(fn) { if (typeof fn === 'function') wireHooks.push(fn); }
    }
  };

  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
