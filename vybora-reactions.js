/* VYBORA ANIMATED REACTIONS — Expressive custom SVG reactions for Posts,
   Comments, Replies, and Messages, with automatic Diamond Mode crystal styling.
   Lightweight, GPU-composited, reduced-motion aware, zero continuous idle CPU. */
(() => {
  'use strict';

  const KEYS = ['like', 'love', 'haha', 'wow', 'sad', 'angry'];
  const CRYSTAL_KEYS = ['crystal_heart', 'crystal_star', 'crystal_flame', 'crystal_crown', 'crystal_rose', 'crystal_diamond'];
  const ALL_KEYS = [...KEYS, ...CRYSTAL_KEYS];
  const EMOJI_MAP = {
    like: '👍',
    love: '❤️',
    haha: '😂',
    wow: '😮',
    sad: '😢',
    angry: '😡',
    crystal_heart: '💜',
    crystal_star: '🌟',
    crystal_flame: '🔥',
    crystal_crown: '👑',
    crystal_rose: '🌹',
    crystal_diamond: '💎'
  };
  const REVERSE_EMOJI = {
    '👍': 'like',
    '❤️': 'love',
    '❤': 'love',
    '😂': 'haha',
    '😮': 'wow',
    '😢': 'sad',
    '😡': 'angry',
    '💜': 'crystal_heart',
    '🌟': 'crystal_star',
    '🔥': 'crystal_flame',
    '👑': 'crystal_crown',
    '🌹': 'crystal_rose',
    '💎': 'crystal_diamond'
  };

  const CSS = `
  .vy-rx-ico{
    display:inline-flex;align-items:center;justify-content:center;
    width:22px;height:22px;flex:0 0 auto;vertical-align:middle;
    position:relative;pointer-events:none;
  }
  .vy-rx-ico.lg{width:30px;height:30px}
  .vy-rx-ico.sm{width:17px;height:17px}
  .vy-rx-ico svg{width:100%;height:100%;display:block;overflow:visible}

  /* Diamond Mode crystal glow & facet stroke on SVG reactions */
  html.vy-crystal-mode .vy-rx-ico svg{
    filter:drop-shadow(0 3px 8px rgba(132,120,255,.45)) saturate(1.18);
  }
  html.vy-crystal-mode .vy-rx-ico .vy-rx-gem-rim{
    stroke:rgba(255,255,255,.92);stroke-width:1.4;
  }
  html.vy-crystal-mode .vy-rx-ico .vy-rx-sheen{opacity:.85}
  .vy-rx-ico .vy-rx-sheen{opacity:.25;transition:opacity .18s ease}

  /* Individual expressive reaction animations (triggered on hover, active, or .vy-rx-play) */
  @keyframes vyRxLike{
    0%{transform:translateY(0) scale(1)}
    35%{transform:translateY(-6px) rotate(-10deg) scale(1.18)}
    68%{transform:translateY(1px) rotate(4deg) scale(.96)}
    100%{transform:translateY(0) rotate(0) scale(1)}
  }
  @keyframes vyRxLove{
    0%{transform:scale(1)}
    22%{transform:scale(1.26)}
    42%{transform:scale(1.04)}
    64%{transform:scale(1.20)}
    100%{transform:scale(1)}
  }
  @keyframes vyRxLoveRing{
    0%{transform:scale(.6);opacity:.85}
    100%{transform:scale(1.75);opacity:0}
  }
  @keyframes vyRxHaha{
    0%,100%{transform:rotate(0) translateY(0)}
    20%{transform:rotate(-12deg) translateY(-3px) scale(1.1)}
    40%{transform:rotate(10deg) translateY(-1px) scale(1.1)}
    60%{transform:rotate(-9deg) translateY(-3px) scale(1.08)}
    80%{transform:rotate(7deg) translateY(-1px)}
  }
  @keyframes vyRxWow{
    0%{transform:scale(1)}
    35%{transform:scale(1.24) translateY(-3px)}
    70%{transform:scale(.97)}
    100%{transform:scale(1)}
  }
  @keyframes vyRxWowMouth{
    0%,100%{transform:scaleY(.75) scaleX(.9)}
    40%{transform:scaleY(1.32) scaleX(1.12)}
  }
  @keyframes vyRxSad{
    0%,100%{transform:translateY(0) rotate(0)}
    45%{transform:translateY(3px) rotate(-6deg) scale(.96)}
  }
  @keyframes vyRxTearDrop{
    0%{transform:translateY(0) scale(.7);opacity:0}
    30%{opacity:1}
    100%{transform:translateY(8px) scale(1.05);opacity:0}
  }
  @keyframes vyRxAngry{
    0%,100%{transform:translateX(0) rotate(0)}
    18%{transform:translateX(-3px) rotate(-7deg) scale(1.1)}
    36%{transform:translateX(3px) rotate(7deg) scale(1.12)}
    54%{transform:translateX(-3px) rotate(-5deg) scale(1.08)}
    72%{transform:translateX(2px) rotate(4deg)}
  }

  .vy-react-pop button:hover .vy-rx-like svg,
  .vy-react-picker button:hover .vy-rx-like svg,
  .vy-rx-play.vy-rx-like svg{animation:vyRxLike .62s cubic-bezier(.22,.8,.36,1)}

  .vy-react-pop button:hover .vy-rx-love svg,
  .vy-react-picker button:hover .vy-rx-love svg,
  .vy-rx-play.vy-rx-love svg{animation:vyRxLove .72s ease}
  .vy-rx-love .vy-rx-ring{transform-origin:16px 16px;opacity:0}
  .vy-react-pop button:hover .vy-rx-love .vy-rx-ring,
  .vy-react-picker button:hover .vy-rx-love .vy-rx-ring,
  .vy-rx-play.vy-rx-love .vy-rx-ring{animation:vyRxLoveRing .72s ease-out}

  .vy-react-pop button:hover .vy-rx-haha svg,
  .vy-react-picker button:hover .vy-rx-haha svg,
  .vy-rx-play.vy-rx-haha svg{animation:vyRxHaha .62s ease}

  .vy-react-pop button:hover .vy-rx-wow svg,
  .vy-react-picker button:hover .vy-rx-wow svg,
  .vy-rx-play.vy-rx-wow svg{animation:vyRxWow .62s ease}
  .vy-rx-wow .vy-rx-mouth{transform-origin:16px 21px}
  .vy-react-pop button:hover .vy-rx-wow .vy-rx-mouth,
  .vy-react-picker button:hover .vy-rx-wow .vy-rx-mouth,
  .vy-rx-play.vy-rx-wow .vy-rx-mouth{animation:vyRxWowMouth .62s ease}

  .vy-react-pop button:hover .vy-rx-sad svg,
  .vy-react-picker button:hover .vy-rx-sad svg,
  .vy-rx-play.vy-rx-sad svg{animation:vyRxSad .85s ease}
  .vy-rx-sad .vy-rx-tear{opacity:0}
  .vy-react-pop button:hover .vy-rx-sad .vy-rx-tear,
  .vy-react-picker button:hover .vy-rx-sad .vy-rx-tear,
  .vy-rx-play.vy-rx-sad .vy-rx-tear{animation:vyRxTearDrop .85s ease}

  .vy-react-pop button:hover .vy-rx-angry svg,
  .vy-react-picker button:hover .vy-rx-angry svg,
  .vy-rx-play.vy-rx-angry svg{animation:vyRxAngry .55s ease}

  /* Floating burst when a reaction is selected */
  .vy-rx-burst{
    position:fixed;pointer-events:none;z-index:220;
    width:38px;height:38px;margin:-19px 0 0 -19px;
    animation:vyRxBurstFloat .68s cubic-bezier(.18,.84,.36,1) forwards;
  }
  @keyframes vyRxBurstFloat{
    0%{transform:translateY(0) scale(.65);opacity:0}
    25%{transform:translateY(-14px) scale(1.25);opacity:1}
    100%{transform:translateY(-44px) scale(.95);opacity:0}
  }

  /* Comment reaction selector popover */
  .vy-creact-wrap{position:relative;display:inline-flex;align-items:center}
  .vy-creact-pop{
    position:absolute;bottom:calc(100% + 6px);inset-inline-start:0;z-index:80;
    display:flex;gap:5px;padding:6px 8px;border-radius:999px;
    background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow);
  }
  html.vy-crystal-mode .vy-creact-pop{
    background:linear-gradient(145deg,rgba(255,255,255,.90),rgba(232,236,255,.76));
    -webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);
    border-color:rgba(255,255,255,.85);
  }
  html.vy-crystal-mode body.dark .vy-creact-pop{
    background:linear-gradient(145deg,rgba(42,48,86,.92),rgba(26,30,58,.86));
    border-color:rgba(190,208,255,.3);
  }
  .vy-creact-pop button{
    width:34px;height:34px;padding:0;border-radius:50%;
    display:grid;place-items:center;background:var(--surface2);
    transition:transform .14s ease;
  }
  .vy-creact-pop button:hover{transform:translateY(-4px) scale(1.14)}

  @media (prefers-reduced-motion: reduce){
    .vy-rx-ico svg, .vy-rx-ico *, .vy-rx-burst{animation:none !important;transition:none !important}
  }
  `;

  function injectStyle() {
    let s = document.getElementById('vyReactionsStyle');
    if (!s) {
      s = document.createElement('style');
      s.id = 'vyReactionsStyle';
      document.head.appendChild(s);
    }
    if (s.textContent !== CSS) s.textContent = CSS;
  }

  function normalizeKey(input) {
    const k = String(input || '').trim().toLowerCase();
    if (ALL_KEYS.includes(k)) return k;
    return REVERSE_EMOJI[String(input || '').trim()] || '';
  }

  let uidSeq = 0;
  function svgMarkup(key) {
    const k = normalizeKey(key) || 'like';
    const gid = 'vyrx' + (++uidSeq);

    if (k === 'like') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#6ee2ff"/><stop offset="52%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#6366f1"/>
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="14.5" fill="url(#${gid}a)" class="vy-rx-gem-rim"/>
        <path d="M5 12c3-5 11-9 20-5-5-3-13-1-17 4z" fill="#fff" class="vy-rx-sheen"/>
        <path d="M12 15v9H9a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3zm2 0 2.5-6.2a1.6 1.6 0 0 1 3 .6L19 14h4.2a1.8 1.8 0 0 1 1.7 2.2l-1.3 6.2A2 2 0 0 1 21.6 24H14v-9z" fill="#fff"/>
      </svg>`;
    }

    if (k === 'love') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ff8fb8"/><stop offset="55%" stop-color="#f43f5e"/><stop offset="100%" stop-color="#be123c"/>
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="13" fill="none" stroke="#ff7aa8" stroke-width="2" class="vy-rx-ring"/>
        <circle cx="16" cy="16" r="14.5" fill="url(#${gid}a)" class="vy-rx-gem-rim"/>
        <path d="M16 24.4s-7.4-4.7-7.4-10a4.3 4.3 0 0 1 7.4-2.8 4.3 4.3 0 0 1 7.4 2.8c0 5.3-7.4 10-7.4 10z" fill="#fff"/>
        <path d="M10.5 11.5c1.5-1.8 4.4-2 5.5-.4" stroke="#ffe4ef" stroke-width="1.3" stroke-linecap="round" fill="none" class="vy-rx-sheen"/>
      </svg>`;
    }

    if (k === 'haha') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fef08a"/><stop offset="60%" stop-color="#facc15"/><stop offset="100%" stop-color="#ea580c"/>
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="14.5" fill="url(#${gid}a)" class="vy-rx-gem-rim"/>
        <path d="M9.5 13.5l3-1.8-3-1.8M22.5 13.5l-3-1.8 3-1.8" stroke="#451a03" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M9.5 17.2h13c-.3 4.5-3 7.3-6.5 7.3s-6.2-2.8-6.5-7.3z" fill="#451a03"/>
        <path d="M12.5 22.3c1-.9 2.2-1.3 3.5-1.3s2.5.4 3.5 1.3c-.9 1.2-2.1 1.9-3.5 1.9s-2.6-.7-3.5-1.9z" fill="#fb7185"/>
      </svg>`;
    }

    if (k === 'wow') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fde68a"/><stop offset="60%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#d97706"/>
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="14.5" fill="url(#${gid}a)" class="vy-rx-gem-rim"/>
        <path d="M9.5 10.2c1.2-1 2.6-1 3.6 0M18.9 10.2c1-1 2.4-1 3.6 0" stroke="#451a03" stroke-width="1.7" stroke-linecap="round" fill="none"/>
        <ellipse cx="11.5" cy="14" rx="1.8" ry="2.2" fill="#451a03"/>
        <ellipse cx="20.5" cy="14" rx="1.8" ry="2.2" fill="#451a03"/>
        <ellipse cx="16" cy="21" rx="3.1" ry="3.8" fill="#451a03" class="vy-rx-mouth"/>
      </svg>`;
    }

    if (k === 'sad') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#bae6fd"/><stop offset="55%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#6366f1"/>
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="14.5" fill="url(#${gid}a)" class="vy-rx-gem-rim"/>
        <path d="M9 12.2l3.4-1.3M23 12.2l-3.4-1.3" stroke="#1e1b4b" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <circle cx="11.5" cy="15" r="1.7" fill="#1e1b4b"/>
        <circle cx="20.5" cy="15" r="1.7" fill="#1e1b4b"/>
        <path d="M12 22.2c1.2-1.8 6.8-1.8 8 0" stroke="#1e1b4b" stroke-width="2" stroke-linecap="round" fill="none"/>
        <path d="M22.8 16.5c1.5 2 2.2 3.4 2.2 4.4a2.2 2.2 0 1 1-4.4 0c0-1 .7-2.4 2.2-4.4z" fill="#e0f2fe" stroke="#38bdf8" stroke-width=".9" class="vy-rx-tear"/>
      </svg>`;
    }

    if (k === 'crystal_heart') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs><linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f0abfc"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#4338ca"/></linearGradient></defs>
        <path d="M16 28 4.5 16.5 7 9l6-2.5L16 10l3-3.5L25 9l2.5 7.5z" fill="url(#${gid}a)" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M16 10v18M7 9l9 7.5L25 9M4.5 16.5h23" stroke="rgba(255,255,255,.65)" stroke-width=".9" fill="none"/>
      </svg>`;
    }
    if (k === 'crystal_star') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs><linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="50%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#7c3aed"/></linearGradient></defs>
        <path d="M16 3l3.9 8.2 9 1.2-6.6 6.3 1.7 9-8-4.3-8 4.3 1.7-9-6.6-6.3 9-1.2z" fill="url(#${gid}a)" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M16 3v14.2M3.1 12.4l12.9 4.8 12.9-4.8" stroke="rgba(255,255,255,.7)" stroke-width=".9" fill="none"/>
      </svg>`;
    }
    if (k === 'crystal_flame') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs><linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde68a"/><stop offset="48%" stop-color="#a855f7"/><stop offset="100%" stop-color="#3b82f6"/></linearGradient></defs>
        <path d="M17 3c1.5 5 6.5 7.8 6.5 14a7.5 7.5 0 1 1-15 0c0-3.8 2-6.8 4.2-9 0 2.6 1.5 4 2.8 4-.8-3.4.3-6.5 1.5-9z" fill="url(#${gid}a)" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M16 14c1.2 2 2.5 3.5 2.5 6a2.5 2.5 0 0 1-5 0c0-2 1.2-4 2.5-6z" fill="rgba(255,255,255,.75)"/>
      </svg>`;
    }
    if (k === 'crystal_crown') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs><linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="50%" stop-color="#818cf8"/><stop offset="100%" stop-color="#c084fc"/></linearGradient></defs>
        <path d="M4 23L6.5 9l5.8 6L16 7l3.7 8 5.8-6L28 23z" fill="url(#${gid}a)" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M5 25.5h22" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`;
    }
    if (k === 'crystal_rose') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs><linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fbcfe8"/><stop offset="50%" stop-color="#e879f9"/><stop offset="100%" stop-color="#6d28d9"/></linearGradient></defs>
        <path d="M16 4c4.5 0 7.5 3 7.5 7 0 4.5-3.5 7.8-7.5 8.5-4-.7-7.5-4-7.5-8.5 0-4 3-7 7.5-7z" fill="url(#${gid}a)" stroke="#fff" stroke-width="1.2"/>
        <path d="M16 19.5V28M16 24c-2.5 0-4.2-1.2-5-2.8M16 22.5c2.5 0 4.2-1.2 5-2.8" stroke="#c4b5fd" stroke-width="1.6" stroke-linecap="round" fill="none"/>
      </svg>`;
    }
    if (k === 'crystal_diamond') {
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <defs><linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="48%" stop-color="#7dd3fc"/><stop offset="100%" stop-color="#8b5cf6"/></linearGradient></defs>
        <path d="M9 5h14l5.5 7.5L16 27.5 3.5 12.5z" fill="url(#${gid}a)" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M3.5 12.5h25M9 5l3 7.5 4 15 4-15L23 5" stroke="rgba(255,255,255,.78)" stroke-width="1" fill="none"/>
      </svg>`;
    }

    // angry
    return `<svg viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="${gid}a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fca5a5"/><stop offset="52%" stop-color="#ef4444"/><stop offset="100%" stop-color="#b91c1c"/>
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="14.5" fill="url(#${gid}a)" class="vy-rx-gem-rim"/>
      <path d="M8.8 11.4l4.8 2.2M23.2 11.4l-4.8 2.2" stroke="#450a0a" stroke-width="2.1" stroke-linecap="round" fill="none"/>
      <circle cx="11.5" cy="15.4" r="1.7" fill="#450a0a"/>
      <circle cx="20.5" cy="15.4" r="1.7" fill="#450a0a"/>
      <path d="M11.6 22.5c1.4-1.6 7.4-1.6 8.8 0" stroke="#450a0a" stroke-width="2.1" stroke-linecap="round" fill="none"/>
    </svg>`;
  }

  function renderIcon(keyOrEmoji, size = '', play = false) {
    injectStyle();
    const k = normalizeKey(keyOrEmoji);
    if (!k) return String(keyOrEmoji || '');
    const cls = ['vy-rx-ico', 'vy-rx-' + k, size, play ? 'vy-rx-play' : ''].filter(Boolean).join(' ');
    return `<span class="${cls}" data-rx="${k}">${svgMarkup(k)}</span>`;
  }

  function burst(anchorEl, keyOrEmoji) {
    injectStyle();
    const k = normalizeKey(keyOrEmoji);
    if (!k || !anchorEl || !anchorEl.getBoundingClientRect) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = anchorEl.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = `vy-rx-burst vy-rx-ico vy-rx-${k} vy-rx-play`;
    el.style.left = Math.round(r.left + r.width / 2) + 'px';
    el.style.top = Math.round(r.top + r.height / 2) + 'px';
    el.innerHTML = svgMarkup(k);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 700);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectStyle);
  else injectStyle();

  window.VYBORA_REACTIONS = {
    KEYS,
    CRYSTAL_KEYS,
    ALL_KEYS,
    EMOJI_MAP,
    normalizeKey,
    renderIcon,
    burst,
    injectStyle
  };

  /* ------------------------------------------------------------------ */
  /* App-Wide Magical Trash Suction Animation + Balloon Deflation Sound */
  /* ------------------------------------------------------------------ */
  function injectTrashStyles() {
    if (document.getElementById('vyTrashFxStyle')) return;
    const s = document.createElement('style');
    s.id = 'vyTrashFxStyle';
    s.textContent = `
      .vy-trash-can{position:fixed;z-index:2147483646;width:62px;height:66px;pointer-events:none;transform:translate(-50%,-50%) scale(.7);opacity:0;transition:transform .22s cubic-bezier(.22,1,.36,1),opacity .22s ease;filter:drop-shadow(0 0 18px rgba(139,92,246,.8))}
      .vy-trash-can.in{opacity:1;transform:translate(-50%,-50%) scale(1)}
      .vy-trash-can.out{opacity:0;transform:translate(-50%,-50%) scale(.65)}
      .vy-trash-can .vy-tc-lid{transform-origin:14px 16px;transition:transform .24s cubic-bezier(.22,1,.36,1)}
      .vy-trash-can.open .vy-tc-lid{transform:rotate(-38deg) translate(-3px,-5px)}
      .vy-trash-ghost{position:fixed;z-index:2147483645;pointer-events:none;margin:0 !important;transform-origin:center center;transition:transform .46s cubic-bezier(.45,0,.85,.35),opacity .44s ease}
    `;
    document.head.appendChild(s);
  }

  function suckToTrash(targetEl) {
    try { window.VYBORA_SOUNDS?.play?.('balloon_deflate'); } catch {}
    injectTrashStyles();
    if (!targetEl || !targetEl.getBoundingClientRect) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = targetEl.getBoundingClientRect();
    if (!r.width && !r.height) return;

    const tx = Math.min(window.innerWidth - 44, Math.max(44, r.left + r.width / 2));
    const ty = Math.min(window.innerHeight - 54, Math.max(70, r.bottom + 26));

    const can = document.createElement('div');
    can.className = 'vy-trash-can open';
    can.style.left = tx + 'px';
    can.style.top = ty + 'px';
    can.innerHTML = `<svg viewBox="0 0 64 68" width="62" height="66" aria-hidden="true">
      <defs><linearGradient id="vyTcG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a855f7"/><stop offset="100%" stop-color="#3b82f6"/></linearGradient></defs>
      <g class="vy-tc-lid"><rect x="12" y="10" width="40" height="7" rx="3.5" fill="url(#vyTcG)" stroke="#fff" stroke-width="1.5"/><rect x="25" y="5" width="14" height="5" rx="2.5" fill="#e9d5ff"/></g>
      <path d="M16 20h32l-3.5 39a4 4 0 0 1-4 3.6H23.5a4 4 0 0 1-4-3.6z" fill="url(#vyTcG)" fill-opacity=".9" stroke="#e9d5ff" stroke-width="1.5"/>
      <path d="M26 28v25M32 28v25M38 28v25" stroke="rgba(255,255,255,.75)" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
    document.body.appendChild(can);

    const ghost = targetEl.cloneNode(true);
    ghost.classList.add('vy-trash-ghost');
    ghost.style.left = r.left + 'px';
    ghost.style.top = r.top + 'px';
    ghost.style.width = r.width + 'px';
    ghost.style.height = r.height + 'px';
    document.body.appendChild(ghost);
    targetEl.style.opacity = '0';

    requestAnimationFrame(() => {
      can.classList.add('in');
      const dx = tx - (r.left + r.width / 2);
      const dy = ty - (r.top + r.height / 2);
      ghost.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px) scale(0.05) rotate(-18deg)`;
      ghost.style.opacity = '0';
    });

    setTimeout(() => { can.classList.remove('open'); ghost.remove(); }, 460);
    setTimeout(() => { can.classList.add('out'); }, 660);
    setTimeout(() => { can.remove(); }, 920);
  }

  window.VYBORA_TRASH = { suck: suckToTrash };
})();
