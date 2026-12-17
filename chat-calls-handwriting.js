/* VYBORA STEP 3 — Messenger-style chat (text / emoji / images / voice notes),
   WebRTC voice & video calls with Supabase signaling, floating chat heads
   (Circle / Heart / Cloud / Square) and handwriting messages (vector strokes).
   Additive module: hooks into window.VYBORA_BRIDGE, never rewrites index.html. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lang = () => {
    const r = String(document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
    return ['ar', 'en', 'fr', 'tr'].includes(r) ? r : 'en';
  };

  let BR = null;
  const api = (...a) => BR.api(...a);
  const up = (file, folder) => BR.uploadMedia(file, folder);
  const me = () => (BR.state && BR.state.user) || null;

  /* ------------------------------------------------------------------ */
  /* Translations                                                       */
  /* ------------------------------------------------------------------ */
  const TR = {
    en: {
      emoji: 'Emoji', image: 'Send photo', hand: 'Write by hand', callAudio: 'Voice call', callVideo: 'Video call',
      speak: 'Voice note', send: 'Send',
      headTitle: 'New message', dismiss: 'Dismiss', open: 'Open chat',
      handwriting: 'Write by hand', pen: 'Pen', eraser: 'Eraser', size: 'Size', color: 'Color',
      undo: 'Undo', redo: 'Redo', clear: 'Clear', preview: 'Preview', back: 'Back',
      sendHand: 'Send sketch', emptySketch: 'Draw something first', sketchSent: 'Sketch sent',
      chatSettings: 'Chat & chat heads', shape: 'Chat head shape', sound: 'Notification sound',
      circle: 'Circle', heart: 'Heart', cloud: 'Cloud', square: 'Square', none: 'None', test: 'Test',
      settingsHint: 'Choose the floating bubble shape and the VYBORA notification sound.',
      pickImageOnly: 'Please choose an image.',
      uploading: 'Uploading…', sent: 'Sent',
      needChat: 'Open a conversation first',
      caller: 'Calling…', incoming: 'Incoming call', accept: 'Accept', decline: 'Decline',
      end: 'End call', mute: 'Mute', unmute: 'Unmute', camOff: 'Stop camera', camOn: 'Start camera',
      speaker: 'Speaker', minimize: 'Minimize call', speakerOn: 'Speaker on', speakerOff: 'Speaker off',
      callUnavailable: 'Calls need the Supabase signaling table (vy_call_signals). Setup required.',
      callFailed: 'Call failed', connected: 'Connected', ringing: 'Ringing…', callEnded: 'Call ended',
      you: 'You', cancel: 'Cancel',
      video: 'Send video', videoOnly: 'Please choose a video.', videoSent: 'Video sent',
      themeTitle: 'Chat Theme', themeHint: 'Give each conversation its own atmosphere.', bubble: 'Bubble color',
      chatBg: 'Chat background', apply: 'Apply', reset: 'Reset', preset: 'Presets',
      classic: 'Classic', love: 'Love', night: 'Calm Night', ocean: 'Ocean Breeze', sunset: 'Sunset', crystal: 'Crystal',
      themeApplied: 'Theme applied ✓', themeReset: 'Theme reset',
      voiceCall: 'Voice call', videoCall: 'Video call', connecting: 'Connecting…', reconnecting: 'Reconnecting…',
      callHistory: 'Call history', noCalls: 'No calls yet', missed: 'Missed', answered: 'Answered',
      rejected: 'Rejected', outgoing: 'Outgoing', redial: 'Call back', hideHistory: 'Hide', showHistory: 'Show',
      callToday: 'Today', callYesterday: 'Yesterday', duration: 'Duration', calls: 'Calls', endedCall: 'Call ended'
    },
    ar: {
      emoji: 'رموز', image: 'إرسال صورة', hand: 'اكتب بيدك', callAudio: 'مكالمة صوتية', callVideo: 'مكالمة فيديو',
      speak: 'رسالة صوتية', send: 'إرسال',
      headTitle: 'رسالة جديدة', dismiss: 'إغلاق', open: 'فتح المحادثة',
      handwriting: 'اكتب بيدك', pen: 'قلم', eraser: 'ممحاة', size: 'الحجم', color: 'اللون',
      undo: 'تراجع', redo: 'إعادة', clear: 'مسح', preview: 'معاينة', back: 'رجوع',
      sendHand: 'إرسال الرسم', emptySketch: 'ارسم شيئاً أولاً', sketchSent: 'تم إرسال الرسم',
      chatSettings: 'المحادثة وفقاعات الدردشة', shape: 'شكل فقاعة الدردشة', sound: 'نغمة الإشعار',
      circle: 'دائرة', heart: 'قلب', cloud: 'سحابة', square: 'مربع', none: 'بدون', test: 'تجربة',
      settingsHint: 'اختر شكل الفقاعة العائمة ونغمة إشعار VYBORA.',
      pickImageOnly: 'يرجى اختيار صورة.',
      uploading: 'جارٍ الرفع…', sent: 'تم الإرسال',
      needChat: 'افتح محادثة أولاً',
      caller: 'جارٍ الاتصال…', incoming: 'مكالمة واردة', accept: 'قبول', decline: 'رفض',
      end: 'إنهاء المكالمة', mute: 'كتم', unmute: 'إلغاء الكتم', camOff: 'إيقاف الكاميرا', camOn: 'تشغيل الكاميرا',
      speaker: 'مكبر الصوت', minimize: 'تصغير المكالمة', speakerOn: 'مكبر الصوت قيد التشغيل', speakerOff: 'مكبر الصوت متوقف',
      callUnavailable: 'تتطلب المكالمات جدول الإشارات في Supabase (vy_call_signals).',
      callFailed: 'فشلت المكالمة', connected: 'متصل', ringing: 'يرن…', callEnded: 'انتهت المكالمة',
      you: 'أنت', cancel: 'إلغاء',
      video: 'إرسال فيديو', videoOnly: 'يرجى اختيار مقطع فيديو.', videoSent: 'تم إرسال الفيديو',
      themeTitle: 'سمة الدردشة', themeHint: 'امنح كل محادثة أجواءها الخاصة.', bubble: 'لون الفقاعة',
      chatBg: 'خلفية الدردشة', apply: 'تطبيق', reset: 'إعادة تعيين', preset: 'أنماط جاهزة',
      classic: 'كلاسيكي', love: 'حب', night: 'ليلي هادئ', ocean: 'نسيم المحيط', sunset: 'الغروب', crystal: 'كريستال',
      themeApplied: 'تم تطبيق السمة ✓', themeReset: 'تمت إعادة تعيين السمة',
      voiceCall: 'مكالمة صوتية', videoCall: 'مكالمة فيديو', connecting: 'جارٍ الاتصال…', reconnecting: 'إعادة الاتصال…',
      callHistory: 'سجل المكالمات', noCalls: 'لا توجد مكالمات بعد', missed: 'مكالمة فائتة', answered: 'تم الرد',
      rejected: 'مرفوضة', outgoing: 'صادرة', redial: 'معاودة الاتصال', hideHistory: 'إخفاء', showHistory: 'إظهار',
      callToday: 'اليوم', callYesterday: 'أمس', duration: 'المدة', calls: 'المكالمات', endedCall: 'انتهت المكالمة'
    },
    fr: {
      emoji: 'Émoji', image: 'Envoyer une photo', hand: 'Écrire à la main', callAudio: 'Appel vocal', callVideo: 'Appel vidéo',
      speak: 'Note vocale', send: 'Envoyer',
      headTitle: 'Nouveau message', dismiss: 'Fermer', open: 'Ouvrir la discussion',
      handwriting: 'Écrire à la main', pen: 'Stylo', eraser: 'Gomme', size: 'Taille', color: 'Couleur',
      undo: 'Annuler', redo: 'Rétablir', clear: 'Effacer', preview: 'Aperçu', back: 'Retour',
      sendHand: 'Envoyer le dessin', emptySketch: 'Dessinez d’abord quelque chose', sketchSent: 'Dessin envoyé',
      chatSettings: 'Discussion et bulles', shape: 'Forme de la bulle', sound: 'Son de notification',
      circle: 'Cercle', heart: 'Cœur', cloud: 'Nuage', square: 'Carré', none: 'Aucun', test: 'Tester',
      settingsHint: 'Choisissez la forme de la bulle flottante et le son VYBORA.',
      pickImageOnly: 'Veuillez choisir une image.',
      uploading: 'Envoi…', sent: 'Envoyé',
      needChat: 'Ouvrez d’abord une conversation',
      caller: 'Appel en cours…', incoming: 'Appel entrant', accept: 'Accepter', decline: 'Refuser',
      end: 'Terminer', mute: 'Muet', unmute: 'Activer le micro', camOff: 'Couper la caméra', camOn: 'Activer la caméra',
      speaker: 'Haut-parleur', minimize: 'Réduire l’appel', speakerOn: 'Haut-parleur activé', speakerOff: 'Haut-parleur désactivé',
      callUnavailable: 'Les appels nécessitent la table de signalisation Supabase (vy_call_signals).',
      callFailed: 'Échec de l’appel', connected: 'Connecté', ringing: 'Sonnerie…', callEnded: 'Appel terminé',
      you: 'Vous', cancel: 'Annuler',
      video: 'Envoyer une vidéo', videoOnly: 'Veuillez choisir une vidéo.', videoSent: 'Vidéo envoyée',
      themeTitle: 'Thème de discussion', themeHint: 'Donnez à chaque conversation sa propre ambiance.', bubble: 'Couleur des bulles',
      chatBg: 'Fond de discussion', apply: 'Appliquer', reset: 'Réinitialiser', preset: 'Préréglages',
      classic: 'Classique', love: 'Amour', night: 'Nuit calme', ocean: 'Brise marine', sunset: 'Coucher de soleil', crystal: 'Cristal',
      themeApplied: 'Thème appliqué ✓', themeReset: 'Thème réinitialisé',
      voiceCall: 'Appel vocal', videoCall: 'Appel vidéo', connecting: 'Connexion…', reconnecting: 'Reconnexion…',
      callHistory: 'Historique des appels', noCalls: 'Aucun appel', missed: 'Manqué', answered: 'Répondu',
      rejected: 'Refusé', outgoing: 'Sortant', redial: 'Rappeler', hideHistory: 'Masquer', showHistory: 'Afficher',
      callToday: 'Aujourd’hui', callYesterday: 'Hier', duration: 'Durée', calls: 'Appels', endedCall: 'Appel terminé'
    },
    tr: {
      emoji: 'Emoji', image: 'Fotoğraf gönder', hand: 'Elle yaz', callAudio: 'Sesli arama', callVideo: 'Görüntülü arama',
      speak: 'Sesli not', send: 'Gönder',
      headTitle: 'Yeni mesaj', dismiss: 'Kapat', open: 'Sohbeti aç',
      handwriting: 'Elle yaz', pen: 'Kalem', eraser: 'Silgi', size: 'Boyut', color: 'Renk',
      undo: 'Geri al', redo: 'Yinele', clear: 'Temizle', preview: 'Önizleme', back: 'Geri',
      sendHand: 'Karalamayı gönder', emptySketch: 'Önce bir şey çizin', sketchSent: 'Karalama gönderildi',
      chatSettings: 'Sohbet ve sohbet balonları', shape: 'Sohbet balonu şekli', sound: 'Bildirim sesi',
      circle: 'Daire', heart: 'Kalp', cloud: 'Bulut', square: 'Kare', none: 'Yok', test: 'Test',
      settingsHint: 'Yüzen balon şeklini ve VYBORA bildirim sesini seçin.',
      pickImageOnly: 'Lütfen bir resim seçin.',
      uploading: 'Yükleniyor…', sent: 'Gönderildi',
      needChat: 'Önce bir sohbet açın',
      caller: 'Aranıyor…', incoming: 'Gelen arama', accept: 'Kabul et', decline: 'Reddet',
      end: 'Aramayı bitir', mute: 'Sessiz', unmute: 'Sesi aç', camOff: 'Kamerayı kapat', camOn: 'Kamerayı aç',
      speaker: 'Hoparlör', minimize: 'Aramayı küçült', speakerOn: 'Hoparlör açık', speakerOff: 'Hoparlör kapalı',
      callUnavailable: 'Aramalar Supabase sinyal tablosu gerektirir (vy_call_signals).',
      callFailed: 'Arama başarısız', connected: 'Bağlandı', ringing: 'Çalıyor…', callEnded: 'Arama sona erdi',
      you: 'Sen', cancel: 'İptal',
      video: 'Video gönder', videoOnly: 'Lütfen bir video seçin.', videoSent: 'Video gönderildi',
      themeTitle: 'Sohbet Teması', themeHint: 'Her sohbete kendi atmosferini verin.', bubble: 'Balon rengi',
      chatBg: 'Sohbet arka planı', apply: 'Uygula', reset: 'Sıfırla', preset: 'Hazır ayarlar',
      classic: 'Klasik', love: 'Aşk', night: 'Sakin Gece', ocean: 'Okyanus Esintisi', sunset: 'Gün batımı', crystal: 'Kristal',
      themeApplied: 'Tema uygulandı ✓', themeReset: 'Tema sıfırlandı',
      voiceCall: 'Sesli arama', videoCall: 'Görüntülü arama', connecting: 'Bağlanıyor…', reconnecting: 'Yeniden bağlanıyor…',
      callHistory: 'Arama geçmişi', noCalls: 'Henüz arama yok', missed: 'Kaçan arama', answered: 'Yanıtlandı',
      rejected: 'Reddedildi', outgoing: 'Giden', redial: 'Tekrar ara', hideHistory: 'Gizle', showHistory: 'Göster',
      callToday: 'Bugün', callYesterday: 'Dün', duration: 'Süre', calls: 'Aramalar', endedCall: 'Arama sona erdi'
    }
  };
  const T = k => (TR[lang()] && TR[lang()][k]) || TR.en[k] || k;

  /* ------------------------------------------------------------------ */
  /* Preferences (chat head shape + notification sound)                 */
  /* ------------------------------------------------------------------ */
  const PKEY = 'vybora_chat_prefs';
  const SHAPES = ['circle', 'heart', 'cloud', 'square'];
  const SOUND_NAMES = ['vybora', 'echo', 'chime', 'pop', 'none'];
  function prefs() {
    try { return Object.assign({ shape: 'circle', sound: 'vybora' }, JSON.parse(localStorage.getItem(PKEY) || '{}')); }
    catch { return { shape: 'circle', sound: 'vybora' }; }
  }
  function setPrefs(p) { try { localStorage.setItem(PKEY, JSON.stringify(Object.assign(prefs(), p))); } catch { } }

  function convMetaGet(conv) {
    if (!conv) return {};
    try { return JSON.parse(localStorage.getItem('vybora_conv_prefs_' + conv) || '{}') || {}; }
    catch { return {}; }
  }
  function isConvMuted(conv) {
    const m = convMetaGet(conv);
    if (m.restricted) return true;
    if (!m.mutedUntil) return false;
    if (m.mutedUntil === 'forever') return true;
    const t = new Date(m.mutedUntil).getTime();
    return Number.isFinite(t) && t > Date.now();
  }

  /* ------------------------------------------------------------------ */
  /* Unique VYBORA notification sounds (WebAudio)                       */
  /* ------------------------------------------------------------------ */
  const SOUND_BANK = {
    vybora: [[1175, 0, .11], [1568, .12, .16], [1976, .26, .18]],
    echo: [[880, 0, .1], [880, .16, .1], [880, .32, .14]],
    chime: [[988, 0, .14], [1319, .14, .22]],
    pop: [[660, 0, .07], [990, .06, .11]]
  };
  let AC = null;
  function playVySound(name) {
    name = name || prefs().sound;
    if (name === 'none') return;
    const seq = SOUND_BANK[name];
    if (!seq) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = AC.currentTime;
      seq.forEach(([f, off, dur]) => {
        const o = AC.createOscillator(), g = AC.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t0 + off);
        g.gain.setValueAtTime(.0001, t0 + off);
        g.gain.exponentialRampToValueAtTime(.12, t0 + off + .02);
        g.gain.exponentialRampToValueAtTime(.0001, t0 + off + dur);
        o.connect(g); g.connect(AC.destination);
        o.start(t0 + off); o.stop(t0 + off + dur + .02);
      });
    } catch { }
  }

  /* ------------------------------------------------------------------ */
  /* Per-chat themes (Messenger-style, saved separately per chat)       */
  /* ------------------------------------------------------------------ */
  const themeKeyOf = conv => 'vybora_chat_theme_' + conv;
  const THEMES = {
    classic: { emoji: '💬', name: { en: 'Classic', ar: 'كلاسيكي', fr: 'Classique', tr: 'Klasik' }, in: 'var(--surface2)', inTxt: 'var(--text)', out: 'var(--accent)', outTxt: '#ffffff', bg: '' },
    love: { emoji: '❤️', name: { en: 'Love', ar: 'حب', fr: 'Amour', tr: 'Aşk' }, in: '#ffffff', inTxt: '#8a1e46', out: '#ff4d8d', outTxt: '#ffffff', bg: 'linear-gradient(160deg,#ffe3ef,#ffd0e4 55%,#ffc0da)' },
    night: { emoji: '🌙', name: { en: 'Calm Night', ar: 'ليلي هادئ', fr: 'Nuit calme', tr: 'Sakin Gece' }, in: '#1d2547', inTxt: '#e7ecff', out: '#3b5bdb', outTxt: '#ffffff', bg: 'linear-gradient(160deg,#0b1030,#0a1a3a 60%,#050716)' },
    ocean: { emoji: '🌊', name: { en: 'Ocean Breeze', ar: 'نسيم المحيط', fr: 'Brise marine', tr: 'Okyanus Esintisi' }, in: '#e8f7ff', inTxt: '#08415c', out: '#1e6fa8', outTxt: '#ffffff', bg: 'linear-gradient(160deg,#0a3d62,#1e6fa8 55%,#7fe0ff)' },
    sunset: { emoji: '🌅', name: { en: 'Sunset', ar: 'الغروب', fr: 'Coucher de soleil', tr: 'Gün batımı' }, in: '#fff3e0', inTxt: '#7a2e0e', out: '#ff5e62', outTxt: '#ffffff', bg: 'linear-gradient(160deg,#ff9966,#ff5e62 60%,#c04848)' },
    crystal: { emoji: '💎', name: { en: 'Crystal', ar: 'كريستال', fr: 'Cristal', tr: 'Kristal' }, in: 'rgba(255,255,255,.86)', inTxt: '#243b6b', out: 'linear-gradient(135deg,#7f9cff,#c07dff)', outTxt: '#ffffff', bg: 'linear-gradient(160deg,#e8f4ff,#cfe9ff 50%,#e7d9ff)' }
  };
  const THEME_ORDER = ['classic', 'love', 'night', 'ocean', 'sunset', 'crystal'];
  const themeName = k => { const t = THEMES[k]; return (t && (t.name[lang()] || t.name.en)) || k; };
  const hex = s => (typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s)) ? s : '';

  function themeGet(conv) {
    if (!conv) return null;
    try { return JSON.parse(localStorage.getItem(themeKeyOf(conv)) || 'null'); } catch { return null; }
  }
  function themeSave(conv, val) {
    if (!conv) return;
    try {
      const isDefault = !val || ((val.preset || 'classic') === 'classic' && !val.out && !val.bg);
      if (isDefault) localStorage.removeItem(themeKeyOf(conv));
      else localStorage.setItem(themeKeyOf(conv), JSON.stringify(val));
    } catch { }
  }
  // Resolve a saved theme into concrete CSS values. Classic with no overrides = default look.
  function themeResolve(saved) {
    if (!saved) return null;
    const key = saved.preset || 'classic';
    const p = THEMES[key] || THEMES.classic;
    if (key === 'classic' && !saved.out && !saved.bg) return null;
    return { in: p.in, inTxt: p.inTxt, out: saved.out || p.out, outTxt: p.outTxt, bg: saved.bg || p.bg };
  }
  function applyChatTheme() {
    const box = $('chatMessages'); if (!box) return;
    const r = themeResolve(themeGet(BR.state.activeChat));
    const view = $('chatView');
    if (!r) {
      box.removeAttribute('data-vy-theme');
      ['--vy-bub-in', '--vy-bub-in-txt', '--vy-bub-out', '--vy-bub-out-txt', '--vy-chat-bg'].forEach(v => box.style.removeProperty(v));
      if (view) {
        view.removeAttribute('data-vy-theme');
        ['--vy-bub-in', '--vy-bub-in-txt', '--vy-bub-out', '--vy-bub-out-txt', '--vy-chat-bg'].forEach(v => view.style.removeProperty(v));
      }
      return;
    }
    [box, view].filter(Boolean).forEach(el => {
      el.setAttribute('data-vy-theme', '1');
      el.style.setProperty('--vy-bub-in', r.in || 'var(--surface2)');
      el.style.setProperty('--vy-bub-in-txt', r.inTxt || 'var(--text)');
      el.style.setProperty('--vy-bub-out', r.out || 'var(--accent)');
      el.style.setProperty('--vy-bub-out-txt', r.outTxt || '#ffffff');
      if (r.bg) el.style.setProperty('--vy-chat-bg', r.bg); else el.style.removeProperty('--vy-chat-bg');
    });
  }

  function openThemePicker() {
    const conv = BR.state.activeChat;
    if (!conv) { BR.toast(T('needChat')); return; }
    let work = Object.assign({}, themeGet(conv) || {});
    BR.modal(`<div class="modal-head"><h3>🎨 ${esc(T('themeTitle'))}</h3><button class="iconbtn" onclick="closeModal()">×</button></div>
      <p class="small muted" style="margin-top:-6px">${esc(T('themeHint'))}</p>
      <div class="small muted" style="margin-top:8px">${esc(T('preset'))}</div>
      <div class="vy-theme-grid" id="vyThemeGrid"></div>
      <div class="vy-theme-custom">
        <div class="field" style="flex:1;margin:0"><label>${esc(T('bubble'))}</label><input type="color" id="vyThemeOut"></div>
        <div class="field" style="flex:1;margin:0"><label>${esc(T('chatBg'))}</label><input type="color" id="vyThemeBg"></div>
      </div>
      <div class="modal-actions"><button type="button" class="btn ghost" id="vyThemeReset">${esc(T('reset'))}</button><button type="button" class="btn" id="vyThemeApply">${esc(T('apply'))}</button></div>`);

    const grid = $('vyThemeGrid');
    const outInput = $('vyThemeOut'), bgInput = $('vyThemeBg');
    const seedColors = () => {
      const t = THEMES[work.preset || 'classic'];
      outInput.value = hex(work.out) || hex(t && t.out) || '#7257e8';
      bgInput.value = hex(work.bg) || hex(t && t.bg) || '#ffffff';
    };
    const render = () => {
      grid.innerHTML = THEME_ORDER.map(k => {
        const t = THEMES[k];
        const on = (work.preset || 'classic') === k;
        const cOut = hex(t.out) || 'var(--accent)';
        const cBg = hex(t.bg) || 'var(--surface2)';
        return `<button type="button" class="vy-theme-card${on ? ' active' : ''}" data-k="${k}">
          <span class="vy-theme-emoji">${t.emoji}</span>
          <span class="vy-theme-name">${esc(themeName(k))}</span>
          <span class="vy-theme-mini"><i style="background:${cOut}"></i><i style="background:${cBg}"></i></span>
        </button>`;
      }).join('');
      grid.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
        work.preset = b.dataset.k;
        work.out = ''; work.bg = '';
        seedColors();
        themeSave(conv, work);
        applyChatTheme();
        render();
      });
    };
    const commit = () => { themeSave(conv, work); applyChatTheme(); };
    outInput.oninput = () => { work.out = outInput.value; commit(); };
    bgInput.oninput = () => { work.bg = bgInput.value; commit(); };
    $('vyThemeReset').onclick = () => { work = {}; themeSave(conv, null); applyChatTheme(); seedColors(); render(); BR.toast(T('themeReset')); };
    $('vyThemeApply').onclick = () => { themeSave(conv, work); applyChatTheme(); BR.closeModal(); BR.toast(T('themeApplied')); };
    seedColors();
    render();
  }

  /* ------------------------------------------------------------------ */
  /* Styles                                                             */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if ($('vyChatStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyChatStyles';
    st.textContent = `
    .vy-chat-extra{display:flex;align-items:center;gap:6px;flex:0 0 auto;flex-wrap:wrap}
    /* Mobile-safe compose bar: everything stays inside 100% width (wraps instead of overflowing) */
    #chatView .chat-compose{display:flex;flex-wrap:wrap;align-items:center;gap:6px;width:100%;max-width:100%;box-sizing:border-box;overflow-x:hidden}
    #chatView .chat-compose #chatInput{flex:1 1 130px;min-width:0;width:auto}
    #chatView .chat-compose #sendMessage{flex:0 0 auto}
    #chatView .chat-compose .iconbtn,#chatView .chat-compose .vy-chat-extra .iconbtn{flex:0 0 auto}
    @media (max-width:560px){
      #chatView .chat-compose{gap:5px;padding-inline:6px}
      #chatView .chat-compose .iconbtn{width:36px;height:36px;border-radius:11px}
      #chatView .chat-compose .vy-chat-extra{gap:4px;order:2;flex:1 1 100%}
      #chatView .chat-compose .vy-chat-extra .iconbtn{width:32px;height:32px;font-size:15px}
      #chatView .chat-compose #chatInput{order:3;flex:1 1 120px}
      #chatView .chat-compose #sendMessage{order:4}
      #chatView .chat-compose #recordVoice{order:3}
    }
    .vy-emoji-pop{position:absolute;bottom:64px;inset-inline-start:0;z-index:40;display:grid;grid-template-columns:repeat(8,1fr);gap:4px;padding:10px;background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);max-width:280px}
    .vy-emoji-pop button{font-size:20px;background:transparent;padding:3px;border-radius:8px}
    .vy-emoji-pop button:hover{background:var(--surface2)}
    .vy-call-btns{display:flex;gap:6px;margin-inline-start:auto}
    .bubble .vy-msg-img{max-width:190px;max-height:190px;border-radius:12px;display:block;margin-top:4px}
    .bubble .vy-msg-stroke{background:#fff;border-radius:12px;max-width:190px;display:block;margin-top:4px}
    .vy-chat-head{position:fixed;z-index:94;width:56px;height:56px;border:0;background:transparent;padding:0;filter:drop-shadow(0 8px 18px rgba(20,20,40,.35));animation:vyHeadIn .35s ease}
    .vy-chat-head svg{width:56px;height:56px;overflow:visible}
    .vy-chat-head .vy-head-badge{position:absolute;top:-2px;inset-inline-end:-2px;min-width:18px;height:18px;border-radius:20px;background:var(--danger);color:#fff;font-size:10px;font-weight:800;display:grid;place-items:center;padding:0 5px}
    .vy-chat-head .vy-head-x{position:absolute;top:-4px;inset-inline-start:-4px;width:18px;height:18px;border-radius:50%;background:#0009;color:#fff;font-size:11px;line-height:1;display:grid;place-items:center}
    .vy-chat-head .vy-head-tip{position:absolute;top:58px;inset-inline-end:0;max-width:190px;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:12px;padding:6px 9px;font-size:11px;font-weight:700;box-shadow:var(--shadow);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    @keyframes vyHeadIn{from{opacity:0;transform:translateY(14px) scale(.7)}to{opacity:1;transform:none}}
    .vy-hand-wrap{display:grid;gap:10px}
    .vy-hand-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
    .vy-hand-canvas{width:100%;height:260px;background:#fff;border:1px solid var(--line);border-radius:14px;touch-action:none;cursor:crosshair}
    .vy-hand-swatch{width:26px;height:26px;border-radius:50%;border:2px solid transparent}
    .vy-hand-swatch.active{border-color:var(--text)}
    /* Messenger-grade full-screen call overlay: mounted on document.body so it
       always covers mobile nav, modals, sheets and the app shell itself. */
    #vyCallOverlay{position:fixed;inset:0;z-index:2147483647 !important;display:none;flex-direction:column;
      align-items:center;justify-content:space-between;gap:12px;padding:max(18px,env(safe-area-inset-top)) 16px max(18px,env(safe-area-inset-bottom));
      background:radial-gradient(120% 90% at 50% 0%,#3a2c68 0%,#17142c 48%,#08080f 100%);color:#fff;overscroll-behavior:contain}
    #vyCallOverlay *{box-sizing:border-box}
    #vyCallOverlay .vy-co-top{display:grid;justify-items:center;gap:8px;text-align:center;padding-top:clamp(10px,6vh,54px);width:100%}
    #vyCallOverlay .vy-co-photo{width:104px;height:104px;border-radius:50%;overflow:hidden;display:grid;place-items:center;
      font-size:38px;font-weight:900;background:rgba(255,255,255,.12);border:3px solid rgba(255,255,255,.45);box-shadow:0 12px 40px rgba(0,0,0,.4)}
    #vyCallOverlay .vy-co-photo img{width:100%;height:100%;object-fit:cover}
    #vyCallOverlay .vy-co-name{font-size:22px;font-weight:900;letter-spacing:.2px}
    #vyCallOverlay .vy-co-label{font-size:13px;opacity:.8}
    #vyCallOverlay .vy-co-status{font-size:14px;font-weight:800;color:#c9b8ff;min-height:20px}
    #vyCallOverlay .vy-co-timer{font-variant-numeric:tabular-nums;font-size:15px;font-weight:800;letter-spacing:1px;min-height:20px;opacity:.95}
    #vyCallOverlay .vy-co-media{position:absolute;inset:0;pointer-events:none}
    #vyCallOverlay .vy-co-remote{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000}
    #vyCallOverlay .vy-co-local{position:absolute;bottom:112px;inset-inline-end:14px;width:104px;height:142px;object-fit:cover;
      border-radius:14px;border:2px solid rgba(255,255,255,.55);box-shadow:0 8px 24px rgba(0,0,0,.45);background:#000}
    #vyCallOverlay .vy-co-controls{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;width:100%;padding-bottom:6px}
    #vyCallOverlay .vy-co-btn{width:60px;height:60px;border-radius:50%;border:1px solid rgba(255,255,255,.18);
      background:rgba(255,255,255,.13);color:#fff;font-size:21px;display:grid;place-items:center;cursor:pointer;
      transition:transform .15s ease,background .15s ease;backdrop-filter:blur(8px)}
    #vyCallOverlay .vy-co-btn:hover{transform:scale(1.06);background:rgba(255,255,255,.22)}
    #vyCallOverlay .vy-co-btn.active{background:#fff;color:#211a3b}
    #vyCallOverlay .vy-co-btn.accept{background:#25d366;color:#062b14;width:68px;height:68px;font-size:25px;border-color:#25d366}
    #vyCallOverlay .vy-co-btn.danger{background:#e0395d;color:#fff;width:68px;height:68px;font-size:24px;border-color:#e0395d}
    #vyCallOverlay .vy-co-caption{font-size:11px;opacity:.75;text-align:center;width:100%}
    #vyCallOverlay .hidden{display:none!important}
    #vyCallOverlay .vy-co-btn svg{pointer-events:none}
    #vyCallOverlay .vy-co-btn.muted,#vyCallOverlay .vy-co-btn.off{background:rgba(224,57,93,.30);border-color:rgba(224,57,93,.6);color:#fff}
    #vyCallOverlay .vy-co-min{position:absolute;top:max(14px,env(safe-area-inset-top));inset-inline-end:14px;width:42px;height:42px;border-radius:50%;
      border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.13);color:#fff;display:grid;place-items:center;cursor:pointer;
      z-index:6;backdrop-filter:blur(8px);pointer-events:auto;transition:transform .15s ease,background .15s ease}
    #vyCallOverlay .vy-co-min:hover{transform:scale(1.06);background:rgba(255,255,255,.22)}
    #vyCallMini{position:fixed;z-index:2147483646;top:max(12px,env(safe-area-inset-top));inset-inline-end:12px;display:none;align-items:center;gap:10px;
      padding:8px 16px 8px 10px;border:1px solid rgba(255,255,255,.18);border-radius:999px;cursor:pointer;
      background:linear-gradient(135deg,#2a2350,#17142c);color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.45);backdrop-filter:blur(10px)}
    #vyCallMini .vy-mini-ic{width:34px;height:34px;border-radius:50%;background:#25d366;color:#062b14;display:grid;place-items:center;flex:0 0 auto}
    #vyCallMini .vy-mini-txt{display:grid;line-height:1.15;text-align:start}
    #vyCallMini .vy-mini-name{font-size:13px;font-weight:800;max-width:132px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #vyCallMini .vy-mini-time{font-size:11px;opacity:.85;font-variant-numeric:tabular-nums}
    body.vy-call-active{overflow:hidden}
    /* In-chat call history cards */
    #vyCallHistoryStrip{flex:0 0 auto;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--surface)}
    #vyCallHistoryStrip .vy-ch-title{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:6px}
    #vyCallHistoryStrip .vy-ch-title button{border:0;background:none;color:var(--accent);font-size:11px;font-weight:800;cursor:pointer}
    #vyCallHistoryStrip .vy-ch-scroll{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
    #vyCallHistoryStrip .vy-ch-scroll::-webkit-scrollbar{display:none}
    #vyCallHistoryStrip .vy-call-card{flex:0 0 auto;min-width:158px;max-width:210px;display:grid;grid-template-columns:30px 1fr;grid-template-rows:auto auto auto;
      column-gap:8px;row-gap:2px;padding:9px 10px;border-radius:12px;background:var(--surface2);border:1px solid var(--line)}
    #vyCallHistoryStrip .vy-call-card .ic{grid-row:1/4;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;
      font-size:15px;background:rgba(var(--accent-rgb,114,87,232),.14);color:var(--accent)}
    #vyCallHistoryStrip .vy-call-card.missed .ic{background:rgba(224,57,93,.16);color:#e0395d}
    #vyCallHistoryStrip .vy-call-card b{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #vyCallHistoryStrip .vy-call-card .st{font-size:11px;opacity:.85;display:flex;align-items:center;gap:4px}
    #vyCallHistoryStrip .vy-call-card.missed .st{color:#e0395d;font-weight:800}
    #vyCallHistoryStrip .vy-call-card small{font-size:10px;opacity:.65}
    #vyCallHistoryStrip .vy-call-card button{grid-column:2;justify-self:start;margin-top:3px;border:0;background:transparent;
      color:var(--accent);font-size:11px;font-weight:800;cursor:pointer;padding:2px 0}
    #vyCallHistoryStrip .vy-ch-empty{font-size:11.5px;opacity:.7;padding:4px 0}
    .vy-call-modal{display:grid;gap:10px}
    .vy-call-stage{position:relative;background:#0b0b12;border-radius:16px;overflow:hidden;min-height:230px;display:grid;place-items:center}
    .vy-call-stage video{width:100%;max-height:52vh;background:#000;display:block}
    .vy-call-stage .vy-call-remote{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .vy-call-stage .vy-call-local{position:absolute;bottom:10px;inset-inline-end:10px;width:100px;height:130px;object-fit:cover;border-radius:12px;border:2px solid #fff3}
    .vy-call-photo{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-weight:800;background:linear-gradient(160deg,#2b2340,#0b0b12)}
    .vy-call-controls{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
    .vy-call-status{text-align:center;font-weight:800;color:var(--muted)}
    .vy-chat-settings .vy-chat-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
    .vy-chat-settings .vy-chat-row .btn{font-size:12px;padding:8px 12px}
    .bubble .vy-msg-video{max-width:190px;max-height:190px;border-radius:12px;display:block;margin-top:4px;background:#000}
    /* per-chat theme picker */
    .vy-theme-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}
    .vy-theme-card{display:grid;gap:4px;justify-items:center;padding:10px 6px;border-radius:14px;border:2px solid var(--line);background:var(--surface2);color:var(--text);cursor:pointer}
    .vy-theme-card.active{border-color:var(--accent);background:rgba(var(--accent-rgb),.12)}
    .vy-theme-emoji{font-size:22px;line-height:1}
    .vy-theme-name{font-size:11px;font-weight:800;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
    .vy-theme-mini{display:flex;gap:4px}
    .vy-theme-mini i{width:15px;height:15px;border-radius:50%;display:block;border:1px solid var(--line)}
    .vy-theme-custom{display:flex;gap:10px;margin-top:12px}
    .vy-theme-custom input[type=color]{width:100%;height:38px;border:1px solid var(--line);border-radius:10px;background:transparent;padding:2px}
    #chatMessages[data-vy-theme="1"]{background:var(--vy-chat-bg,transparent)}
    #chatMessages[data-vy-theme="1"] .bubble{background:var(--vy-bub-in,var(--surface2));color:var(--vy-bub-in-txt,var(--text));transition:background .3s ease,color .3s ease}
    #chatMessages[data-vy-theme="1"] .bubble.mine{background:var(--vy-bub-out,var(--accent));color:var(--vy-bub-out-txt,#fff)}
    `;
    document.head.append(st);
  }

  /* ------------------------------------------------------------------ */
  /* Message rendering (text, image, audio, handwriting)                */
  /* ------------------------------------------------------------------ */
  function strokeSVG(body) {
    let data;
    try { data = typeof body === 'string' ? JSON.parse(body) : body; } catch { return ''; }
    const strokes = (data && data.strokes) || [];
    if (!strokes.length) return '';
    const W = 190, H = 140;
    const paths = strokes.map(s => {
      const pts = s.pts || [];
      if (!pts.length) return '';
      const d = pts.map((p, i) => (i ? 'L' : 'M') + (p[0] * W).toFixed(1) + ' ' + (p[1] * H).toFixed(1)).join(' ');
      return `<path d="${d}" fill="none" stroke="${esc(s.c || '#111')}" stroke-width="${Math.max(1, (s.w || 3) * (W / 260) * 1.6).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join('');
    return `<svg class="vy-msg-stroke" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${paths}</svg>`;
  }

  function bubbleHTML(m) {
    const mine = m.sender_id === (me() && me().id);
    const type = m.message_type || 'text';
    const text = m.content || m.body || '';
    let inner = '';
    if (type === 'image' || (!type && m.media_url && /\.(png|jpe?g|webp|gif)/i.test(m.media_url))) {
      inner = `<img class="vy-msg-img" src="${esc(m.media_url)}" alt="" loading="lazy">${text ? '<div>' + esc(text) + '</div>' : ''}`;
    } else if (type === 'video' || (type !== 'audio' && m.media_url && /\.(mp4|m4v|mov|webm|ogv)/i.test(m.media_url))) {
      inner = `<video class="vy-msg-video" src="${esc(m.media_url)}" controls playsinline preload="metadata"></video>${text ? '<div>' + esc(text) + '</div>' : ''}`;
    } else if (type === 'audio' || (m.media_url && /\.(webm|ogg|mp3|m4a|wav)/i.test(m.media_url))) {
      inner = `<audio controls src="${esc(m.media_url)}"></audio>`;
    } else if (type === 'stroke' || (m.body && /"strokes"/.test(String(m.body)))) {
      inner = strokeSVG(m.body || m.content);
    } else {
      inner = esc(text);
    }
    return `<div class="bubble ${mine ? 'mine' : ''}" dir="auto">${inner}</div>`;
  }

  let rendering = false;
  async function renderMessages() {
    const box = $('chatMessages');
    const conv = BR.state.activeChat;
    if (!box || !conv || !me()) return;
    rendering = true;
    try {
      const rows = await api(`/rest/v1/messages?conversation_id=eq.${encodeURIComponent(conv)}&select=*&order=created_at.asc&limit=100`);
      box.innerHTML = rows.map(bubbleHTML).join('') || `<div class="small muted">${esc(T('headTitle'))}</div>`;
      applyChatTheme();
      box.scrollTop = box.scrollHeight;
    } catch (e) {
      box.innerHTML = `<div class="small muted">${esc(e.message)}</div>`;
    } finally {
      setTimeout(() => { rendering = false; }, 60);
    }
  }
  function watchMessages() {
    const box = $('chatMessages');
    if (!box || box.dataset.vyWatched) return;
    box.dataset.vyWatched = '1';
    const obs = new MutationObserver(() => { if (!rendering) renderMessages(); });
    obs.observe(box, { childList: true });
  }

  /* ------------------------------------------------------------------ */
  /* Sending helpers                                                    */
  /* ------------------------------------------------------------------ */
  async function postMessage(fields) {
    if (window.VYBORA_CHAT_UI && typeof window.VYBORA_CHAT_UI.sendPayload === 'function') {
      return window.VYBORA_CHAT_UI.sendPayload(fields);
    }
    const conv = BR.state.activeChat;
    if (!conv || !me()) { BR.toast(T('needChat')); return false; }
    await api('/rest/v1/messages', {
      method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(Object.assign({ conversation_id: conv, sender_id: me().id }, fields))
    });
    await renderMessages();
    return true;
  }
  async function sendText() {
    const input = $('chatInput');
    const text = input ? input.value.trim() : '';
    if (!text) return;
    input.value = '';
    try { await postMessage({ message_type: 'text', body: text }); }
    catch (e) { BR.toast(e.message); }
  }
  async function sendImage(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { BR.toast(T('pickImageOnly')); return; }
    try {
      BR.toast(T('uploading'));
      const url = await up(file, 'chat');
      await postMessage({ message_type: 'image', body: '', media_url: url });
      BR.toast(T('sent'));
    } catch (e) { BR.toast(e.message); }
  }
  async function sendVideo(file) {
    if (!file) return;
    if (!file.type.startsWith('video/')) { BR.toast(T('videoOnly')); return; }
    try {
      BR.toast(T('uploading'));
      const url = await up(file, 'chat');
      await postMessage({ message_type: 'video', body: '', media_url: url });
      BR.toast(T('videoSent'));
    } catch (e) { BR.toast(e.message); }
  }

  /* ------------------------------------------------------------------ */
  /* Emoji picker                                                       */
  /* ------------------------------------------------------------------ */
  const EMOJIS = ['😀','😁','😂','🤣','😊','😍','😘','😎','🤩','🥳','😇','🙂','😉','😌','😴','🤗','🤔','🤨','😐','😏','😢','😭','😡','🥺','😱','👍','👎','👏','🙌','🙏','💪','🤝','✌️','👋','❤️','🔥','✨','🎉','💯','💜','💔','⭐','🌟','🌈','☀️','🌙','⚡','🍀','🌸','🎁','🎵','🎮','⚽','🏆','📷','🎙️','💬','📍','✅','❌','💡','🚀'];
  function emojiPop() {
    let pop = $('vyEmojiPop');
    if (pop) { pop.remove(); return; }
    const compose = $('chatView') && $('chatView').querySelector('.chat-compose');
    if (!compose) return;
    pop = document.createElement('div');
    pop.id = 'vyEmojiPop'; pop.className = 'vy-emoji-pop';
    pop.innerHTML = EMOJIS.map(e => `<button type="button" data-e="${e}">${e}</button>`).join('');
    compose.append(pop);
    pop.querySelectorAll('button').forEach(b => b.onclick = () => {
      const input = $('chatInput');
      if (input) { input.value += b.dataset.e; input.focus(); }
    });
    setTimeout(() => document.addEventListener('click', function outside(ev) {
      if (pop && !pop.contains(ev.target) && !ev.target.closest('#vyEmojiBtn')) { pop.remove(); document.removeEventListener('click', outside); }
    }), 0);
  }

  /* ------------------------------------------------------------------ */
  /* Handwriting pad (vector strokes)                                   */
  /* ------------------------------------------------------------------ */
  function openHandwriting() {
    if (!BR.state.activeChat) { BR.toast(T('needChat')); return; }
    const colors = ['#111111', '#e64d91', '#7257e8', '#1877f2', '#07966f', '#ed7b35'];
    BR.modal(`<div class="modal-head"><h3>✍️ ${esc(T('handwriting'))}</h3><button class="iconbtn" onclick="closeModal()">×</button></div>
      <div class="vy-hand-wrap">
        <div class="vy-hand-tools">
          <button class="btn secondary" id="vyHandPen">${esc(T('pen'))}</button>
          <button class="btn secondary" id="vyHandEraser">${esc(T('eraser'))}</button>
          <span class="small muted">${esc(T('color'))}</span>
          <span id="vyHandColors">${colors.map((c, i) => `<button class="vy-hand-swatch ${i === 0 ? 'active' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}</span>
          <span class="small muted">${esc(T('size'))}</span>
          <input type="range" id="vyHandSize" min="2" max="16" value="4" style="width:90px">
          <button class="btn ghost" id="vyHandUndo">${esc(T('undo'))}</button>
          <button class="btn ghost" id="vyHandRedo">${esc(T('redo'))}</button>
          <button class="btn ghost" id="vyHandClear">${esc(T('clear'))}</button>
        </div>
        <canvas id="vyHandCanvas" class="vy-hand-canvas" width="680" height="520"></canvas>
        <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel') || 'Cancel')}</button><button class="btn" id="vyHandSend">${esc(T('sendHand'))}</button></div>
      </div>`);

    const cv = $('vyHandCanvas'), ctx = cv.getContext('2d');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    let strokes = [], redoStack = [], cur = null, drawing = false;
    let color = colors[0], width = 4, eraser = false;

    const bg = () => { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height); };
    const redraw = () => {
      bg();
      strokes.forEach(s => {
        ctx.strokeStyle = s.eraser ? '#ffffff' : s.c;
        ctx.lineWidth = s.eraser ? s.w * 2.4 : s.w;
        ctx.beginPath();
        s.pts.forEach((p, i) => { const x = p[0] * cv.width, y = p[1] * cv.height; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.stroke();
      });
    };
    const toNorm = e => {
      const r = cv.getBoundingClientRect();
      return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))];
    };
    const commitLine = () => {
      if (cur && cur.pts.length > 1) { strokes.push(cur); redoStack = []; }
      cur = null;
    };
    cv.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch { }
      drawing = true;
      cur = { c: color, w: width, eraser, pts: [toNorm(e)] };
      redraw();
      const p = toNorm(e); ctx.beginPath(); ctx.arc(p[0] * cv.width, p[1] * cv.height, (eraser ? width * 1.2 : width / 2), 0, 7); ctx.fillStyle = eraser ? '#fff' : color; ctx.fill();
    });
    cv.addEventListener('pointermove', e => {
      if (!drawing || !cur) return;
      cur.pts.push(toNorm(e));
      redraw();
    });
    const endStroke = () => { if (drawing) { commitLine(); drawing = false; redraw(); } };
    cv.addEventListener('pointerup', endStroke);
    cv.addEventListener('pointerleave', endStroke);
    cv.addEventListener('pointercancel', endStroke);

    $('vyHandPen').onclick = () => { eraser = false; $('vyHandPen').classList.add('active'); $('vyHandEraser').classList.remove('active'); };
    $('vyHandEraser').onclick = () => { eraser = true; $('vyHandEraser').classList.add('active'); $('vyHandPen').classList.remove('active'); };
    $('vyHandColors').querySelectorAll('button').forEach(b => b.onclick = () => {
      color = b.dataset.c; eraser = false;
      $('vyHandColors').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
    });
    $('vyHandSize').oninput = e => { width = Number(e.target.value); };
    $('vyHandUndo').onclick = () => { const s = strokes.pop(); if (s) { redoStack.push(s); redraw(); } };
    $('vyHandRedo').onclick = () => { const s = redoStack.pop(); if (s) { strokes.push(s); redraw(); } };
    $('vyHandClear').onclick = () => { strokes = []; redoStack = []; redraw(); };
    $('vyHandSend').onclick = async () => {
      if (!strokes.length) { BR.toast(T('emptySketch')); return; }
      const payload = { v: 1, strokes };
      BR.closeModal();
      try { await postMessage({ message_type: 'stroke', body: JSON.stringify(payload) }); BR.toast(T('sketchSent')); }
      catch (e) { BR.toast(e.message); }
    };
    redraw();
  }

  /* ------------------------------------------------------------------ */
  /* Chat compose enhancements                                          */
  /* ------------------------------------------------------------------ */
  function enhanceCompose() {
    if (window.VYBORA_CHAT_UI) return;
    const view = $('chatView');
    if (!view) return;
    const compose = view.querySelector('.chat-compose');
    if (!compose || compose.dataset.vyChat === '1') return;
    compose.dataset.vyChat = '1';
    compose.style.position = 'relative';

    const file = document.createElement('input');
    file.type = 'file'; file.accept = 'image/*'; file.id = 'vyChatImageInput'; file.className = 'hidden';
    const vfile = document.createElement('input');
    vfile.type = 'file'; vfile.accept = 'video/*'; vfile.id = 'vyChatVideoInput'; vfile.className = 'hidden';
    const extra = document.createElement('div');
    extra.className = 'vy-chat-extra';
    extra.innerHTML = `<button type="button" class="iconbtn" id="vyEmojiBtn" title="${esc(T('emoji'))}">😊</button>
      <button type="button" class="iconbtn" id="vyChatImgBtn" title="${esc(T('image'))}">📷</button>
      <button type="button" class="iconbtn" id="vyChatVideoBtn" title="${esc(T('video'))}">🎬</button>
      <button type="button" class="iconbtn" id="vyChatHandBtn" title="${esc(T('hand'))}">✍️</button>`;
    compose.insertBefore(file, compose.firstChild);
    compose.insertBefore(vfile, compose.firstChild);
    compose.insertBefore(extra, compose.firstChild);

    $('vyEmojiBtn').onclick = emojiPop;
    $('vyChatImgBtn').onclick = () => file.click();
    $('vyChatVideoBtn').onclick = () => vfile.click();
    $('vyChatHandBtn').onclick = openHandwriting;
    file.onchange = () => { const f = file.files && file.files[0]; file.value = ''; if (f) sendImage(f); };
    vfile.onchange = () => { const f = vfile.files && vfile.files[0]; vfile.value = ''; if (f) sendVideo(f); };

    // Rebind the send button so media messages render correctly.
    const sendBtn = $('sendMessage');
    if (sendBtn) sendBtn.onclick = sendText;
    const input = $('chatInput');
    if (input) input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendText(); } };

    // Call + chat-theme buttons in the chat header.
    const head = view.querySelector('.panel');
    if (head && !head.querySelector('.vy-call-btns')) {
      const wrap = document.createElement('div');
      wrap.className = 'vy-call-btns';
      wrap.innerHTML = `<button type="button" class="iconbtn" id="vyChatThemeBtn" title="${esc(T('themeTitle'))}">🎨</button>
        <button type="button" class="iconbtn" id="vyCallAudio" title="${esc(T('callAudio'))}">📞</button>
        <button type="button" class="iconbtn" id="vyCallVideo" title="${esc(T('callVideo'))}">🎥</button>`;
      head.append(wrap);
      $('vyChatThemeBtn').onclick = openThemePicker;
      $('vyCallAudio').onclick = () => startCall('audio');
      $('vyCallVideo').onclick = () => startCall('video');
    }
    watchMessages();
    applyChatTheme();
  }

  /* ------------------------------------------------------------------ */
  /* WebRTC calls (Supabase signaling table: vy_call_signals)           */
  /* ------------------------------------------------------------------ */
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  let callPoller = null, lastSeenCall = 0, signalingOk = null;
  const seenCallIds = new Set();

  function resolveConvId(explicitConvId) {
    return explicitConvId ||
      (BR && BR.state && (BR.state.activeChat || BR.state.convId)) ||
      (window.VYBORA_CHAT_UI && typeof window.VYBORA_CHAT_UI.getConvId === 'function' && window.VYBORA_CHAT_UI.getConvId()) ||
      null;
  }

  const callLabel = kind => T(kind === 'video' ? 'videoCall' : 'voiceCall');

  // Guarded icon helper: the SVG icon set (window.VYBORA_ICONS) is an additive
  // module, so degrade gracefully to an empty string if it is not loaded yet.
  const callIco = (name, size) => {
    const I = window.VYBORA_ICONS;
    return (I && typeof I.ico === 'function') ? I.ico(name, size || 22) : '';
  };

  /* ---- full-screen overlay mounted directly on <body> ---- */
  function getCallOverlay() {
    if (!$('vyCallOverlayStyles')) {
      const st = document.createElement('style');
      st.id = 'vyCallOverlayStyles';
      st.textContent = `
        @media (max-width:560px){
          #vyCallOverlay .vy-co-local{width:78px;height:108px;bottom:104px;inset-inline-end:10px}
          #vyCallOverlay .vy-co-btn{width:54px;height:54px;font-size:19px}
          #vyCallOverlay .vy-co-btn.accept,#vyCallOverlay .vy-co-btn.danger{width:62px;height:62px}
          #vyCallOverlay .vy-co-top{padding-top:8vh}
        }`;
      document.head.appendChild(st);
    }
    let ov = $('vyCallOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'vyCallOverlay';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      document.body.appendChild(ov);
    }
    return ov;
  }

  function showCallOverlay(html) {
    const ov = getCallOverlay();
    ov.innerHTML = html;
    ov.style.display = 'flex';
    document.body.classList.add('vy-call-active');
    return ov;
  }
  function hideCallOverlay() {
    stopCallTones();
    const ov = $('vyCallOverlay');
    if (ov) { ov.innerHTML = ''; ov.style.display = 'none'; }
    document.body.classList.remove('vy-call-active');
    hideCallMini();
  }
  const callOnOverlay = () => !!($('vyCallOverlay') && $('vyCallOverlay').style.display === 'flex');

  /* ---- Minimize: hide the full overlay, show a floating "call in progress"
     pill. The call keeps running; tapping the pill restores the overlay. ---- */
  function syncCallMini() {
    const pill = $('vyCallMini');
    if (!pill) return;
    const nameEl = $('vyCallPeerName');
    const timerEl = $('vyCallTimer');
    const n = pill.querySelector('.vy-mini-name');
    if (n) n.textContent = (nameEl && nameEl.textContent) || T('caller');
    const t = pill.querySelector('.vy-mini-time');
    if (t && timerEl) t.textContent = timerEl.textContent || '00:00';
  }
  function showCallMini() {
    const ov = $('vyCallOverlay');
    if (ov) ov.style.display = 'none';
    document.body.classList.remove('vy-call-active');
    let pill = $('vyCallMini');
    if (!pill) {
      pill = document.createElement('button');
      pill.id = 'vyCallMini';
      pill.type = 'button';
      pill.setAttribute('aria-label', T('minimize'));
      pill.innerHTML = '<span class="vy-mini-ic">' + callIco('phone', 18) + '</span>' +
        '<span class="vy-mini-txt"><b class="vy-mini-name"></b><span class="vy-mini-time">00:00</span></span>';
      pill.onclick = restoreCallOverlay;
      document.body.appendChild(pill);
    }
    syncCallMini();
    pill.style.display = 'flex';
  }
  function restoreCallOverlay() {
    const ov = $('vyCallOverlay');
    if (ov) { ov.style.display = 'flex'; document.body.classList.add('vy-call-active'); }
    hideCallMini();
  }
  function hideCallMini() {
    const pill = $('vyCallMini');
    if (pill) pill.remove();
  }

  /* ---- Web Audio ring tones (respect Master Sound + Messaging Settings) ---- */
  let activeRingKey = null;
  function startCallTone(which) {
    try {
      if (which === 'ringback') { activeRingKey = 'ringback'; window.VYBORA_SOUNDS?.startLoop?.('ringback'); return; }
      const MS = window.VYBORA_MSG_SETTINGS;
      if (MS && MS.get && MS.get('dnd')) { activeRingKey = null; return; }        // Do Not Disturb
      const name = (MS && MS.get && MS.get('callRingtone')) || 'crystal_ringtone';
      if (name === 'none') { activeRingKey = null; return; }
      activeRingKey = name;
      window.VYBORA_SOUNDS?.startLoop?.(name);
    } catch { }
  }
  function stopCallTone(which) {
    try {
      if (which === 'ringback') { window.VYBORA_SOUNDS?.stopLoop?.('ringback'); return; }
      if (activeRingKey) { window.VYBORA_SOUNDS?.stopLoop?.(activeRingKey); activeRingKey = null; }
    } catch { }
  }
  function stopCallTones() { stopCallTone('ringtone'); stopCallTone('ringback'); }

  function callModal(kind, title, opts) {
    const o = opts || {};
    const label = title || callLabel(kind);
    const incoming = !!o.incoming;
    const video = kind === 'video';
    return `<div class="vy-co-media" id="vyCallStageWrap">
        <div class="vy-co-photo" id="vyCallPhoto">${esc(T('caller'))}</div>
        <video class="vy-co-remote ${video ? '' : 'hidden'}" id="vyCallRemote" autoplay playsinline></video>
        <audio id="vyCallRemoteAudio" autoplay playsinline></audio>
        <video class="vy-co-local ${video ? '' : 'hidden'}" id="vyCallLocal" autoplay playsinline muted></video>
      </div>
      <button class="vy-co-min" id="vyCallMinBtn" type="button" aria-label="${esc(T('minimize'))}" title="${esc(T('minimize'))}">${callIco('minimize', 22)}</button>
      <div class="vy-co-top">
        <div class="vy-co-name" id="vyCallPeerName">${esc(label)}</div>
        <div class="vy-co-label">${esc(label)}</div>
        <div class="vy-co-status" id="vyCallStatus">${esc(incoming ? T('incoming') : T('ringing'))}</div>
        <div class="vy-co-timer" id="vyCallTimer">00:00</div>
      </div>
      <div class="vy-co-controls">
        ${incoming
          ? `<button class="vy-co-btn danger" id="vyDecline" type="button" aria-label="${esc(T('decline'))}">${callIco('close', 24)}</button>
             <button class="vy-co-btn accept" id="vyAccept" type="button" aria-label="${esc(T('accept'))}">${callIco('phone', 24)}</button>`
          : `<button class="vy-co-btn active" id="vyCallMute" type="button" title="${esc(T('mute'))}" aria-label="${esc(T('mute'))}">${callIco('mic', 22)}</button>
             ${video
              ? `<button class="vy-co-btn" id="vyCallCamToggle" type="button" title="${esc(T('camOff'))}" aria-label="${esc(T('camOff'))}">${callIco('video', 22)}</button>
                 <button class="vy-co-btn" id="vyCallCam" type="button" title="Flip camera" aria-label="Flip camera">${callIco('switch-cam', 22)}</button>`
              : `<button class="vy-co-btn" id="vyCallSpeaker" type="button" title="${esc(T('speaker'))}" aria-label="${esc(T('speaker'))}">${callIco('speaker-off', 22)}</button>`}
             <button class="vy-co-btn danger" id="vyCallEnd" type="button" title="${esc(T('end'))}" aria-label="${esc(T('end'))}">${callIco('phone-off', 24)}</button>`}
      </div>
      <div class="vy-co-caption">${esc(incoming ? T('accept') + ' / ' + T('decline') : T('end'))}</div>`;
  }

  /* Incoming-call screen: same full-screen treatment, with Accept / Decline. */
  function incomingCallModal(peerName, peerAvatar, kind) {
    const initial = esc((peerName || 'V').trim().charAt(0).toUpperCase() || 'V');
    const avHtml = peerAvatar
      ? '<img src="' + esc(peerAvatar) + '" alt="" onerror="this.style.display=\'none\';var n=this.nextElementSibling;if(n)n.style.display=\'grid\'"><div style="display:none">' + initial + '</div>'
      : initial;
    return `<div class="vy-co-media"></div>
      <div class="vy-co-top">
        <div class="vy-co-photo" id="vyCallPhoto">${avHtml}</div>
        <div class="vy-co-name" id="vyCallPeerName">${esc(peerName || T('caller'))}</div>
        <div class="vy-co-label">${esc(callLabel(kind))}</div>
        <div class="vy-co-status" id="vyCallStatus">${esc(T('incoming'))}</div>
        <div class="vy-co-timer" id="vyCallTimer">00:00</div>
      </div>
      <div class="vy-co-controls">
        <button class="vy-co-btn danger" id="vyDecline" type="button" aria-label="${esc(T('decline'))}">${callIco('close', 24)}</button>
        <button class="vy-co-btn accept" id="vyAccept" type="button" aria-label="${esc(T('accept'))}">${callIco('phone', 24)}</button>
      </div>
      <div class="vy-co-caption">${esc(T('accept'))} · ${esc(T('decline'))}</div>`;
  }

  /* Close helper used by every call path so tones and the overlay never stick. */
  async function closeCallUi(status, sigId) {
    stopCallTones();
    if (sigId && status) {
      try { await signalPatchSmart(sigId, { status, ended_at: new Date().toISOString() }); } catch { }
      signalBroadcast(activeCall?.convId, 'call_end', { id: sigId, status });
    }
    hideCallOverlay();
    try { BR.closeModal?.(); } catch { }
  }

  async function signalInsert(row) {
    return api('/rest/v1/vy_call_signals', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) });
  }
  async function signalPatch(id, patch) {
    return api(`/rest/v1/vy_call_signals?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
  }
  async function signalGet(id) {
    const r = await api(`/rest/v1/vy_call_signals?id=eq.${encodeURIComponent(id)}&select=*&limit=1`);
    return r[0] || null;
  }

  /* The live table predates the call-history columns. These wrappers keep the
     app working before the SQL upgrade is applied, and use the richer fields
     automatically once they exist. */
  async function signalInsertSmart(row) {
    try { return await signalInsert(row); }
    catch (e) {
      const lean = { ...row };
      delete lean.receiver_id;
      return await signalInsert(lean);
    }
  }
  async function signalPatchSmart(id, patch) {
    try { return await signalPatch(id, patch); }
    catch (e) {
      const lean = { ...patch };
      ['duration_seconds', 'ended_at', 'ended_by', 'receiver_id'].forEach(k => delete lean[k]);
      if (!Object.keys(lean).length) return null;
      return await signalPatch(id, lean);
    }
  }

  /* Supabase Realtime signaling. REST rows remain the durable source of truth;
     broadcast makes answer/ICE/end arrive immediately on both peers. */
  function signalBroadcast(convId, type, payload) {
    try { window.VYBORA_REALTIME_SEND?.(convId, 'vy_call_signal', { type, ...payload }); } catch (e) { }
  }

  function applyRealtimeCallSignal(sig) {
    if (!sig || !activeCall || sig.id !== activeCall.sigId) return;
    const pc = activeCall.pc;
    if (!pc) return;
    const queueIce = raw => {
      let list = [];
      try { list = JSON.parse(raw || '[]'); } catch { return; }
      const seen = activeCall.remoteIceSeen || (activeCall.remoteIceSeen = new Set());
      const pending = activeCall.pendingIce || (activeCall.pendingIce = []);
      list.forEach(c => {
        const key = JSON.stringify(c);
        if (seen.has(key)) return;
        seen.add(key);
        pending.push(c);
      });
      flushIce();
    };
    const flushIce = async () => {
      if (!pc.currentRemoteDescription) return;
      const pending = activeCall.pendingIce || [];
      while (pending.length) {
        const c = pending.shift();
        try { await pc.addIceCandidate(c); } catch { }
      }
    };
    if ((sig.type === 'call_answer' || sig.answer) && sig.answer && !pc.currentRemoteDescription) {
      stopCallTone('ringback');
      pc.setRemoteDescription(JSON.parse(sig.answer)).then(async () => {
        const st = $('vyCallStatus'); if (st && pc.connectionState !== 'connected') st.textContent = T('connecting');
        await flushIce();
      }).catch(() => { });
    }
    if (sig.callee_ice) queueIce(sig.callee_ice);
    if (sig.type === 'call_end' || sig.status === 'ended' || sig.status === 'rejected' || sig.status === 'declined') {
      try { activeCall.endNow?.(); } catch { }
    }
  }

  let callSignalListenerBound = false;
  function bindCallSignalListener() {
    if (callSignalListenerBound) return;
    callSignalListenerBound = true;
    window.addEventListener('vybora-call-signal', e => applyRealtimeCallSignal(e.detail));
  }

  function callModalHTML(kind, title) {
    return `<div class="modal-head"><h3>${kind === 'video' ? '🎥' : '📞'} ${esc(title)}</h3><button class="iconbtn" onclick="closeModal()">×</button></div>
      <div class="vy-call-modal">
        <div class="vy-call-status" id="vyCallStatus">${esc(T('ringing'))}</div>
        <div class="vy-call-stage">
          <div class="vy-call-photo" id="vyCallPhoto">${esc(T('caller'))}</div>
          <video class="vy-call-remote ${kind === 'video' ? '' : 'hidden'}" id="vyCallRemote" autoplay playsinline></video>
          <video class="vy-call-local ${kind === 'video' ? '' : 'hidden'}" id="vyCallLocal" autoplay playsinline muted></video>
        </div>
        <div class="vy-call-controls">
          <button class="btn secondary" id="vyCallMute">${esc(T('mute'))}</button>
          <button class="btn secondary ${kind === 'video' ? '' : 'hidden'}" id="vyCallCam">${esc(T('camOff'))}</button>
          <button class="btn danger" id="vyCallEnd">${esc(T('end'))}</button>
        </div>
      </div>`;
  }

  async function getMedia(kind) {
    return navigator.mediaDevices.getUserMedia(kind === 'video' ? { audio: true, video: { facingMode: 'user' } } : { audio: true });
  }

  function attachCallControls(pc, stream, kind) {
    let muted = false, camOff = false;
    const local = $('vyCallLocal');
    if (local && kind === 'video') local.srcObject = stream;
    $('vyCallMute').onclick = () => {
      muted = !muted;
      stream.getAudioTracks().forEach(t => t.enabled = !muted);
      $('vyCallMute').textContent = muted ? T('unmute') : T('mute');
    };
    const camBtn = $('vyCallCam');
    if (camBtn) camBtn.onclick = () => {
      const vt = stream.getVideoTracks(); if (!vt.length) return;
      camOff = !camOff; vt.forEach(t => t.enabled = !camOff);
      camBtn.textContent = camOff ? T('camOn') : T('camOff');
    };
    $('vyCallEnd').onclick = () => { try { pc.close(); } catch { } stream.getTracks().forEach(t => t.stop()); clearInterval(callPoller); BR.closeModal(); BR.toast(T('callEnded')); };
  }

  async function resolvePeer(convId) {
    try {
      const mems = await api('/rest/v1/conversation_members?conversation_id=eq.' + encodeURIComponent(convId) + '&select=user_id');
      const other = (mems || []).map(m => m.user_id).find(id => id && me() && id !== me().id);
      if (!other) return { id: null, name: T('caller'), avatar: '' };
      const ps = await api('/rest/v1/profiles?id=eq.' + encodeURIComponent(other) + '&select=id,full_name,avatar_url&limit=1');
      const p = (ps && ps[0]) || {};
      return { id: other, name: p.full_name || T('caller'), avatar: p.avatar_url || '' };
    } catch { return { id: null, name: T('caller'), avatar: '' }; }
  }

  function callErrMessage(e) {
    const msg = String((e && (e.message || e.error_description || e.msg)) || e || '');
    const low = msg.toLowerCase();
    if ((e && e.isNetwork) || low.includes('failed to fetch') || low.includes('networkerror') || low.includes('load failed') || low.includes('network')) return T('callFailed') + ': ' + msg;
    if (low.includes('vy_call_signals') || (low.includes('relation') && low.includes('does not exist'))) return T('callUnavailable');
    if (low.includes('notallowederror') || (low.includes('permission') && low.includes('denied')) || low.includes('permission dismissed')) return T('callFailed') + ': ' + (msg || 'permission denied');
    if (low.includes('jwt') || low.includes('policy') || low.includes('rls') || low.includes('401') || low.includes('403')) return T('callFailed') + ': ' + msg;
    return T('callFailed') + (msg ? (': ' + msg) : '');
  }

  function wireCallUi(pc, stream, kind, sigId, peer) {
    let muted = false, camOff = false, facing = 'user', speakerOn = false;
    const local = $('vyCallLocal');
    if (local && kind === 'video') local.srcObject = stream;
    const nameEl = $('vyCallPeerName'); if (nameEl && peer && peer.name) nameEl.textContent = peer.name;
    const muteBtn = $('vyCallMute');
    if (muteBtn) {
      const renderMute = () => {
        muteBtn.innerHTML = callIco(muted ? 'mic-off' : 'mic', 22);
        muteBtn.classList.toggle('active', !muted);
        muteBtn.classList.toggle('muted', muted);
        muteBtn.title = muted ? T('unmute') : T('mute');
        muteBtn.setAttribute('aria-label', muteBtn.title);
      };
      renderMute();
      muteBtn.onclick = () => {
        muted = !muted;
        stream.getAudioTracks().forEach(t => t.enabled = !muted);
        renderMute();
      };
    }
    const camToggleBtn = $('vyCallCamToggle');
    if (camToggleBtn && kind === 'video') {
      const renderCam = () => {
        camToggleBtn.innerHTML = callIco(camOff ? 'video-off' : 'video', 22);
        camToggleBtn.classList.toggle('off', camOff);
        camToggleBtn.title = camOff ? T('camOn') : T('camOff');
        camToggleBtn.setAttribute('aria-label', camToggleBtn.title);
      };
      renderCam();
      camToggleBtn.onclick = () => {
        const vt = stream.getVideoTracks(); if (!vt.length) return;
        camOff = !camOff;
        vt.forEach(t => t.enabled = !camOff);
        renderCam();
      };
    }
    const camBtn = $('vyCallCam');
    if (camBtn && kind === 'video') {
      camBtn.onclick = async () => {
        try {
          const cur = stream.getVideoTracks()[0];
          facing = (facing === 'user') ? 'environment' : 'user';
          const ns = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false });
          const nt = ns.getVideoTracks()[0];
          if (!nt) return;
          if (cur) { stream.removeTrack(cur); cur.stop(); }
          stream.addTrack(nt);
          const sender = pc.getSenders().find(s => s.track && s.track.kind === 'video');
          if (sender) await sender.replaceTrack(nt);
          if (local) local.srcObject = stream;
        } catch (e) { BR.toast(callErrMessage(e)); }
      };
    }
    const spkBtn = $('vyCallSpeaker');
    if (spkBtn) {
      const renderSpk = () => {
        spkBtn.innerHTML = callIco(speakerOn ? 'speaker' : 'speaker-off', 22);
        spkBtn.classList.toggle('active', speakerOn);
        spkBtn.title = speakerOn ? T('speakerOn') : T('speaker');
        spkBtn.setAttribute('aria-label', speakerOn ? T('speakerOff') : T('speaker'));
      };
      renderSpk();
      // Best-effort routing: toggle local state and, when the browser exposes
      // setSinkId + a labelled loudspeaker output device, apply it. Otherwise
      // this is a visual/state toggle only (never a fake route).
      spkBtn.onclick = async () => {
        speakerOn = !speakerOn;
        renderSpk();
        try {
          const remote = $('vyCallRemoteAudio') || $('vyCallRemote');
          const canSink = remote && typeof remote.setSinkId === 'function' &&
            typeof HTMLMediaElement !== 'undefined' && HTMLMediaElement.prototype &&
            typeof HTMLMediaElement.prototype.setSinkId === 'function';
          if (canSink) {
            let target = '';
            if (speakerOn && navigator.mediaDevices && typeof navigator.mediaDevices.enumerateDevices === 'function') {
              const devs = await navigator.mediaDevices.enumerateDevices();
              const spk = devs.find(d => d.kind === 'audiooutput' && /speaker|loudspeaker|horn/i.test(d.label || ''));
              if (spk) target = spk.deviceId;
            }
            await remote.setSinkId(target);
          }
        } catch { /* unsupported -> state toggle only */ }
      };
    }
    const minBtn = $('vyCallMinBtn');
    if (minBtn) {
      minBtn.innerHTML = callIco('minimize', 22);
      minBtn.onclick = () => showCallMini();
    }
    const fullBtn = $('vyCallFull');
    if (fullBtn) {
      fullBtn.onclick = () => {
        const wrap = $('vyCallStageWrap');
        if (!wrap) return;
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else wrap.requestFullscreen?.().catch(() => {});
      };
    }
    const pipBtn = $('vyCallPip');
    if (pipBtn) {
      pipBtn.onclick = async () => {
        const remote = $('vyCallRemote');
        if (!remote) return;
        try {
          if (document.pictureInPictureElement) await document.exitPictureInPicture();
          else if (remote.srcObject) await remote.requestPictureInPicture();
        } catch {}
      };
    }
    const timerEl = $('vyCallTimer');
    let startedAt = null; let timerIv = null;
    function startTimer() {
      if (timerIv) return;
      startedAt = Date.now();
      timerIv = setInterval(() => {
        const s = Math.floor((Date.now() - startedAt) / 1000);
        const mm = String(Math.floor(s / 60)).padStart(2, '0');
        const ss = String(s % 60).padStart(2, '0');
        if (timerEl) timerEl.textContent = mm + ':' + ss;
        syncCallMini();
      }, 1000);
    }
    function stopTimer() { if (timerIv) { clearInterval(timerIv); timerIv = null; } }
    function watchConnection() {
      const syncConn = () => {
        const cs = pc.connectionState || pc.iceConnectionState;
        const st = $('vyCallStatus');
        if (cs === 'connected' || cs === 'completed') {
          if (st) st.textContent = T('connected');
          stopCallTones();
          startTimer();
          window.VYBORA_SOUNDS?.play?.('crystal_success');
        } else if (cs === 'connecting' || cs === 'checking') {
          if (st) st.textContent = T('connecting');
        } else if (cs === 'disconnected') {
          if (st) st.textContent = T('reconnecting');
          try { pc.restartIce?.(); } catch {}
        } else if (cs === 'failed') {
          if (st) st.textContent = T('callFailed');
        }
      };
      pc.onconnectionstatechange = syncConn;
      pc.oniceconnectionstatechange = syncConn;
    }
    return { startTimer, stopTimer, watchConnection, getSeconds: () => startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0 };
  }

  /* Play the remote track in both the <video> (video calls) and a dedicated
     <audio> element so voice-only calls are audible even with video hidden. */
  function attachRemoteStream(e) {
    const stream = e.streams && e.streams[0];
    if (!stream) return;
    const remote = $('vyCallRemote');
    if (remote) {
      remote.srcObject = stream;
      if (stream.getVideoTracks().length) remote.classList.remove('hidden');
      remote.play?.().catch(() => { });
    }
    const audio = $('vyCallRemoteAudio');
    if (audio) {
      audio.srcObject = stream;
      audio.play?.().catch(() => { });
    }
    const ph = $('vyCallPhoto');
    if (ph) ph.style.display = 'none';
  }

  let activeCall = null; // {sigId, pc, stream, poller}

  async function cleanupCall(sigId, pc, stream, poller, status, ui) {
    try { if (poller) clearInterval(poller); } catch {}
    if (ui && ui.stopTimer) try { ui.stopTimer(); } catch {}
    stopCallTones();
    try { if (pc) pc.close(); } catch {}
    try { if (stream) stream.getTracks().forEach(t => t.stop()); } catch {}
    if (sigId) {
      const patch = { status: status || 'ended', ended_at: new Date().toISOString() };
      try { if (ui && ui.getSeconds) patch.duration_seconds = ui.getSeconds(); } catch { }
      const actor = me()?.id;
      if (actor) patch.ended_by = actor;
      try { await signalPatchSmart(sigId, patch); } catch { }
      signalBroadcast(activeCall?.convId, 'call_end', {
        id: sigId, status: status || 'ended', duration_seconds: patch.duration_seconds || 0
      });
    }
    if (activeCall && (!sigId || activeCall.sigId === sigId)) activeCall = null;
    hideCallOverlay();
  }

  function renderPeerPhoto(peer, kind) {
    const name = (peer && peer.name) || T('caller');
    const avatar = (peer && peer.avatar) || '';
    const initial = esc(String(name).trim().charAt(0).toUpperCase() || 'V');
    const kindLabel = kind === 'video' ? esc(T('videoCall')) : esc(T('voiceCall'));
    const img = avatar
      ? '<img src="' + esc(avatar) + '" alt="" style="width:92px;height:92px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,.5);background:#fff" onerror="this.style.display=\'none\';var n=this.nextElementSibling;if(n)n.style.display=\'grid\'">' +
        '<div class="avatar" style="width:92px;height:92px;font-size:34px;display:none">' + initial + '</div>'
      : '<div class="avatar" style="width:92px;height:92px;font-size:34px;display:grid">' + initial + '</div>';
    return '<div style="display:grid;justify-items:center;gap:10px;text-align:center;padding:16px">' + img +
      '<div class="vy-call-peer-name" style="font-size:18px;font-weight:800">' + esc(name) + '</div>' +
      '<div style="font-size:12px;opacity:.85">' + kindLabel + '</div></div>';
  }

  async function startCall(kind, explicitConvId) {
    const conv = resolveConvId(explicitConvId);
    if (!conv) { BR.toast(T('openFirst')); return; }
    if (!navigator.mediaDevices || !window.RTCPeerConnection) { BR.toast(T('callUnavailable')); return; }
    if (activeCall) { BR.toast('Call already in progress'); return; }
    const peer = await resolvePeer(conv);
    showCallOverlay(callModal(kind));
    const ph0 = $('vyCallPhoto'); if (ph0) ph0.innerHTML = renderPeerPhoto(peer, kind);
    const nameEl0 = $('vyCallPeerName'); if (nameEl0) nameEl0.textContent = peer.name || T('caller');
    const labelEl = document.querySelector('#vyCallOverlay .vy-co-label'); if (labelEl) labelEl.textContent = callLabel(kind);
    startCallTone('ringback');

    let stream;
    try { stream = await getMedia(kind); } catch (e) { stopCallTones(); hideCallOverlay(); BR.toast(callErrMessage(e)); return; }
    const pc = new RTCPeerConnection({ iceServers: ICE });
    stream.getTracks().forEach(t => pc.addTrack(t, stream));
    const ui = wireCallUi(pc, stream, kind, null, peer);
    ui.watchConnection();
    pc.ontrack = attachRemoteStream;

    let sigId = null; let done = false; let poller = null;
    const iceBuf = [];
    pc.onicecandidate = e => {
      if (e.candidate) {
        iceBuf.push(e.candidate.toJSON ? e.candidate.toJSON() : e.candidate);
        if (sigId) {
          signalPatchSmart(sigId, { caller_ice: JSON.stringify(iceBuf) }).catch(() => { });
          signalBroadcast(conv, 'call_ice', { id: sigId, caller_ice: JSON.stringify(iceBuf) });
        }
      }
    };

    const endNow = async () => {
      if (done) return;
      done = true;
      const st = $('vyCallStatus'); if (st) st.textContent = T('callEnded');
      await cleanupCall(sigId, pc, stream, poller, 'ended', ui);
      BR.closeModal(); BR.toast(T('callEnded'));
      refreshCallHistory();
    };
    $('vyCallEnd').onclick = endNow;
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const row = { conversation_id: conv, caller_id: me().id, kind, status: 'ringing', offer: JSON.stringify(offer) };
      if (peer.id) row.receiver_id = peer.id;
      const rows = await signalInsertSmart(row);
      sigId = rows[0].id;
      seenCallIds.add(sigId);
      activeCall = { sigId, convId: conv, pc, stream, poller: null, endNow };
      if (iceBuf.length) {
        signalPatchSmart(sigId, { caller_ice: JSON.stringify(iceBuf) }).catch(() => { });
        signalBroadcast(conv, 'call_ice', { id: sigId, caller_ice: JSON.stringify(iceBuf) });
      }
    } catch (e) {
      await cleanupCall(sigId, pc, stream, null, 'ended', ui);
      const st = $('vyCallStatus'); if (st) st.textContent = callErrMessage(e);
      BR.toast(callErrMessage(e));
      return;
    }

    let lastAnswerIceLen = 0;
    poller = setInterval(async () => {
      if (!sigId || done) return;
      try {
        const row = await signalGet(sigId);
        if (!row) return;
        if (row.status === 'accepted' && row.answer && !pc.currentRemoteDescription) {
          stopCallTone('ringback');
          await pc.setRemoteDescription(JSON.parse(row.answer));
          const st = $('vyCallStatus'); if (st && pc.connectionState !== 'connected') st.textContent = T('connecting');
        }
        if (row.callee_ice) {
          const list = JSON.parse(row.callee_ice || '[]');
          for (let i = lastAnswerIceLen; i < list.length; i++) { try { await pc.addIceCandidate(list[i]); } catch { } }
          lastAnswerIceLen = list.length;
        }
        if (row.status === 'ended' || row.status === 'rejected' || row.status === 'declined') {
          done = true; clearInterval(poller); stopCallTones();
          try { pc.close(); } catch { } try { stream.getTracks().forEach(t => t.stop()); } catch { }
          ui.stopTimer(); activeCall = null; hideCallOverlay();
          BR.toast(T('callEnded')); refreshCallHistory();
        }
      } catch (e) { console.warn('call poll', e); }
    }, 1800);
    if (activeCall) activeCall.poller = poller;
    setTimeout(async () => { if (!done) { done = true; await cleanupCall(sigId, pc, stream, poller, 'ended', ui); BR.toast(T('callEnded')); refreshCallHistory(); } }, 90000);
  }

  async function answerCall(row) {
    if (!navigator.mediaDevices || !window.RTCPeerConnection) { BR.toast(T('callUnavailable')); return; }
    if (activeCall) { BR.toast('Call already in progress'); return; }
    seenCallIds.add(row.id);
    stopCallTones(); // Accept must silence the receiver ringtone immediately.
    let peer = { name: T('caller'), avatar: '' };
    try { const ps = await api('/rest/v1/profiles?id=eq.' + encodeURIComponent(row.caller_id) + '&select=full_name,avatar_url&limit=1'); if (ps && ps[0]) peer = { name: ps[0].full_name || T('caller'), avatar: ps[0].avatar_url || '' }; } catch {}
    showCallOverlay(callModal(row.kind || 'audio'));
    const ph0 = $('vyCallPhoto'); if (ph0) ph0.innerHTML = renderPeerPhoto(peer, row.kind || 'audio');
    const nameEl0 = $('vyCallPeerName'); if (nameEl0) nameEl0.textContent = peer.name || T('caller');
    const labelEl = document.querySelector('#vyCallOverlay .vy-co-label'); if (labelEl) labelEl.textContent = callLabel(row.kind || 'audio');
    const st0 = $('vyCallStatus'); if (st0) st0.textContent = T('connecting');
    let stream;
    try { stream = await getMedia(row.kind || 'audio'); } catch (e) { stopCallTones(); hideCallOverlay(); BR.toast(callErrMessage(e)); return; }
    const pc = new RTCPeerConnection({ iceServers: ICE });
    stream.getTracks().forEach(t => pc.addTrack(t, stream));
    const ui = wireCallUi(pc, stream, row.kind || 'audio', row.id, peer);
    ui.watchConnection();
    pc.ontrack = attachRemoteStream;
    const iceBuf = [];
    pc.onicecandidate = e => {
      if (e.candidate) {
        iceBuf.push(e.candidate.toJSON ? e.candidate.toJSON() : e.candidate);
        signalPatchSmart(row.id, { callee_ice: JSON.stringify(iceBuf) }).catch(() => { });
        signalBroadcast(row.conversation_id, 'call_ice', { id: row.id, callee_ice: JSON.stringify(iceBuf) });
      }
    };
    let done = false; let poller = null;
    const endNow = async () => {
      if (done) return;
      done = true;
      await cleanupCall(row.id, pc, stream, poller, 'ended', ui);
      BR.closeModal(); BR.toast(T('callEnded')); refreshCallHistory();
    };
    $('vyCallEnd').onclick = endNow;
    try {
      await pc.setRemoteDescription(JSON.parse(row.offer));
      if (row.caller_ice) { const list = JSON.parse(row.caller_ice || '[]'); for (const c of list) { try { await pc.addIceCandidate(c); } catch {} } }
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const patch = { answer: JSON.stringify(answer), status: 'accepted', callee_ice: JSON.stringify(iceBuf) };
      if (me()?.id) patch.receiver_id = me().id;
      await signalPatchSmart(row.id, patch);
      signalBroadcast(row.conversation_id, 'call_answer', patch);
      activeCall = { sigId: row.id, convId: row.conversation_id, pc, stream, poller: null, endNow };
      const st = $('vyCallStatus'); if (st && pc.connectionState !== 'connected') st.textContent = T('connecting');
    } catch (e) {
      await cleanupCall(row.id, pc, stream, null, 'ended', ui);
      BR.toast(callErrMessage(e));
      return;
    }
    let lastCallerIceLen = 0; try { lastCallerIceLen = JSON.parse(row.caller_ice || '[]').length; } catch {}
    poller = setInterval(async () => {
      if (done) return;
      try {
        const cur = await signalGet(row.id);
        if (!cur) return;
        if (cur.caller_ice) { const list = JSON.parse(cur.caller_ice || '[]'); for (let i = lastCallerIceLen; i < list.length; i++) { try { await pc.addIceCandidate(list[i]); } catch {} } lastCallerIceLen = list.length; }
        if (cur.status === 'ended' || cur.status === 'declined' || cur.status === 'rejected') {
          done = true; clearInterval(poller); stopCallTones();
          try { pc.close(); } catch {} try { stream.getTracks().forEach(t => t.stop()); } catch {}
          ui.stopTimer(); activeCall = null; hideCallOverlay();
          BR.toast(T('callEnded')); refreshCallHistory();
        }
      } catch {}
    }, 1800);
    if (activeCall) activeCall.poller = poller;
  }

  async function checkIncoming() {
    if (!me() || activeCall || callOnOverlay()) return;
    try {
      const mem = await api(`/rest/v1/conversation_members?user_id=eq.${encodeURIComponent(me().id)}&select=conversation_id`);
      const ids = (mem || []).map(x => x.conversation_id).filter(Boolean);
      if (!ids.length) return;
      const rows = await api(`/rest/v1/vy_call_signals?status=eq.ringing&conversation_id=in.(${ids.join(',')})&caller_id=neq.${encodeURIComponent(me().id)}&select=*&order=created_at.desc&limit=1`).catch(() => []);
      const row = rows[0];
      if (!row || seenCallIds.has(row.id)) return;
      if (row.created_at && (Date.now() - new Date(row.created_at).getTime()) > 90000) { seenCallIds.add(row.id); return; }
      seenCallIds.add(row.id);
      startCallTone('ringtone');
      let peerName = T('caller'); let peerAvatar = '';
      try { const ps = await api('/rest/v1/profiles?id=eq.' + encodeURIComponent(row.caller_id) + '&select=full_name,avatar_url&limit=1'); if (ps && ps[0]) { peerName = ps[0].full_name || peerName; peerAvatar = ps[0].avatar_url || ''; } } catch {}
      showCallOverlay(incomingCallModal(peerName, peerAvatar, row.kind || 'audio'));
      $('vyDecline').onclick = async () => {
        stopCallTones();
        const patch = { status: 'rejected', ended_at: new Date().toISOString(), ended_by: me()?.id };
        try { await signalPatchSmart(row.id, patch); } catch { }
        signalBroadcast(row.conversation_id, 'call_end', { id: row.id, status: 'rejected' });
        hideCallOverlay(); refreshCallHistory();
      };
      $('vyAccept').onclick = async () => {
        stopCallTones();
        hideCallOverlay();
        await answerCall(row);
      };
      setTimeout(() => {
        if (callOnOverlay() && !activeCall) {
          stopCallTones(); hideCallOverlay();
          signalPatchSmart(row.id, { status: 'ended', ended_at: new Date().toISOString(), ended_by: 'system' }).catch(() => { });
          signalBroadcast(row.conversation_id, 'call_end', { id: row.id, status: 'ended' });
          refreshCallHistory();
        }
      }, 45000);
    } catch (e) { stopCallTones(); /* table may not exist yet */ }
  }

  /* ------------------------------------------------------------------ */
  /* In-chat call history + redial                                       */
  /* ------------------------------------------------------------------ */
  let historyCache = { conv: null, at: 0, rows: [] };
  const CALL_HISTORY_FIELDS = 'id,caller_id,receiver_id,kind,status,created_at,ended_at,duration_seconds,ended_by';

  async function fetchCallRows(convId) {
    try {
      return await api(`/rest/v1/vy_call_signals?conversation_id=eq.${encodeURIComponent(convId)}&select=${CALL_HISTORY_FIELDS}&order=created_at.desc&limit=8`);
    } catch (e) {
      // Legacy schema fallback (before the call-history columns are migrated).
      try {
        return await api(`/rest/v1/vy_call_signals?conversation_id=eq.${encodeURIComponent(convId)}&select=id,caller_id,kind,status,created_at&order=created_at.desc&limit=8`);
      } catch { return []; }
    }
  }

  function callStatusInfo(row) {
    const outgoing = row.caller_id === me()?.id;
    const st = String(row.status || 'ended');
    if (st === 'accepted') return { key: 'answered', cls: 'ok', arrow: outgoing ? '↗' : '↙', outgoing };
    if (st === 'rejected' || st === 'declined') return { key: 'rejected', cls: 'missed', arrow: outgoing ? '↗' : '↙', outgoing };
    if (st === 'ended' && Number(row.duration_seconds) > 0) return { key: 'endedCall', cls: 'ok', arrow: outgoing ? '↗' : '↙', outgoing };
    if (!outgoing) return { key: 'missed', cls: 'missed', arrow: '↙', outgoing };
    return { key: 'outgoing', cls: '', arrow: '↗', outgoing };
  }

  async function renderCallHistory() {
    const view = $('chatView');
    const conv = resolveConvId();
    if (!view || !conv || BR?.state?.page !== 'messages') return;
    let strip = $('vyCallHistoryStrip');
    if (!strip) {
      strip = document.createElement('div');
      strip.id = 'vyCallHistoryStrip';
      const wrap = view.querySelector('.vy-msg-wrap');
      view.insertBefore(strip, wrap || view.firstChild);
    }
    const now = Date.now();
    if (historyCache.conv === conv && (now - historyCache.at) < 12000) {
      // Still re-render when the strip was emptied by a scaffold rebuild.
      if (strip.childElementCount) return;
    }
    const rows = await fetchCallRows(conv);
    historyCache = { conv, at: now, rows };
    const ids = [...new Set(rows.flatMap(r => [r.caller_id, r.receiver_id].filter(Boolean)))];
    let names = {};
    if (ids.length) {
      try {
        const ps = await api(`/rest/v1/profiles?id=in.(${ids.map(encodeURIComponent).join(',')})&select=id,full_name,avatar_url&limit=50`);
        (ps || []).forEach(p => { names[p.id] = p.full_name || ''; });
      } catch { }
    }
    const cards = rows.map(row => {
      const info = callStatusInfo(row);
      const otherId = info.outgoing ? (row.receiver_id || '') : row.caller_id;
      const who = names[otherId] || names[row.caller_id] || T('caller');
      const when = row.created_at ? new Date(row.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      const dur = Number(row.duration_seconds) > 0
        ? String(Math.floor(row.duration_seconds / 60)).padStart(2, '0') + ':' + String(row.duration_seconds % 60).padStart(2, '0')
        : '';
      return `<div class="vy-call-card ${info.cls}" data-kind="${esc(row.kind || 'audio')}">
        <span class="ic">${row.kind === 'video' ? '🎥' : '📞'}${esc(info.arrow)}</span>
        <b title="${esc(who)}">${esc(who)}</b>
        <span class="st">${esc(T(info.key))}</span>
        <small>${esc(when)}${dur ? ' · ' + esc(T('duration')) + ' ' + esc(dur) : ''}</small>
        <button type="button" data-redial="${esc(row.kind || 'audio')}">${esc(T('redial'))}</button>
      </div>`;
    }).join('');
    strip.innerHTML = `<div class="vy-ch-title"><span>📞 ${esc(T('callHistory'))}</span><button type="button" id="vyCallHistoryToggle">${esc(T('hideHistory'))}</button></div>
      ${rows.length ? '<div class="vy-ch-scroll">' + cards + '</div>' : '<div class="vy-ch-empty">' + esc(T('noCalls')) + '</div>'}`;
    strip.querySelectorAll('[data-redial]').forEach(b => {
      b.onclick = () => startCall(b.dataset.redial === 'video' ? 'video' : 'audio', conv);
    });
    const toggle = $('vyCallHistoryToggle');
    if (toggle) toggle.onclick = () => {
      const sc = strip.querySelector('.vy-ch-scroll');
      if (sc) { sc.classList.toggle('hidden'); toggle.textContent = sc.classList.contains('hidden') ? T('showHistory') : T('hideHistory'); }
    };
  }
  function refreshCallHistory() {
    historyCache = { conv: null, at: 0, rows: [] };
    setTimeout(() => { renderCallHistory().catch(() => { }); }, 250);
  }

  async function showChatHead(msg) {
    if (isConvMuted(msg.conversation_id)) return;
    if ($('vyChatHeads') && $('vyChatHeads').children.length >= 3) return;
    const convSound = convMetaGet(msg.conversation_id).sound;
    playVySound(convSound || undefined);
    const wrap = (() => {
      let w = $('vyChatHeads');
      if (!w) { w = document.createElement('div'); w.id = 'vyChatHeads'; (document.getElementById('appView') || document.body).append(w); }
      return w;
    })();
    let name = '', avatar = '';
    try {
      const ps = await api(`/rest/v1/profiles?id=eq.${encodeURIComponent(msg.sender_id)}&select=full_name,avatar_url&limit=1`);
      if (ps[0]) { name = ps[0].full_name || ''; avatar = ps[0].avatar_url || ''; }
    } catch { }

    const b = document.createElement('button');
    b.className = 'vy-chat-head';
    b.style.insetInlineEnd = '16px';
    b.style.top = (70 + headCount * 70) + 'px';
    headCount++;
    const preview = msg.message_type === 'image' ? '📷' : msg.message_type === 'audio' ? '🎙️' : msg.message_type === 'stroke' ? '✍️' : (msg.body || msg.content || '');
    b.innerHTML = `${headSVG(prefs().shape, avatar, (name || 'V')[0])}<span class="vy-head-badge">1</span><span class="vy-head-x">×</span><span class="vy-head-tip">${esc(name || T('headTitle'))}: ${esc(String(preview).slice(0, 24))}</span>`;
    const remove = () => { b.remove(); headCount = Math.max(0, headCount - 1); };
    b.querySelector('.vy-head-x').onclick = e => { e.stopPropagation(); remove(); };
    b.onclick = () => { const conv = msg.conversation_id; remove(); BR.navigate('messages'); setTimeout(() => { try { BR.openChat(conv, ''); } catch { } if (!window.VYBORA_CHAT_UI) renderMessages(); }, 350); };
    wrap.append(b);
    setTimeout(() => { try { remove(); } catch { } }, 12000);
  }

  let lastSeenMsg = Date.now();
  async function checkNewMessages() {
    if (!me()) return;
    if (BR.state.page === 'messages') { lastSeenMsg = Date.now(); return; }
    try {
      const mem = await api(`/rest/v1/conversation_members?user_id=eq.${encodeURIComponent(me().id)}&select=conversation_id`);
      if (!mem.length) return;
      const ids = mem.map(x => x.conversation_id).filter(Boolean);
      const rows = await api(`/rest/v1/messages?conversation_id=in.(${ids.join(',')})&sender_id=neq.${encodeURIComponent(me().id)}&select=id,conversation_id,sender_id,body,message_type,media_url,created_at&order=created_at.desc&limit=5`);
      const fresh = rows.filter(m => new Date(m.created_at || 0).getTime() > lastSeenMsg);
      lastSeenMsg = Date.now();
      fresh.slice(0, 3).forEach(showChatHead);
    } catch { }
  }

  /* ------------------------------------------------------------------ */
  /* Settings card (chat head shape + sound)                            */
  /* ------------------------------------------------------------------ */
  function settingsCard() {
    const page = $('settingsPage');
    if (!page || $('vyChatSettings') || !me()) return;
    const p = prefs();
    const card = document.createElement('div');
    card.className = 'card right-card vy-chat-settings';
    card.id = 'vyChatSettings';
    card.innerHTML = `<h3>💬 ${esc(T('chatSettings'))}</h3><p class="small muted" style="margin-top:-4px">${esc(T('settingsHint'))}</p>
      <div class="small muted">${esc(T('shape'))}</div>
      <div class="vy-chat-row">${SHAPES.map(s => `<button class="btn ${p.shape === s ? '' : 'secondary'}" data-shape="${s}">${esc(T(s))}</button>`).join('')}</div>
      <div class="small muted" style="margin-top:6px">${esc(T('sound'))}</div>
      <div class="vy-chat-row">${SOUND_NAMES.map(s => `<button class="btn ${p.sound === s ? '' : 'secondary'}" data-sound="${s}">${esc(T(s))}</button>`).join('')}<button class="btn ghost" id="vyChatTest">${esc(T('test'))}</button></div>`;
    page.append(card);
    card.querySelectorAll('[data-shape]').forEach(b => b.onclick = () => { setPrefs({ shape: b.dataset.shape }); refreshSettings(); });
    card.querySelectorAll('[data-sound]').forEach(b => b.onclick = () => { setPrefs({ sound: b.dataset.sound }); playVySound(b.dataset.sound); refreshSettings(); });
    $('vyChatTest').onclick = () => playVySound();
  }
  function refreshSettings() { const el = $('vyChatSettings'); if (el) el.remove(); settingsCard(); }

  /* ------------------------------------------------------------------ */
  /* Install                                                            */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    if (!bridge || bridge._chatInstalled) return;
    bridge._chatInstalled = true;
    BR = bridge;
    injectStyles();
    bindCallSignalListener();
    if (!window.VYBORA_CHAT_UI) enhanceCompose();

    const base = bridge.navigate;
    bridge.navigate = function (...args) {
      base.apply(null, args);
      const page = bridge.state.page;
      if (page === 'messages' && !window.VYBORA_CHAT_UI) { setTimeout(() => { enhanceCompose(); renderMessages(); applyChatTheme(); }, 120); }
      if (page === 'settings') settingsCard();
    };

    setInterval(() => { try { if (!window.VYBORA_CHAT_UI) enhanceCompose(); } catch { } }, 3000);
    setInterval(checkNewMessages, 12000);
    setInterval(checkIncoming, 5000);

    let historyHookDone = false;
    setInterval(() => {
      if (!historyHookDone && window.VYBORA_CHAT_UI?._ext?.onWire) {
        historyHookDone = true;
        window.VYBORA_CHAT_UI._ext.onWire(() => { renderCallHistory().catch(() => { }); });
      }
      try {
        const view = $('chatView');
        if (view && !view.classList.contains('hidden')) renderCallHistory().catch(() => { });
      } catch { }
    }, 12000);
  }

  window.VYBORA_CHAT = {
    install, prefs, setPrefs, playVySound, SOUND_BANK, SOUND_NAMES,
    THEMES, THEME_ORDER, themeName, themeGet, themeSave, themeResolve,
    applyChatTheme, openThemePicker, openHandwriting, strokeSVG, startCall,
    renderCallHistory, refreshCallHistory, stopCallTones,
    isConvMuted, convMetaGet
  };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
