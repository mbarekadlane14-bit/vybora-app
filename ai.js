/* VYBORA STEP 3 — Interactive animated AI assistant (mascot) + AI vision & voice-to-text.
   This is a CLIENT-SIDE module (the server handler lives in /api/ai.js).
   It is additive: it hooks into window.VYBORA_BRIDGE and never rewrites index.html. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lang = () => {
    const r = String(document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
    return ['ar', 'en', 'fr', 'tr'].includes(r) ? r : 'en';
  };

  let BR = null;

  /* ------------------------------------------------------------------ */
  /* Translations                                                       */
  /* ------------------------------------------------------------------ */
  const PHRASES = {
    ar: ['مرحباً! أنا مساعدك الذكي ✨', 'هل تحتاج مساعدة؟ أنا هنا! 😊', 'اكتشف شيئاً جديداً في VYBORA 🚀', 'لنجعل تجربتك أجمل! 💜', 'اسألني عن أي شيء… حتى عن صورة 📷', 'يمكنك التحدث معي بدل الكتابة 🎙️', 'لعبة جديدة تنتظرك في قسم الألعاب 🎮'],
    en: ['Hi! I am your smart assistant ✨', 'Need a hand? I am right here! 😊', 'Discover something new on VYBORA 🚀', 'Let’s make your experience brighter! 💜', 'Ask me anything… even about a photo 📷', 'You can talk to me instead of typing 🎙️', 'A new game is waiting in the Games tab 🎮'],
    fr: ['Salut ! Je suis votre assistant intelligent ✨', 'Besoin d’aide ? Je suis là ! 😊', 'Découvrez VYBORA 🚀', 'Rendons votre expérience plus belle ! 💜', 'Demandez-moi tout… même sur une photo 📷', 'Parlez-moi au lieu d’écrire 🎙️', 'Un nouveau jeu vous attend 🎮'],
    tr: ['Merhaba! Akıllı asistanınızım ✨', 'Yardıma mı ihtiyacınız var? Buradayım! 😊', 'VYBORA’da yenilikleri keşfedin 🚀', 'Deneyiminizi güzelleştirelim! 💜', 'Bana her şeyi sorun… hatta bir fotoğrafı 📷', 'Yazmak yerine benimle konuşabilirsiniz 🎙️', 'Oyunlar sekmesinde yeni bir oyun sizi bekliyor 🎮']
  };
  const UI = {
    en: {
      ai: 'VYBORA AI', openAi: 'Open VYBORA AI', menuTitle: 'AI assistant options', close: 'Close',
      pause: 'Pause temporarily', resume: 'Resume', hide1: 'Hide for 1 hour', hide8: 'Hide for 8 hours',
      hideTomorrow: 'Hide until tomorrow', disable: 'Disable completely', enable: 'Enable assistant',
      resetPos: 'Reset position', settings: 'Open settings',
      hiddenMsg: 'Assistant hidden', hiddenUntil: 'Hidden until {t}', paused: 'Assistant paused', resumed: 'Assistant resumed',
      disabledMsg: 'Assistant disabled', enabledMsg: 'Assistant enabled', undo: 'Undo',
      alone: 'You can bring it back anytime from Settings.', showNow: 'Show now',
      cam: 'Attach an image', mic: 'Speak', listening: 'Listening… tap to stop',
      speechUnsupported: 'Voice-to-text is not supported in this browser.', micDenied: 'Microphone permission denied or unavailable.',
      imageOnly: 'Please choose an image.', reading: 'Reading image…', describe: 'Describe this image',
      aiError: 'Unable to get an AI reply', attach: 'Attached image',
      attachFile: 'Attach a file', docAttached: 'Attached file', remove: 'Remove', readingDoc: 'Reading file…',
      docUnsupportedShort: 'Unsupported file type', postTitle: 'Suggested post', read: 'Read', edit: 'Edit',
      copy: 'Copy', publish: 'Publish directly', back: 'Back', copied: 'Copied', published: 'Published ✓',
      publishFail: 'Publish failed', noLogin: 'Please sign in first', quickPost: 'Draft a post',
      topic: 'What is the post about?', generating: 'Writing…', publishTo: 'Publishing…'
    },
    ar: {
      ai: 'مساعد VYBORA', openAi: 'افتح مساعد VYBORA', menuTitle: 'خيارات المساعد الذكي', close: 'إغلاق',
      pause: 'إيقاف مؤقت', resume: 'استئناف', hide1: 'إخفاء لمدة ساعة', hide8: 'إخفاء لمدة 8 ساعات',
      hideTomorrow: 'إخفاء حتى الغد', disable: 'تعطيل نهائياً', enable: 'تفعيل المساعد',
      resetPos: 'إعادة تعيين الموقع', settings: 'فتح الإعدادات',
      hiddenMsg: 'تم إخفاء المساعد', hiddenUntil: 'مخفي حتى {t}', paused: 'تم إيقاف المساعد مؤقتاً', resumed: 'تم استئناف المساعد',
      disabledMsg: 'تم تعطيل المساعد', enabledMsg: 'تم تفعيل المساعد', undo: 'تراجع',
      alone: 'يمكنك إعادته في أي وقت من الإعدادات.', showNow: 'إظهار الآن',
      cam: 'إرفاق صورة', mic: 'تحدّث', listening: 'جارٍ الاستماع… اضغط للإيقاف',
      speechUnsupported: 'تحويل الصوت إلى نص غير مدعوم في هذا المتصفح.', micDenied: 'تم رفض إذن الميكروفون أو غير متاح.',
      imageOnly: 'يرجى اختيار صورة.', reading: 'جارٍ قراءة الصورة…', describe: 'صِف هذه الصورة',
      aiError: 'تعذر الحصول على رد من الذكاء الاصطناعي', attach: 'صورة مرفقة',
      attachFile: 'إرفاق ملف', docAttached: 'ملف مُرفق', remove: 'إزالة', readingDoc: 'جارٍ قراءة الملف…',
      docUnsupportedShort: 'نوع ملف غير مدعوم', postTitle: 'منشور مقترح', read: 'قراءة', edit: 'تعديل',
      copy: 'نسخ', publish: 'نشر مباشر', back: 'رجوع', copied: 'تم النسخ', published: 'تم النشر ✓',
      publishFail: 'فشل النشر', noLogin: 'يرجى تسجيل الدخول أولاً', quickPost: 'صياغة منشور',
      topic: 'عن ماذا يتحدث المنشور؟', generating: 'جارٍ الكتابة…', publishTo: 'جارٍ النشر…'
    },
    fr: {
      ai: 'VYBORA AI', openAi: 'Ouvrir VYBORA AI', menuTitle: 'Options de l’assistant', close: 'Fermer',
      pause: 'Mettre en pause', resume: 'Reprendre', hide1: 'Masquer 1 heure', hide8: 'Masquer 8 heures',
      hideTomorrow: 'Masquer jusqu’à demain', disable: 'Désactiver complètement', enable: 'Activer l’assistant',
      resetPos: 'Réinitialiser la position', settings: 'Ouvrir les paramètres',
      hiddenMsg: 'Assistant masqué', hiddenUntil: 'Masqué jusqu’à {t}', paused: 'Assistant en pause', resumed: 'Assistant réactivé',
      disabledMsg: 'Assistant désactivé', enabledMsg: 'Assistant activé', undo: 'Annuler',
      alone: 'Vous pouvez le réactiver à tout moment depuis les paramètres.', showNow: 'Afficher maintenant',
      cam: 'Joindre une image', mic: 'Parler', listening: 'Écoute… toucher pour arrêter',
      speechUnsupported: 'La dictée vocale n’est pas prise en charge par ce navigateur.', micDenied: 'Accès au microphone refusé ou indisponible.',
      imageOnly: 'Veuillez choisir une image.', reading: 'Lecture de l’image…', describe: 'Décris cette image',
      aiError: 'Impossible d’obtenir une réponse IA', attach: 'Image jointe',
      attachFile: 'Joindre un fichier', docAttached: 'Fichier joint', remove: 'Retirer', readingDoc: 'Lecture du fichier…',
      docUnsupportedShort: 'Type de fichier non pris en charge', postTitle: 'Publication suggérée', read: 'Lire', edit: 'Modifier',
      copy: 'Copier', publish: 'Publier directement', back: 'Retour', copied: 'Copié', published: 'Publié ✓',
      publishFail: 'Échec de la publication', noLogin: 'Veuillez vous connecter', quickPost: 'Rédiger une publication',
      topic: 'De quoi parle la publication ?', generating: 'Rédaction…', publishTo: 'Publication…'
    },
    tr: {
      ai: 'VYBORA AI', openAi: 'VYBORA AI’ı aç', menuTitle: 'Asistan seçenekleri', close: 'Kapat',
      pause: 'Geçici olarak duraklat', resume: 'Devam et', hide1: '1 saat gizle', hide8: '8 saat gizle',
      hideTomorrow: 'Yarına kadar gizle', disable: 'Tamamen devre dışı bırak', enable: 'Asistanı etkinleştir',
      resetPos: 'Konumu sıfırla', settings: 'Ayarları aç',
      hiddenMsg: 'Asistan gizlendi', hiddenUntil: '{t} saatine kadar gizli', paused: 'Asistan duraklatıldı', resumed: 'Asistan devam ediyor',
      disabledMsg: 'Asistan devre dışı', enabledMsg: 'Asistan etkinleştirildi', undo: 'Geri al',
      alone: 'Ayarlardan istediğiniz zaman geri getirebilirsiniz.', showNow: 'Şimdi göster',
      cam: 'Resim ekle', mic: 'Konuş', listening: 'Dinliyor… durdurmak için dokun',
      speechUnsupported: 'Sesli yazma bu tarayıcıda desteklenmiyor.', micDenied: 'Mikrofon izni reddedildi veya kullanılamıyor.',
      imageOnly: 'Lütfen bir resim seçin.', reading: 'Resim okunuyor…', describe: 'Bu resmi açıkla',
      aiError: 'Yapay zekâ yanıtı alınamadı', attach: 'Ekli resim',
      attachFile: 'Dosya ekle', docAttached: 'Ekli dosya', remove: 'Kaldır', readingDoc: 'Dosya okunuyor…',
      docUnsupportedShort: 'Desteklenmeyen dosya türü', postTitle: 'Önerilen gönderi', read: 'Oku', edit: 'Düzenle',
      copy: 'Kopyala', publish: 'Doğrudan paylaş', back: 'Geri', copied: 'Kopyalandı', published: 'Paylaşıldı ✓',
      publishFail: 'Paylaşım başarısız', noLogin: 'Lütfen önce giriş yapın', quickPost: 'Gönderi yaz',
      topic: 'Gönderi ne hakkında?', generating: 'Yazılıyor…', publishTo: 'Paylaşılıyor…'
    }
  };
  const T = k => (UI[lang()] && UI[lang()][k]) || UI.en[k] || k;
  const toast = m => { try { BR.toast(m); } catch { } };

  /* ------------------------------------------------------------------ */
  /* Styles                                                             */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if ($('vyAiStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyAiStyles';
    st.textContent = `
    #vxAiMascot{position:fixed;z-index:95;right:18px;bottom:100px;width:96px;height:118px;border:0;background:transparent;color:var(--accent);display:grid;justify-items:center;filter:drop-shadow(0 10px 20px rgba(32,22,80,.32));cursor:pointer;touch-action:none;transition:transform .18s}
    #vxAiMascot:active{transform:scale(.94)}
    #vxAiMascot.vx-paused{filter:drop-shadow(0 8px 14px rgba(32,22,80,.22)) grayscale(.35)}
    #vxAiMascot .vx-mascot-stage{position:relative;width:96px;height:96px;display:grid;place-items:center;animation:vxAiFloat 3.6s ease-in-out infinite}
    #vxAiMascot.vx-paused .vx-mascot-stage{animation-play-state:paused}
    #vxAiMascot svg{width:82px;height:82px;overflow:visible;position:relative;z-index:1;filter:drop-shadow(0 4px 8px rgba(0,0,0,.16))}
    #vxAiMascot svg .vxAihBody{fill:var(--accent);stroke:#fff;stroke-width:4}
    #vxAiMascot svg .vxAihFace{fill:#fff}
    #vxAiMascot svg .vxAihLine{stroke:#fff;stroke-width:3;fill:none;stroke-linecap:round;stroke-linejoin:round}
    #vxAiMascot svg .vxAihEye{fill:#2b2340;transform-origin:center;animation:vxAiBlink 4.4s infinite}
    #vxAiMascot svg .vxAihArm{fill:none;stroke:#fff;stroke-width:7;stroke-linecap:round;transform-origin:74px 46px;animation:vxAiWave 1.9s ease-in-out infinite}
    #vxAiMascot.vx-paused svg .vxAihArm,#vxAiMascot.vx-paused svg .vxAihEye{animation-play-state:paused}
    #vxAiMascot .vx-mascot-glow{position:absolute;inset:6px 8px 16px;border-radius:50%;background:rgba(var(--accent-rgb),.18);filter:blur(9px);animation:vxAiPulse 2.6s ease-in-out infinite}
    #vxAiMascot .vx-mascot-label{font-size:9px;font-weight:900;background:var(--surface);color:var(--text);border-radius:20px;padding:3px 8px;white-space:nowrap;box-shadow:var(--shadow);margin-top:-4px}
    #vxAiMascot .vx-ai-bubble{position:absolute;bottom:96px;inset-inline-end:0;max-width:min(230px,66vw);min-width:120px;padding:10px 13px;border:1px solid rgba(var(--accent-rgb),.25);border-radius:16px 16px 4px 16px;background:var(--surface);color:var(--text);font-size:12px;font-weight:800;line-height:1.45;text-align:center;box-shadow:0 8px 26px rgba(20,20,40,.18);opacity:0;transform:translateY(8px) scale(.94);transition:.35s;pointer-events:none}
    #vxAiMascot .vx-ai-bubble.show{opacity:1;transform:translateY(0) scale(1)}
    #vxAiMascot .vx-ai-bubble:after{content:'';position:absolute;bottom:-7px;inset-inline-end:22px;width:12px;height:12px;background:var(--surface);border-inline-end:1px solid rgba(var(--accent-rgb),.25);border-bottom:1px solid rgba(var(--accent-rgb),.25);transform:rotate(45deg)}
    #vxAiMascot.vx-face-1 svg{transform:rotate(-6deg) scale(1.04)}#vxAiMascot.vx-face-2 svg{transform:rotate(6deg) scale(.97)}#vxAiMascot.vx-face-3 svg{filter:hue-rotate(32deg) drop-shadow(0 4px 8px rgba(0,0,0,.16))}
    #vxAiMascot.vx-wobble .vx-mascot-stage{animation:vxAiWobble .5s ease}
    #vxAiDismiss{position:fixed;left:50%;bottom:18px;transform:translateX(-50%) translateY(30px);z-index:96;display:flex;align-items:center;gap:8px;padding:12px 18px;border-radius:20px;background:var(--surface);border:2px dashed rgba(var(--accent-rgb),.45);color:var(--muted);font-weight:800;font-size:13px;box-shadow:0 12px 30px rgba(20,20,40,.2);opacity:0;pointer-events:none;transition:.25s}
    #vxAiDismiss.show{opacity:1;transform:translateX(-50%) translateY(0)}
    #vxAiDismiss.hot{border-color:var(--danger);color:var(--danger);background:rgba(220,70,96,.08)}
    @keyframes vxAiFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
    @keyframes vxAiWobble{0%,100%{transform:rotate(0)}25%{transform:rotate(-9deg)}75%{transform:rotate(9deg)}}
    @keyframes vxAiWave{0%,100%{transform:rotate(0)}35%,65%{transform:rotate(-22deg)}}
    @keyframes vxAiBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
    @keyframes vxAiPulse{0%,100%{opacity:.55;transform:scale(.94)}50%{opacity:1;transform:scale(1.06)}}
    .vy-ai-compose-extra{display:flex;align-items:center;gap:6px}
    .vy-ai-preview{display:flex;align-items:center;gap:10px;padding:8px 12px}
    .vy-ai-preview img{width:54px;height:54px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
    .vy-ai-preview button{background:transparent;color:var(--danger);font-weight:900;font-size:18px}
    .iconbtn.vy-ai-rec{background:var(--danger);color:#fff;animation:vxAiPulse 1s infinite}
    .bubble img.vy-ai-attach{max-width:180px;max-height:180px;border-radius:12px;display:block;margin-top:6px}
    .vy-ai-settings .vy-ai-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
    .vy-ai-settings .vy-ai-row .btn{font-size:12px;padding:8px 12px}
    /* composer layout (mobile-safe send button) */
    #aiPage .chat-compose{flex-wrap:nowrap;align-items:center;gap:6px}
    #aiPage .chat-compose input{flex:1 1 auto;min-width:0}
    #aiPage .chat-compose>.btn{flex:0 0 auto}
    #aiPage .vy-ai-compose-extra{display:flex;align-items:center;gap:6px;flex:0 0 auto}
    #aiPage .chat-compose .iconbtn{width:38px;height:38px;flex:0 0 auto}
    @media(max-width:560px){#aiPage .chat-compose{gap:4px;padding:8px}#aiPage .chat-compose .iconbtn{width:33px;height:33px}#aiPage .vy-ai-compose-extra{gap:4px}#aiPage .chat-compose>.btn{padding:11px 12px}}
    /* attachment previews */
    .vy-ai-preview.file .vy-ai-docico{width:54px;height:54px;border-radius:10px;border:1px solid var(--line);display:grid;place-items:center;font-size:24px;background:var(--surface2)}
    .vy-ai-preview .vy-ai-pvname{font-weight:800;font-size:12px;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    /* quick post chip */
    .vy-ai-quick{display:flex;gap:8px;padding:2px 2px 0}
    .vy-ai-quick button{background:transparent;border:1px dashed rgba(var(--accent-rgb),.5);color:var(--accent);font-weight:800;font-size:12px;padding:7px 12px;border-radius:999px}
    /* standalone AI post page */
    #vyPostPage{position:fixed;inset:0;z-index:160;background:var(--bg);color:var(--text);display:flex;flex-direction:column}
    #vyPostPage .vy-pp-head{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line);background:var(--surface)}
    #vyPostPage .vy-pp-head h3{margin:0;flex:1;font-size:16px}
    #vyPostPage .vy-pp-body{flex:1;display:flex;flex-direction:column;gap:12px;padding:16px;overflow:auto;max-width:760px;width:100%;margin:0 auto}
    #vyPostPage textarea{flex:1;min-height:220px;width:100%;border:1px solid var(--line);border-radius:16px;background:var(--surface);color:var(--text);padding:16px;font-size:16px;line-height:1.7;outline:0;resize:vertical;unicode-bidi:plaintext}
    #vyPostPage .vy-pp-actions{display:flex;gap:8px;flex-wrap:wrap}
    #vyPostPage .vy-pp-actions .btn{flex:1 1 auto;min-width:110px}
    #vyPostPage .vy-pp-actions .btn.reading{background:var(--danger)}
    @media(max-width:900px){#vxAiMascot{right:10px;bottom:85px;width:72px}#vxAiMascot .vx-mascot-stage{width:72px;height:72px}#vxAiMascot svg{width:62px;height:62px}#vxAiMascot .vx-ai-bubble{bottom:74px}}
    `;
    document.head.append(st);
  }

  /* ------------------------------------------------------------------ */
  /* Mascot state (active / paused / hidden / disabled)                 */
  /* ------------------------------------------------------------------ */
  const STORE = 'vybora_ai_mascot_state';
  const POS = 'vybora_ai_mascot_position';
  function readState() {
    try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { return {}; }
  }
  function writeState(s) {
    try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { }
    applyMascotVisibility();
  }
  function isHidden(s) {
    if (s.mode === 'disabled') return true;
    if (s.mode === 'hidden') return !s.until || s.until > Date.now();
    return false;
  }

  /* ------------------------------------------------------------------ */
  /* Mascot element                                                     */
  /* ------------------------------------------------------------------ */
  let mascot = null, dismissZone = null, bubbleEl = null;
  let bubbleTimer = null, phraseIdx = 0, sayTimer = null;

  function mascotSVG() {
    return `<span class="vx-mascot-glow"></span>
      <span class="vx-mascot-stage">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path class="vxAihArm" d="M74 46 Q92 28 88 14"/>
          <rect x="30" y="24" width="40" height="66" rx="20" class="vxAihBody"/>
          <circle cx="50" cy="52" r="27" class="vxAihFace"/>
          <circle cx="41" cy="50" r="4.4" class="vxAihEye"/>
          <circle cx="59" cy="50" r="4.4" class="vxAihEye"/>
          <path class="vxAihLine" d="M42 62 Q50 68 58 62"/>
          <path class="vxAihLine" d="M50 24 V12"/>
          <circle cx="50" cy="9" r="5" class="vxAihFace"/>
        </svg>
      </span>
      <span class="vx-ai-bubble" id="vxAiBubble" role="status" aria-live="polite"></span>
      <small class="vx-mascot-label">${esc(T('ai'))}</small>`;
  }

  function mountMascot() {
    if (!$('vxAiDismiss')) {
      dismissZone = document.createElement('div');
      dismissZone.id = 'vxAiDismiss';
      dismissZone.innerHTML = '<span>⬇</span><span>' + esc(T('hiddenMsg')) + '</span>';
      (document.getElementById('appView') || document.body).append(dismissZone);
    } else dismissZone = $('vxAiDismiss');

    // Always own the mascot element (drop the legacy inline one if it exists).
    const legacy = $('vxAiMascot');
    if (legacy) legacy.remove();
    mascot = document.createElement('button');
    mascot.id = 'vxAiMascot';
    mascot.type = 'button';
    mascot.setAttribute('aria-label', T('openAi'));
    mascot.innerHTML = mascotSVG();
    bubbleEl = mascot.querySelector('#vxAiBubble');
    (document.getElementById('appView') || document.body).append(mascot);
    wireDrag();
    wireInteractions();
    restorePosition();
    applyMascotVisibility();
    sayTimer = setInterval(tick, 9000);
    setTimeout(tick, 1600);
  }

  function applyMascotVisibility() {
    if (!mascot) return;
    const s = readState();
    const hidden = isHidden(s);
    mascot.style.display = hidden ? 'none' : '';
    mascot.classList.toggle('vx-paused', s.mode === 'paused');
    if (hidden) { try { clearTimeout(bubbleTimer); bubbleEl?.classList.remove('show'); } catch { } }
    const box = $('vyAiSettingsState');
    if (box) box.textContent = stateSummary(s);
  }

  function stateSummary(s) {
    if (s.mode === 'disabled') return T('disabledMsg');
    if (isHidden(s)) return T('hiddenUntil').replace('{t}', new Date(s.until).toLocaleString());
    if (s.mode === 'paused') return T('paused');
    return '✓';
  }

  function say(text, ms) {
    if (!bubbleEl) return;
    const s = readState();
    if (isHidden(s) || s.mode === 'paused') return;
    bubbleEl.textContent = text;
    bubbleEl.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubbleEl.classList.remove('show'), ms || 4600);
  }
  function tick() {
    const s = readState();
    if (isHidden(s) || s.mode === 'paused') return;
    // Auto-expire a timed hide.
    if (s.mode === 'hidden' && s.until && s.until <= Date.now()) { writeState({ mode: 'active' }); }
    const arr = PHRASES[lang()] || PHRASES.en;
    mascot.classList.remove('vx-face-1', 'vx-face-2', 'vx-face-3');
    mascot.classList.add('vx-face-' + (phraseIdx % 3 + 1));
    say(arr[phraseIdx++ % arr.length]);
  }

  function restorePosition() {
    try {
      const q = JSON.parse(localStorage.getItem(POS) || 'null');
      if (q && Number.isFinite(q.x) && Number.isFinite(q.y)) {
        mascot.style.left = Math.max(0, Math.min(innerWidth - mascot.offsetWidth, q.x)) + 'px';
        mascot.style.top = Math.max(0, Math.min(innerHeight - mascot.offsetHeight, q.y)) + 'px';
        mascot.style.right = 'auto'; mascot.style.bottom = 'auto';
      }
    } catch { }
  }

  function wireDrag() {
    let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, longPress = null, dragging = false;
    const inZone = () => {
      const r = dismissZone.getBoundingClientRect();
      const m = mascot.getBoundingClientRect();
      return m.top + m.height / 2 >= r.top - 24;
    };
    mascot.addEventListener('pointerdown', e => {
      const r = mascot.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; moved = false; dragging = true;
      try { mascot.setPointerCapture(e.pointerId); } catch { }
      longPress = setTimeout(() => {
        if (!moved) { dragging = false; try { mascot.releasePointerCapture(e.pointerId); } catch { } openMenu(); }
      }, 560);
    });
    mascot.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 7) { moved = true; clearTimeout(longPress); dismissZone.classList.add('show'); }
      if (!moved) return;
      const x = Math.max(0, Math.min(innerWidth - mascot.offsetWidth, ox + dx));
      const y = Math.max(0, Math.min(innerHeight - mascot.offsetHeight, oy + dy));
      mascot.style.left = x + 'px'; mascot.style.top = y + 'px';
      mascot.style.right = 'auto'; mascot.style.bottom = 'auto';
      dismissZone.classList.toggle('hot', inZone());
    });
    const end = () => {
      clearTimeout(longPress);
      dismissZone.classList.remove('show', 'hot');
      if (moved) {
        mascot.dataset.dragged = '1';
        if (inZone()) { dismissWithUndo(); }
        else {
          const r = mascot.getBoundingClientRect();
          try { localStorage.setItem(POS, JSON.stringify({ x: r.left, y: r.top })); } catch { }
        }
      }
      dragging = false;
    };
    mascot.addEventListener('pointerup', end);
    mascot.addEventListener('pointercancel', end);
  }

  function wireInteractions() {
    mascot.addEventListener('click', () => {
      if (mascot.dataset.dragged === '1') { mascot.dataset.dragged = '0'; return; }
      const s = readState();
      if (isHidden(s)) return;
      mascot.classList.add('vx-wobble');
      setTimeout(() => mascot.classList.remove('vx-wobble'), 520);
      const arr = PHRASES[lang()] || PHRASES.en;
      say(arr[Math.floor(Math.random() * arr.length)], 2600);
      BR.navigate('ai');
    });
    mascot.addEventListener('contextmenu', e => { e.preventDefault(); openMenu(); });
  }

  /* ------------------------------------------------------------------ */
  /* Long-press / context menu + settings controls                      */
  /* ------------------------------------------------------------------ */
  function openMenu() {
    const s = readState();
    const paused = s.mode === 'paused';
    const hidden = isHidden(s);
    const disabled = s.mode === 'disabled';
    BR.modal(`<h3>🤖 ${esc(T('menuTitle'))}</h3>
      <div class="post-menu" style="display:grid;gap:8px">
        <button class="btn secondary" id="vyAiOpen">${esc(T('openAi'))}</button>
        ${disabled ? `<button class="btn" id="vyAiEnable">${esc(T('enable'))}</button>`
        : `${hidden ? `<button class="btn" id="vyAiShow">${esc(T('showNow'))}</button>` : `<button class="btn secondary" id="vyAiPause">${esc(paused ? T('resume') : T('pause'))}</button>`}
           <button class="btn secondary" id="vyAiHide1">${esc(T('hide1'))}</button>
           <button class="btn secondary" id="vyAiHide8">${esc(T('hide8'))}</button>
           <button class="btn secondary" id="vyAiHideTom">${esc(T('hideTomorrow'))}</button>
           <button class="btn danger" id="vyAiDisable">${esc(T('disable'))}</button>`}
        <button class="btn ghost" id="vyAiReset">${esc(T('resetPos'))}</button>
        <button class="btn ghost" id="vyAiSettings">${esc(T('settings'))}</button>
        <button class="btn ghost" id="vyAiClose">${esc(T('close'))}</button>
      </div>`);
    $('vyAiOpen').onclick = () => { BR.closeModal(); BR.navigate('ai'); };
    $('vyAiPause') && ($('vyAiPause').onclick = () => { writeState({ ...readState(), mode: paused ? 'active' : 'paused' }); BR.closeModal(); toast(paused ? T('resumed') : T('paused')); });
    $('vyAiHide1') && ($('vyAiHide1').onclick = () => { writeState({ mode: 'hidden', until: Date.now() + 3600e3 }); BR.closeModal(); dismissWithUndo(); });
    $('vyAiHide8') && ($('vyAiHide8').onclick = () => { writeState({ mode: 'hidden', until: Date.now() + 8 * 3600e3 }); BR.closeModal(); dismissWithUndo(); });
    $('vyAiHideTom') && ($('vyAiHideTom').onclick = () => { const t = new Date(); t.setHours(24, 0, 0, 0); writeState({ mode: 'hidden', until: t.getTime() }); BR.closeModal(); dismissWithUndo(); });
    $('vyAiDisable') && ($('vyAiDisable').onclick = () => { writeState({ mode: 'disabled' }); BR.closeModal(); toast(T('disabledMsg') + ' · ' + T('alone')); });
    $('vyAiEnable') && ($('vyAiEnable').onclick = () => { writeState({ mode: 'active' }); BR.closeModal(); toast(T('enabledMsg')); });
    $('vyAiShow') && ($('vyAiShow').onclick = () => { writeState({ mode: 'active' }); BR.closeModal(); toast(T('resumed')); });
    $('vyAiReset').onclick = () => { try { localStorage.removeItem(POS); } catch { } mascot.style.left = ''; mascot.style.top = ''; mascot.style.right = '18px'; mascot.style.bottom = '100px'; BR.closeModal(); };
    $('vyAiSettings').onclick = () => { BR.closeModal(); BR.navigate('settings'); };
    $('vyAiClose').onclick = () => BR.closeModal();
  }

  function dismissWithUndo() {
    applyMascotVisibility();
    // Undo affordance rendered directly in the app toast area.
    const t = $('toast');
    if (t) {
      t.innerHTML = `${esc(T('hiddenMsg'))} <button id="vyAiUndo" style="margin-inline-start:8px;background:transparent;color:currentColor;text-decoration:underline;font-weight:900">${esc(T('undo'))}</button>`;
      t.classList.add('show');
      const u = document.getElementById('vyAiUndo');
      if (u) u.onclick = () => { writeState({ mode: 'active' }); t.classList.remove('show'); toast(T('resumed')); };
      setTimeout(() => t.classList.remove('show'), 4200);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Settings section                                                   */
  /* ------------------------------------------------------------------ */
  function injectSettings() {
    const page = $('settingsPage');
    if (!page || $('vyAiSettings')) return;
    if (!BR.state.user) return;
    const s = readState();
    const card = document.createElement('div');
    card.className = 'card right-card vy-ai-settings';
    card.id = 'vyAiSettings';
    card.innerHTML = `
      <h3>🤖 ${esc(T('ai'))}</h3>
      <p class="small muted" style="margin-top:-4px">${esc(T('alone'))}</p>
      <div class="small muted">${esc(T('menuTitle'))}: <b id="vyAiSettingsState">${esc(stateSummary(s))}</b></div>
      <div class="vy-ai-row">
        <button class="btn secondary" id="vyAiSetToggle">${esc(s.mode === 'disabled' ? T('enable') : T('disable'))}</button>
        <button class="btn secondary" id="vyAiSetPause">${esc(s.mode === 'paused' ? T('resume') : T('pause'))}</button>
        <button class="btn secondary" id="vyAiSetShow">${esc(T('showNow'))}</button>
      </div>
      <div class="vy-ai-row">
        <button class="btn ghost" id="vyAiSetHide1">${esc(T('hide1'))}</button>
        <button class="btn ghost" id="vyAiSetHide8">${esc(T('hide8'))}</button>
        <button class="btn ghost" id="vyAiSetHideTom">${esc(T('hideTomorrow'))}</button>
        <button class="btn ghost" id="vyAiSetReset">${esc(T('resetPos'))}</button>
      </div>`;
    const sdMain = page.querySelector('.vy-sd-main');
    const sdFooter = page.querySelector('.vy-sd-footer');
    if (sdMain && sdFooter) sdMain.insertBefore(card, sdFooter);
    else if (sdMain) sdMain.append(card);
    else page.append(card);
    $('vyAiSetToggle').onclick = () => {
      const cur = readState();
      if (cur.mode === 'disabled') { writeState({ mode: 'active' }); toast(T('enabledMsg')); }
      else { writeState({ mode: 'disabled' }); toast(T('disabledMsg')); }
      injectSettingsRefresh();
    };
    $('vyAiSetPause').onclick = () => { const cur = readState(); writeState({ mode: cur.mode === 'paused' ? 'active' : 'paused' }); injectSettingsRefresh(); };
    $('vyAiSetShow').onclick = () => { writeState({ mode: 'active' }); applyMascotVisibility(); injectSettingsRefresh(); };
    $('vyAiSetHide1').onclick = () => { writeState({ mode: 'hidden', until: Date.now() + 3600e3 }); toast(T('hiddenMsg')); injectSettingsRefresh(); };
    $('vyAiSetHide8').onclick = () => { writeState({ mode: 'hidden', until: Date.now() + 8 * 3600e3 }); toast(T('hiddenMsg')); injectSettingsRefresh(); };
    $('vyAiSetHideTom').onclick = () => { const t = new Date(); t.setHours(24, 0, 0, 0); writeState({ mode: 'hidden', until: t.getTime() }); toast(T('hiddenMsg')); injectSettingsRefresh(); };
    $('vyAiSetReset').onclick = () => { try { localStorage.removeItem(POS); } catch { } mascot.style.left = ''; mascot.style.top = ''; mascot.style.right = '18px'; mascot.style.bottom = '100px'; toast('✓'); };
  }
  function injectSettingsRefresh() { const el = $('vyAiSettings'); if (el) { el.remove(); } injectSettings(); }

  /* ------------------------------------------------------------------ */
  /* AI chat: image (vision) + voice-to-text                            */
  /* ------------------------------------------------------------------ */
  let pendingImage = ''; // data URL
  let pendingDoc = null;  // { name, mime, data }
  let recognition = null, listening = false;

  const DOC_ACCEPT = 'application/pdf,.doc,.docx,.txt,.md,.csv,.json,.xml,.log,.html,.js,.ts,.css,.yml,.yaml,application/json,text/*';

  function readFileAsDataURL(f) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result || ''));
      r.onerror = () => rej(new Error('read'));
      r.readAsDataURL(f);
    });
  }

  function renderAiPreview() {
    const pv = $('vyAiImagePreview');
    if (!pv) return;
    if (!pendingImage && !pendingDoc) { pv.className = 'vy-ai-preview hidden'; pv.innerHTML = ''; return; }
    pv.classList.remove('hidden');
    if (pendingImage) {
      pv.className = 'vy-ai-preview';
      pv.innerHTML = `<img src="${esc(pendingImage)}" alt=""><span class="small muted">${esc(T('attach'))}</span><button type="button" id="vyAiImgClear" aria-label="${esc(T('remove'))}">✕</button>`;
    } else {
      pv.className = 'vy-ai-preview file';
      pv.innerHTML = `<span class="vy-ai-docico">📄</span><span class="vy-ai-pvname" dir="auto">${esc(pendingDoc.name)}</span><button type="button" id="vyAiImgClear" aria-label="${esc(T('remove'))}">✕</button>`;
    }
    $('vyAiImgClear').onclick = clearAiAttachment;
  }

  function clearAiAttachment() {
    pendingImage = ''; pendingDoc = null;
    const f = $('vyAiImageInput'); if (f) f.value = '';
    const d = $('vyAiDocInput'); if (d) d.value = '';
    renderAiPreview();
  }

  function enhanceAiChat() {
    const page = $('aiPage');
    if (!page || $('vyAiCam')) return;
    const compose = page.querySelector('.chat-compose');
    if (!compose) return;

    const file = document.createElement('input');
    file.type = 'file'; file.id = 'vyAiImageInput'; file.accept = 'image/*'; file.className = 'hidden';
    const doc = document.createElement('input');
    doc.type = 'file'; doc.id = 'vyAiDocInput'; doc.accept = DOC_ACCEPT; doc.className = 'hidden';
    const cam = document.createElement('button');
    cam.type = 'button'; cam.id = 'vyAiCam'; cam.className = 'iconbtn'; cam.title = T('cam'); cam.textContent = '📷';
    const docBtn = document.createElement('button');
    docBtn.type = 'button'; docBtn.id = 'vyAiDoc'; docBtn.className = 'iconbtn'; docBtn.title = T('attachFile'); docBtn.textContent = '📎';
    const mic = document.createElement('button');
    mic.type = 'button'; mic.id = 'vyAiMic'; mic.className = 'iconbtn'; mic.title = T('mic'); mic.textContent = '🎙️';
    const wrap = document.createElement('div');
    wrap.className = 'vy-ai-compose-extra';
    wrap.append(cam, docBtn, mic);

    const preview = document.createElement('div');
    preview.id = 'vyAiImagePreview'; preview.className = 'vy-ai-preview hidden';

    const ask = $('askAI');
    compose.insertBefore(file, ask || null);
    compose.insertBefore(doc, ask || null);
    compose.insertBefore(wrap, ask || null);
    compose.parentElement.insertBefore(preview, compose);

    cam.onclick = () => file.click();
    docBtn.onclick = () => doc.click();

    file.onchange = () => {
      const f = file.files && file.files[0];
      if (!f) return;
      if (!f.type.startsWith('image/')) { toast(T('imageOnly')); return; }
      readFileAsDataURL(f)
        .then(url => { pendingDoc = null; pendingImage = url; renderAiPreview(); })
        .catch(() => toast(T('aiError')));
    };
    doc.onchange = async () => {
      const f = doc.files && doc.files[0];
      if (!f) return;
      try {
        const data = await readFileAsDataURL(f);
        pendingImage = ''; pendingDoc = { name: f.name || 'document', mime: f.type || '', data };
        renderAiPreview();
      } catch { toast(T('aiError')); }
    };

    mic.onclick = toggleSpeech;

    const input = $('aiInput');
    if (input) input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAi(); } });
    if (ask) ask.onclick = sendAi;

    // Quick "draft a post" entry point on the AI page.
    const head = page.querySelector('.page-head');
    if (head && !$('vyAiQuick')) {
      const row = document.createElement('div');
      row.className = 'vy-ai-quick'; row.id = 'vyAiQuick';
      row.innerHTML = `<button type="button" id="vyAiQuickPost">✍️ ${esc(T('quickPost'))}</button>`;
      head.after(row);
      $('vyAiQuickPost').onclick = quickPost;
    }
  }

  function speechLang() {
    return { ar: 'ar-SA', en: 'en-US', fr: 'fr-FR', tr: 'tr-TR' }[lang()] || 'en-US';
  }
  function toggleSpeech() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const mic = $('vyAiMic');
    if (!SR) { toast(T('speechUnsupported')); return; }
    if (listening && recognition) { try { recognition.stop(); } catch { } return; }
    try {
      recognition = new SR();
      recognition.lang = speechLang();
      recognition.interimResults = true;
      recognition.continuous = false;
      const input = $('aiInput');
      const base = input ? input.value.trim() : '';
      recognition.onstart = () => { listening = true; mic && mic.classList.add('vy-ai-rec'); mic && (mic.title = T('listening')); };
      recognition.onresult = ev => {
        let text = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) text += ev.results[i][0].transcript;
        if (input) input.value = (base ? base + ' ' : '') + text.trim();
      };
      recognition.onerror = ev => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toast(T('micDenied'));
        else if (ev.error !== 'aborted') toast(T('speechUnsupported'));
      };
      recognition.onend = () => { listening = false; mic && mic.classList.remove('vy-ai-rec'); mic && (mic.title = T('mic')); };
      recognition.start();
    } catch { toast(T('speechUnsupported')); }
  }

  function isPostRequest(text) {
    const t = String(text || '');
    if (!t) return false;
    if (/(منشور|بوست|انش[رR]|اكتب .*(منشور|بوست))/.test(t)) return true;
    if (/(paylaş|gönderi)/i.test(t)) return true;
    if (/(rédig|écri|propos)[^.\n]*\b(post|publication|légende|statut)\b/i.test(t)) return true;
    if (/\b(write|draft|compose|create|suggest|generate|make)\b[^.\n]{0,40}\b(post|status|caption|update|publication)\b/i.test(t)) return true;
    return false;
  }

  function stripFiller(raw) {
    let s = String(raw || '').trim();
    if (!s) return s;
    if (/^["“«'].*["”»']$/.test(s) && s.length > 2) s = s.slice(1, -1).trim();
    const fillerAr = /^(?:إليك(?:كم)?|تفضل(?:وا)?|بالطبع|بالتأكيد|بكل\s+سرور|يسعدني|هذه\s+هي|هذا\s+هو|النسخة\s+المعدلة|الصيغة\s+الجديدة|المنشور\s+المقترح|مسودة\s+منشور|تم\s+تعديل\s+المنشور|تم\s+تعديل\s+النص|بعد\s+التعديل)(?=[\s،:：.]|$)/;
    const fillerLatin = /^(?:here('|’| i)?s?|sure|of course|certainly|absolutely|i'?d be happy|i can help|this is|the revised|the updated|revised version|voici|bien s[ûu]r|la version modifiée|hasta|claro|por supuesto|elbette|tabii|işte|revize edilmiş)\b/i;
    const lines = s.split('\n');
    while (lines.length && (fillerAr.test(lines[0].trim()) || fillerLatin.test(lines[0].trim()))) lines.shift();
    s = lines.join('\n').trim();
    s = s.replace(/^\s*(?:إليك(?:كم)?|بالطبع|بالتأكيد|here('|’| i)?s?|sure|of\s+course|voici|işte|tabii)[^:\n]{0,120}[:：]\s*/i, '');
    if (s.split('\n').length) s = s.replace(/^\s*(post|publication|caption|text|منشور|بوست|النص|النسخة|gönderi)\s*[:：\-–]\s*/i, '');
    return s.trim();
  }

  async function sendAi() {
    const input = $('aiInput'), box = $('aiMessages'), btn = $('askAI');
    if (!input || !box) return;
    const text = input.value.trim();
    if (!text && !pendingImage && !pendingDoc) return;
    const image = pendingImage;
    const docFile = pendingDoc;
    const wantPost = !image && !docFile && isPostRequest(text);
    const shownText = text || T('describe');
    box.insertAdjacentHTML('beforeend', `<div class="bubble mine" dir="auto">${esc(shownText)}${image ? `<img class="vy-ai-attach" src="${esc(image)}" alt="">` : ''}${docFile ? `<div class="small">📄 ${esc(docFile.name)}</div>` : ''}</div>`);
    input.value = '';
    clearAiAttachment();
    if (btn) btn.disabled = true;
    box.scrollTop = box.scrollHeight;
    try {
      const payload = {
        message: text || (docFile ? 'Analyze this document.' : 'Describe this image.'),
        language: (BR.state && BR.state.lang) || lang()
      };
      if (image) payload.image = image;
      if (docFile) payload.file = { name: docFile.name, mime: docFile.mime, data: docFile.data };
      if (wantPost) payload.mode = 'post';
      const r = await fetch('/api/ai', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || d.message || ('AI HTTP ' + r.status));
      const ans = d.reply || d.output || d.message;
      if (!ans) throw new Error(T('aiError'));
      if (wantPost) openPostPage(stripFiller(ans));
      else box.insertAdjacentHTML('beforeend', `<div class="bubble" dir="auto" style="unicode-bidi:plaintext;text-align:start">${esc(ans)}</div>`);
    } catch (e) {
      box.insertAdjacentHTML('beforeend', `<div class="bubble" dir="auto">${esc(T('aiError'))}: ${esc(e.message)}</div>`);
    } finally {
      if (btn) btn.disabled = false;
      box.scrollTop = box.scrollHeight;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Standalone AI post suggestion page (raw post text only)            */
  /* ------------------------------------------------------------------ */
  function openPostPage(rawText) {
    // Route all AI post generation into the dedicated full-screen editing workspace.
    if (window.VYBORA_SMART_SUGGEST && typeof window.VYBORA_SMART_SUGGEST.open === 'function') {
      return window.VYBORA_SMART_SUGGEST.open({ initialText: stripFiller(rawText) });
    }
    if ($('vyPostPage')) $('vyPostPage').remove();
    speakStop();
    const overlay = document.createElement('div');
    overlay.id = 'vyPostPage';
    overlay.innerHTML = `<div class="vy-pp-head"><button type="button" class="iconbtn" id="vyPpBack" aria-label="${esc(T('back'))}">←</button><h3>✍️ ${esc(T('postTitle'))}</h3></div>
      <div class="vy-pp-body">
        <textarea id="vyPostText" dir="auto" spellcheck="false"></textarea>
        <div class="vy-pp-actions">
          <button type="button" class="btn secondary" id="vyPpRead">🔊 ${esc(T('read'))}</button>
          <button type="button" class="btn secondary" id="vyPpEdit">✎ ${esc(T('edit'))}</button>
          <button type="button" class="btn secondary" id="vyPpCopy">⧉ ${esc(T('copy'))}</button>
          <button type="button" class="btn" id="vyPpPublish">📤 ${esc(T('publish'))}</button>
          <button type="button" class="btn ghost" id="vyPpBack2">${esc(T('back'))}</button>
        </div>
      </div>`;
    document.body.append(overlay);
    const ta = $('vyPostText');
    ta.value = rawText || '';

    const close = () => { speakStop(); overlay.remove(); };
    $('vyPpBack').onclick = close;
    $('vyPpBack2').onclick = close;

    $('vyPpRead').onclick = () => {
      const readBtn = $('vyPpRead');
      if (speaking) { speakStop(); readBtn.classList.remove('reading'); readBtn.innerHTML = '🔊 ' + esc(T('read')); return; }
      speakText(ta.value);
      readBtn.classList.add('reading'); readBtn.innerHTML = '⏹';
    };
    $('vyPpEdit').onclick = () => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); };
    $('vyPpCopy').onclick = async () => {
      const val = ta.value;
      try { await navigator.clipboard.writeText(val); toast(T('copied')); }
      catch { try { ta.select(); document.execCommand('copy'); toast(T('copied')); } catch { toast(T('publishFail')); } }
    };
    $('vyPpPublish').onclick = () => publishPost(ta.value, overlay);
  }

  function publishPost(content, overlay) {
    const text = String(content || '').trim();
    const user = BR.state && BR.state.user;
    if (!user) { toast(T('noLogin')); return; }
    if (!text) return;
    const btn = $('vyPpPublish');
    if (btn) { btn.disabled = true; btn.innerHTML = '📤 ' + esc(T('publishTo')); }
    BR.api('/rest/v1/posts', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ user_id: user.id, content: text, privacy: 'public' })
    }).then(() => {
      toast(T('published'));
      try { overlay.remove(); } catch { }
      try { BR.navigate('home'); } catch { }
    }).catch(e => {
      if (btn) { btn.disabled = false; btn.innerHTML = '📤 ' + esc(T('publish')); }
      toast(T('publishFail') + ': ' + (e && e.message ? e.message : ''));
    });
  }

  function quickPost() {
    BR.modal(`<div class="modal-head"><h3>✍️ ${esc(T('quickPost'))}</h3><button type="button" class="iconbtn" onclick="closeModal()">×</button></div>
      <div class="field"><label>${esc(T('topic'))}</label><textarea id="vyAiTopic" dir="auto"></textarea></div>
      <div class="modal-actions"><button type="button" class="btn secondary" onclick="closeModal()">${esc(T('close'))}</button><button type="button" class="btn" id="vyAiTopicGo">${esc(T('quickPost'))}</button></div>`);
    $('vyAiTopicGo').onclick = async () => {
      const topic = ($('vyAiTopic').value || '').trim();
      if (!topic) return;
      const go = $('vyAiTopicGo');
      go.disabled = true; go.textContent = T('generating');
      try {
        const r = await fetch('/api/ai', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: 'Write a social post about: ' + topic, language: (BR.state && BR.state.lang) || lang(), mode: 'post' })
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || d.message || ('AI HTTP ' + r.status));
        const ans = d.reply || d.output || d.message;
        if (!ans) throw new Error(T('aiError'));
        BR.closeModal();
        openPostPage(stripFiller(ans));
      } catch (e) {
        toast(T('aiError') + ': ' + e.message);
      } finally {
        go.disabled = false; go.textContent = T('quickPost');
      }
    };
    setTimeout(() => { const t = $('vyAiTopic'); if (t) t.focus(); }, 50);
  }

  let speaking = false;
  function speakText(text) {
    try {
      const synth = window.speechSynthesis;
      if (!synth || !text) return;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = speechLang();
      u.onend = () => { speaking = false; };
      u.onerror = () => { speaking = false; };
      speaking = true;
      synth.speak(u);
    } catch { speaking = false; }
  }
  function speakStop() {
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch { }
    speaking = false;
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                            */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    if (!bridge || bridge._aiMascotInstalled) return;
    bridge._aiMascotInstalled = true;
    BR = bridge;
    injectStyles();
    mountMascot();
    enhanceAiChat();

    const base = bridge.navigate;
    bridge.navigate = function (...args) {
      base.apply(null, args);
      if (bridge.state.page === 'settings') injectSettings();
    };

    // Keep the AI button label localized when the app language changes.
    const markLang = () => {
      const s = $('vxAiMascot'); if (s) { const lbl = s.querySelector('.vx-mascot-label'); if (lbl) lbl.textContent = T('ai'); s.setAttribute('aria-label', T('openAi')); }
      const cam = $('vyAiCam'); if (cam) cam.title = T('cam');
      const mic = $('vyAiMic'); if (mic) mic.title = T('mic');
      const dbtn = $('vyAiDoc'); if (dbtn) dbtn.title = T('attachFile');
      const q = $('vyAiQuickPost'); if (q) q.textContent = '✍️ ' + T('quickPost');
      const pp = $('vyPostPage');
      if (pp && !pp.classList.contains('hidden')) { const r = $('vyPpRead'); if (r) r.title = T('read'); }
      applyMascotVisibility();
    };
    document.addEventListener('click', e => { if (e.target.closest('.vy-lang-btn,#settingsLanguage,[data-lang]')) setTimeout(markLang, 60); });
    setTimeout(markLang, 800);
    setInterval(() => { const s = readState(); if (s.mode === 'hidden' && s.until && s.until <= Date.now()) writeState({ mode: 'active' }); }, 60000);
  }

  window.VYBORA_AI = { install, injectSettings, openMenu, applyMascotVisibility };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
