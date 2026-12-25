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
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    friends: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l1.9-5.1A8.5 8.5 0 1 1 21 11.5Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    media: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m10 9 5 3-5 3V9Z"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
    crown: '<path d="m3 7 4 4 5-6 5 6 4-4-2 11H5L3 7Z" fill="currentColor" opacity=".88"/>'
  };
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

  function buildRoyalBottomNav() {
    const nav = $('mobileNav');
    if (!nav) return;
    nav.classList.add('vy-royal-bottom-nav');
    const items = [
      { key: 'menu',    icon: ICONS.menu,    label: L('القائمة', 'Menu', 'Menu', 'Menü') },
      { key: 'friends', icon: ICONS.friends, label: L('الأصدقاء', 'Friends', 'Amis', 'Arkadaşlar'), page: 'friends' },
      { key: 'chat',    icon: ICONS.chat,    label: L('المحادثات', 'Chat', 'Messages', 'Sohbet'), page: 'messages' },
      { key: 'create',  icon: ICONS.plus,    label: L('إنشاء', 'Create', 'Créer', 'Oluştur'), isCreate: true },
      { key: 'media',   icon: ICONS.media,   label: L('فيديو', 'Media', 'Vidéo', 'Medya'), page: 'reels' },
      { key: 'profile', icon: ICONS.profile, label: L('الملف الشخصي', 'Profile', 'Profil', 'Profil'), page: 'profile' }
    ];
    nav.innerHTML = '';
    const activePage = BR?.state?.page || 'home';
    items.forEach(it => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.royalNav = it.key;
      if (it.page) btn.dataset.page = it.page;
      if (it.isCreate) btn.className = 'vy-bnav-create';
      else if (it.page && it.page === activePage) btn.classList.add('active');
      btn.setAttribute('aria-label', it.label);
      btn.title = it.label;
      btn.innerHTML = svg(it.icon);
      btn.onclick = () => {
        if (it.key === 'menu') {
          if (window.VYBORA_PLATFORM?.openPersonalDrawer) window.VYBORA_PLATFORM.openPersonalDrawer();
          else BR?.navigate?.('more');
        } else if (it.key === 'create') {
          if (BR?.vyOpenComposer) BR.vyOpenComposer();
          else $('postText')?.focus();
        } else if (it.page) {
          BR?.navigate?.(it.page);
        }
        syncBottomNavActive();
      };
      nav.appendChild(btn);
    });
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

  async function enhanceProfileStats() {
    const page = $('profilePage');
    if (!page) return;
    const details = page.querySelector('.profile-info .details');
    if (!details) return;
    const targetUid = BR?.state?.viewingProfile?.id || uid();

    // Strict verified LIVE badge — never shown on offline profiles
    syncProfileLiveBadge(targetUid);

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
    ensureStoriesHeader();
    buildRoyalBottomNav();

    // Keep the 6-icon-only bottom nav synced whenever navBuild or navigate runs
    const prevNavBuild = BR.navBuild;
    if (typeof prevNavBuild === 'function') {
      BR.navBuild = function () {
        const r = prevNavBuild.apply(this, arguments);
        buildRoyalBottomNav();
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
    syncStoriesLiveHeader
  };
})();
