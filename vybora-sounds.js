/* VYBORA SOUNDS — original Web Audio API sound engine.
   Provides pleasant VYBORA sounds for messages, reactions, comments, publishing,
   friend requests, notifications and success, plus a brighter "Crystal Sound Pack"
   that activates automatically while Crystal / Diamond Mode is on.
   Additive module: hooks into window.VYBORA_BRIDGE and never rewrites index.html. */
(() => {
  'use strict';

  const STORE_MASTER = 'vy_sounds_enabled';
  const STORE_NOTIF = 'vy_notification_sounds_enabled';
  const STORE_VOLUME = 'vy_sounds_volume';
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

  function enabled() {
    // Master switch wins; notification-sounds toggle also gates non-essential cues.
    try {
      if (localStorage.getItem(STORE_MASTER) === '0') return false;
      if (localStorage.getItem(STORE_NOTIF) === '0') return false;
    } catch (e) { /* ignore */ }
    return true;
  }

  function volume() {
    let v = 0.6;
    try { const s = parseFloat(localStorage.getItem(STORE_VOLUME)); if (Number.isFinite(s)) v = s; } catch (e) {}
    return Math.max(0, Math.min(1, v));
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

  /* A single shaped tone. */
  function tone(c, { freq = 660, type = 'sine', at = 0, dur = 0.16, gain = 0.12, glideTo = 0, detune = 0 }) {
    const t0 = c.currentTime + at;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, glideTo), t0 + dur);
    if (detune) osc.detune.setValueAtTime(detune, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain * volume(), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(masterGain);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  /* A short noisy "crystal" shimmer (filtered noise burst). */
  function shimmer(c, { at = 0, dur = 0.18, gain = 0.05, freq = 5200 }) {
    const t0 = c.currentTime + at;
    const frames = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, frames, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / frames, 2);
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.1;
    const g = c.createGain(); g.gain.value = gain * volume();
    src.connect(bp); bp.connect(g); g.connect(masterGain);
    src.start(t0); src.stop(t0 + dur);
  }

  /* Sound blueprints ------------------------------------------------------- */
  /* Each entry: normal = array of tone/shimmer steps, crystal = brighter pack. */
  const RECIPES = {
    tap: { normal: [{ f: 520, t: 'triangle', d: 0.05, g: 0.05 }], crystal: [{ f: 740, t: 'triangle', d: 0.05, g: 0.05 }, { s: 1, at: 0, d: 0.06, g: 0.02 }] },
    message_sent: {
      normal: [{ f: 620, d: 0.1, g: 0.1 }, { f: 880, at: 0.09, d: 0.16, g: 0.1 }],
      crystal: [{ f: 880, t: 'sine', d: 0.1, g: 0.1 }, { f: 1320, at: 0.08, d: 0.2, g: 0.09 }, { s: 1, at: 0.02, d: 0.22, g: 0.035 }]
    },
    message_received: {
      normal: [{ f: 760, d: 0.12, g: 0.1 }, { f: 1010, at: 0.12, d: 0.2, g: 0.1 }],
      crystal: [{ f: 990, t: 'sine', d: 0.12, g: 0.1 }, { f: 1480, at: 0.1, d: 0.22, g: 0.09 }, { s: 1, at: 0, d: 0.26, g: 0.04 }]
    },
    reaction: { normal: [{ f: 700, t: 'triangle', d: 0.07, g: 0.11, g2: 0 }, { f: 1180, at: 0.05, t: 'triangle', d: 0.12, g: 0.09 }], crystal: [{ f: 1200, t: 'triangle', d: 0.07, g: 0.1 }, { f: 1800, at: 0.05, t: 'sine', d: 0.16, g: 0.08 }, { s: 1, at: 0, d: 0.16, g: 0.045 }] },
    comment: { normal: [{ f: 500, d: 0.09, g: 0.1 }, { f: 740, at: 0.08, d: 0.14, g: 0.09 }], crystal: [{ f: 820, t: 'sine', d: 0.09, g: 0.09 }, { f: 1240, at: 0.07, d: 0.18, g: 0.08 }, { s: 1, at: 0, d: 0.18, g: 0.035 }] },
    publish: {
      normal: [{ f: 523, d: 0.12, g: 0.1 }, { f: 659, at: 0.1, d: 0.12, g: 0.1 }, { f: 880, at: 0.2, d: 0.28, g: 0.11 }],
      crystal: [{ f: 659, t: 'sine', d: 0.12, g: 0.1 }, { f: 880, at: 0.09, d: 0.12, g: 0.1 }, { f: 1319, at: 0.18, d: 0.3, g: 0.1 }, { s: 1, at: 0.05, d: 0.4, g: 0.05 }]
    },
    friend_request: {
      normal: [{ f: 660, d: 0.12, g: 0.1 }, { f: 660, at: 0.16, d: 0.12, g: 0.1 }, { f: 990, at: 0.32, d: 0.24, g: 0.1 }],
      crystal: [{ f: 880, t: 'sine', d: 0.12, g: 0.1 }, { f: 1175, at: 0.14, d: 0.14, g: 0.09 }, { f: 1568, at: 0.3, d: 0.26, g: 0.09 }, { s: 1, at: 0.04, d: 0.4, g: 0.045 }]
    },
    notification: {
      normal: [{ f: 880, d: 0.16, g: 0.1, glideTo: 660 }],
      crystal: [{ f: 1320, t: 'sine', d: 0.16, g: 0.1, glideTo: 990 }, { s: 1, at: 0, d: 0.3, g: 0.05 }]
    },
    notification_soft: { normal: [{ f: 740, d: 0.14, g: 0.07 }], crystal: [{ f: 1108, d: 0.16, g: 0.07 }, { s: 1, at: 0, d: 0.2, g: 0.03 }] },
    success: {
      normal: [{ f: 523, d: 0.1, g: 0.1 }, { f: 659, at: 0.09, d: 0.1, g: 0.1 }, { f: 784, at: 0.18, d: 0.1, g: 0.1 }, { f: 1046, at: 0.27, d: 0.26, g: 0.1 }],
      crystal: [{ f: 784, d: 0.1, g: 0.09 }, { f: 1046, at: 0.08, d: 0.1, g: 0.09 }, { f: 1318, at: 0.16, d: 0.12, g: 0.09 }, { f: 1568, at: 0.25, d: 0.3, g: 0.1 }, { s: 1, at: 0.05, d: 0.5, g: 0.05 }]
    },
    error: { normal: [{ f: 300, t: 'sawtooth', d: 0.16, g: 0.08, glideTo: 180 }], crystal: [{ f: 420, t: 'sawtooth', d: 0.14, g: 0.07, glideTo: 240 }, { f: 300, t: 'sawtooth', at: 0.14, d: 0.18, g: 0.07, glideTo: 190 }] },
    toggle_on: { normal: [{ f: 660, d: 0.08, g: 0.09 }, { f: 990, at: 0.06, d: 0.14, g: 0.09 }], crystal: [{ f: 990, d: 0.08, g: 0.09 }, { f: 1480, at: 0.06, d: 0.18, g: 0.08 }, { s: 1, at: 0, d: 0.2, g: 0.04 }] },
    toggle_off: { normal: [{ f: 660, d: 0.08, g: 0.09 }, { f: 440, at: 0.06, d: 0.14, g: 0.09 }], crystal: [{ f: 990, d: 0.08, g: 0.08 }, { f: 620, at: 0.06, d: 0.18, g: 0.08 }] },
    crystal_on: {
      normal: [{ f: 880, d: 0.12, g: 0.1 }, { f: 1320, at: 0.1, d: 0.16, g: 0.1 }, { f: 1760, at: 0.22, d: 0.34, g: 0.1 }],
      crystal: [{ f: 1175, t: 'sine', d: 0.12, g: 0.1 }, { f: 1760, at: 0.09, d: 0.16, g: 0.1 }, { f: 2349, at: 0.2, d: 0.4, g: 0.09 }, { s: 1, at: 0.04, d: 0.6, g: 0.06 }]
    }
  };

  const ALIAS = {
    received: 'message_received', sent: 'message_sent', message: 'message_received',
    new_message: 'message_received', like: 'reaction', comment_add: 'comment',
    posted: 'publish', post: 'publish', friend: 'friend_request', notif: 'notification',
    ring: 'notification', ok: 'success', done: 'success', warn: 'error', click: 'tap'
  };

  function play(name, opts) {
    if (!enabled()) return;
    const key = ALIAS[name] || name || 'tap';
    const recipe = RECIPES[key] || RECIPES.tap;
    const c = resume();
    if (!c) return;
    const pack = crystalOn() ? (recipe.crystal || recipe.normal) : recipe.normal;
    try {
      pack.forEach(step => {
        if (step.s) shimmer(c, { at: step.at || 0, dur: step.d || 0.15, g: step.g || 0.04, freq: 5000 });
        else tone(c, { freq: step.f, type: step.t || 'sine', at: step.at || 0, dur: step.d || 0.15, gain: step.g || 0.1, glideTo: step.glideTo || 0, detune: step.detune || 0 });
      });
    } catch (e) { /* audio is best-effort */ }
  }

  /* Play a named preset for the Sound Settings preview page. */
  const PRESETS = ['message_received', 'message_sent', 'reaction', 'comment', 'publish', 'friend_request', 'notification', 'success'];

  function setEnabled(on) {
    try { localStorage.setItem(STORE_MASTER, on ? '1' : '0'); } catch (e) {}
    if (on) play('toggle_on'); else play('toggle_off');
  }
  function setVolume(v) {
    try { localStorage.setItem(STORE_VOLUME, String(Math.max(0, Math.min(1, v)))); } catch (e) {}
    play('tap');
  }
  function isEnabled() { return enabled(); }
  function isCrystalPack() { return crystalOn(); }

  function install(bridge) {
    if (!bridge || bridge._soundsInstalled) return;
    bridge._soundsInstalled = true;
    BR = bridge;
    // Route the legacy single chime through the richer VYBORA engine.
    bridge.playNotice = function () { play('publish'); };
    bridge.playSound = play;
    // Unlock the audio context on first user interaction (mobile browsers).
    const unlock = () => { resume(); };
    ['pointerdown', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, { once: true, passive: true }));
    window.VYBORA_SOUNDS_READY = true;
  }

  window.VYBORA_SOUNDS = { install, play, preview: play, setEnabled, isEnabled, setVolume, volume, isCrystalPack, PRESETS, RECIPES, ALIAS };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
