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
      callUnavailable: 'Calls need the Supabase signaling table (vy_call_signals). Setup required.',
      callFailed: 'Call failed', connected: 'Connected', ringing: 'Ringing…', callEnded: 'Call ended',
      you: 'You', cancel: 'Cancel',
      video: 'Send video', videoOnly: 'Please choose a video.', videoSent: 'Video sent',
      themeTitle: 'Chat Theme', themeHint: 'Give each conversation its own atmosphere.', bubble: 'Bubble color',
      chatBg: 'Chat background', apply: 'Apply', reset: 'Reset', preset: 'Presets',
      classic: 'Classic', love: 'Love', night: 'Calm Night', ocean: 'Ocean Breeze', sunset: 'Sunset', crystal: 'Crystal',
      themeApplied: 'Theme applied ✓', themeReset: 'Theme reset'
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
      callUnavailable: 'تتطلب المكالمات جدول الإشارات في Supabase (vy_call_signals).',
      callFailed: 'فشلت المكالمة', connected: 'متصل', ringing: 'يرن…', callEnded: 'انتهت المكالمة',
      you: 'أنت', cancel: 'إلغاء',
      video: 'إرسال فيديو', videoOnly: 'يرجى اختيار مقطع فيديو.', videoSent: 'تم إرسال الفيديو',
      themeTitle: 'سمة الدردشة', themeHint: 'امنح كل محادثة أجواءها الخاصة.', bubble: 'لون الفقاعة',
      chatBg: 'خلفية الدردشة', apply: 'تطبيق', reset: 'إعادة تعيين', preset: 'أنماط جاهزة',
      classic: 'كلاسيكي', love: 'حب', night: 'ليلي هادئ', ocean: 'نسيم المحيط', sunset: 'الغروب', crystal: 'كريستال',
      themeApplied: 'تم تطبيق السمة ✓', themeReset: 'تمت إعادة تعيين السمة'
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
      callUnavailable: 'Les appels nécessitent la table de signalisation Supabase (vy_call_signals).',
      callFailed: 'Échec de l’appel', connected: 'Connecté', ringing: 'Sonnerie…', callEnded: 'Appel terminé',
      you: 'Vous', cancel: 'Annuler',
      video: 'Envoyer une vidéo', videoOnly: 'Veuillez choisir une vidéo.', videoSent: 'Vidéo envoyée',
      themeTitle: 'Thème de discussion', themeHint: 'Donnez à chaque conversation sa propre ambiance.', bubble: 'Couleur des bulles',
      chatBg: 'Fond de discussion', apply: 'Appliquer', reset: 'Réinitialiser', preset: 'Préréglages',
      classic: 'Classique', love: 'Amour', night: 'Nuit calme', ocean: 'Brise marine', sunset: 'Coucher de soleil', crystal: 'Cristal',
      themeApplied: 'Thème appliqué ✓', themeReset: 'Thème réinitialisé'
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
      callUnavailable: 'Aramalar Supabase sinyal tablosu gerektirir (vy_call_signals).',
      callFailed: 'Arama başarısız', connected: 'Bağlandı', ringing: 'Çalıyor…', callEnded: 'Arama sona erdi',
      you: 'Sen', cancel: 'İptal',
      video: 'Video gönder', videoOnly: 'Lütfen bir video seçin.', videoSent: 'Video gönderildi',
      themeTitle: 'Sohbet Teması', themeHint: 'Her sohbete kendi atmosferini verin.', bubble: 'Balon rengi',
      chatBg: 'Sohbet arka planı', apply: 'Uygula', reset: 'Sıfırla', preset: 'Hazır ayarlar',
      classic: 'Klasik', love: 'Aşk', night: 'Sakin Gece', ocean: 'Okyanus Esintisi', sunset: 'Gün batımı', crystal: 'Kristal',
      themeApplied: 'Tema uygulandı ✓', themeReset: 'Tema sıfırlandı'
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

  function callModal(kind, title) {
    const label = title || (kind === 'video' ? T('videoCall') : T('voiceCall'));
    return `<div class="modal-head"><h3>${kind === 'video' ? '🎥' : '📞'} ${esc(label)}</h3><button class="iconbtn" id="vyCallModalX" type="button">×</button></div>
      <div class="vy-call-modal" id="vyCallStageWrap">
        <div class="vy-call-status" id="vyCallStatus">${esc(T('ringing'))}</div>
        <div class="vy-call-stage">
          <div class="vy-call-photo" id="vyCallPhoto">${esc(T('caller'))}</div>
          <video class="vy-call-remote ${kind === 'video' ? '' : 'hidden'}" id="vyCallRemote" autoplay playsinline></video>
          <video class="vy-call-local ${kind === 'video' ? '' : 'hidden'}" id="vyCallLocal" autoplay playsinline muted></video>
        </div>
        <div class="vy-call-controls">
          <button class="btn secondary" id="vyCallMute" type="button">${esc(T('mute'))}</button>
          <button class="btn secondary ${kind === 'video' ? '' : 'hidden'}" id="vyCallCamToggle" type="button">${esc(T('camOff'))}</button>
          <button class="btn secondary ${kind === 'video' ? '' : 'hidden'}" id="vyCallCam" type="button">🔄</button>
          <button class="btn secondary ${kind === 'video' ? '' : 'hidden'}" id="vyCallFull" type="button" title="Fullscreen">⛶</button>
          ${kind === 'video' && document.pictureInPictureEnabled ? '<button class="btn secondary" id="vyCallPip" type="button" title="PiP">⧉</button>' : ''}
          <button class="btn danger" id="vyCallEnd" type="button">${esc(T('end'))}</button>
        </div>
      </div>`;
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
    let muted = false, camOff = false, facing = 'user';
    const local = $('vyCallLocal');
    if (local && kind === 'video') local.srcObject = stream;
    const nameEl = $('vyCallPeerName'); if (nameEl && peer && peer.name) nameEl.textContent = peer.name;
    const muteBtn = $('vyCallMute');
    if (muteBtn) muteBtn.onclick = () => {
      muted = !muted;
      stream.getAudioTracks().forEach(t => t.enabled = !muted);
      muteBtn.textContent = muted ? T('unmute') : T('mute');
    };
    const camToggleBtn = $('vyCallCamToggle');
    if (camToggleBtn && kind === 'video') {
      camToggleBtn.onclick = () => {
        const vt = stream.getVideoTracks(); if (!vt.length) return;
        camOff = !camOff;
        vt.forEach(t => t.enabled = !camOff);
        camToggleBtn.textContent = camOff ? T('camOn') : T('camOff');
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
      }, 1000);
    }
    function stopTimer() { if (timerIv) { clearInterval(timerIv); timerIv = null; } }
    function watchConnection() {
      const syncConn = () => {
        const cs = pc.connectionState || pc.iceConnectionState;
        const st = $('vyCallStatus');
        if (cs === 'connected' || cs === 'completed') {
          if (st) st.textContent = T('connected');
          startTimer();
          window.VYBORA_SOUNDS?.play?.('crystal_success');
        } else if (cs === 'connecting' || cs === 'checking') {
          if (st) st.textContent = T('connecting') || 'Connecting…';
        } else if (cs === 'disconnected') {
          if (st) st.textContent = T('reconnecting') || 'Reconnecting…';
          try { pc.restartIce?.(); } catch {}
        } else if (cs === 'failed') {
          if (st) st.textContent = T('callFailed');
        }
      };
      pc.onconnectionstatechange = syncConn;
      pc.oniceconnectionstatechange = syncConn;
    }
    return { startTimer, stopTimer, watchConnection };
  }

  let activeCall = null; // {sigId, pc, stream, poller}

  async function cleanupCall(sigId, pc, stream, poller, status, ui) {
    try { if (poller) clearInterval(poller); } catch {}
    if (ui && ui.stopTimer) try { ui.stopTimer(); } catch {}
    try { if (pc) pc.close(); } catch {}
    try { if (stream) stream.getTracks().forEach(t => t.stop()); } catch {}
    if (sigId) {
      try { await signalPatch(sigId, { status: status || 'ended' }); } catch {}
    }
    if (activeCall && (!sigId || activeCall.sigId === sigId)) activeCall = null;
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
      '<div id="vyCallPeerName" style="font-size:18px;font-weight:800">' + esc(name) + '</div>' +
      '<div style="font-size:12px;opacity:.85">' + kindLabel + '</div></div>';
  }

  async function startCall(kind, explicitConvId) {
    const conv = resolveConvId(explicitConvId);
    if (!conv) { BR.toast(T('openFirst')); return; }
    if (!navigator.mediaDevices || !window.RTCPeerConnection) { BR.toast(T('callUnavailable')); return; }
    if (activeCall) { BR.toast('Call already in progress'); return; }
    const peer = await resolvePeer(conv);
    BR.modal(callModal(kind));
    const ph0 = $('vyCallPhoto'); if (ph0) ph0.innerHTML = renderPeerPhoto(peer, kind);
    const controls = document.querySelector('.vy-call-controls');
    if (controls && !$('vyCallTimer')) { const t = document.createElement('div'); t.id = 'vyCallTimer'; t.style.cssText = 'text-align:center;font-size:12px;opacity:.8;margin-top:6px'; controls.parentNode.insertBefore(t, controls.nextSibling); }

    let stream;
    try { stream = await getMedia(kind); } catch (e) { BR.toast(callErrMessage(e)); BR.closeModal(); return; }
    const pc = new RTCPeerConnection({ iceServers: ICE });
    stream.getTracks().forEach(t => pc.addTrack(t, stream));
    const ui = wireCallUi(pc, stream, kind, null, peer);
    ui.watchConnection();
    pc.ontrack = e => {
      const remote = $('vyCallRemote');
      if (remote) { remote.srcObject = e.streams[0]; remote.classList.remove('hidden'); const ph = $('vyCallPhoto'); if (ph) ph.style.display = 'none'; }
    };

    let sigId = null; let done = false; let poller = null;
    const iceBuf = [];
    pc.onicecandidate = e => { if (e.candidate) { iceBuf.push(e.candidate.toJSON ? e.candidate.toJSON() : e.candidate); if (sigId) signalPatch(sigId, { caller_ice: JSON.stringify(iceBuf) }).catch(() => { }); } };

    const endNow = async () => { if (done) return; done = true; const st = $('vyCallStatus'); if (st) st.textContent = T('callEnded'); await cleanupCall(sigId, pc, stream, poller, 'ended', ui); BR.closeModal(); BR.toast(T('callEnded')); };
    $('vyCallEnd').onclick = endNow;
    if ($('vyCallModalX')) $('vyCallModalX').onclick = endNow;
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const rows = await signalInsert({ conversation_id: conv, caller_id: me().id, kind, status: 'ringing', offer: JSON.stringify(offer) });
      sigId = rows[0].id;
      seenCallIds.add(sigId);
      activeCall = { sigId, pc, stream, poller: null };
      if (iceBuf.length) signalPatch(sigId, { caller_ice: JSON.stringify(iceBuf) }).catch(() => { });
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
          await pc.setRemoteDescription(JSON.parse(row.answer));
          const st = $('vyCallStatus'); if (st && pc.connectionState !== 'connected') st.textContent = T('connecting') || 'Connecting…';
        }
        if (row.callee_ice) {
          const list = JSON.parse(row.callee_ice || '[]');
          for (let i = lastAnswerIceLen; i < list.length; i++) { try { await pc.addIceCandidate(list[i]); } catch { } }
          lastAnswerIceLen = list.length;
        }
        if (row.status === 'ended' || row.status === 'rejected' || row.status === 'declined') { done = true; clearInterval(poller); try { pc.close(); } catch { } try { stream.getTracks().forEach(t => t.stop()); } catch {} ui.stopTimer(); activeCall = null; BR.closeModal(); BR.toast(T('callEnded')); }
      } catch (e) { console.warn('call poll', e); }
    }, 1800);
    if (activeCall) activeCall.poller = poller;
    setTimeout(async () => { if (!done) { done = true; await cleanupCall(sigId, pc, stream, poller, 'ended', ui); BR.closeModal(); } }, 90000);
  }

  async function answerCall(row) {
    if (!navigator.mediaDevices || !window.RTCPeerConnection) { BR.toast(T('callUnavailable')); return; }
    if (activeCall) { BR.toast('Call already in progress'); return; }
    seenCallIds.add(row.id);
    let peer = { name: T('caller'), avatar: '' };
    try { const ps = await api('/rest/v1/profiles?id=eq.' + encodeURIComponent(row.caller_id) + '&select=full_name,avatar_url&limit=1'); if (ps && ps[0]) peer = { name: ps[0].full_name || T('caller'), avatar: ps[0].avatar_url || '' }; } catch {}
    BR.modal(callModal(row.kind || 'audio'));
    const ph0 = $('vyCallPhoto'); if (ph0) ph0.innerHTML = renderPeerPhoto(peer, row.kind || 'audio');
    const controls = document.querySelector('.vy-call-controls');
    if (controls && !$('vyCallTimer')) { const t = document.createElement('div'); t.id = 'vyCallTimer'; t.style.cssText = 'text-align:center;font-size:12px;opacity:.8;margin-top:6px'; controls.parentNode.insertBefore(t, controls.nextSibling); }
    let stream;
    try { stream = await getMedia(row.kind || 'audio'); } catch (e) { BR.toast(callErrMessage(e)); BR.closeModal(); return; }
    const pc = new RTCPeerConnection({ iceServers: ICE });
    stream.getTracks().forEach(t => pc.addTrack(t, stream));
    const ui = wireCallUi(pc, stream, row.kind || 'audio', row.id, peer);
    ui.watchConnection();
    pc.ontrack = e => { const remote = $('vyCallRemote'); if (remote) { remote.srcObject = e.streams[0]; remote.classList.remove('hidden'); } const ph = $('vyCallPhoto'); if (ph) ph.style.display = 'none'; };
    const iceBuf = [];
    pc.onicecandidate = e => { if (e.candidate) { iceBuf.push(e.candidate.toJSON ? e.candidate.toJSON() : e.candidate); signalPatch(row.id, { callee_ice: JSON.stringify(iceBuf) }).catch(() => { }); } };
    let done = false; let poller = null;
    const endNow = async () => { if (done) return; done = true; await cleanupCall(row.id, pc, stream, poller, 'ended', ui); BR.closeModal(); BR.toast(T('callEnded')); };
    $('vyCallEnd').onclick = endNow;
    if ($('vyCallModalX')) $('vyCallModalX').onclick = endNow;
    try {
      await pc.setRemoteDescription(JSON.parse(row.offer));
      if (row.caller_ice) { const list = JSON.parse(row.caller_ice || '[]'); for (const c of list) { try { await pc.addIceCandidate(c); } catch {} } }
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await signalPatch(row.id, { answer: JSON.stringify(answer), status: 'accepted', callee_ice: JSON.stringify(iceBuf) });
      activeCall = { sigId: row.id, pc, stream, poller: null };
      const st = $('vyCallStatus'); if (st && pc.connectionState !== 'connected') st.textContent = T('connecting') || 'Connecting…';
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
        if (cur.status === 'ended' || cur.status === 'declined' || cur.status === 'rejected') { done = true; clearInterval(poller); try { pc.close(); } catch {} try { stream.getTracks().forEach(t => t.stop()); } catch {} ui.stopTimer(); activeCall = null; BR.closeModal(); BR.toast(T('callEnded')); }
      } catch {}
    }, 1800);
    if (activeCall) activeCall.poller = poller;
  }

  async function checkIncoming() {
    if (!me() || activeCall) return;
    try {
      const mem = await api(`/rest/v1/conversation_members?user_id=eq.${encodeURIComponent(me().id)}&select=conversation_id`);
      const ids = (mem || []).map(x => x.conversation_id).filter(Boolean);
      if (!ids.length) return;
      const rows = await api(`/rest/v1/vy_call_signals?status=eq.ringing&conversation_id=in.(${ids.join(',')})&caller_id=neq.${encodeURIComponent(me().id)}&select=*&order=created_at.desc&limit=1`).catch(() => []);
      const row = rows[0];
      if (!row || seenCallIds.has(row.id) || $('modalRoot')?.children.length) return;
      if (row.created_at && (Date.now() - new Date(row.created_at).getTime()) > 90000) return;
      seenCallIds.add(row.id);
      window.VYBORA_SOUNDS?.play?.('crystal_notif');
      let peerName = T('caller'); let peerAvatar = '';
      try { const ps = await api('/rest/v1/profiles?id=eq.' + encodeURIComponent(row.caller_id) + '&select=full_name,avatar_url&limit=1'); if (ps && ps[0]) { peerName = ps[0].full_name || peerName; peerAvatar = ps[0].avatar_url || ''; } } catch {}
      const initial = esc((peerName || 'V').trim().charAt(0).toUpperCase() || 'V');
      const avHtml = peerAvatar
        ? '<img src="' + esc(peerAvatar) + '" alt="" style="width:72px;height:72px;border-radius:50%;object-fit:cover" onerror="this.style.display=\'none\';var n=this.nextElementSibling;if(n)n.style.display=\'grid\'"><div class="avatar" style="width:72px;height:72px;font-size:28px;display:none">' + initial + '</div>'
        : '<div class="avatar" style="width:72px;height:72px;font-size:28px;display:grid">' + initial + '</div>';
      BR.modal('<div class="modal-head"><h3>' + esc((row.kind || 'audio') === 'video' ? T('videoCall') : T('voiceCall')) + '</h3><button class="iconbtn" onclick="closeModal()">X</button></div>' +
        '<div style="display:grid;justify-items:center;gap:10px;padding:10px 0">' + avHtml +
        '<p style="margin:0;font-weight:800">' + esc(peerName) + '</p>' +
        '<p class="muted" style="margin:0">' + esc(T('incoming')) + '</p></div>' +
        '<div class="modal-actions"><button class="btn secondary" id="vyDecline">' + esc(T('decline')) + '</button><button class="btn" id="vyAccept">' + esc(T('accept')) + '</button></div>');
      $('vyDecline').onclick = async () => { try { await signalPatch(row.id, { status: 'ended' }); } catch { } BR.closeModal(); };
      $('vyAccept').onclick = async () => { BR.closeModal(); await answerCall(row); };
    } catch (e) { /* table may not exist yet */ }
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
  }

  window.VYBORA_CHAT = {
    install, prefs, setPrefs, playVySound, SOUND_BANK, SOUND_NAMES,
    THEMES, THEME_ORDER, themeName, themeGet, themeSave, themeResolve,
    applyChatTheme, openThemePicker, openHandwriting, strokeSVG, startCall,
    isConvMuted, convMetaGet
  };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
