/* VYBORA — Shared publishing pipeline (media upload, progress, post creation,
   orphan cleanup, and the success notification with its distinctive sound).
   Loaded after the core scripts. Uses the existing window.uploadMedia,
   window.api / window.vyResilientWrite helpers when available. */
(function () {
  'use strict';

  var MAX_FILE_SIZE = 100 * 1024 * 1024; // matches the existing uploadMedia limit
  var MAX_FILES = 12;
  var MESSAGES = {
    ar: {
      signInFirst: 'يرجى تسجيل الدخول أولاً',
      invalidFile: 'ملف غير مدعوم. يسمح فقط بصور (image/*) والفيديو (video/*).',
      fileTooLarge: 'الملف كبير جداً. الحد الأقصى المسموح به هو 100 ميجابايت.',
      tooManyFiles: 'يمكن اختيار 12 ملفاً فقط.',
      noContent: 'اكتب شيئاً أو اختر وسائط',
      uploadFailed: 'فشل رفع الملف. تحقق من اتصالك بالإنترنت والمحاولة مجدداً.',
      postCreateFailed: 'تعذّر إنشاء المنشور بعد رفع الملف.',
      uploadProgress: 'جارٍ رفع الملف…',
      storageCleanupFailed: 'تعذّر حذف ملفات مؤقتة: ',
      publishing: 'جارٍ حفظ المنشور…',
      publishingPost: 'جارٍ نشر منشورك…',
      publishDone: 'تم النشر 100% ✓'
    },
    en: {
      signInFirst: 'Please sign in first',
      invalidFile: 'Unsupported file. Only images (image/*) and videos (video/*) are allowed.',
      fileTooLarge: 'File is too large. The maximum allowed size is 100 MB.',
      tooManyFiles: 'You can select at most 12 files.',
      noContent: 'Write something or choose media',
      uploadFailed: 'Upload failed. Check your connection and try again.',
      postCreateFailed: 'Could not create the post after uploading the file.',
      uploadProgress: 'Uploading file…',
      storageCleanupFailed: 'Could not delete temporary files: ',
      publishing: 'Saving post…',
      publishingPost: 'Publishing your post…',
      publishDone: 'Published 100% ✓'
    }
  };

  function lang() {
    try {
      var l = (window.VYBORA_BRIDGE && window.VYBORA_BRIDGE.state && window.VYBORA_BRIDGE.state.lang) ||
              (window.state && window.state.lang) ||
              (document.documentElement && document.documentElement.lang) || 'ar';
      return String(l).toLowerCase().split(/[-_]/)[0];
    } catch (e) { return 'ar'; }
  }
  function msg(key) {
    if (typeof window.tr === 'function') {
      try { var t = window.tr(key); if (t && t !== key) return t; } catch (e) { /* ignore */ }
    }
    var m = (MESSAGES && MESSAGES[lang()] || MESSAGES.en || {});
    return (m && m[key]) || MESSAGES.en[key] || key;
  }

  function isUploadableFile(f) {
    if (!f) return false;
    var t = String(f.type || '').toLowerCase();
    if (/^(image|video)\//.test(t)) return true;
    return /\.(png|jpe?g|webp|gif|bmp|heic|heif|avif)$/i.test(String(f.name || ''));
  }

  function validateFiles(files) {
    var list = Array.isArray(files) ? files.filter(Boolean) : [];
    var errors = [];
    if (list.length > MAX_FILES) errors.push(msg('tooManyFiles'));
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!isUploadableFile(f)) { errors.push(msg('invalidFile')); continue; }
      if (f.size > MAX_FILE_SIZE) { errors.push(msg('fileTooLarge')); continue; }
    }
    return { ok: errors.length === 0, files: list, errors: errors };
  }

  function extractStoragePath(url) {
    if (!url || typeof url !== 'string') return null;
    var m = url.match(/\/storage\/v1\/object\/(?:public|media)\/media\/(.+)$/);
    if (m) return decodeURIComponent(m[1]);
    return null;
  }

  // ---------------------------------------------------------------- progress UI
  var PROGRESS_STYLE_INJECTED = false;
  function injectProgressStyle() {
    if (PROGRESS_STYLE_INJECTED || document.getElementById('vy-publish-progress-css')) return;
    PROGRESS_STYLE_INJECTED = true;
    var css = [
      '.vy-publish-progress{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:2147483150;min-width:240px;max-width:min(92vw,420px);padding:12px 16px;border-radius:16px;background:linear-gradient(150deg,rgba(36,18,74,.96),rgba(18,9,40,.98));color:#fff;box-shadow:0 16px 40px rgba(0,0,0,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(168,85,247,.5);font-family:inherit;direction:rtl;text-align:right}',
      '.vy-publish-progress .vy-publish-progress-text{font-size:12px;font-weight:700;margin-bottom:6px;color:#d9ccff}',
      '.vy-publish-progress .vy-publish-progress-track{height:8px;border-radius:999px;background:rgba(146,114,255,.18);overflow:hidden}',
      '.vy-publish-progress .vy-publish-progress-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#7257e8,#a78bfa,#e64d91);transition:width .18s ease}',
      '.vy-publish-progress .vy-publish-progress-pct{font-size:12px;font-weight:800;margin-top:5px;color:#fff}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'vy-publish-progress-css';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function ensureProgressHost() {
    injectProgressStyle();
    var el = document.getElementById('vyPublishProgress');
    if (!el) {
      el = document.createElement('div');
      el.id = 'vyPublishProgress';
      el.className = 'vy-publish-progress';
      el.setAttribute('role', 'progressbar');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  }

  function setProgress(pct, text) {
    try {
      var el = ensureProgressHost();
      var value = Math.max(0, Math.min(100, Math.round(pct)));
      var t = (typeof text === 'string' && text) ? text : msg('uploadProgress');
      el.innerHTML = '<div class="vy-publish-progress-text">' + t + '</div>' +
        '<div class="vy-publish-progress-track"><div class="vy-publish-progress-fill" style="width:' + value + '%"></div></div>' +
        '<div class="vy-publish-progress-pct">' + value + '%</div>';
    } catch (e) { /* progress UI is best-effort */ }
  }

  function hideProgress() {
    try {
      stopProgressTimer();
      var el = document.getElementById('vyPublishProgress');
      if (el) el.remove();
    } catch (e) { /* ignore */ }
  }

  var _progTimer = null;
  var _progValue = 0;
  function stopProgressTimer() {
    if (_progTimer) { clearInterval(_progTimer); _progTimer = null; }
  }
  function startSmoothProgress(fromPct, maxPct, text, stepMs) {
    stopProgressTimer();
    _progValue = Math.max(0, Math.min(99, Number(fromPct) || 0));
    setProgress(_progValue, text || msg('publishingPost'));
    _progTimer = setInterval(function () {
      if (_progValue >= maxPct) return;
      var remaining = maxPct - _progValue;
      var step = Math.max(1.2, remaining * 0.12);
      _progValue = Math.min(maxPct, _progValue + step);
      setProgress(_progValue, text || msg('publishingPost'));
    }, stepMs || 90);
  }
  function finishProgressTo100(text, holdMs) {
    return new Promise(function (resolve) {
      stopProgressTimer();
      var cur = Math.max(0, Math.min(100, _progValue || 0));
      var lbl = text || msg('publishDone');
      if (cur >= 99) {
        _progValue = 100;
        setProgress(100, lbl);
        setTimeout(resolve, holdMs || 260);
        return;
      }
      var steps = 6;
      var i = 0;
      var inc = (100 - cur) / steps;
      var t = setInterval(function () {
        i++;
        _progValue = i >= steps ? 100 : (cur + inc * i);
        setProgress(_progValue, lbl);
        if (i >= steps) {
          clearInterval(t);
          setTimeout(resolve, holdMs || 260);
        }
      }, 45);
    });
  }

  // ---------------------------------------------------------------- upload
  function getUploader() {
    if (typeof window.uploadMedia === 'function') return window.uploadMedia;
    return null;
  }

  async function uploadFile(file, folder, onProgress) {
    if (!file) throw new Error(msg('invalidFile'));
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error(msg('uploadFailed'));
    var uploader = getUploader();
    if (!uploader) throw new Error('uploadMedia unavailable');
    if (file.size > MAX_FILE_SIZE) throw new Error(msg('fileTooLarge'));
    if (!isUploadableFile(file)) throw new Error(msg('invalidFile'));
    // uploadMedia reports the real 0..100 progress for this file.
    return await new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        var err = new Error(msg('uploadFailed'));
        err.isUploadTimeout = true;
        reject(err);
      }, 120000);
      var wrap = function (pct) {
        if (typeof onProgress === 'function') {
          try { onProgress(Math.max(0, Math.min(100, Math.round(pct)))); } catch (e) { /* ignore */ }
        }
      };
      Promise.resolve(uploader(file, folder, wrap)).then(function (url) {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        resolve(url);
      }, function (err) {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        reject(err || new Error(msg('uploadFailed')));
      });
    });
  }

  async function uploadFiles(files, folder, onProgress) {
    var v = validateFiles(files);
    if (!v.ok) {
      if (v.errors.length) throw new Error(v.errors[0]);
    }
    var list = v.files;
    if (!list.length) return [];
    var total = list.length;
    var perFile = new Array(total).fill(0);
    var sum = 0;
    var results = [];
    var emit = function () {
      if (typeof onProgress !== 'function') return;
      var pct = total ? Math.round((sum / total) * 100) : 0;
      try { onProgress(pct); } catch (e) { /* ignore */ }
    };
    for (var i = 0; i < total; i++) {
      var cur = 0;
      var r = await uploadFile(list[i], folder, function (pct) {
        // record the real per-file progress reported by uploadMedia
        cur = pct;
        perFile[i] = pct;
        sum = perFile.reduce(function (a, b) { return a + b; }, 0);
        emit();
      });
      perFile[i] = cur || 100;
      sum = perFile.reduce(function (a, b) { return a + b; }, 0);
      emit();
      results.push(r);
    }
    emit();
    return results;
  }

  // ---------------------------------------------------------------- auth resolution
  async function resolveAuthUser() {
    try {
      var br = window.VYBORA_BRIDGE;
      if (br && br.state && br.state.user && br.state.user.id) return br.state.user;
    } catch (e) { /* ignore */ }
    try {
      if (window.state && window.state.user && window.state.user.id) return window.state.user;
    } catch (e) { /* ignore */ }
    try {
      if (window.curUser && window.curUser.id) return window.curUser;
      if (window.currentUser && window.currentUser.id) return window.currentUser;
    } catch (e) { /* ignore */ }
    try {
      var client = window.sb || window._vySupabase || null;
      if (client && client.auth) {
        if (typeof client.auth.getSession === 'function') {
          var sRes = await client.auth.getSession();
          var sUser = sRes && sRes.data && sRes.data.session && sRes.data.session.user;
          if (sUser && sUser.id) return sUser;
        }
        if (typeof client.auth.getUser === 'function') {
          var uRes = await client.auth.getUser();
          var gUser = uRes && uRes.data && uRes.data.user;
          if (gUser && gUser.id) return gUser;
        }
      }
    } catch (e) { /* ignore */ }
    try {
      var raw = localStorage.getItem('vybora_session');
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.access_token && parsed.user && parsed.user.id) return parsed.user;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  // ---------------------------------------------------------------- post creation
  async function createPost(payload) {
    var user = await resolveAuthUser();
    var p = Object.assign({}, payload || {});
    if (user && user.id) {
      if (!p.user_id) p.user_id = user.id;
    } else if (!p.user_id) {
      throw new Error(msg('signInFirst'));
    }
    // Preserve active Stage context when in Stage Mode; null in Personal Mode
    try {
      if (window.VYBORA_STAGE && typeof window.VYBORA_STAGE.isActingAsStage === 'function' && window.VYBORA_STAGE.isActingAsStage()) {
        if (typeof window.VYBORA_STAGE.tagComposerPayload === 'function') {
          window.VYBORA_STAGE.tagComposerPayload(p, false);
        } else {
          var activeStage = window.VYBORA_STAGE.getActive && window.VYBORA_STAGE.getActive();
          if (activeStage && activeStage.stage && activeStage.stage.id && p.stage_id === undefined) {
            p.stage_id = activeStage.stage.id;
          }
        }
      } else if (p.stage_id === undefined) {
        p.stage_id = null;
      }
    } catch (e) { /* best-effort stage tagging */ }
    var created;
    if (typeof window.vyResilientWrite === 'function') {
      created = await window.vyResilientWrite('/rest/v1/posts', 'POST', p);
    } else if (window.VYBORA_BRIDGE && typeof window.VYBORA_BRIDGE.api === 'function') {
      created = await window.VYBORA_BRIDGE.api('/rest/v1/posts', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(p) });
    } else if (typeof window.api === 'function') {
      created = await window.api('/rest/v1/posts', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(p) });
    } else {
      throw new Error('api unavailable');
    }
    var row = Array.isArray(created) ? created[0] : created;
    if (!row || !row.id) throw new Error(msg('postCreateFailed'));
    return row;
  }

  // ---------------------------------------------------------------- cleanup
  async function removeStorageObjects(paths) {
    if (!paths || !paths.length) return;
    var token = null;
    try { if (typeof window.ensureValidAccessToken === 'function') token = await window.ensureValidAccessToken(); } catch (e) { /* best-effort */ }
    var sbKey = (typeof SUPABASE_KEY !== 'undefined' ? SUPABASE_KEY : (window.SUPABASE_KEY || (window.VYBORA_BRIDGE && window.VYBORA_BRIDGE.SUPABASE_KEY) || ''));
    var sbUrl = (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : (window.SUPABASE_URL || (window.VYBORA_BRIDGE && window.VYBORA_BRIDGE.SUPABASE_URL) || ('https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co')));
    var headers = { 'apikey': sbKey };
    if (token) headers.Authorization = 'Bearer ' + token;
    var base = sbUrl + '/storage/v1/object/media/';
    for (var i = 0; i < paths.length; i++) {
      var path = paths[i];
      if (!path) continue;
      var encodedPath = String(path).split('/').map(encodeURIComponent).join('/');
      try {
        await fetch(base + encodedPath, { method: 'DELETE', headers: headers });
      } catch (e) { /* best-effort cleanup */ }
    }
  }

  // ---------------------------------------------------------------- success notification
  var _lastSuccessId = null;
  var _lastSuccessAt = 0;
  var SUCCESS_STYLE_INJECTED = false;
  function injectSuccessStyle() {
    if (SUCCESS_STYLE_INJECTED || document.getElementById('vy-publish-success-css')) return;
    SUCCESS_STYLE_INJECTED = true;
    var css = [
      '#vyPublishSuccessToast{position:fixed;top:18px;right:18px;left:18px;bottom:auto;z-index:2147483200;display:flex;justify-content:center;pointer-events:none}',
      '#vyPublishSuccessToast .vy-publish-success{max-width:min(92vw,420px);padding:14px 20px;border-radius:16px;background:linear-gradient(135deg,#7257e8,#5b3df0 45%,#e64d91);color:#fff;box-shadow:0 16px 40px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.22);font-weight:800;font-size:15px;direction:rtl;text-align:center;opacity:1;transition:opacity .25s ease}',
      '#vyPublishSuccessToast .vy-publish-success.hide{opacity:0}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'vy-publish-success-css';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function showPublishSuccess(id) {
    var now = Date.now();
    if (id !== undefined && _lastSuccessId === id) return; // prevent duplicates for one operation
    if (now - _lastSuccessAt < 1200) return; // prevent double-fire across callers
    _lastSuccessId = id;
    _lastSuccessAt = now;
    var MSG = 'تم نشر منشورك بنجاح';
    // Respect the app's translation helpers if they provide this key.
    try {
      if (typeof window.vyT === 'function') {
        var k = 'publishedSuccess';
        var v = window.vyT(k);
        if (v && v !== k) MSG = v;
      }
    } catch (e) { /* ignore */ }
    injectSuccessStyle();
    var host = document.getElementById('vyPublishSuccessToast');
    if (!host) {
      host = document.createElement('div');
      host.id = 'vyPublishSuccessToast';
      host.innerHTML = '<div class="vy-publish-success"></div>';
      document.body.appendChild(host);
    }
    var el = host.firstElementChild || host;
    el.textContent = MSG;
    el.classList.remove('hide');
    setTimeout(function () { try { if (el && el.classList) el.classList.add('hide'); } catch (e) { /* ignore */ } }, 4500);
    // Distinctive VYBORA publishing success sound, via the existing sound system.
    try {
      var S = window.VYBORA_SOUNDS;
      if (S && typeof S.play === 'function') {
        S.play('publishSuccess');
      } else if (typeof window.vySnd === 'function') {
        window.vySnd('publishSuccess');
      }
    } catch (e) { /* sound is best-effort */ }
  }

  // ---------------------------------------------------------------- public API
  var VYBORA_PUBLISH = {
    validateFiles: validateFiles,
    isUploadableFile: isUploadableFile,
    extractStoragePath: extractStoragePath,
    uploadFile: uploadFile,
    uploadFiles: uploadFiles,
    createPost: createPost,
    resolveAuthUser: resolveAuthUser,
    removeStorageObjects: removeStorageObjects,
    setProgress: setProgress,
    startSmoothProgress: startSmoothProgress,
    finishProgressTo100: finishProgressTo100,
    stopProgressTimer: stopProgressTimer,
    hideProgress: hideProgress,
    showPublishSuccess: showPublishSuccess,
    msg: msg
  };

  window.VYBORA_PUBLISH = VYBORA_PUBLISH;

  // Expose a tiny helper used by composers to read selected files safely.
  window.VYBORA_PUBLISH.getSelectedFiles = function (inputEl) {
    if (!inputEl || !inputEl.files) return [];
    return Array.prototype.slice.call(inputEl.files).filter(Boolean);
  };
})();
