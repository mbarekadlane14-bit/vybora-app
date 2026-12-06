/* VYBORA CRYSTAL / DIAMOND MODE — full-application translucent frosted-crystal
   glassmorphism theme. Toggled by adding `html.vy-crystal-mode`; every rule is
   scoped under that class so Normal Mode reverts 100% cleanly.
   Additive module: hooks into window.VYBORA_BRIDGE and never rewrites index.html. */
(() => {
  'use strict';

  const STORE_MODE = 'vybora_mode';   // 'normal' | 'crystal'
  const CLASS = 'vy-crystal-mode';
  let BR = null;

  const CSS = `
  /* ============ VYBORA CRYSTAL / DIAMOND MODE ============ */
  html.${CLASS}{
    --bg:#e9f0ff;
    --surface:rgba(255,255,255,.60);
    --surface2:rgba(255,255,255,.44);
    --line:rgba(255,255,255,.60);
    --text:#141a33;
    --muted:#4b5273;
    --danger:#e0556f;
    --shadow:0 12px 40px rgba(88,116,214,.22);
    --vy-glass-blur:saturate(155%) blur(16px);
  }
  html.${CLASS} body{
    background:
      radial-gradient(1100px 700px at 8% -10%, rgba(150,190,255,.55), rgba(150,190,255,0) 60%),
      radial-gradient(900px 640px at 100% 0%, rgba(214,170,255,.50), rgba(214,170,255,0) 58%),
      radial-gradient(820px 620px at 50% 115%, rgba(150,240,235,.45), rgba(150,240,235,0) 60%),
      linear-gradient(135deg,#dfe9ff 0%,#f2e7ff 48%,#dff5ff 100%);
    background-attachment:fixed;
    background-color:var(--bg);
  }
  html.${CLASS} body.dark{
    --bg:#0d1022;
    --surface:rgba(34,40,68,.52);
    --surface2:rgba(46,54,88,.42);
    --line:rgba(160,190,255,.22);
    --text:#f3f6ff;
    --muted:#b9c3e6;
    --shadow:0 14px 44px rgba(0,0,0,.40);
  }
  html.${CLASS} body.dark{
    background:
      radial-gradient(1100px 700px at 8% -10%, rgba(60,90,190,.55), rgba(60,90,190,0) 60%),
      radial-gradient(920px 640px at 100% 0%, rgba(120,70,190,.48), rgba(120,70,190,0) 58%),
      radial-gradient(860px 620px at 50% 118%, rgba(30,120,150,.42), rgba(30,120,150,0) 60%),
      linear-gradient(135deg,#0c1024 0%,#161033 50%,#0a1a2b 100%);
  }

  /* Frosted surfaces across the whole app */
  html.${CLASS} .topbar,
  html.${CLASS} .mobile-nav,
  html.${CLASS} .panel,
  html.${CLASS} .card,
  html.${CLASS} .auth-card,
  html.${CLASS} .vy-acc,
  html.${CLASS} .vy-settings-tile,
  html.${CLASS} .vx-menu-tile,
  html.${CLASS} .vx-game-card,
  html.${CLASS} .vx-game-stage,
  html.${CLASS} .modal,
  html.${CLASS} .searchbox,
  html.${CLASS} .side-link,
  html.${CLASS} .vy-social-row,
  html.${CLASS} .person,
  html.${CLASS} .chat-row,
  html.${CLASS} .bubble,
  html.${CLASS} .comment-bubble,
  html.${CLASS} .post-content,
  html.${CLASS} #toast{
    -webkit-backdrop-filter:var(--vy-glass-blur);
    backdrop-filter:var(--vy-glass-blur);
    border:1px solid var(--line);
  }
  html.${CLASS} .topbar{
    background:linear-gradient(180deg,rgba(255,255,255,.66),rgba(255,255,255,.40));
    box-shadow:0 8px 30px rgba(88,116,214,.16);
  }
  html.${CLASS} body.dark .topbar{background:linear-gradient(180deg,rgba(30,36,64,.66),rgba(30,36,64,.42))}
  html.${CLASS} .mobile-nav,
  html.${CLASS} #mobileNav{background:linear-gradient(180deg,rgba(255,255,255,.55),rgba(255,255,255,.75))}
  html.${CLASS} body.dark .mobile-nav{background:linear-gradient(180deg,rgba(24,30,54,.60),rgba(24,30,54,.80))}
  html.${CLASS} .panel,
  html.${CLASS} .card,
  html.${CLASS} .auth-card{
    background:linear-gradient(150deg,rgba(255,255,255,.72),rgba(255,255,255,.38));
    box-shadow:var(--shadow), inset 0 1px 0 rgba(255,255,255,.75);
  }
  html.${CLASS} body.dark .panel,
  html.${CLASS} body.dark .card,
  html.${CLASS} body.dark .auth-card{
    background:linear-gradient(150deg,rgba(44,52,86,.66),rgba(30,36,64,.44));
    box-shadow:var(--shadow), inset 0 1px 0 rgba(180,205,255,.18);
  }

  /* Diamond highlight sheen on cards / posts */
  html.${CLASS} .card,html.${CLASS} .panel{position:relative;overflow:hidden}
  html.${CLASS} .card::after{
    content:"";position:absolute;top:-60%;left:-30%;width:60%;height:220%;
    background:linear-gradient(115deg,rgba(255,255,255,0),rgba(255,255,255,.42),rgba(255,255,255,0));
    transform:rotate(18deg);pointer-events:none;opacity:.55;
  }
  html.${CLASS} body.dark .card::after{background:linear-gradient(115deg,rgba(255,255,255,0),rgba(190,215,255,.18),rgba(255,255,255,0))}

  /* Buttons, inputs, icon buttons */
  html.${CLASS} .btn{box-shadow:0 6px 18px rgba(88,116,214,.30), inset 0 1px 0 rgba(255,255,255,.45)}
  html.${CLASS} .btn.secondary,
  html.${CLASS} .btn.ghost,
  html.${CLASS} .iconbtn,
  html.${CLASS} .react,
  html.${CLASS} .action,
  html.${CLASS} .vx-filter{
    background:linear-gradient(150deg,rgba(255,255,255,.55),rgba(255,255,255,.28));
    -webkit-backdrop-filter:var(--vy-glass-blur);backdrop-filter:var(--vy-glass-blur);
    border:1px solid var(--line);color:var(--text);
  }
  html.${CLASS} .btn.secondary:hover,html.${CLASS} .iconbtn:hover,html.${CLASS} .action:hover{background:rgba(255,255,255,.7)}
  html.${CLASS} input,html.${CLASS} textarea,html.${CLASS} select{
    background:linear-gradient(150deg,rgba(255,255,255,.62),rgba(255,255,255,.34));
    border:1px solid var(--line);color:var(--text);
  }
  html.${CLASS} body.dark input,html.${CLASS} body.dark textarea,html.${CLASS} body.dark select,
  html.${CLASS} body.dark .btn.secondary,html.${CLASS} body.dark .btn.ghost,
  html.${CLASS} body.dark .iconbtn,html.${CLASS} body.dark .react,
  html.${CLASS} body.dark .action{background:linear-gradient(150deg,rgba(58,66,104,.55),rgba(40,48,80,.35))}
  html.${CLASS} input::placeholder,html.${CLASS} textarea::placeholder{color:var(--muted)}

  /* Sidebars & navigation */
  html.${CLASS} .side-link:hover,html.${CLASS} .side-link.active,
  html.${CLASS} .side-link.active,
  html.${CLASS} .vx-nav button.active,html.${CLASS} .vx-mobile button.active,html.${CLASS} .vx-side button.active{
    background:linear-gradient(135deg,rgba(var(--accent-rgb),.28),rgba(255,255,255,.18));
    box-shadow:inset 0 1px 0 rgba(255,255,255,.5);
  }
  html.${CLASS} .side-link.active{color:var(--accent)}

  /* Posts, comments, chat bubbles */
  html.${CLASS} .post{background:linear-gradient(160deg,rgba(255,255,255,.66),rgba(255,255,255,.34))}
  html.${CLASS} body.dark .post{background:linear-gradient(160deg,rgba(44,52,86,.60),rgba(28,34,58,.42))}
  html.${CLASS} .comment-bubble{background:linear-gradient(150deg,rgba(255,255,255,.60),rgba(255,255,255,.34))}
  html.${CLASS} body.dark .comment-bubble{background:linear-gradient(150deg,rgba(58,66,104,.55),rgba(40,48,80,.35))}
  html.${CLASS} .bubble{background:linear-gradient(150deg,rgba(255,255,255,.66),rgba(255,255,255,.40))}
  html.${CLASS} .bubble.mine{background:linear-gradient(150deg,rgba(var(--accent-rgb),.9),rgba(var(--accent-rgb),.62));color:#fff}
  html.${CLASS} body.dark .bubble{background:linear-gradient(150deg,rgba(58,66,104,.60),rgba(40,48,80,.42))}

  /* Reaction diamonds — extra sparkle */
  html.${CLASS} .vy-react-pop button{
    background:linear-gradient(145deg,#ffffff,#d7ecff 48%,#b8a6ff);
    box-shadow:0 8px 22px rgba(var(--accent-rgb),.42), inset 0 1px 0 #fff;
  }
  html.${CLASS} body.dark .vy-react-pop button{background:linear-gradient(145deg,#41507e,#2a3358 55%,#1a2140)}
  html.${CLASS} .vy-main-react.selected{box-shadow:inset 0 0 0 1px rgba(var(--accent-rgb),.6), 0 0 18px rgba(var(--accent-rgb),.35)}

  /* Modals & toast */
  html.${CLASS} .modal-back{background:rgba(30,40,80,.34);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
  html.${CLASS} .modal{
    background:linear-gradient(160deg,rgba(255,255,255,.86),rgba(255,255,255,.62));
    box-shadow:0 24px 70px rgba(60,90,180,.35), inset 0 1px 0 rgba(255,255,255,.8);
    border-radius:22px;
  }
  html.${CLASS} body.dark .modal{background:linear-gradient(160deg,rgba(40,48,80,.90),rgba(26,32,56,.78))}
  html.${CLASS} #toast{background:linear-gradient(135deg,rgba(28,32,52,.86),rgba(40,48,80,.82));color:#fff;box-shadow:0 12px 34px rgba(20,30,80,.4)}

  /* Settings tiles & accordions */
  html.${CLASS} .vy-settings-tile{background:linear-gradient(150deg,rgba(255,255,255,.58),rgba(255,255,255,.30))}
  html.${CLASS} body.dark .vy-settings-tile{background:linear-gradient(150deg,rgba(52,60,98,.55),rgba(36,44,74,.35))}
  html.${CLASS} .vy-settings-icon{background:linear-gradient(145deg,rgba(var(--accent-rgb),.30),rgba(255,255,255,.25));box-shadow:inset 0 1px 0 rgba(255,255,255,.6)}
  html.${CLASS} .vy-toggle-row i{background:rgba(255,255,255,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.7)}

  /* Profile header */
  html.${CLASS} .profile-info,
  html.${CLASS} .vy-profile-info,
  html.${CLASS} .profile-cover{border-radius:18px;overflow:hidden}
  html.${CLASS} .profile-cover{box-shadow:var(--shadow)}

  /* Notifications & people rows */
  html.${CLASS} .person,html.${CLASS} .vy-social-row,html.${CLASS} .chat-row{
    background:linear-gradient(150deg,rgba(255,255,255,.46),rgba(255,255,255,.20));border-radius:14px;margin:4px 0;padding-inline:10px;
  }
  html.${CLASS} body.dark .person,html.${CLASS} body.dark .vy-social-row,html.${CLASS} body.dark .chat-row{background:linear-gradient(150deg,rgba(48,56,92,.48),rgba(34,40,68,.30))}

  /* Auth / language screens */
  html.${CLASS} .auth-wrap{background:transparent}
  html.${CLASS} .vy-lang-btn{background:linear-gradient(150deg,rgba(255,255,255,.60),rgba(255,255,255,.32));border:1px solid var(--line)}
  html.${CLASS} .vy-lang-btn.active{background:linear-gradient(135deg,rgba(var(--accent-rgb),.9),rgba(var(--accent-rgb),.6));color:#fff}

  /* Scrollbar accent */
  html.${CLASS} *::-webkit-scrollbar-thumb{background:linear-gradient(rgba(var(--accent-rgb),.6),rgba(160,190,255,.6));border-radius:10px}

  /* Crystal shimmer animation for the brand logo */
  html.${CLASS} .logo{background:linear-gradient(145deg,var(--accent),#8fd8ff 60%,#d6b0ff);box-shadow:0 6px 22px rgba(var(--accent-rgb),.5)}
  @keyframes vyCrystalFloat{0%,100%{filter:hue-rotate(0deg)}50%{filter:hue-rotate(22deg)}}
  html.${CLASS} .logo{animation:vyCrystalFloat 7s ease-in-out infinite}
  /* keep clear readable text everywhere */
  html.${CLASS} .muted{color:var(--muted)}

  /* ============ Hexagonal DIAMOND-CUT shapes ============
     Buttons, icon buttons, badges, reaction chips and avatars are clipped into
     hexagonal gem cuts with glassy facets + specular borders so the whole app
     reads as faceted crystal in Crystal / Diamond Mode. */
  html.${CLASS}{
    --vy-hex:polygon(25% 5%,75% 5%,98% 50%,75% 95%,25% 95%,2% 50%);
    --vy-gem:polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%);
  }
  html.${CLASS} .btn,
  html.${CLASS} .iconbtn,
  html.${CLASS} .react,
  html.${CLASS} .action,
  html.${CLASS} .vy-main-react,
  html.${CLASS} .vx-filter,
  html.${CLASS} .vy-react-pop button,
  html.${CLASS} .swatch{
    -webkit-clip-path:var(--vy-hex);
    clip-path:var(--vy-hex);
    border:1px solid rgba(255,255,255,.78);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.9), inset 0 -12px 22px rgba(120,150,255,.22);
    position:relative;
    filter:drop-shadow(0 6px 14px rgba(88,116,214,.30));
  }
  html.${CLASS} body.dark .btn,
  html.${CLASS} body.dark .iconbtn,
  html.${CLASS} body.dark .react,
  html.${CLASS} body.dark .action,
  html.${CLASS} body.dark .vy-main-react,
  html.${CLASS} body.dark .vx-filter,
  html.${CLASS} body.dark .vy-react-pop button,
  html.${CLASS} body.dark .swatch{
    border:1px solid rgba(180,205,255,.38);
    box-shadow:inset 0 1px 0 rgba(200,220,255,.28), inset 0 -12px 22px rgba(40,70,160,.35);
  }
  html.${CLASS} .btn::after,
  html.${CLASS} .iconbtn::after,
  html.${CLASS} .react::after,
  html.${CLASS} .action::after,
  html.${CLASS} .vy-react-pop button::after{
    content:"";position:absolute;inset:0;pointer-events:none;
    background:linear-gradient(120deg,rgba(255,255,255,.42) 0%,rgba(255,255,255,0) 44%,rgba(255,255,255,0) 56%,rgba(255,255,255,.22) 100%);
    mix-blend-mode:screen;
  }
  /* Gem-cut avatars & badges (octagonal diamond cut) */
  html.${CLASS} .avatar,
  html.${CLASS} .badge,
  html.${CLASS} .vy-head-badge,
  html.${CLASS} .vy-badge,
  html.${CLASS} .vy-settings-icon{
    -webkit-clip-path:var(--vy-gem);
    clip-path:var(--vy-gem);
  }
  html.${CLASS} .avatar{
    box-shadow:inset 0 0 0 2px rgba(255,255,255,.72);
    filter:drop-shadow(0 6px 14px rgba(88,116,214,.32));
  }
  html.${CLASS} body.dark .avatar{box-shadow:inset 0 0 0 2px rgba(190,215,255,.35)}
  /* Specular crystal ring on the profile avatar + logo */
  html.${CLASS} #profileAvatar,
  html.${CLASS} .profile-mini .avatar{filter:drop-shadow(0 0 0 2px rgba(255,255,255,.6)) drop-shadow(0 8px 18px rgba(88,116,214,.35))}
  `;

  function injectStyle() {
    let s = document.getElementById('vyCrystalStyle');
    if (!s) {
      s = document.createElement('style');
      s.id = 'vyCrystalStyle';
      document.head.appendChild(s);
    }
    if (s.textContent !== CSS) s.textContent = CSS;
  }

  function storedMode() {
    try { return localStorage.getItem(STORE_MODE) === 'crystal' ? 'crystal' : 'normal'; } catch (e) { return 'normal'; }
  }
  function isOn() { return document.documentElement.classList.contains(CLASS); }

  function apply(mode, opts) {
    injectStyle();
    const on = (opts && typeof opts === 'boolean') ? opts : (mode === 'crystal' || mode === true);
    document.documentElement.classList.toggle(CLASS, on);
    try { localStorage.setItem(STORE_MODE, on ? 'crystal' : 'normal'); } catch (e) {}
    return on;
  }

  function toggle(force) {
    const next = (typeof force === 'boolean') ? force : !isOn();
    apply(next ? 'crystal' : 'normal', next);
    if (BR && BR.playSound) BR.playSound(next ? 'crystal_on' : 'toggle_off');
    return next;
  }

  function install(bridge) {
    if (!bridge || bridge._crystalInstalled) return;
    bridge._crystalInstalled = true;
    BR = bridge;
    injectStyle();
    // Restore the saved choice as early as possible.
    apply(storedMode(), storedMode() === 'crystal');
    bridge.vyCrystalTheme = { isOn, apply, toggle, set: apply, STORE_MODE, CLASS };
    window.VYBORA_CRYSTAL_READY = true;
  }

  window.VYBORA_CRYSTAL = { install, apply, toggle, isOn, set: apply, CLASS, STORE_MODE };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); else install(null); });
  // Also expose globally usable helpers even if bridge appears later.
  document.addEventListener('DOMContentLoaded', () => { injectStyle(); });
})();
