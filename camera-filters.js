/* VYBORA STEP 3 — Visual & face camera filters (Snapchat-style lenses).
   Live canvas/face effects organised into visual categories with thumbnail previews
   (Women, Men, Beard & Facial Hair, Face & Beauty, Eyes & Lips, Funny Masks,
   Cinematic & Lighting) for photos AND recorded videos, plus Save / Publish to feed /
   Share to story actions on the captured media.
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

  const TR = {
    en: {
      filters: 'Filters & Masks', studio: 'Camera & filters', camera: 'Camera', photo: 'Photo', video: 'Video',
      pick: 'Pick file', capture: 'Capture', record: 'Record', stop: 'Stop', use: 'Use', cancel: 'Cancel',
      lut: 'Visual filters', mask: 'Face masks', none: 'None', glasses: 'Glasses', crown: 'Crown',
      ears: 'Bunny ears', sparkles: 'Sparkles', cat: 'Cat', santa: 'Santa', flower: 'Flower', halo: 'Halo',
      dragHint: 'Drag the preview to reposition the mask.', cameras: 'camera', recording: 'Recording…',
      processing: 'Processing…', noCamera: 'Camera unavailable', failedPrepared: 'Could not prepare the media',
      save: 'Save', feed: 'Publish to feed', story: 'Share to story', saved: 'Saved ✓', published: 'Published ✓',
      storyShared: 'Shared to story ✓', uploadFail: 'Upload failed', shareFail: 'Share failed',
      login: 'Please sign in first', result: 'Your capture', retake: 'Retake'
    },
    ar: {
      filters: 'الفلاتر والأقنعة', studio: 'الكاميرا والفلاتر', camera: 'الكاميرا', photo: 'صورة', video: 'فيديو',
      pick: 'اختر ملفاً', capture: 'التقاط', record: 'تسجيل', stop: 'إيقاف', use: 'استخدام', cancel: 'إلغاء',
      lut: 'الفلاتر البصرية', mask: 'أقنعة الوجه', none: 'بدون', glasses: 'نظارات', crown: 'تاج',
      ears: 'أذنا الأرنب', sparkles: 'بريق', cat: 'قطة', santa: 'سانتا', flower: 'زهرة', halo: 'هالة',
      dragHint: 'اسحب المعاينة لإعادة موضع القناع.', cameras: 'كاميرا', recording: 'جارٍ التسجيل…',
      processing: 'جارٍ المعالجة…', noCamera: 'الكاميرا غير متاحة', failedPrepared: 'تعذر تجهيز الوسائط',
      save: 'حفظ', feed: 'نشر في التلقيم', story: 'مشاركة في القصة', saved: 'تم الحفظ ✓', published: 'تم النشر ✓',
      storyShared: 'تمت المشاركة في القصة ✓', uploadFail: 'فشل الرفع', shareFail: 'فشلت المشاركة',
      login: 'يرجى تسجيل الدخول أولاً', result: 'التقاطك', retake: 'إعادة'
    },
    fr: {
      filters: 'Filtres et masques', studio: 'Caméra et filtres', camera: 'Caméra', photo: 'Photo', video: 'Vidéo',
      pick: 'Choisir un fichier', capture: 'Capturer', record: 'Enregistrer', stop: 'Arrêter', use: 'Utiliser', cancel: 'Annuler',
      lut: 'Filtres visuels', mask: 'Masques de visage', none: 'Aucun', glasses: 'Lunettes', crown: 'Couronne',
      ears: 'Oreilles de lapin', sparkles: 'Étincelles', cat: 'Chat', santa: 'Père Noël', flower: 'Fleur', halo: 'Auréole',
      dragHint: 'Faites glisser l’aperçu pour déplacer le masque.', cameras: 'caméra', recording: 'Enregistrement…',
      processing: 'Traitement…', noCamera: 'Caméra indisponible', failedPrepared: 'Impossible de préparer le média',
      save: 'Enregistrer', feed: 'Publier', story: 'Partager en story', saved: 'Enregistré ✓', published: 'Publié ✓',
      storyShared: 'Partagé en story ✓', uploadFail: 'Échec du téléversement', shareFail: 'Échec du partage',
      login: 'Veuillez vous connecter', result: 'Votre capture', retake: 'Reprendre'
    },
    tr: {
      filters: 'Filtreler ve maskeler', studio: 'Kamera ve filtreler', camera: 'Kamera', photo: 'Fotoğraf', video: 'Video',
      pick: 'Dosya seç', capture: 'Çek', record: 'Kaydet', stop: 'Durdur', use: 'Kullan', cancel: 'İptal',
      lut: 'Görsel filtreler', mask: 'Yüz maskeleri', none: 'Yok', glasses: 'Gözlük', crown: 'Taç',
      ears: 'Tavşan kulakları', sparkles: 'Işıltı', cat: 'Kedi', santa: 'Noel baba', flower: 'Çiçek', halo: 'Hale',
      dragHint: 'Maskeyi taşımak için önizlemeyi sürükleyin.', cameras: 'kamera', recording: 'Kaydediliyor…',
      processing: 'İşleniyor…', noCamera: 'Kamera kullanılamıyor', failedPrepared: 'Medya hazırlanamadı',
      save: 'Kaydet', feed: 'Akışta paylaş', story: 'Hikâyede paylaş', saved: 'Kaydedildi ✓', published: 'Paylaşıldı ✓',
      storyShared: 'Hikâyede paylaşıldı ✓', uploadFail: 'Yükleme başarısız', shareFail: 'Paylaşım başarısız',
      login: 'Lütfen önce giriş yapın', result: 'Çekimin', retake: 'Yeniden'
    }
  };
  const T = k => (TR[lang()] && TR[lang()][k]) || TR.en[k] || k;

  /* ------------------------------------------------------------------ */
  /* Categories                                                          */
  /* ------------------------------------------------------------------ */
  const CATS = [
    { key: 'women', icon: '👩', label: { en: 'Women', ar: 'نساء', fr: 'Femmes', tr: 'Kadınlar' } },
    { key: 'men', icon: '👨', label: { en: 'Men', ar: 'رجال', fr: 'Hommes', tr: 'Erkekler' } },
    { key: 'beard', icon: '🧔', label: { en: 'Beard', ar: 'لحية', fr: 'Barbe', tr: 'Sakal' } },
    { key: 'beauty', icon: '💄', label: { en: 'Beauty', ar: 'تجميل', fr: 'Beauté', tr: 'Güzellik' } },
    { key: 'eyes', icon: '💋', label: { en: 'Eyes & Lips', ar: 'عيون وشفاه', fr: 'Yeux & lèvres', tr: 'Göz & dudak' } },
    { key: 'funny', icon: '🤡', label: { en: 'Funny', ar: 'مضحكة', fr: 'Drôles', tr: 'Komik' } },
    { key: 'cinema', icon: '🎬', label: { en: 'Cinematic', ar: 'سينمائي', fr: 'Cinéma', tr: 'Sinematik' } }
  ];
  const catLabel = c => (c.label[lang()] || c.label.en);

  /* A "look" combines a colour LUT (css) with optional emoji face overlays (mask). */
  const LOOKS = [
    // Classic / neutral
    { key: 'none', cat: 'cinema', css: 'none', mask: [] },

    // Women
    { key: 'crown', cat: 'women', css: 'brightness(1.06) saturate(1.08)', mask: [{ e: '👑', x: .5, y: .14, s: .34 }] },
    { key: 'flower', cat: 'women', css: 'saturate(1.2) brightness(1.05)', mask: [{ e: '🌸', x: .5, y: .13, s: .3 }] },
    { key: 'ears', cat: 'women', css: 'brightness(1.08) saturate(1.1)', mask: [{ e: '🐰', x: .5, y: .12, s: .46 }] },
    { key: 'angel', cat: 'women', css: 'brightness(1.12) saturate(1.05)', mask: [{ e: '😇', x: .5, y: .13, s: .3 }] },
    { key: 'princess', cat: 'women', css: 'sepia(.12) saturate(1.25) brightness(1.06)', mask: [{ e: '👑', x: .5, y: .13, s: .32 }, { e: '✨', x: .2, y: .34, s: .1 }, { e: '✨', x: .8, y: .32, s: .1 }] },

    // Men
    { key: 'shades', cat: 'men', css: 'contrast(1.12) saturate(1.05)', mask: [{ e: '🕶️', x: .5, y: .4, s: .42 }] },
    { key: 'tophat', cat: 'men', css: 'contrast(1.12) saturate(1.02)', mask: [{ e: '🎩', x: .5, y: .12, s: .34 }] },
    { key: 'bowtie', cat: 'men', css: 'contrast(1.1) saturate(1.08)', mask: [{ e: '🎩', x: .5, y: .12, s: .32 }, { e: '🎀', x: .5, y: .85, s: .2 }] },
    { key: 'rugged', cat: 'men', css: 'contrast(1.25) saturate(.9)', mask: [] },

    // Beard & facial hair
    { key: 'beard', cat: 'beard', css: 'contrast(1.12) saturate(.95)', mask: [{ e: '🧔', x: .5, y: .52, s: .5 }] },
    { key: 'goatee', cat: 'beard', css: 'contrast(1.1) saturate(.95)', mask: [{ e: '🧔‍♂️', x: .5, y: .56, s: .44 }] },
    { key: 'mustache', cat: 'beard', css: 'contrast(1.1) saturate(.98)', mask: [{ e: '🥸', x: .5, y: .46, s: .5 }] },
    { key: 'grandpa', cat: 'beard', css: 'sepia(.15) contrast(1.05)', mask: [{ e: '🧓', x: .5, y: .18, s: .5 }] },

    // Face & beauty
    { key: 'beauty', cat: 'beauty', css: 'brightness(1.08) contrast(.95) saturate(1.06)', mask: [{ e: '✨', x: .22, y: .28, s: .12 }, { e: '✨', x: .78, y: .26, s: .1 }] },
    { key: 'glow', cat: 'beauty', css: 'brightness(1.14) saturate(1.08)', mask: [{ e: '✨', x: .5, y: .2, s: .14 }, { e: '✨', x: .24, y: .5, s: .1 }] },
    { key: 'smooth', cat: 'beauty', css: 'contrast(.9) brightness(1.1) saturate(1.04)', mask: [] },
    { key: 'sparkle', cat: 'beauty', css: 'brightness(1.1) saturate(1.1)', mask: [{ e: '✨', x: .2, y: .3, s: .14 }, { e: '✨', x: .8, y: .26, s: .12 }, { e: '✨', x: .74, y: .62, s: .1 }] },

    // Eyes & lips
    { key: 'hearteyes', cat: 'eyes', css: 'saturate(1.15) brightness(1.04)', mask: [{ e: '💕', x: .5, y: .2, s: .3 }] },
    { key: 'kiss', cat: 'eyes', css: 'saturate(1.15) brightness(1.05)', mask: [{ e: '💋', x: .5, y: .62, s: .26 }] },
    { key: 'love', cat: 'eyes', css: 'saturate(1.2) brightness(1.06)', mask: [{ e: '❤️', x: .2, y: .28, s: .14 }, { e: '❤️', x: .8, y: .26, s: .12 }] },
    { key: 'stare', cat: 'eyes', css: 'contrast(1.15) saturate(1.05)', mask: [{ e: '👀', x: .5, y: .4, s: .34 }] },

    // Funny masks
    { key: 'cat', cat: 'funny', css: 'saturate(1.1)', mask: [{ e: '🐱', x: .5, y: .13, s: .42 }] },
    { key: 'dog', cat: 'funny', css: 'saturate(1.1)', mask: [{ e: '🐶', x: .5, y: .13, s: .42 }] },
    { key: 'clown', cat: 'funny', css: 'saturate(1.3) contrast(1.05)', mask: [{ e: '🤡', x: .5, y: .16, s: .45 }] },
    { key: 'frog', cat: 'funny', css: 'saturate(1.15)', mask: [{ e: '🐸', x: .5, y: .14, s: .44 }] },
    { key: 'panda', cat: 'funny', css: 'saturate(1.05)', mask: [{ e: '🐼', x: .5, y: .14, s: .44 }] },
    { key: 'santa', cat: 'funny', css: 'saturate(1.1)', mask: [{ e: '🎅', x: .5, y: .13, s: .38 }] },
    { key: 'ghost', cat: 'funny', css: 'brightness(1.08) contrast(.95)', mask: [{ e: '👻', x: .5, y: .16, s: .44 }] },

    // Cinematic & lighting
    { key: 'vivid', cat: 'cinema', css: 'saturate(1.5) contrast(1.08)', mask: [] },
    { key: 'warm', cat: 'cinema', css: 'sepia(.25) saturate(1.3)', mask: [] },
    { key: 'cool', cat: 'cinema', css: 'hue-rotate(15deg) saturate(1.15)', mask: [] },
    { key: 'mono', cat: 'cinema', css: 'grayscale(1) contrast(1.05)', mask: [] },
    { key: 'vintage', cat: 'cinema', css: 'sepia(.5) contrast(.9) saturate(.8)', mask: [] },
    { key: 'soft', cat: 'cinema', css: 'brightness(1.08) contrast(.9) saturate(.95)', mask: [] },
    { key: 'dramatic', cat: 'cinema', css: 'contrast(1.4) saturate(1.25)', mask: [] },
    { key: 'fade', cat: 'cinema', css: 'saturate(.7) brightness(1.06) contrast(.92)', mask: [] },
    { key: 'pop', cat: 'cinema', css: 'saturate(1.6) contrast(1.15) hue-rotate(-8deg)', mask: [] },
    { key: 'noir', cat: 'cinema', css: 'grayscale(1) contrast(1.5) brightness(.95)', mask: [] },
    { key: 'teal', cat: 'cinema', css: 'hue-rotate(160deg) saturate(1.2) contrast(1.05)', mask: [] }
  ];

  const LBL = {
    none: { en: 'None', ar: 'بدون', fr: 'Aucun', tr: 'Yok' },
    crown: { en: 'Crown', ar: 'تاج', fr: 'Couronne', tr: 'Taç' },
    flower: { en: 'Flower', ar: 'زهرة', fr: 'Fleur', tr: 'Çiçek' },
    ears: { en: 'Bunny ears', ar: 'أذنا الأرنب', fr: 'Oreilles', tr: 'Kulaklar' },
    angel: { en: 'Angel', ar: 'ملاك', fr: 'Ange', tr: 'Melek' },
    princess: { en: 'Princess', ar: 'أميرة', fr: 'Princesse', tr: 'Prenses' },
    shades: { en: 'Shades', ar: 'نظارات', fr: 'Lunettes', tr: 'Gözlük' },
    tophat: { en: 'Top hat', ar: 'قبعة', fr: 'Haut-de-forme', tr: 'Şapka' },
    bowtie: { en: 'Dapper', ar: 'أنيق', fr: 'Élégant', tr: 'Şık' },
    rugged: { en: 'Rugged', ar: 'خشن', fr: 'Rugueux', tr: 'Sert' },
    beard: { en: 'Beard', ar: 'لحية', fr: 'Barbe', tr: 'Sakal' },
    goatee: { en: 'Goatee', ar: 'لحية الذقن', fr: 'Bouc', tr: 'Keçi sakalı' },
    mustache: { en: 'Mustache', ar: 'شارب', fr: 'Moustache', tr: 'Bıyık' },
    grandpa: { en: 'Grandpa', ar: 'جدّ', fr: 'Grand-père', tr: 'Dede' },
    beauty: { en: 'Beauty', ar: 'تجميل', fr: 'Beauté', tr: 'Güzellik' },
    glow: { en: 'Glow', ar: 'توهّج', fr: 'Éclat', tr: 'Işıltı' },
    smooth: { en: 'Smooth', ar: 'ناعم', fr: 'Lisse', tr: 'Pürüzsüz' },
    sparkle: { en: 'Sparkle', ar: 'بريق', fr: 'Étincelles', tr: 'Parıltı' },
    hearteyes: { en: 'Heart eyes', ar: 'عيون القلب', fr: 'Yeux cœur', tr: 'Kalp göz' },
    kiss: { en: 'Kiss', ar: 'قبلة', fr: 'Bisou', tr: 'Öpücük' },
    love: { en: 'Love', ar: 'حب', fr: 'Amour', tr: 'Aşk' },
    stare: { en: 'Stare', ar: 'نظرة', fr: 'Regard', tr: 'Bakış' },
    cat: { en: 'Cat', ar: 'قطة', fr: 'Chat', tr: 'Kedi' },
    dog: { en: 'Dog', ar: 'كلب', fr: 'Chien', tr: 'Köpek' },
    clown: { en: 'Clown', ar: 'مهرج', fr: 'Clown', tr: 'Palyaço' },
    frog: { en: 'Frog', ar: 'ضفدع', fr: 'Grenouille', tr: 'Kurbağa' },
    panda: { en: 'Panda', ar: 'باندا', fr: 'Panda', tr: 'Panda' },
    santa: { en: 'Santa', ar: 'سانتا', fr: 'Père Noël', tr: 'Noel baba' },
    ghost: { en: 'Ghost', ar: 'شبح', fr: 'Fantôme', tr: 'Hayalet' },
    vivid: { en: 'Vivid', ar: 'زاهي', fr: 'Vif', tr: 'Canlı' },
    warm: { en: 'Warm', ar: 'دافئ', fr: 'Chaud', tr: 'Sıcak' },
    cool: { en: 'Cool', ar: 'بارد', fr: 'Froid', tr: 'Soğuk' },
    mono: { en: 'Mono', ar: 'أحادي', fr: 'Mono', tr: 'Mono' },
    vintage: { en: 'Vintage', ar: 'كلاسيكي', fr: 'Vintage', tr: 'Vintage' },
    soft: { en: 'Soft', ar: 'ناعم', fr: 'Doux', tr: 'Yumuşak' },
    dramatic: { en: 'Dramatic', ar: 'درامي', fr: 'Dramatique', tr: 'Dramatik' },
    fade: { en: 'Fade', ar: 'باهت', fr: 'Délavé', tr: 'Solgun' },
    pop: { en: 'Pop', ar: 'بارز', fr: 'Pop', tr: 'Pop' },
    noir: { en: 'Noir', ar: 'أسود', fr: 'Noir', tr: 'Noir' },
    teal: { en: 'Teal', ar: 'فيروزي', fr: 'Sarcelle', tr: 'Deniz' }
  };
  const lookLabel = k => (LBL[k] && (LBL[k][lang()] || LBL[k].en)) || k;

  function putFile(input, file) {
    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      BR.toast(T('use') + ' ✓');
    } catch (e) { BR.toast(e.message); }
  }

  /* ------------------------------------------------------------------ */
  /* Styles                                                             */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if ($('vyCamStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyCamStyles';
    st.textContent = `
    #vyCamStudio{position:fixed;inset:0;z-index:120;background:rgba(8,8,16,.72);display:grid;place-items:center;padding:14px}
    #vyCamStudio .vy-cam-box{background:var(--surface);color:var(--text);border-radius:20px;box-shadow:var(--shadow);width:min(460px,96vw);max-height:94vh;overflow:auto;padding:14px}
    .vy-cam-head{display:flex;align-items:center;gap:8px;margin-bottom:8px}
    .vy-cam-head h3{margin:0;flex:1;font-size:16px}
    .vy-cam-preview{position:relative;border-radius:16px;overflow:hidden;background:#000;display:grid;place-items:center}
    .vy-cam-preview canvas{width:100%;height:auto;display:block;touch-action:none}
    .vy-cam-preview .vy-cam-live{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-weight:800}
    .vy-cam-cats{display:flex;gap:6px;overflow-x:auto;padding:6px 2px}
    .vy-cam-cat{flex:0 0 auto;min-width:62px;border-radius:14px;border:2px solid transparent;background:var(--surface2);color:var(--text);padding:6px 8px;display:grid;place-items:center;gap:2px}
    .vy-cam-cat span{font-size:20px;line-height:1}
    .vy-cam-cat small{font-size:9px;font-weight:800;white-space:nowrap}
    .vy-cam-cat.active{border-color:var(--accent);background:rgba(var(--accent-rgb),.12)}
    .vy-cam-strip{display:flex;gap:8px;overflow-x:auto;padding:8px 2px}
    .vy-cam-thumb{flex:0 0 auto;border-radius:12px;border:2px solid transparent;background:var(--surface2);padding:0;overflow:hidden;width:58px}
    .vy-cam-thumb.active{border-color:var(--accent)}
    .vy-cam-thumb canvas{width:58px;height:74px;display:block}
    .vy-cam-thumb small{display:block;font-size:9px;text-align:center;padding:2px 0;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .vy-cam-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
    .vy-cam-label{font-size:12px;font-weight:800;color:var(--muted);margin:8px 0 0}
    .vy-cam-open{margin-top:8px}
    .vy-cam-result{margin-top:10px;border-top:1px solid var(--line);padding-top:10px}
    .vy-cam-result img,.vy-cam-result video{width:100%;max-height:220px;object-fit:contain;border-radius:14px;background:#000;display:block;margin-bottom:8px}
    `;
    document.head.append(st);
  }

  /* ------------------------------------------------------------------ */
  /* Studio                                                             */
  /* ------------------------------------------------------------------ */
  function openStudio(onFile, accept) {
    if ($('vyCamStudio')) return;
    let stream = null, raf = null, recorder = null, chunks = [], source = null, srcType = null, thumbTimer = null;
    let active = 'none', activeCat = 'women', maskOff = { x: 0, y: 0 }, recording = false, ready = false, pending = null;

    const look = () => LOOKS.find(l => l.key === active) || LOOKS[0];

    const overlay = document.createElement('div');
    overlay.id = 'vyCamStudio';
    overlay.innerHTML = `<div class="vy-cam-box">
      <div class="vy-cam-head"><h3>🎨 ${esc(T('studio'))}</h3><button class="iconbtn" id="vyCamClose">×</button></div>
      <div class="vy-cam-preview" id="vyCamPreview">
        <video id="vyCamVideo" autoplay playsinline muted class="hidden" style="width:100%;display:none"></video>
        <canvas id="vyCamCanvas" width="720" height="960"></canvas>
        <div class="vy-cam-live" id="vyCamLive">${esc(T('camera'))}</div>
      </div>
      <p class="small muted" style="margin:6px 0 0">${esc(T('dragHint'))}</p>
      <div class="vy-cam-cats" id="vyCamCats"></div>
      <div class="vy-cam-strip" id="vyCamFilters"></div>
      <div class="vy-cam-actions">
        <button class="btn secondary" id="vyCamStartCam">📸 ${esc(T('camera'))}</button>
        <button class="btn secondary" id="vyCamPick">🖼️ ${esc(T('pick'))}</button>
        <input type="file" id="vyCamFile" accept="${esc(accept || 'image/*,video/*')}" class="hidden">
        <button class="btn" id="vyCamCapture" disabled>${esc(T('capture'))}</button>
        <button class="btn danger hidden" id="vyCamRecord" disabled>${esc(T('record'))}</button>
        <button class="btn ghost" id="vyCamCancel">${esc(T('cancel'))}</button>
      </div>
      <div class="vy-cam-result hidden" id="vyCamResult">
        <div class="vy-cam-label">${esc(T('result'))}</div>
        <div id="vyCamShotWrap"></div>
        <div class="vy-cam-actions">
          <button class="btn secondary" id="vyCamSave">💾 ${esc(T('save'))}</button>
          <button class="btn" id="vyCamFeed">📤 ${esc(T('feed'))}</button>
          <button class="btn secondary" id="vyCamStory">📲 ${esc(T('story'))}</button>
          <button class="btn ghost hidden" id="vyCamUse">✓ ${esc(T('use'))}</button>
          <button class="btn ghost" id="vyCamRetake">↺ ${esc(T('retake'))}</button>
        </div>
      </div>
    </div>`;
    document.body.append(overlay);

    const video = $('vyCamVideo'), canvas = $('vyCamCanvas'), ctx = canvas.getContext('2d'), live = $('vyCamLive');

    const cover = (src, sw, sh, w, h) => {
      if (!sw || !sh) return;
      const s = Math.max(w / sw, h / sh);
      const dw = sw * s, dh = sh * s;
      ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
    };

    function drawMasks(c, l, w, h) {
      (l.mask || []).forEach(m => {
        const x = (m.x + maskOff.x) * w, y = (m.y + maskOff.y) * h, size = m.s * w;
        c.font = size + 'px serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(m.e, x, y);
      });
    }

    function drawFrame() {
      const w = canvas.width, h = canvas.height, l = look();
      ctx.clearRect(0, 0, w, h);
      ctx.filter = 'none';
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, w, h);
      ctx.filter = l.css === 'none' ? 'none' : l.css;
      if (srcType === 'video') {
        if (video.videoWidth) cover(video, video.videoWidth, video.videoHeight, w, h);
      } else if (srcType === 'image') {
        if (source.naturalWidth) cover(source, source.naturalWidth, source.naturalHeight, w, h);
      }
      ctx.filter = 'none';
      drawMasks(ctx, l, w, h);
      ready = srcType === 'video' ? !!video.videoWidth : srcType === 'image' ? !!source.naturalWidth : false;
      if (ready) { live.style.display = 'none'; $('vyCamCapture').disabled = false; if (srcType === 'video') $('vyCamRecord').classList.remove('hidden'); }
    }
    function loop() { drawFrame(); raf = requestAnimationFrame(loop); }

    function currentFrame() {
      const off = document.createElement('canvas'); off.width = 58 * 2; off.height = 74 * 2;
      const c = off.getContext('2d');
      if (srcType === 'video' && video.videoWidth) {
        const s = Math.max(off.width / video.videoWidth, off.height / video.videoHeight);
        c.drawImage(video, (off.width - video.videoWidth * s) / 2, (off.height - video.videoHeight * s) / 2, video.videoWidth * s, video.videoHeight * s);
      } else if (srcType === 'image' && source.naturalWidth) {
        const s = Math.max(off.width / source.naturalWidth, off.height / source.naturalHeight);
        c.drawImage(source, (off.width - source.naturalWidth * s) / 2, (off.height - source.naturalHeight * s) / 2, source.naturalWidth * s, source.naturalHeight * s);
      } else {
        c.fillStyle = '#2b2340'; c.fillRect(0, 0, off.width, off.height);
      }
      return off;
    }

    function buildCats() {
      const bar = $('vyCamCats');
      bar.innerHTML = '';
      CATS.forEach(c => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'vy-cam-cat' + (c.key === activeCat ? ' active' : '');
        b.innerHTML = `<span>${c.icon}</span><small>${esc(catLabel(c))}</small>`;
        b.onclick = () => { activeCat = c.key; buildCats(); buildThumbs(); };
        bar.append(b);
      });
    }

    function refreshThumbs() {
      const strip = $('vyCamFilters');
      if (!strip) return;
      const base = currentFrame();
      strip.querySelectorAll('.vy-cam-thumb').forEach(b => {
        const cvs = b.querySelector('canvas'), c = cvs.getContext('2d');
        const l = LOOKS.find(x => x.key === b.dataset.key) || LOOKS[0];
        c.clearRect(0, 0, cvs.width, cvs.height);
        c.filter = l.css === 'none' ? 'none' : l.css;
        c.drawImage(base, 0, 0, cvs.width, cvs.height);
        c.filter = 'none';
        (l.mask || []).forEach(m => {
          c.font = (m.s * cvs.width) + 'px serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(m.e, m.x * cvs.width, m.y * cvs.height);
        });
      });
    }

    function buildThumbs() {
      const strip = $('vyCamFilters');
      strip.innerHTML = '';
      LOOKS.filter(l => l.cat === activeCat).forEach(l => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'vy-cam-thumb' + (l.key === active ? ' active' : '');
        b.dataset.key = l.key;
        b.innerHTML = `<canvas width="116" height="148"></canvas><small>${esc(lookLabel(l.key))}</small>`;
        b.onclick = () => {
          active = l.key;
          strip.querySelectorAll('.vy-cam-thumb').forEach(x => x.classList.toggle('active', x === b));
          refreshThumbs();
        };
        strip.append(b);
      });
      refreshThumbs();
    }

    // Drag to reposition the mask.
    let dragging = false, startP = null, startOff = null;
    canvas.addEventListener('pointerdown', e => { dragging = true; startP = { x: e.clientX, y: e.clientY }; startOff = { ...maskOff }; try { canvas.setPointerCapture(e.pointerId); } catch { } });
    canvas.addEventListener('pointermove', e => {
      if (!dragging) return;
      maskOff.x = startOff.x + (e.clientX - startP.x) / canvas.clientWidth;
      maskOff.y = startOff.y + (e.clientY - startP.y) / canvas.clientHeight;
    });
    const stopDrag = () => { dragging = false; };
    canvas.addEventListener('pointerup', stopDrag); canvas.addEventListener('pointercancel', stopDrag); canvas.addEventListener('pointerleave', stopDrag);

    function stopCamera() {
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      video.srcObject = null;
    }
    function cleanup() {
      if (raf) cancelAnimationFrame(raf);
      if (thumbTimer) clearInterval(thumbTimer);
      if (recorder && recorder.state === 'recording') { try { recorder.stop(); } catch { } }
      stopCamera();
      if (overlay.parentElement) overlay.remove();
    }

    async function startCamera() {
      if (stream) return;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return BR.toast(T('noCamera'));
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true });
        video.srcObject = stream;
        video.style.display = 'block';
        await video.play().catch(() => { });
        srcType = 'video'; video.dataset.cam = '1';
        if (!raf) loop();
        setTimeout(refreshThumbs, 400);
      } catch { BR.toast(T('noCamera')); }
    }

    /* -------------------- capture actions -------------------- */
    function showResult(file) {
      pending = file;
      const wrap = $('vyCamShotWrap');
      const url = URL.createObjectURL(file);
      wrap.innerHTML = file.type.startsWith('video/')
        ? `<video src="${url}" controls playsinline></video>`
        : `<img src="${url}" alt="">`;
      $('vyCamResult').classList.remove('hidden');
      $('vyCamUse').classList.toggle('hidden', !onFile);
      $('vyCamCapture').disabled = true;
      $('vyCamRecord').classList.add('hidden');
      $('vyCamResult').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function resetResult() {
      pending = null;
      $('vyCamResult').classList.add('hidden');
      $('vyCamShotWrap').innerHTML = '';
      $('vyCamCapture').disabled = !ready;
      if (srcType === 'video') $('vyCamRecord').classList.remove('hidden');
    }

    function saveFile(file) {
      try {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = file.name || `vybora-${Date.now()}`;
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        BR.toast(T('saved'));
      } catch (e) { BR.toast(e.message); }
    }

    async function publishMedia(file, target) {
      const user = BR.state && BR.state.user;
      if (!user) { BR.toast(T('login')); return; }
      const isVideo = file.type.startsWith('video/');
      const btn = target === 'story' ? $('vyCamStory') : $('vyCamFeed');
      const label = btn ? btn.innerHTML : '';
      if (btn) { btn.disabled = true; btn.textContent = '…'; }
      try {
        const url = await BR.uploadMedia(file, target === 'story' ? 'stories' : 'posts');
        if (!url) throw new Error(T('uploadFail'));
        if (target === 'story') {
          const payload = { user_id: user.id, text_content: '', media_url: url, media_type: isVideo ? 'video' : 'image', expires_at: new Date(Date.now() + 86400000).toISOString(), privacy: 'public' };
          try { await BR.api('/rest/v1/stories', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) }); }
          catch (err) {
            if (/privacy|column/i.test(err.message)) { delete payload.privacy; await BR.api('/rest/v1/stories', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) }); }
            else throw err;
          }
          BR.toast(T('storyShared'));
        } else {
          const payload = { user_id: user.id, content: '', media_url: url, media_type: isVideo ? 'video' : 'image', privacy: 'public' };
          if (isVideo) payload.video_url = url; else payload.image_url = url;
          await BR.api('/rest/v1/posts', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) });
          BR.toast(T('published'));
        }
        cleanup();
        try { BR.navigate('home'); } catch { }
      } catch (e) {
        if (btn) { btn.disabled = false; btn.innerHTML = label; }
        BR.toast((target === 'story' ? T('shareFail') : T('uploadFail')) + ': ' + (e && e.message ? e.message : ''));
      }
    }

    $('vyCamClose').onclick = cleanup;
    $('vyCamCancel').onclick = cleanup;
    $('vyCamStartCam').onclick = () => { source = null; startCamera(); };
    $('vyCamPick').onclick = () => $('vyCamFile').click();
    $('vyCamFile').onchange = () => {
      const f = $('vyCamFile').files && $('vyCamFile').files[0];
      if (!f) return;
      stopCamera(); video.style.display = 'none';
      resetResult();
      if (f.type.startsWith('image/')) {
        const img = new Image();
        img.onload = () => { source = img; srcType = 'image'; if (!raf) loop(); refreshThumbs(); };
        img.src = URL.createObjectURL(f);
      } else if (f.type.startsWith('video/')) {
        video.srcObject = null;
        video.src = URL.createObjectURL(f);
        video.style.display = 'block';
        video.play().catch(() => { });
        source = null; srcType = 'video';
        if (!raf) loop();
        setTimeout(refreshThumbs, 500);
      } else BR.toast(T('failedPrepared'));
    };

    $('vyCamCapture').onclick = () => {
      if (!ready) return;
      drawFrame();
      canvas.toBlob(blob => {
        if (!blob) return BR.toast(T('failedPrepared'));
        showResult(new File([blob], `vybora-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      }, 'image/jpeg', .92);
    };

    $('vyCamRecord').onclick = () => {
      if (recording) { try { recorder.stop(); } catch { } return; }
      if (!canvas.captureStream || !window.MediaRecorder) return BR.toast(T('failedPrepared'));
      const cs = canvas.captureStream(30);
      if (stream) stream.getAudioTracks().forEach(t => cs.addTrack(t));
      const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(m => window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(m)) || '';
      try { recorder = new MediaRecorder(cs, mime ? { mimeType: mime } : undefined); }
      catch { return BR.toast(T('failedPrepared')); }
      chunks = [];
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        recording = false; $('vyCamRecord').textContent = T('record');
        const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
        if (!blob.size) return BR.toast(T('failedPrepared'));
        showResult(new File([blob], `vybora-${Date.now()}.webm`, { type: blob.type }));
      };
      recorder.start();
      recording = true;
      $('vyCamRecord').textContent = T('stop');
      BR.toast(T('recording'));
    };

    $('vyCamSave').onclick = () => { if (pending) saveFile(pending); };
    $('vyCamFeed').onclick = () => { if (pending) publishMedia(pending, 'feed'); };
    $('vyCamStory').onclick = () => { if (pending) publishMedia(pending, 'story'); };
    $('vyCamUse').onclick = () => { if (pending && onFile) { const f = pending; cleanup(); onFile(f); } };
    $('vyCamRetake').onclick = resetResult;

    buildCats();
    buildThumbs();
    startCamera();
    thumbTimer = setInterval(() => { if (ready) refreshThumbs(); }, 1200);
  }

  /* ------------------------------------------------------------------ */
  /* Hook into composer + story modals                                  */
  /* ------------------------------------------------------------------ */
  function enhanceModals() {
    const mr = $('modalRoot');
    if (!mr) return;
    [['vyPostFile'], ['vyStoryFile']].forEach(([fid]) => {
      const input = $(fid);
      if (!input || input.dataset.vyCam) return;
      input.dataset.vyCam = '1';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn secondary vy-cam-open';
      btn.innerHTML = `📸✨ ${esc(T('filters'))}`;
      btn.onclick = () => openStudio(file => putFile(input, file), input.accept);
      input.parentElement.insertBefore(btn, input.nextSibling);
    });
  }

  function install(bridge) {
    if (!bridge || bridge._camFiltersInstalled) return;
    bridge._camFiltersInstalled = true;
    BR = bridge;
    injectStyles();
    const mr = $('modalRoot');
    if (mr) new MutationObserver(() => enhanceModals()).observe(mr, { childList: true });
    enhanceModals();
  }

  window.VYBORA_CAMFILTER = { install, openStudio };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
