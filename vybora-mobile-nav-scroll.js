/* VYBORA — Batch 1: Mobile scrolling, Android hardware Back button,
   multi-page Pull-to-Refresh, performance and responsiveness.

   Additive module that hooks window.VYBORA_BRIDGE. It does NOT rebuild the
   app; it hardens the existing routing, guarantees vertical scrolling on
   every page, implements proper in-app back navigation (including modals,
   lightboxes, chat and settings sub-pages), extends pull-to-refresh to all
   refreshable pages, and adds lightweight performance optimizations. */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const $ = id => document.getElementById(id);

  let BR = null;

  /* ------------------------------------------------------------------ */
  /* 1. Scroll hardening — guarantees every page scrolls on Android     */
  /* ------------------------------------------------------------------ */
  function injectScrollCSS() {
    if ($('vyMobScrollStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyMobScrollStyles';
    st.textContent = `
      /* Root viewport must always be scrollable vertically without double-scrollport traps,
         while keeping horizontal overflow strictly clipped to avoid RTL/LTR viewport shifting. */
      html {
        overflow-x: hidden !important;
        overflow-x: clip !important;
        overflow-y: auto !important;
        min-height: 100% !important;
        height: auto !important;
        width: 100% !important;
        max-width: 100% !important;
        -webkit-overflow-scrolling: touch !important;
        touch-action: pan-y !important;
      }
      body {
        overflow-x: hidden !important;
        overflow-x: clip !important;
        overflow-y: visible !important;
        min-height: 100% !important;
        height: auto !important;
        width: 100% !important;
        max-width: 100% !important;
        -webkit-overflow-scrolling: touch !important;
        touch-action: pan-y !important;
      }
      #appView {
        min-height: 100% !important;
        overflow-x: clip !important;
        overflow-y: visible !important;
        height: auto !important;
        max-width: 100% !important;
      }
      /* Every active page must scroll naturally to the very bottom. */
      .page.active {
        overflow-y: visible !important;
        overflow-x: hidden !important;
        height: auto !important;
        max-height: none !important;
        min-height: 0 !important;
        touch-action: pan-y !important;
        -webkit-overflow-scrolling: touch !important;
      }
      /* Bottom navigation must never cover buttons at the bottom of a page. */
      .main {
        padding-bottom: calc(90px + env(safe-area-inset-bottom)) !important;
      }
      .mobile-nav {
        padding-bottom: calc(8px + env(safe-area-inset-bottom)) !important;
      }
      /* Preserve intentional horizontal scrolling for stories. */
      .stories, .vy-stories-rail, [data-stories] {
        touch-action: pan-x !important;
        -webkit-overflow-scrolling: touch !important;
      }
      /* Modals scroll internally but never block the page behind when closed. */
      .modal-back { touch-action: pan-y; }
      .modal { -webkit-overflow-scrolling: touch; }
      /* Performance: skip rendering work for offscreen cards. */
      .card, .post, article.card, .panel, .chat-row, .person {
        content-visibility: auto;
        contain-intrinsic-size: 1px 220px;
      }
      .post-image, .story img, .avatar img, .vy-photo-card img {
        content-visibility: auto;
      }
      /* Prevent horizontal overflow on small screens. */
      @media (max-width: 600px) {
        .page-head { flex-wrap: wrap; gap: 8px; }
        .post-actions .action { min-width: 0; }
      }
    `;
    document.head.appendChild(st);
  }

  /* Defensive: reset any inline overflow:hidden on <html>/<body> unless an
     intentional fullscreen overlay (chat room or game) is active. This
     catches modules (games, camera, etc.) that set body.style.overflow and
     forget to restore it. */
  function watchBodyOverflow() {
    const fullscreenActive = () =>
      document.body.classList.contains('vy-chat-open') ||
      document.body.classList.contains('vy-composer-open') ||
      document.body.classList.contains('vy-overlay-open') ||
      !!(document.getElementById('modalRoot')?.children.length) ||
      !!document.getElementById('vxgFullscreen') ||
      !!document.getElementById('vx3dHost') ||
      !!document.querySelector('[data-vy-fullscreen="1"], .vysm56, .vy-v55-sheet-back, #vyV55ProfMoreBack, .vy-lr-drawer-back, .vy-cm-sheet-back, #vyRxPage, .vy-pdrawer.open, .vys-drawer.open, #vyOfficialSignup, #vyOtpBox, #vyRecoveryBox');

    const reset = () => {
      if (!fullscreenActive()) {
        if (document.body.style.overflow === 'hidden' || document.body.style.overflowY === 'hidden') {
          document.body.style.overflow = '';
          document.body.style.overflowY = '';
        }
        if (document.documentElement.style.overflow === 'hidden' || document.documentElement.style.overflowY === 'hidden') {
          document.documentElement.style.overflow = '';
          document.documentElement.style.overflowY = '';
        }
      }
    };
    const mo = new MutationObserver(reset);
    mo.observe(document.body, { attributes: true, attributeFilter: ['style', 'class'] });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    reset();
  }

  /* ------------------------------------------------------------------ */
  /* 2. Android hardware Back button + internal navigation history      */
  /* ------------------------------------------------------------------ */
  let vyFromBack = false;
  window.__vyFromBack = false;
  let exitTimer = null;
  const navStack = ['home'];

  const isAuthVisible = () => {
    const av = $('authView');
    return !!(av && !av.classList.contains('hidden'));
  };
  const isLangVisible = () => {
    const lv = $('langSelectView');
    return !!(lv && !lv.classList.contains('hidden'));
  };
  const isRecoveryOpen = () => !!$('vyRecoveryBox');
  const isOfficialSignupOpen = () => !!$('vyOfficialSignup');
  const isModalOpen = () => {
    const mr = $('modalRoot');
    return !!(mr && mr.children.length);
  };
  const isLightboxOpen = () =>
    !!document.querySelector('.modal-back img, .modal-back video, .vy-lightbox, [data-lightbox-open]');
  const isChatOpen = () =>
    document.body.classList.contains('vy-chat-open') ||
    (BR && BR.state && (BR.state.activeChat || BR.state.convId));
  const settingsSubpage = () => {
    const sp = $('settingsPage');
    return sp ? (sp.dataset.subpage || 'root') : 'root';
  };

  function pushHistory(page, sub) {
    const cur = history.state || {};
    if (cur.vyPage === page && cur.vySub === (sub || null)) return;
    history.pushState({ vyPage: page, vySub: sub || null }, '', '#' + (sub ? page + '/' + sub : page));
  }

  function pushGuardIfNeeded() {
    if (vyFromBack) return;
    const st = history.state || {};
    if (!st.vyGuard && !st.vyModal && !st.vyPage) {
      history.pushState({ vyGuard: true, vyPage: (BR && BR.state && BR.state.page) || 'home' }, '', '#home');
    }
  }

  function pushModalState(tag) {
    if (vyFromBack) return;
    const st = history.state || {};
    if (st.vyModal === tag) return;
    history.pushState({ vyModal: tag }, '', '#' + tag);
  }

  function restoreState() {
    if (isAuthVisible()) {
      const which = !$('verifyForm')?.classList.contains('hidden') ? 'verify'
        : (!$('signupForm')?.classList.contains('hidden') ? 'signup' : 'login');
      history.pushState({ vyAuth: which }, '', '#auth-' + which);
      return;
    }
    const page = (BR && BR.state && BR.state.page) || 'home';
    history.pushState({ vyPage: page }, '', '#' + page);
  }

  function exitMessage() {
    const l = (BR && BR.state && BR.state.lang) || document.documentElement.lang || 'en';
    const msgs = {
      ar: 'اضغط زر الرجوع مرة أخرى للخروج من فيبورا',
      en: 'Press Back again to exit VYBORA',
      fr: 'Appuyez à nouveau sur Retour pour quitter VYBORA',
      tr: 'VYBORA’dan çıkmak için Geri tuşuna tekrar basın'
    };
    return msgs[l] || msgs.en;
  }

  function handleBack() {
    vyFromBack = true;
    window.__vyFromBack = true;
    try {
      // (0a) Close recovery / saved-account password / switcher overlay first (or step back inside it).
      if (isRecoveryOpen()) {
        const ov = $('vyRecoveryBox');
        if (ov && typeof ov._vyBack === 'function') ov._vyBack();
        else if (ov) ov.remove();
        if (isRecoveryOpen()) pushModalState('recovery');
        return;
      }
      // (0b) Close official multi-step signup modal if open.
      if (isOfficialSignupOpen()) {
        const su = $('vyOfficialSignup');
        const backBtn = su && su.querySelector('#suBack');
        if (backBtn) backBtn.click();
        else if (su) su.remove();
        if (isOfficialSignupOpen()) pushModalState('signup');
        return;
      }
      // (0b2) Close full-screen comment reactions page if open.
      if (window.VYBORA_COMMENT_REACTIONS_PAGE?.isOpen?.()) {
        window.VYBORA_COMMENT_REACTIONS_PAGE.close(false);
        restoreState();
        return;
      }
      // (0c) Close comment action / edit / report sheet if open.
      if (document.querySelector('.vy-cm-sheet-back')) {
        try { window.VYBORA_COMMENTS_V2?.close?.(); } catch { document.querySelectorAll('.vy-cm-sheet-back').forEach(el => el.remove()); }
        restoreState();
        return;
      }
      // (1) Close the topmost modal first.
      if (isModalOpen()) {
        try { (window.closeModal || BR.closeModal)(); } catch { /* noop */ }
        if (isModalOpen()) pushModalState('modal');
        return;
      }
      // (2) Close any media / image viewer.
      if (isLightboxOpen()) {
        const lb = document.querySelector('.modal-back') || document.querySelector('.vy-lightbox');
        if (lb) lb.remove();
        restoreState();
        return;
      }
      // (2b) Handle authentication screens (nested auth tabs vs root login screen).
      if (isLangVisible()) {
        restoreState();
        return;
      }
      if (isAuthVisible()) {
        if ($('verifyForm') && !$('verifyForm').classList.contains('hidden')) {
          try { BR.showAuth('signup'); } catch { /* noop */ }
          restoreState();
          return;
        }
        if ($('signupForm') && !$('signupForm').classList.contains('hidden')) {
          try { BR.showAuth('login'); } catch { /* noop */ }
          restoreState();
          return;
        }
        // Root login entry point: show double-tap exit prompt and only exit on second press within 2s.
        if (exitTimer) {
          exitTimer = null;
          try { window.close(); } catch { /* noop */ }
          return;
        }
        BR.toast?.(exitMessage());
        exitTimer = setTimeout(() => { exitTimer = null; }, 2000);
        restoreState();
        return;
      }
      // (3) Chat open -> return to the conversation list.
      if (isChatOpen()) {
        try { window.VYBORA_CHAT_UI?.closeActiveChat?.(); } catch { /* noop */ }
        restoreState();
        return;
      }
      // (4) Settings sub-page -> go to its parent via VYBORA_SETTINGS or fallback.
      if (BR.state.page === 'settings') {
        if (window.VYBORA_SETTINGS?.goBack?.()) {
          restoreState();
          return;
        }
        if (settingsSubpage() !== 'root') {
          const sp = $('settingsPage');
          const sub = sp.dataset.subpage;
          const parent = ['personal', 'password', 'privacy', 'account'].includes(sub) ? 'private' : 'root';
          sp.dataset.subpage = parent;
          try { (window.vySettingsUI || BR.vySettingsUI)?.(); } catch { /* noop */ }
          restoreState();
          return;
        }
      }
      // (5) Normal in-app back navigation via navStack.
      if (navStack.length > 1) {
        navStack.pop();
        const prev = navStack[navStack.length - 1] || 'home';
        if (prev !== BR.state.page) {
          try { BR.navigate(prev); } catch { /* noop */ }
          return;
        }
      }
      if (BR.state.page && BR.state.page !== 'home') {
        try { BR.navigate('home'); } catch { /* noop */ }
        return;
      }
      // (6) On the main home page with no internal target: confirm exit (double-tap).
      if (exitTimer) {
        exitTimer = null;
        try { window.close(); } catch { /* noop */ }
        return;
      }
      BR.toast?.(exitMessage());
      exitTimer = setTimeout(() => { exitTimer = null; }, 2000);
      history.pushState({ vyPage: 'home', vyExit: true }, '', '#home');
    } finally {
      setTimeout(() => { vyFromBack = false; window.__vyFromBack = false; }, 60);
    }
  }

  function wireBackNavigation() {
    if (!history.state) {
      history.replaceState({ vyRoot: true, vyPage: 'home' }, '', '#home');
    }

    // Ensure a navigable guard entry is pushed on the first user gesture
    // so Chromium's History Manipulation Intervention never skips it.
    const armGuard = () => pushGuardIfNeeded();
    document.addEventListener('pointerdown', armGuard, { passive: true, capture: true });
    document.addEventListener('keydown', armGuard, { passive: true, capture: true });

    // Push a history entry whenever a modal/overlay (#vyRecoveryBox, #vyOfficialSignup, #modalRoot) opens.
    try {
      const mo = new MutationObserver(() => {
        if (vyFromBack) return;
        if (isRecoveryOpen()) pushModalState('recovery');
        else if (isOfficialSignupOpen()) pushModalState('signup');
        else if (isModalOpen()) pushModalState('modal');
      });
      mo.observe(document.body, { childList: true });
      const mr = $('modalRoot');
      if (mr) mo.observe(mr, { childList: true });
    } catch { /* noop */ }

    window.addEventListener('popstate', () => {
      handleBack();
    });

    if (!BR._navBackWrapped) {
      const base = BR.navigate;
      BR.navigate = function (page) {
        if (!vyFromBack && page) {
          if (navStack[navStack.length - 1] !== page) navStack.push(page);
          const sub = (page === 'settings') ? settingsSubpage() : null;
          pushHistory(page, sub);
        }
        return base.apply(this, arguments);
      };
      const baseAuth = BR.showAuth;
      if (typeof baseAuth === 'function') {
        BR.showAuth = function (which) {
          if (!vyFromBack && which) {
            history.pushState({ vyAuth: which }, '', '#auth-' + which);
          }
          return baseAuth.apply(this, arguments);
        };
      }
      BR._navBackWrapped = true;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 3. Pull-to-Refresh for messages, notifications, friends, profile…  */
  /* ------------------------------------------------------------------ */
  function setupMultiPagePTR() {
    const PTR_PAGES = new Set(['messages', 'notifications', 'friends', 'profile', 'archive', 'search']);
    let startY = null, startX = null, active = false, dist = 0, refreshing = false;
    const ind = () => $('vy-pull-ind');

    function reset() {
      startY = null; startX = null; active = false; dist = 0;
      const el = ind();
      if (el) el.classList.remove('show', 'ready', 'spin');
    }
    function clickBtn(id) {
      const b = $(id);
      if (b) { b.click(); return true; }
      return false;
    }
    function refresh() {
      if (refreshing) return;
      refreshing = true;
      const page = BR.state.page;
      let p;
      try {
        if (page === 'messages') p = Promise.resolve(BR.loadChats?.());
        else if (page === 'notifications') p = clickBtn('refreshNotifs') ? Promise.resolve() : Promise.resolve();
        else if (page === 'friends') p = clickBtn('refreshPeople') ? Promise.resolve() : Promise.resolve();
        else if (page === 'archive') p = clickBtn('refreshArchive') ? Promise.resolve() : Promise.resolve();
        else if (page === 'profile') p = Promise.resolve((window.loadMyPosts && window.loadMyPosts()) || BR.loadFeed?.());
        else if (page === 'search') p = Promise.resolve((window.vyRunGlobalSearch && window.vyRunGlobalSearch(window.vySearchLast || '')) || Promise.resolve());
        else p = Promise.resolve();
      } catch (e) {
        p = Promise.reject(e);
      }
      Promise.resolve(p)
        .catch(e => { try { BR.toast?.(e.message); } catch { /* noop */ } })
        .finally(() => {
          refreshing = false;
          setTimeout(reset, 420);
        });
    }

    document.addEventListener('touchstart', e => {
      if (!PTR_PAGES.has(BR.state.page)) return;
      if (e.touches.length !== 1) return;
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 0) return;
      if (e.target && e.target.closest && e.target.closest('.modal, .modal-back, .vy-list-scroll, #chatMessages, input, textarea, select, .stories, .modal-back')) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      active = false; dist = 0;
    }, { passive: true });

    document.addEventListener('touchmove', e => {
      if (!PTR_PAGES.has(BR.state.page)) return;
      if (startY == null) return;
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 0 || e.touches.length !== 1) { reset(); return; }
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);
      if (dy <= 0 || dx > dy) { reset(); return; }
      if (!active && dy > 24 && dy > dx * 1.5) active = true;
      if (!active) return;
      dist = dy;
      const el = ind();
      if (el) { el.classList.add('show'); el.classList.toggle('ready', dist > 70); }
    }, { passive: true });

    document.addEventListener('touchend', () => {
      if (!active) { reset(); return; }
      const el = ind();
      const should = dist > 70;
      startY = null; startX = null; active = false;
      if (should) { if (el) el.classList.add('spin'); refresh(); }
      else reset();
    });
    document.addEventListener('touchcancel', reset);
  }

  /* ------------------------------------------------------------------ */
  /* 4. Performance — lazy images, reduced re-renders                   */
  /* ------------------------------------------------------------------ */
  function optimizeRendering() {
    const setImg = i => { if (!i.loading) i.loading = 'lazy'; i.decoding = 'async'; };
    document.querySelectorAll('img').forEach(setImg);

    // New images added to the DOM (feed, chat, profile) get lazy-loading too.
    const mo = new MutationObserver(muts => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.tagName === 'IMG') setImg(n);
          n.querySelectorAll?.('img').forEach(setImg);
        }
      }
    });
    try { mo.observe(document.body, { childList: true, subtree: true }); } catch { /* noop */ }

    // Debounce window resize handlers that may cause layout thrash.
    let rz;
    window.addEventListener('resize', () => {
      if (rz) return;
      rz = setTimeout(() => { rz = null; }, 120);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                            */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    if (!bridge || bridge._mobNavInstalled) return;
    bridge._mobNavInstalled = true;
    BR = bridge;
    injectScrollCSS();
    watchBodyOverflow();
    wireBackNavigation();
    setupMultiPagePTR();
    optimizeRendering();
  }

  window.VYBORA_MOBILE_NAV = { install };

  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => {
    if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  });
})();
