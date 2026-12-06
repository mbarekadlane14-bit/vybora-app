/* VYBORA Games Hub — STEP 4
   Polished single-player arcade + multiplayer (AI Bot OR Friend rooms synced via Supabase).
   Strictly NO gambling / betting games.
   Single Player : Piano Tiles, Fruit Slice, Car Racing, Runner Adventure, Match Puzzle, Bubble Shooter.
   Multiplayer   : XO, Ludo, Connect Four, Chess, Dominoes, Trivia Quiz, Draw & Guess (Bot | Friend room | 2 players). */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const lang = () => {
    const r = String(document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
    return ['ar', 'en', 'fr', 'tr'].includes(r) ? r : 'en';
  };
  const tr = (a, e, f, t) => { const l = lang(); if (l === 'ar') return a; if (l === 'fr') return f || e; if (l === 'tr') return t || e; return e; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => { const b = window.VYBORA_BRIDGE; return (b && b.state && b.state.user && b.state.user.id) || null; };
  const api = (p, o) => window.VYBORA_BRIDGE.api(p, o);
  const toast = m => { try { window.VYBORA_BRIDGE.toast(m); } catch { } };
  const clone = o => JSON.parse(JSON.stringify(o));

  let timers = [];
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const every = (fn, ms) => { const id = setInterval(fn, ms); timers.push(id); return id; };
  function clearTimers() { timers.forEach(id => { clearTimeout(id); clearInterval(id); }); timers = []; }

  /* ------------------------------------------------------------------ */
  /* Sound effects                                                      */
  /* ------------------------------------------------------------------ */
  let soundOn = true, ac = null;
  function sfx(kind = 'tap') {
    if (!soundOn) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const now = ac.currentTime;
      const T = {
        tap: [[520, .045]], score: [[760, .12, 1.45]], bad: [[180, .18, .7]], start: [[620, .1, 1.1]],
        win: [[880, .22, 1.4]], roll: [[300, .05], [420, .05], [620, .09]], move: [[660, .06]], correct: [[880, .18, 1.4]], wrong: [[220, .16, .7]]
      }[kind] || [[520, .045]];
      T.forEach(([f, d, mul]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = (kind === 'bad' || kind === 'wrong') ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(f, now);
        if (mul) o.frequency.exponentialRampToValueAtTime(f * mul, now + d);
        g.gain.setValueAtTime(.0001, now);
        g.gain.exponentialRampToValueAtTime(.12, now + .012);
        g.gain.exponentialRampToValueAtTime(.0001, now + d);
        o.connect(g); g.connect(ac.destination); o.start(now); o.stop(now + d + .02);
      });
    } catch { }
  }

  /* ------------------------------------------------------------------ */
  /* High scores (local best + history)                                 */
  /* ------------------------------------------------------------------ */
  const HS_KEY = 'vybora_game_best';
  function bestOf(k) { try { return (JSON.parse(localStorage.getItem(HS_KEY) || '{}'))[k] || 0; } catch { return 0; } }
  function saveBest(k, v) { try { const m = JSON.parse(localStorage.getItem(HS_KEY) || '{}'); if (v > (m[k] || 0)) { m[k] = v; localStorage.setItem(HS_KEY, JSON.stringify(m)); } return m[k]; } catch { return v; } }
  function recordScore(key, n) {
    sfx('score');
    try { const a = JSON.parse(localStorage.getItem('vybora_arcade_scores') || '[]'); a.push({ game: key, score: n, date: Date.now() }); localStorage.setItem('vybora_arcade_scores', JSON.stringify(a.slice(-100))); } catch { }
    if (uid()) { try { api('/rest/v1/vy_game_scores', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: uid(), game_key: key, score: n }) }).catch(() => { }); } catch { } }
  }

  /* ------------------------------------------------------------------ */
  /* Difficulty                                                         */
  /* ------------------------------------------------------------------ */
  const DIFFS = {
    easy: { mul: .78 }, normal: { mul: 1 }, hard: { mul: 1.4 }
  };
  let difficulty = (() => { try { return localStorage.getItem('vybora_game_diff') || 'normal'; } catch { return 'normal'; } })();
  const diffLabel = k => tr({ easy: 'سهل', normal: 'عادي', hard: 'صعب' }[k], { easy: 'Easy', normal: 'Normal', hard: 'Hard' }[k], { easy: 'Facile', normal: 'Normal', hard: 'Difficile' }[k], { easy: 'Kolay', normal: 'Normal', hard: 'Zor' }[k]);
  function diffBar() {
    return `<div class="vxg-diff">${['easy', 'normal', 'hard'].map(k => `<button class="btn ${difficulty === k ? '' : 'secondary'}" data-diff="${k}">${esc(diffLabel(k))}</button>`).join('')}</div>`;
  }
  function wireDiff(root) { root.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => { difficulty = b.dataset.diff; try { localStorage.setItem('vybora_game_diff', difficulty); } catch { } root.querySelectorAll('[data-diff]').forEach(x => x.classList.toggle('secondary', x !== b)); sfx('tap'); }); }
  const dMul = () => (DIFFS[difficulty] || DIFFS.normal).mul;

  /* ------------------------------------------------------------------ */
  /* Styles                                                             */
  /* ------------------------------------------------------------------ */
  function installStyles() {
    if ($('vxgStyles')) return;
    const st = document.createElement('style'); st.id = 'vxgStyles'; st.textContent = `
    #vxgFullscreen{position:fixed;inset:0;z-index:99999;background:radial-gradient(ellipse at top,#263b70 0%,#111827 56%,#080d18 100%);color:#fff;display:flex;flex-direction:column;overflow:hidden;padding:clamp(10px,2vw,24px);padding-top:env(safe-area-inset-top,12px);padding-bottom:env(safe-area-inset-bottom,12px)}
    #vxgFullscreen .vxg-head{display:flex;align-items:center;gap:12px;min-height:52px;border-bottom:1px solid #ffffff26;padding-bottom:10px;margin-bottom:12px}
    #vxgFullscreen .vxg-head h3{flex:1;text-align:center;margin:0;font-size:clamp(18px,3vw,26px)}
    #vxgFullscreen .vxg-head button,#vxgFullscreen .vxg-sound{border:1px solid #ffffff38;background:#ffffff16;color:#fff;border-radius:14px;padding:10px 14px;font-weight:800}
    #vxgFullscreen .vxg-game-content{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;overflow:auto;width:100%}
    #vxgFullscreen .vxg-stats{width:min(900px,100%);display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 16px;border-radius:16px;background:#ffffff16;color:#fff;flex-wrap:wrap}
    #vxgFullscreen .vxg-stats b{font-size:clamp(22px,5vw,36px);color:#ffe082}
    #vxgFullscreen button{cursor:pointer;touch-action:manipulation}
    #vxgFullscreen .btn{border:0;border-radius:16px;padding:12px 22px;background:linear-gradient(135deg,#7c5cff,#13b8a6);color:white;font-weight:900;font-size:16px}
    #vxgFullscreen .btn.secondary{background:#ffffff18;color:#fff;border:1px solid #ffffff38}
    #vxgFullscreen .btn.danger{background:linear-gradient(135deg,#ef4444,#b91c1c)}
    .vxg-diff{display:flex;gap:8px}
    .vxg-modes{display:grid;gap:12px;width:min(560px,94vw)}
    .vxg-mode{display:flex;align-items:center;gap:14px;padding:16px;border-radius:18px;background:#ffffff14;border:1px solid #ffffff2e;color:#fff;font-weight:900;font-size:17px;text-align:start}
    .vxg-mode:hover{background:#ffffff22}
    .vxg-mode span.i{font-size:30px}
    .vxg-room{width:min(560px,94vw);display:grid;gap:12px;padding:18px;border-radius:20px;background:#ffffff14;border:1px solid #ffffff2e;text-align:center}
    .vxg-room .code{font-size:clamp(30px,9vw,52px);font-weight:900;letter-spacing:6px;color:#ffe082}
    .vxg-room .link{font-size:12px;word-break:break-all;color:#cbd5e1}
    .vxg-room-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
    #vxgFullscreen .vxg-piano{width:min(620px,94vw);height:min(62vh,600px);min-height:260px;background:#dbeafe;border:8px solid #fff;border-radius:20px;position:relative;overflow:hidden;display:flex}
    #vxgFullscreen .vxg-lane{flex:1;border-inline-end:2px solid #94a3b8;background:#f8fafc}
    #vxgFullscreen .vxg-tile{position:absolute;width:25%;height:80px;background:linear-gradient(#1e293b,#020617);border:2px solid #64748b;border-radius:0 0 10px 10px;z-index:2}
    #vxgFullscreen .vxg-fruitfield,#vxgFullscreen .vxg-race{width:min(680px,94vw);height:min(62vh,600px);min-height:260px;position:relative;overflow:hidden;border:2px solid #ffffff45;border-radius:24px;background:linear-gradient(180deg,#0ea5e955,#312e8155),repeating-linear-gradient(0deg,#ffffff0a 0 2px,transparent 2px 44px)}
    #vxgFullscreen .vxg-fruit{position:absolute;font-size:clamp(30px,6vw,54px);background:transparent;border:0}
    #vxgFullscreen .vxg-player{position:absolute;bottom:8%;font-size:44px;left:50%;transform:translateX(-50%);z-index:2;transition:left .18s}
    #vxgFullscreen .vxg-player.jump{bottom:24%}
    #vxgFullscreen .vxg-obstacle{position:absolute;font-size:34px}
    #vxgFullscreen .vxg-match{width:min(620px,94vw);display:grid;grid-template-columns:repeat(8,1fr);gap:5px}
    #vxgFullscreen .vxg-match button{aspect-ratio:1;border:0;border-radius:12px;background:#ffffff20;font-size:clamp(16px,4vw,30px)}
    #vxgFullscreen .vxg-match button.sel{outline:3px solid #ffe082}
    #vxgFullscreen .vxg-bubbles{width:min(620px,94vw);display:grid;grid-template-columns:repeat(9,1fr);gap:5px;padding:12px;border-radius:22px;background:#ffffff14}
    #vxgFullscreen .vxg-bubbles button{aspect-ratio:1;border:0;border-radius:50%;background:#ffffff15;font-size:clamp(13px,3vw,24px)}
    #vxgFullscreen .vxg-tictac{display:grid;grid-template-columns:repeat(3,min(24vw,120px));gap:9px}
    #vxgFullscreen .vxg-tictac button{aspect-ratio:1;border:0;border-radius:18px;background:#ffffff20;color:#fff;font-size:clamp(38px,10vw,72px);font-weight:900}
    #vxgFullscreen .vxg-tictac button.x{color:#7dd3fc}#vxgFullscreen .vxg-tictac button.o{color:#fca5a5}
    #vxgFullscreen .vxg-c4{display:grid;grid-template-columns:repeat(7,min(12vw,60px));gap:5px;background:#2563eb;padding:12px;border-radius:18px}
    #vxgFullscreen .vxg-c4 button{aspect-ratio:1;border:0;border-radius:50%;background:#dbeafe}
    #vxgFullscreen .vxg-c4 .p1{background:#ef4444}#vxgFullscreen .vxg-c4 .p2{background:#facc15}
    #vxgFullscreen .vxg-chess{display:grid;grid-template-columns:repeat(8,min(11vw,58px));gap:2px;background:#0f172a;padding:8px;border-radius:14px}
    #vxgFullscreen .vxg-chess button{aspect-ratio:1;border:0;font-size:clamp(18px,5vw,32px);line-height:1;background:#f1f5f9;color:#111}
    #vxgFullscreen .vxg-chess button.dark{background:#475569;color:#fff}
    #vxgFullscreen .vxg-chess button.sel{outline:3px solid #22d3ee}
    #vxgFullscreen .vxg-domino-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:min(680px,94vw)}
    #vxgFullscreen .vxg-domino{display:inline-flex;align-items:center;padding:8px 12px;border-radius:12px;background:#fff;color:#111;font-weight:900;font-size:20px}
    #vxgFullscreen button.vxg-domino{border:2px solid #cbd5e1}
    #vxgFullscreen .vxg-answers{display:grid;gap:10px;width:min(560px,94vw)}
    #vxgFullscreen .vxg-answers button{padding:14px;border-radius:14px;border:0;background:#ffffff1c;color:#fff;font-weight:800;font-size:16px}
    #vxgFullscreen .vxg-canvas{width:min(600px,94vw);background:#fff;border-radius:16px;touch-action:none}
    #vxgFullscreen .vxg-ludo{display:grid;gap:10px;width:min(560px,94vw)}
    #vxgFullscreen .ld-track{display:flex;gap:6px;flex-wrap:wrap;background:#ffffff12;padding:12px;border-radius:16px;justify-content:center}
    #vxgFullscreen .ld-cell{width:clamp(24px,6vw,34px);height:clamp(24px,6vw,34px);border-radius:8px;background:#ffffff1c;display:grid;place-items:center;font-size:15px}
    #vxgFullscreen .ld-cell.home{background:#f59e0b33}
    #vxgFullscreen .ld-cell.goal{background:#22c55e33}
    #vxgFullscreen .vxg-dice{font-size:44px}
    #vxgFullscreen .vxg-best{color:#ffe082;font-weight:900}
    `;
    document.head.append(st);
  }

  /* ------------------------------------------------------------------ */
  /* Fullscreen shell                                                   */
  /* ------------------------------------------------------------------ */
  let overlay = null;
  function openGame(title, bodyHTML) {
    installStyles();
    closeGame();
    overlay = document.createElement('section');
    overlay.id = 'vxgFullscreen'; overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `<div class="vxg-head"><button class="btn secondary" id="vxgBack">${esc(tr('← عودة للألعاب', '← Back to games', '← Retour aux jeux', '← Oyunlara dön'))}</button><h3>${title}</h3><button class="vxg-sound" id="vxgSound" aria-label="Sound">${soundOn ? '🔊' : '🔇'}</button></div><div class="vxg-game-content" id="vxgBoard">${bodyHTML}</div>`;
    document.body.append(overlay);
    document.body.style.overflow = 'hidden';
    $('vxgBack').onclick = () => showHome();
    $('vxgSound').onclick = () => { soundOn = !soundOn; $('vxgSound').textContent = soundOn ? '🔊' : '🔇'; if (soundOn) sfx('start'); };
    return $('vxgBoard');
  }
  function closeGame() { clearTimers(); rtClose(); if (overlay) { overlay.remove(); overlay = null; } document.body.style.overflow = ''; }
  function showHome() {
    closeGame();
    const stage = $('vxGameStage');
    if (stage) stage.innerHTML = `<div class="empty">${esc(tr('اختر لعبة من القائمة أعلاه', 'Choose a game above', 'Choisissez un jeu ci-dessus', 'Yukarıdan bir oyun seçin'))}</div>`;
  }

  /* ================================================================== */
  /* SINGLE PLAYER                                                      */
  /* ================================================================== */
  function piano() {
    const el = openGame('Piano Tiles', `<div class="vxg-stats"><b id="pgScore">0</b><span id="pgState">${esc(tr('اضغط البلاطات السوداء', 'Tap the black tiles', 'Touchez les touches noires', 'Siyah karelere dokun'))}</span><span class="vxg-best" id="pgBest">🏆 ${bestOf('piano')}</span></div>${diffBar()}<div class="vxg-piano" id="pgBoard"><div class="vxg-lane"></div><div class="vxg-lane"></div><div class="vxg-lane"></div><div class="vxg-lane"></div></div><button class="btn" id="pgStart">${esc(tr('ابدأ', 'Start', 'Démarrer', 'Başlat'))}</button>`);
    wireDiff(el);
    let points = 0, active = false, rows = [], tick = null, speed = 650;
    const board = $('pgBoard');
    function add() { const lane = Math.floor(Math.random() * 4), tile = document.createElement('button'); tile.className = 'vxg-tile'; tile.style.left = `${lane * 25}%`; tile.style.top = '-74px'; tile.onclick = () => { if (!active || tile.dataset.hit) return; tile.dataset.hit = '1'; sfx('tap'); tile.remove(); points++; $('pgScore').textContent = points; if (points % 8 === 0) { speed = Math.max(240, speed - 38); restart(); } }; board.append(tile); rows.push(tile); }
    function restart() { if (tick) clearInterval(tick); tick = every(step, speed); }
    function step() { rows = rows.filter(t => t.isConnected); rows.forEach(t => t.style.top = (parseFloat(t.style.top) + 18 * dMul()) + 'px'); if (rows.some(t => parseFloat(t.style.top) > board.clientHeight - 20)) { end(); return; } if (Math.random() < .9) add(); }
    function end() { active = false; if (tick) { clearInterval(tick); tick = null; } $('pgState').textContent = tr('انتهت اللعبة', 'Game over', 'Partie terminée', 'Oyun bitti'); saveBest('piano', points); $('pgBest').textContent = '🏆 ' + bestOf('piano'); recordScore('piano', points); $('pgStart').textContent = tr('إعادة اللعب', 'Play again', 'Rejouer', 'Tekrar oyna'); }
    $('pgStart').onclick = () => { sfx('start'); board.querySelectorAll('.vxg-tile').forEach(x => x.remove()); rows = []; points = 0; speed = 650 / dMul(); active = true; $('pgScore').textContent = '0'; $('pgState').textContent = tr('لا تفوّت أي بلاطة', 'Do not miss a tile', 'Ne manquez aucune touche', 'Hiçbir kareyi kaçırma'); $('pgStart').textContent = tr('إعادة', 'Restart', 'Recommencer', 'Yeniden'); add(); restart(); };
  }

  function fruit() {
    const el = openGame(tr('تقطيع الفواكه', 'Fruit Slice', 'Tranche-Fruits', 'Meyve Kesme'), `<div class="vxg-stats"><b id="frScore">0</b><span id="frLives">❤️❤️❤️</span><span class="vxg-best" id="frBest">🏆 ${bestOf('fruit')}</span></div>${diffBar()}<div class="vxg-fruitfield" id="frField"><span>${esc(tr('اضغط على الفواكه قبل سقوطها', 'Tap fruits before they fall', 'Touchez les fruits avant qu’ils ne tombent', 'Meyvelere düşmeden dokun'))}</span></div><button class="btn" id="frStart">${esc(tr('ابدأ', 'Start', 'Démarrer', 'Başlat'))}</button>`);
    wireDiff(el);
    let points = 0, lives = 3, active = false, tick = null, items = [];
    const field = $('frField');
    function end() { active = false; if (tick) { clearInterval(tick); tick = null; } $('frLives').textContent = tr('انتهت اللعبة', 'Game over', 'Partie terminée', 'Oyun bitti'); saveBest('fruit', points); $('frBest').textContent = '🏆 ' + bestOf('fruit'); recordScore('fruit', points); $('frStart').textContent = tr('إعادة اللعب', 'Play again', 'Rejouer', 'Tekrar oyna'); }
    $('frStart').onclick = () => { sfx('start'); if (tick) clearInterval(tick); items.forEach(x => x.el.remove()); items = []; points = 0; lives = 3; active = true; $('frScore').textContent = '0'; $('frLives').textContent = '❤️❤️❤️'; $('frStart').textContent = tr('إعادة', 'Restart', 'Recommencer', 'Yeniden'); tick = every(() => { if (Math.random() < .65) { const el2 = document.createElement('button'); el2.className = 'vxg-fruit'; el2.textContent = ['🍉', '🍊', '🍎', '🍓', '🍍', '🥝'][Math.floor(Math.random() * 6)]; el2.style.left = (5 + Math.random() * 85) + '%'; el2.style.top = '0%'; field.append(el2); const item = { el: el2, y: 0 }; items.push(item); el2.onclick = () => { if (!active) return; sfx('tap'); points++; $('frScore').textContent = points; el2.remove(); items = items.filter(i => i !== item); }; } items.forEach(i => { i.y += 4.5 * dMul(); i.el.style.top = i.y + '%'; if (i.y > 90) { i.el.remove(); items = items.filter(x => x !== i); lives--; sfx('bad'); $('frLives').textContent = '❤️'.repeat(Math.max(0, lives)); if (lives <= 0) end(); } }); }, 100); };
  }

  function racer(runner) {
    const title = runner ? tr('الجري والمغامرات', 'Runner Adventure', 'Course d’aventure', 'Koşu Macerası') : tr('سباق السيارات', 'Car Racing', 'Course auto', 'Araba Yarışı');
    const el = openGame(title, `<div class="vxg-stats"><b id="raScore">0</b><span id="raMsg">${esc(tr('تجنب العوائق', 'Avoid obstacles', 'Évitez les obstacles', 'Engellerden kaç'))}</span><span class="vxg-best" id="raBest">🏆 ${bestOf(runner ? 'runner' : 'racing')}</span></div>${diffBar()}<div class="vxg-race" id="raField"><div class="vxg-player" id="raPlayer">${runner ? '🏃' : '🚗'}</div></div><div class="vxg-room-actions"><button class="btn secondary" data-l="-1">◀</button><button class="btn secondary" data-l="1">▶</button><button class="btn" id="raJump">${esc(tr('قفز', 'Jump', 'Sauter', 'Zıpla'))}</button></div><button class="btn" id="raStart">${esc(tr('ابدأ', 'Start', 'Démarrer', 'Başlat'))}</button>`);
    wireDiff(el);
    let lane = 1, pts = 0, active = false, obs = [], tick = null; const f = $('raField'), p = $('raPlayer');
    const key = runner ? 'runner' : 'racing';
    function move(d) { lane = Math.max(0, Math.min(2, lane + d)); p.style.left = (lane * 33 + 17) + '%'; }
    function end() { active = false; if (tick) { clearInterval(tick); tick = null; } $('raMsg').textContent = tr('انتهت اللعبة', 'Game over', 'Partie terminée', 'Oyun bitti'); saveBest(key, pts); $('raBest').textContent = '🏆 ' + bestOf(key); recordScore(key, pts); $('raStart').textContent = tr('إعادة اللعب', 'Play again', 'Rejouer', 'Tekrar oyna'); }
    el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { sfx('tap'); move(+b.dataset.l); });
    $('raJump').onclick = () => { sfx('tap'); p.classList.add('jump'); later(() => p.classList.remove('jump'), 460); };
    $('raStart').onclick = () => { sfx('start'); if (tick) clearInterval(tick); obs.forEach(o => o.remove()); obs = []; lane = 1; pts = 0; active = true; p.style.left = '50%'; $('raScore').textContent = '0'; $('raMsg').textContent = tr('انطلق!', 'Go!', 'C’est parti !', 'Başla!'); tick = every(() => { if (Math.random() < .08 * dMul()) { const o = document.createElement('div'); o.className = 'vxg-obstacle'; o.textContent = runner ? '🪨' : '🚙'; o.style.left = (Math.floor(Math.random() * 3) * 33 + 17) + '%'; o.style.top = '-35px'; f.append(o); obs.push(o); } obs.forEach(o => { const y = parseFloat(o.style.top) + 7 * dMul(); o.style.top = y + 'px'; if (y > f.clientHeight - 65 && y < f.clientHeight - 5 && Math.abs(parseFloat(o.style.left) - parseFloat(p.style.left)) < 10 && !p.classList.contains('jump')) { sfx('bad'); end(); } if (y > f.clientHeight + 30) { o.remove(); obs = obs.filter(x => x !== o); pts++; $('raScore').textContent = pts; } }); }, 120); };
  }

  function match3() {
    const el = openGame(tr('المطابقة والألغاز', 'Match Puzzle', 'Puzzle Match-3', 'Eşleştirme Bulmacası'), `<div class="vxg-stats"><b id="m3Score">0</b><span>${esc(tr('بدّل قطعتين لتكوين 3 متشابهة', 'Swap two tiles to match 3', 'Échangez deux cases pour en aligner 3', '3’lü eşleşmek için iki taşı değiştir'))}</span><span class="vxg-best" id="m3Best">🏆 ${bestOf('match3')}</span></div><div class="vxg-match" id="m3Board"></div>`);
    const colors = ['🍇', '🍋', '🍒', '🍏', '🍊', '💎']; let board = Array.from({ length: 64 }, () => colors[Math.floor(Math.random() * colors.length)]), selected = -1, pts = 0; const elB = $('m3Board');
    function draw() { elB.innerHTML = board.map((x, i) => `<button data-i="${i}" class="${selected === i ? 'sel' : ''}">${x}</button>`).join(''); elB.querySelectorAll('[data-i]').forEach(b => b.onclick = () => tap(+b.dataset.i)); }
    function tap(i) { if (selected < 0) { selected = i; sfx('tap'); draw(); return; } const a = selected; selected = -1; if (Math.abs(a - i) === 1 || Math.abs(a - i) === 8) { [board[a], board[i]] = [board[i], board[a]]; const hit = new Set(); for (let r = 0; r < 8; r++)for (let c = 0; c < 8; c++) { const k = r * 8 + c; if (c < 6 && board[k] === board[k + 1] && board[k] === board[k + 2]) { hit.add(k); hit.add(k + 1); hit.add(k + 2); } if (r < 6 && board[k] === board[k + 8] && board[k] === board[k + 16]) { hit.add(k); hit.add(k + 8); hit.add(k + 16); } } if (hit.size) { sfx('score'); pts += hit.size * 10; hit.forEach(k => board[k] = colors[Math.floor(Math.random() * colors.length)]); $('m3Score').textContent = pts; saveBest('match3', pts); $('m3Best').textContent = '🏆 ' + bestOf('match3'); } else { sfx('bad'); [board[a], board[i]] = [board[i], board[a]]; } } draw(); }
    draw();
  }

  function bubble() {
    const el = openGame('Bubble Shooter', `<div class="vxg-stats"><b id="buScore">0</b><span>${esc(tr('اختر فقاعة لإطلاقها', 'Tap a color to shoot bubbles', 'Choisissez une couleur pour tirer', 'Aynı renge atmak için bir balon seç'))}</span><span class="vxg-best" id="buBest">🏆 ${bestOf('bubble')}</span></div><div class="vxg-bubbles" id="buBoard"></div><div class="vxg-room-actions" id="buPick"></div>`);
    const colors = ['🔴', '🟡', '🔵', '🟢', '🟣']; let cells = Array.from({ length: 45 }, () => Math.random() < .58 ? colors[Math.floor(Math.random() * 5)] : ''), pts = 0; const b = $('buBoard'), pick = $('buPick');
    function draw() { b.innerHTML = cells.map((c, i) => `<button data-i="${i}" class="${c ? '' : 'empty'}">${c}</button>`).join(''); pick.innerHTML = colors.map(c => `<button class="btn secondary" data-c="${c}">${c}</button>`).join(''); pick.querySelectorAll('[data-c]').forEach(x => x.onclick = () => shoot(x.dataset.c)); }
    function shoot(chosen) { let i = cells.findIndex(x => x === chosen); if (i < 0) { chosen = colors[Math.floor(Math.random() * 5)]; return; } const queue = [i], seen = new Set([i]); while (queue.length) { const k = queue.shift(), r = Math.floor(k / 9), c = k % 9; [k - 9, k + 9, c > 0 ? k - 1 : -1, c < 8 ? k + 1 : -1].forEach(n => { if (n >= 0 && n < 45 && !seen.has(n) && cells[n] === chosen) { seen.add(n); queue.push(n); } }); } if (seen.size >= 3) { sfx('score'); seen.forEach(k => cells[k] = ''); pts += seen.size * 10; $('buScore').textContent = pts; saveBest('bubble', pts); $('buBest').textContent = '🏆 ' + bestOf('bubble'); } else { sfx('bad'); const j = cells.findIndex(x => !x); if (j >= 0) cells[j] = chosen; } draw(); }
    b.onclick = e => { const x = e.target.closest('[data-i]'); if (x) shoot(colors[Math.floor(Math.random() * 5)]); }; draw();
  }

  /* ================================================================== */
  /* MULTIPLAYER — shared helpers                                       */
  /* ================================================================== */
  const OTHER = r => r === 'host' ? 'guest' : 'host';
  const roleName = role => role === 'host' ? tr('اللاعب 1', 'Player 1', 'Joueur 1', 'Oyuncu 1') : tr('اللاعب 2', 'Player 2', 'Joueur 2', 'Oyuncu 2');

  function genCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  const inviteLink = code => `${location.origin}${location.pathname}?room=${code}`;

  async function roomCreate(gameKey, state, title) {
    const code = genCode();
    const rows = await api('/rest/v1/vy_game_rooms', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ code, game_key: gameKey, host_id: uid(), status: 'waiting', state }) });
    return rows && rows[0];
  }
  async function roomGet(id) { const rows = await api(`/rest/v1/vy_game_rooms?id=eq.${encodeURIComponent(id)}&select=*&limit=1`); return rows[0] || null; }
  async function roomPatch(id, patch) { return api(`/rest/v1/vy_game_rooms?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) }); }
  async function roomJoinByCode(code) {
    const rows = await api(`/rest/v1/vy_game_rooms?code=eq.${encodeURIComponent(code)}&select=*&limit=1`);
    const r = rows[0];
    if (!r) throw new Error(tr('لم يتم العثور على الغرفة', 'Room not found', 'Salle introuvable', 'Oda bulunamadı'));
    if (r.host_id === uid()) return r;
    await roomPatch(r.id, { guest_id: uid(), status: 'playing' });
    return Object.assign({}, r, { guest_id: uid(), status: 'playing' });
  }

  function copyText(txt) { try { navigator.clipboard.writeText(txt); return true; } catch { try { const t = document.createElement('textarea'); t.value = txt; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); return true; } catch { return false; } } }
  function shareInvite(code, title) {
    const link = inviteLink(code);
    if (navigator.share) { navigator.share({ title: 'VYBORA ' + title, text: title, url: link }).catch(() => { }); }
    else { copyText(link); toast(tr('تم نسخ رابط الدعوة', 'Invite link copied', 'Lien d’invitation copié', 'Davet bağlantısı kopyalandı')); }
  }

  /* ---- Supabase Realtime (postgres_changes) with polling fallback ---- */
  let rtSockets = [];
  function rtClose() { rtSockets.forEach(s => { try { if (s.hb) clearInterval(s.hb); s.ws.close(); } catch { } }); rtSockets = []; }
  function rtEndpoint() {
    const b = window.VYBORA_BRIDGE || {};
    const base = b.supabaseUrl || ('https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co');
    const key = b.supabaseKey || '';
    return base.replace(/^https/i, 'wss') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(key) + '&vsn=1.0.0';
  }
  function rtSubscribe(roomId, onRecord) {
    let ws;
    try { ws = new WebSocket(rtEndpoint()); } catch { return; }
    const token = (() => { try { return window.VYBORA_BRIDGE.state.session.access_token; } catch { return null; } })();
    const topic = 'realtime:room-' + roomId;
    let ref = 0; const socket = { ws, hb: null }; rtSockets.push(socket);
    ws.onopen = () => {
      try { ws.send(JSON.stringify({ topic, event: 'phx_join', payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: 'vy_game_rooms', filter: 'id=eq.' + roomId }] }, access_token: token }, ref: String(++ref) })); } catch { }
      socket.hb = setInterval(() => { try { ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++ref) })); } catch { } }, 25000);
    };
    ws.onmessage = ev => {
      try { const m = JSON.parse(ev.data); if (m.event === 'postgres_changes' && m.payload && m.payload.data && m.payload.data.record) onRecord(m.payload.data.record); } catch { }
    };
    ws.onclose = () => { if (socket.hb) clearInterval(socket.hb); };
    ws.onerror = () => { try { ws.close(); } catch { } };
  }

  /* ------------------------------------------------------------------ */
  /* Bot / Local / Room runners                                         */
  /* ------------------------------------------------------------------ */
  function localRunner(game, mode) {
    const el = openGame(game.title, `<div class="vxg-stats" id="vxgTop"></div><div id="vxgBoard"></div>${diffBar()}<button class="btn secondary" id="vxgRestart">${esc(tr('إعادة اللعب', 'Restart', 'Rejouer', 'Yeniden'))}</button>`);
    wireDiff(el);
    let state = game.init();
    function draw() { const box = $('vxgBoard'); if (!box) return; game.view(state, mode === 'bot' ? 'host' : 'local', box, act); }
    function botTurn() { if (mode !== 'bot') return; if (game.over(state)) return; if (game.actorOf(state) !== 'guest') return; later(() => { const a = game.bot(state); if (a) { state = game.apply(state, a, 'guest'); sfx('tap'); draw(); botTurn(); } }, 430); }
    function act(action) { const actor = game.actorOf(state); if (!actor) return; if (mode === 'bot' && actor !== 'host') return; state = game.apply(state, action, actor); if (game.over(state)) sfx('win'); else sfx('tap'); draw(); botTurn(); }
    $('vxgRestart').onclick = () => { state = game.init(); draw(); botTurn(); };
    draw(); botTurn();
  }

  function roomRunner(game, room, role) {
    const el = openGame(game.title, `<div class="vxg-stats" id="vxgTop"></div><div class="vxg-room"><div>${esc(tr('رمز الغرفة', 'Room code', 'Code de la salle', 'Oda kodu'))}</div><div class="code">${esc(room.code || '')}</div><div class="link">${esc(inviteLink(room.code || ''))}</div><div class="vxg-room-actions"><button class="btn secondary" id="vxgCopy">${esc(tr('نسخ الرابط', 'Copy link', 'Copier le lien', 'Bağlantıyı kopyala'))}</button><button class="btn secondary" id="vxgShare">${esc(tr('مشاركة', 'Share', 'Partager', 'Paylaş'))}</button></div></div><div id="vxgBoard"></div>`);
    $('vxgCopy').onclick = () => { copyText(inviteLink(room.code)); toast(tr('تم النسخ', 'Copied', 'Copié', 'Kopyalandı')); };
    $('vxgShare').onclick = () => shareInvite(room.code, game.title);
    let state = room.state && Object.keys(room.state || {}).length ? room.state : game.init();
    function draw() { const box = $('vxgBoard'); if (!box) return; game.view(state, role, box, act); }
    async function act(action) { const actor = game.actorOf(state); if (role !== actor) return; state = game.apply(clone(state), action, role); sfx(game.over(state) ? 'win' : 'tap'); draw(); try { await roomPatch(room.id, { state, status: game.over(state) ? 'finished' : 'playing' }); } catch { } }
    const sync = r => { if (!r || game.over(state)) return; if (JSON.stringify(r.state) !== JSON.stringify(state)) { state = r.state; draw(); } };
    draw();
    rtSubscribe(room.id, sync);
    every(async () => { try { sync(await roomGet(room.id)); } catch { } }, 2500);
  }

  function hostWaiting(game, room) {
    openGame(game.title, `<div class="vxg-room"><div>${esc(tr('بانتظار انضمام صديق…', 'Waiting for a friend to join…', 'En attente d’un ami…', 'Bir arkadaşın katılması bekleniyor…'))}</div><div class="code" id="vxgCode">${esc(room.code)}</div><div class="link">${esc(inviteLink(room.code))}</div><div class="vxg-room-actions"><button class="btn secondary" id="vxgCopy">${esc(tr('نسخ الرابط', 'Copy link', 'Copier le lien', 'Bağlantıyı kopyala'))}</button><button class="btn secondary" id="vxgShare">${esc(tr('دعوة عبر الدردشة', 'Invite via chat', 'Inviter par message', 'Sohbetle davet'))}</button></div></div>`);
    $('vxgCopy').onclick = () => { copyText(inviteLink(room.code)); toast(tr('تم النسخ', 'Copied', 'Copié', 'Kopyalandı')); };
    $('vxgShare').onclick = () => shareInvite(room.code, game.title);
    const start = r => { if (r && r.guest_id && r.status === 'playing') { clearTimers(); roomRunner(game, r, 'host'); } };
    rtSubscribe(room.id, start);
    every(async () => { try { start(await roomGet(room.id)); } catch { } }, 2500);
  }

  function joinPrompt(game) {
    openGame(game.title, `<div class="vxg-room"><div>${esc(tr('أدخل رمز الغرفة للانضمام', 'Enter the room code to join', 'Entrez le code pour rejoindre', 'Katılmak için oda kodunu gir'))}</div><input class="btn secondary" id="vxgJoinCode" placeholder="ABC123" style="text-align:center;letter-spacing:4px;text-transform:uppercase;font-size:22px" maxlength="6"><div class="vxg-room-actions"><button class="btn" id="vxgJoinGo">${esc(tr('انضم', 'Join', 'Rejoindre', 'Katıl'))}</button></div></div>`);
    const inp = $('vxgJoinCode'); if (inp) inp.focus();
    $('vxgJoinGo').onclick = async () => {
      const code = ($('vxgJoinCode').value || '').trim().toUpperCase();
      if (code.length < 4) return toast(tr('رمز غير صالح', 'Invalid code', 'Code invalide', 'Geçersiz kod'));
      try { const r = await roomJoinByCode(code); clearTimers(); roomRunner(game, r, r.host_id === uid() ? 'host' : 'guest'); }
      catch (e) { toast(e.message); }
    };
  }

  function modeSelect(key) {
    const game = MP[key];
    if (!game) return showHome();
    if (key === 'tic2' || key === 'connect4local') return localRunner(game, 'local');
    const signedIn = !!uid();
    openGame(game.title, `<div class="vxg-modes">
      <button class="vxg-mode" data-mode="bot"><span class="i">🤖</span><span>${esc(tr('اللعب ضد الروبوت', 'Play vs AI Bot', 'Jouer contre le bot', 'Yapay zekâya karşı'))}<br><small>${esc(tr('تدرّب في أي وقت', 'Practice anytime', 'Entraînez-vous', 'Her zaman pratik'))}</small></span></button>
      <button class="vxg-mode" data-mode="friend"><span class="i">👥</span><span>${esc(tr('اللعب مع صديق (غرفة)', 'Play with a Friend (room)', 'Jouer avec un ami (salle)', 'Arkadaşla oyna (oda)'))}<br><small>${esc(tr('أنشئ غرفة أو انضم برمز', 'Create a room or join by code', 'Créez ou rejoignez par code', 'Oda oluştur veya kodla katıl'))}</small></span></button>
      ${game.local ? `<button class="vxg-mode" data-mode="local"><span class="i">👫</span><span>${esc(tr('لاعبان على هذا الجهاز', 'Two players on this device', 'Deux joueurs sur cet appareil', 'Bu cihazda iki oyuncu'))}</span></button>` : ''}
      ${!signedIn ? `<p class="small">${esc(tr('سجّل الدخول للعب مع صديق.', 'Sign in to play with a friend.', 'Connectez-vous pour jouer avec un ami.', 'Arkadaşla oynamak için giriş yapın.'))}</p>` : ''}
    </div>`);
    $('vxgBoard').querySelectorAll('[data-mode]').forEach(b => b.onclick = async () => {
      const m = b.dataset.mode; sfx('tap');
      if (m === 'bot') return localRunner(game, 'bot');
      if (m === 'local') return localRunner(game, 'local');
      if (!uid()) return toast(tr('سجّل الدخول أولاً', 'Please sign in first', 'Connectez-vous d’abord', 'Önce giriş yapın'));
      // friend
      openGame(game.title, `<div class="vxg-modes">
        <button class="vxg-mode" data-fr="create"><span class="i">➕</span><span>${esc(tr('إنشاء غرفة جديدة', 'Create a new room', 'Créer une salle', 'Yeni oda oluştur'))}</span></button>
        <button class="vxg-mode" data-fr="join"><span class="i">🔑</span><span>${esc(tr('الانضمام برمز', 'Join with a code', 'Rejoindre avec un code', 'Kodla katıl'))}</span></button>
      </div>`);
      $('vxgBoard').querySelectorAll('[data-fr]').forEach(x => x.onclick = async () => {
        if (x.dataset.fr === 'join') return joinPrompt(game);
        try {
          if (!MP[key]) { return; }
          const st = game.init(); st._key = key;
          const room = await roomCreate(key, st, game.title);
          if (!room) throw new Error(tr('تعذّر إنشاء الغرفة', 'Could not create room', 'Impossible de créer la salle', 'Oda oluşturulamadı'));
          hostWaiting(game, room);
        } catch (e) { toast(tr('يلزم تفعيل جداول اللعب في قاعدة البيانات', 'Game tables must be enabled in the database', 'Les tables de jeu doivent être activées', 'Oyun tabloları etkinleştirilmeli') + ' — ' + e.message); }
      });
    });
  }

  /* ================================================================== */
  /* MULTIPLAYER GAME DEFINITIONS                                       */
  /* ================================================================== */
  const MP = {};

  /* ---- XO / Tic-Tac-Toe ---- */
  MP.tic = MP.tic2 = {
    title: 'XO / Tic Tac Toe', local: true,
    init: () => ({ b: Array(9).fill(''), turn: 'host', win: null }),
    actorOf: s => s.win ? null : s.turn,
    over: s => !!s.win,
    symOf: r => r === 'host' ? 'X' : 'O',
    apply: (s, a, actor) => { if (s.win || s.b[a.i] || s.turn !== actor) return s; s.b[a.i] = s.symOf(actor); s.turn = OTHER(actor); s.win = winner(s.b) || (s.b.every(Boolean) ? 'draw' : null); return s; },
    bot: s => { const empt = s.b.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (!empt.length) return null; for (const p of ['O', 'X']) for (const i of empt) { s.b[i] = p; const w = winner(s.b); s.b[i] = ''; if (w === p) return { i }; } return { i: empt[Math.floor(Math.random() * empt.length)] }; },
    view: (s, role, el, act) => { el.innerHTML = `<div class="vxg-tictac">${s.b.map((v, i) => `<button data-i="${i}" class="${v === 'X' ? 'x' : v === 'O' ? 'o' : ''}">${v}</button>`).join('')}</div><p>${esc(s.win ? (s.win === 'draw' ? tr('تعادل', 'Draw', 'Égalité', 'Berabere') : (role === 'host' ? s.win === 'X' : s.win === 'O') ? tr('فزت!', 'You win!', 'Gagné !', 'Kazandın!') : tr('خسرت', 'You lose', 'Perdu', 'Kaybettin')) : ((role === 'host' && s.turn === 'host') || (role !== 'host' && s.turn === 'guest') ? tr('دورك', 'Your turn', 'À vous', 'Sıra sende') : tr('دور الخصم', 'Opponent turn', 'Tour adverse', 'Rakip')))}</p>`; el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (s.win || s.b[i]) return; if (role === 'local' || role === s.turn) act({ i }); }); }
  };
  function winner(b) { const W = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]; for (const w of W) if (b[w[0]] && b[w[0]] === b[w[1]] && b[w[0]] === b[w[2]]) return b[w[0]]; return null; }

  /* ---- Connect Four ---- */
  MP.connect4 = MP.connect4local = {
    title: 'Connect Four', local: true,
    init: () => ({ b: Array(42).fill(0), turn: 'host', win: 0 }),
    actorOf: s => s.win ? null : s.turn, over: s => !!s.win,
    pOf: r => r === 'host' ? 1 : 2,
    apply: (s, a, actor) => { if (s.win || s.turn !== actor) return s; const p = s.pOf(actor), col = a.col; let placed = -1; for (let r = 5; r >= 0; r--) { const i = r * 7 + col; if (!s.b[i]) { s.b[i] = p; placed = i; break; } } if (placed < 0) return s; if (c4win(s.b, p)) s.win = p; else if (s.b.every(Boolean)) s.win = 'draw'; if (!s.win) s.turn = OTHER(actor); return s; },
    bot: s => { const cols = [0, 1, 2, 3, 4, 5, 6].filter(c => s.b[c] === 0); if (!cols.length) return null; const me = 2, foe = 1; for (const c of cols) { const t = clone(s.b); if (c4drop(t, c, me) && c4win(t, me)) return { col: c }; } for (const c of cols) { const t = clone(s.b); if (c4drop(t, c, foe) && c4win(t, foe)) return { col: c }; } return { col: cols[Math.floor(Math.random() * cols.length)] }; },
    view: (s, role, el, act) => { el.innerHTML = `<div class="vxg-c4">${s.b.map((v, i) => `<button data-i="${i}" class="p${v}"></button>`).join('')}</div><p>${esc(s.win ? (s.win === 'draw' ? tr('تعادل', 'Draw', 'Égalité', 'Berabere') : (role === 'host' && s.win === 1) || (role === 'guest' && s.win === 2) ? tr('فزت!', 'You win!', 'Gagné !', 'Kazandın!') : tr('خسرت', 'You lose', 'Perdu', 'Kaybettin')) : (role === 'local' ? tr('دور ', 'Turn ', 'Tour ', 'Sıra ') + roleName(s.turn) : (role === s.turn ? tr('دورك', 'Your turn', 'À vous', 'Sıra sende') : tr('دور الخصم', 'Opponent turn', 'Tour adverse', 'Rakip'))))}</p>`; el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const col = (+b.dataset.i) % 7; if (s.win) return; if (role === 'local' || role === s.turn) act({ col }); }); }
  };
  function c4drop(t, c, p) { for (let r = 5; r >= 0; r--) { const i = r * 7 + c; if (!t[i]) { t[i] = p; return i; } } return -1; }
  function c4win(b, p) { for (let r = 0; r < 6; r++)for (let c = 0; c < 7; c++) { const i = r * 7 + c; for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { let ok = true; for (let n = 0; n < 4; n++) { const rr = r + dr * n, cc = c + dc * n; if (rr < 0 || rr > 5 || cc < 0 || cc > 6 || b[rr * 7 + cc] !== p) { ok = false; break; } } if (ok) return true; } } return false; }

  /* ---- Dominoes (deterministic hidden hands from a seed) ---- */
  function dominoHands(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; const all = []; for (let a = 0; a <= 6; a++)for (let b = a; b <= 6; b++) all.push([a, b]); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[all[i], all[j]] = [all[j], all[i]]; } return { host: all.slice(0, 7), guest: all.slice(7, 14) }; }
  MP.domino = {
    title: tr('الدومينو', 'Dominoes', 'Dominos', 'Domino'), local: false,
    init: () => ({ seed: 1 + Math.floor(Math.random() * 1e8), table: [], played: [], turn: 'host', win: null, passes: 0 }),
    actorOf: s => s.win ? null : s.turn, over: s => !!s.win,
    handOf: (s, role) => { const h = dominoHands(s.seed)[role] || []; return h.filter(t => !s.played.some(p => p[0] === t[0] && p[1] === t[1])); },
    apply: (s, a, actor) => { if (s.win || s.turn !== actor) return s; const hand = MP.domino.handOf(s, actor); const idx = hand.findIndex(t => t[0] === a.tile[0] && t[1] === a.tile[1]); if (idx < 0) return s; let tile = hand[idx]; const end = s.table.length ? s.table[s.table.length - 1][1] : null; if (end !== null && tile[0] !== end && tile[1] !== end) return s; if (end !== null && tile[1] === end) tile = [tile[1], tile[0]]; s.table.push(tile); s.played.push(hand[idx]); if (MP.domino.handOf(s, actor).length === 0) { s.win = actor; return s; } s.turn = OTHER(actor); s.passes = 0; return s; },
    bot: s => { const hand = MP.domino.handOf(s, 'guest'); const end = s.table.length ? s.table[s.table.length - 1][1] : null; const t = hand.find(x => end === null || x[0] === end || x[1] === end); if (t) return { tile: t }; if (end !== null) { s.turn = OTHER('guest'); return { tile: null, pass: true }; } return { tile: hand[0] }; },
    view: (s, role, el, act) => {
      const hand = role === 'local' ? [] : MP.domino.handOf(s, role);
      el.innerHTML = `<div class="vxg-domino-row">${s.table.map(x => `<span class="vxg-domino">${x[0]}|${x[1]}</span>`).join('') || esc(tr('الطاولة فارغة', 'Empty table', 'Table vide', 'Boş masa'))}</div>
      <p>${esc(s.win ? ((role === s.win) ? tr('فزت!', 'You win!', 'Gagné !', 'Kazandın!') : tr('خسرت', 'You lose', 'Perdu', 'Kaybettin')) : (role === 'local' ? tr('دور ', 'Turn ', 'Tour ', 'Sıra ') + roleName(s.turn) : (role === s.turn ? tr('دورك — اختر قطعة', 'Your turn — pick a tile', 'À vous — choisissez', 'Sıra sende — taş seç') : tr('بانتظار الخصم', 'Waiting for opponent', 'En attente', 'Rakip bekleniyor'))))}</p>
      <div class="vxg-domino-row">${role === 'local' ? '' : hand.map((t, i) => `<button class="vxg-domino" data-dm="${i}">${t[0]}|${t[1]}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-dm]').forEach(b => b.onclick = () => { if (role === s.turn || role === 'local') act({ tile: hand[+b.dataset.dm] }); });
    }
  };

  /* ---- Chess (simplified rules: no castling / en-passant / promotion) ---- */
  const CH_GLYPH = { r: '♜', n: '♞', b: '♝', q: '♛', k: '♚', p: '♟', R: '♖', N: '♘', B: '♗', Q: '♕', K: '♔', P: '♙' };
  const isWhite = p => !!p && p === p.toUpperCase();
  function chStart() { const rows = ['rnbqkbnr', 'pppppppp', '', '', '', '', 'PPPPPPPP', 'RNBQKBNR']; return rows.flatMap(r => (r ? r.split('') : Array(8).fill('')).concat([])).map(x => x || '.'); }
  function chMoves(b, from) { const p = b[from]; if (!p || p === '.') return []; const white = isWhite(p), t = p.toLowerCase(); const R = Math.floor(from / 8), C = from % 8, out = []; const ok = (rr, cc) => { if (rr < 0 || rr > 7 || cc < 0 || cc > 7) return false; const q = b[rr * 8 + cc]; return q === '.' || isWhite(q) !== white; }; if (t === 'p') { const dir = white ? -1 : 1; const one = R + dir; if (one >= 0 && one <= 7 && b[one * 8 + C] === '.') { out.push(one * 8 + C); const two = R + 2 * dir; if ((white ? R === 6 : R === 1) && b[two * 8 + C] === '.') out.push(two * 8 + C); } for (const dc of [-1, 1]) { const rr = R + dir, cc = C + dc; if (rr >= 0 && rr <= 7 && cc >= 0 && cc <= 7) { const q = b[rr * 8 + cc]; if (q !== '.' && isWhite(q) !== white) out.push(rr * 8 + cc); } } } else if (t === 'n') { for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) if (ok(R + dr, C + dc)) out.push((R + dr) * 8 + C + dc); } else if (t === 'k') { for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) if (ok(R + dr, C + dc)) out.push((R + dr) * 8 + C + dc); } else { const dirs = t === 'b' ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : t === 'r' ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]; for (const [dr, dc] of dirs) { let rr = R + dr, cc = C + dc; while (rr >= 0 && rr <= 7 && cc >= 0 && cc <= 7) { const i = rr * 8 + cc, q = b[i]; if (q === '.') out.push(i); else { if (isWhite(q) !== white) out.push(i); break; } rr += dr; cc += dc; } } } return out; }
  MP.chess = {
    title: tr('الشطرنج', 'Chess', 'Échecs', 'Satranç') + ' (♟)', local: true,
    init: () => ({ b: chStart(), turn: 'host', win: null }),
    actorOf: s => s.win ? null : s.turn, over: s => !!s.win,
    apply: (s, a, actor) => { const white = actor === 'host'; if (s.win || (s.turn === 'host') !== white) return s; const p = s.b[a.from]; if (!p || p === '.' || isWhite(p) !== white) return s; if (!chMoves(s.b, a.from).includes(a.to)) return s; const cap = s.b[a.to]; s.b[a.to] = p; s.b[a.from] = '.'; if (cap && cap.toLowerCase() === 'k') { s.win = actor; return s; } s.turn = OTHER(actor); return s; },
    bot: s => { const moves = []; for (let i = 0; i < 64; i++) { const p = s.b[i]; if (p && p !== '.' && !isWhite(p)) chMoves(s.b, i).forEach(t => moves.push({ from: i, to: t })); } if (!moves.length) return null; const caps = moves.filter(m => s.b[m.to] !== '.'); const pool = caps.length ? caps : moves; const m = pool[Math.floor(Math.random() * pool.length)]; return { from: m.from, to: m.to }; },
    view: (s, role, el, act) => { let sel = -1; const render = () => { el.innerHTML = `<div class="vxg-chess">${s.b.map((v, i) => `<button data-ch="${i}" class="${(Math.floor(i / 8) + i % 8) % 2 ? 'dark' : ''} ${sel === i ? 'sel' : ''}">${v === '.' ? '' : CH_GLYPH[v] || ''}</button>`).join('')}</div><p>${esc(s.win ? (role === s.win ? tr('فزت!', 'You win!', 'Gagné !', 'Kazandın!') : tr('خسرت', 'You lose', 'Perdu', 'Kaybettin')) : (role === 'local' ? tr('دور ', 'Turn ', 'Tour ', 'Sıra ') + roleName(s.turn) : (role === s.turn ? tr('دورك', 'Your turn', 'À vous', 'Sıra sende') : tr('دور الخصم', 'Opponent turn', 'Tour adverse', 'Rakip'))))} <small>${esc(tr('(نسخة مبسّطة)', '(simplified rules)', '(règles simplifiées)', '(basitleştirilmiş)'))}</small></p>`; el.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { const i = +b.dataset.ch; if (role !== 'local' && role !== s.turn) return; if (sel < 0) { if (s.b[i] === '.') return; if (role !== 'local' && isWhite(s.b[i]) !== (role === 'host')) return; sel = i; render(); return; } if (i === sel) { sel = -1; render(); return; } const legal = chMoves(s.b, sel).includes(i); if (legal) { act({ from: sel, to: i }); sel = -1; return; } if (s.b[i] !== '.') { sel = i; render(); return; } sel = -1; render(); }); }; render(); }
  };

  /* ---- Trivia Quiz ---- */
  const QUIZ_BANK = {
    ar: [['ما عاصمة الجزائر؟', 'الجزائر', 'وهران', 'قسنطينة', 0], ['كم عدد أضلاع المثلث؟', '3', '4', '5', 0], ['ما الكوكب الأحمر؟', 'المريخ', 'الزهرة', 'زحل', 0], ['كم يساوي 9×7؟', '63', '72', '56', 0], ['ما أكبر محيط؟', 'الهادئ', 'الأطلسي', 'الهندي', 0]],
    en: [['What is the capital of Algeria?', 'Algiers', 'Oran', 'Constantine', 0], ['How many sides does a triangle have?', '3', '4', '5', 0], ['Which is the Red Planet?', 'Mars', 'Venus', 'Saturn', 0], ['What is 9×7?', '63', '72', '56', 0], ['Which is the largest ocean?', 'Pacific', 'Atlantic', 'Indian', 0]],
    fr: [['Quelle est la capitale de l’Algérie ?', 'Alger', 'Oran', 'Constantine', 0], ['Combien de côtés a un triangle ?', '3', '4', '5', 0], ['Quelle est la planète rouge ?', 'Mars', 'Vénus', 'Saturne', 0], ['Combien font 9×7 ?', '63', '72', '56', 0], ['Quel est le plus grand océan ?', 'Pacifique', 'Atlantique', 'Indien', 0]],
    tr: [['Cezayir’in başkenti neresidir?', 'Cezayir', 'Oran', 'Konstantin', 0], ['Bir üçgenin kaç kenarı vardır?', '3', '4', '5', 0], ['Kızıl Gezegen hangisidir?', 'Mars', 'Venüs', 'Satürn', 0], ['9×7 kaçtır?', '63', '72', '56', 0], ['En büyük okyanus hangisidir?', 'Pasifik', 'Atlantik', 'Hint', 0]]
  };
  const quizQs = () => QUIZ_BANK[lang()] || QUIZ_BANK.en;
  MP.quiz = {
    title: tr('مسابقة الأسئلة', 'Trivia Quiz', 'Quiz', 'Bilgi Yarışması'), local: true,
    init: () => ({ qi: 0, scores: { host: 0, guest: 0 }, answered: {}, lock: null, winner: null }),
    actorOf: s => null, over: s => s.qi >= quizQs().length,
    apply: (s, a, actor) => { if (s.lock) return s; const q = quizQs()[s.qi % quizQs().length]; if (typeof a.choice !== 'number') return s; const ok = a.choice === q[4]; s.answered[actor] = a.choice; if (ok) { s.scores[actor]++; s.lock = actor; s.winner = actor; } else { s.lock = actor; s.winner = null; } return s; },
    applyNext: s => { s.qi++; s.answered = {}; s.lock = null; s.winner = null; return s; },
    bot: s => ({ choice: [0, 1, 2][Math.floor(Math.random() * 3)] }),
    view: (s, role, el, act) => {
      const q = quizQs()[s.qi % quizQs().length];
      el.innerHTML = `<div class="vxg-stats"><b>${s.scores.host}:${s.scores.guest}</b><span>${esc(tr('سؤال', 'Question', 'Question', 'Soru'))} ${s.qi + 1}</span></div><h3 style="color:#fff;text-align:center">${esc(q[0])}</h3><div class="vxg-answers">${q.slice(1, 4).map((x, i) => `<button data-a="${i}" ${s.lock ? 'disabled' : ''} style="${s.lock && i === q[4] ? 'background:#22c55e' : ''}">${esc(x)}</button>`).join('')}</div>${s.lock ? `<p>${esc(s.winner === role ? tr('إجابة صحيحة!', 'Correct!', 'Correct !', 'Doğru!') : tr('إجابة خاطئة', 'Wrong', 'Faux', 'Yanlış'))}</p><button class="btn" id="qNext">${esc(tr('سؤال آخر', 'Next question', 'Suivante', 'Sonraki'))}</button>` : ''}`;
      el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { if (!s.lock && s.answered[role] === undefined) act({ choice: +b.dataset.a }); });
      const nx = $('qNext'); if (nx) nx.onclick = () => { if (role === 'local') { MP.quiz.applyNext(s); MP.quiz.view(s, role, el, act); } else act({ next: true }); };
    }
  };

  /* ---- Draw & Guess ---- */
  const DRAW_WORDS = { ar: ['سيارة', 'قطة', 'شجرة', 'منزل', 'قمر', 'تفاحة', 'طائرة'], en: ['Car', 'Cat', 'Tree', 'House', 'Moon', 'Apple', 'Airplane'], fr: ['Voiture', 'Chat', 'Arbre', 'Maison', 'Lune', 'Pomme', 'Avion'], tr: ['Araba', 'Kedi', 'Ağaç', 'Ev', 'Ay', 'Elma', 'Uçak'] };
  const drawWord = () => { const w = DRAW_WORDS[lang()] || DRAW_WORDS.en; return w[Math.floor(Math.random() * w.length)]; };
  MP.draw = {
    title: tr('ارسم وخمّن', 'Draw & Guess', 'Dessiner et deviner', 'Çiz ve Tahmin Et'), local: false,
    init: () => ({ drawer: 'host', word: drawWord(), strokes: [], guesses: [], scores: { host: 0, guest: 0 }, phase: 'draw' }),
    actorOf: s => s.phase === 'draw' ? s.drawer : null, over: s => s.phase === 'done',
    apply: (s, a, actor) => {
      if (a.type === 'stroke') { if (actor === s.drawer && s.phase === 'draw') s.strokes.push(a.stroke); return s; }
      if (a.type === 'clear') { if (actor === s.drawer) s.strokes = []; return s; }
      if (a.type === 'guess') { if (actor !== s.drawer && s.phase === 'draw') { if (!a.text) return s; const ok = a.text.trim().toLowerCase() === String(s.word).toLowerCase(); s.guesses.push({ by: actor, text: a.text, ok }); if (ok) { s.scores[actor]++; s.phase = 'done'; } } return s; }
      if (a.type === 'next') { const nd = s.drawer === 'host' ? 'guest' : 'host'; s.drawer = nd; s.word = drawWord(); s.strokes = []; s.guesses = []; s.phase = 'draw'; return s; }
      return s;
    },
    bot: s => ({ type: 'guess', text: (DRAW_WORDS[lang()] || DRAW_WORDS.en)[Math.floor(Math.random() * 7)] }),
    view: (s, role, el, act) => {
      el.innerHTML = `<div class="vxg-stats"><b>${s.scores.host}:${s.scores.guest}</b><span>${esc((role === s.drawer || role === 'local') ? tr('كلمتك: ', 'Your word: ', 'Votre mot : ', 'Kelimen: ') + s.word : tr('خمّن الرسم', 'Guess the drawing', 'Devinez le dessin', 'Çizimi tahmin et'))}</span></div>
        <canvas class="vxg-canvas" id="dgC" width="600" height="300"></canvas>
        ${(role === s.drawer || role === 'local') ? `<div class="vxg-room-actions"><button class="btn secondary" id="dgClear">${esc(tr('مسح', 'Clear', 'Effacer', 'Temizle'))}</button></div>` : `<div class="vxg-room-actions"><input id="dgGuess" class="btn secondary" placeholder="${esc(tr('اكتب تخمينك', 'Type your guess', 'Votre réponse', 'Tahminin'))}"><button class="btn" id="dgSend">${esc(tr('إرسال', 'Send', 'Envoyer', 'Gönder'))}</button></div>`}
        ${s.phase === 'done' ? `<button class="btn" id="dgNext">${esc(tr('جولة جديدة', 'New round', 'Nouvelle manche', 'Yeni tur'))}</button>` : ''}`;
      const c = $('dgC'), ctx = c.getContext('2d'); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.clearRect(0, 0, c.width, c.height);
      s.strokes.forEach(st => { ctx.beginPath(); ctx.strokeStyle = st.c || '#111'; ctx.lineWidth = st.w || 4; (st.pts || []).forEach((p, i) => { const x = p[0] * c.width, y = p[1] * c.height; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); });
      if (role === s.drawer || role === 'local') {
        let drawing = false, cur = null, color = '#111';
        const pos = e => { const r = c.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
        c.onpointerdown = e => { if (s.phase !== 'draw') return; drawing = true; try { c.setPointerCapture(e.pointerId); } catch { } cur = { c: color, w: 4, pts: [pos(e)] }; };
        c.onpointermove = e => { if (!drawing) return; cur.pts.push(pos(e)); const ctx2 = c.getContext('2d'); ctx2.strokeStyle = color; ctx2.lineWidth = 4; ctx2.beginPath(); const n = cur.pts.length; const a = cur.pts[n - 2], b2 = cur.pts[n - 1]; ctx2.moveTo(a[0] * c.width, a[1] * c.height); ctx2.lineTo(b2[0] * c.width, b2[1] * c.height); ctx2.stroke(); };
        c.onpointerup = () => { if (!drawing) return; drawing = false; if (cur && cur.pts.length > 1) act({ type: 'stroke', stroke: cur }); cur = null; };
        const clr = $('dgClear'); if (clr) clr.onclick = () => act({ type: 'clear' });
      } else {
        const send = $('dgSend'), gi = $('dgGuess');
        if (send) send.onclick = () => { const t = (gi.value || '').trim(); if (t) { act({ type: 'guess', text: t }); gi.value = ''; } };
      }
      const nx = $('dgNext'); if (nx) nx.onclick = () => act({ type: 'next' });
    }
  };

  /* ---- Ludo (simplified linear track, first player to bring all tokens home wins) ---- */
  const LUDO_LEN = 24;
  MP.ludo = {
    title: 'Ludo', local: true,
    init: () => ({ pos: { host: [-1, -1, -1, -1], guest: [-1, -1, -1, -1] }, turn: 'host', dice: null, win: null }),
    actorOf: s => s.win ? null : s.turn, over: s => !!s.win,
    apply: (s, a, actor) => {
      if (s.win) return s;
      if (a.type === 'roll') { if (s.turn !== actor || s.dice != null) return s; s.dice = 1 + Math.floor(Math.random() * 6); return s; }
      if (a.type === 'move') { if (s.turn !== actor || s.dice == null) return s; const tok = s.pos[actor][a.token]; if (tok < 0 && s.dice !== 6) return s; if (tok < 0) s.pos[actor][a.token] = 0; else { const np = tok + s.dice; if (np > LUDO_LEN) return s; s.pos[actor][a.token] = np; } s.dice = null; if (s.pos[actor].every(p => p === LUDO_LEN)) { s.win = actor; return s; } s.turn = OTHER(actor); return s; }
      return s;
    },
    bot: s => { if (s.dice == null) return { type: 'roll' }; const cand = s.pos.guest.map((p, i) => ({ p, i })).filter(x => (x.p < 0 && s.dice === 6) || (x.p >= 0 && x.p + s.dice <= LUDO_LEN)); if (!cand.length) { s.turn = 'host'; s.dice = null; return { type: 'roll' }; } return { type: 'move', token: cand[0].i }; },
    view: (s, role, el, act) => {
      const you = role === 'local' ? null : role;
      const mkTrack = who => `<div class="ld-track">${Array.from({ length: LUDO_LEN + 1 }, (_, i) => { const n = s.pos[who].filter(p => p === i).length; return `<div class="ld-cell ${i === 0 ? 'home' : i === LUDO_LEN ? 'goal' : ''}">${n ? (who === 'host' ? '🔴' : '🔵').repeat(Math.min(n, 3)) : ''}</div>`; }).join('')}</div>`;
      el.innerHTML = `<div class="vxg-ludo">${mkTrack('host')}<div class="vxg-dice" id="ldDice">${s.dice ? '🎲 ' + s.dice : '🎲'}</div>${mkTrack('guest')}
        <div class="vxg-room-actions"><button class="btn" id="ldRoll">${esc(tr('ارمِ النرد', 'Roll dice', 'Lancer le dé', 'Zar at'))}</button>${[0, 1, 2, 3].map(i => `<button class="btn secondary" data-tok="${i}">${esc(tr('قطعة', 'Token', 'Pion', 'Taş'))} ${i + 1}</button>`).join('')}</div>
        <p>${esc(s.win ? (role === s.win ? tr('فزت!', 'You win!', 'Gagné !', 'Kazandın!') : tr('خسرت', 'You lose', 'Perdu', 'Kaybettin')) : (you ? (you === s.turn ? tr('دورك', 'Your turn', 'À vous', 'Sıra sende') : tr('بانتظار الخصم', 'Waiting', 'En attente', 'Bekliyor')) : tr('دور ', 'Turn ', 'Tour ', 'Sıra ') + roleName(s.turn)))} <small>${esc(tr('(نحتاج 6 للخروج)', '(need a 6 to start)', '(6 pour sortir)', '(çıkmak için 6)'))}</small></p></div>`;
      const who = role === 'local' ? s.turn : role;
      $('ldRoll').onclick = () => { if ((role === 'local' || role === s.turn) && s.dice == null) act({ type: 'roll' }); };
      el.querySelectorAll('[data-tok]').forEach(b => b.onclick = () => { if (role === 'local' || role === s.turn) act({ type: 'move', token: +b.dataset.tok }); });
    }
  };

  /* ================================================================== */
  /* mount / lobby                                                      */
  /* ================================================================== */
  /* ================================================================== */
  /* ULTRA-LIGHTWEIGHT 3D GAMES (procedural Three.js pages in games/)    */
  /* ================================================================== */
  const GAMES3D = {
    racing3d: { file: 'games/racing.html', title: tr('سباق السيارات 3D', '3D Car Racing', 'Course 3D', '3D Araba Yarışı') },
    hoops3d: { file: 'games/hoops.html', title: tr('كرة السلة 3D', '3D Hoops', 'Basket 3D', '3D Basketbol') }
  };

  function open3D(key) {
    const meta = GAMES3D[key];
    if (!meta) return showHome();
    close3D();
    const ov = document.createElement('div');
    ov.id = 'vx3dHost';
    ov.style.cssText = 'position:fixed;inset:0;z-index:99990;background:#0b0d16;display:flex;align-items:center;justify-content:center';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';

    const launch = () => {
      if (!ov.isConnected) return;
      ov.style.display = 'block';
      ov.innerHTML = '';
      const frame = document.createElement('iframe');
      frame.id = 'vx3dFrame';
      frame.setAttribute('allow', 'gamepad; autoplay; fullscreen');
      frame.style.cssText = 'width:100%;height:100%;border:0;display:block';
      frame.onerror = () => fallback();
      frame.src = meta.file;
      ov.appendChild(frame);
    };

    // Inline launcher shown when the /games/*.html file is still uploading
    // (or missing), so the hub never dead-ends on a broken iframe.
    const fallback = () => {
      if (!ov.isConnected) return;
      ov.style.display = 'flex';
      ov.innerHTML = `<div style="max-width:560px;padding:28px;text-align:center;color:#fff">
        <div style="font-size:54px;line-height:1">🎮</div>
        <h3 style="margin:14px 0 8px;font-size:22px">${esc(meta.title)}</h3>
        <p style="margin:0 0 18px;color:#cbd5e1;line-height:1.6">${esc(tr('اللعبة قيد التحميل… أعد المحاولة خلال لحظات.', 'The game file is still uploading… try again in a moment.', 'Le fichier du jeu est en cours de téléversement… réessayez dans un instant.', 'Oyun dosyası yükleniyor… birazdan tekrar deneyin.'))}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button data-3d="retry" style="border:0;border-radius:14px;padding:12px 20px;background:linear-gradient(135deg,#7c5cff,#13b8a6);color:#fff;font-weight:900">${esc(tr('إعادة المحاولة', 'Retry', 'Réessayer', 'Yeniden dene'))}</button>
          <a href="${esc(meta.file)}" target="_blank" rel="noopener" style="border-radius:14px;padding:12px 20px;background:#ffffff18;color:#fff;font-weight:900;text-decoration:none">${esc(tr('فتح في نافذة', 'Open in tab', 'Ouvrir', 'Sekmede aç'))}</a>
          <button data-3d="exit" style="border:0;border-radius:14px;padding:12px 20px;background:#ffffff18;color:#fff;font-weight:900">${esc(tr('رجوع', 'Back', 'Retour', 'Geri'))}</button>
        </div>
      </div>`;
      const r = ov.querySelector('[data-3d="retry"]'); if (r) r.onclick = () => probe();
      const x = ov.querySelector('[data-3d="exit"]'); if (x) x.onclick = () => { close3D(); showHome(); };
    };

    const probe = () => {
      ov.style.display = 'flex';
      ov.innerHTML = `<div style="color:#cbd5e1;font-size:15px">${esc(tr('جارٍ التحميل…', 'Loading…', 'Chargement…', 'Yükleniyor…'))}</div>`;
      fetch(meta.file, { cache: 'no-store' })
        .then(async r => {
          if (!r || !r.ok) return fallback();
          // Guard against hosts that answer a missing file with a HTTP 200
          // "soft 404" page: every VYBORA game page carries this marker.
          let html = '';
          try { html = await r.clone().text(); } catch (_) { html = ''; }
          if (html && !/VYBORA/i.test(html)) return fallback();
          launch();
        })
        .catch(() => fallback());
    };

    probe();
    return ov;
  }
  function close3D() { const ov = $('vx3dHost'); if (ov) ov.remove(); document.body.style.overflow = ''; }

  // Messages from an embedded 3D game page (same-origin iframe).
  window.addEventListener('message', ev => {
    const d = ev.data || {};
    if (d.type === 'vy3d-score' && d.game) { recordScore(d.game, Math.round(Number(d.score) || 0)); }
    else if (d.type === 'vy3d-exit') { close3D(); }
  });

  function mount(key, stage) {
    installStyles();
    if (GAMES3D[key]) return open3D(key);
    try {
      switch (key) {
        case 'piano': return piano();
        case 'fruit': return fruit();
        case 'racing': return racer(false);
        case 'runner': return racer(true);
        case 'match3': return match3();
        case 'bubble': return bubble();
        default:
          if (MP[key]) return modeSelect(key);
          return showHome();
      }
    } catch (err) {
      console.error('VYBORA game launch failed:', key, err);
      if (stage) stage.innerHTML = `<div class="empty">${esc(err.message || err)}</div>`;
    }
  }

  window.VYBORA_GAMES = { mount, showHome };
})();
