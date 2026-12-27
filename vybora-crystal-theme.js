/* VYBORA CRYSTAL / DIAMOND MODE — full-application translucent frosted-crystal
   glassmorphism theme. Toggled by adding `html.vy-crystal-mode`; every rule is
   scoped under that class so Normal Mode reverts 100% cleanly without leaving
   any diamond effects on ordinary components.
   Additive module: hooks into window.VYBORA_BRIDGE and never rewrites index.html. */
(() => {
  'use strict';

  const STORE_MODE = 'vybora_mode';   // 'normal' | 'crystal'
  const CLASS = 'vy-crystal-mode';
  let BR = null;

  const CSS = `
  /* ============ VYBORA CRYSTAL / DIAMOND MODE ============ */
  html.${CLASS}{
    --bg:#e9edff;
    --surface:rgba(255,255,255,.64);
    --surface2:rgba(255,255,255,.46);
    --line:rgba(255,255,255,.68);
    --text:#141830;
    --muted:#4a5172;
    --danger:#e0556f;
    --shadow:0 12px 36px rgba(96,104,210,.20);
    --vy-glass-blur:saturate(160%) blur(16px);
    --vy-diamond-border:rgba(255,255,255,.82);
    --vy-diamond-glow:0 0 22px rgba(152,130,255,.28), inset 0 1px 0 rgba(255,255,255,.88);
  }
  html.${CLASS} body{
    background:
      radial-gradient(1080px 680px at 8% -8%, rgba(162,188,255,.58), rgba(162,188,255,0) 60%),
      radial-gradient(920px 640px at 98% 2%, rgba(226,164,255,.54), rgba(226,164,255,0) 58%),
      radial-gradient(840px 600px at 50% 112%, rgba(154,232,255,.46), rgba(154,232,255,0) 60%),
      linear-gradient(135deg,#e2e8ff 0%,#f5e4ff 48%,#dff2ff 100%);
    background-attachment:fixed;
    background-color:var(--bg);
    color:var(--text);
  }
  @media (max-width: 900px) {
    html.${CLASS} body,
    html.${CLASS} body.dark {
      background-attachment: scroll !important;
    }
  }
  html.${CLASS} body.dark{
    --bg:#0d0e22;
    --surface:rgba(32,36,68,.58);
    --surface2:rgba(46,52,92,.46);
    --line:rgba(182,198,255,.26);
    --text:#f4f6ff;
    --muted:#bcc6eb;
    --shadow:0 14px 42px rgba(6,8,24,.46);
    --vy-diamond-border:rgba(196,212,255,.34);
    --vy-diamond-glow:0 0 24px rgba(138,118,255,.26), inset 0 1px 0 rgba(210,224,255,.22);
    background:
      radial-gradient(1080px 680px at 8% -8%, rgba(74,92,210,.56), rgba(74,92,210,0) 60%),
      radial-gradient(920px 640px at 98% 2%, rgba(156,74,204,.48), rgba(156,74,204,0) 58%),
      radial-gradient(860px 620px at 50% 115%, rgba(42,130,176,.38), rgba(42,130,176,0) 60%),
      linear-gradient(135deg,#0c0e24 0%,#1a1138 52%,#0c1930 100%);
    background-attachment:fixed;
  }

  /* Frosted crystal surfaces across all major containers */
  html.${CLASS} .topbar,
  html.${CLASS} .mobile-nav,
  html.${CLASS} #mobileNav,
  html.${CLASS} .bottom-nav,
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
  html.${CLASS} .vy-conv-row,
  html.${CLASS} .bubble,
  html.${CLASS} .comment-bubble,
  html.${CLASS} .post-content,
  html.${CLASS} .vy-details-panel,
  html.${CLASS} #vyChatDetails,
  html.${CLASS} .vy-emoji-drawer,
  html.${CLASS} .vy-react-pop,
  html.${CLASS} .vy-react-picker,
  html.${CLASS} .vy-wp-panel,
  html.${CLASS} .vy-notif-toast,
  html.${CLASS} #toast{
    -webkit-backdrop-filter:var(--vy-glass-blur);
    backdrop-filter:var(--vy-glass-blur);
    border:1px solid var(--vy-diamond-border);
  }

  /* Main navigation */
  html.${CLASS} .topbar{
    background:linear-gradient(180deg,rgba(255,255,255,.72),rgba(246,244,255,.46));
    box-shadow:0 8px 30px rgba(88,108,214,.18), inset 0 -1px 0 rgba(255,255,255,.6);
  }
  html.${CLASS} body.dark .topbar{
    background:linear-gradient(180deg,rgba(28,32,64,.72),rgba(24,26,54,.48));
    box-shadow:0 8px 30px rgba(0,0,0,.38), inset 0 -1px 0 rgba(180,200,255,.16);
  }
  html.${CLASS} .mobile-nav,
  html.${CLASS} #mobileNav,
  html.${CLASS} .bottom-nav{
    background:linear-gradient(180deg,rgba(255,255,255,.64),rgba(242,238,255,.82));
    box-shadow:0 -8px 28px rgba(88,108,214,.16);
  }
  html.${CLASS} body.dark .mobile-nav,
  html.${CLASS} body.dark #mobileNav,
  html.${CLASS} body.dark .bottom-nav{
    background:linear-gradient(180deg,rgba(24,28,56,.72),rgba(18,22,46,.88));
    box-shadow:0 -8px 28px rgba(0,0,0,.42);
  }
  html.${CLASS} .side-link,
  html.${CLASS} .topnav button,
  html.${CLASS} #mobileNav button{
    transition:transform .16s ease, background .18s ease, box-shadow .18s ease;
  }
  html.${CLASS} .side-link:hover,
  html.${CLASS} .side-link.active,
  html.${CLASS} .topnav button.active,
  html.${CLASS} #mobileNav button.active,
  html.${CLASS} .vx-nav button.active,
  html.${CLASS} .vx-mobile button.active,
  html.${CLASS} .vx-side button.active{
    background:linear-gradient(135deg,rgba(var(--accent-rgb),.26),rgba(255,255,255,.32));
    box-shadow:var(--vy-diamond-glow);
    color:var(--accent);
  }
  html.${CLASS} body.dark .side-link.active,
  html.${CLASS} body.dark .topnav button.active,
  html.${CLASS} body.dark #mobileNav button.active{
    background:linear-gradient(135deg,rgba(var(--accent-rgb),.36),rgba(140,165,255,.16));
    color:#fff;
  }

  /* Cards, panels, auth */
  html.${CLASS} .panel,
  html.${CLASS} .card,
  html.${CLASS} .auth-card{
    background:linear-gradient(150deg,rgba(255,255,255,.76),rgba(246,242,255,.42));
    box-shadow:var(--shadow), inset 0 1px 0 rgba(255,255,255,.82);
  }
  html.${CLASS} body.dark .panel,
  html.${CLASS} body.dark .card,
  html.${CLASS} body.dark .auth-card{
    background:linear-gradient(150deg,rgba(42,48,86,.68),rgba(26,30,58,.48));
    box-shadow:var(--shadow), inset 0 1px 0 rgba(196,214,255,.20);
  }

  /* Subtle diagonal crystal sheen on cards (lightweight, no continuous animation) */
  html.${CLASS} .card,html.${CLASS} .panel{position:relative;overflow:hidden}
  html.${CLASS} .card::after{
    content:"";position:absolute;top:-65%;left:-28%;width:54%;height:225%;
    background:linear-gradient(115deg,rgba(255,255,255,0),rgba(255,255,255,.34),rgba(255,255,255,0));
    transform:rotate(18deg);pointer-events:none;opacity:.45;
  }
  html.${CLASS} body.dark .card::after{
    background:linear-gradient(115deg,rgba(255,255,255,0),rgba(195,215,255,.14),rgba(255,255,255,0));
  }

  /* Buttons, icon buttons, inputs */
  html.${CLASS} .btn{
    background:linear-gradient(135deg,var(--accent),rgba(var(--accent-rgb),.78));
    border:1px solid rgba(255,255,255,.55);
    box-shadow:0 8px 22px rgba(var(--accent-rgb),.34), inset 0 1px 0 rgba(255,255,255,.55);
    transition:transform .14s ease, box-shadow .18s ease, filter .18s ease;
  }
  html.${CLASS} .btn:hover{filter:brightness(1.05);box-shadow:0 10px 26px rgba(var(--accent-rgb),.44), inset 0 1px 0 rgba(255,255,255,.7)}
  html.${CLASS} .btn:active{transform:scale(.97)}
  html.${CLASS} .btn.secondary,
  html.${CLASS} .btn.ghost,
  html.${CLASS} .iconbtn,
  html.${CLASS} .react,
  html.${CLASS} .action,
  html.${CLASS} .vy-main-react,
  html.${CLASS} .vx-filter,
  html.${CLASS} .vy-in-icon,
  html.${CLASS} .vy-quick-emoji-btn{
    background:linear-gradient(150deg,rgba(255,255,255,.68),rgba(242,240,255,.34));
    -webkit-backdrop-filter:var(--vy-glass-blur);backdrop-filter:var(--vy-glass-blur);
    border:1px solid var(--vy-diamond-border);color:var(--text);
    box-shadow:0 4px 14px rgba(88,108,214,.14), inset 0 1px 0 rgba(255,255,255,.78);
    transition:transform .14s ease, background .16s ease, box-shadow .16s ease;
  }
  html.${CLASS} .btn.danger{
    background:linear-gradient(135deg,#e0556f,#c83a56);
    border:1px solid rgba(255,255,255,.45);
    color:#fff;
  }
  html.${CLASS} .btn.secondary:hover,
  html.${CLASS} .iconbtn:hover,
  html.${CLASS} .action:hover,
  html.${CLASS} .vy-main-react:hover{
    background:linear-gradient(150deg,rgba(255,255,255,.86),rgba(246,244,255,.56));
    box-shadow:var(--vy-diamond-glow);
  }
  html.${CLASS} body.dark .btn.secondary,
  html.${CLASS} body.dark .btn.ghost,
  html.${CLASS} body.dark .iconbtn,
  html.${CLASS} body.dark .react,
  html.${CLASS} body.dark .action,
  html.${CLASS} body.dark .vy-main-react,
  html.${CLASS} body.dark .vx-filter,
  html.${CLASS} body.dark .vy-in-icon,
  html.${CLASS} body.dark .vy-quick-emoji-btn{
    background:linear-gradient(150deg,rgba(56,64,108,.62),rgba(36,42,76,.42));
    border:1px solid rgba(190,208,255,.28);
    color:var(--text);
    box-shadow:0 4px 16px rgba(0,0,0,.28), inset 0 1px 0 rgba(210,224,255,.18);
  }
  html.${CLASS} input,html.${CLASS} textarea,html.${CLASS} select{
    background:linear-gradient(150deg,rgba(255,255,255,.72),rgba(246,244,255,.44));
    border:1px solid var(--vy-diamond-border);color:var(--text);
    box-shadow:inset 0 1px 2px rgba(88,108,214,.08);
  }
  html.${CLASS} body.dark input,html.${CLASS} body.dark textarea,html.${CLASS} body.dark select{
    background:linear-gradient(150deg,rgba(44,50,88,.66),rgba(30,36,66,.48));
    border:1px solid rgba(186,204,255,.26);
    color:var(--text);
  }
  html.${CLASS} input::placeholder,html.${CLASS} textarea::placeholder{color:var(--muted)}

  /* Stories */
  html.${CLASS} .stories{
    background:linear-gradient(150deg,rgba(255,255,255,.68),rgba(244,240,255,.38));
    box-shadow:var(--shadow);
  }
  html.${CLASS} body.dark .stories{
    background:linear-gradient(150deg,rgba(38,44,78,.62),rgba(24,28,54,.44));
  }
  html.${CLASS} .story{
    border:1px solid rgba(255,255,255,.68);
    box-shadow:0 10px 24px rgba(88,108,214,.22), inset 0 1px 0 rgba(255,255,255,.6);
    transition:transform .18s ease, box-shadow .18s ease;
  }
  html.${CLASS} .story:hover{transform:translateY(-2px);box-shadow:0 14px 30px rgba(var(--accent-rgb),.32)}
  html.${CLASS} #addStory{
    background:linear-gradient(150deg,rgba(var(--accent-rgb),.92),rgba(116,184,255,.82)) !important;
    border:1px solid rgba(255,255,255,.75);
  }

  /* Posts, comments, reactions */
  html.${CLASS} .post{background:linear-gradient(160deg,rgba(255,255,255,.74),rgba(246,242,255,.40))}
  html.${CLASS} body.dark .post{background:linear-gradient(160deg,rgba(42,48,84,.66),rgba(26,30,56,.46))}
  html.${CLASS} .comment-bubble{background:linear-gradient(150deg,rgba(255,255,255,.68),rgba(244,242,255,.40))}
  html.${CLASS} body.dark .comment-bubble{background:linear-gradient(150deg,rgba(54,62,102,.60),rgba(36,42,74,.42))}
  html.${CLASS} .vy-main-react.selected{
    background:linear-gradient(135deg,rgba(var(--accent-rgb),.24),rgba(182,164,255,.22));
    box-shadow:inset 0 0 0 1px rgba(var(--accent-rgb),.55), 0 0 18px rgba(var(--accent-rgb),.28);
  }
  html.${CLASS} .vy-creact{
    background:linear-gradient(145deg,rgba(255,255,255,.64),rgba(234,240,255,.36));
    border:1px solid var(--vy-diamond-border);
    border-radius:999px;
  }
  html.${CLASS} body.dark .vy-creact{
    background:linear-gradient(145deg,rgba(58,66,108,.56),rgba(38,44,78,.42));
  }
  html.${CLASS} .vy-creact.active{
    box-shadow:0 0 14px rgba(var(--accent-rgb),.36), inset 0 0 0 1px rgba(var(--accent-rgb),.55);
  }

  /* Faceted crystal reaction buttons */
  html.${CLASS} .vy-react-pop,
  html.${CLASS} .vy-react-picker{
    background:linear-gradient(145deg,rgba(255,255,255,.86),rgba(238,240,255,.68));
    box-shadow:0 14px 36px rgba(88,108,214,.26), inset 0 1px 0 rgba(255,255,255,.9);
    border-radius:999px;
  }
  html.${CLASS} body.dark .vy-react-pop,
  html.${CLASS} body.dark .vy-react-picker{
    background:linear-gradient(145deg,rgba(38,44,78,.90),rgba(24,28,54,.82));
    box-shadow:0 14px 36px rgba(0,0,0,.46), inset 0 1px 0 rgba(196,214,255,.24);
  }
  html.${CLASS} .vy-react-pop button,
  html.${CLASS} .vy-react-picker button{
    background:linear-gradient(145deg,rgba(255,255,255,.92),rgba(218,232,255,.72) 52%,rgba(196,174,255,.72));
    box-shadow:0 8px 20px rgba(var(--accent-rgb),.34), inset 0 1px 0 #fff;
  }
  html.${CLASS} body.dark .vy-react-pop button,
  html.${CLASS} body.dark .vy-react-picker button{
    background:linear-gradient(145deg,rgba(72,84,136,.88),rgba(44,52,92,.82) 55%,rgba(30,36,70,.86));
    box-shadow:0 8px 20px rgba(0,0,0,.38), inset 0 1px 0 rgba(210,224,255,.32);
  }

  /* Conversations, chat bubbles, composer & chat details */
  html.${CLASS} .chat-row,
  html.${CLASS} .vy-conv-row,
  html.${CLASS} .person,
  html.${CLASS} .vy-social-row{
    background:linear-gradient(150deg,rgba(255,255,255,.58),rgba(244,240,255,.28));
    border-radius:16px;
    margin:4px 0;
    padding-inline:10px;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.65);
  }
  html.${CLASS} body.dark .chat-row,
  html.${CLASS} body.dark .vy-conv-row,
  html.${CLASS} body.dark .person,
  html.${CLASS} body.dark .vy-social-row{
    background:linear-gradient(150deg,rgba(48,56,96,.54),rgba(32,38,68,.36));
    box-shadow:inset 0 1px 0 rgba(190,208,255,.16);
  }
  html.${CLASS} .bubble{
    background:linear-gradient(150deg,rgba(255,255,255,.74),rgba(242,240,255,.48));
    box-shadow:0 6px 18px rgba(88,108,214,.12), inset 0 1px 0 rgba(255,255,255,.78);
  }
  html.${CLASS} .bubble.mine{
    background:linear-gradient(135deg,rgba(var(--accent-rgb),.92),rgba(138,118,255,.76));
    border-color:rgba(255,255,255,.45);
    color:#fff;
    box-shadow:0 8px 22px rgba(var(--accent-rgb),.32), inset 0 1px 0 rgba(255,255,255,.45);
  }
  html.${CLASS} body.dark .bubble:not(.mine){
    background:linear-gradient(150deg,rgba(54,62,102,.68),rgba(36,42,74,.48));
  }
  html.${CLASS} #chatView .chat-compose,
  html.${CLASS} .vy-chat-compose,
  html.${CLASS} .vy-composer{
    background:linear-gradient(180deg,rgba(255,255,255,.70),rgba(242,238,255,.52));
    -webkit-backdrop-filter:var(--vy-glass-blur);backdrop-filter:var(--vy-glass-blur);
    border-top:1px solid var(--vy-diamond-border);
  }
  html.${CLASS} body.dark #chatView .chat-compose,
  html.${CLASS} body.dark .vy-chat-compose,
  html.${CLASS} body.dark .vy-composer{
    background:linear-gradient(180deg,rgba(30,34,64,.76),rgba(20,24,48,.66));
    border-top:1px solid rgba(186,204,255,.24);
  }
  html.${CLASS} .vy-react-pill{
    background:linear-gradient(145deg,rgba(255,255,255,.78),rgba(226,234,255,.54));
    border:1px solid var(--vy-diamond-border);
    box-shadow:0 4px 12px rgba(88,108,214,.18);
  }
  html.${CLASS} body.dark .vy-react-pill{
    background:linear-gradient(145deg,rgba(58,66,108,.76),rgba(38,44,78,.58));
  }

  /* Modals, popups & toast */
  html.${CLASS} .modal-back{
    background:rgba(24,28,62,.36);
    -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
  }
  html.${CLASS} .modal{
    background:linear-gradient(160deg,rgba(255,255,255,.88),rgba(244,240,255,.68));
    box-shadow:0 24px 70px rgba(68,84,180,.34), inset 0 1px 0 rgba(255,255,255,.88);
    border-radius:22px;
  }
  html.${CLASS} body.dark .modal{
    background:linear-gradient(160deg,rgba(36,42,76,.92),rgba(22,26,52,.82));
    box-shadow:0 24px 70px rgba(0,0,0,.55), inset 0 1px 0 rgba(196,214,255,.24);
  }
  html.${CLASS} #toast{
    background:linear-gradient(135deg,rgba(28,32,58,.90),rgba(46,52,92,.86));
    color:#fff;
    box-shadow:0 12px 34px rgba(20,28,78,.42);
  }

  /* Settings tiles & accordions */
  html.${CLASS} .vy-settings-tile,
  html.${CLASS} .vy-acc,
  html.${CLASS} .vx-menu-tile,
  html.${CLASS} .vx-game-card{
    background:linear-gradient(150deg,rgba(255,255,255,.64),rgba(242,238,255,.34));
    box-shadow:0 6px 20px rgba(88,108,214,.12), inset 0 1px 0 rgba(255,255,255,.74);
  }
  html.${CLASS} body.dark .vy-settings-tile,
  html.${CLASS} body.dark .vy-acc,
  html.${CLASS} body.dark .vx-menu-tile,
  html.${CLASS} body.dark .vx-game-card{
    background:linear-gradient(150deg,rgba(48,56,96,.60),rgba(32,38,68,.40));
  }
  html.${CLASS} .vy-settings-icon{
    background:linear-gradient(145deg,rgba(var(--accent-rgb),.30),rgba(255,255,255,.30));
    box-shadow:inset 0 1px 0 rgba(255,255,255,.65);
  }
  html.${CLASS} .vy-toggle-row i{
    background:rgba(255,255,255,.55);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.75);
  }

  /* Profile cover & octagonal gem avatars/badges */
  html.${CLASS}{
    --vy-gem:polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%);
  }
  html.${CLASS} .profile-info,
  html.${CLASS} .vy-profile-info,
  html.${CLASS} .profile-cover{border-radius:18px;overflow:hidden}
  html.${CLASS} .profile-cover{
    border:1px solid var(--vy-diamond-border);
    box-shadow:var(--shadow), inset 0 1px 0 rgba(255,255,255,.65);
  }
  html.${CLASS} .avatar,
  html.${CLASS} .badge,
  html.${CLASS} .vy-head-badge,
  html.${CLASS} .vy-badge,
  html.${CLASS} .vy-settings-icon{
    -webkit-clip-path:var(--vy-gem);
    clip-path:var(--vy-gem);
  }
  html.${CLASS} .avatar{
    box-shadow:inset 0 0 0 2px rgba(255,255,255,.75);
    filter:drop-shadow(0 6px 14px rgba(88,108,214,.30));
  }
  html.${CLASS} body.dark .avatar{box-shadow:inset 0 0 0 2px rgba(196,214,255,.35)}
  html.${CLASS} #profileAvatar,
  html.${CLASS} .profile-mini .avatar{
    filter:drop-shadow(0 0 0 2px rgba(255,255,255,.65)) drop-shadow(0 8px 18px rgba(88,108,214,.35));
  }

  /* Auth & language screens */
  html.${CLASS} .auth-wrap{background:transparent}
  html.${CLASS} .vy-lang-btn{background:linear-gradient(150deg,rgba(255,255,255,.66),rgba(244,240,255,.38));border:1px solid var(--vy-diamond-border)}
  html.${CLASS} .vy-lang-btn.active{background:linear-gradient(135deg,rgba(var(--accent-rgb),.92),rgba(var(--accent-rgb),.64));color:#fff}

  /* Scrollbar */
  html.${CLASS} *::-webkit-scrollbar-thumb{background:linear-gradient(rgba(var(--accent-rgb),.6),rgba(160,190,255,.6));border-radius:10px}

  /* Brand logo subtle crystal shimmer */
  html.${CLASS} .logo{
    background:linear-gradient(145deg,var(--accent),#8fd8ff 58%,#d6b0ff);
    box-shadow:0 6px 22px rgba(var(--accent-rgb),.48);
  }
  @keyframes vyCrystalFloat{0%,100%{filter:hue-rotate(0deg)}50%{filter:hue-rotate(18deg)}}
  html.${CLASS} .logo{animation:vyCrystalFloat 8s ease-in-out infinite}

  /* Pressed-glass button interactions & crystal edge illumination */
  html.${CLASS} .btn:active,
  html.${CLASS} .iconbtn:active,
  html.${CLASS} .action:active,
  html.${CLASS} .vy-settings-tile:active{
    transform:scale(.96);
    box-shadow:0 0 18px rgba(152,130,255,.45), inset 0 1px 0 rgba(255,255,255,.9);
  }
  html.${CLASS}.vy-crystal-low .card,
  html.${CLASS}.vy-crystal-low .panel,
  html.${CLASS}.vy-crystal-low .topbar{
    -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
  }
  html.${CLASS}.vy-crystal-high .card,
  html.${CLASS}.vy-crystal-high .panel{
    box-shadow:0 16px 46px rgba(96,104,210,.28), 0 0 26px rgba(140,120,255,.22), inset 0 1px 0 rgba(255,255,255,.92);
  }
  html.vy-reduced-motion *,
  html.vy-reduced-motion *::before,
  html.vy-reduced-motion *::after{
    animation-duration:.01ms !important;
    transition-duration:.01ms !important;
  }
  .vy-crystal-sparkle{
    position:fixed;pointer-events:none;z-index:2147483000;
    width:14px;height:14px;border-radius:50%;
    background:radial-gradient(circle,#fff 0%,rgba(165,180,252,.9) 45%,transparent 75%);
    box-shadow:0 0 14px rgba(167,139,250,.95);
    animation:vyCrystalSparkle .85s cubic-bezier(.16,.84,.32,1) forwards;
  }
  @keyframes vyCrystalSparkle{
    0%{transform:translate(-50%,-50%) scale(.3) rotate(0deg);opacity:0}
    30%{opacity:1}
    100%{transform:translate(var(--dx,0px),var(--dy,-48px)) scale(1.15) rotate(60deg);opacity:0}
  }

  /* Reduced motion accessibility */
  @media (prefers-reduced-motion: reduce){
    html.${CLASS} .logo{animation:none !important}
    html.${CLASS} *, html.${CLASS} *::before, html.${CLASS} *::after{
      transition-duration:.01ms !important;
    }
  }
  `;

  const ICON_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    create: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M12 8v8M8 12h8"/>',
    send: '<path d="M21 3 10 14"/><path d="m21 3-7 18-4-7-7-4z"/>',
    notifications: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>',
    messages: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l1.9-5.1A8.5 8.5 0 1 1 21 11.5Z"/>',
    friends: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.6-3.2 3.3-5 6.5-5s5.9 1.8 6.5 5"/><circle cx="17.5" cy="9.5" r="2.5"/><path d="M18 14.5c2 .4 3.5 1.8 4 4.2"/>',
    profile: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.4 1z"/>',
    likes: '<path d="M12 20.5s-7.5-4.7-7.5-10a4.3 4.3 0 0 1 7.5-2.9 4.3 4.3 0 0 1 7.5 2.9c0 5.3-7.5 10-7.5 10z"/>',
    comments: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    sharing: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1"/>',
    saving: '<path d="M6 3.5h12a1 1 0 0 1 1 1V20l-7-4-7 4V4.5a1 1 0 0 1 1-1z"/>',
    following: '<circle cx="10" cy="8.5" r="3.5"/><path d="M3.5 19.5c.7-3.2 3.3-5 6.5-5s5.8 1.8 6.5 5"/><path d="m17 11 2 2 4-4"/>',
    verification: '<path d="M12 2.5 14.8 5l3.7-.3.8 3.6 3.1 2-1.4 3.4 1.4 3.4-3.1 2-.8 3.6-3.7-.3L12 21.5 9.2 19l-3.7.3-.8-3.6-3.1-2L3 10.3l-1.4-3.4 3.1-2 .8-3.6 3.7.3z"/><path d="m8.8 12 2.2 2.2 4.5-4.5"/>',
    privacy: '<path d="M12 3 4.5 6.2V12c0 4.8 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.7 7.5-9.5V6.2z"/>',
    security: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    games: '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.5" r=".9"/><circle cx="17.8" cy="13.5" r=".9"/>',
    archive: '<rect x="3" y="4" width="18" height="4" rx="1.2"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    admin: '<path d="M12 3 4.5 6.2V12c0 4.8 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.7 7.5-9.5V6.2z"/><path d="m10 10 4 4M14 10l-4 4"/>'
  };

  let iconSeq = 0;
  function crystalIcon(name, size = 20) {
    const body = ICON_PATHS[name] || ICON_PATHS.settings;
    const gid = 'vyci' + (++iconSeq);
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="url(#${gid}s)" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><defs><linearGradient id="${gid}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c4b5fd"/><stop offset="50%" stop-color="#7dd3fc"/><stop offset="100%" stop-color="#f5d0fe"/></linearGradient></defs>${body}</svg>`;
  }

  const icons = Object.keys(ICON_PATHS).reduce((acc, k) => { acc[k] = () => crystalIcon(k, 20); return acc; }, {});

  function setIntensity(level) {
    const lv = (level === 'low' || level === 'high') ? level : 'medium';
    document.documentElement.classList.remove('vy-crystal-low', 'vy-crystal-high');
    if (lv === 'low') document.documentElement.classList.add('vy-crystal-low');
    if (lv === 'high') document.documentElement.classList.add('vy-crystal-high');
    try { localStorage.setItem('vy_crystal_intensity', lv); } catch (e) {}
    return lv;
  }

  function setReducedMotion(on) {
    document.documentElement.classList.toggle('vy-reduced-motion', !!on);
    try { localStorage.setItem('vy_reduced_motion', on ? '1' : '0'); } catch (e) {}
  }

  function previewEffects(anchorEl) {
    if (document.documentElement.classList.contains('vy-reduced-motion')) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    for (let i = 0; i < 10; i++) {
      const sp = document.createElement('span');
      sp.className = 'vy-crystal-sparkle';
      const ang = (Math.PI * 2 * i) / 10;
      const dist = 28 + Math.random() * 44;
      sp.style.left = cx + 'px';
      sp.style.top = cy + 'px';
      sp.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      sp.style.setProperty('--dy', Math.round(Math.sin(ang) * dist - 14) + 'px');
      document.body.appendChild(sp);
      setTimeout(() => sp.remove(), 900);
    }
    if (window.VYBORA_SOUNDS?.play) window.VYBORA_SOUNDS.play('crystal_on', { preview: true });
  }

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
    const on = (typeof opts === 'boolean') ? opts : (mode === 'crystal' || mode === true);
    document.documentElement.classList.toggle(CLASS, on);
    try { localStorage.setItem(STORE_MODE, on ? 'crystal' : 'normal'); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('vybora:modechange', { detail: { crystal: on } })); } catch (e) {}
    return on;
  }

  function toggle(force) {
    const next = (typeof force === 'boolean') ? force : !isOn();
    apply(next ? 'crystal' : 'normal', next);
    if (BR && BR.playSound) BR.playSound(next ? 'crystal_on' : 'toggle_off');
    return next;
  }

  function install(bridge) {
    if (bridge && bridge._crystalInstalled) return;
    if (bridge) bridge._crystalInstalled = true;
    BR = bridge || BR;
    injectStyle();
    const mode = storedMode();
    apply(mode, mode === 'crystal');
    try {
      setIntensity(localStorage.getItem('vy_crystal_intensity') || 'medium');
      setReducedMotion(localStorage.getItem('vy_reduced_motion') === '1');
    } catch (e) {}
    if (bridge) bridge.vyCrystalTheme = { isOn, apply, toggle, set: apply, icons, crystalIcon, previewEffects, setIntensity, setReducedMotion, STORE_MODE, CLASS };
    window.VYBORA_CRYSTAL_READY = true;
  }

  window.VYBORA_CRYSTAL = { install, apply, toggle, isOn, set: apply, icons, crystalIcon, previewEffects, setIntensity, setReducedMotion, CLASS, STORE_MODE };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { install(window.VYBORA_BRIDGE || null); });
  document.addEventListener('DOMContentLoaded', () => { injectStyle(); });
})();
