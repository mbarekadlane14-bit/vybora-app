/* VYBORA Home Page Redesign + Mobile Pull-to-Refresh
   ----------------------------------------------------------------------------
   Additive, self-contained module. It never rewrites the existing home markup,
   feed logic, composer, stories, Crystal Mode or translations. It:
     • injects scoped CSS that refines layout, spacing, cards, icons and radii;
     • upgrades the existing #vy-pull-ind arrow into an animated circular ring
       driven by pull distance (no permanent arrow / floating button);
     • restyles the stories rail into compact circular avatars + story rings and
       tracks viewed / unviewed state;
     • adds compact photo / video shortcuts to the composer (opening the existing
       composer interface);
     • adds feed loading skeletons, a compact empty state, a retry action on
       failure, image-loading placeholders and incremental "load more".
   The Supabase URL is kept safely concatenated exactly like the rest of the app.
   Hooks: window.VYBORA_HOME.install(bridge).
   ---------------------------------------------------------------------------- */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';

  let BR = null;
  let feedOffset = 0;             // how many feed posts are currently rendered
  let refreshingStories = false;  // guards against duplicate refresh requests

  const LS_VIEWED = 'vybora_viewed_stories_v1';

  /* ------------------------------------------------------------------ i18n */
  // Only the few brand-new labels are added here; everything else reuses the
  // app's existing tr()/vyT() dictionaries (ar, en, fr, tr + fallbacks).
  const HOME_TEXT = {
    ar: { retry: 'إعادة المحاولة', refreshFailed: 'تعذّر التحديث. حاول مجدداً.', loadMore: 'تحميل المزيد من المنشورات', loadingMore: 'جارٍ التحميل…', allCaughtUp: 'لقد اطّلعت على كل الجديد.', loadFailed: 'تعذّر تحميل المزيد.', video: 'فيديو', live: 'بث مباشر', emptyTitle: 'لا توجد منشورات بعد', emptyBody: 'كن أول من ينشر شيئاً على VYBORA.', emptyCta: 'أنشئ منشوراً' },
    en: { retry: 'Try again', refreshFailed: 'Couldn’t refresh. Please try again.', loadMore: 'Load more posts', loadingMore: 'Loading…', allCaughtUp: 'You’re all caught up.', loadFailed: 'Couldn’t load more posts.', video: 'Video', live: 'LIVE', emptyTitle: 'No posts yet', emptyBody: 'Be the first to share something on VYBORA.', emptyCta: 'Create a post' },
    fr: { retry: 'Réessayer', refreshFailed: 'Échec de l’actualisation. Réessayez.', loadMore: 'Charger plus de publications', loadingMore: 'Chargement…', allCaughtUp: 'Vous êtes à jour.', loadFailed: 'Échec du chargement.', video: 'Vidéo', live: 'EN DIRECT', emptyTitle: 'Aucune publication', emptyBody: 'Soyez le premier à publier sur VYBORA.', emptyCta: 'Créer une publication' },
    tr: { retry: 'Tekrar dene', refreshFailed: 'Yenilenemedi. Lütfen tekrar deneyin.', loadMore: 'Daha fazla gönderi yükle', loadingMore: 'Yükleniyor…', allCaughtUp: 'Tümünü gördünüz.', loadFailed: 'Daha fazlası yüklenemedi.', video: 'Video', live: 'CANLI', emptyTitle: 'Henüz gönderi yok', emptyBody: 'VYBORA’da paylaşan ilk kişi olun.', emptyCta: 'Gönderi oluştur' }
  };
  function curLang() { try { if (BR && BR.state && BR.state.lang) return BR.state.lang; } catch (e) {} return (document.documentElement.lang || 'en').split('-')[0]; }
  function H(key) { const l = curLang(); return (HOME_TEXT[l] && HOME_TEXT[l][key]) || HOME_TEXT.en[key] || key; }
  function T(key) { try { return (BR && BR.tr) ? BR.tr(key) : key; } catch (e) { return key; } }
  function ES(v) { try { return (BR && BR.safe) ? BR.safe(v) : String(v == null ? '' : v); } catch (e) { return String(v == null ? '' : v); } }
  function toast(msg) { try { BR && BR.toast && BR.toast(msg); } catch (e) {} }

  /* --------------------------------------------------------------- fetching */
  async function api(path, opts) {
    if (BR && typeof BR.api === 'function') return BR.api(path, opts);
    const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...((opts && opts.headers) || {}) };
    let token = SUPABASE_KEY;
    try { token = (BR && BR.state && BR.state.session && BR.state.session.access_token) || SUPABASE_KEY; } catch (e) {}
    headers.Authorization = 'Bearer ' + token;
    const res = await fetch(SUPABASE_URL + path, { ...(opts || {}), headers });
    const txt = await res.text();
    let data; try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
    if (!res.ok) throw new Error((data && (data.msg || data.message || data.error)) || ('HTTP ' + res.status));
    return data;
  }

  /* ---------------------------------------------------------------------- CSS */
  const CSS = `
  /* ============ VYBORA HOME REDESIGN (scoped refinements) ============ */
  .main{gap:14px}
  #homePage.page.active{gap:12px}

  /* ---- Top navigation: tighter, never clips on small screens ---- */
  .topbar{gap:14px}
  .top-left{gap:12px}
  .searchbox{height:40px;border-radius:13px}
  .top-actions{gap:8px}
  .iconbtn{width:38px;height:38px;border-radius:12px}
  .topnav button{width:64px;height:46px}
  @media(max-width:900px){
    .topbar{gap:8px;padding:0 12px;height:60px}
    .top-left{min-width:0}
    .top-actions{gap:6px}
    .top-actions .iconbtn{width:36px;height:36px}
    .top-actions .avatar{width:36px;height:36px}
    .searchbox{height:38px}
  }
  @media(max-width:420px){
    .top-actions .iconbtn{width:34px;height:34px;border-radius:11px}
    .top-actions .avatar{width:34px;height:34px}
  }

  /* ---- Pull-to-refresh: hidden completely at rest; circular ring while pulling ---- */
  .vy-pull-ind{display:none;opacity:0;visibility:hidden;pointer-events:none;width:42px;height:42px;padding:0;overflow:hidden;border-radius:50%;
    background:var(--surface);color:var(--accent);border:1px solid var(--line)}
  .vy-pull-ind.show,.vy-pull-ind.spin{display:grid;opacity:1;visibility:visible}
  .vy-pull-ind>svg{width:28px;height:28px;display:block}
  .vy-ring-fill{stroke-dashoffset:calc(88px - 88px * var(--vy-pull,0));
    transition:stroke .18s ease, stroke-dashoffset .06s linear}
  .vy-pull-ind.ready .vy-ring-fill{stroke:var(--accent)}
  .vy-pull-ind.ready{background:var(--surface);color:var(--accent)}
  .vy-pull-ind.spin svg{animation:vyRingSpin .8s linear infinite}
  @keyframes vyRingSpin{to{transform:rotate(360deg)}}

  /* ---- Stories: compact horizontal rail with circular rings ---- */
  .card.stories{align-items:flex-start;gap:14px;padding:12px 12px 10px;scrollbar-width:none}
  .card.stories::-webkit-scrollbar{display:none}
  .story.vy-story-item{flex:0 0 auto;width:74px;height:auto;min-height:0;background:none!important;
    display:grid;grid-template-rows:auto auto;justify-items:center;gap:7px;padding:0;
    border-radius:0;color:var(--text);font-size:11px;font-weight:600;overflow:visible;align-items:center}
  .vy-story-item::after{display:none!important}
  .vy-story-item .story-avatar{position:static;width:62px;height:62px;padding:0;border:2.5px solid transparent;
    border-radius:50%;display:grid;place-items:center;overflow:hidden;font-size:22px;color:var(--accent);
    background-image:linear-gradient(var(--surface),var(--surface)),linear-gradient(135deg,var(--accent),#e64d91);
    background-origin:border-box;background-clip:content-box,border-box}
  .vy-story-item .story-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%}
  .vy-story-item>span:last-child{max-width:74px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .vy-story-item.vy-viewed .story-avatar{background-image:linear-gradient(var(--surface),var(--surface)),linear-gradient(var(--line),var(--line))}
  .vy-story-item.vy-add .story-avatar{border:2px dashed rgba(var(--accent-rgb),.55);background:rgba(var(--accent-rgb),.08);color:var(--accent);font-weight:800}
  .vy-story-item .vy-story-archive{top:0;right:8px;width:22px;height:22px;padding:0;font-size:11px;line-height:1;
    display:grid;place-items:center;border-radius:8px}

  /* ---- Composer ---- */
  .card.composer{padding:14px}
  .composer-top{gap:11px}
  .composer textarea{border-radius:14px;padding:12px 14px;min-height:42px}
  .composer-tools{gap:6px;margin-top:11px;padding-top:10px;align-items:center}
  .tool{padding:8px 11px;font-size:12.5px;border-radius:10px;font-weight:600}
  .tool svg{width:17px;height:17px}
  #vyHomeLiveBtn{background:linear-gradient(135deg,rgba(255,45,85,.18),rgba(255,59,107,.28));color:#ff3b6b;border:1px solid rgba(255,59,107,.65);font-weight:800;box-shadow:0 0 0 0 rgba(255,59,107,.45);animation:vyHomeLivePulse 2.2s infinite;display:inline-flex;align-items:center;gap:6px}
  body.dark #vyHomeLiveBtn{color:#ff6b8d;background:linear-gradient(135deg,rgba(255,45,85,.22),rgba(114,87,232,.2))}
  #vyHomeLiveBtn:hover{background:linear-gradient(135deg,#ff2d55,#ff3b6b);color:#fff;box-shadow:0 6px 18px rgba(255,45,85,.42)}
  #vyHomeLiveBtn svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  @keyframes vyHomeLivePulse{0%{box-shadow:0 0 0 0 rgba(255,59,107,.4)}70%{box-shadow:0 0 0 7px rgba(255,59,107,0)}100%{box-shadow:0 0 0 0 rgba(255,59,107,0)}}

  /* ---- Feed cards ---- */
  #feed{display:grid;gap:14px}
  .card.post{padding:15px;border-radius:16px}
  .post-head{gap:10px}
  .post-content{margin:12px 0;font-size:14.5px}
  .post-image{border-radius:14px;max-height:520px}
  img.post-image{background:linear-gradient(100deg,var(--surface2) 30%,var(--line) 50%,var(--surface2) 70%);
    background-size:220% 100%;animation:vyShimmer 1.15s linear infinite}
  img.post-image.vy-media-loaded{animation:none;background:var(--surface2)}
  img.post-image.vy-media-error{animation:none;background:var(--surface2)}
  @keyframes vyShimmer{to{background-position:-120% 0}}
  .post-stats{padding:10px 2px}
  .post-actions{gap:4px;padding-top:6px}
  .action{padding:9px 8px;font-size:13.5px;border-radius:11px}
  .post[data-post]{animation:vyFadeUp .26s ease both}
  @keyframes vyFadeUp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}

  /* ---- Empty state / skeleton / load-more ---- */
  .vy-feed-empty{display:grid;gap:10px;justify-items:center;text-align:center;
    padding:34px 20px;border-radius:16px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow)}
  .vy-feed-empty .vy-fe-ic{width:54px;height:54px;border-radius:16px;display:grid;place-items:center;
    font-size:26px;background:rgba(var(--accent-rgb),.12);color:var(--accent)}
  .vy-feed-empty b{font-size:15px}
  .vy-feed-empty p{margin:0;color:var(--muted);font-size:13px;max-width:300px}
  .vy-skeleton{display:grid;gap:14px}
  .vy-skel-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:15px;box-shadow:var(--shadow)}
  .vy-skel-row{display:flex;gap:10px;align-items:center}
  .vy-skel-av{width:38px;height:38px;border-radius:50%;flex:0 0 38px}
  .vy-skel-line{height:11px;border-radius:6px;margin-top:10px}
  .vy-skel-media{height:180px;border-radius:14px;margin-top:12px}
  .vy-skel-av,.vy-skel-line,.vy-skel-media{background:linear-gradient(100deg,var(--surface2) 30%,var(--line) 50%,var(--surface2) 70%);
    background-size:220% 100%;animation:vyShimmer 1.15s linear infinite}
  .vy-feed-more{justify-self:center;align-self:center;width:100%;max-width:280px;margin:2px auto}
  .vy-feed-caught{text-align:center;color:var(--muted);font-size:12.5px;padding:6px}
  `;

  function injectStyles() {
    if (document.getElementById('vybora-home-css')) return;
    const s = document.createElement('style');
    s.id = 'vybora-home-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ---------------------------------------------------- pull indicator ring */
  function upgradePullIndicator() {
    const el = document.getElementById('vy-pull-ind');
    if (!el || el.dataset.vyRing === '1') return;
    el.dataset.vyRing = '1';
    el.style.setProperty('--vy-pull', '0');
    // Replace the old “↓” arrow with an animated circular progress ring.
    el.innerHTML =
      '<svg viewBox="0 0 36 36" aria-hidden="true">' +
      '<circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="3"></circle>' +
      '<circle class="vy-ring-fill" cx="18" cy="18" r="14" fill="none" stroke="currentColor" stroke-width="3" ' +
      'stroke-linecap="round" stroke-dasharray="88" stroke-dashoffset="88"></circle>' +
      '</svg>';
  }

  function setPullProgress(p) {
    const el = document.getElementById('vy-pull-ind');
    if (!el) return;
    el.style.setProperty('--vy-pull', String(Math.max(0, Math.min(1, p))));
  }

  // The existing inline pull-to-refresh owns the refresh trigger; this passive
  // listener only animates the ring and additionally refreshes stories. It never
  // calls preventDefault(), so scrolling and horizontal story gestures are safe.
  let pStart = null, pActive = false, pDist = 0;
  function overlayOpen() {
    const lv = document.getElementById('langSelectView');
    if (lv && !lv.classList.contains('hidden')) return true;
    const mr = document.getElementById('modalRoot');
    if (mr && mr.children.length) return true;
    const sheet = document.getElementById('vyOfficialSignup') || document.getElementById('vyOtpBox');
    if (sheet && sheet.offsetParent !== null) return true;
    return false;
  }
  function isHome() { try { return !BR || !BR.state || BR.state.page === 'home'; } catch (e) { return true; } }
  function refreshStories() {
    if (refreshingStories) return;
    if (!BR || typeof BR.loadStories !== 'function') return;
    refreshingStories = true;
    Promise.resolve(BR.loadStories())
      .catch(() => toast(H('refreshFailed')))
      .finally(() => { setTimeout(() => { refreshingStories = false; }, 600); });
  }
  function bindPullProgress() {
    document.addEventListener('touchstart', e => {
      if (e.touches.length !== 1 || !isHome()) return;
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 1 || overlayOpen()) return;
      if (e.target && e.target.closest && e.target.closest('.stories,.modal,.vy-list-scroll,#chatMessages,input,textarea,select')) return;
      pStart = e.touches[0].clientY; pActive = false; pDist = 0;
    }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (overlayOpen() || !isHome()) { setPullProgress(0); return; }
      if (pStart == null) return;
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 1 || e.touches.length !== 1) { setPullProgress(0); return; }
      const dy = e.touches[0].clientY - pStart;
      if (dy <= 0) { setPullProgress(0); return; }
      if (!pActive && dy > 18) pActive = true;
      if (!pActive) return;
      pDist = Math.min(dy * 0.5, 90);
      setPullProgress(pDist / 55);
    }, { passive: true });
    document.addEventListener('touchend', () => {
      const shouldRefresh = pActive && pDist >= 55;
      const atTop = (window.scrollY || document.documentElement.scrollTop || 0) <= 1;
      pStart = null; pActive = false; pDist = 0;
      if (shouldRefresh && atTop && isHome()) refreshStories();
      setTimeout(() => setPullProgress(0), 220);
    });
    document.addEventListener('touchcancel', () => { pStart = null; pActive = false; pDist = 0; setPullProgress(0); });
  }

  /* ------------------------------------------------------------ composer UI */
  function enhanceComposer() {
    const tools = document.querySelector('#homePage .composer .composer-tools');
    if (!tools || tools.dataset.vyEnhanced === '1') return;
    tools.dataset.vyEnhanced = '1';
    const openComposer = () => { try { (BR && BR.vyOpenComposer ? BR.vyOpenComposer() : document.getElementById('postText')?.click()); } catch (e) {} };
    const mk = (cls, label, iconSvg) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tool ' + cls;
      b.innerHTML = iconSvg + ' <span>' + ES(label) + '</span>';
      b.onclick = openComposer;
      return b;
    };
    const photoIcon = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';
    const camIcon = '<svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';
    const videoIcon = '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 10 6-3v10l-6-3z"/></svg>';
    const liveIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>';
    // Insert before the existing Smart-suggestion / publish tools so publishing
    // options stay together; all of them open the real composer modal.
    const photoLabel = (BR && typeof BR.vyT === 'function') ? BR.vyT('photo') : T('photo');
    const camLabel = curLang() === 'ar' ? 'كاميرا' : 'Camera';
    tools.insertBefore(mk('vy-composer-photo', photoLabel, photoIcon), tools.firstChild);

    // Direct camera capture button (accept="image/*" capture="environment")
    if (!document.getElementById('vyHomeCameraInput')) {
      const camInput = document.createElement('input');
      camInput.type = 'file';
      camInput.id = 'vyHomeCameraInput';
      camInput.accept = 'image/*';
      camInput.setAttribute('capture', 'environment');
      camInput.style.display = 'none';
      camInput.addEventListener('change', () => {
        const file = camInput.files && camInput.files[0];
        if (!file) return;
        openComposer();
        setTimeout(() => {
          const modalFile = document.querySelector('#modalRoot input[type="file"]');
          if (modalFile) {
            try {
              const dt = new DataTransfer();
              dt.items.add(file);
              modalFile.files = dt.files;
              modalFile.dispatchEvent(new Event('change', { bubbles: true }));
            } catch {}
          }
          camInput.value = '';
        }, 120);
      });
      document.body.appendChild(camInput);
    }
    const camBtn = document.createElement('button');
    camBtn.type = 'button';
    camBtn.id = 'vyHomeCameraBtn';
    camBtn.className = 'tool vy-composer-camera';
    camBtn.setAttribute('aria-label', camLabel);
    camBtn.innerHTML = camIcon + ' <span>' + ES(camLabel) + '</span>';
    camBtn.onclick = () => document.getElementById('vyHomeCameraInput')?.click();
    tools.insertBefore(camBtn, tools.children[1] || null);
    tools.insertBefore(mk('vy-composer-video', H('video'), videoIcon), tools.children[2] || null);
    const liveLabel = curLang() === 'ar' ? 'اكتشف البث المباشر' : H('live');
    if (!document.getElementById('vyHomeLiveBtn')) {
      const liveBtn = document.createElement('button');
      liveBtn.type = 'button';
      liveBtn.id = 'vyHomeLiveBtn';
      liveBtn.className = 'tool vy-composer-live';
      liveBtn.setAttribute('aria-label', liveLabel);
      liveBtn.innerHTML = liveIcon + ' <span>' + ES(H('live')) + '</span>';
      liveBtn.onclick = (e) => {
        e.preventDefault();
        if (liveBtn.dataset.busy === '1') return;
        liveBtn.dataset.busy = '1';
        if (window.VYBORA_STAGE_LIVE && typeof window.VYBORA_STAGE_LIVE.openLiveDiscovery === 'function') {
          Promise.resolve(window.VYBORA_STAGE_LIVE.openLiveDiscovery()).finally(() => {
            setTimeout(() => { delete liveBtn.dataset.busy; }, 500);
          });
        } else if (window.VYBORA_STAGE_LIVE && typeof window.VYBORA_STAGE_LIVE.openPersonalLiveEditor === 'function') {
          if (!BR?.state?.user?.id) {
            delete liveBtn.dataset.busy;
            toast(T('signInFirst') || 'Please sign in first');
            return;
          }
          Promise.resolve(window.VYBORA_STAGE_LIVE.openPersonalLiveEditor()).finally(() => {
            setTimeout(() => { delete liveBtn.dataset.busy; }, 600);
          });
        } else {
          delete liveBtn.dataset.busy;
          toast('LIVE module unavailable');
        }
      };
      tools.insertBefore(liveBtn, tools.children[2] || null);
    }
  }

  /* --------------------------------------------------------------- stories */
  function viewedSet() {
    try { return new Set(JSON.parse(localStorage.getItem(LS_VIEWED) || '[]')); } catch (e) { return new Set(); }
  }
  function saveViewed(set) { try { localStorage.setItem(LS_VIEWED, JSON.stringify([...set].slice(-300))); } catch (e) {} }
  function storyKey(el) { return (el.style.backgroundImage || '') + '|' + (el.textContent || '').trim(); }
  function decorateStories() {
    const box = document.getElementById('stories');
    if (!box) return;
    const seen = viewedSet();
    box.querySelectorAll('.story').forEach(el => {
      el.classList.add('vy-story-item');
      if (el.id === 'addStory') { el.classList.add('vy-add'); return; }
      if (seen.has(storyKey(el))) el.classList.add('vy-viewed');
    });
  }
  function observeStories() {
    const box = document.getElementById('stories');
    if (!box) return;
    decorateStories();
    new MutationObserver(decorateStories).observe(box, { childList: true });
    // Capture phase: mark viewed as soon as a real story is opened, before the
    // existing modal handler runs.
    box.addEventListener('click', e => {
      if (e.target.closest('.vy-story-archive')) return;
      const st = e.target.closest('.story');
      if (!st || st.id === 'addStory') return;
      st.classList.add('vy-viewed');
      const set = viewedSet(); set.add(storyKey(st)); saveViewed(set);
    }, true);
  }

  /* ------------------------------------------------------------------ feed */
  function skeletonHTML() {
    let cards = '';
    for (let i = 0; i < 3; i++) {
      cards += '<div class="vy-skel-card"><div class="vy-skel-row"><div class="vy-skel-av"></div>' +
        '<div style="flex:1"><div class="vy-skel-line" style="width:45%"></div><div class="vy-skel-line" style="width:28%"></div></div></div>' +
        '<div class="vy-skel-line" style="width:92%"></div><div class="vy-skel-line" style="width:70%"></div>' +
        '<div class="vy-skel-media"></div></div>';
    }
    return '<div class="vy-skeleton" aria-hidden="true">' + cards + '</div>';
  }
  function emptyHTML() {
    return '<div class="vy-feed-empty" data-vy-state="empty"><div class="vy-fe-ic">✦</div>' +
      '<b>' + ES(H('emptyTitle')) + '</b><p>' + ES(H('emptyBody')) + '</p>' +
      '<button class="btn vy-feed-cta">' + ES(H('emptyCta')) + '</button></div>';
  }
  function errorHTML(msg) {
    return '<div class="vy-feed-empty" data-vy-state="error"><div class="vy-fe-ic">⚠︎</div>' +
      '<b>' + ES(H('refreshFailed')) + '</b><p>' + ES(msg || '') + '</p>' +
      '<button class="btn vy-feed-retry">' + ES(H('retry')) + '</button></div>';
  }

  function decoratePostMedia(root) {
    root.querySelectorAll('img.post-image').forEach(img => {
      if (img.dataset.vyMedia === '1') return;
      img.dataset.vyMedia = '1';
      const done = () => img.classList.add('vy-media-loaded');
      if (img.complete && img.naturalWidth > 0) done();
      else {
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', () => img.classList.add('vy-media-error'), { once: true });
      }
    });
  }

  function wireEmptyStates(feed) {
    const cta = feed.querySelector('.vy-feed-cta');
    if (cta) cta.onclick = () => { try { BR && BR.vyOpenComposer && BR.vyOpenComposer(); } catch (e) {} };
    const retry = feed.querySelector('.vy-feed-retry');
    if (retry) retry.onclick = () => { if (BR && BR.loadFeed) { retry.disabled = true; Promise.resolve(BR.loadFeed()).finally(() => { retry.disabled = false; }); } };
  }

  async function loadMore(feed, btn) {
    if (btn.dataset.busy === '1') return;
    btn.dataset.busy = '1';
    const label = btn.textContent;
    btn.textContent = H('loadingMore');
    try {
      const rows = await api('/rest/v1/posts?select=*&order=created_at.desc&limit=20&offset=' + feedOffset);
      let fids = new Set();
      if (BR && BR.vyFriendIds) fids = await BR.vyFriendIds();
      let list = rows.filter(p => (BR && BR.vyPostVisible ? BR.vyPostVisible(p, fids) : true));
      if (BR && BR.vyLoadProfileMap) list = await BR.vyLoadProfileMap(list);
      const existing = new Set([...feed.querySelectorAll('.post')].map(x => x.dataset.post));
      const fresh = list.filter(p => !existing.has(String(p.id)));
      const holder = document.createElement('div');
      holder.innerHTML = fresh.map(p => (BR && BR.postCard ? BR.postCard(p) : '')).join('');
      [...holder.children].forEach(node => {
        feed.insertBefore(node, btn);
        if (BR && BR.bindPost) BR.bindPost(node);
      });
      decoratePostMedia(feed);
      feedOffset += rows.length;
      if (rows.length < 20 || fresh.length === 0) {
        btn.remove();
        if (!feed.querySelector('.vy-feed-caught')) {
          const c = document.createElement('div'); c.className = 'vy-feed-caught'; c.textContent = H('allCaughtUp'); feed.append(c);
        }
      } else {
        btn.dataset.busy = '';
        btn.textContent = label;
      }
    } catch (e) {
      btn.dataset.busy = '';
      btn.textContent = label;
      toast(H('loadFailed'));
    }
  }

  function ensureLoadMore(feed, count) {
    if (!count) return;
    let more = feed.querySelector('.vy-feed-more');
    if (!more) {
      more = document.createElement('button');
      more.type = 'button';
      more.className = 'btn secondary vy-feed-more';
      more.textContent = H('loadMore');
      feed.append(more);
      more.onclick = () => loadMore(feed, more);
    }
  }

  function processFeed() {
    const feed = document.getElementById('feed');
    if (!feed) return;

    // 1) Loading placeholder → animated skeleton.
    const loading = feed.querySelector(':scope > .empty:not(.card)');
    if (loading) {
      if (!feed.querySelector('.vy-skeleton')) loading.outerHTML = skeletonHTML();
      feedOffset = 0;
      return;
    }

    // 2) Empty / error card (loadFeed renders both as .card.empty).
    const cardEmpty = feed.querySelector(':scope > .card.empty');
    if (cardEmpty) {
      const txt = (cardEmpty.textContent || '').trim();
      if (txt === T('noPosts')) {
        cardEmpty.outerHTML = emptyHTML();
        wireEmptyStates(feed);
      } else if (!feed.querySelector('.vy-feed-empty[data-vy-state="error"]')) {
        cardEmpty.outerHTML = errorHTML(txt);
        wireEmptyStates(feed);
        toast(H('refreshFailed'));
      }
      feedOffset = 0;
      return;
    }

    // 3) Posts present → decorate media and offer incremental loading.
    const posts = feed.querySelectorAll(':scope > .post');
    if (posts.length) {
      decoratePostMedia(feed);
      if (feedOffset === 0) feedOffset = posts.length;
      ensureLoadMore(feed, posts.length);
    }
  }

  function observeFeed() {
    const feed = document.getElementById('feed');
    if (!feed) return;
    processFeed();
    new MutationObserver(processFeed).observe(feed, { childList: true });
  }

  /* ---------------------------------------------------------------- install */
  function install(bridge) {
    if (!bridge || bridge._homeRedesignInstalled) return;
    bridge._homeRedesignInstalled = true;
    BR = bridge;
    try {
      injectStyles();
      upgradePullIndicator();
      bindPullProgress();
      enhanceComposer();
      observeStories();
      observeFeed();
    } catch (e) {
      console.warn('VYBORA_HOME install:', e);
    }
    // Re-apply light decorations if the app re-enters the home page.
    try {
      if (typeof bridge.navigate === 'function' && !bridge._homeNavWrapped) {
        bridge._homeNavWrapped = true;
        const base = bridge.navigate;
        bridge.navigate = function (page) {
          base(page);
          if (page === 'home') { try { decorateStories(); processFeed(); } catch (e) {} }
        };
      }
    } catch (e) {}
  }

  window.VYBORA_HOME = {
    install,
    // Exposed for re-use / testing: refresh latest posts + stories without
    // reloading the whole application.
    refresh: async function () {
      try {
        if (BR && BR.loadFeed) await BR.loadFeed();
        if (BR && BR.loadStories) await BR.loadStories();
      } catch (e) { toast(H('refreshFailed')); }
    }
  };
})();
