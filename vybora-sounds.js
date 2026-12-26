/* VYBORA SOUNDS — Original Web Audio API Sound Engine & Crystal Sound Pack.
   Provides pleasant VYBORA sounds for messages, reactions, comments, publishing,
   friend requests, notifications, and UI interactions, plus an original 12-sound
   Crystal Sound Pack inspired by glass resonance, chimes, and soft friction.
   Additive module: hooks into window.VYBORA_BRIDGE and never rewrites index.html. */
(() => {
  'use strict';

  const STORE_MASTER = 'vy_sounds_enabled';
  const STORE_NOTIF = 'vy_notification_sounds_enabled';
  const STORE_VOLUME = 'vy_sounds_volume';
  const STORE_PACK = 'vy_sound_pack'; // 'auto' | 'crystal' | 'normal'
  const STORE_MODE = 'vybora_mode';

  let BR = null;
  let ctx = null;
  let masterGain = null;

  function crystalOn() {
    try {
      if (document.documentElement.classList.contains('vy-crystal-mode')) return true;
      return localStorage.getItem(STORE_MODE) === 'crystal';
    } catch (e) { return false; }
  }

  function packMode() {
    try {
      const m = localStorage.getItem(STORE_PACK);
      if (m === 'crystal' || m === 'normal' || m === 'auto') return m;
    } catch (e) {}
    return 'auto';
  }

  function setPackMode(mode) {
    const m = (mode === 'crystal' || mode === 'normal') ? mode : 'auto';
    try { localStorage.setItem(STORE_PACK, m); } catch (e) {}
    return m;
  }

  function isCrystalPack() {
    const m = packMode();
    if (m === 'crystal') return true;
    if (m === 'normal') return false;
    return crystalOn();
  }

  function inQuietHours() {
    try {
      if (localStorage.getItem('vy_quiet_hours_enabled') !== '1') return false;
      const start = localStorage.getItem('vy_quiet_start') || '23:00';
      const end = localStorage.getItem('vy_quiet_end') || '07:00';
      const now = new Date();
      const cur = now.getHours() * 60 + now.getMinutes();
      const [sh, sm] = start.split(':').map(Number);
      const [eh, em] = end.split(':').map(Number);
      const sMin = (sh || 0) * 60 + (sm || 0);
      const eMin = (eh || 0) * 60 + (em || 0);
      if (sMin === eMin) return false;
      return sMin < eMin ? (cur >= sMin && cur < eMin) : (cur >= sMin || cur < eMin);
    } catch (e) { return false; }
  }

  function enabled() {
    try {
      if (localStorage.getItem(STORE_MASTER) === '0') return false;
      if (localStorage.getItem(STORE_NOTIF) === '0') return false;
    } catch (e) { /* ignore */ }
    return true;
  }

  function isSoundEnabled(key) {
    try {
      if (localStorage.getItem('vy_sound_item_' + key) === '0') return false;
    } catch (e) {}
    return true;
  }

  function setSoundEnabled(key, on) {
    try { localStorage.setItem('vy_sound_item_' + key, on ? '1' : '0'); } catch (e) {}
  }

  function volume() {
    let v = 0.6;
    try { const s = parseFloat(localStorage.getItem(STORE_VOLUME)); if (Number.isFinite(s)) v = s; } catch (e) {}
    return Math.max(0, Math.min(1, v));
  }

  function getSoundVolume(key) {
    try {
      const s = parseFloat(localStorage.getItem('vy_sound_vol_' + key));
      if (Number.isFinite(s)) return Math.max(0, Math.min(1, s));
    } catch (e) {}
    return 1;
  }

  function setSoundVolume(key, v) {
    try { localStorage.setItem('vy_sound_vol_' + key, String(Math.max(0, Math.min(1, v)))); } catch (e) {}
  }

  function ensureCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = 1;
      masterGain.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function resume() {
    const c = ensureCtx();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    return c;
  }

  /* Shaped harmonic glass/crystal tone */
  function tone(c, { freq = 660, type = 'sine', at = 0, dur = 0.16, gain = 0.12, glideTo = 0, detune = 0, scale = 1 }) {
    const t0 = c.currentTime + at;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, glideTo), t0 + dur);
    if (detune) osc.detune.setValueAtTime(detune, t0);
    const peak = Math.max(0.0002, gain * volume() * scale);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(masterGain);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  /* Soft crystal friction / sparkling glass texture */
  function shimmer(c, { at = 0, dur = 0.18, gain = 0.04, freq = 5200, q = 1.4, scale = 1, glideTo = 0 }) {
    const t0 = c.currentTime + at;
    const frames = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, frames, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / frames, 2.2);
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(freq, t0); bp.Q.value = q;
    if (glideTo) bp.frequency.exponentialRampToValueAtTime(Math.max(60, glideTo), t0 + dur);
    const g = c.createGain(); g.gain.value = gain * volume() * scale;
    src.connect(bp); bp.connect(g); g.connect(masterGain);
    src.start(t0); src.stop(t0 + dur);
  }

  /* 12 Original Crystal Sound Pack blueprints + core aliases */
  const RECIPES = {
    // 1. Crystal Like: delicate glass tap + bright harmonic lift
    crystal_like: {
      normal: [{ f: 700, t: 'triangle', d: 0.07, g: 0.1 }, { f: 1120, at: 0.04, t: 'sine', d: 0.11, g: 0.08 }],
      crystal: [
        { f: 1180, t: 'sine', d: 0.09, g: 0.09 },
        { f: 2360, t: 'sine', at: 0, d: 0.08, g: 0.035 },
        { f: 1760, t: 'sine', at: 0.045, d: 0.16, g: 0.08 },
        { s: 1, at: 0, d: 0.14, g: 0.03, freq: 5800 }
      ]
    },
    // 2. Crystal Love: warm glass resonance chord
    crystal_love: {
      normal: [{ f: 523, t: 'sine', d: 0.14, g: 0.09 }, { f: 659, t: 'sine', at: 0.06, d: 0.18, g: 0.09 }],
      crystal: [
        { f: 880, t: 'sine', d: 0.18, g: 0.08 },
        { f: 1108, t: 'sine', at: 0.04, d: 0.22, g: 0.075 },
        { f: 1318, t: 'sine', at: 0.08, d: 0.26, g: 0.07 },
        { s: 1, at: 0.02, d: 0.26, g: 0.028, freq: 4800 }
      ]
    },
    // 3. Crystal Follow: smooth ascending glass slide
    crystal_follow: {
      normal: [{ f: 587, d: 0.1, g: 0.09 }, { f: 880, at: 0.08, d: 0.15, g: 0.09 }],
      crystal: [
        { f: 988, t: 'sine', d: 0.11, g: 0.08, glideTo: 1480 },
        { f: 1480, t: 'sine', at: 0.09, d: 0.18, g: 0.07 },
        { s: 1, at: 0.03, d: 0.2, g: 0.025, freq: 6200 }
      ]
    },
    // 4. Crystal Friend Request: gentle 3-note crystal chime
    crystal_friend: {
      normal: [{ f: 660, d: 0.12, g: 0.1 }, { f: 660, at: 0.16, d: 0.12, g: 0.1 }, { f: 990, at: 0.32, d: 0.24, g: 0.1 }],
      crystal: [
        { f: 988, t: 'sine', d: 0.12, g: 0.085 },
        { f: 1318, t: 'sine', at: 0.12, d: 0.14, g: 0.08 },
        { f: 1976, t: 'sine', at: 0.24, d: 0.26, g: 0.07 },
        { s: 1, at: 0.04, d: 0.32, g: 0.03, freq: 5400 }
      ]
    },
    // 5. Crystal Message Sent: crisp upward crystal whoosh-tap
    crystal_msg_sent: {
      normal: [{ f: 620, d: 0.1, g: 0.1 }, { f: 880, at: 0.09, d: 0.16, g: 0.1 }],
      crystal: [
        { f: 932, t: 'sine', d: 0.09, g: 0.085, glideTo: 1396 },
        { f: 1396, t: 'sine', at: 0.06, d: 0.16, g: 0.07 },
        { s: 1, at: 0.01, d: 0.16, g: 0.028, freq: 6400 }
      ]
    },
    // 6. Crystal Message Received: clear twin crystal bell
    crystal_msg_recv: {
      normal: [{ f: 760, d: 0.12, g: 0.1 }, { f: 1010, at: 0.12, d: 0.2, g: 0.1 }],
      crystal: [
        { f: 1046, t: 'sine', d: 0.14, g: 0.09 },
        { f: 1568, t: 'sine', at: 0.09, d: 0.24, g: 0.08 },
        { f: 2093, t: 'sine', at: 0.09, d: 0.18, g: 0.03 },
        { s: 1, at: 0, d: 0.24, g: 0.03, freq: 5200 }
      ]
    },
    // 7. Crystal Comment: soft glass droplet
    crystal_comment: {
      normal: [{ f: 500, d: 0.09, g: 0.1 }, { f: 740, at: 0.08, d: 0.14, g: 0.09 }],
      crystal: [
        { f: 880, t: 'sine', d: 0.08, g: 0.08 },
        { f: 1318, t: 'sine', at: 0.06, d: 0.16, g: 0.075 },
        { s: 1, at: 0, d: 0.15, g: 0.024, freq: 5000 }
      ]
    },
    // 8. Crystal Share: sparkling glass ribbon
    crystal_share: {
      normal: [{ f: 587, d: 0.09, g: 0.09 }, { f: 880, at: 0.07, d: 0.12, g: 0.09 }, { f: 1175, at: 0.14, d: 0.18, g: 0.08 }],
      crystal: [
        { f: 1046, t: 'sine', d: 0.1, g: 0.075 },
        { f: 1396, t: 'sine', at: 0.06, d: 0.12, g: 0.075 },
        { f: 1760, t: 'sine', at: 0.12, d: 0.22, g: 0.07 },
        { s: 1, at: 0.03, d: 0.24, g: 0.035, freq: 6600 }
      ]
    },
    // 9. Crystal Save: subtle crystal lock-in click + chime
    crystal_save: {
      normal: [{ f: 640, t: 'triangle', d: 0.06, g: 0.08 }, { f: 960, at: 0.05, d: 0.14, g: 0.08 }],
      crystal: [
        { f: 1175, t: 'triangle', d: 0.06, g: 0.07 },
        { f: 1568, t: 'sine', at: 0.045, d: 0.18, g: 0.08 },
        { s: 1, at: 0.01, d: 0.14, g: 0.022, freq: 5600 }
      ]
    },
    // 10. Crystal Notification: airy descending crystal shimmer
    crystal_notif: {
      normal: [{ f: 880, d: 0.16, g: 0.1, glideTo: 660 }],
      crystal: [
        { f: 1480, t: 'sine', d: 0.16, g: 0.085, glideTo: 1108 },
        { f: 2217, t: 'sine', at: 0.03, d: 0.2, g: 0.035 },
        { s: 1, at: 0, d: 0.26, g: 0.035, freq: 5200 }
      ]
    },
    // 11. Crystal Button Click: ultra-light glass tap
    crystal_tap: {
      normal: [{ f: 520, t: 'triangle', d: 0.045, g: 0.045 }],
      crystal: [
        { f: 920, t: 'sine', d: 0.045, g: 0.045 },
        { f: 1840, t: 'sine', at: 0, d: 0.04, g: 0.018 },
        { s: 1, at: 0, d: 0.05, g: 0.015, freq: 6800 }
      ]
    },
    // 12. Crystal Success: luminous 4-note crystal arpeggio
    crystal_success: {
      normal: [{ f: 523, d: 0.1, g: 0.1 }, { f: 659, at: 0.09, d: 0.1, g: 0.1 }, { f: 784, at: 0.18, d: 0.1, g: 0.1 }, { f: 1046, at: 0.27, d: 0.26, g: 0.1 }],
      crystal: [
        { f: 880, t: 'sine', d: 0.11, g: 0.075 },
        { f: 1108, t: 'sine', at: 0.07, d: 0.12, g: 0.075 },
        { f: 1318, t: 'sine', at: 0.14, d: 0.14, g: 0.08 },
        { f: 1760, t: 'sine', at: 0.21, d: 0.3, g: 0.08 },
        { s: 1, at: 0.05, d: 0.42, g: 0.035, freq: 5800 }
      ]
    },
    publish: {
      normal: [{ f: 523, d: 0.12, g: 0.1 }, { f: 659, at: 0.1, d: 0.12, g: 0.1 }, { f: 880, at: 0.2, d: 0.28, g: 0.11 }],
      crystal: [{ f: 659, t: 'sine', d: 0.12, g: 0.09 }, { f: 880, at: 0.09, d: 0.12, g: 0.09 }, { f: 1319, at: 0.18, d: 0.3, g: 0.09 }, { s: 1, at: 0.05, d: 0.4, g: 0.04 }]
    },
    publish_success: {
      normal: [{ f: 880, d: 0.14, g: 0.1 }, { f: 1174, at: 0.1, d: 0.18, g: 0.09 }, { f: 1568, at: 0.2, d: 0.34, g: 0.08 }, { s: 1, at: 0.05, d: 0.45, g: 0.03, freq: 5878 }],
      crystal: [{ f: 988, t: 'sine', d: 0.14, g: 0.09 }, { f: 1319, t: 'sine', at: 0.1, d: 0.2, g: 0.08 }, { f: 1760, t: 'sine', at: 0.2, d: 0.36, g: 0.07 }, { s: 1, at: 0.05, d: 0.5, g: 0.03, freq: 5878 }]
    },
    notification_soft: { normal: [{ f: 740, d: 0.14, g: 0.07 }], crystal: [{ f: 1108, d: 0.16, g: 0.07 }, { s: 1, at: 0, d: 0.2, g: 0.025 }] },
    error: { normal: [{ f: 300, t: 'sawtooth', d: 0.16, g: 0.07, glideTo: 180 }], crystal: [{ f: 420, t: 'triangle', d: 0.14, g: 0.07, glideTo: 240 }, { f: 300, t: 'triangle', at: 0.14, d: 0.18, g: 0.06, glideTo: 190 }] },
    toggle_on: { normal: [{ f: 660, d: 0.08, g: 0.09 }, { f: 990, at: 0.06, d: 0.14, g: 0.09 }], crystal: [{ f: 990, d: 0.08, g: 0.08 }, { f: 1480, at: 0.06, d: 0.18, g: 0.08 }, { s: 1, at: 0, d: 0.2, g: 0.03 }] },
    toggle_off: { normal: [{ f: 660, d: 0.08, g: 0.09 }, { f: 440, at: 0.06, d: 0.14, g: 0.09 }], crystal: [{ f: 990, d: 0.08, g: 0.07 }, { f: 620, at: 0.06, d: 0.18, g: 0.07 }] },
    crystal_on: {
      normal: [{ f: 880, d: 0.12, g: 0.1 }, { f: 1320, at: 0.1, d: 0.16, g: 0.1 }, { f: 1760, at: 0.22, d: 0.34, g: 0.1 }],
      crystal: [{ f: 1175, t: 'sine', d: 0.12, g: 0.09 }, { f: 1760, at: 0.09, d: 0.16, g: 0.09 }, { f: 2349, at: 0.2, d: 0.4, g: 0.08 }, { s: 1, at: 0.04, d: 0.55, g: 0.045 }]
    },
    // 13. Balloon deflate — airy falling hiss used by the trash suction animation.
    balloon_deflate: {
      normal: [
        { f: 920, t: 'triangle', d: 0.36, g: 0.085, glideTo: 140 },
        { s: 1, at: 0, d: 0.42, g: 0.055, freq: 2600, glideTo: 380 }
      ],
      crystal: [
        { f: 1320, t: 'sine', d: 0.38, g: 0.075, glideTo: 160 },
        { f: 660, t: 'sine', at: 0.05, d: 0.34, g: 0.045, glideTo: 110 },
        { s: 1, at: 0, d: 0.44, g: 0.065, freq: 3400, glideTo: 420 }
      ]
    },
    // 14. VYBORA crystal ringtone — crystal chime cascade for the receiving phone.
    crystal_ringtone: {
      normal: [
        { f: 1046, t: 'sine', d: 0.22, g: 0.09 },
        { f: 1318, t: 'sine', at: 0.24, d: 0.22, g: 0.09 },
        { f: 1568, t: 'sine', at: 0.48, d: 0.32, g: 0.09 },
        { f: 2093, t: 'sine', at: 0.72, d: 0.38, g: 0.045 }
      ],
      crystal: [
        { f: 1175, t: 'sine', d: 0.24, g: 0.085 },
        { f: 1760, t: 'sine', at: 0.2, d: 0.24, g: 0.08 },
        { f: 2349, t: 'sine', at: 0.42, d: 0.3, g: 0.075 },
        { f: 3136, t: 'sine', at: 0.66, d: 0.42, g: 0.05 },
        { s: 1, at: 0, d: 0.9, g: 0.03, freq: 6200 }
      ]
    },
    // 15. Gentle ringback — soft two-note pulse the caller hears while ringing.
    ringback: {
      normal: [
        { f: 660, t: 'sine', d: 0.28, g: 0.055 },
        { f: 880, t: 'sine', at: 0.34, d: 0.34, g: 0.05 }
      ],
      crystal: [
        { f: 880, t: 'sine', d: 0.3, g: 0.05 },
        { f: 1175, t: 'sine', at: 0.38, d: 0.38, g: 0.045 },
        { s: 1, at: 0, d: 0.7, g: 0.018, freq: 5800 }
      ]
    }
  };

  const ALIAS = {
    reaction: 'crystal_like', like: 'crystal_like',
    love: 'crystal_love',
    follow: 'crystal_follow',
    friend_request: 'crystal_friend', friend: 'crystal_friend',
    message_sent: 'crystal_msg_sent', sent: 'crystal_msg_sent',
    message_received: 'crystal_msg_recv', received: 'crystal_msg_recv', message: 'crystal_msg_recv', new_message: 'crystal_msg_recv',
    comment: 'crystal_comment', comment_add: 'crystal_comment',
    share: 'crystal_share',
    save: 'crystal_save',
    notification: 'crystal_notif', notif: 'crystal_notif', ring: 'crystal_ringtone',
    ringtone: 'crystal_ringtone', incoming_call: 'crystal_ringtone', call_ring: 'crystal_ringtone',
    ringback_tone: 'ringback', call_waiting: 'ringback', deflate: 'balloon_deflate',
    tap: 'crystal_tap', click: 'crystal_tap',
    success: 'crystal_success', ok: 'crystal_success', done: 'crystal_success',
    posted: 'publish', post: 'publish', warn: 'error',
    publishSuccess: 'publish_success', publish_success: 'publish_success', posted_success: 'publish_success'
  };

  const CRYSTAL_PACK = [
    { key: 'crystal_like', en: 'Crystal Like', ar: 'إعجاب كريستال', fr: 'J’aime Cristal' },
    { key: 'crystal_love', en: 'Crystal Love', ar: 'حب كريستال', fr: 'Amour Cristal' },
    { key: 'crystal_follow', en: 'Crystal Follow', ar: 'متابعة كريستال', fr: 'Suivi Cristal' },
    { key: 'crystal_friend', en: 'Crystal Friend Request', ar: 'طلب صداقة كريستال', fr: 'Demande d’ami Cristal' },
    { key: 'crystal_msg_sent', en: 'Crystal Message Sent', ar: 'إرسال رسالة كريستال', fr: 'Message envoyé Cristal' },
    { key: 'crystal_msg_recv', en: 'Crystal Message Received', ar: 'استلام رسالة كريستال', fr: 'Message reçu Cristal' },
    { key: 'crystal_comment', en: 'Crystal Comment', ar: 'تعليق كريستال', fr: 'Commentaire Cristal' },
    { key: 'crystal_share', en: 'Crystal Share', ar: 'مشاركة كريستال', fr: 'Partage Cristal' },
    { key: 'crystal_save', en: 'Crystal Save', ar: 'حفظ كريستال', fr: 'Enregistrement Cristal' },
    { key: 'crystal_notif', en: 'Crystal Notification', ar: 'إشعار كريستال', fr: 'Notification Cristal' },
    { key: 'crystal_tap', en: 'Crystal Button Click', ar: 'نقر زر كريستال', fr: 'Clic bouton Cristal' },
    { key: 'crystal_success', en: 'Crystal Success', ar: 'نجاح كريستال', fr: 'Succès Cristal' }
  ];

  const PRESETS = CRYSTAL_PACK.map(x => x.key);

  function play(name, opts) {
    const forcePreview = !!(opts && opts.preview);
    if (!forcePreview && (!enabled() || inQuietHours())) return;
    const key = ALIAS[name] || name || 'crystal_tap';
    if (!forcePreview && !isSoundEnabled(key)) return;
    const recipe = RECIPES[key] || RECIPES.crystal_tap;
    const c = resume();
    if (!c) return;
    const useCrystal = (opts && typeof opts.crystal === 'boolean') ? opts.crystal : isCrystalPack();
    const pack = useCrystal ? (recipe.crystal || recipe.normal) : recipe.normal;
    const scale = getSoundVolume(key);
    if (scale <= 0) return;
    try {
      pack.forEach(step => {
        if (step.s) shimmer(c, { at: step.at || 0, dur: step.d || 0.15, gain: step.g || 0.03, freq: step.freq || 5200, scale });
        else tone(c, { freq: step.f, type: step.t || 'sine', at: step.at || 0, dur: step.d || 0.15, gain: step.g || 0.09, glideTo: step.glideTo || 0, detune: step.detune || 0, scale });
      });
    } catch (e) { /* audio is best-effort */ }
  }

  function preview(name) {
    play(name, { preview: true });
  }

  /* Repeating call tones. Loops honour the same Master Sound / quiet-hours /
     per-sound settings as one-shot sounds, and are always cleared by call UI. */
  const LOOPS = new Map();
  function startLoop(name, opts) {
    stopLoop(name);
    if (!enabled() || inQuietHours()) return;
    const key = ALIAS[name] || name || 'crystal_ringtone';
    if (!isSoundEnabled(key) || getSoundVolume(key) <= 0) return;
    const ms = (opts && Number(opts.interval)) > 0 ? Number(opts.interval) : (key === 'ringback' ? 3000 : 2300);
    const tick = () => play(key, opts);
    tick();
    const iv = setInterval(tick, ms);
    LOOPS.set(name, { iv, key });
  }
  function stopLoop(name) {
    try {
      const rec = LOOPS.get(name);
      if (rec) clearInterval(rec.iv);
    } catch (e) { }
    LOOPS.delete(name);
  }
  function stopAllLoops() {
    Array.from(LOOPS.keys()).forEach(stopLoop);
  }

  function setEnabled(on) {
    try { localStorage.setItem(STORE_MASTER, on ? '1' : '0'); } catch (e) {}
    if (on) play('toggle_on'); else play('toggle_off');
  }

  function setVolume(v) {
    try { localStorage.setItem(STORE_VOLUME, String(Math.max(0, Math.min(1, v)))); } catch (e) {}
    play('crystal_tap', { preview: true });
  }

  function restoreDefaults() {
    try {
      localStorage.setItem(STORE_MASTER, '1');
      localStorage.setItem(STORE_NOTIF, '1');
      localStorage.setItem(STORE_VOLUME, '0.6');
      localStorage.setItem(STORE_PACK, 'auto');
      localStorage.removeItem('vy_quiet_hours_enabled');
      CRYSTAL_PACK.forEach(x => {
        localStorage.removeItem('vy_sound_item_' + x.key);
        localStorage.removeItem('vy_sound_vol_' + x.key);
      });
    } catch (e) {}
  }

  function isEnabled() { return enabled(); }

  function install(bridge) {
    if (!bridge || bridge._soundsInstalled) return;
    bridge._soundsInstalled = true;
    BR = bridge;
    bridge.playNotice = function () { play('publish'); };
    bridge.playSound = play;
    const unlock = () => { resume(); };
    ['pointerdown', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, { once: true, passive: true }));
    window.VYBORA_SOUNDS_READY = true;
  }

  window.VYBORA_SOUNDS = {
    install, play, preview, setEnabled, isEnabled, setVolume, volume,
    startLoop, stopLoop, stopAllLoops,
    isCrystalPack, packMode, setPackMode, isSoundEnabled, setSoundEnabled,
    getSoundVolume, setSoundVolume, inQuietHours, restoreDefaults,
    CRYSTAL_PACK, PRESETS, RECIPES, ALIAS
  };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
