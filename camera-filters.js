/* VYBORA STEP 3 — Visual & face camera filters.
   Live filter thumbnails (canvas previews) + face-overlay masks
   (glasses, crowns, ears, sparkles, color LUTs) for photos AND recorded videos.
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
      processing: 'Processing…', noCamera: 'Camera unavailable', failedPrepared: 'Could not prepare the media'
    },
    ar: {
      filters: 'الفلاتر والأقنعة', studio: 'الكاميرا والفلاتر', camera: 'الكاميرا', photo: 'صورة', video: 'فيديو',
      pick: 'اختر ملفاً', capture: 'التقاط', record: 'تسجيل', stop: 'إيقاف', use: 'استخدام', cancel: 'إلغاء',
      lut: 'الفلاتر البصرية', mask: 'أقنعة الوجه', none: 'بدون', glasses: 'نظارات', crown: 'تاج',
      ears: 'أذنا الأرنب', sparkles: 'بريق', cat: 'قطة', santa: 'سانتا', flower: 'زهرة', halo: 'هالة',
      dragHint: 'اسحب المعاينة لإعادة موضع القناع.', cameras: 'كاميرا', recording: 'جارٍ التسجيل…',
      processing: 'جارٍ المعالجة…', noCamera: 'الكاميرا غير متاحة', failedPrepared: 'تعذر تجهيز الوسائط'
    },
    fr: {
      filters: 'Filtres et masques', studio: 'Caméra et filtres', camera: 'Caméra', photo: 'Photo', video: 'Vidéo',
      pick: 'Choisir un fichier', capture: 'Capturer', record: 'Enregistrer', stop: 'Arrêter', use: 'Utiliser', cancel: 'Annuler',
      lut: 'Filtres visuels', mask: 'Masques de visage', none: 'Aucun', glasses: 'Lunettes', crown: 'Couronne',
      ears: 'Oreilles de lapin', sparkles: 'Étincelles', cat: 'Chat', santa: 'Père Noël', flower: 'Fleur', halo: 'Auréole',
      dragHint: 'Faites glisser l’aperçu pour déplacer le masque.', cameras: 'caméra', recording: 'Enregistrement…',
      processing: 'Traitement…', noCamera: 'Caméra indisponible', failedPrepared: 'Impossible de préparer le média'
    },
    tr: {
      filters: 'Filtreler ve maskeler', studio: 'Kamera ve filtreler', camera: 'Kamera', photo: 'Fotoğraf', video: 'Video',
      pick: 'Dosya seç', capture: 'Çek', record: 'Kaydet', stop: 'Durdur', use: 'Kullan', cancel: 'İptal',
      lut: 'Görsel filtreler', mask: 'Yüz maskeleri', none: 'Yok', glasses: 'Gözlük', crown: 'Taç',
      ears: 'Tavşan kulakları', sparkles: 'Işıltı', cat: 'Kedi', santa: 'Noel baba', flower: 'Çiçek', halo: 'Hale',
      dragHint: 'Maskeyi taşımak için önizlemeyi sürükleyin.', cameras: 'kamera', recording: 'Kaydediliyor…',
      processing: 'İşleniyor…', noCamera: 'Kamera kullanılamıyor', failedPrepared: 'Medya hazırlanamadı'
    }
  };
  const T = k => (TR[lang()] && TR[lang()][k]) || TR.en[k] || k;

  /* Visual filters (color LUT style presets) */
  const FILTERS = [
    ['normal', 'none'],
    ['vivid', 'saturate(1.5) contrast(1.08)'],
    ['warm', 'sepia(.25) saturate(1.3)'],
    ['cool', 'hue-rotate(15deg) saturate(1.15)'],
    ['mono', 'grayscale(1) contrast(1.05)'],
    ['vintage', 'sepia(.5) contrast(.9) saturate(.8)'],
    ['soft', 'brightness(1.08) contrast(.9) saturate(.95)'],
    ['dramatic', 'contrast(1.4) saturate(1.25)'],
    ['fade', 'saturate(.7) brightness(1.06) contrast(.92)'],
    ['pop', 'saturate(1.6) contrast(1.15) hue-rotate(-8deg)']
  ];
  const FILTER_LABEL = { normal: 'Normal', vivid: 'Vivid', warm: 'Warm', cool: 'Cool', mono: 'Mono', vintage: 'Vintage', soft: 'Soft', dramatic: 'Dramatic', fade: 'Fade', pop: 'Pop' };

  /* Face-overlay masks (emoji layers positioned relative to the preview) */
  const MASKS = {
    none: [],
    glasses: [{ e: '🕶️', x: .5, y: .42, s: .45 }],
    crown: [{ e: '👑', x: .5, y: .16, s: .36 }],
    ears: [{ e: '🐰', x: .5, y: .12, s: .5 }],
    sparkles: [{ e: '✨', x: .22, y: .3, s: .14 }, { e: '✨', x: .79, y: .26, s: .12 }, { e: '✨', x: .74, y: .62, s: .1 }],
    cat: [{ e: '🐱', x: .5, y: .13, s: .4 }],
    santa: [{ e: '🎅', x: .5, y: .13, s: .36 }],
    flower: [{ e: '🌸', x: .5, y: .12, s: .32 }],
    halo: [{ e: '😇', x: .5, y: .12, s: .32 }]
  };

  function putFile(input, file) {
    try {
      if (window.DataTransfer) {
        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
      } else {
        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
      }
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
    .vy-cam-strip{display:flex;gap:8px;overflow-x:auto;padding:8px 2px}
    .vy-cam-thumb{flex:0 0 auto;border-radius:12px;border:2px solid transparent;background:var(--surface2);padding:0;overflow:hidden;width:58px}
    .vy-cam-thumb.active{border-color:var(--accent)}
    .vy-cam-thumb canvas{width:58px;height:74px;display:block}
    .vy-cam-thumb small{display:block;font-size:9px;text-align:center;padding:2px 0;font-weight:800}
    .vy-cam-masks{display:flex;gap:8px;overflow-x:auto;padding:2px}
    .vy-cam-mask{flex:0 0 auto;width:52px;height:52px;border-radius:12px;border:2px solid transparent;background:var(--surface2);font-size:24px;display:grid;place-items:center;padding:0}
    .vy-cam-mask.active{border-color:var(--accent)}
    .vy-cam-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
    .vy-cam-label{font-size:12px;font-weight:800;color:var(--muted);margin:8px 0 0}
    .vy-cam-open{margin-top:8px}
    `;
    document.head.append(st);
  }

  /* ------------------------------------------------------------------ */
  /* Studio                                                             */
  /* ------------------------------------------------------------------ */
  function openStudio(onFile, accept) {
    if ($('vyCamStudio')) return;
    let stream = null, raf = null, recorder = null, chunks = [], source = null, srcType = null;
    let preset = 'none', mask = 'none', maskOff = { x: 0, y: 0 }, recording = false, ready = false;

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
      <div class="vy-cam-label">${esc(T('lut'))}</div>
      <div class="vy-cam-strip" id="vyCamFilters"></div>
      <div class="vy-cam-label">${esc(T('mask'))}</div>
      <div class="vy-cam-masks" id="vyCamMasks"></div>
      <div class="vy-cam-actions">
        <button class="btn secondary" id="vyCamStartCam">📸 ${esc(T('camera'))}</button>
        <button class="btn secondary" id="vyCamPick">🖼️ ${esc(T('pick'))}</button>
        <input type="file" id="vyCamFile" accept="${esc(accept || 'image/*,video/*')}" class="hidden">
        <button class="btn" id="vyCamCapture" disabled>${esc(T('capture'))}</button>
        <button class="btn danger hidden" id="vyCamRecord" disabled>${esc(T('record'))}</button>
        <button class="btn ghost" id="vyCamCancel">${esc(T('cancel'))}</button>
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

    function drawFrame() {
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.filter = 'none';
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, w, h);
      const presetCss = (FILTERS.find(f => f[0] === preset) || FILTERS[0])[1];
      ctx.filter = presetCss === 'none' ? 'none' : presetCss;
      if (srcType === 'video') {
        if (video.videoWidth) cover(video, video.videoWidth, video.videoHeight, w, h);
      } else if (srcType === 'image') {
        if (source.naturalWidth) cover(source, source.naturalWidth, source.naturalHeight, w, h);
      }
      ctx.filter = 'none';
      // Face-overlay masks
      (MASKS[mask] || []).forEach(m => {
        const x = (m.x + maskOff.x) * w, y = (m.y + maskOff.y) * h, size = m.s * w;
        ctx.font = size + 'px serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(m.e, x, y);
      });
      ready = srcType === 'video' ? !!video.videoWidth : srcType === 'image' ? !!source.naturalWidth : false;
      if (ready) { live.style.display = 'none'; $('vyCamCapture').disabled = false; if (srcType === 'video') $('vyCamRecord').classList.remove('hidden'); }
    }
    function loop() { drawFrame(); raf = requestAnimationFrame(loop); }

    function buildThumbs() {
      const strip = $('vyCamFilters');
      strip.innerHTML = '';
      FILTERS.forEach(([key, css]) => {
        const b = document.createElement('button');
        b.className = 'vy-cam-thumb' + (key === preset ? ' active' : '');
        b.dataset.key = key;
        b.innerHTML = `<canvas width="${58 * 2}" height="${74 * 2}" style="width:58px;height:74px"></canvas><small>${esc(FILTER_LABEL[key] || key)}</small>`;
        strip.append(b);
        b.onclick = () => {
          preset = key;
          strip.querySelectorAll('.vy-cam-thumb').forEach(x => x.classList.toggle('active', x === b));
          drawThumbs();
        };
      });
      drawThumbs();
    }
    function currentFrame() {
      // Render a clean frame (with current mask/preset) into an offscreen canvas for thumbnails.
      const off = document.createElement('canvas'); off.width = 58 * 2; off.height = 74 * 2;
      const c = off.getContext('2d');
      const css = (FILTERS.find(f => f[0] === preset) || FILTERS[0])[1];
      c.filter = css === 'none' ? 'none' : css;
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
    function drawThumbs() {
      const base = currentFrame();
      $('vyCamFilters').querySelectorAll('.vy-cam-thumb').forEach(b => {
        const cvs = b.querySelector('canvas'), c = cvs.getContext('2d');
        const css = (FILTERS.find(f => f[0] === b.dataset.key) || FILTERS[0])[1];
        c.clearRect(0, 0, cvs.width, cvs.height);
        c.filter = css === 'none' ? 'none' : css;
        c.drawImage(base, 0, 0);
        c.filter = 'none';
      });
    }

    function buildMasks(defs) {
      const box = $('vyCamMasks');
      box.innerHTML = '';
      Object.keys(defs).forEach(key => {
        const b = document.createElement('button');
        b.className = 'vy-cam-mask' + (key === mask ? ' active' : '');
        b.dataset.key = key;
        b.textContent = key === 'none' ? '🚫' : (defs[key][0] ? defs[key][0].e : '✨');
        b.title = T(key);
        box.append(b);
        b.onclick = () => { mask = key; box.querySelectorAll('.vy-cam-mask').forEach(x => x.classList.toggle('active', x === b)); };
      });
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
        setTimeout(drawThumbs, 400);
      } catch { BR.toast(T('noCamera')); }
    }

    $('vyCamClose').onclick = cleanup;
    $('vyCamCancel').onclick = cleanup;
    $('vyCamStartCam').onclick = () => { source = null; startCamera(); };
    $('vyCamPick').onclick = () => $('vyCamFile').click();
    $('vyCamFile').onchange = () => {
      const f = $('vyCamFile').files && $('vyCamFile').files[0];
      if (!f) return;
      stopCamera(); video.style.display = 'none';
      if (f.type.startsWith('image/')) {
        const img = new Image();
        img.onload = () => { source = img; srcType = 'image'; if (!raf) loop(); drawThumbs(); };
        img.src = URL.createObjectURL(f);
      } else if (f.type.startsWith('video/')) {
        video.srcObject = null;
        video.src = URL.createObjectURL(f);
        video.style.display = 'block';
        video.play().catch(() => { });
        source = null; srcType = 'video';
        if (!raf) loop();
        setTimeout(drawThumbs, 500);
      } else BR.toast(T('failedPrepared'));
    };

    $('vyCamCapture').onclick = () => {
      if (!ready) return;
      drawFrame();
      canvas.toBlob(blob => {
        if (!blob) return BR.toast(T('failedPrepared'));
        const file = new File([blob], `vybora-${Date.now()}.jpg`, { type: 'image/jpeg' });
        cleanup(); onFile(file);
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
        const file = new File([blob], `vybora-${Date.now()}.webm`, { type: blob.type });
        cleanup(); onFile(file);
      };
      recorder.start();
      recording = true;
      $('vyCamRecord').textContent = T('stop');
      BR.toast(T('recording'));
    };

    buildThumbs();
    buildMasks(MASKS);
    startCamera();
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
      btn.textContent = '🎨 ' + T('filters');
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
