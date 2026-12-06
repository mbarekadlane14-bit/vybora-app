/* VYBORA — Animated wallpaper gallery + custom uploads.
   Additive module: hooks into window.VYBORA_BRIDGE and never rewrites index.html.
   Built-in wallpapers are pure procedural CSS-animated backgrounds (no external images).
   Supports uploading images / animated GIFs / short video loops, favorites, a
   battery/data saver toggle and a readability dim slider. */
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
  const TR = {
    en: {
      wpTitle: 'Wallpapers', wpTileDesc: 'Animated & custom backgrounds',
      catAll: 'All', catFavs: 'Favorites', catAnime: 'Anime', catNature: 'Nature',
      catSpace: 'Space', catCars: 'Cars', catNight: 'Night', catArt: 'Art',
      apply: 'Apply', none: 'None', livePreview: 'Live preview', select: 'Tap a wallpaper to preview',
      dim: 'Dim', saver: 'Battery saver', upload: 'Upload', uploadHint: 'image, GIF or short video',
      favEmpty: 'No favorites yet', close: 'Close',
      savedSession: 'Saved for this session only — it won’t persist after reload.',
      videoSession: 'Video loops play for the current session only.',
      applied: 'Wallpaper applied ✓', removed: 'Wallpaper removed',
      sessionBadge: 'Session', uploadName: 'My upload', storageFull: 'Storage is full — kept for this session only.',
      profileBg: 'Profile background', profileBgDesc: 'Animated background for your profile',
      profileFrame: 'Avatar frame', profileFrameDesc: 'Animated ring around your avatar',
      bgBtn: 'Background', frameBtn: 'Frame', decorApply: 'Apply', decorNone: 'None', decorDim: 'Dim',
      decorClose: 'Close', profileApplied: 'Profile background applied ✓', frameApplied: 'Avatar frame applied ✓',
      decorTitle: 'Profile decor', decorBtn: 'Decor',
      bgRemoved: 'Profile background removed', frameRemoved: 'Avatar frame removed'
    },
    ar: {
      wpTitle: 'الخلفيات', wpTileDesc: 'خلفيات متحركة ومخصّصة',
      catAll: 'الكل', catFavs: 'المفضلة', catAnime: 'أنمي', catNature: 'طبيعة',
      catSpace: 'فضاء', catCars: 'سيارات', catNight: 'ليالي', catArt: 'فن',
      apply: 'تطبيق', none: 'بدون', livePreview: 'معاينة مباشرة', select: 'اضغط على خلفية للمعاينة',
      dim: 'تعتيم', saver: 'موفّر البطارية', upload: 'رفع', uploadHint: 'صورة أو GIF أو فيديو قصير',
      favEmpty: 'لا مفضّلات بعد', close: 'إغلاق',
      savedSession: 'محفوظة لهذه الجلسة فقط — ستُفقد عند إعادة التحميل.',
      videoSession: 'مقاطع الفيديو تعمل لهذه الجلسة فقط.',
      applied: 'تم تطبيق الخلفية ✓', removed: 'تمت إزالة الخلفية',
      sessionBadge: 'جلسة', uploadName: 'رفعي', storageFull: 'المساحة ممتلئة — محفوظة لهذه الجلسة فقط.',
      profileBg: 'خلفية الملف الشخصي', profileBgDesc: 'خلفية متحركة لملفك الشخصي',
      profileFrame: 'إطار الصورة', profileFrameDesc: 'حلقة متحركة حول صورة حسابك',
      bgBtn: 'خلفية', frameBtn: 'إطار', decorApply: 'تطبيق', decorNone: 'بدون', decorDim: 'تعتيم',
      decorClose: 'إغلاق', profileApplied: 'تم تطبيق خلفية الملف ✓', frameApplied: 'تم تطبيق إطار الصورة ✓',
      decorTitle: 'تزيين الملف الشخصي', decorBtn: 'تزيين',
      bgRemoved: 'تمت إزالة خلفية الملف', frameRemoved: 'تمت إزالة الإطار'
    },
    fr: {
      wpTitle: 'Fonds d’écran', wpTileDesc: 'Fonds animés et personnalisés',
      catAll: 'Tout', catFavs: 'Favoris', catAnime: 'Animé', catNature: 'Nature',
      catSpace: 'Espace', catCars: 'Voitures', catNight: 'Nuits', catArt: 'Art',
      apply: 'Appliquer', none: 'Aucun', livePreview: 'Aperçu en direct', select: 'Touchez un fond pour l’aperçu',
      dim: 'Assombrir', saver: 'Économie de batterie', upload: 'Importer', uploadHint: 'image, GIF ou courte vidéo',
      favEmpty: 'Aucun favori', close: 'Fermer',
      savedSession: 'Enregistré pour cette session uniquement — perdu au rechargement.',
      videoSession: 'Les vidéos ne durent que cette session.',
      applied: 'Fond appliqué ✓', removed: 'Fond retiré',
      sessionBadge: 'Session', uploadName: 'Mon import', storageFull: 'Stockage plein — conservé pour cette session uniquement.',
      profileBg: 'Fond de profil', profileBgDesc: 'Fond animé pour votre profil',
      profileFrame: 'Cadre d’avatar', profileFrameDesc: 'Anneau animé autour de votre avatar',
      bgBtn: 'Fond', frameBtn: 'Cadre', decorApply: 'Appliquer', decorNone: 'Aucun', decorDim: 'Assombrir',
      decorClose: 'Fermer', profileApplied: 'Fond de profil appliqué ✓', frameApplied: 'Cadre d’avatar appliqué ✓',
      decorTitle: 'Décor du profil', decorBtn: 'Décor',
      bgRemoved: 'Fond de profil retiré', frameRemoved: 'Cadre d’avatar retiré'
    },
    tr: {
      wpTitle: 'Duvar kağıtları', wpTileDesc: 'Hareketli ve özel arka planlar',
      catAll: 'Tümü', catFavs: 'Favoriler', catAnime: 'Anime', catNature: 'Doğa',
      catSpace: 'Uzay', catCars: 'Arabalar', catNight: 'Geceler', catArt: 'Sanat',
      apply: 'Uygula', none: 'Yok', livePreview: 'Canlı önizleme', select: 'Önizlemek için bir duvar kağıdına dokunun',
      dim: 'Karartma', saver: 'Pil tasarrufu', upload: 'Yükle', uploadHint: 'resim, GIF veya kısa video',
      favEmpty: 'Henüz favori yok', close: 'Kapat',
      savedSession: 'Yalnızca bu oturum için kaydedildi — yenileyince kaybolur.',
      videoSession: 'Videolar yalnızca bu oturumda oynar.',
      applied: 'Duvar kağıdı uygulandı ✓', removed: 'Duvar kağıdı kaldırıldı',
      sessionBadge: 'Oturum', uploadName: 'Yüklemem', storageFull: 'Depolama dolu — yalnızca bu oturum için tutuldu.',
      profileBg: 'Profil arka planı', profileBgDesc: 'Profiliniz için hareketli arka plan',
      profileFrame: 'Avatar çerçevesi', profileFrameDesc: 'Avatarınızın etrafında hareketli halka',
      bgBtn: 'Arka plan', frameBtn: 'Çerçeve', decorApply: 'Uygula', decorNone: 'Yok', decorDim: 'Karartma',
      decorClose: 'Kapat', profileApplied: 'Profil arka planı uygulandı ✓', frameApplied: 'Avatar çerçevesi uygulandı ✓',
      decorTitle: 'Profil süsü', decorBtn: 'Süsle',
      bgRemoved: 'Profil arka planı kaldırıldı', frameRemoved: 'Avatar çerçevesi kaldırıldı'
    }
  };
  const T = k => (TR[lang()] && TR[lang()][k]) || TR.en[k] || k;
  const toast = m => { if (BR && typeof BR.toast === 'function') BR.toast(m); };

  /* ------------------------------------------------------------------ */
  /* Built-in procedural wallpapers (18 = 6 categories × 3)             */
  /* `css` is applied to the animated layer; keyframes + decorative     */
  /* overlays (::before) are defined in the injected stylesheet.        */
  /* ------------------------------------------------------------------ */
  const WALLPAPERS = [
    // ---- anime ----
    { id: 'anime1', cat: 'anime', name: { en: 'Sakura Dream', ar: 'حلم الساكورا', fr: 'Rêve de sakura', tr: 'Sakura Rüyası' },
      css: 'background:linear-gradient(135deg,#ffd6ec,#c3a6ff 45%,#8fd3ff);background-size:300% 300%;background-repeat:no-repeat;animation:vyWpDrift 22s ease-in-out infinite' },
    { id: 'anime2', cat: 'anime', name: { en: 'Neon Tokyo', ar: 'نيون طوكيو', fr: 'Néon Tokyo', tr: 'Neon Tokyo' },
      css: 'background:linear-gradient(120deg,#0b1030,#7b2ff7,#f107a3,#0b1030);background-size:280% 280%;background-repeat:no-repeat;animation:vyWpShift 18s ease-in-out infinite' },
    { id: 'anime3', cat: 'anime', name: { en: 'Sky Bounce', ar: 'قفزة السماء', fr: 'Ciel bondissant', tr: 'Gökyüzü Zıplaması' },
      css: 'background:linear-gradient(180deg,#9bd7ff,#dff3ff 55%,#ffffff);background-size:100% 200%;background-repeat:no-repeat;animation:vyWpPanY 26s ease-in-out infinite' },
    // ---- nature ----
    { id: 'nature1', cat: 'nature', name: { en: 'Aurora Nights', ar: 'ليالي الشفق', fr: 'Nuits d’aurore', tr: 'Aurora Geceleri' },
      css: 'background:linear-gradient(180deg,#02121f,#04263a,#02121f);background-size:100% 200%;background-repeat:no-repeat;animation:vyWpPanY 24s ease-in-out infinite' },
    { id: 'nature2', cat: 'nature', name: { en: 'Ocean Waves', ar: 'أمواج المحيط', fr: 'Vagues de l’océan', tr: 'Okyanus Dalgaları' },
      css: 'background:linear-gradient(180deg,#023b6d,#0a83c2 60%,#7fe0ff);background-size:100% 220%;background-repeat:no-repeat;animation:vyWpPanY 20s ease-in-out infinite' },
    { id: 'nature3', cat: 'nature', name: { en: 'Forest Mist', ar: 'ضباب الغابة', fr: 'Brume forestière', tr: 'Orman Sisi' },
      css: 'background:linear-gradient(160deg,#04241a,#0d4d33 60%,#1a6b45);background-size:220% 220%;background-repeat:no-repeat;animation:vyWpDrift 28s ease-in-out infinite' },
    // ---- space ----
    { id: 'space1', cat: 'space', name: { en: 'Starfield', ar: 'حقل النجوم', fr: 'Champ d’étoiles', tr: 'Yıldız Alanı' },
      css: 'background:radial-gradient(circle at 50% 40%,#101a44,#02030c 70%);background-size:200% 200%;background-repeat:no-repeat;animation:vyWpDrift 40s ease-in-out infinite' },
    { id: 'space2', cat: 'space', name: { en: 'Nebula', ar: 'سديم', fr: 'Nébuleuse', tr: 'Bulutsu' },
      css: 'background:radial-gradient(circle at 30% 30%,#7b2ff7,transparent 60%),radial-gradient(circle at 70% 60%,#00b3ff,transparent 60%),radial-gradient(circle at 50% 85%,#ff2fb0,transparent 60%),#05021a;background-size:180% 180%;background-repeat:no-repeat;animation:vyWpZoom 24s ease-in-out infinite' },
    { id: 'space3', cat: 'space', name: { en: 'Solar Flare', ar: 'توهّج شمسي', fr: 'Éruption solaire', tr: 'Güneş Patlaması' },
      css: 'background:radial-gradient(circle at 50% 120%,#ffb703,#ff4d00 40%,transparent 72%),linear-gradient(180deg,#12031a,#3a0b2f);background-size:100% 200%;background-repeat:no-repeat;animation:vyWpPulse 8s ease-in-out infinite' },
    // ---- cars ----
    { id: 'cars1', cat: 'cars', name: { en: 'Racing Stripes', ar: 'خطوط السباق', fr: 'Rayures de course', tr: 'Yarış Çizgileri' },
      css: 'background:repeating-linear-gradient(115deg,#111111 0 40px,#111111 40px,#ff2d2d 40px 52px,#111111 52px 92px);background-size:200% 200%;background-repeat:no-repeat;animation:vyWpPanX 4s linear infinite' },
    { id: 'cars2', cat: 'cars', name: { en: 'Neon Under', ar: 'نيون سفلي', fr: 'Néon sous', tr: 'Neon Alt' },
      css: 'background:linear-gradient(180deg,#050510,#0c0c22 55%,#150a2b);background-size:100% 200%;background-repeat:no-repeat;animation:vyWpPanY 18s ease-in-out infinite' },
    { id: 'cars3', cat: 'cars', name: { en: 'Speed Lines', ar: 'خطوط السرعة', fr: 'Lignes de vitesse', tr: 'Hız Çizgileri' },
      css: 'background:repeating-linear-gradient(90deg,rgba(255,255,255,.14) 0 3px,transparent 3px 44px),linear-gradient(180deg,#0b0b14,#1a1a30);background-size:200% 100%;background-repeat:no-repeat;animation:vyWpPanX 1.2s linear infinite' },
    // ---- nightscapes ----
    { id: 'night1', cat: 'night', name: { en: 'City Lights', ar: 'أضواء المدينة', fr: 'Lumières de la ville', tr: 'Şehir Işıkları' },
      css: 'background:linear-gradient(180deg,#05071c,#0b1030 60%,#111a44);background-size:100% 200%;background-repeat:no-repeat;animation:vyWpPanY 30s ease-in-out infinite' },
    { id: 'night2', cat: 'night', name: { en: 'Starlit Sky', ar: 'سماء مرصّعة بالنجوم', fr: 'Ciel étoilé', tr: 'Yıldızlı Gökyüzü' },
      css: 'background:radial-gradient(circle at 50% 30%,#12204f,#04061a 72%);background-size:200% 200%;background-repeat:no-repeat;animation:vyWpDrift 50s ease-in-out infinite' },
    { id: 'night3', cat: 'night', name: { en: 'Moonlight', ar: 'ضوء القمر', fr: 'Clair de lune', tr: 'Ay Işığı' },
      css: 'background:radial-gradient(circle at 70% 25%,#eaf1ff 0 4%,rgba(190,210,255,.35) 8%,transparent 42%),linear-gradient(180deg,#02030f,#0a1230);background-size:200% 200%;background-repeat:no-repeat;animation:vyWpDrift 30s ease-in-out infinite' },
    // ---- art ----
    { id: 'art1', cat: 'art', name: { en: 'Bokeh', ar: 'بوكيه', fr: 'Bokeh', tr: 'Bokeh' },
      css: 'background:linear-gradient(135deg,#2b1055,#7597de);background-size:200% 200%;background-repeat:no-repeat;animation:vyWpDrift 26s ease-in-out infinite' },
    { id: 'art2', cat: 'art', name: { en: 'Gradient Mesh', ar: 'شبكة متدرّجة', fr: 'Dégradé maillé', tr: 'Gradyan Ağı' },
      css: 'background:radial-gradient(circle at 20% 20%,#ff8fab,transparent 55%),radial-gradient(circle at 80% 30%,#8ecae6,transparent 55%),radial-gradient(circle at 50% 85%,#ffd166,transparent 55%),#101010;background-size:200% 200%;background-repeat:no-repeat;animation:vyWpZoom 26s ease-in-out infinite,vyWpShift 30s ease-in-out infinite' },
    { id: 'art3', cat: 'art', name: { en: 'Ink Flow', ar: 'تدفّق الحبر', fr: 'Flux d’encre', tr: 'Mürekkep Akışı' },
      css: 'background:radial-gradient(circle at 30% 40%,#ffffff,transparent 40%),radial-gradient(circle at 70% 60%,#bdbdbd,transparent 40%),#141414;background-size:180% 180%;background-repeat:no-repeat;animation:vyWpDrift 26s ease-in-out infinite' }
  ];
  const byId = id => WALLPAPERS.find(w => w.id === id);
  const wpName = def => !def ? '' : (typeof def.name === 'string' ? def.name : (def.name ? (def.name[lang()] || def.name.en) : T('uploadName')));
  const keyOf = def => !def ? '' : def.type + ':' + def.id;

  /* ------------------------------------------------------------------ */
  /* Persistence keys + state                                           */
  /* ------------------------------------------------------------------ */
  const KEY = 'vybora_wallpaper';
  const DIM_KEY = 'vybora_wallpaper_dim';
  const SAVER_KEY = 'vybora_wallpaper_saver';
  const FAVS_KEY = 'vybora_wallpaper_favs';
  const MAX_INLINE = 2 * 1024 * 1024; // ~2 MB data-URL limit

  const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
  const lsDel = k => { try { localStorage.removeItem(k); } catch { /* ignore */ } };

  let current = null;        // {id,cat,type,src,name?} currently applied
  let sel = null;            // current gallery selection
  let dimValue = 25;         // 0..80 (%)
  let saverOn = false;       // battery/data saver
  let activeCat = 'all';     // active gallery tab
  const favs = new Set();    // favorite wallpaper ids
  const uploads = [];        // session uploads (data URLs or object URLs)

  const readFavs = () => { try { const a = JSON.parse(lsGet(FAVS_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  const writeFavs = () => lsSet(FAVS_KEY, JSON.stringify([...favs]));

  /* ------------------------------------------------------------------ */
  /* Background layer                                                   */
  /* ------------------------------------------------------------------ */
  function ensureLayer() {
    let layer = $('vyWallpaperLayer');
    if (layer) return layer;
    layer = document.createElement('div');
    layer.id = 'vyWallpaperLayer';
    layer.innerHTML = '<span class="vy-wp-bg vy-wp-anim"></span><span class="vy-wp-dim"></span>';
    document.body.append(layer);
    return layer;
  }

  // Paint any surface (.vy-wp-bg) from a wallpaper definition.
  function fillBg(bgEl, def, opts) {
    if (!bgEl) return;
    opts = opts || {};
    bgEl.className = 'vy-wp-bg vy-wp-anim';
    bgEl.removeAttribute('style');
    bgEl.removeAttribute('data-wp');
    bgEl.querySelectorAll('video').forEach(v => { try { v.pause(); } catch { /* ignore */ } v.remove(); });
    if (!def) return;
    if (def.type === 'builtin') {
      const w = byId(def.id);
      if (w) { bgEl.style.cssText = w.css; bgEl.setAttribute('data-wp', w.id); }
    } else if (def.type === 'image') {
      bgEl.style.backgroundImage = 'url("' + String(def.src || '').replace(/"/g, '%22') + '")';
      bgEl.style.backgroundSize = 'cover';
      bgEl.style.backgroundPosition = 'center';
      bgEl.style.backgroundRepeat = 'no-repeat';
    } else if (def.type === 'video') {
      const v = document.createElement('video');
      v.className = 'vy-wp-video';
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', '');
      const auto = opts.autoplay !== false;
      v.autoplay = auto;
      v.preload = auto ? 'auto' : 'metadata';
      v.src = def.src;
      bgEl.append(v);
      if (auto) { try { v.play().catch(() => { }); } catch { /* ignore */ } }
    }
  }

  function updateDim() {
    const layer = $('vyWallpaperLayer');
    if (layer) { const d = layer.querySelector('.vy-wp-dim'); if (d) d.style.opacity = String(dimValue / 100); }
  }

  function updateSaver() {
    document.documentElement.classList.toggle('vy-wp-saver', saverOn);
    document.querySelectorAll('#vyWallpaperLayer video, #vyWpGallery video').forEach(v => {
      try { if (saverOn) v.pause(); else if (v.autoplay) v.play().catch(() => { }); } catch { /* ignore */ }
    });
  }

  function applyWallpaper(def) {
    current = def;
    const layer = ensureLayer();
    fillBg(layer.querySelector('.vy-wp-bg'), def);
    document.documentElement.classList[def ? 'add' : 'remove']('vy-wallpaper-on');
    updateDim();
    updateSaver();
  }

  function persist(def) {
    if (!def) { lsDel(KEY); return; }
    if (def.session) return; // session-only uploads are never persisted
    const ok = lsSet(KEY, JSON.stringify({ id: def.id, cat: def.cat || '', type: def.type, src: def.src || '' }));
    if (!ok) toast(T('storageFull'));
  }

  // Read saved settings and re-apply the last wallpaper on install.
  function applySaved() {
    const dv = parseInt(lsGet(DIM_KEY) || '', 10);
    dimValue = isFinite(dv) ? Math.min(80, Math.max(0, dv)) : 25;
    saverOn = lsGet(SAVER_KEY) === '1';
    readFavs().forEach(x => favs.add(x));
    document.documentElement.classList.toggle('vy-wp-saver', saverOn);

    let def = null;
    try { const raw = lsGet(KEY); if (raw) def = JSON.parse(raw); } catch { def = null; }
    if (!def || typeof def !== 'object') return;
    if (def.type === 'builtin' && byId(def.id)) applyWallpaper({ id: def.id, cat: def.cat || '', type: 'builtin' });
    else if ((def.type === 'image' || def.type === 'video') && def.src) applyWallpaper({ id: def.id, cat: def.cat || 'upload', type: def.type, src: def.src });
  }

  /* ------------------------------------------------------------------ */
  /* Injected stylesheet                                                */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if ($('vyWpStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyWpStyles';
    st.textContent = `
    /* ---- background layer ---- */
    #vyWallpaperLayer{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
    #vyWallpaperLayer .vy-wp-bg{position:absolute;inset:-20%}
    #vyWallpaperLayer .vy-wp-dim{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .35s;pointer-events:none}
    html.vy-wallpaper-on body{background:transparent!important}
    /* ---- generic animated surface ---- */
    .vy-wp-bg{position:absolute;inset:-20%;background-size:200% 200%;background-repeat:no-repeat;background-position:center;will-change:background-position,transform,opacity}
    .vy-wp-bg::before{content:'';position:absolute;inset:0;pointer-events:none;background-repeat:repeat;background-position:center;background-size:180px 180px}
    .vy-wp-bg:has(.vy-wp-video){inset:0;background:none}
    .vy-wp-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
    html.vy-wp-saver .vy-wp-anim,html.vy-wp-saver .vy-wp-anim::before{animation-play-state:paused!important}
    /* ---- keyframes (transform / background-position / opacity only) ---- */
    @keyframes vyWpDrift{0%{background-position:0% 0%}50%{background-position:100% 100%}100%{background-position:0% 0%}}
    @keyframes vyWpShift{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}
    @keyframes vyWpPanX{0%{background-position:0% 50%}100%{background-position:-200% 50%}}
    @keyframes vyWpPanY{0%{background-position:50% 0%}100%{background-position:50% 200%}}
    @keyframes vyWpRise{0%{transform:translateY(10%)}100%{transform:translateY(-110%)}}
    @keyframes vyWpZoom{0%,100%{transform:scale(1)}50%{transform:scale(1.14)}}
    @keyframes vyWpPulse{0%,100%{transform:scale(1);opacity:.95}50%{transform:scale(1.07);opacity:.8}}
    @keyframes vyWpTwinkle{0%,100%{opacity:.35}50%{opacity:1}}
    @keyframes vyWpAurora{0%{transform:translateX(-6%) skewX(-8deg)}50%{transform:translateX(6%) skewX(8deg)}100%{transform:translateX(-6%) skewX(-8deg)}}
    /* ---- decorative overlays ---- */
    [data-wp="anime1"]::before{background-image:radial-gradient(circle at 20% 30%,rgba(255,255,255,.95) 0 3px,transparent 4px),radial-gradient(circle at 70% 65%,rgba(255,183,216,.95) 0 4px,transparent 5px),radial-gradient(circle at 45% 85%,rgba(255,255,255,.8) 0 2px,transparent 3px),radial-gradient(circle at 85% 20%,rgba(255,210,235,.9) 0 3px,transparent 4px);background-size:200px 200px;animation:vyWpRise 16s linear infinite}
    [data-wp="anime2"]::before{background-image:repeating-linear-gradient(90deg,rgba(255,255,255,.12) 0 2px,transparent 2px 30px);background-size:auto;animation:vyWpPanX 5s linear infinite}
    [data-wp="anime3"]::before{background-image:radial-gradient(ellipse 40% 22% at 25% 45%,rgba(255,255,255,.95),transparent 70%),radial-gradient(ellipse 38% 20% at 75% 62%,rgba(255,255,255,.9),transparent 70%);background-size:140% 100%;background-repeat:no-repeat;animation:vyWpPanX 42s linear infinite}
    [data-wp="nature1"]::before{background-image:linear-gradient(180deg,rgba(70,255,190,.42),transparent 70%),linear-gradient(200deg,rgba(150,70,255,.38),transparent 70%);background-size:100% 100%;background-repeat:no-repeat;animation:vyWpAurora 16s ease-in-out infinite}
    [data-wp="nature2"]::before{background-image:repeating-linear-gradient(115deg,rgba(255,255,255,.16) 0 14px,transparent 14px 34px);background-size:auto;animation:vyWpPanX 18s linear infinite}
    [data-wp="nature3"]::before{background-image:radial-gradient(ellipse 45% 30% at 30% 50%,rgba(255,255,255,.2),transparent 70%),radial-gradient(ellipse 40% 26% at 70% 60%,rgba(255,255,255,.14),transparent 70%);background-size:150% 100%;background-repeat:no-repeat;animation:vyWpPanX 34s linear infinite}
    [data-wp="space1"]::before{background-image:radial-gradient(1.5px 1.5px at 30px 40px,#fff,transparent),radial-gradient(1.5px 1.5px at 120px 90px,#cfe3ff,transparent),radial-gradient(1px 1px at 70px 160px,#fff,transparent),radial-gradient(1.5px 1.5px at 180px 30px,#ffe9c0,transparent),radial-gradient(1px 1px at 150px 200px,#fff,transparent),radial-gradient(1px 1px at 210px 140px,#dfe9ff,transparent);background-size:260px 260px;animation:vyWpPanX 70s linear infinite,vyWpTwinkle 4s ease-in-out infinite}
    [data-wp="cars2"]::before{background-image:linear-gradient(90deg,transparent,rgba(0,220,255,.45),transparent),linear-gradient(90deg,transparent,rgba(255,0,150,.42),transparent);background-size:60% 100%,60% 100%;background-position:0% 0%,60% 0%;background-repeat:no-repeat;animation:vyWpPanX 7s linear infinite}
    [data-wp="night1"]::before{background-image:radial-gradient(2px 2px at 20px 30px,rgba(255,216,150,.95),transparent),radial-gradient(2px 2px at 110px 80px,rgba(150,200,255,.95),transparent),radial-gradient(2px 2px at 70px 150px,rgba(255,180,120,.9),transparent),radial-gradient(2px 2px at 170px 40px,rgba(255,240,200,.9),transparent);background-size:200px 200px;animation:vyWpTwinkle 5s ease-in-out infinite,vyWpPanX 90s linear infinite}
    [data-wp="night2"]::before{background-image:radial-gradient(1.5px 1.5px at 40px 50px,#fff,transparent),radial-gradient(1.5px 1.5px at 140px 30px,#dbe7ff,transparent),radial-gradient(1px 1px at 90px 170px,#fff,transparent),radial-gradient(1.5px 1.5px at 200px 120px,#fff5d0,transparent);background-size:240px 240px;animation:vyWpTwinkle 3.5s ease-in-out infinite,vyWpPanY 80s linear infinite}
    [data-wp="art1"]::before{background-image:radial-gradient(circle at 25% 30%,rgba(255,143,171,.9) 0 14px,transparent 15px),radial-gradient(circle at 70% 40%,rgba(142,202,230,.85) 0 18px,transparent 19px),radial-gradient(circle at 45% 75%,rgba(255,209,102,.8) 0 12px,transparent 13px),radial-gradient(circle at 85% 80%,rgba(186,150,255,.85) 0 16px,transparent 17px);background-size:300px 300px;animation:vyWpRise 22s ease-in-out infinite,vyWpTwinkle 7s ease-in-out infinite}
    /* ---- gallery ---- */
    #vyWpGallery{position:fixed;inset:0;z-index:150;display:flex;align-items:flex-end;justify-content:center;background:rgba(6,6,16,.6);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
    @media(min-width:640px){#vyWpGallery{align-items:center}}
    .vy-wp-panel{background:var(--surface);color:var(--text);width:min(560px,100%);max-height:92vh;border-radius:22px 22px 0 0;box-shadow:var(--shadow);display:flex;flex-direction:column;overflow:hidden}
    @media(min-width:640px){.vy-wp-panel{border-radius:22px;max-height:88vh}}
    .vy-wp-head{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line)}
    .vy-wp-head h3{margin:0;flex:1;font-size:17px}
    .vy-wp-x{width:34px;height:34px;border-radius:10px;border:1px solid var(--line);background:var(--surface2);color:var(--text);font-size:20px;line-height:1;cursor:pointer}
    .vy-wp-body{padding:14px 16px;overflow:auto;display:flex;flex-direction:column;gap:12px}
    .vy-wp-preview{position:relative;height:150px;border-radius:16px;overflow:hidden;border:1px solid var(--line);background:#000;flex:0 0 auto}
    .vy-wp-preview .vy-wp-bg,.vy-wp-preview .vy-wp-dim{position:absolute;inset:0}
    .vy-wp-preview .vy-wp-bg{inset:-20%}
    .vy-wp-pvdim{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none}
    .vy-wp-pvlabel{position:absolute;inset-inline-start:10px;bottom:8px;font-size:11px;font-weight:800;color:#fff;background:rgba(0,0,0,.5);padding:3px 9px;border-radius:999px;max-width:80%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .vy-wp-actions{display:flex;gap:8px}
    .vy-wp-actions .btn{flex:1}
    .vy-wp-ctrl{display:flex;gap:12px;flex-wrap:wrap;align-items:center;font-size:13px;font-weight:700;color:var(--muted)}
    .vy-wp-ctrl label{display:flex;align-items:center;gap:8px}
    .vy-wp-ctrl input[type=range]{accent-color:var(--accent)}
    .vy-wp-tabs{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}
    .vy-wp-tab{flex:0 0 auto;padding:7px 13px;border-radius:999px;background:var(--surface2);color:var(--text);font-size:12.5px;font-weight:800;border:1px solid var(--line);cursor:pointer}
    .vy-wp-tab.active{background:var(--accent);color:#fff;border-color:var(--accent)}
    .vy-wp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:10px}
    .vy-wp-card{position:relative;border:2px solid var(--line);border-radius:14px;overflow:hidden;background:var(--surface2);padding:0;display:flex;flex-direction:column;color:var(--text);text-align:start;cursor:pointer}
    .vy-wp-card.active{border-color:var(--accent)}
    .vy-wp-thumb{position:relative;display:block;height:104px;overflow:hidden;background:#000}
    .vy-wp-thumb .vy-wp-bg,.vy-wp-thumb video{pointer-events:none}
    .vy-wp-cap{display:flex;align-items:center;gap:4px;padding:6px 8px;font-size:11px;font-weight:800}
    .vy-wp-cap b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .vy-wp-fav{border:0;background:transparent;font-size:15px;line-height:1;cursor:pointer;color:var(--accent);padding:0}
    .vy-wp-badge{position:absolute;inset-inline-start:6px;top:6px;font-size:9px;font-weight:800;background:rgba(0,0,0,.55);color:#fff;padding:2px 6px;border-radius:999px}
    .vy-wp-empty{grid-column:1/-1;text-align:center;color:var(--muted);padding:22px;font-weight:700}
    /* ---- profile decor (own profile only) ---- */
    #profileCover>.vy-pf-bg{inset:0;z-index:1}
    #profileCover>.vy-pf-dim{position:absolute;inset:0;z-index:2;background:#000;opacity:0;transition:opacity .35s;pointer-events:none}
    .vy-av-ring{position:absolute;inset:-7px;border-radius:50%;pointer-events:none;z-index:4;-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 7px),#000 calc(100% - 6px));mask:radial-gradient(farthest-side,transparent calc(100% - 7px),#000 calc(100% - 6px))}
    #profileAvatar.vy-framed{overflow:visible}
    #profileAvatar.vy-framed>img{border-radius:50%}
    html.vy-wp-saver .vy-av-ring{animation-play-state:paused!important}
    @keyframes vyRingSpin{to{transform:rotate(360deg)}}
    @keyframes vyRingPulse{0%,100%{opacity:.85;transform:scale(1)}50%{opacity:1;transform:scale(1.05)}}
    .vy-pd-preview{position:relative;height:150px;border-radius:16px;overflow:hidden;border:1px solid var(--line);background:var(--surface2);flex:0 0 auto}
    .vy-pd-cover{position:absolute;inset:0;overflow:hidden}
    .vy-pd-cover .vy-wp-bg{inset:0}
    .vy-pd-dim{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .35s}
    .vy-pd-av{position:absolute;inset-inline-start:16px;bottom:12px;width:70px;height:70px;border-radius:50%;background:var(--surface2);border:4px solid var(--surface);display:grid;place-items:center;font-weight:800;color:var(--accent);font-size:22px;overflow:visible;z-index:3}
    .vy-pd-thumb-frame{display:grid;place-items:center;background:var(--surface2)!important}
    .vy-pd-ring-preview{width:56px;height:56px;border-radius:50%;-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 8px),#000 calc(100% - 7px));mask:radial-gradient(farthest-side,transparent calc(100% - 8px),#000 calc(100% - 7px))}
    `;
    document.head.append(st);
  }

  /* ------------------------------------------------------------------ */
  /* "More" menu tile                                                   */
  /* ------------------------------------------------------------------ */
  function injectEntry() {
    const page = $('morePage');
    if (!page) return;
    const grid = page.querySelector('.vx-menu-grid');
    if (!grid || $('vyWpTile')) return;
    const b = document.createElement('button');
    b.className = 'vx-menu-tile';
    b.id = 'vyWpTile';
    b.innerHTML = `<span class="vx-menu-icon">🖼️</span><span><b>${esc(T('wpTitle'))}</b><small>${esc(T('wpTileDesc'))}</small></span><span class="vx-chevron">›</span>`;
    b.onclick = () => open();
    grid.append(b);
  }

  /* ------------------------------------------------------------------ */
  /* Gallery                                                            */
  /* ------------------------------------------------------------------ */
  function normalizeDef(def) {
    if (!def) return null;
    if (def.type === 'builtin') {
      const w = byId(def.id);
      return w ? { id: w.id, cat: w.cat, type: 'builtin', name: w.name } : null;
    }
    return def;
  }

  function open() {
    if ($('vyWpGallery')) return;

    const overlay = document.createElement('div');
    overlay.id = 'vyWpGallery';
    overlay.innerHTML = `
      <div class="vy-wp-panel" role="dialog" aria-modal="true">
        <div class="vy-wp-head">
          <h3>🖼️ ${esc(T('wpTitle'))}</h3>
          <button type="button" class="vy-wp-x" id="vyWpClose" aria-label="${esc(T('close'))}">×</button>
        </div>
        <div class="vy-wp-body">
          <div class="vy-wp-preview" id="vyWpPreview">
            <span class="vy-wp-bg vy-wp-anim"></span>
            <span class="vy-wp-pvdim"></span>
            <span class="vy-wp-pvlabel">${esc(T('select'))}</span>
          </div>
          <div class="vy-wp-actions">
            <button type="button" class="btn" id="vyWpApply" disabled>${esc(T('apply'))}</button>
            <button type="button" class="btn ghost" id="vyWpNone">${esc(T('none'))}</button>
          </div>
          <div class="vy-wp-ctrl">
            <label>${esc(T('dim'))}<input type="range" id="vyWpDim" min="0" max="80" value="${dimValue}"></label>
            <label><input type="checkbox" id="vyWpSaver"${saverOn ? ' checked' : ''}> ${esc(T('saver'))}</label>
            <button type="button" class="btn secondary" id="vyWpUpload">⬆ ${esc(T('upload'))}</button>
            <input type="file" id="vyWpFile" accept="image/*,image/gif,video/*" hidden>
          </div>
          <div class="vy-wp-tabs" id="vyWpTabs"></div>
          <div class="vy-wp-grid" id="vyWpGrid"></div>
        </div>
      </div>`;
    document.body.append(overlay);

    const applyBtn = overlay.querySelector('#vyWpApply');
    const previewBg = overlay.querySelector('#vyWpPreview .vy-wp-bg');
    const previewDim = overlay.querySelector('#vyWpPreview .vy-wp-pvdim');
    const previewLabel = overlay.querySelector('.vy-wp-pvlabel');
    const grid = overlay.querySelector('#vyWpGrid');

    const onKey = e => { if (e.key === 'Escape') close(); };
    function close() {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    }

    function highlight() {
      const k = keyOf(sel);
      overlay.querySelectorAll('.vy-wp-card').forEach(c => c.classList.toggle('active', !!k && c.dataset.key === k));
    }

    function select(def) {
      sel = def;
      fillBg(previewBg, sel, { autoplay: true });
      previewDim.style.opacity = String(dimValue / 100);
      previewLabel.textContent = sel ? wpName(sel) : T('select');
      applyBtn.disabled = !sel;
      highlight();
      updateSaver();
    }

    function builtinCard(w) {
      const card = document.createElement('div');
      card.className = 'vy-wp-card';
      card.dataset.key = keyOf({ id: w.id, type: 'builtin' });
      card.innerHTML = `<span class="vy-wp-thumb"><span class="vy-wp-bg vy-wp-anim"></span></span>` +
        `<span class="vy-wp-cap"><b>${esc(w.name[lang()] || w.name.en)}</b>` +
        `<button type="button" class="vy-wp-fav" aria-label="${esc(T('catFavs'))}">${favs.has(w.id) ? '♥' : '♡'}</button></span>`;
      fillBg(card.querySelector('.vy-wp-bg'), { id: w.id, type: 'builtin' });
      card.onclick = () => select({ id: w.id, cat: w.cat, type: 'builtin', name: w.name });
      const favBtn = card.querySelector('.vy-wp-fav');
      favBtn.onclick = e => {
        e.stopPropagation();
        if (favs.has(w.id)) favs.delete(w.id); else favs.add(w.id);
        writeFavs();
        favBtn.textContent = favs.has(w.id) ? '♥' : '♡';
        if (activeCat === 'favs') renderGrid();
      };
      return card;
    }

    function uploadCard(u) {
      const card = document.createElement('div');
      card.className = 'vy-wp-card';
      card.dataset.key = keyOf(u);
      const badge = (u.type === 'video' ? '▶' : '🖼') + (u.session ? ' ' + T('sessionBadge') : '');
      card.innerHTML = `<span class="vy-wp-thumb"><span class="vy-wp-bg vy-wp-anim"></span><span class="vy-wp-badge">${esc(badge)}</span></span>` +
        `<span class="vy-wp-cap"><b>${esc(wpName(u))}</b></span>`;
      fillBg(card.querySelector('.vy-wp-bg'), u, { autoplay: false });
      card.onclick = () => select(u);
      return card;
    }

    function renderGrid() {
      grid.innerHTML = '';
      let list;
      if (activeCat === 'all') list = WALLPAPERS;
      else if (activeCat === 'favs') list = WALLPAPERS.filter(w => favs.has(w.id));
      else list = WALLPAPERS.filter(w => w.cat === activeCat);

      if (activeCat === 'all') uploads.forEach(u => grid.append(uploadCard(u)));
      list.forEach(w => grid.append(builtinCard(w)));
      if (activeCat === 'favs' && !list.length) {
        const e = document.createElement('div');
        e.className = 'vy-wp-empty';
        e.textContent = T('favEmpty');
        grid.append(e);
      }
      highlight();
    }

    function renderTabs() {
      const box = overlay.querySelector('#vyWpTabs');
      box.innerHTML = '';
      const cats = [
        ['all', T('catAll')], ['favs', '♥ ' + T('catFavs')], ['anime', T('catAnime')],
        ['nature', T('catNature')], ['space', T('catSpace')], ['cars', T('catCars')],
        ['night', T('catNight')], ['art', T('catArt')]
      ];
      cats.forEach(([id, label]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'vy-wp-tab' + (activeCat === id ? ' active' : '');
        b.textContent = label;
        b.onclick = () => { activeCat = id; renderTabs(); renderGrid(); };
        box.append(b);
      });
    }

    function handleFile(file) {
      if (!file) return;
      const t = String(file.type || '');
      if (t.startsWith('video/')) {
        let url; try { url = URL.createObjectURL(file); } catch { return toast(T('uploadHint')); }
        const def = { id: 'vid' + Date.now(), cat: 'upload', type: 'video', src: url, session: true, name: T('uploadName') };
        uploads.unshift(def);
        select(def); renderGrid();
        toast(T('videoSession'));
        return;
      }
      if (t.startsWith('image/') || /\.(gif|png|jpe?g|webp|avif)$/i.test(file.name || '')) {
        if (file.size <= MAX_INLINE) {
          const fr = new FileReader();
          fr.onload = () => {
            const def = { id: 'img' + Date.now(), cat: 'upload', type: 'image', src: String(fr.result), name: T('uploadName') };
            uploads.unshift(def);
            select(def); renderGrid();
          };
          fr.onerror = () => toast(T('uploadHint'));
          fr.readAsDataURL(file);
        } else {
          let url; try { url = URL.createObjectURL(file); } catch { return toast(T('uploadHint')); }
          const def = { id: 'img' + Date.now(), cat: 'upload', type: 'image', src: url, session: true, name: T('uploadName') };
          uploads.unshift(def);
          select(def); renderGrid();
          toast(T('savedSession'));
        }
        return;
      }
      toast(T('uploadHint'));
    }

    // wire events
    overlay.querySelector('#vyWpClose').onclick = close;
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);

    const dimInput = overlay.querySelector('#vyWpDim');
    dimInput.oninput = () => {
      dimValue = Math.min(80, Math.max(0, Number(dimInput.value) || 0));
      lsSet(DIM_KEY, String(dimValue));
      updateDim();
      previewDim.style.opacity = String(dimValue / 100);
    };

    const saverInput = overlay.querySelector('#vyWpSaver');
    saverInput.onchange = () => {
      saverOn = !!saverInput.checked;
      lsSet(SAVER_KEY, saverOn ? '1' : '0');
      updateSaver();
    };

    overlay.querySelector('#vyWpUpload').onclick = () => overlay.querySelector('#vyWpFile').click();
    overlay.querySelector('#vyWpFile').onchange = e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      handleFile(f);
    };

    applyBtn.onclick = () => {
      if (!sel) return;
      applyWallpaper(sel);
      persist(sel);
      toast(T('applied'));
    };

    overlay.querySelector('#vyWpNone').onclick = () => {
      applyWallpaper(null);
      persist(null);
      sel = null;
      select(null);
      toast(T('removed'));
    };

    renderTabs();
    renderGrid();
    select(normalizeDef(current));
  }

  /* ------------------------------------------------------------------ */
  /* Profile decor: animated profile backgrounds + animated avatar ring */
  /* (Separate from the general app wallpaper feature above.)           */
  /* ------------------------------------------------------------------ */
  const PROFILE_BGS = [
    { id: 'aurora', name: { en: 'Aurora', ar: 'الشفق', fr: 'Aurore', tr: 'Aurora' },
      css: 'background:linear-gradient(160deg,#02121f,#0b3a5a 55%,#0d6b6b);background-size:220% 220%;background-repeat:no-repeat;animation:vyWpDrift 26s ease-in-out infinite' },
    { id: 'sunset', name: { en: 'Sunset', ar: 'الغروب', fr: 'Coucher', tr: 'Gün batımı' },
      css: 'background:linear-gradient(160deg,#ff9966,#ff5e62 60%,#c04848);background-size:220% 220%;background-repeat:no-repeat;animation:vyWpShift 22s ease-in-out infinite' },
    { id: 'ocean', name: { en: 'Ocean', ar: 'المحيط', fr: 'Océan', tr: 'Okyanus' },
      css: 'background:linear-gradient(160deg,#0a3d62,#1e6fa8 55%,#7fe0ff);background-size:200% 220%;background-repeat:no-repeat;animation:vyWpPanY 22s ease-in-out infinite' },
    { id: 'love', name: { en: 'Love', ar: 'حب', fr: 'Amour', tr: 'Aşk' },
      css: 'background:linear-gradient(160deg,#ffe3ef,#ffd0e4 55%,#ffc0da);background-size:220% 220%;background-repeat:no-repeat;animation:vyWpDrift 24s ease-in-out infinite' },
    { id: 'night', name: { en: 'Calm Night', ar: 'ليلي هادئ', fr: 'Nuit calme', tr: 'Sakin Gece' },
      css: 'background:linear-gradient(160deg,#0b1030,#0a1a3a 60%,#050716);background-size:220% 220%;background-repeat:no-repeat;animation:vyWpDrift 32s ease-in-out infinite' },
    { id: 'crystal', name: { en: 'Crystal', ar: 'كريستال', fr: 'Cristal', tr: 'Kristal' },
      css: 'background:linear-gradient(160deg,#e8f4ff,#cfe9ff 50%,#e7d9ff);background-size:220% 220%;background-repeat:no-repeat;animation:vyWpZoom 24s ease-in-out infinite' },
    { id: 'neon', name: { en: 'Neon', ar: 'نيون', fr: 'Néon', tr: 'Neon' },
      css: 'background:linear-gradient(120deg,#0b1030,#7b2ff7,#f107a3,#0b1030);background-size:280% 280%;background-repeat:no-repeat;animation:vyWpShift 18s ease-in-out infinite' },
    { id: 'forest', name: { en: 'Forest', ar: 'الغابة', fr: 'Forêt', tr: 'Orman' },
      css: 'background:linear-gradient(160deg,#04241a,#0d4d33 60%,#1a6b45);background-size:220% 220%;background-repeat:no-repeat;animation:vyWpDrift 28s ease-in-out infinite' }
  ];
  const PROFILE_FRAMES = [
    { id: 'love', name: { en: 'Love', ar: 'حب', fr: 'Amour', tr: 'Aşk' },
      css: 'background:conic-gradient(from 0deg,#ff4d8d,#ff8fb3,#ff4d8d);animation:vyRingSpin 5s linear infinite' },
    { id: 'gold', name: { en: 'Gold', ar: 'ذهبي', fr: 'Or', tr: 'Altın' },
      css: 'background:conic-gradient(from 0deg,#f7d774,#fff3c4,#e0a93b,#f7d774);animation:vyRingSpin 6s linear infinite' },
    { id: 'neon', name: { en: 'Neon', ar: 'نيون', fr: 'Néon', tr: 'Neon' },
      css: 'background:conic-gradient(from 0deg,#00e5ff,#ff00e5,#a855f7,#00e5ff);animation:vyRingSpin 4s linear infinite' },
    { id: 'aurora', name: { en: 'Aurora', ar: 'الشفق', fr: 'Aurore', tr: 'Aurora' },
      css: 'background:conic-gradient(from 0deg,#22d3a7,#3b82f6,#a855f7,#f472b6,#22d3a7);animation:vyRingSpin 7s linear infinite' },
    { id: 'fire', name: { en: 'Fire', ar: 'نار', fr: 'Feu', tr: 'Ateş' },
      css: 'background:conic-gradient(from 0deg,#ff4500,#ffae00,#ff2400,#ff8c00,#ff4500);animation:vyRingSpin 3.5s linear infinite' },
    { id: 'ice', name: { en: 'Ice', ar: 'جليد', fr: 'Glace', tr: 'Buz' },
      css: 'background:conic-gradient(from 0deg,#8fe3ff,#ffffff,#7fb2ff,#8fe3ff);animation:vyRingSpin 6s linear infinite' },
    { id: 'pulse', name: { en: 'Pulse', ar: 'نبض', fr: 'Pulsation', tr: 'Nabız' },
      css: 'background:linear-gradient(135deg,#7257e8,#a18dff);animation:vyRingPulse 1.8s ease-in-out infinite' }
  ];
  const pfBg = id => PROFILE_BGS.find(x => x.id === id) || null;
  const pfFrame = id => PROFILE_FRAMES.find(x => x.id === id) || null;
  const pfName = def => !def ? '' : (def.name[lang()] || def.name.en);

  const P_BG_KEY = 'vybora_profile_bg';
  const P_FR_KEY = 'vybora_profile_frame';
  const P_DIM_KEY = 'vybora_profile_dim';

  let pBg = null;       // applied profile background id
  let pFrame = null;    // applied avatar frame id
  let pDim = 22;        // profile background dim (%)
  let pfActive = true;  // decor shown only on the user's own profile

  // Paint the animated profile background layer inside #profileCover.
  function paintProfileBg() {
    const cover = $('profileCover');
    if (!cover) return;
    let el = cover.querySelector('.vy-pf-bg');
    if (!el) { el = document.createElement('span'); el.className = 'vy-pf-bg vy-wp-bg vy-wp-anim'; cover.prepend(el); }
    el.className = 'vy-pf-bg vy-wp-bg vy-wp-anim';
    el.removeAttribute('style');
    el.removeAttribute('data-wp');
    const def = (pfActive && pBg) ? pfBg(pBg) : null;
    if (def) { el.style.cssText = def.css; el.setAttribute('data-wp', 'pf'); }
    let dim = cover.querySelector('.vy-pf-dim');
    if (!dim) { dim = document.createElement('span'); dim.className = 'vy-pf-dim'; cover.append(dim); }
    dim.style.opacity = def ? String(pDim / 100) : '0';
  }

  // Paint the animated ring around #profileAvatar.
  function paintProfileFrame() {
    const av = $('profileAvatar');
    if (!av) return;
    let ring = av.querySelector('.vy-av-ring');
    if (!ring) { ring = document.createElement('span'); ring.className = 'vy-av-ring'; av.append(ring); }
    ring.removeAttribute('style');
    const def = (pfActive && pFrame) ? pfFrame(pFrame) : null;
    if (def) { ring.style.cssText = def.css; av.classList.add('vy-framed'); }
    else { av.classList.remove('vy-framed'); }
  }

  function readProfileDecor() {
    const b = lsGet(P_BG_KEY); pBg = pfBg(b) ? b : null;
    const f = lsGet(P_FR_KEY); pFrame = pfFrame(f) ? f : null;
    const dv = parseInt(lsGet(P_DIM_KEY) || '', 10);
    pDim = isFinite(dv) ? Math.min(80, Math.max(0, dv)) : 22;
  }

  // Keep decor alive when other modules rewrite the cover/avatar markup.
  const pfWatch = { cover: false, avatar: false };
  function watchProfile() {
    const cover = $('profileCover');
    const av = $('profileAvatar');
    if (cover && !pfWatch.cover) {
      pfWatch.cover = true;
      new MutationObserver(() => paintProfileBg()).observe(cover, { childList: true });
    }
    if (av && !pfWatch.avatar) {
      pfWatch.avatar = true;
      new MutationObserver(() => paintProfileFrame()).observe(av, { childList: true });
    }
  }

  function injectProfileButton() {
    const page = $('profilePage');
    const info = page && page.querySelector('.profile-info');
    if (!info || $('vyProfileDecorBtn')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'vyProfileDecorBtn';
    b.className = 'btn secondary';
    b.textContent = '🎨 ' + T('decorBtn');
    b.onclick = () => openProfileDecor();
    const edit = $('editProfile');
    if (edit && edit.parentNode === info) info.insertBefore(b, edit);
    else info.append(b);
  }

  function initProfileDecor() {
    const cover = $('profileCover');
    const av = $('profileAvatar');
    if (!cover || !av) return;
    pfActive = !(BR && BR.state && BR.state.viewingProfile);
    injectProfileButton();
    const btn = $('vyProfileDecorBtn');
    if (btn) btn.classList.toggle('hidden', !pfActive);
    watchProfile();
    paintProfileBg();
    paintProfileFrame();
  }

  function openProfileDecor() {
    if ($('vyProfileDecor')) return;
    let pdTab = 'bg';
    let sBg = pBg, sFrame = pFrame, sDim = pDim;

    const overlay = document.createElement('div');
    overlay.id = 'vyProfileDecor';
    overlay.innerHTML = `
      <div class="vy-wp-panel" role="dialog" aria-modal="true">
        <div class="vy-wp-head">
          <h3>🎨 ${esc(T('decorTitle'))}</h3>
          <button type="button" class="vy-wp-x" id="vyPdClose" aria-label="${esc(T('decorClose'))}">×</button>
        </div>
        <div class="vy-wp-body">
          <div class="vy-pd-preview">
            <div class="vy-pd-cover"><span class="vy-wp-bg vy-wp-anim" id="vyPdCoverBg"></span><span class="vy-pd-dim" id="vyPdDim"></span></div>
            <div class="vy-pd-av" id="vyPdAv"><span class="vy-av-ring" id="vyPdRing"></span><span class="vy-pd-avtxt">V</span></div>
          </div>
          <div class="vy-wp-tabs" id="vyPdTabs">
            <button type="button" class="vy-wp-tab active" data-tab="bg">🖼️ ${esc(T('bgBtn'))}</button>
            <button type="button" class="vy-wp-tab" data-tab="frame">✨ ${esc(T('frameBtn'))}</button>
          </div>
          <div class="vy-wp-actions">
            <button type="button" class="btn" id="vyPdApply">${esc(T('decorApply'))}</button>
            <button type="button" class="btn ghost" id="vyPdNone">${esc(T('decorNone'))}</button>
          </div>
          <div class="vy-wp-ctrl" id="vyPdDimRow">
            <label>${esc(T('decorDim'))}<input type="range" id="vyPdDimRange" min="0" max="80" value="${sDim}"></label>
          </div>
          <div class="vy-wp-empty" id="vyPdHint">${esc(T('profileBgDesc'))}</div>
          <div class="vy-wp-grid" id="vyPdGrid"></div>
        </div>
      </div>`;
    document.body.append(overlay);

    const pCoverBg = overlay.querySelector('#vyPdCoverBg');
    const pDim = overlay.querySelector('#vyPdDim');
    const pRing = overlay.querySelector('#vyPdRing');
    const pAv = overlay.querySelector('#vyPdAv');

    const onKey = e => { if (e.key === 'Escape') close(); };
    function close() { document.removeEventListener('keydown', onKey); overlay.remove(); }

    function preview() {
      pCoverBg.className = 'vy-wp-bg vy-wp-anim';
      pCoverBg.removeAttribute('style');
      const bg = sBg ? pfBg(sBg) : null;
      if (bg) pCoverBg.style.cssText = bg.css;
      pDim.style.opacity = bg ? String(sDim / 100) : '0';
      pRing.removeAttribute('style');
      const fr = sFrame ? pfFrame(sFrame) : null;
      if (fr) { pRing.style.cssText = fr.css; pAv.classList.add('vy-framed'); }
      else pAv.classList.remove('vy-framed');
    }

    function renderGrid() {
      const grid = overlay.querySelector('#vyPdGrid');
      grid.innerHTML = '';
      const list = pdTab === 'bg' ? PROFILE_BGS : PROFILE_FRAMES;
      list.forEach(item => {
        const chosen = pdTab === 'bg' ? (sBg === item.id) : (sFrame === item.id);
        const card = document.createElement('div');
        card.className = 'vy-wp-card' + (chosen ? ' active' : '');
        const thumb = pdTab === 'bg'
          ? `<span class="vy-wp-thumb"><span class="vy-wp-bg vy-wp-anim" style="${item.css}"></span></span>`
          : `<span class="vy-wp-thumb vy-pd-thumb-frame"><span class="vy-pd-ring-preview" style="${item.css}"></span></span>`;
        card.innerHTML = thumb + `<span class="vy-wp-cap"><b>${esc(pfName(item))}</b></span>`;
        card.onclick = () => { if (pdTab === 'bg') sBg = item.id; else sFrame = item.id; preview(); renderGrid(); };
        grid.append(card);
      });
      overlay.querySelector('#vyPdDimRow').classList.toggle('hidden', pdTab !== 'bg');
      overlay.querySelector('#vyPdHint').textContent = pdTab === 'bg' ? T('profileBgDesc') : T('profileFrameDesc');
    }

    overlay.querySelectorAll('#vyPdTabs .vy-wp-tab').forEach(btn => {
      btn.onclick = () => {
        pdTab = btn.dataset.tab;
        overlay.querySelectorAll('#vyPdTabs .vy-wp-tab').forEach(b => b.classList.toggle('active', b === btn));
        renderGrid();
      };
    });

    overlay.querySelector('#vyPdDimRange').oninput = e => {
      sDim = Math.min(80, Math.max(0, Number(e.target.value) || 0));
      pDim.style.opacity = sBg ? String(sDim / 100) : '0';
    };

    overlay.querySelector('#vyPdApply').onclick = () => {
      if (pdTab === 'bg') {
        pBg = sBg; pDim = sDim;
        lsSet(P_DIM_KEY, String(pDim));
        if (pBg) lsSet(P_BG_KEY, pBg); else lsDel(P_BG_KEY);
        paintProfileBg();
        toast(pBg ? T('profileApplied') : T('bgRemoved'));
      } else {
        pFrame = sFrame;
        if (pFrame) lsSet(P_FR_KEY, pFrame); else lsDel(P_FR_KEY);
        paintProfileFrame();
        toast(pFrame ? T('frameApplied') : T('frameRemoved'));
      }
    };

    overlay.querySelector('#vyPdNone').onclick = () => {
      if (pdTab === 'bg') sBg = null; else sFrame = null;
      preview(); renderGrid();
    };

    overlay.querySelector('#vyPdClose').onclick = close;
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);

    renderGrid();
    preview();
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                            */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    if (!bridge || bridge._wallpapersInstalled) return;
    bridge._wallpapersInstalled = true;
    BR = bridge;
    injectStyles();
    applySaved();
    readProfileDecor();
    injectEntry();
    watchProfile();
    const base = bridge.navigate;
    bridge.navigate = function (...args) {
      base.apply(null, args);
      const page = bridge.state && bridge.state.page;
      if (page === 'more') injectEntry();
      if (page === 'profile') {
        pfActive = !(bridge.state && bridge.state.viewingProfile);
        setTimeout(initProfileDecor, 60);
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(initProfileDecor, 140));
    else setTimeout(initProfileDecor, 140);
  }

  window.VYBORA_WALLPAPERS = { install, open, openProfileDecor };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
