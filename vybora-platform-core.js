/* VYBORA Platform Core — Navigation Restoration, Personal Profile LIVE,
 * Responsive Consistency across Mobile/Tablet/Laptop/Desktop, and Touch Gestures.
 * Additive, modular, RTL/LTR aware, zero duplicate listeners.
 */
(() => {
  'use strict';

  let BR = null;
  let restoredForUid = null;
  let isRestoring = false;

  const $ = id => document.getElementById(id);
  const esc = s => (BR && BR.safe) ? BR.safe(s) : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const uid = () => BR?.state?.user?.id || BR?.state?.session?.user?.id || null;
  const lang = () => (BR?.state?.lang || document.documentElement.lang || 'en').slice(0, 2);
  const isRtl = () => document.documentElement.dir === 'rtl';

  function L(ar, en, fr, tr) {
    const l = lang();
    if (l === 'ar') return ar;
    if (l === 'fr') return fr || en;
    if (l === 'tr') return tr || en;
    return en;
  }

  /* ------------------------------------------------------------------ */
  /* 1. Responsive & Personal LIVE Styles (Mobile, Tablet, Laptop, PC)   */
  /* ------------------------------------------------------------------ */
  function injectPlatformStyles() {
    if ($('vyPlatformCoreStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyPlatformCoreStyles';
    st.textContent = `
      /* Fix 701px-899px tablet gap: show mobile-nav up to 899px & keep topbar balanced */
      @media (max-width: 899px) {
        .mobile-nav {
          display: flex !important;
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          z-index: 40;
          background: var(--surface);
          border-top: 1px solid var(--line);
          justify-content: space-around;
          padding: 7px 3px calc(7px + env(safe-area-inset-bottom));
        }
        .left-side { display: none !important; }
        .layout { display: block !important; margin: 12px auto !important; padding: 0 10px !important; }
      }
      @media (max-width: 380px) {
        .topbar { padding: 0 8px !important; gap: 5px !important; }
        .top-actions { gap: 4px !important; }
        .top-actions .iconbtn, .top-actions .avatar { width: 32px !important; height: 32px !important; }
        .mobile-nav button { min-width: 42px !important; font-size: 9.5px !important; }
      }
      /* Tablet & Laptop (900px-1200px) */
      @media (min-width: 900px) and (max-width: 1180px) {
        .layout { grid-template-columns: 220px minmax(0, 1fr) !important; gap: 16px !important; }
        .right-side { display: none !important; }
      }
      /* Profile action buttons & tabs responsiveness */
      .vy-personal-live-btn {
        background: linear-gradient(135deg, #ff3b6b, #7257e8) !important;
        color: #fff !important;
        border: 0 !important;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-weight: 800;
        box-shadow: 0 6px 18px rgba(255, 59, 107, .28);
      }
      .vy-personal-live-btn:hover { filter: brightness(1.08); }
      .vy-profile-own-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      #profilePage .tabs, .vys-tabs {
        overflow-x: auto;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch;
        flex-wrap: nowrap;
      }
      #profilePage .tabs::-webkit-scrollbar, .vys-tabs::-webkit-scrollbar { display: none; }
      #profilePage .tabs button { white-space: nowrap; flex: 0 0 auto; }

      /* Mobile/Tablet Personal Drawer (RTL & LTR safe) */
      .vy-pdrawer-btn {
        display: none;
        width: 36px;
        height: 36px;
        border-radius: 11px;
        background: var(--surface2);
        color: var(--text);
        place-items: center;
        flex: 0 0 auto;
      }
      @media (max-width: 899px) {
        .vy-pdrawer-btn { display: grid; }
        body.vy-stage-mode .vy-pdrawer-btn { display: grid !important; }
      }
      .vy-pdrawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(5, 4, 14, .55);
        backdrop-filter: blur(3px);
        z-index: 210;
        opacity: 0;
        pointer-events: none;
        transition: opacity .22s ease;
      }
      .vy-pdrawer-overlay.open { opacity: 1; pointer-events: auto; }
      .vy-pdrawer {
        position: fixed;
        top: 0;
        bottom: 0;
        width: min(300px, 84vw);
        background: var(--surface);
        border-inline-end: 1px solid var(--line);
        z-index: 215;
        display: flex;
        flex-direction: column;
        box-shadow: 0 18px 48px rgba(0, 0, 0, .35);
        transition: transform .24s cubic-bezier(.22, .61, .36, 1), visibility .24s ease;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: max(14px, env(safe-area-inset-top, 0px)) 14px max(14px, env(safe-area-inset-bottom, 0px));
        gap: 10px;
        visibility: hidden;
        pointer-events: none;
      }
      html[dir="ltr"] .vy-pdrawer, html:not([dir="rtl"]) .vy-pdrawer { left: 0; transform: translateX(-105%); }
      html[dir="rtl"] .vy-pdrawer { right: 0; transform: translateX(105%); }
      .vy-pdrawer.open { transform: translateX(0) !important; visibility: visible; pointer-events: auto; }
      .vy-pdrawer-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--line);
      }
      .vy-pdrawer-list { display: grid; gap: 4px; }
      /* Swipe-down modal handle */
      .modal-back .modal { transition: transform .18s ease, opacity .18s ease; }
      .vy-sheet-handle {
        width: 40px;
        height: 4px;
        border-radius: 999px;
        background: var(--line);
        margin: 0 auto 10px;
        display: none;
      }
      @media (max-width: 899px) {
        .vy-sheet-handle { display: block; }
      }
    `;
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------------ */
  /* 2. Persistent Last Active Application Location Restoration         */
  /* ------------------------------------------------------------------ */
  const VALID_PERSONAL_PAGES = new Set([
    'home', 'friends', 'stages', 'messages', 'notifications', 'profile',
    'more', 'settings', 'archive', 'games', 'studio', 'ai', 'reels', 'music', 'admin'
  ]);

  function locKey(u) { return 'vybora_last_loc_' + (u || uid() || 'anon'); }

  function readSavedLocation() {
    try {
      const raw = localStorage.getItem(locKey());
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function saveLocation(patch = {}) {
    const me = uid();
    if (!me || isRestoring) return;
    const isStage = !!(window.VYBORA_STAGE?.isActingAsStage?.() || document.body.classList.contains('vy-stage-mode'));
    const activeStage = window.VYBORA_STAGE?.getActive?.() || {};
    const stageState = window.VYBORA_STAGE?._state || {};
    const curPage = BR?.state?.page || 'home';
    const settingsPage = $('settingsPage');
    const prev = readSavedLocation() || {};

    const next = {
      ...prev,
      mode: isStage ? 'stage' : 'personal',
      page: isStage ? 'stageView' : (VALID_PERSONAL_PAGES.has(curPage) ? curPage : (prev.page || 'home')),
      activeChatId: (!isStage && curPage === 'messages' && BR?.state?.activeChat) ? BR.state.activeChat : (curPage === 'messages' ? prev.activeChatId : null),
      activeChatTitle: (!isStage && curPage === 'messages' && $('chatTitle')?.textContent) ? $('chatTitle').textContent : (curPage === 'messages' ? prev.activeChatTitle : null),
      settingsSubpage: (!isStage && curPage === 'settings' && settingsPage) ? (settingsPage.dataset.subpage || 'root') : null,
      stageId: isStage ? (activeStage.stageId || stageState.viewingStageId || prev.stageId || null) : prev.stageId || null,
      stageTab: isStage ? (stageState.stageTab || 'overview') : (prev.stageTab || 'overview'),
      stageSettingsSection: isStage ? (stageState.stageSettingsSection || 'general') : (prev.stageSettingsSection || 'general'),
      updatedAt: Date.now(),
      ...patch
    };

    try { localStorage.setItem(locKey(me), JSON.stringify(next)); } catch {}
  }

  async function restoreLastLocation() {
    const me = uid();
    if (!me || restoredForUid === me) return;
    restoredForUid = me;

    // Respect explicit deep link if present in URL
    const hash = location.hash || '';
    const search = location.search || '';
    if (/[#?&]stage=[0-9a-f-]{20,}/i.test(hash + search)) return;

    const saved = readSavedLocation();
    const stageApi = window.VYBORA_STAGE;
    const activeInfo = stageApi?.getActive?.() || { type: 'personal', stageId: null };

    isRestoring = true;
    try {
      // Ensure stages are loaded before deciding Stage vs Personal restoration
      if (stageApi?.refresh) {
        await stageApi.refresh().catch(() => {});
      }

      const myStages = stageApi?.getMyStages?.() || [];
      const targetStageId = (activeInfo.type === 'stage' && activeInfo.stageId)
        ? activeInfo.stageId
        : (saved?.mode === 'stage' && saved.stageId ? saved.stageId : null);

      if (targetStageId) {
        const found = myStages.find(s => String(s.id) === String(targetStageId));
        if (found && stageApi?.restoreStageView) {
          await stageApi.restoreStageView(found.id, saved?.stageTab || 'overview', saved?.stageSettingsSection || 'general');
          return;
        }
        // Stage was deleted or access revoked — safely clear to personal
        if (stageApi?.isActingAsStage?.()) {
          try { localStorage.setItem('vy_stage_active', JSON.stringify({ type: 'personal', stageId: null })); } catch {}
        }
        if (saved?.mode === 'stage') {
          BR?.toast?.(L('لم يعد هذا المسرح متاحاً، تم نقلك لحسابك الشخصي.', 'That Stage is no longer accessible. Switched to personal account.', 'Cette Stage n’est plus accessible.', 'Bu Stage artık erişilebilir değil.'));
          BR?.navigate?.('stages');
          return;
        }
      }

      // Restore personal location
      if (saved && saved.mode === 'personal' && saved.page && VALID_PERSONAL_PAGES.has(saved.page)) {
        if (saved.page === 'admin' && !(BR?.isAdmin?.())) {
          BR?.navigate?.('home');
          return;
        }
        if (saved.page === 'settings' && saved.settingsSubpage) {
          const sp = $('settingsPage');
          if (sp) sp.dataset.subpage = saved.settingsSubpage;
        }
        if (saved.page !== 'home') {
          BR?.navigate?.(saved.page);
        }
        if (saved.page === 'messages' && saved.activeChatId && typeof BR?.openChat === 'function') {
          setTimeout(() => {
            try { BR.openChat(saved.activeChatId, saved.activeChatTitle || ''); } catch {}
          }, 120);
        }
      }
    } finally {
      isRestoring = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 3. Personal Profile LIVE Button & Tab                              */
  /* ------------------------------------------------------------------ */
  const LIVE_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>';

  function ensurePersonalLiveUI() {
    const page = $('profilePage');
    if (!page) return;
    const isOwn = !BR?.state?.viewingProfile || String(BR.state.viewingProfile.id) === String(uid());
    const info = page.querySelector('.profile-info');
    const editBtn = $('editProfile');

    if (!isOwn) {
      $('vyProfileOwnActions')?.remove();
      return;
    }

    // Wrap Edit Profile + LIVE button cleanly on own profile
    if (info && editBtn) {
      let ownBox = $('vyProfileOwnActions');
      if (!ownBox) {
        ownBox = document.createElement('div');
        ownBox.id = 'vyProfileOwnActions';
        ownBox.className = 'vy-profile-own-actions';
        editBtn.parentNode.insertBefore(ownBox, editBtn);
        ownBox.appendChild(editBtn);
      }
      ownBox.classList.toggle('hidden', !isOwn);

      let liveBtn = $('vyPersonalLiveBtn');
      if (isOwn && !liveBtn) {
        liveBtn = document.createElement('button');
        liveBtn.type = 'button';
        liveBtn.id = 'vyPersonalLiveBtn';
        liveBtn.className = 'btn vy-personal-live-btn';
        liveBtn.innerHTML = `${LIVE_SVG} <span>${esc(L('لايف', 'LIVE', 'LIVE', 'Canlı'))}</span>`;
        liveBtn.onclick = () => {
          if (window.VYBORA_STAGE_LIVE?.openPersonalLiveEditor) {
            window.VYBORA_STAGE_LIVE.openPersonalLiveEditor(() => {
              if ($('vyPersonalLiveTabBtn')?.classList.contains('active')) showPersonalLiveTab();
            });
          } else {
            BR?.toast?.(L('وحدة البث المباشر غير متاحة', 'Live module unavailable', 'Module Live indisponible', 'Canlı yayın modülü yok'));
          }
        };
        ownBox.appendChild(liveBtn);
      }
    }

    // Keep profile tabs clean (4 tabs only managed by VYBORA_ROYAL_UI; Live tab stays accessible via ⋮ menu)
    const tabs = page.querySelector('.tabs');
    if (tabs) {
      const btns = [...tabs.querySelectorAll('button')];
      btns.forEach(b => {
        if (!b.dataset.vyLiveHooked) {
          b.dataset.vyLiveHooked = '1';
          b.addEventListener('click', () => {
            $('vyPersonalLivePanel')?.classList.add('hidden');
          });
        }
      });
    }
  }

  function showPersonalLiveTab() {
    const page = $('profilePage');
    if (!page) return;
    const tabs = page.querySelector('.tabs');
    tabs?.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    $('vyPersonalLiveTabBtn')?.classList.add('active');
    $('myPosts')?.classList.add('hidden');
    $('vyAboutPanel')?.classList.add('hidden');

    let panel = $('vyPersonalLivePanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'vyPersonalLivePanel';
      page.appendChild(panel);
    }
    panel.classList.remove('hidden');
    const targetUid = BR?.state?.viewingProfile?.id || uid();
    const isOwn = !BR?.state?.viewingProfile || String(BR.state.viewingProfile.id) === String(uid());
    if (targetUid && window.VYBORA_STAGE_LIVE?.renderPersonalLiveTab) {
      window.VYBORA_STAGE_LIVE.renderPersonalLiveTab(panel, targetUid, isOwn);
    } else {
      panel.innerHTML = `<div class="card empty">${esc(L('البث المباشر غير متاح', 'Live unavailable', 'Live indisponible', 'Canlı yayın yok'))}</div>`;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 4. Mobile/Tablet Personal Navigation Drawer & Topbar Button        */
  /* ------------------------------------------------------------------ */
  function ensurePersonalDrawer() {
    const actions = document.querySelector('.topbar .top-actions');
    if (actions && !$('vyPersonalDrawerBtn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'vyPersonalDrawerBtn';
      btn.className = 'vy-pdrawer-btn';
      btn.setAttribute('aria-label', L('القائمة', 'Menu', 'Menu', 'Menü'));
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
      btn.onclick = openPersonalDrawer;
      actions.appendChild(btn);
    }

    if (!$('vyPersonalDrawerHost')) {
      const host = document.createElement('div');
      host.id = 'vyPersonalDrawerHost';
      host.innerHTML = `
        <div class="vy-pdrawer-overlay" id="vyPersonalDrawerOverlay"></div>
        <aside class="vy-pdrawer" id="vyPersonalDrawer" role="dialog" aria-modal="true" aria-label="${esc(L('التنقل', 'Navigation', 'Navigation', 'Navigasyon'))}">
          <div class="vy-pdrawer-head">
            <div class="brand"><span class="logo" style="width:34px;height:34px;font-size:18px">V</span><span>VYBORA</span></div>
            <button type="button" class="iconbtn" id="vyPersonalDrawerClose" aria-label="Close">✕</button>
          </div>
          <div id="vyPersonalDrawerProfile" class="profile-mini"></div>
          <div id="vyPersonalDrawerList" class="vy-pdrawer-list"></div>
        </aside>
      `;
      document.body.appendChild(host);
      host.querySelector('#vyPersonalDrawerOverlay').onclick = closePersonalDrawer;
      host.querySelector('#vyPersonalDrawerClose').onclick = closePersonalDrawer;

      // Swipe-to-close drawer
      const drawer = host.querySelector('#vyPersonalDrawer');
      let sx = 0, sy = 0;
      drawer.addEventListener('touchstart', e => {
        sx = e.touches?.[0]?.clientX || 0;
        sy = e.touches?.[0]?.clientY || 0;
      }, { passive: true });
      drawer.addEventListener('touchend', e => {
        const ex = e.changedTouches?.[0]?.clientX || 0;
        const ey = e.changedTouches?.[0]?.clientY || 0;
        const dx = ex - sx;
        const dy = Math.abs(ey - sy);
        if (Math.abs(dx) > dy * 1.4) {
          if ((isRtl() && dx > 60) || (!isRtl() && dx < -60)) closePersonalDrawer();
        }
      }, { passive: true });
    }
  }

  function openPersonalDrawer() {
    ensurePersonalDrawer();
    const host = $('vyPersonalDrawerHost');
    if (!host) return;
    const isStage = !!(window.VYBORA_STAGE?.isActingAsStage?.() || document.body.classList.contains('vy-stage-mode'));
    const activeStage = isStage ? window.VYBORA_STAGE?.getActive?.()?.stage : null;
    const p = BR?.state?.profile || {};
    const name = activeStage ? (activeStage.name || 'VYBORA Stage') : (p.full_name || BR?.state?.user?.email?.split('@')[0] || 'VYBORA User');
    const avatarUrl = activeStage ? (activeStage.avatar_url || activeStage.logo_url || '') : p.avatar_url;
    const subLabel = activeStage ? L('مسرح نشط (Stage)', 'Active Stage', 'Stage actif', 'Aktif Stage') : L('الملف الشخصي', 'Personal profile', 'Profil personnel', 'Kişisel profil');
    const profEl = $('vyPersonalDrawerProfile');
    if (profEl) {
      profEl.innerHTML = `${BR?.avatarHTML ? BR.avatarHTML(avatarUrl, name) : ''}<div><b>${esc(name)}</b><div class="small muted">${esc(subLabel)}</div></div>`;
    }
    const listEl = $('vyPersonalDrawerList');
    if (listEl) {
      listEl.innerHTML = '';
      const addItem = (icon, label, onClick) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'side-link';
        b.innerHTML = `<span style="width:22px;text-align:center;font-size:18px">${icon}</span><span>${esc(label)}</span>`;
        b.onclick = () => { closePersonalDrawer(); onClick(); };
        listEl.appendChild(b);
      };
      if (isStage && activeStage) {
        addItem('🏠', L('الرئيسية', 'Home', 'Accueil', 'Ana sayfa'), () => BR?.navigate?.('home'));
        addItem('🎬', L('ريلز / الفيديو', 'Reels', 'Reels', 'Reels'), () => BR?.navigate?.('reels'));
        addItem('💬', L('رسائل المسرح', 'Stage Messages', 'Messages Stage', 'Stage Mesajları'), () => {
          if (window.VYBORA_STAGE_MESSAGING?.openStageInbox) window.VYBORA_STAGE_MESSAGING.openStageInbox(activeStage);
          else BR?.navigate?.('messages');
        });
        addItem('◈', L('إدارة المسرح', 'Manage Stage', 'Gérer le Stage', 'Stage Yönet'), () => {
          if (window.VYBORA_STAGE?.restoreStageView) window.VYBORA_STAGE.restoreStageView(activeStage.id, 'overview');
          else BR?.navigate?.('stages');
        });
        addItem('🤖', L('ذكاء المسرح (Stage AI)', 'Stage AI', 'Stage AI', 'Stage AI'), () => {
          if (window.VYBORA_STAGE?.restoreStageView) window.VYBORA_STAGE.restoreStageView(activeStage.id, 'ai');
          else BR?.navigate?.('ai');
        });
        addItem('📊', L('الإحصائيات', 'Insights', 'Statistiques', 'İstatistikler'), () => {
          if (window.VYBORA_STAGE?.restoreStageView) window.VYBORA_STAGE.restoreStageView(activeStage.id, 'insights');
          else BR?.navigate?.('stages');
        });
        addItem('⚙️', L('إعدادات المسرح', 'Stage Settings', 'Paramètres Stage', 'Stage Ayarları'), () => {
          if (window.VYBORA_STAGE?.restoreStageView) window.VYBORA_STAGE.restoreStageView(activeStage.id, 'settings');
          else BR?.navigate?.('settings');
        });
        addItem('🔄', L('تبديل الحساب', 'Switch Account', 'Changer de compte', 'Hesap değiştir'), () => {
          if (window.VYBORA_STAGE?.openSwitcher) window.VYBORA_STAGE.openSwitcher();
          else if (window.VYBORA_AUTH_RECOVERY?.openSwitcher) window.VYBORA_AUTH_RECOVERY.openSwitcher();
          else BR?.navigate?.('stages');
        });
        addItem('🚪', L('تسجيل الخروج', 'Log Out', 'Déconnexion', 'Çıkış'), () => {
          if (BR?.vyLogout) BR.vyLogout(); else $('logoutBtn')?.click();
        });
      } else {
        addItem('👤', L('الملف الشخصي', 'Profile', 'Profil', 'Profil'), () => BR?.navigate?.('profile'));
        addItem('👥', L('الأصدقاء', 'Friends', 'Amis', 'Arkadaşlar'), () => BR?.navigate?.('friends'));
        addItem('◈', L('منصاتي (Stages)', 'My Stages', 'Mes Stages', 'Stage’lerim'), () => BR?.navigate?.('stages'));
        addItem('🔖', L('المحفوظات', 'Saved / Archive', 'Archives', 'Arşiv'), () => BR?.navigate?.('archive'));
        addItem('🎮', L('الألعاب', 'Games', 'Jeux', 'Oyunlar'), () => BR?.navigate?.('games'));
        addItem('🤖', 'VYBORA AI', () => BR?.navigate?.('ai'));
        addItem('⚙️', L('الإعدادات', 'Settings', 'Paramètres', 'Ayarlar'), () => BR?.navigate?.('settings'));
        addItem('🎨', L('تخصيص المظهر', 'Appearance', 'Apparence', 'Görünüm'), () => {
          const rt = $('rightTheme');
          if (rt) rt.click(); else BR?.navigate?.('settings');
        });
        addItem('🔄', L('تبديل الحساب', 'Switch Account', 'Changer de compte', 'Hesap değiştir'), () => {
          if (window.VYBORA_STAGE?.openSwitcher) window.VYBORA_STAGE.openSwitcher();
          else if (window.VYBORA_AUTH_RECOVERY?.openSwitcher) window.VYBORA_AUTH_RECOVERY.openSwitcher();
          else BR?.navigate?.('stages');
        });
        addItem('🚪', L('تسجيل الخروج', 'Log Out', 'Déconnexion', 'Çıkış'), () => {
          if (BR?.vyLogout) BR.vyLogout(); else $('logoutBtn')?.click();
        });
      }
    }
    host.querySelector('#vyPersonalDrawerOverlay')?.classList.add('open');
    host.querySelector('#vyPersonalDrawer')?.classList.add('open');
  }

  function closePersonalDrawer() {
    const host = $('vyPersonalDrawerHost');
    if (!host) return;
    host.querySelector('#vyPersonalDrawerOverlay')?.classList.remove('open');
    host.querySelector('#vyPersonalDrawer')?.classList.remove('open');
  }

  /* ------------------------------------------------------------------ */
  /* 5. Conflict-Free Touch Gestures (Edge Swipe + Sheet Down Dismiss)*/
  /* ------------------------------------------------------------------ */
  function installTouchGestures() {
    if (window.__vyPlatformGesturesInstalled) return;
    window.__vyPlatformGesturesInstalled = true;

    let gStartX = 0, gStartY = 0, gMode = null, activeModal = null;

    document.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) { gMode = null; return; }
      const t = e.touches[0];
      gStartX = t.clientX;
      gStartY = t.clientY;
      gMode = null;
      activeModal = null;

      // Ignore interactive/scrollable controls that handle their own horizontal gestures
      if (e.target?.closest?.('input, textarea, select, canvas, .stories, .vys-tabs, #profilePage .tabs, .vxg-chess, .vxg-match')) {
        return;
      }

      // 1) Modal downward swipe-to-dismiss (only when scrolled to top)
      const modalEl = e.target?.closest?.('.modal-back .modal');
      if (modalEl && modalEl.scrollTop <= 2) {
        gMode = 'modal-down';
        activeModal = modalEl;
        return;
      }

      // 2) Edge swipe-to-open drawer (no modal open)
      const modalRoot = $('modalRoot');
      if (modalRoot && modalRoot.children.length > 0) return;
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const fromLeadingEdge = isRtl() ? (gStartX >= vw - 28) : (gStartX <= 28);
      if (fromLeadingEdge && vw < 900) {
        gMode = 'edge-open';
      }
    }, { passive: true });

    document.addEventListener('touchmove', e => {
      if (gMode !== 'modal-down' || !activeModal || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - gStartY;
      const dx = Math.abs(e.touches[0].clientX - gStartX);
      if (dy > 12 && dy > dx * 1.4 && activeModal.scrollTop <= 2) {
        activeModal.style.transform = `translateY(${Math.min(140, dy * 0.65)}px)`;
        activeModal.style.opacity = String(Math.max(0.55, 1 - dy / 360));
      }
    }, { passive: true });

    document.addEventListener('touchend', e => {
      if (!gMode) return;
      const t = e.changedTouches?.[0];
      if (!t) { gMode = null; return; }
      const dx = t.clientX - gStartX;
      const dy = t.clientY - gStartY;

      if (gMode === 'modal-down' && activeModal) {
        const shouldClose = dy > 85 && dy > Math.abs(dx) * 1.5 && activeModal.scrollTop <= 2;
        activeModal.style.transform = '';
        activeModal.style.opacity = '';
        if (shouldClose) {
          try { (window.closeModal || BR?.closeModal)?.(); } catch {}
        }
      } else if (gMode === 'edge-open') {
        const isHorizontal = Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6;
        const inward = isRtl() ? (dx < -55) : (dx > 55);
        if (isHorizontal && inward) {
          if (document.body.classList.contains('vy-stage-mode')) {
            $('vyStageManageBtn')?.click();
          } else {
            openPersonalDrawer();
          }
        }
      }
      gMode = null;
      activeModal = null;
    }, { passive: true });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closePersonalDrawer();
    });
  }

  /* ------------------------------------------------------------------ */
  /* 6. Install & Hook Lifecycle                                        */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    BR = bridge;
    injectPlatformStyles();
    installTouchGestures();

    // Hook navigate to persist location & update Personal LIVE UI on profile
    const prevNav = BR.navigate;
    const wrappedNav = function (page) {
      closePersonalDrawer();
      const res = typeof prevNav === 'function' ? prevNav.apply(this, arguments) : undefined;
      if (page === 'profile') {
        setTimeout(ensurePersonalLiveUI, 30);
      }
      saveLocation();
      return res;
    };
    try { BR.navigate = wrappedNav; } catch {}
    try { if (typeof window.navigate === 'function' && window.navigate !== wrappedNav) window.navigate = wrappedNav; } catch {}

    // Hook openChat to persist active conversation
    const prevOpenChat = BR.openChat;
    if (typeof prevOpenChat === 'function') {
      const wrappedChat = async function (id, title) {
        const r = await prevOpenChat.apply(this, arguments);
        saveLocation({ activeChatId: id, activeChatTitle: title || '' });
        return r;
      };
      try { BR.openChat = wrappedChat; } catch {}
      try { if (typeof window.openChat === 'function') window.openChat = wrappedChat; } catch {}
    }

    // Track Stage tab / settings section / identity changes
    document.addEventListener('vy:identity-changed', () => {
      ensurePersonalDrawer();
      saveLocation();
    });
    document.addEventListener('click', e => {
      if (e.target?.closest?.('[data-stage-tab], [data-stset], [data-vys-nav], [data-sub], [data-sd-cat]')) {
        setTimeout(() => saveLocation(), 60);
      }
    }, true);

    window.addEventListener('beforeunload', () => saveLocation());
    window.addEventListener('pagehide', () => saveLocation());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveLocation();
    });

    // Observe #profilePage changes to keep Personal LIVE button mounted
    const profilePage = $('profilePage');
    if (profilePage && typeof MutationObserver === 'function') {
      const mo = new MutationObserver(() => {
        if (profilePage.classList.contains('active')) ensurePersonalLiveUI();
      });
      mo.observe(profilePage, { attributes: true, attributeFilter: ['class'] });
    }

    // Restore last active location once auth is ready
    window.addEventListener('vy:auth-ready', () => {
      restoredForUid = null;
      ensurePersonalDrawer();
      setTimeout(restoreLastLocation, 60);
    });

    if (uid()) {
      ensurePersonalDrawer();
      setTimeout(restoreLastLocation, 60);
    }
  }

  function clearLocation(u) {
    try { localStorage.removeItem(locKey(u)); } catch {}
    try { localStorage.removeItem('vy_stage_active'); } catch {}
    restoredForUid = null;
  }

  window.VYBORA_PLATFORM = {
    install,
    saveLocation,
    clearLocation,
    restoreLastLocation,
    openPersonalDrawer,
    closePersonalDrawer,
    ensurePersonalLiveUI,
    openPersonalLive: () => window.VYBORA_STAGE_LIVE?.openPersonalLiveEditor?.()
  };
})();
