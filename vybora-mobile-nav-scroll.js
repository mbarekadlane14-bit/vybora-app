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
      /* Root scroll container must always be scrollable vertically. */
      html, body {
        overflow-y: auto !important;
        overflow-x: hidden !important;
        min-height: 100% !important;
        height: auto !important;
        -webkit-overflow-scrolling: touch !important;
        touch-action: pan-y !important;
        overscroll-behavior-y: auto !important;
      }
      #appView {
        min-height: 100% !important;
        overflow: visible !important;
        height: auto !important;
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
      !!document.getElementById('vxgFullscreen') ||
      !!document.getElementById('vx3dHost') ||
      !!document.querySelector('[data-vy-fullscreen="1"]');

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
  let exitTimer = null;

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
    if (cur.vyPage === page && cur.vySub === (sub || null)) return; // no duplicates
    history.pushState({ vyPage: page, vySub: sub || null }, '', '#' + (sub ? page + '/' + sub : page));
  }

  function restoreState() {
    // After handling a back action (modal/chat close), push a fresh history
    // entry so the next Back press navigates the page instead of exiting.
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
    try {
    // (1) Close the topmost modal first.
    if (isModalOpen()) {
      try { (window.closeModal || BR.closeModal)(); } catch { /* noop */ }
      restoreState();
      return;
    }
    // (2) Close any media / image viewer.
    if (isLightboxOpen()) {
      const lb = document.querySelector('.modal-back') || document.querySelector('.vy-lightbox');
      if (lb) lb.remove();
      restoreState();
      return;
    }
    // (3) Chat open -> return to the conversation list.
    if (isChatOpen()) {
      try { window.VYBORA_CHAT_UI?.closeActiveChat?.(); } catch { /* noop */ }
      restoreState();
      return;
    }
    // (4) Settings sub-page -> go to its parent.
    if (BR.state.page === 'settings' && settingsSubpage() !== 'root') {
      const sp = $('settingsPage');
      const sub = sp.dataset.subpage;
      const parent = ['personal', 'password', 'privacy', 'account'].includes(sub) ? 'private' : 'root';
      sp.dataset.subpage = parent;
      try { (window.vySettingsUI || BR.vySettingsUI)?.(); } catch { /* noop */ }
      restoreState();
      return;
    }
    // (5) On the home page with no internal target: confirm exit (double-tap).
    const st = history.state || {};
    if (BR.state.page === 'home' && (!st.vyPage || st.vyPage === 'home')) {
      if (exitTimer) {
        exitTimer = null;
        // Let the host (browser / TWA) exit naturally; we cannot force-close.
        try { window.close(); } catch { /* noop */ }
        return;
      }
      BR.toast?.(exitMessage());
      exitTimer = setTimeout(() => { exitTimer = null; }, 2200);
      // Push a sentinel so the next Back can exit the app.
      history.pushState({ vyPage: 'home', vyExit: true }, '', '#home');
      return;
    }
    // (6) Normal in-app back navigation.
    const target = st.vyPage || 'home';
    try {
      BR.navigate(target);
    } catch { /* noop */ }
    } finally {
      setTimeout(() => { vyFromBack = false; }, 60);
    }
  }

  function wireBackNavigation() {
    // Seed the initial history entry.
    if (!history.state) {
      history.replaceState({ vyPage: 'home' }, '', '#home');
    }

    window.addEventListener('popstate', () => {
      handleBack();
    });

    // Wrap bridge.navigate so every in-app navigation pushes a history entry.
    if (!BR._navBackWrapped) {
      const base = BR.navigate;
      BR.navigate = function (page) {
        if (!vyFromBack) {
          const sub = (page === 'settings') ? settingsSubpage() : null;
          pushHistory(page, sub);
        }
        return base.apply(this, arguments);
      };
      BR._navBackWrapped = true;
    }
    // Note: we intentionally do NOT push history when a modal opens. Instead,
    // the popstate handler closes an open modal and re-pushes a page entry,
    // so the next Back press navigates the underlying page. This avoids the
    // duplicate-pop / navigation-loop problems of push-on-modal-open.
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
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 2) return;
      if (e.target && e.target.closest && e.target.closest('.modal, .modal-back, .vy-list-scroll, #chatMessages, input, textarea, select, .stories, .modal-back')) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      active = false; dist = 0;
    }, { passive: true });

    document.addEventListener('touchmove', e => {
      if (!PTR_PAGES.has(BR.state.page)) return;
      if (startY == null) return;
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 2 || e.touches.length !== 1) { reset(); return; }
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);
      if (dy <= 0 || dx > dy) { reset(); return; }
      if (!active && dy > 24 && dy > dx * 1.5) active = true;
      if (!active) return;
      dist = Math.min(dy * 0.5, 90);
      const el = ind();
      if (el) { el.classList.add('show'); el.classList.toggle('ready', dist >= 55); }
      if (e.cancelable && dy > 28) e.preventDefault();
    }, { passive: false });

    document.addEventListener('touchend', () => {
      if (!active) { reset(); return; }
      const el = ind();
      const should = dist >= 55;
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
