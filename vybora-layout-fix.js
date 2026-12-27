/* VYBORA Mobile Responsive Layout, OTP Stacking, Searchbar & AI Icon Cleanup */
(() => {
  'use strict';

  function injectLayoutStyles() {
    if (document.getElementById('vyLayoutFixStyles')) return;
    const style = document.createElement('style');
    style.id = 'vyLayoutFixStyles';
    style.textContent = `
      /* Clean stacked email + Send Code above 8 OTP boxes */
      #vyOfficialSignup .vy-su-email-row {
        display: flex !important;
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 8px !important;
        width: 100% !important;
        margin-bottom: 12px !important;
      }
      #vyOfficialSignup .vy-su-email-row input,
      #vyOfficialSignup .vy-su-email-row button {
        width: 100% !important;
        min-width: 0 !important;
        box-sizing: border-box !important;
      }
      #vyOfficialSignup #otpBoxes {
        display: grid !important;
        grid-template-columns: repeat(8, minmax(0, 1fr)) !important;
        gap: 5px !important;
        width: 100% !important;
        direction: ltr !important;
        margin: 0 auto 10px !important;
      }
      #vyOfficialSignup .otp-digit {
        width: 100% !important;
        min-width: 0 !important;
        height: 44px !important;
        padding: 0 !important;
        text-align: center !important;
      }
      /* Keep AI mascot speech bubble inside viewport in both RTL and LTR */
      #vxAiMascot .vx-ai-bubble {
        right: 0;
        left: auto;
      }
      #vxAiMascot .vx-ai-bubble:after {
        right: 20px;
        left: auto;
      }
      /* Topbar & searchbox stability across breakpoints */
      @media (max-width: 1200px) and (min-width: 901px) {
        .top-left { min-width: auto !important; }
        .topnav button { width: 54px !important; }
        .searchbox { max-width: 280px !important; min-width: 140px !important; }
      }
      @media (max-width: 900px) {
        .topbar {
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 8px !important;
          padding: env(safe-area-inset-top, 0px) max(10px, env(safe-area-inset-right, 0px)) 0 max(10px, env(safe-area-inset-left, 0px)) !important;
          height: calc(58px + env(safe-area-inset-top, 0px)) !important;
          min-height: calc(58px + env(safe-area-inset-top, 0px)) !important;
        }
        .top-left { min-width: 0 !important; flex: 0 0 auto !important; overflow: hidden !important; }
        .top-left .brand-name { display: none !important; }
        .searchbox {
          flex: 1 1 0% !important;
          min-width: 0 !important;
          max-width: none !important;
          width: auto !important;
          height: 40px !important;
          padding: 0 10px !important;
          gap: 6px !important;
        }
        .searchbox input {
          flex: 1 1 0% !important;
          min-width: 0 !important;
          width: 100% !important;
          font-size: 13.5px !important;
          text-overflow: ellipsis !important;
        }
        .topnav { display: none !important; }
        .top-actions { flex: 0 0 auto !important; gap: 6px !important; margin-inline-start: 0 !important; }
      }
      @media (max-width: 420px) {
        #vyOfficialSignup #otpBoxes { gap: 3px !important; }
        #vyOfficialSignup .otp-digit { height: 38px !important; font-size: 15px !important; border-radius: 8px !important; }
        .top-actions .iconbtn { width: 36px !important; height: 36px !important; }
        .top-actions .avatar { width: 36px !important; height: 36px !important; }
      }
      /* Mobile chat input bar: keep the text box, mic (🎙), handwriting, media
         and Send (إرسال) buttons inside 100% viewport width without overflow. */
      #chatView .chat-compose,
      #aiPage .chat-compose {
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        gap: 6px !important;
        width: 100% !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
        overflow-x: hidden !important;
      }
      #chatView .chat-compose .vy-chat-extra {
        display: flex !important;
        align-items: center !important;
        flex-wrap: wrap !important;
        gap: 6px !important;
        flex: 0 0 auto !important;
      }
      #chatView .chat-compose #chatInput,
      #aiPage .chat-compose #aiInput {
        flex: 1 1 130px !important;
        min-width: 0 !important;
        width: auto !important;
      }
      #chatView .chat-compose #sendMessage,
      #chatView .chat-compose .iconbtn,
      #chatView .chat-compose .vy-chat-extra .iconbtn {
        flex: 0 0 auto !important;
      }
      /* Ensure global toasts/alerts always render above all modals and overlays */
      #toast, .toast {
        z-index: 2147483647 !important;
      }
      .vy-pull-ind {
        z-index: 2147483000 !important;
      }
      @media (max-width: 560px) {
        #chatView .chat-compose { gap: 5px !important; padding-inline: 6px !important; }
        #chatView .chat-compose .iconbtn { width: 36px !important; height: 36px !important; border-radius: 11px !important; }
        #chatView .chat-compose .vy-chat-extra { order: 2 !important; flex: 1 1 100% !important; gap: 4px !important; }
        #chatView .chat-compose .vy-chat-extra .iconbtn { width: 32px !important; height: 32px !important; font-size: 15px !important; }
        #chatView .chat-compose #chatInput { order: 3 !important; flex: 1 1 110px !important; }
        #chatView .chat-compose #recordVoice { order: 3 !important; }
        #chatView .chat-compose #sendMessage { order: 4 !important; }
      }
      /* Unblock vertical scrolling on mobile across #appView, Settings, Profile, and Menus
         while strictly clipping horizontal overflow so RTL/LTR viewports never shift sideways. */
      html {
        overflow-x: hidden !important;
        overflow-x: clip !important;
        overflow-y: auto !important;
        height: auto !important;
        min-height: 100%;
        width: 100%;
        max-width: 100%;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-y;
      }
      body {
        overflow-x: hidden !important;
        overflow-x: clip !important;
        overflow-y: visible !important;
        height: auto !important;
        min-height: 100%;
        width: 100%;
        max-width: 100%;
        position: relative;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-y;
      }
      body.vy-chat-open,
      body.vy-composer-open,
      body.vy-overlay-open {
        overflow: hidden !important;
        overscroll-behavior: none !important;
      }
      #appView, .layout, .main, .page.active,
      #settingsPage, #profilePage, #morePage, #friendsPage, #notificationsPage {
        overflow-y: visible !important;
        overflow-x: clip !important;
        height: auto !important;
        max-height: none !important;
        max-width: 100% !important;
        min-width: 0 !important;
        touch-action: pan-y;
        -webkit-overflow-scrolling: touch;
      }
      /* Prevent flex/grid children from forcing horizontal scroll on mobile */
      .post, .card, .panel, .comment, .comment-area, .comment-form, .comment-bubble,
      .post-head, .post-head .meta, .post-stats, .post-actions,
      .profile-info, .profile-info .details, .vys-stage-layout, .vys-workspace {
        min-width: 0;
        max-width: 100%;
      }
      .comment-form input, .vy-inline-reply input, .composer textarea {
        min-width: 0 !important;
      }
      .comment-bubble, .post-content {
        overflow-wrap: anywhere;
        word-break: break-word;
      }
      @media (max-width: 900px) {
        .main { padding-bottom: calc(108px + env(safe-area-inset-bottom)) !important; }
      }
      /* Ensure display names and presence labels never break layouts */
      .post-name, .vy-ch-name, .vy-lr-part-row b {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      /* Contrast-safe dark-mode reaction/action pills */
      body.dark .vy-react-pill,
      body.vy-royal-ui .vy-react-pill,
      body.dark .vy-react-picker,
      body.vy-royal-ui .vy-react-picker {
        background: rgba(27, 15, 58, 0.96) !important;
        border-color: rgba(168, 85, 247, 0.38) !important;
        color: #f6f3ff !important;
      }
      body.dark .vy-react-pop,
      body.vy-royal-ui .vy-react-pop {
        background: rgba(27, 15, 58, 0.96) !important;
        border-color: rgba(168, 85, 247, 0.38) !important;
      }
      /* Prevent horizontal overflow on feed tabs */
      #vyFeedFilterBar {
        display: flex;
        flex-wrap: nowrap;
        overflow-x: auto;
        scrollbar-width: none;
        gap: 8px;
        -webkit-overflow-scrolling: touch;
      }
      #vyFeedFilterBar::-webkit-scrollbar { display: none; }
      #vyFeedFilterBar .vys-pill-btn { flex: 0 0 auto; min-height: 38px; padding: 7px 14px; }
      /* Desktop: keep minimal royal 4-icon bar visible (only hide legacy non-royal mobile nav) */
      @media (min-width: 900px) {
        #mobileNav.mobile-nav:not(.vy-royal-bottom-nav),
        .mobile-nav:not(.vy-royal-bottom-nav) {
          display: none !important;
          visibility: hidden !important;
          pointer-events: none !important;
        }
        .main { padding-bottom: calc(92px + env(safe-area-inset-bottom)) !important; }
      }
      /* Hide pull-to-refresh spinner completely at rest */
      .vy-pull-ind {
        display: none !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      .vy-pull-ind.show,
      .vy-pull-ind.spin {
        display: grid !important;
        opacity: 1 !important;
        visibility: visible !important;
      }
      /* Clear publish success banner */
      .vy-pub-banner {
        position: fixed;
        top: 76px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 180;
        background: linear-gradient(135deg, #16a34a, #0d9488);
        color: #fff;
        font-weight: 800;
        font-size: 14px;
        padding: 11px 20px;
        border-radius: 999px;
        box-shadow: 0 10px 28px rgba(13, 148, 136, .35);
        display: flex;
        align-items: center;
        gap: 8px;
        animation: vyPubSlide .25s ease-out;
      }
      /* Accessibility & UX polish: comfortable touch targets, modal fit, pressed/disabled states */
      .btn, .action, .vy-main-react, .vy-settings-tile, .vx-menu-tile {
        min-height: 40px;
      }
      .btn:active, .iconbtn:active, .action:active {
        transform: scale(0.97);
      }
      button:disabled, .btn:disabled {
        opacity: 0.58;
        cursor: not-allowed;
        pointer-events: none;
      }
      .modal {
        max-height: calc(var(--vy-vvh, 100dvh) - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }
      @keyframes vyPubSlide { from { opacity: 0; transform: translate(-50%, -14px); } to { opacity: 1; transform: translate(-50%, 0); } }
    `;
    document.head.appendChild(style);
  }

  function bindGlobalVisualViewport() {
    if (window._vyGlobalViewportBound) return;
    window._vyGlobalViewportBound = true;
    const sync = () => {
      const vv = window.visualViewport;
      const h = vv ? vv.height : window.innerHeight;
      const w = vv ? vv.width : window.innerWidth;
      const kb = Math.max(0, window.innerHeight - h - (vv ? vv.offsetTop : 0));
      const root = document.documentElement.style;
      root.setProperty('--vy-vvh', Math.round(h) + 'px');
      root.setProperty('--vy-vvw', Math.round(w) + 'px');
      root.setProperty('--vy-kb-h', Math.round(kb) + 'px');
      document.body?.classList.toggle('vy-kb-open', kb > 120);
      // Prevent accidental horizontal viewport pan in Android WebView / RTL.
      if (window.scrollX !== 0 || document.documentElement.scrollLeft !== 0) {
        window.scrollTo(0, window.scrollY);
      }
    };
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', sync, { passive: true });
      window.visualViewport.addEventListener('scroll', sync, { passive: true });
    }
    window.addEventListener('resize', sync, { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(sync, 120), { passive: true });
    sync();
  }

  function bindOverlayScrollLock() {
    if (window._vyOverlayLockBound) return;
    window._vyOverlayLockBound = true;
    const check = () => {
      const modalOpen = !!(document.getElementById('modalRoot')?.children.length);
      const anyOverlay = modalOpen ||
        document.body.classList.contains('vy-chat-open') ||
        document.body.classList.contains('vy-composer-open') ||
        !!document.querySelector('.vysm56, .vy-v55-sheet-back, #vyV55ProfMoreBack, .vy-lr-drawer-back, .vy-cm-sheet-back, #vyRxPage, .vy-pdrawer.open, .vys-drawer.open, #vyOfficialSignup, #vyOtpBox, #vyRecoveryBox');
      document.body.classList.toggle('vy-overlay-open', anyOverlay);
    };
    const mo = new MutationObserver(check);
    const start = () => {
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
      check();
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
  }

  function removeDuplicateAiIcons() {
    const mascots = document.querySelectorAll('#vxAiMascot');
    for (let i = 1; i < mascots.length; i++) {
      mascots[i].remove();
    }
  }

  function applyFixes() {
    injectLayoutStyles();
    bindGlobalVisualViewport();
    bindOverlayScrollLock();
    removeDuplicateAiIcons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyFixes);
  } else {
    applyFixes();
  }
  window.addEventListener('load', applyFixes);

  window.VYBORA_LAYOUT = { applyFixes, removeDuplicateAiIcons };
})();
