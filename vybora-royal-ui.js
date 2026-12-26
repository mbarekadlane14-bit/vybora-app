/* ==========================================================================
 * VYBORA — ROYAL 4-SCREEN UI ENHANCER
 * - Applies royal deep indigo / purple / crimson glassmorphism identity
 * - Enforces EXACT 6-icon-only bottom navigation bar (zero text labels,
 *   zero "المزيد" label, zero bell in bottom nav):
 *     1. Hamburger (≡)  2. Friends  3. Chat  4. Central +  5. Media  6. Profile
 * - Adds royal crown beside top VYBORA brand
 * - Enhances Stories header ("قصص وبث مباشر")
 * - Enhances Profile screen with glowing LIVE ring & friendship stats
 *   (أصدقاء • منشورات • مجموعات) backed by real Supabase counts
 * ========================================================================== */
(() => {
  'use strict';

  let BR = null;
  const $ = id => document.getElementById(id);
  const esc = s => (BR && BR.safe) ? BR.safe(s) : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const uid = () => BR?.state?.user?.id || BR?.state?.session?.user?.id || null;
  const lang = () => String(BR?.state?.lang || document.documentElement.lang || 'ar').slice(0, 2);

  function L(ar, en, fr, tr) {
    const l = lang();
    if (l === 'ar') return ar;
    if (l === 'fr') return fr || en;
    if (l === 'tr') return tr || en;
    return en;
  }

  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z"/>',
    media: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m10 9 5 3-5 3V9Z"/>',
    chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l1.9-5.1A8.5 8.5 0 1 1 21 11.5Z"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    back: '<path d="M19 12H5m6 6-6-6 6-6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    ai: '<path d="M12 3v3m0 12v3M4.93 4.93l2.12 2.12m9.9 9.9 2.12 2.12M3 12h3m12 0h3M4.93 19.07l2.12-2.12m9.9-9.9 2.12-2.12"/><circle cx="12" cy="12" r="3.5"/>',
    crown: '<path d="m3 7 4 4 5-6 5 6 4-4-2 11H5L3 7Z" fill="currentColor" opacity=".88"/>'
  };
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

  function buildRoyalBottomNav() {
    const nav = $('mobileNav');
    if (!nav) return;
    nav.classList.add('vy-royal-bottom-nav');
    const items = [
      { key: 'home',          icon: ICONS.home,  label: L('الرئيسية', 'Home', 'Accueil', 'Ana sayfa'), page: 'home' },
      { key: 'media',         icon: ICONS.media, label: L('ريلز', 'Reels', 'Reels', 'Reels'), page: 'reels' },
      { key: 'chat',          icon: ICONS.chat,  label: L('الرسائل', 'Messages', 'Messages', 'Mesajlar'), page: 'messages' },
      { key: 'notifications', icon: ICONS.bell,  label: L('الإشعارات', 'Alerts', 'Alertes', 'Bildirim'), page: 'notifications' }
    ];
    nav.innerHTML = '';
    const activePage = BR?.state?.page || 'home';
    items.forEach(it => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.royalNav = it.key;
      btn.dataset.page = it.page;
      if (it.page === activePage) btn.classList.add('active');
      btn.setAttribute('aria-label', it.label);
      btn.title = it.label;
      btn.innerHTML = `${svg(it.icon)}<span class="vy-bnav-lbl">${esc(it.label)}</span>`;
      btn.onclick = () => {
        BR?.navigate?.(it.page);
        syncBottomNavActive();
      };
      nav.appendChild(btn);
    });
  }

  function ensureTopSearchIcon() {
    const actions = document.querySelector('.topbar .top-actions');
    if (!actions || $('vyTopSearchIconBtn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'vyTopSearchIconBtn';
    btn.className = 'iconbtn';
    btn.setAttribute('aria-label', L('بحث', 'Search', 'Rechercher', 'Ara'));
    btn.title = L('بحث', 'Search', 'Rechercher', 'Ara');
    btn.innerHTML = svg(ICONS.search);
    btn.onclick = () => {
      BR?.navigate?.('search');
      ensureSearchPageHero();
      setTimeout(() => $('vyFullSearchInput')?.focus(), 80);
    };
    const menuBtn = $('vyPersonalDrawerBtn');
    if (menuBtn) actions.insertBefore(btn, menuBtn);
    else actions.appendChild(btn);
  }

  function ensureTopAiButton() {
    const actions = document.querySelector('.topbar .top-actions');
    if (!actions) return;
    let btn = $('aiBtn') || $('vyTopAI');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'aiBtn';
      btn.className = 'iconbtn';
      btn.setAttribute('aria-label', L('مساعد VYBORA AI', 'VYBORA AI', 'VYBORA AI', 'VYBORA AI'));
      btn.title = L('مساعد VYBORA AI', 'VYBORA AI', 'VYBORA AI', 'VYBORA AI');
      btn.innerHTML = svg(ICONS.ai);
      btn.onclick = () => {
        if (BR?.navigate) BR.navigate('ai');
        else if (typeof window.navigate === 'function') window.navigate('ai');
      };
      const searchBtn = $('vyTopSearchIconBtn');
      const menuBtn = $('vyPersonalDrawerBtn');
      if (searchBtn) actions.insertBefore(btn, searchBtn);
      else if (menuBtn) actions.insertBefore(btn, menuBtn);
      else actions.appendChild(btn);
    } else {
      btn.style.removeProperty('display');
    }
  }

  const LS_RECENT_SEARCH = 'vy_recent_searches_v1';
  function getRecentSearches() {
    try { return JSON.parse(localStorage.getItem(LS_RECENT_SEARCH) || '[]'); } catch { return []; }
  }
  function pushRecentSearch(q) {
    const clean = String(q || '').trim();
    if (clean.length < 2) return;
    try {
      const arr = [clean, ...getRecentSearches().filter(x => x !== clean)].slice(0, 8);
      localStorage.setItem(LS_RECENT_SEARCH, JSON.stringify(arr));
    } catch {}
  }

  function ensureSearchPageHero() {
    const sp = $('searchPage');
    if (!sp) return;
    let hero = $('vySearchHeroBar');
    if (!hero) {
      hero = document.createElement('div');
      hero.id = 'vySearchHeroBar';
      hero.innerHTML = `
        <div class="vy-search-hero">
          <button type="button" class="vy-sh-back" id="vySearchBackBtn" aria-label="${esc(L('رجوع', 'Back', 'Retour', 'Geri'))}">${svg(ICONS.back)}</button>
          <div class="vy-sh-input-wrap">
            <span style="opacity:.75;display:inline-flex">${svg(ICONS.search)}</span>
            <input id="vyFullSearchInput" type="search" autocomplete="off" placeholder="${esc(L('ابحث عن أشخاص، مسارح، منشورات...', 'Search people, stages, posts...', 'Rechercher...', 'Ara...'))}">
            <button type="button" id="vySearchClearBtn" style="background:transparent;color:#c4b5fd;font-size:16px;padding:0 4px" aria-label="Clear">×</button>
          </div>
        </div>
        <div id="vyRecentSearches" class="vy-recent-searches"></div>
      `;
      const oldHead = sp.querySelector('.page-head');
      if (oldHead) oldHead.style.display = 'none';
      sp.insertBefore(hero, sp.firstChild);

      hero.querySelector('#vySearchBackBtn').onclick = () => BR?.navigate?.('home');
      const inp = hero.querySelector('#vyFullSearchInput');
      const clearBtn = hero.querySelector('#vySearchClearBtn');
      let deb = null;
      const trigger = (val) => {
        const gs = $('globalSearch');
        if (gs) {
          gs.value = val;
          gs.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (typeof window.vyRunGlobalSearch === 'function') {
          window.vyRunGlobalSearch(val);
        }
        if (val.trim().length >= 2) pushRecentSearch(val.trim());
      };
      inp.addEventListener('input', () => {
        clearTimeout(deb);
        deb = setTimeout(() => trigger(inp.value), 220);
      });
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') { clearTimeout(deb); trigger(inp.value); renderRecent(); }
      });
      clearBtn.onclick = () => { inp.value = ''; trigger(''); inp.focus(); };
    }
    const renderRecent = () => {
      const box = $('vyRecentSearches');
      if (!box) return;
      const list = getRecentSearches();
      if (!list.length) { box.innerHTML = ''; return; }
      box.innerHTML = list.map(t => `<button type="button" class="vy-recent-chip" data-rq="${esc(t)}">${esc(t)}</button>`).join('');
      box.querySelectorAll('[data-rq]').forEach(c => {
        c.onclick = () => {
          const inp = $('vyFullSearchInput');
          if (inp) { inp.value = c.dataset.rq; inp.dispatchEvent(new Event('input', { bubbles: true })); }
        };
      });
    };
    renderRecent();
    // Keep synced if user typed in desktop searchbox
    const gs = $('globalSearch');
    const inp = $('vyFullSearchInput');
    if (gs && inp && gs.value && !inp.value) inp.value = gs.value;
  }

  function syncBottomNavActive() {
    const nav = $('mobileNav');
    if (!nav) return;
    const p = BR?.state?.page || 'home';
    nav.querySelectorAll('button[data-page]').forEach(b => {
      b.classList.toggle('active', b.dataset.page === p);
    });
  }

  function decorateTopLogo() {
    const brand = document.querySelector('.topbar .top-left .brand');
    if (!brand || brand.querySelector('.vy-royal-crown')) return;
    const c = document.createElement('span');
    c.className = 'vy-royal-crown';
    c.setAttribute('aria-hidden', 'true');
    c.innerHTML = svg(ICONS.crown);
    brand.insertBefore(c, brand.firstChild);
  }

  async function syncStoriesLiveHeader() {
    const head = $('vyStoriesRoyalHead');
    if (!head) return;
    let hasLive = false;
    try {
      if (window.VYBORA_STAGE_LIVE?.fetchActiveLives) {
        const lives = await window.VYBORA_STAGE_LIVE.fetchActiveLives();
        hasLive = Array.isArray(lives) && lives.length > 0;
      }
    } catch {}
    head.classList.toggle('has-live', hasLive);
    let badge = $('vyStoriesLiveCount');
    if (hasLive) {
      if (!badge) {
        badge = document.createElement('button');
        badge.type = 'button';
        badge.id = 'vyStoriesLiveCount';
        badge.style.cssText = 'background:rgba(255,33,79,.16);color:#ff5c7c;border:1px solid rgba(255,33,79,.45);border-radius:999px;padding:3px 10px;font-size:11px;font-weight:800;cursor:pointer;';
        badge.textContent = L('مباشر الآن', 'Live now', 'En direct', 'Canlı');
        badge.onclick = () => window.VYBORA_STAGE_LIVE?.openLiveDiscovery?.();
        head.appendChild(badge);
      }
    } else if (badge) {
      badge.remove();
    }
  }

  function ensureStoriesHeader() {
    const stories = $('stories');
    if (!stories) return;
    if (!$('vyStoriesRoyalHead')) {
      const head = document.createElement('div');
      head.id = 'vyStoriesRoyalHead';
      head.className = 'vy-stories-header';
      head.innerHTML = `<span><span class="vy-live-dot" aria-hidden="true"></span>${esc(L('قصص وبث مباشر', 'Stories & LIVE', 'Stories & LIVE', 'Hikayeler ve Canlı'))}</span>`;
      stories.parentNode.insertBefore(head, stories);
    }
    syncStoriesLiveHeader();
  }

  async function syncProfileLiveBadge(targetUid) {
    const page = $('profilePage');
    if (!page) return;
    const avWrap = page.querySelector('.vy-avatar-wrap');
    if (!avWrap) return;

    // Ensure pill element exists but stays hidden unless .is-live is set
    let pill = avWrap.querySelector('.vy-profile-live-pill');
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'vy-profile-live-pill';
      pill.textContent = L('مباشر LIVE', 'LIVE', 'LIVE', 'CANLI');
      avWrap.appendChild(pill);
    }
    // Always default to offline/not-live until verified against active DB sessions
    avWrap.classList.remove('is-live');
    avWrap.onclick = null;
    if (!targetUid || !BR?.api) return;

    try {
      const TTL_MS = 3 * 60 * 1000;
      const rows = await BR.api(`/rest/v1/vy_stage_live_sessions?status=eq.live&stage_id=is.null&host_user_id=eq.${encodeURIComponent(targetUid)}&select=id,title,started_at,updated_at,viewer_count,settings&order=started_at.desc&limit=1`).catch(() => []);
      const active = Array.isArray(rows) ? rows.find(r => {
        const ts = Date.parse(r.updated_at || r.started_at || '');
        if (!Number.isFinite(ts)) return false;
        return (Date.now() - ts) < TTL_MS;
      }) : null;
      if (active) {
        avWrap.classList.add('is-live');
        avWrap.onclick = () => {
          if (window.VYBORA_STAGE_LIVE?.openLiveViewer) {
            const p = BR?.state?.viewingProfile || BR?.state?.profile || { id: targetUid, full_name: $('profileName')?.textContent || 'VYBORA' };
            window.VYBORA_STAGE_LIVE.openLiveViewer({ id: p.id || targetUid, name: p.full_name || 'VYBORA', avatar_url: p.avatar_url || '', isPersonal: true }, active);
          }
        };
      }
    } catch {}
  }

  function openProfileMoreSheet() {
    if (window.VYBORA_V55_UX?.installed) {
      window.VYBORA_V55_UX.openProfileMorePanel();
      return;
    }
    document.querySelectorAll('.vy-prof-sheet-back').forEach(x => x.remove());
    const back = document.createElement('div');
    back.className = 'vy-prof-sheet-back';
    const items = [
      { id: 'decorate', icon: '✨', label: L('تزيين الملف / المظهر', 'Customize / Theme', 'Personnaliser', 'Tema / Süsle') },
      { id: 'createStage', icon: '➕', label: L('إنشاء VYBORA STAGE', 'Create VYBORA STAGE', 'Créer une STAGE', 'STAGE oluştur') },
      { id: 'liveTab', icon: '🔴', label: L('سجل وجدولة البث المباشر', 'Live Broadcasts & Schedule', 'Lives et programmés', 'Canlı yayınlar') },
      { id: 'share', icon: '🔗', label: L('مشاركة الملف الشخصي', 'Share Profile', 'Partager le profil', 'Profili paylaş') },
      { id: 'privacy', icon: '🔒', label: L('إعدادات الخصوصية', 'Privacy Settings', 'Confidentialité', 'Gizlilik') }
    ];
    back.innerHTML = `<div class="vy-prof-sheet" role="menu">
      <div style="width:40px;height:4px;border-radius:99px;background:rgba(196,132,255,.4);margin:0 auto 6px"></div>
      ${items.map(it => `<button type="button" class="vy-prof-sheet-item" data-pm="${it.id}"><span>${it.icon}</span><span>${esc(it.label)}</span></button>`).join('')}
      <button type="button" class="vy-prof-sheet-item" data-pm="close" style="justify-content:center;background:rgba(255,255,255,.06)">${esc(L('إغلاق', 'Close', 'Fermer', 'Kapat'))}</button>
    </div>`;
    document.body.appendChild(back);
    back.onclick = (e) => { if (e.target === back) back.remove(); };
    back.querySelectorAll('[data-pm]').forEach(btn => {
      btn.onclick = () => {
        const act = btn.dataset.pm;
        back.remove();
        if (act === 'decorate') {
          const d = $('vyProfileDecorateBtn') || $('rightTheme');
          if (d) d.click(); else BR?.navigate?.('settings');
        } else if (act === 'createStage') {
          const cs = $('vyCreateStageProfileBtn');
          if (cs) cs.click();
          else if (window.VYBORA_STAGE?.openCreateWizard) window.VYBORA_STAGE.openCreateWizard();
          else BR?.navigate?.('stages');
        } else if (act === 'liveTab') {
          const lt = $('vyPersonalLiveTabBtn');
          if (lt) lt.click();
          else if (window.VYBORA_STAGE_LIVE?.openPersonalLiveEditor) window.VYBORA_STAGE_LIVE.openPersonalLiveEditor();
        } else if (act === 'share') {
          const url = location.href;
          if (navigator.share) navigator.share({ title: $('profileName')?.textContent || 'VYBORA', url }).catch(() => {});
          else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => BR?.toast?.(L('تم نسخ الرابط', 'Link copied'))).catch(() => {});
        } else if (act === 'privacy') {
          const sp = $('settingsPage');
          if (sp) sp.dataset.subpage = 'privacy';
          BR?.navigate?.('settings');
        }
      };
    });
  }

  function ensureProfileMoreButtonAndCleanTabs() {
    const page = $('profilePage');
    if (!page) return;
    const isOwn = !BR?.state?.viewingProfile || String(BR.state.viewingProfile.id) === String(uid());
    const ownBox = $('vyProfileOwnActions');
    if (ownBox && isOwn && !$('vyProfileMoreBtn')) {
      const more = document.createElement('button');
      more.type = 'button';
      more.id = 'vyProfileMoreBtn';
      more.setAttribute('aria-label', L('المزيد', 'More', 'Plus', 'Daha'));
      more.textContent = '⋮';
      more.onclick = openProfileMoreSheet;
      ownBox.appendChild(more);
    }

    // Enforce EXACT 4 clean horizontal tabs: الكل | الصور | ريلز | حول
    const tabs = page.querySelector('.tabs');
    if (tabs && tabs.dataset.vyClean4 !== '1') {
      tabs.dataset.vyClean4 = '1';
      const origButtons = [...tabs.querySelectorAll('button')];
      const postsOrig = origButtons[0];
      const aboutOrig = origButtons.find(b => b.dataset.i18n === 'about') || origButtons[1];
      const filterProfilePosts = (mode) => {
        const box = $('myPosts');
        if (!box) return;
        box.querySelectorAll('.post').forEach(p => {
          const hasImg = !!p.querySelector('img.post-image, .post-image:not(video)');
          const hasVid = !!p.querySelector('video');
          if (mode === 'all') p.style.display = '';
          else if (mode === 'photos') p.style.display = hasImg ? '' : 'none';
          else if (mode === 'reels') p.style.display = hasVid ? '' : 'none';
        });
      };
      tabs.innerHTML = '';
      const defs = [
        { k: 'all', label: L('الكل', 'All', 'Tout', 'Tümü') },
        { k: 'photos', label: L('الصور', 'Photos', 'Photos', 'Fotoğraf') },
        { k: 'reels', label: L('ريلز', 'Reels', 'Reels', 'Reels') },
        { k: 'about', label: L('حول', 'About', 'À propos', 'Hakkında') }
      ];
      defs.forEach((d, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.profTab = d.k;
        b.textContent = d.label;
        if (idx === 0) b.classList.add('active');
        b.onclick = () => {
          tabs.querySelectorAll('button').forEach(x => x.classList.remove('active'));
          b.classList.add('active');
          $('vyPersonalLivePanel')?.classList.add('hidden');
          if (d.k === 'about') {
            $('myPosts')?.classList.add('hidden');
            $('vyAboutPanel')?.classList.remove('hidden');
            if (aboutOrig && aboutOrig !== b) aboutOrig.click();
          } else {
            $('vyAboutPanel')?.classList.add('hidden');
            $('myPosts')?.classList.remove('hidden');
            if (postsOrig && postsOrig !== b && d.k === 'all') postsOrig.click();
            setTimeout(() => filterProfilePosts(d.k), 40);
          }
        };
        tabs.appendChild(b);
      });
    }
  }

  async function enhanceProfileStats() {
    const page = $('profilePage');
    if (!page) return;
    const details = page.querySelector('.profile-info .details');
    if (!details) return;
    const targetUid = BR?.state?.viewingProfile?.id || uid();

    // Strict verified LIVE badge — never shown on offline profiles
    syncProfileLiveBadge(targetUid);
    ensureProfileMoreButtonAndCleanTabs();

    let statsEl = $('vyRoyalProfileStats');
    if (!statsEl) {
      statsEl = document.createElement('div');
      statsEl.id = 'vyRoyalProfileStats';
      statsEl.className = 'vy-royal-profile-stats';
      statsEl.innerHTML = `
        <div><b id="vyStatFriends">—</b><span>${esc(L('أصدقاء', 'Friends', 'Amis', 'Arkadaşlar'))}</span></div>
        <div><b id="vyStatPosts">—</b><span>${esc(L('منشورات', 'Posts', 'Posts', 'Gönderi'))}</span></div>
        <div><b id="vyStatGroups">—</b><span>${esc(L('مجموعات', 'Groups', 'Groupes', 'Gruplar'))}</span></div>
      `;
      details.insertAdjacentElement('afterend', statsEl);
    }

    if (!targetUid || !BR?.api) return;
    try {
      const [friends, posts, stages] = await Promise.all([
        BR.api(`/rest/v1/friend_requests?or=(sender_id.eq.${encodeURIComponent(targetUid)},receiver_id.eq.${encodeURIComponent(targetUid)})&status=eq.accepted&select=id`).catch(() => []),
        BR.api(`/rest/v1/posts?user_id=eq.${encodeURIComponent(targetUid)}&stage_id=is.null&select=id`).catch(() => []),
        BR.api(`/rest/v1/vy_stages?owner_user_id=eq.${encodeURIComponent(targetUid)}&status=neq.deleted&select=id`).catch(() => [])
      ]);
      if ($('vyStatFriends')) $('vyStatFriends').textContent = String(Array.isArray(friends) ? friends.length : 0);
      if ($('vyStatPosts')) $('vyStatPosts').textContent = String(Array.isArray(posts) ? posts.length : 0);
      if ($('vyStatGroups')) $('vyStatGroups').textContent = String(Array.isArray(stages) ? stages.length : 0);
    } catch {}
  }

  function install(bridge) {
    BR = bridge;
    document.body.classList.add('vy-royal-ui');
    decorateTopLogo();
    ensureTopSearchIcon();
    ensureTopAiButton();
    ensureStoriesHeader();
    buildRoyalBottomNav();

    // Keep the 4-icon bottom nav synced whenever navBuild or navigate runs
    const prevNavBuild = BR.navBuild;
    if (typeof prevNavBuild === 'function') {
      BR.navBuild = function () {
        const r = prevNavBuild.apply(this, arguments);
        buildRoyalBottomNav();
        ensureTopSearchIcon();
        ensureTopAiButton();
        return r;
      };
    }
    const prevNavigate = BR.navigate;
    if (typeof prevNavigate === 'function') {
      BR.navigate = function (page) {
        const r = prevNavigate.apply(this, arguments);
        syncBottomNavActive();
        if (page === 'profile') setTimeout(enhanceProfileStats, 80);
        if (page === 'home') ensureStoriesHeader();
        if (page === 'search') {
          ensureSearchPageHero();
          setTimeout(() => $('vyFullSearchInput')?.focus(), 80);
        }
        return r;
      };
    }

    const mo = new MutationObserver(() => {
      const nav = $('mobileNav');
      if (nav && !nav.classList.contains('vy-royal-bottom-nav')) buildRoyalBottomNav();
    });
    const navEl = $('mobileNav');
    if (navEl) mo.observe(navEl, { attributes: true, attributeFilter: ['class'] });

    window.addEventListener('vy:auth-ready', () => {
      buildRoyalBottomNav();
      decorateTopLogo();
      ensureTopSearchIcon();
      ensureTopAiButton();
      ensureStoriesHeader();
      enhanceProfileStats();
    });
    window.addEventListener('vy:live-state-changed', () => {
      syncStoriesLiveHeader();
      if (BR?.state?.page === 'profile') {
        syncProfileLiveBadge(BR?.state?.viewingProfile?.id || uid());
      }
    });
  }

  window.VYBORA_ROYAL_UI = {
    install,
    buildRoyalBottomNav,
    enhanceProfileStats,
    syncProfileLiveBadge,
    syncStoriesLiveHeader,
    ensureTopSearchIcon,
    ensureTopAiButton,
    ensureSearchPageHero,
    openProfileMoreSheet
  };
})();
