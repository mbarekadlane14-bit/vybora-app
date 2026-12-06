/* VYBORA 3D — shared ultra-lightweight helper for procedural Three.js games.
   Everything (cars, tracks, balls, lighting, sounds) is generated in code:
   no external .glb / .mp3 assets. Provides:
     * Three.js loader (CDN, cached)
     * Procedural Web Audio sound effects (SFX + continuous engine)
     * "Are you sure you want to exit?" confirmation modal (Resume / Exit)
     * Progress save/resume (localStorage + vy_game_scores via postMessage)
     * Unified input: touch buttons + keyboard + gamepad
   All games in games/ load this single file. */
(() => {
  'use strict';
  const VY3D = {};

  /* ------------------------------------------------------------------ */
  /* i18n (ar / en / fr / tr)                                            */
  /* ------------------------------------------------------------------ */
  const TEXT = {
    ar: {
      exitQ: 'هل أنت متأكد أنك تريد الخروج من اللعبة؟', resume: 'استئناف', exit: 'خروج',
      resumeQ: 'متابعة اللعبة السابقة؟', resumeNote: 'لديك تقدم محفوظ (نقاطك: {s})',
      resumeGo: 'متابعة اللعبة السابقة', newGame: 'بدء لعبة جديدة',
      score: 'النقاط', level: 'المستوى', best: 'الأفضل', speed: 'السرعة', lap: 'لفة',
      pause: 'إيقاف', back: 'رجوع', go: 'انطلق', gameOver: 'انتهت اللعبة',
      again: 'العب مجدداً', loading: 'جارٍ التحميل…', engineFail: 'تعذّر تحميل محرك الرسوميات ثلاثية الأبعاد.',
      left: 'يسار', right: 'يمين', accel: 'تسريع', brake: 'فرامل', jump: 'قفز', shoot: 'تسديد',
      win: 'فزت!', lose: 'خسرت', youWin: 'أحسنت! فزت', bot: 'الروبوت', time: 'الزمن', ready: 'استعد'
    },
    en: {
      exitQ: 'Are you sure you want to exit the game?', resume: 'Resume', exit: 'Exit',
      resumeQ: 'Resume your previous game?', resumeNote: 'You have saved progress (score: {s})',
      resumeGo: 'Resume previous game', newGame: 'Start new game',
      score: 'Score', level: 'Level', best: 'Best', speed: 'Speed', lap: 'Lap',
      pause: 'Pause', back: 'Back', go: 'Go', gameOver: 'Game over',
      again: 'Play again', loading: 'Loading…', engineFail: 'Could not load the 3D graphics engine.',
      left: 'Left', right: 'Right', accel: 'Gas', brake: 'Brake', jump: 'Jump', shoot: 'Shoot',
      win: 'You win!', lose: 'You lose', youWin: 'Nice! You win', bot: 'Bot', time: 'Time', ready: 'Get ready'
    },
    fr: {
      exitQ: 'Voulez-vous vraiment quitter le jeu ?', resume: 'Reprendre', exit: 'Quitter',
      resumeQ: 'Reprendre la partie précédente ?', resumeNote: 'Progression enregistrée (score : {s})',
      resumeGo: 'Reprendre la partie', newGame: 'Nouvelle partie',
      score: 'Score', level: 'Niveau', best: 'Record', speed: 'Vitesse', lap: 'Tour',
      pause: 'Pause', back: 'Retour', go: 'Partez', gameOver: 'Partie terminée',
      again: 'Rejouer', loading: 'Chargement…', engineFail: 'Impossible de charger le moteur 3D.',
      left: 'Gauche', right: 'Droite', accel: 'Accélérer', brake: 'Freiner', jump: 'Sauter', shoot: 'Tirer',
      win: 'Gagné !', lose: 'Perdu', youWin: 'Bravo ! Vous gagnez', bot: 'Bot', time: 'Temps', ready: 'Préparez-vous'
    },
    tr: {
      exitQ: 'Oyundan çıkmak istediğinize emin misiniz?', resume: 'Devam', exit: 'Çık',
      resumeQ: 'Önceki oyuna devam?', resumeNote: 'Kayıtlı ilerlemen var (puan: {s})',
      resumeGo: 'Önceki oyuna devam', newGame: 'Yeni oyun',
      score: 'Puan', level: 'Seviye', best: 'En iyi', speed: 'Hız', lap: 'Tur',
      pause: 'Duraklat', back: 'Geri', go: 'Başla', gameOver: 'Oyun bitti',
      again: 'Tekrar oyna', loading: 'Yükleniyor…', engineFail: '3D grafik motoru yüklenemedi.',
      left: 'Sol', right: 'Sağ', accel: 'Gaz', brake: 'Fren', jump: 'Zıpla', shoot: 'At',
      win: 'Kazandın!', lose: 'Kaybettin', youWin: 'Harika! Kazandın', bot: 'Bot', time: 'Süre', ready: 'Hazır ol'
    }
  };
  function lang() {
    const r = String(document.documentElement.lang || (navigator.language || 'en')).toLowerCase().split(/[-_]/)[0];
    return ['ar', 'en', 'fr', 'tr'].includes(r) ? r : 'en';
  }
  VY3D.lang = lang;
  VY3D.t = function (k, vars) {
    let s = (TEXT[lang()] && TEXT[lang()][k]) || TEXT.en[k] || k;
    if (vars) Object.keys(vars).forEach(v => { s = s.replace(new RegExp('\\{' + v + '\\}', 'g'), vars[v]); });
    return s;
  };

  /* ------------------------------------------------------------------ */
  /* Three.js loader (CDN with fallbacks)                               */
  /* ------------------------------------------------------------------ */
  const THREE_URLS = [
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js',
    'https://unpkg.com/three@0.160.0/build/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js'
  ];
  VY3D.loadThree = function (cb) {
    if (window.THREE) return cb(window.THREE);
    let i = 0;
    (function next() {
      if (i >= THREE_URLS.length) return cb(null);
      const s = document.createElement('script');
      s.src = THREE_URLS[i++];
      s.onload = () => cb(window.THREE || null);
      s.onerror = next;
      document.head.appendChild(s);
    })();
  };

  /* ------------------------------------------------------------------ */
  /* Procedural Web Audio sound                                          */
  /* ------------------------------------------------------------------ */
  let ac = null;
  function audio() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { }
    return ac;
  }
  const TONES = {
    tap: [[660, .05]], select: [[880, .09, 1.3]], point: [[880, .14, 1.5]],
    crash: [[150, .3, .5]], win: [[660, .14, 1.4], [990, .26, 1.5]], lose: [[300, .32, .6]],
    bounce: [[300, .07, 1.4]], whistle: [[1200, .18, 1.2]]
  };
  VY3D.sfx = function (kind) {
    const a = audio(); if (!a) return;
    const now = a.currentTime;
    (TONES[kind] || TONES.tap).forEach(([f, d, m]) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = (kind === 'crash' || kind === 'lose') ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f, now);
      if (m) o.frequency.exponentialRampToValueAtTime(f * m, now + d);
      g.gain.setValueAtTime(.0001, now);
      g.gain.exponentialRampToValueAtTime(.14, now + .012);
      g.gain.exponentialRampToValueAtTime(.0001, now + d);
      o.connect(g); g.connect(a.destination); o.start(now); o.stop(now + d + .02);
    });
  };
  // Continuous engine/motor tone whose pitch follows speed (0..1).
  VY3D.engine = function () {
    const a = audio(); if (!a) return { set() { }, stop() { } };
    const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 60;
    f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.value = 0.0001;
    o.connect(f); f.connect(g); g.connect(a.destination); o.start();
    let stopped = false;
    return {
      set(speed) { try { o.frequency.setTargetAtTime(55 + Math.max(0, Math.min(1, speed)) * 230, a.currentTime, .08); g.gain.setTargetAtTime(speed > .03 ? .05 : 0, a.currentTime, .12); } catch (e) { } },
      stop() { if (stopped) return; stopped = true; try { g.gain.setTargetAtTime(0.0001, a.currentTime, .05); o.stop(a.currentTime + .25); } catch (e) { } }
    };
  };

  /* ------------------------------------------------------------------ */
  /* HUD                                                                 */
  /* ------------------------------------------------------------------ */
  VY3D.hud = function (opts) {
    const bar = document.createElement('div');
    bar.id = 'vy3dHud';
    bar.style.cssText = 'position:fixed;top:0;inset-inline:0;z-index:50;display:flex;align-items:center;gap:10px;padding:10px 12px;font-family:inherit;color:#fff;background:linear-gradient(180deg,rgba(10,12,22,.85),rgba(10,12,22,0));pointer-events:none';
    bar.innerHTML = `
      <button id="vy3dBack" title="${VY3D.t('back')}" style="pointer-events:auto;width:40px;height:40px;border:0;border-radius:13px;background:rgba(255,255,255,.14);color:#fff;font-size:20px;cursor:pointer">←</button>
      <b style="font-size:15px;text-shadow:0 1px 4px rgba(0,0,0,.6)">${opts.title || ''}</b>
      <div style="flex:1"></div>
      <div id="vy3dStats" style="display:flex;gap:10px;font-size:13px;font-weight:700;text-shadow:0 1px 4px rgba(0,0,0,.6)"></div>
      <button id="vy3dPause" title="${VY3D.t('pause')}" style="pointer-events:auto;width:40px;height:40px;border:0;border-radius:13px;background:rgba(255,255,255,.14);color:#fff;font-size:18px;cursor:pointer">⏸</button>`;
    document.body.appendChild(bar);
    bar.querySelector('#vy3dBack').onclick = () => VY3D.confirmExit(() => VY3D.quit());
    bar.querySelector('#vy3dPause').onclick = () => VY3D.confirmExit(() => { });
    return {
      node: bar,
      set(html) { const s = bar.querySelector('#vy3dStats'); if (s) s.innerHTML = html; }
    };
  };

  /* ------------------------------------------------------------------ */
  /* Exit confirmation (Resume / Exit)                                   */
  /* ------------------------------------------------------------------ */
  VY3D.confirmExit = function (onExit) {
    const old = document.getElementById('vy3dExit'); if (old) old.remove();
    const ov = document.createElement('div');
    ov.id = 'vy3dExit';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;z-index:99999;padding:18px;font-family:inherit';
    ov.innerHTML = `<div dir="${document.documentElement.dir || 'rtl'}" style="background:#141726;color:#fff;border-radius:20px;max-width:340px;width:100%;padding:22px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.55)">
      <div style="font-size:42px">⚠️</div>
      <h3 style="margin:8px 0 16px;font-size:18px">${VY3D.t('exitQ')}</h3>
      <button id="vy3dRd" style="width:100%;padding:13px;border:0;border-radius:13px;background:linear-gradient(145deg,#7257e8,#a18dff);color:#fff;font-weight:800;font-size:15px;cursor:pointer">${VY3D.t('resume')}</button>
      <button id="vy3dQ" style="width:100%;padding:13px;margin-top:9px;border:0;border-radius:13px;background:rgba(255,255,255,.12);color:#fff;font-weight:700;font-size:15px;cursor:pointer">${VY3D.t('exit')}</button></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#vy3dRd').onclick = () => ov.remove();
    ov.querySelector('#vy3dQ').onclick = () => { ov.remove(); onExit && onExit(); };
    return ov;
  };

  /* ------------------------------------------------------------------ */
  /* Resume prompt                                                       */
  /* ------------------------------------------------------------------ */
  VY3D.resumePrompt = function (opts) {
    const old = document.getElementById('vy3dResumeBox'); if (old) old.remove();
    const ov = document.createElement('div');
    ov.id = 'vy3dResumeBox';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;z-index:99998;padding:18px;font-family:inherit';
    ov.innerHTML = `<div dir="${document.documentElement.dir || 'rtl'}" style="background:#141726;color:#fff;border-radius:20px;max-width:350px;width:100%;padding:22px;text-align:center">
      <div style="font-size:42px">🎮</div>
      <h3 style="margin:8px 0 4px;font-size:18px">${VY3D.t('resumeQ')}</h3>
      <p style="opacity:.7;font-size:13px;margin:0 0 16px">${VY3D.t('resumeNote', { s: opts.score || 0 })}</p>
      <button id="vy3dRg" style="width:100%;padding:13px;border:0;border-radius:13px;background:linear-gradient(145deg,#7257e8,#a18dff);color:#fff;font-weight:800;cursor:pointer">${VY3D.t('resumeGo')}</button>
      <button id="vy3dNg" style="width:100%;padding:13px;margin-top:9px;border:0;border-radius:13px;background:rgba(255,255,255,.12);color:#fff;font-weight:700;cursor:pointer">${VY3D.t('newGame')}</button></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#vy3dRg').onclick = () => { ov.remove(); opts.onResume && opts.onResume(); };
    ov.querySelector('#vy3dNg').onclick = () => { ov.remove(); opts.onNew && opts.onNew(); };
  };

  /* ------------------------------------------------------------------ */
  /* Progress persistence                                                */
  /* ------------------------------------------------------------------ */
  const KEY = g => 'vy3d_progress_' + g;
  VY3D.save = function (g, data) { try { localStorage.setItem(KEY(g), JSON.stringify(data)); } catch (e) { } };
  VY3D.load = function (g) { try { return JSON.parse(localStorage.getItem(KEY(g)) || 'null'); } catch (e) { return null; } };
  VY3D.clear = function (g) { try { localStorage.removeItem(KEY(g)); } catch (e) { } };

  VY3D.best = function (g) {
    try { return (JSON.parse(localStorage.getItem('vybora_game_best') || '{}'))[g] || 0; } catch (e) { return 0; }
  };
  VY3D.reportScore = function (game, score) {
    try {
      const m = JSON.parse(localStorage.getItem('vybora_game_best') || '{}');
      if (score > (m[game] || 0)) { m[game] = score; localStorage.setItem('vybora_game_best', JSON.stringify(m)); }
    } catch (e) { }
    try {
      const a = JSON.parse(localStorage.getItem('vybora_arcade_scores') || '[]');
      a.push({ game, score, date: Date.now() });
      localStorage.setItem('vybora_arcade_scores', JSON.stringify(a.slice(-100)));
    } catch (e) { }
    try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'vy3d-score', game, score }, '*'); } catch (e) { }
  };

  /* ------------------------------------------------------------------ */
  /* Bridge helpers (same-origin iframe can reach the host app)          */
  /* ------------------------------------------------------------------ */
  VY3D.host = function () { try { return (window.parent && window.parent !== window) ? window.parent : null; } catch (e) { return null; } };
  VY3D.userId = function () { try { const b = window.parent.VYBORA_BRIDGE; return (b && b.state && b.state.user && b.state.user.id) || null; } catch (e) { return null; } };

  /* ------------------------------------------------------------------ */
  /* Quit (leave the game)                                               */
  /* ------------------------------------------------------------------ */
  VY3D.quit = function () {
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'vy3d-exit' }, '*');
      else window.location.href = '../index.html';
    } catch (e) { window.location.href = '../index.html'; }
  };

  /* ------------------------------------------------------------------ */
  /* Unified input (touch + keyboard + gamepad)                          */
  /* ------------------------------------------------------------------ */
  // Returns a state object: {up,down,left,right,brake,action,start} where
  // each value is a boolean, plus `axisX` (-1..1) for steering.
  VY3D.controls = function (opts) {
    opts = opts || {};
    const st = { up: false, down: false, left: false, right: false, brake: false, action: false, start: false, axisX: 0 };
    const keymap = {
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      Space: 'brake', ShiftLeft: 'brake', Enter: 'action', KeyJ: 'action'
    };
    window.addEventListener('keydown', e => { const k = keymap[e.code]; if (k) { st[k] = true; if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); } if (e.code === 'Enter') st.start = true; });
    window.addEventListener('keyup', e => { const k = keymap[e.code]; if (k) st[k] = false; });

    // On-screen touch buttons.
    if (opts.touch !== false) {
      const pad = document.createElement('div');
      pad.id = 'vy3dTouch';
      pad.style.cssText = 'position:fixed;bottom:16px;inset-inline:12px;z-index:45;display:flex;justify-content:space-between;align-items:flex-end;pointer-events:none;font-family:inherit';
      const mk = (label, key, extra) => `<button data-k="${key}" style="pointer-events:auto;min-width:${extra||64}px;height:64px;margin:4px;border:0;border-radius:18px;background:rgba(255,255,255,.16);color:#fff;font-size:22px;font-weight:800;backdrop-filter:blur(6px);cursor:pointer">${label}</button>`;
      pad.innerHTML =
        `<div>${mk('◀', 'left')}${mk('▶', 'right')}</div>` +
        `<div>${mk('⏹', 'brake')}${mk('▲', 'up', 76)}</div>`;
      document.body.appendChild(pad);
      pad.querySelectorAll('button').forEach(b => {
        const k = b.dataset.k;
        const on = e => { e.preventDefault(); st[k] = true; };
        const off = e => { e.preventDefault(); st[k] = false; };
        b.addEventListener('touchstart', on, { passive: false });
        b.addEventListener('touchend', off, { passive: false });
        b.addEventListener('touchcancel', off, { passive: false });
        b.addEventListener('mousedown', on);
        b.addEventListener('mouseup', off);
        b.addEventListener('mouseleave', off);
      });
    }

    // Gamepad polling.
    st.pollPad = function () {
      try {
        const gp = (navigator.getGamepads && navigator.getGamepads()[0]) || null;
        if (!gp) return;
        const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
        if (ax > .25) st.right = true; else if (ax < -.25) st.left = true;
        if (ay < -.25) st.up = true; else if (ay > .25) st.brake = true;
        if (gp.buttons[0] && gp.buttons[0].pressed) st.up = true;
        if (gp.buttons[7] && gp.buttons[7].pressed) st.up = true;
        if (gp.buttons[6] && gp.buttons[6].pressed) st.brake = true;
        if (gp.buttons[9] && gp.buttons[9].pressed) st.start = true;
      } catch (e) { }
    };
    return st;
  };

  /* ------------------------------------------------------------------ */
  /* Small 3D helpers                                                    */
  /* ------------------------------------------------------------------ */
  VY3D.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  VY3D.rand = (a, b) => a + Math.random() * (b - a);

  // Build a stylised low-poly car from primitives (no external model).
  VY3D.buildCar = function (THREE, color, opts) {
    opts = opts || {};
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: color, metalness: .5, roughness: .35 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14161f, metalness: .2, roughness: .7 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4ff, metalness: .9, roughness: .1, transparent: true, opacity: .7 });

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, .55, 4.1), body); lower.position.y = .55; g.add(lower);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, .55, 2.1), body); cabin.position.set(0, 1.02, -.15); g.add(cabin);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.5, .45, .1), glass); wind.position.set(0, 1.05, .92); g.add(wind);
    const rear = new THREE.Mesh(new THREE.BoxGeometry(1.5, .45, .1), glass); rear.position.set(0, 1.05, -1.22); g.add(rear);
    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(.42, .42, .34, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0c0d12, roughness: .9 });
    [[-.95, 1.35], [.95, 1.35], [-.95, -1.35], [.95, -1.35]].forEach(([x, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat); w.position.set(x, .42, z); g.add(w);
    });
    // Headlights
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xfff0b0, emissiveIntensity: .9 });
    [[-.6, 2.05], [.6, 2.05]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.35, .22, .12), lightMat); l.position.set(x, .62, z); g.add(l); });
    if (opts.headlight) {
      const spot = new THREE.SpotLight(0xfff6d5, 1.2, 60, .5, .5, 1.4); spot.position.set(0, .8, 2); spot.target.position.set(0, 0, 12);
      g.add(spot); g.add(spot.target);
    }
    return g;
  };

  VY3D.blob = function (THREE, r, color) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 18), new THREE.MeshStandardMaterial({ color: color, roughness: .45, metalness: .1 }));
    return m;
  };

  window.VY3D = VY3D;
})();
