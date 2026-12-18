/* VYBORA verified badge — glossy purple crystal "V + check" rosette.
   Shared by personal profiles, Stage profiles, posts & stories, comments,
   conversation lists, chat headers, search results and settings. */
(function () {
  'use strict';
  if (window.vyboraVerifiedBadge) return;

  var STYLE_ID = 'vy-verified-badge-css';
  var CSS = [
    '.vx-verified{',
    '  --vy-badge-size:17px;',
    '  position:relative;display:inline-block;vertical-align:middle;flex:none;',
    '  width:var(--vy-badge-size);height:var(--vy-badge-size);',
    '  margin-inline-start:4px;border-radius:50%;overflow:hidden;',
    '  font-size:0!important;line-height:0;color:transparent!important;',
    '  background:url("./vybora-verified-badge.svg") center/contain no-repeat;',
    '  isolation:isolate;',
    '}',
    '.vx-verified::after{',
    '  content:"";position:absolute;inset:-25%;pointer-events:none;',
    '  background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.85) 48%,rgba(255,255,255,.2) 55%,transparent 64%);',
    '  transform:translateX(-140%) rotate(16deg);',
    '  animation:vy-badge-shimmer 6.5s ease-in-out infinite;',
    '  animation-delay:var(--vy-badge-delay,1.2s);',
    '  mix-blend-mode:screen;',
    '}',
    '@keyframes vy-badge-shimmer{',
    '  0%,55%{transform:translateX(-140%) rotate(16deg);opacity:0}',
    '  62%{opacity:.9}',
    '  78%{transform:translateX(140%) rotate(16deg);opacity:0}',
    '  100%{transform:translateX(140%) rotate(16deg);opacity:0}',
    '}',
    '@media (prefers-reduced-motion:reduce){.vx-verified::after{animation:none;opacity:0}}',
    '.vy-profile-info .vx-verified{--vy-badge-size:21px}',
    '.vys-name .vx-verified{--vy-badge-size:23px}',
    '.post-name .vx-verified{--vy-badge-size:15px}',
    '.comment-bubble .vx-verified{--vy-badge-size:14px}',
    '.vy-ci-name .vx-verified{--vy-badge-size:15px}',
    '.vy-ch-name .vx-verified{--vy-badge-size:16px}',
    '.person .vx-verified{--vy-badge-size:16px}',
    '.story .vx-verified{--vy-badge-size:12px}'
  ].join('\n');

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function normalizeSize(size) {
    var n = Number(size);
    if (!isFinite(n) || n <= 0) n = 16;
    return Math.max(10, Math.min(96, Math.round(n)));
  }

  /* Returns the shared crystal badge markup at an explicit pixel size. */
  window.vyboraVerifiedBadge = function (size) {
    var px = normalizeSize(size);
    return '<span class="vx-verified" role="img" aria-label="Verified" title="Verified" style="width:' + px + 'px;height:' + px + 'px"></span>';
  };

  window.vyboraVerifiedBadgeURL = function (kind) {
    return String(kind || '').toLowerCase() === 'png'
      ? './vybora-verified-badge.png'
      : './vybora-verified-badge.svg';
  };

  window.VYBORA_VERIFIED_BADGE = {
    svg: './vybora-verified-badge.svg',
    png: './vybora-verified-badge.png',
    html: window.vyboraVerifiedBadge
  };

  ensureStyle();
})();
