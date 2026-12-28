/* ==========================================================================
 * VYBORA V55 UX — Facebook-inspired Mobile UX, Real Reels & Organized Profile
 * --------------------------------------------------------------------------
 * Additive, self-contained module installed AFTER all other modules so its
 * invariants (icon-only header/nav, single action row, 4 clean profile tabs)
 * always win. Safe with missing Supabase columns/tables (SELECT * + fallbacks).
 * Supabase URL is kept safely concatenated, matching the rest of the app.
 * Hooks: window.VYBORA_V55_UX.install(bridge).
 * ========================================================================== */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';

  let BR = null;
  let installed = false;
  let reelsObserver = null;
  let reelsMuted = true;
  let reelsLoaded = false;
  let reelsLoading = false;
  let guardTabs = false;
  let guardComposer = false;
  let guardActions = false;

  const $ = id => document.getElementById(id);
  const esc = v => (BR && BR.safe) ? BR.safe(v) : String(v == null ? '' : v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const lang = () => String(BR?.state?.lang || document.documentElement.lang || 'ar').slice(0, 2);
  const uid = () => BR?.state?.user?.id || BR?.state?.session?.user?.id || null;
  const isAr = () => lang() === 'ar';
  const L = (ar, en, fr, tr) => ({ ar, en, fr: fr || en, tr: tr || en }[lang()] || en);

  function toast(msg) { try { BR?.toast?.(msg); } catch {} }
  function api(path, opts) {
    if (BR && typeof BR.api === 'function') return BR.api(path, opts);
    const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...((opts && opts.headers) || {}) };
    let token = SUPABASE_KEY;
    try { token = BR?.state?.session?.access_token || SUPABASE_KEY; } catch {}
    headers.Authorization = 'Bearer ' + token;
    return fetch(SUPABASE_URL + path, { ...(opts || {}), headers }).then(async res => {
      const txt = await res.text();
      let data; try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
      if (!res.ok) throw new Error((data && (data.msg || data.message || data.error)) || ('HTTP ' + res.status));
      return data;
    });
  }
  async function resilientWrite(path, method, payload) {
    if (BR && typeof BR.vyResilientWrite === 'function') return BR.vyResilientWrite(path, method, payload);
    const body = { ...(payload || {}) };
    delete body.id;
    for (let i = 0; i < 6; i++) {
      try {
        return await api(path, { method, headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) });
      } catch (err) {
        const m = String(err?.message || '').match(/column\s+"?([a-zA-Z0-9_]+)"?\s+of|Could not find the '([a-zA-Z0-9_]+)' column/i);
        const col = m && (m[1] || m[2]);
        if (col && col in body) { delete body[col]; continue; }
        throw err;
      }
    }
  }
  function uploads(file, folder) {
    return BR?.uploadMedia ? BR.uploadMedia(file, folder) : Promise.reject(new Error(L('وحدة الرفع غير متاحة', 'Upload unavailable')));
  }
  function cleanHandle(v) {
    const s = String(v || '').trim().replace(/^@+/, '').replace(/@+$/, '');
    return s ? (s.includes('@') ? s : '@' + s) : '';
  }
  function avatarHTML(url, name, extraCls = '') {
    const nm = String(name || 'V').trim().charAt(0).toUpperCase() || 'V';
    if (url) return `<img class="vy-v55-avatar ${extraCls}" src="${esc(url)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'vy-v55-avatar ${extraCls}',textContent:'${esc(nm)}'}))">`;
    return `<div class="vy-v55-avatar ${extraCls}">${esc(nm)}</div>`;
  }
  function videoURL(p) {
    const type = String(p?.media_type || '').toLowerCase();
    const raw = String(p?.video_url || (type.includes('video') ? (p?.media_url || '') : '') || '').trim();
    if (!raw) return '';
    const looksVideo = /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(raw);
    if (type.includes('video') || p?.video_url || looksVideo) {
      if (/^https?:\/\//i.test(raw) || /^blob:/i.test(raw)) return raw;
    }
    return '';
  }
  function imageURL(p) {
    const raw = String(p?.image_url || (p?.media_type === 'image' ? p?.media_url : '') || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw) || /^blob:/i.test(raw) || /^data:image\//i.test(raw)) return raw;
    return '';
  }
  function isVideoPost(p) { return !!videoURL(p) || String(p?.media_type || '').toLowerCase().includes('video'); }
  function fmtCount(n) { const x = Number(n) || 0; return x >= 1000 ? (x / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(x); }

  /* ====================================================================== CSS */
  const CSS = `
  /* ---- V55 TOP HEADER: VYBORA + icon-only ☰ 🔍 + ---- */
  body.vy-v55-ux .topbar .top-left .brand-name,
  body.vy-v55-ux .top-left .brand-name {
    display: inline-flex !important;
    visibility: visible !important;
    font-weight: 900 !important;
    font-size: 17px !important;
    letter-spacing: .5px !important;
    color: #f4eeff !important;
  }
  body.vy-v55-ux .topbar .top-actions > :not(#vyPersonalDrawerBtn):not(#vyTopSearchIconBtn):not(#vyV55PlusBtn) {
    display: none !important;
  }
  body.vy-v55-ux #vyV55PlusBtn,
  body.vy-v55-ux #vyTopSearchIconBtn,
  body.vy-v55-ux #vyPersonalDrawerBtn {
    display: grid !important;
    place-items: center !important;
    width: 38px !important;
    height: 38px !important;
    min-width: 38px !important;
    min-height: 38px !important;
    padding: 0 !important;
    border-radius: 12px !important;
    background: rgba(45, 24, 92, .78) !important;
    border: 1px solid rgba(168, 85, 247, .4) !important;
    color: #f3ecff !important;
    font-size: 22px !important;
    line-height: 1 !important;
    box-shadow: 0 4px 14px rgba(9, 4, 24, .35) !important;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    cursor: pointer !important;
  }
  body.vy-v55-ux #vyV55PlusBtn svg { width: 20px !important; height: 20px !important; stroke: currentColor; fill: none; stroke-width: 2.2; }
  body.vy-v55-ux #vyV55PlusBtn:active { transform: scale(.94); }
  #vyV55PlusMenu {
    position: fixed;
    top: calc(58px + env(safe-area-inset-top, 0px));
    inset-inline-end: 12px;
    z-index: 2147483100;
    width: min(240px, calc(100vw - 24px));
    padding: 8px;
    border-radius: 18px;
    background: linear-gradient(165deg, rgba(46, 22, 96, .96), rgba(19, 9, 44, .98));
    border: 1px solid rgba(192, 132, 252, .45);
    box-shadow: 0 18px 50px rgba(4, 1, 14, .7), inset 0 1px 0 rgba(255, 255, 255, .12);
    backdrop-filter: blur(22px);
    -webkit-backdrop-filter: blur(22px);
    display: grid;
    gap: 4px;
    animation: vyV55DropIn .16s ease both;
  }
  @keyframes vyV55DropIn { from { opacity: 0; transform: translateY(-8px) scale(.97) } to { opacity: 1; transform: none } }
  #vyV55PlusMenu .vy-v55-plus-item {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    min-height: 44px;
    padding: 9px 12px;
    border: 0;
    border-radius: 12px;
    background: transparent;
    color: #f7f3ff;
    font-size: 13.5px;
    font-weight: 700;
    text-align: start;
    cursor: pointer;
  }
  #vyV55PlusMenu .vy-v55-plus-item:hover,
  #vyV55PlusMenu .vy-v55-plus-item:active { background: rgba(139, 92, 246, .28); }
  #vyV55PlusMenu .vy-v55-plus-ic {
    width: 28px;
    height: 28px;
    display: grid;
    place-items: center;
    border-radius: 9px;
    background: rgba(255, 255, 255, .08);
    font-size: 15px;
  }

  /* ---- V55 HOME COMPOSER ---- */
  body.vy-v55-ux #homePage .card.composer {
    padding: 12px 12px 10px !important;
    border-radius: 18px !important;
    background: rgba(24, 12, 52, .78) !important;
    border: 1px solid rgba(168, 85, 247, .28) !important;
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    box-shadow: 0 8px 30px rgba(5, 2, 16, .35) !important;
  }
  body.vy-v55-ux #homePage .card.composer .vy-v55-composer-row {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
  }
  body.vy-v55-ux #homePage .card.composer #vyV55ComposerAvatar,
  body.vy-v55-ux #homePage .card.composer #composerAvatar {
    width: 42px !important;
    height: 42px !important;
    min-width: 42px !important;
    min-height: 42px !important;
    border-radius: 50% !important;
    border: 2px solid rgba(168, 85, 247, .6) !important;
    display: grid !important;
    place-items: center !important;
    overflow: hidden !important;
    cursor: pointer !important;
    font-size: 17px !important;
    font-weight: 900 !important;
    background: linear-gradient(135deg, #4c1d95, #be123c) !important;
    color: #fff !important;
    padding: 0 !important;
  }
  body.vy-v55-ux #homePage .card.composer #vyV55ComposerAvatar img,
  body.vy-v55-ux #homePage .card.composer #composerAvatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
  body.vy-v55-ux #homePage .card.composer #postText {
    flex: 1 1 auto !important;
    min-width: 0 !important;
    height: 42px !important;
    min-height: 42px !important;
    max-height: 96px !important;
    padding: 0 14px !important;
    border-radius: 999px !important;
    border: 1px solid rgba(168, 85, 247, .24) !important;
    background: rgba(255, 255, 255, .06) !important;
    color: #f5f0ff !important;
    font-size: 13.5px !important;
    line-height: 42px !important;
    resize: none !important;
    overflow: hidden !important;
    read-only: false !important;
  }
  body.vy-v55-ux #homePage .card.composer #postText::placeholder { color: #b6a9d6 !important; }
  body.vy-v55-ux #homePage .card.composer #vyV55GalleryBtn {
    flex: 0 0 42px !important;
    width: 42px !important;
    height: 42px !important;
    min-width: 42px !important;
    border-radius: 50% !important;
    border: 1px solid rgba(168, 85, 247, .35) !important;
    background: rgba(139, 92, 246, .2) !important;
    color: #f5f0ff !important;
    display: grid !important;
    place-items: center !important;
    font-size: 19px !important;
    padding: 0 !important;
    cursor: pointer !important;
  }
  body.vy-v55-ux #homePage .card.composer .vy-v55-composer-sub {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 9px;
    padding-top: 9px;
    border-top: 1px solid rgba(168, 85, 247, .16);
    flex-wrap: wrap;
  }
  body.vy-v55-ux #homePage .card.composer .vy-v55-sub-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 4px 11px;
    border-radius: 999px;
    border: 1px solid rgba(168, 85, 247, .2);
    background: rgba(255, 255, 255, .045);
    color: #c9bee6 !important;
    font-size: 12px !important;
    font-weight: 700 !important;
    cursor: pointer;
  }
  body.vy-v55-ux #homePage .card.composer .vy-v55-live-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 4px 11px;
    border-radius: 999px;
    border: 1px solid rgba(255, 77, 125, .32);
    background: rgba(255, 45, 85, .08);
    color: #ffbfd0 !important;
    font-size: 12px !important;
    font-weight: 700 !important;
    cursor: pointer;
  }
  body.vy-v55-ux #homePage .card.composer .vy-v55-live-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #ff214f;
    box-shadow: 0 0 7px rgba(255, 33, 79, .9);
    flex: 0 0 7px;
  }
  body.vy-v55-ux #homePage .card.composer #vyV55SendBtn {
    margin-inline-start: auto;
    width: 32px !important;
    height: 32px !important;
    min-width: 32px !important;
    border-radius: 50% !important;
    border: 1px solid rgba(168, 85, 247, .34) !important;
    background: rgba(139, 92, 246, .24) !important;
    color: #f3ecff !important;
    display: grid !important;
    place-items: center !important;
    font-size: 14px !important;
    padding: 0 !important;
    cursor: pointer !important;
  }
  body.vy-v55-ux #homePage .card.composer .field:not(.vy-v55-caption),
  body.vy-v55-ux #homePage .card.composer .composer-tools,
  body.vy-v55-ux #homePage .card.composer .composer-top { display: none !important; }

  /* ---- V55 MEDIA PICKER / SHEET SHARED ---- */
  .vy-v55-sheet-back {
    position: fixed;
    inset: 0;
    z-index: 2147483200;
    background: rgba(5, 2, 14, .7);
    backdrop-filter: blur(7px);
    -webkit-backdrop-filter: blur(7px);
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .vy-v55-sheet {
    width: min(500px, 100%);
    max-height: 88dvh;
    overflow-y: auto;
    background: linear-gradient(175deg, rgba(36, 17, 78, .99), rgba(14, 7, 32, .99));
    border: 1px solid rgba(192, 132, 252, .42);
    border-bottom: 0;
    border-radius: 24px 24px 0 0;
    padding: 14px 16px calc(20px + env(safe-area-inset-bottom));
    box-shadow: 0 -18px 55px rgba(0, 0, 0, .7), inset 0 1px 0 rgba(255, 255, 255, .1);
    display: grid;
    gap: 12px;
    animation: vyV55SheetIn .22s cubic-bezier(.22, .61, .36, 1);
  }
  @keyframes vyV55SheetIn { from { transform: translateY(30px); opacity: .4 } to { transform: none; opacity: 1 } }
  .vy-v55-sheet-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .vy-v55-sheet-head h3 { margin: 0; font-size: 16px; font-weight: 900; color: #fff; }
  .vy-v55-sheet-close {
    width: 34px;
    height: 34px;
    border-radius: 11px;
    border: 1px solid rgba(168, 85, 247, .3);
    background: rgba(255, 255, 255, .07);
    color: #fff;
    font-size: 17px;
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .vy-v55-camera-header {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
    padding: 12px;
    border-radius: 16px;
    background: linear-gradient(135deg, rgba(139, 92, 246, .24), rgba(255, 33, 79, .14));
    border: 1px solid rgba(192, 132, 252, .34);
  }
  .vy-v55-cam-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-height: 76px;
    border-radius: 14px;
    border: 1px solid rgba(255, 255, 255, .18);
    background: rgba(20, 9, 45, .75);
    color: #fff;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
  }
  .vy-v55-cam-btn span:first-child { font-size: 25px; line-height: 1; }
  .vy-v55-gallery-trigger {
    width: 100%;
    min-height: 50px;
    border-radius: 14px;
    border: 1px dashed rgba(192, 132, 252, .55);
    background: rgba(139, 92, 246, .13);
    color: #f3ecff;
    font-size: 13.5px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    cursor: pointer;
  }
  .vy-v55-previews { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .vy-v55-preview {
    position: relative;
    aspect-ratio: 1;
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid rgba(168, 85, 247, .35);
    background: #0d0620;
  }
  .vy-v55-preview img,
  .vy-v55-preview video { width: 100%; height: 100%; object-fit: cover; display: block; }
  .vy-v55-preview .vy-v55-rm {
    position: absolute;
    top: 4px;
    inset-inline-end: 4px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 0;
    background: rgba(10, 4, 24, .85);
    color: #fff;
    font-size: 13px;
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .vy-v55-field {
    display: grid;
    gap: 6px;
    color: #d6c9f5;
    font-size: 12.5px;
    font-weight: 700;
  }
  .vy-v55-field textarea,
  .vy-v55-field input,
  .vy-v55-field select {
    width: 100%;
    box-sizing: border-box;
    padding: 10px 12px;
    border-radius: 12px;
    border: 1px solid rgba(168, 85, 247, .32);
    background: rgba(12, 6, 28, .8);
    color: #fff;
    font-size: 13.5px;
  }
  .vy-v55-primary {
    width: 100%;
    min-height: 46px;
    border-radius: 14px;
    border: 0;
    background: linear-gradient(135deg, #8b5cf6, #d946ef);
    color: #fff;
    font-size: 14px;
    font-weight: 900;
    cursor: pointer;
    box-shadow: 0 8px 24px rgba(139, 92, 246, .38);
  }
  .vy-v55-primary:disabled { opacity: .6; cursor: default; }
  .vy-v55-hidden-input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }

  /* ---- V55 REELS: FULL-HEIGHT VERTICAL SWIPEABLE FEED ---- */
  #reelsPage.page { padding: 0 !important; overflow: hidden !important; }
  .vy-reels-root {
    position: relative;
    width: 100%;
    height: calc(100dvh - 58px - 64px - env(safe-area-inset-bottom, 0px));
    min-height: 420px;
    overflow-y: auto;
    overflow-x: hidden;
    scroll-snap-type: y mandatory;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    background: #06030f;
  }
  .vy-reels-root::-webkit-scrollbar { display: none; }
  .vy-v55-reels-topbar {
    position: absolute;
    top: 10px;
    inset-inline: 0;
    z-index: 12;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 14px;
    pointer-events: none;
  }
  .vy-v55-reels-title {
    color: #fff;
    font-size: 18px;
    font-weight: 900;
    text-shadow: 0 2px 12px rgba(0, 0, 0, .8);
    letter-spacing: .4px;
  }
  .vy-v55-reels-topbar button {
    pointer-events: auto;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, .28);
    background: rgba(30, 14, 66, .72);
    color: #fff;
    font-size: 22px;
    display: grid;
    place-items: center;
    backdrop-filter: blur(12px);
    cursor: pointer;
  }
  .vy-v55-reel-slide {
    position: relative;
    width: 100%;
    height: 100%;
    scroll-snap-align: start;
    scroll-snap-stop: always;
    display: grid;
    place-items: center;
    overflow: hidden;
    background: radial-gradient(circle at 50% 40%, #23104d, #05020d 72%);
  }
  .vy-v55-reel-video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    background: #05020d;
  }
  .vy-v55-reel-gradient {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(180deg, rgba(6, 2, 16, .55) 0%, transparent 24%, transparent 58%, rgba(6, 2, 16, .88) 100%);
  }
  .vy-v55-reel-author {
    position: absolute;
    top: 62px;
    inset-inline-start: 14px;
    z-index: 6;
    display: flex;
    align-items: center;
    gap: 9px;
    color: #fff;
    text-shadow: 0 1px 8px rgba(0, 0, 0, .8);
  }
  .vy-v55-reel-author .vy-v55-avatar { width: 38px; height: 38px; border: 2px solid #fff; }
  .vy-v55-reel-author b { font-size: 13.5px; display: block; }
  .vy-v55-reel-author small { font-size: 10.5px; opacity: .8; }
  .vy-v55-reel-actions {
    position: absolute;
    inset-inline-end: 12px;
    bottom: 84px;
    z-index: 7;
    display: grid;
    gap: 14px;
    justify-items: center;
  }
  .vy-v55-reel-act {
    display: grid;
    gap: 3px;
    justify-items: center;
    color: #fff;
    background: none;
    border: 0;
    padding: 0;
    font-size: 25px;
    line-height: 1;
    filter: drop-shadow(0 2px 6px rgba(0, 0, 0, .7));
    cursor: pointer;
  }
  .vy-v55-reel-act small { font-size: 10.5px; font-weight: 800; }
  .vy-v55-reel-act.liked { color: #ff3b6b; }
  .vy-v55-reel-caption {
    position: absolute;
    inset-inline-start: 14px;
    inset-inline-end: 72px;
    bottom: 26px;
    z-index: 6;
    color: #fff;
    font-size: 13px;
    line-height: 1.55;
    text-shadow: 0 1px 8px rgba(0, 0, 0, .9);
  }
  .vy-v55-reel-caption b { display: block; margin-bottom: 3px; font-size: 13.5px; }
  .vy-v55-reel-empty,
  .vy-v55-album-empty {
    min-height: 100%;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 10px;
    text-align: center;
    color: #d6c9f5;
    padding: 30px;
  }
  .vy-v55-reel-empty span { font-size: 42px; }
  .vy-v55-reel-empty button {
    min-height: 42px;
    padding: 0 18px;
    border-radius: 999px;
    border: 0;
    background: linear-gradient(135deg, #8b5cf6, #d946ef);
    color: #fff;
    font-weight: 800;
    cursor: pointer;
  }

  /* ---- V55 PROFILE: ONE ACTION ROW + ICON CAMERAS + TABS ---- */
  body.vy-v55-ux #profileCover .vy-cover-edit,
  body.vy-v55-ux #profileCover .btn,
  body.vy-v55-ux #vyAvatarEdit,
  body.vy-v55-ux #profilePage .vy-avatar-camera {
    width: 38px !important;
    height: 38px !important;
    min-width: 38px !important;
    min-height: 38px !important;
    padding: 0 !important;
    border-radius: 50% !important;
    border: 1px solid rgba(255, 255, 255, .38) !important;
    background: rgba(15, 8, 34, .86) !important;
    color: #fff !important;
    display: grid !important;
    place-items: center !important;
    font-size: 17px !important;
    line-height: 1 !important;
    white-space: nowrap !important;
    backdrop-filter: blur(10px);
    cursor: pointer !important;
  }
  body.vy-v55-ux #profileCover .vy-cover-edit {
    position: absolute !important;
    inset-inline-end: 12px !important;
    inset-inline-start: auto !important;
    bottom: 12px !important;
    top: auto !important;
    z-index: 8 !important;
  }
  body.vy-v55-ux #profilePage .vy-avatar-wrap {
    position: relative !important;
    display: inline-block !important;
  }
  body.vy-v55-ux #profilePage #vyAvatarEdit,
  body.vy-v55-ux #profilePage .vy-avatar-camera {
    position: absolute !important;
    bottom: 2px !important;
    inset-inline-end: 0 !important;
    inset-inline-start: auto !important;
    top: auto !important;
    z-index: 8 !important;
  }
  body.vy-v55-ux #profilePage #vyProfileDecorateBtn,
  body.vy-v55-ux #profilePage #vyCreateStageProfileBtn,
  body.vy-v55-ux #profilePage [data-i18n="decorate"],
  body.vy-v55-ux #profilePage .vy-decorate-btn,
  body.vy-v55-ux #profilePage #profileOptions {
    display: none !important;
  }
  body.vy-v55-ux #profilePage .profile-info {
    flex-direction: column !important;
    align-items: center !important;
    text-align: center !important;
    margin-top: -54px !important;
    padding: 0 16px 12px !important;
    gap: 10px !important;
  }
  body.vy-v55-ux #profilePage .profile-info .details {
    width: 100% !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: center !important;
    text-align: center !important;
  }
  body.vy-v55-ux #profilePage #vyProfileOwnActions {
    width: 100% !important;
    padding: 0 16px 12px !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 8px !important;
    margin-top: 4px !important;
  }
  body.vy-v55-ux #profilePage #vyProfileOwnActions .vy-own-secondary-row {
    display: flex !important;
    align-items: center !important;
    gap: 8px !important;
    width: 100% !important;
  }
  body.vy-v55-ux #vyAddStoryProfileBtn {
    width: 100% !important;
    min-height: 44px !important;
    border-radius: 13px !important;
    background: linear-gradient(135deg, #2563eb, #7257e8) !important;
    color: #fff !important;
    font-weight: 800 !important;
    font-size: 14.5px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 8px !important;
  }
  body.vy-v55-ux #editProfile {
    display: inline-flex !important;
    visibility: visible !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 6px !important;
    flex: 1 1 auto !important;
    min-width: 140px !important;
    min-height: 44px !important;
    border-radius: 13px !important;
    background: rgba(58, 32, 114, .92) !important;
    border: 1px solid rgba(168, 85, 247, .45) !important;
    color: #fff !important;
    font-weight: 800 !important;
    font-size: 14px !important;
    padding: 0 16px !important;
  }
  body.vy-v55-ux #vyPersonalLiveBtn {
    min-height: 42px !important;
    padding: 0 12px !important;
    font-size: 12px !important;
    font-weight: 800 !important;
  }
  body.vy-v55-ux #vyProfileMoreBtn {
    flex: 0 0 42px !important;
    width: 42px !important;
    height: 42px !important;
    min-height: 42px !important;
    border-radius: 13px !important;
    display: grid !important;
    place-items: center !important;
    font-size: 21px !important;
    background: rgba(45, 24, 92, .9) !important;
    border: 1px solid rgba(168, 85, 247, .4) !important;
    color: #fff !important;
    padding: 0 !important;
    cursor: pointer !important;
  }
  body.vy-v55-ux #profilePage .tabs {
    display: grid !important;
    grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
    gap: 0 !important;
  }
  body.vy-v55-ux #vyProfileAlbumView,
  body.vy-v55-ux #vyAboutPanel {
    margin-top: 12px;
  }
  .vy-v55-albums-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    padding: 12px;
  }
  .vy-v55-album-tile {
    display: grid;
    gap: 7px;
    justify-items: center;
    padding: 14px 6px;
    border-radius: 16px;
    border: 1px solid rgba(168, 85, 247, .3);
    background: linear-gradient(160deg, rgba(45, 24, 92, .75), rgba(20, 10, 44, .85));
    color: #f4eeff;
    cursor: pointer;
  }
  .vy-v55-album-tile span { font-size: 26px; line-height: 1; }
  .vy-v55-album-tile b { font-size: 11.5px; font-weight: 800; text-align: center; line-height: 1.35; }
  .vy-v55-album-tile small { font-size: 10.5px; color: #b9add9; }
  .vy-v55-photo-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
    padding: 10px;
  }
  .vy-v55-photo-grid img,
  .vy-v55-photo-grid video {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: 10px;
    background: #160a32;
    cursor: pointer;
  }
  .vy-v55-subhead {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 14px 4px;
    color: #f4eeff;
    font-weight: 900;
    font-size: 14px;
  }
  .vy-v55-subhead button {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    border: 1px solid rgba(168, 85, 247, .35);
    background: rgba(45, 24, 92, .75);
    color: #fff;
    font-size: 17px;
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .vy-v55-about-card { padding: 14px 16px; }
  .vy-v55-about-card h3 { margin: 0 0 12px; font-size: 15px; }
  .vy-v55-about-rows { display: grid; gap: 9px; }
  .vy-v55-about-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    padding: 8px 0;
    border-bottom: 1px solid rgba(168, 85, 247, .14);
    font-size: 13px;
  }
  .vy-v55-about-row:last-child { border-bottom: 0; }
  .vy-v55-about-row span { color: #b9add9; font-weight: 700; }
  .vy-v55-about-row b { color: #f6f3ff; font-weight: 700; text-align: end; word-break: break-word; }

  /* ---- ORGANIZED PROFILE MORE PANEL ---- */
  #vyV55ProfMoreBack {
    position: fixed;
    inset: 0;
    z-index: 2147483300;
    background: rgba(5, 2, 14, .68);
    backdrop-filter: blur(6px);
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  #vyV55ProfMoreBack .vy-v55-pm {
    width: min(480px, 100%);
    max-height: 86dvh;
    overflow-y: auto;
    background: linear-gradient(175deg, rgba(36, 17, 78, .99), rgba(14, 7, 32, .99));
    border: 1px solid rgba(192, 132, 252, .42);
    border-bottom: 0;
    border-radius: 24px 24px 0 0;
    padding: 14px 16px calc(20px + env(safe-area-inset-bottom));
    box-shadow: 0 -18px 55px rgba(0, 0, 0, .7);
    display: grid;
    gap: 8px;
    animation: vyV55SheetIn .2s ease both;
  }
  .vy-v55-pm-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-bottom: 6px;
    border-bottom: 1px solid rgba(168, 85, 247, .22);
  }
  .vy-v55-pm-back {
    width: 36px;
    height: 36px;
    border-radius: 11px;
    border: 1px solid rgba(168, 85, 247, .34);
    background: rgba(255, 255, 255, .07);
    color: #fff;
    font-size: 19px;
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .vy-v55-pm-head b { color: #fff; font-size: 15px; font-weight: 900; }
  .vy-v55-pm-cat { display: grid; gap: 6px; }
  .vy-v55-pm-cat-head {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 11px;
    min-height: 50px;
    padding: 10px 13px;
    border-radius: 14px;
    border: 1px solid rgba(168, 85, 247, .28);
    background: rgba(45, 24, 92, .6);
    color: #f6f3ff;
    font-size: 14px;
    font-weight: 800;
    text-align: start;
    cursor: pointer;
  }
  .vy-v55-pm-cat-head .vy-v55-cat-ic { font-size: 19px; }
  .vy-v55-pm-cat-head .vy-v55-cat-arrow { margin-inline-start: auto; font-size: 13px; color: #c4b5fd; transition: transform .18s ease; }
  .vy-v55-pm-cat.open .vy-v55-cat-head .vy-v55-cat-arrow { transform: rotate(90deg); }
  .vy-v55-pm-items {
    display: none;
    gap: 5px;
    padding: 2px 0 2px 12px;
  }
  .vy-v55-pm-cat.open .vy-v55-pm-items { display: grid; }
  .vy-v55-pm-item {
    width: 100%;
    min-height: 44px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    border-radius: 12px;
    border: 1px solid rgba(168, 85, 247, .16);
    background: rgba(255, 255, 255, .045);
    color: #e9e0ff;
    font-size: 13px;
    font-weight: 700;
    text-align: start;
    cursor: pointer;
  }
  .vy-v55-pm-item:active { background: rgba(139, 92, 246, .28); }
  .vy-v55-pm-item .vy-v55-pm-badge {
    margin-inline-start: auto;
    font-size: 10.5px;
    padding: 3px 8px;
    border-radius: 999px;
    background: rgba(139, 92, 246, .28);
    color: #e9d5ff;
  }
  `;

  function injectStyles() {
    if ($('vyV55Css')) return;
    const s = document.createElement('style');
    s.id = 'vyV55Css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* =========================================================== TOP + MENU */
  function buildPlusButton() {
    const actions = document.querySelector('.topbar .top-actions');
    if (!actions) return;
    let btn = $('vyV55PlusBtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'vyV55PlusBtn';
      btn.setAttribute('aria-label', L('إضافة', 'Create', 'Ajouter', 'Ekle'));
      btn.title = L('إضافة', 'Create', 'Ajouter', 'Ekle');
      btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
      btn.onclick = (e) => { e.stopPropagation(); togglePlusMenu(); };
      actions.appendChild(btn);
    }
    $('vyTopSearchIconBtn')?.setAttribute('aria-label', L('بحث', 'Search', 'Rechercher', 'Ara'));
    $('vyPersonalDrawerBtn')?.setAttribute('aria-label', L('القائمة', 'Menu', 'Menu', 'Menü'));
  }
  function closePlusMenu() { $('vyV55PlusMenu')?.remove(); }
  function togglePlusMenu() {
    if ($('vyV55PlusMenu')) { closePlusMenu(); return; }
    const items = [
      { ic: '📝', label: L('إضافة منشور', 'New post', 'Nouvelle publication', 'Yeni gönderi'), run: () => BR?.vyOpenComposer?.() || openPostPicker() },
      { ic: '✨', label: L('إضافة قصة', 'Add story', 'Ajouter une story', 'Hikaye ekle'), run: () => BR?.vyOpenStory?.() || BR?.navigate?.('home') },
      { ic: '💡', label: L('اقتراح ذكي', 'Smart suggestion', 'Suggestion intelligente', 'Akıllı öneri'), run: () => BR?.vyOpenSmart?.() || $('suggestPost')?.click() },
      { ic: '🎬', label: L('إضافة ريلز', 'Add Reel', 'Ajouter un Reel', 'Reel ekle'), run: () => openReelPicker() }
    ];
    const m = document.createElement('div');
    m.id = 'vyV55PlusMenu';
    m.setAttribute('role', 'menu');
    m.innerHTML = items.map((it, i) => `<button type="button" class="vy-v55-plus-item" data-i="${i}"><span class="vy-v55-plus-ic">${it.ic}</span><span>${esc(it.label)}</span></button>`).join('');
    document.body.appendChild(m);
    m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { closePlusMenu(); items[Number(b.dataset.i)].run(); });
    setTimeout(() => document.addEventListener('click', onDocClosePlus, { once: true }), 0);
  }
  function onDocClosePlus(e) {
    if (!e.target?.closest?.('#vyV55PlusMenu, #vyV55PlusBtn')) closePlusMenu();
    else setTimeout(() => document.addEventListener('click', onDocClosePlus, { once: true }), 0);
  }

  /* ======================================================== HOME COMPOSER */
  function buildComposer() {
    const composer = document.querySelector('#homePage .card.composer');
    if (!composer || composer.dataset.vyV55 === '1') return;
    guardComposer = true;
    composer.dataset.vyV55 = '1';
    composer.innerHTML = `
      <div class="vy-v55-composer-row">
        <button type="button" id="vyV55ComposerAvatar" aria-label="${esc(L('الملف الشخصي', 'Profile'))}"></button>
        <button type="button" id="vyV55ComposerTrigger" class="vy-v55-post-trigger" data-legacy-posttext="1" aria-label="${esc(L('بم تفكر؟', "What's on your mind?", 'Que pensez-vous ?', 'Aklından ne geçiyor?'))}">${esc(L('بم تفكر؟', "What's on your mind?", 'Que pensez-vous ?', 'Aklından ne geçiyor?'))}</button>
        <button type="button" id="vyV55GalleryBtn" aria-label="${esc(L('المعرض', 'Gallery'))}" title="${esc(L('صور/فيديو من المعرض', 'Photos/videos from gallery'))}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.2" fill="currentColor" stroke="none"/><path d="m21 15-4.8-4.8a1 1 0 0 0-1.4 0L5 20"/></svg>
        </button>
      </div>
      <div class="vy-v55-composer-sub">
        <button type="button" id="suggestPost" class="vy-v55-sub-btn">✦ ${esc(L('اقتراح ذكي', 'Smart suggestion', 'Suggestion', 'Akıllı öneri'))}</button>
        <button type="button" id="vyV55LiveBtn" class="vy-v55-live-pill"><span class="vy-v55-live-dot"></span>${esc(L('بث مباشر', 'Live', 'En direct', 'Canlı'))}</button>
        <button type="button" id="publishPost" aria-label="${esc(L('إنشاء منشور', 'Create post'))}" title="${esc(L('إنشاء منشور', 'Create post'))}">➤</button>
      </div>
      <input id="postMediaFile" class="vy-v55-hidden-input" type="file" accept="image/*,video/*" multiple>
      <input id="vyV55CapturePhoto" class="vy-v55-hidden-input" type="file" accept="image/*" capture="environment">
      <input id="vyV55RecordVideo" class="vy-v55-hidden-input" type="file" accept="video/*" capture="environment">
      <div id="postMediaStatus" class="small muted" style="display:none"></div>
    `;
    const avatar = $('vyV55ComposerAvatar');
    const p = BR?.state?.profile || {};
    if (avatar) {
      avatar.innerHTML = avatarHTML(p.avatar_url, p.full_name || BR?.state?.user?.email || 'V');
      avatar.onclick = () => BR?.navigate?.('profile');
    }

    const openFullComposer = (opts) => {
      if (typeof window.vyOpenComposer === 'function') return window.vyOpenComposer(opts || null);
      if (BR?.vyOpenComposer) return BR.vyOpenComposer(opts || null);
      // fallback to legacy modal
      openPostPicker();
    };
    const trigger = $('vyV55ComposerTrigger') || $('postText');
    if (trigger) trigger.onclick = () => openFullComposer();

    // Compatibility: some legacy code expects a #postText textarea.
    if (!$('postText') || $('postText').tagName !== 'TEXTAREA') {
      const existing = $('postText');
      if (existing && existing.id === 'postText' && existing.tagName !== 'TEXTAREA') {
        existing.id = 'vyV55ComposerTrigger';
      }
      if (!$('postText')) {
        const ta = document.createElement('textarea');
        ta.id = 'postText';
        ta.className = 'vy-v55-hidden-input';
        ta.setAttribute('aria-hidden', 'true');
        ta.tabIndex = -1;
        composer.appendChild(ta);
      }
    }

    const galleryBtn = $('vyV55GalleryBtn');
    if (galleryBtn) galleryBtn.onclick = () => {
      // User-initiated click: open native picker directly (browser security safe), then open composer with files.
      let inp = $('vyV55HomeGalleryInput');
      if (!inp) {
        inp = document.createElement('input');
        inp.type = 'file';
        inp.id = 'vyV55HomeGalleryInput';
        inp.accept = 'image/*,video/*';
        inp.multiple = true;
        inp.className = 'vy-v55-hidden-input';
        composer.appendChild(inp);
      }
      inp.onchange = () => {
        const files = Array.from(inp.files || []);
        inp.value = '';
        if (!files.length) return;
        if (typeof window.vyOpenComposer === 'function') return window.vyOpenComposer({ files });
        if (BR?.vyOpenComposer) return BR.vyOpenComposer({ files });
        openPostPicker();
      };
      inp.click();
    };

    const suggestBtn = $('suggestPost');
    if (suggestBtn) suggestBtn.onclick = () => BR?.vyOpenSmart?.() || toast(L('اقتراح ذكي', 'Smart suggestion'));

    const liveBtn = $('vyV55LiveBtn');
    if (liveBtn) liveBtn.onclick = () => {
      const actingStage = window.VYBORA_STAGE?.isActingAsStage?.() && window.VYBORA_STAGE?.getActive?.()?.stage;
      if (actingStage && window.VYBORA_STAGE_LIVE?.openLiveEditor) { window.VYBORA_STAGE_LIVE.openLiveEditor(actingStage, null, () => {}); return; }
      if (window.VYBORA_STAGE_LIVE?.openPersonalLiveEditor) window.VYBORA_STAGE_LIVE.openPersonalLiveEditor();
      else toast(L('وحدة البث المباشر غير متاحة', 'Live module unavailable'));
    };

    const publishBtn = $('publishPost');
    if (publishBtn) publishBtn.onclick = () => openFullComposer();

    guardComposer = false;
  }
  function syncComposerAvatar() {
    const a = $('vyV55ComposerAvatar');
    if (!a) return;
    const p = BR?.state?.profile || {};
    a.innerHTML = avatarHTML(p.avatar_url, p.full_name || BR?.state?.user?.email || 'V');
  }

  function openPostPicker(reelMode = false) {
    closePlusMenu();
    document.querySelectorAll('.vy-v55-sheet-back').forEach(x => x.remove());
    const back = document.createElement('div');
    back.className = 'vy-v55-sheet-back';
    back.innerHTML = `<div class="vy-v55-sheet" role="dialog" aria-modal="true">
      <div class="vy-v55-sheet-head">
        <h3>${esc(reelMode ? L('إضافة ريلز', 'Add Reel', 'Ajouter un Reel', 'Reel ekle') : L('إنشاء منشور', 'Create post', 'Créer une publication', 'Gönderi oluştur'))}</h3>
        <button type="button" class="vy-v55-sheet-close" data-close>✕</button>
      </div>
      <div class="vy-v55-camera-header">
        <button type="button" class="vy-v55-cam-btn" data-act="photo"><span>📷</span><span>${esc(L('التقاط صورة', 'Capture Photo', 'Prendre une photo', 'Foto çek'))}</span></button>
        <button type="button" class="vy-v55-cam-btn" data-act="video"><span>🎥</span><span>${esc(L('تسجيل فيديو', 'Record Video', 'Enregistrer une vidéo', 'Video kaydet'))}</span></button>
      </div>
      <button type="button" class="vy-v55-gallery-trigger" data-act="gallery">🖼 <span>${esc(L('اختيار صور أو فيديوهات من المعرض (متعدد)', 'Choose photos or videos from Gallery (multi-select)', 'Choisir depuis la galerie (multiple)', 'Galeriden seç (çoklu)'))}</span></button>
      <input id="vyV55PickerFiles" class="vy-v55-hidden-input" type="file" accept="image/*,video/*" multiple>
      <input id="vyV55PickerCapturePhoto" class="vy-v55-hidden-input" type="file" accept="image/*" capture="environment">
      <input id="vyV55PickerCaptureVideo" class="vy-v55-hidden-input" type="file" accept="video/*" capture="environment">
      <div id="vyV55PickerPreviews" class="vy-v55-previews"></div>
      <label class="vy-v55-field"><span>${esc(L('اكتب تعليقاً…', 'Write a caption…', 'Écrire une légende…', 'Açıklama yaz…'))}</span><textarea id="vyV55PickerCaption" rows="2" placeholder="${esc(L('بماذا تفكر؟', "What's on your mind?"))}"></textarea></label>
      <label class="vy-v55-field"><span>${esc(L('الخصوصية', 'Privacy'))}</span><select id="vyV55PickerPrivacy"><option value="public">${esc(L('عام', 'Public'))}</option><option value="friends">${esc(L('الأصدقاء فقط', 'Friends'))}</option><option value="private">${esc(L('أنا فقط', 'Only me'))}</option></select></label>
      <button type="button" class="vy-v55-primary" id="vyV55PickerPublish">${esc(reelMode ? L('نشر الريلز', 'Publish Reel') : L('نشر', 'Publish'))}</button>
    </div>`;
    document.body.appendChild(back);
    const close = () => { back.remove(); };
    back.onclick = e => { if (e.target === back || e.target.closest('[data-close]')) close(); };

    let files = [];
    const inp = back.querySelector('#vyV55PickerFiles');
    const capPhoto = back.querySelector('#vyV55PickerCapturePhoto');
    const capVideo = back.querySelector('#vyV55PickerCaptureVideo');
    const previews = back.querySelector('#vyV55PickerPreviews');
    const renderPreviews = () => {
      previews.innerHTML = '';
      files.forEach((f, i) => {
        const url = URL.createObjectURL(f);
        const div = document.createElement('div');
        div.className = 'vy-v55-preview';
        div.innerHTML = (f.type.startsWith('video/')
          ? `<video src="${esc(url)}" muted playsinline preload="metadata"></video>`
          : `<img src="${esc(url)}" alt="">`) + `<button type="button" class="vy-v55-rm" data-i="${i}">×</button>`;
        previews.appendChild(div);
      });
      previews.querySelectorAll('.vy-v55-rm').forEach(b => b.onclick = () => {
        files.splice(Number(b.dataset.i), 1);
        renderPreviews();
      });
    };
    const addFiles = list => {
      const arr = [...(list || [])].filter(f => /^(image|video)\//i.test(f.type || ''));
      if (!arr.length) return;
      files = files.concat(arr).slice(0, 12);
      renderPreviews();
    };
    const bindInput = (el, replace) => el.onchange = () => {
      if (replace) files = [];
      addFiles(el.files);
      el.value = '';
    };
    bindInput(inp, false);
    bindInput(capPhoto, true);
    bindInput(capVideo, true);
    back.querySelector('[data-act="photo"]').onclick = () => capPhoto.click();
    back.querySelector('[data-act="video"]').onclick = () => capVideo.click();
    back.querySelector('[data-act="gallery"]').onclick = () => inp.click();

    back.querySelector('#vyV55PickerPublish').onclick = async (e) => {
      const btn = e.currentTarget;
      if (btn.dataset.busy) return;
      const caption = back.querySelector('#vyV55PickerCaption').value.trim();
      const privacy = back.querySelector('#vyV55PickerPrivacy').value;
      if (!files.length && !caption) { toast(L('Ø§ÙƒØªØ¨ Ø´ÙŠØ¦Ø§Ù‹ Ø£Ùˆ Ø§Ø®ØªØ± ÙˆØ³Ø§Ø¦Ø·', 'Write something or choose media')); return; }
      btn.dataset.busy = '1';
      btn.disabled = true;
      const orig = btn.textContent;
      btn.textContent = L('Ø¬Ø§Ø±Ù Ø§Ù„Ù†Ø´Ø±â€¦', 'Publishingâ€¦');
      const V = window.VYBORA_PUBLISH;
      const uploaded = [];
      const committed = new Set();
      try {
        if (!files.length) {
          await publishPostRow({ content: caption, privacy });
        } else {
          let urls = [];
          if (V && V.uploadFiles) {
            V.setProgress(0, V.msg('uploadProgress'));
            urls = await V.uploadFiles(files, 'posts', function (pct) { V.setProgress(pct, V.msg('uploadProgress')); });
            V.hideProgress();
          } else {
            for (const f of files) urls.push(await uploads(f, 'posts'));
          }
          for (let i = 0; i < files.length; i++) {
            const f = files[i];
            const url = String(urls[i] || '');
            if (!url) throw new Error((V && V.msg) ? V.msg('uploadFailed') : 'Upload failed');
            uploaded.push({ url: url, path: V && V.extractStoragePath ? V.extractStoragePath(url) : null });
            const isVid = f.type.startsWith('video/');
            const c = i === 0 ? caption : '';
            await publishPostRow({
              content: c,
              privacy,
              media_url: url,
              media_type: isVid ? 'video' : 'image',
              video_url: isVid ? url : null,
              image_url: isVid ? null : url,
              ...(reelMode ? { is_reel: true } : {})
            });
            if (uploaded[i] && uploaded[i].path) committed.add(uploaded[i].path);
          }
        }
        close();
        try { if (window.VYBORA_PUBLISH && typeof window.VYBORA_PUBLISH.showPublishSuccess === 'function') window.VYBORA_PUBLISH.showPublishSuccess('v55-' + Date.now()); else toast(L('تم نشر منشورك بنجاح', 'Published successfully')); } catch {}
        if (reelMode) loadReels(true);
        else BR?.loadFeed?.();
        if ((BR?.state?.page) === 'profile') BR?.loadMyPosts?.();
      } catch (err) {
        try {
          if (V && V.removeStorageObjects) {
            const orphan = uploaded.filter(function (u) { return u.path && !committed.has(u.path); }).map(function (u) { return u.path; });
            if (orphan.length) await V.removeStorageObjects(orphan);
          }
        } catch (_) {}
        toast(String(err?.message || err));
      } finally {
        delete btn.dataset.busy;
        btn.disabled = false;
        btn.textContent = orig;
        try { if (V && V.hideProgress) V.hideProgress(); } catch {}
      }
    };
  }
  async function publishPostRow(payload) {
    const body = { user_id: uid(), content: payload.content || '', privacy: payload.privacy || 'public', ...payload };
    delete body.privacy_unsafe;
    try { window.VYBORA_STAGE?.tagComposerPayload?.(body, false); } catch {}
    if (window.VYBORA_PUBLISH && typeof window.VYBORA_PUBLISH.createPost === 'function') {
      return window.VYBORA_PUBLISH.createPost(body);
    }
    return resilientWrite('/rest/v1/posts', 'POST', body);
  }
  async function publishInlinePost() {
    const ta = $('postText');
    const txt = String(ta?.value || '').trim();
    if (!txt) { toast(L('اكتب شيئاً أولاً', 'Write something first')); return; }
    const btn = $('publishPost');
    if (btn?.disabled) return;
    if (btn) btn.disabled = true;
    try {
      await publishPostRow({ content: txt, privacy: 'public' });
      if (ta) ta.value = '';
      toast(L('تم النشر بنجاح ✓', 'Published successfully ✓'));
      try { if (window.VYBORA_PUBLISH && typeof window.VYBORA_PUBLISH.showPublishSuccess === 'function') window.VYBORA_PUBLISH.showPublishSuccess('v55-' + Date.now()); } catch {}
      BR?.loadFeed?.();
    } catch (e) { toast(String(e?.message || e)); }
    finally { if (btn) btn.disabled = false; }
  }

  /* ================================================================= REELS */
  function openReelPicker() { openPostPicker(true); }

  async function loadReels(force = false) {
    const root = $('vyReelsRoot');
    if (!root || reelsLoading || (reelsLoaded && !force)) return;
    reelsLoading = true;
    if (!root.querySelector('.vy-v55-reel-slide')) {
      root.innerHTML = `<div class="vy-v55-reel-empty"><span>🎬</span><div>${esc(L('جارٍ تحميل الريلز…', 'Loading Reels…'))}</div></div>`;
    }
    try {
      let rows = await api('/rest/v1/posts?select=*&order=created_at.desc&limit=120').catch(() => []);
      rows = (Array.isArray(rows) ? rows : []).filter(isVideoPost);
      let stageMap = {};
      try {
        const stages = await api('/rest/v1/vy_stages?select=id,name,avatar_url&limit=100').catch(() => []);
        stageMap = Object.fromEntries((Array.isArray(stages) ? stages : []).map(s => [String(s.id), s]));
      } catch {}
      const userIds = [...new Set(rows.filter(r => !r.stage_id && r.user_id).map(r => r.user_id))];
      const profileMap = {};
      if (userIds.length) {
        const q = userIds.map(encodeURIComponent).join(',');
        const profiles = await api(`/rest/v1/profiles?id=in.(${q})&select=*`).catch(() => []);
        (Array.isArray(profiles) ? profiles : []).forEach(p => { profileMap[String(p.id)] = p; });
      }
      renderReels(root, rows, stageMap, profileMap);
      reelsLoaded = true;
    } catch (e) {
      root.innerHTML = `<div class="vy-v55-reel-empty"><span>🎬</span><div>${esc(L('تعذّر تحميل الريلز', 'Could not load Reels'))}</div><button type="button" data-retry>${esc(L('إعادة المحاولة', 'Try again'))}</button></div>`;
      root.querySelector('[data-retry]')?.addEventListener('click', () => { reelsLoaded = false; loadReels(true); });
    } finally { reelsLoading = false; }
  }
  function renderReels(root, rows, stageMap, profileMap) {
    reelsObserver?.disconnect();
    root.innerHTML = '';
    const topbar = document.createElement('div');
    topbar.className = 'vy-v55-reels-topbar';
    topbar.innerHTML = `<span class="vy-v55-reels-title">VYBORA Reels</span><button type="button" id="vyReelsAddBtn" aria-label="${esc(L('إضافة ريلز', 'Add Reel'))}">+</button>`;
    root.appendChild(topbar);
    topbar.querySelector('#vyReelsAddBtn').onclick = openReelPicker;

    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'vy-v55-reel-empty';
      empty.innerHTML = `<span>🎬</span><b>${esc(L('لا توجد ريلز بعد', 'No Reels yet'))}</b><div class="small">${esc(L('كن أول من يشارك فيديو قصيراً', 'Be the first to share a short video'))}</div><button type="button">${esc(L('إضافة ريلز', 'Add Reel'))}</button>`;
      empty.querySelector('button').onclick = openReelPicker;
      root.appendChild(empty);
      return;
    }

    const slides = rows.map(p => {
      const stage = p.stage_id ? stageMap[String(p.stage_id)] : null;
      const prof = profileMap[String(p.user_id)] || {};
      const name = stage?.name || prof.full_name || p.full_name || L('عضو VYBORA', 'VYBORA member');
      const avatar = stage?.avatar_url || prof.avatar_url || '';
      const src = videoURL(p);
      const caption = String(p.content || '').trim();
      const when = p.created_at ? new Date(p.created_at).toLocaleDateString() : '';
      const likeCount = Number(p.likes_count || 0);
      const cmtCount = Number(p.comments_count || 0);
      const slide = document.createElement('article');
      slide.className = 'vy-v55-reel-slide';
      slide.dataset.post = String(p.id);
      slide.dataset.owner = String(p.user_id || '');
      slide.dataset.stageId = p.stage_id ? String(p.stage_id) : '';
      slide.innerHTML = `
        <video class="vy-v55-reel-video" src="${esc(src)}" playsinline loop muted preload="metadata"></video>
        <div class="vy-v55-reel-gradient"></div>
        <div class="vy-v55-reel-author">${avatarHTML(avatar, name)}<div><b>${esc(name)}</b><small>${esc(stage ? 'VYBORA STAGE' : cleanHandle(prof.username) || when)}</small></div></div>
        <div class="vy-v55-reel-actions">
          <button type="button" class="vy-v55-reel-act vy-v55-like" aria-label="${esc(L('إعجاب', 'Like'))}"><span>❤️</span><small>${fmtCount(likeCount)}</small></button>
          <button type="button" class="vy-v55-reel-act vy-v55-cmt" aria-label="${esc(L('تعليق', 'Comment'))}"><span>💬</span><small>${fmtCount(cmtCount)}</small></button>
          <button type="button" class="vy-v55-reel-act vy-v55-share" aria-label="${esc(L('مشاركة', 'Share'))}"><span>↗</span><small>${esc(L('مشاركة', 'Share'))}</small></button>
          <button type="button" class="vy-v55-reel-act vy-v55-mute" aria-label="${esc(L('الصوت', 'Sound'))}"><span>${reelsMuted ? '🔇' : '🔊'}</span></button>
        </div>
        <div class="vy-v55-reel-caption">${caption ? `<b>${esc(name)}</b>${esc(caption)}` : `<b>${esc(name)}</b>${esc(L('ريلز على VYBORA', 'Reel on VYBORA'))}`}</div>
      `;
      const vid = slide.querySelector('video');
      vid.muted = reelsMuted;
      vid.addEventListener('click', () => toggleReelPlay(slide));
      slide.querySelector('.vy-v55-mute').onclick = (e) => {
        e.stopPropagation();
        reelsMuted = !reelsMuted;
        root.querySelectorAll('.vy-v55-reel-video').forEach(v => { v.muted = reelsMuted; });
        root.querySelectorAll('.vy-v55-mute span').forEach(s => { s.textContent = reelsMuted ? '🔇' : '🔊'; });
        const active = root.querySelector('.vy-v55-reel-slide.is-active video');
        active?.play?.().catch(() => {});
      };
      slide.querySelector('.vy-v55-like').onclick = (e) => toggleReelLike(slide, e.currentTarget);
      // The reel like count opens the unified reactors list (same interface
      // as posts/comments). Clicking the heart itself still toggles like.
      const likeCountEl = slide.querySelector('.vy-v55-like small');
      if (likeCountEl) {
        likeCountEl.style.cursor = 'pointer';
        likeCountEl.addEventListener('click', e => {
          e.stopPropagation();
          if (window.VYBORA_REACTORS_LIST?.open) window.VYBORA_REACTORS_LIST.open({ type: 'reel', id: String(slide.dataset.post) });
        });
      }
      slide.querySelector('.vy-v55-cmt').onclick = (e) => { e.stopPropagation(); openReelComments(slide); };
      slide.querySelector('.vy-v55-share').onclick = (e) => {
        e.stopPropagation();
        const url = location.href.split('#')[0] + '#post-' + p.id;
        navigator.clipboard?.writeText(url).then(() => toast(L('تم نسخ رابط الريلز', 'Reel link copied'))).catch(() => toast(url));
      };
      return slide;
    });
    slides.forEach(s => root.appendChild(s));

    reelsObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const v = entry.target.querySelector('video');
        if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
          root.querySelectorAll('.vy-v55-reel-slide.is-active').forEach(x => { if (x !== entry.target) { x.classList.remove('is-active'); x.querySelector('video')?.pause?.(); } });
          entry.target.classList.add('is-active');
          if (v) { v.muted = reelsMuted; v.play().catch(() => {}); }
        } else if (v) { v.pause(); }
      });
    }, { root, threshold: [0, 0.55, 0.9] });
    slides.forEach(s => reelsObserver.observe(s));
    // Play the first visible slide immediately
    requestAnimationFrame(() => slides[0]?.querySelector('video')?.play?.().catch(() => {}));
  }
  function toggleReelPlay(slide) {
    const v = slide.querySelector('video');
    if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
  }
  async function toggleReelLike(slide, btn) {
    const postId = slide.dataset.post;
    const myUid = uid();
    if (!postId || !myUid) return;
    const small = btn.querySelector('small');
    try {
      const existing = await api(`/rest/v1/likes?post_id=eq.${encodeURIComponent(postId)}&user_id=eq.${encodeURIComponent(myUid)}&select=id`).catch(() => []);
      if (existing.length) {
        await api(`/rest/v1/likes?post_id=eq.${encodeURIComponent(postId)}&user_id=eq.${encodeURIComponent(myUid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        btn.classList.remove('liked');
        small.textContent = String(Math.max(0, (Number(small.textContent.replace(/[^\d]/g, '')) || 1) - 1));
      } else {
        await api('/rest/v1/likes', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ post_id: Number(postId), user_id: myUid, reaction_type: 'love', reaction: 'love' }) });
        btn.classList.add('liked');
        small.textContent = String((Number(small.textContent.replace(/[^\d]/g, '')) || 0) + 1);
      }
    } catch (e) { toast(String(e?.message || e)); }
  }
  function openReelComments(slide) {
    const postId = slide.dataset.post;
    document.querySelectorAll('.vy-v55-sheet-back').forEach(x => x.remove());
    const back = document.createElement('div');
    back.className = 'vy-v55-sheet-back';
    back.innerHTML = `<div class="vy-v55-sheet post" role="dialog" aria-modal="true" data-post="${esc(postId)}" data-owner="${esc(slide.dataset.owner || '')}" data-stage-id="${esc(slide.dataset.stageId || '')}">
      <div class="vy-v55-sheet-head"><h3>${esc(L('التعليقات', 'Comments'))}</h3><button type="button" class="vy-v55-sheet-close" data-close>✕</button></div>
      <div id="vyV55CmtList" class="comment-list" style="max-height:56dvh;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:2px 0">${esc(L('جارٍ التحميل…', 'Loading…'))}</div>
      <div style="display:flex;gap:8px;min-width:0"><input id="vyV55CmtInput" class="comment-input" style="flex:1;min-width:0;padding:10px 12px;border-radius:12px;border:1px solid rgba(168,85,247,.35);background:rgba(12,6,28,.8);color:#fff" placeholder="${esc(L('اكتب تعليقاً…', 'Write a comment…'))}"><button type="button" class="vy-v55-primary" id="vyV55CmtSend" style="width:auto;flex:0 0 auto;padding:0 18px">➤</button></div>
    </div>`;
    document.body.appendChild(back);
    const sheetCard = back.querySelector('.vy-v55-sheet');
    const close = () => back.remove();
    back.onclick = e => { if (e.target === back || e.target.closest('[data-close]')) close(); };
    const load = async () => {
      // Reuse the unified Facebook-style comments system (vybora-comments-v2.js):
      // tap/long-press 6-emoji reaction bar + Edit/Copy/Reply/Report/Delete (author OR Reel owner in Personal/Stage Mode)
      // + clickable reaction count badge opening the full-screen Reactions breakdown page!
      if (typeof window.loadComments === 'function') {
        await window.loadComments(sheetCard, postId);
        return;
      }
      const list = back.querySelector('#vyV55CmtList');
      try {
        const rows = await api(`/rest/v1/comments?post_id=eq.${encodeURIComponent(postId)}&select=*&order=created_at.asc&limit=80`).catch(() => []);
        const ids = [...new Set((rows || []).map(r => r.user_id).filter(Boolean))];
        const pm = {};
        if (ids.length) {
          const ps = await api(`/rest/v1/profiles?id=in.(${ids.map(encodeURIComponent).join(',')})&select=*`).catch(() => []);
          (Array.isArray(ps) ? ps : []).forEach(p => { pm[String(p.id)] = p; });
        }
        list.innerHTML = (rows || []).map(r => `<div style="display:flex;gap:8px;padding:7px 0;border-bottom:1px solid rgba(168,85,247,.14)">${avatarHTML(pm[String(r.user_id)]?.avatar_url, pm[String(r.user_id)]?.full_name || 'V')}<div><b>${esc(pm[String(r.user_id)]?.full_name || L('عضو', 'Member'))}</b> <span>${esc(r.content || '')}</span></div></div>`).join('') || `<div class="muted">${esc(L('لا توجد تعليقات بعد', 'No comments yet'))}</div>`;
      } catch { list.textContent = L('تعذّر التحميل', 'Could not load'); }
    };
    load();
    back.querySelector('#vyV55CmtSend').onclick = async () => {
      const inp = back.querySelector('#vyV55CmtInput');
      const content = inp.value.trim();
      if (!content || !uid()) return;
      try {
        await api('/rest/v1/comments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ post_id: Number(postId), user_id: uid(), content, parent_id: null }) });
        inp.value = '';
        await load();
        const cnt = slide.querySelector('.vy-v55-cmt small');
        if (cnt) cnt.textContent = String((Number(cnt.textContent.replace(/[^\d]/g, '')) || 0) + 1);
      } catch (e) { toast(String(e?.message || e)); }
    };
  }

  /* ========================================================== PROFILE UI */
  function buildProfileActions() {
    const page = $('profilePage');
    if (!page) return;
    const viewed = BR?.state?.viewingProfile;
    const me = uid();
    const isOwn = !viewed || !viewed.id || String(viewed.id) === String(me);
    const info = page.querySelector('.profile-info');
    const cover = $('profileCover');
    const av = $('profileAvatar');

    // Remove standalone decorate button, legacy social bar & duplicate ⋮ (keep #profileOptions for toolbar)
    page.querySelectorAll('#vyProfileDecorateBtn, #vyCreateStageProfileBtn, [data-i18n="decorate"], .vy-decorate-btn, #vyProfileActions').forEach(x => x.remove());
    // Hide any raw numerical stats counters on profiles
    $('vyRoyalProfileStats')?.remove();

    if (!isOwn) {
      // VISITOR MODE: Strictly remove owner-only controls
      cover?.querySelectorAll('.vy-cover-edit, .btn').forEach(b => b.remove());
      $('vyAvatarEdit')?.remove();
      $('vyProfileOwnActions')?.remove();
      if ($('editProfile')) $('editProfile').style.setProperty('display', 'none', 'important');
      if ($('vyPersonalLiveBtn')) $('vyPersonalLiveBtn').style.setProperty('display', 'none', 'important');
      if ($('vyProfileMoreBtn')) $('vyProfileMoreBtn').style.setProperty('display', 'none', 'important');

      renderVisitorActions(page, info, viewed);
      return;
    }

    // OWNER MODE: Remove visitor actions and any misplaced "back to own profile" button
    $('vyVisitorActions')?.remove();
    $('vyBackToOwnProfile')?.remove();

    if (cover) {
      cover.querySelectorAll('.vy-cover-edit, .btn').forEach(b => {
        if (b.textContent !== '📷') b.remove();
      });
      let cb = cover.querySelector('.vy-cover-edit');
      if (!cb) { cb = document.createElement('button'); cb.className = 'iconbtn vy-cover-edit'; cover.appendChild(cb); }
      cb.type = 'button';
      cb.textContent = '📷';
      cb.title = L('تعديل الغلاف', 'Edit cover');
      cb.setAttribute('aria-label', cb.title);
      cb.onclick = () => BR?.vyChooseImage?.('cover');
    }

    if (av) {
      const wrap = av.closest('.vy-avatar-wrap') || (() => {
        const w = document.createElement('div');
        w.className = 'vy-avatar-wrap';
        av.parentNode.insertBefore(w, av);
        w.appendChild(av);
        return w;
      })();
      let ab = $('vyAvatarEdit');
      if (!ab) { ab = document.createElement('button'); ab.id = 'vyAvatarEdit'; ab.type = 'button'; ab.className = 'iconbtn vy-avatar-camera'; wrap.appendChild(ab); }
      ab.textContent = '📷';
      ab.title = L('تعديل الصورة الشخصية', 'Edit profile photo');
      ab.setAttribute('aria-label', ab.title);
      ab.onclick = () => BR?.vyChooseImage?.('avatar');
    }

    guardActions = true;
    let ownBox = $('vyProfileOwnActions');
    const edit = $('editProfile');
    if (info && edit) {
      if (!ownBox) {
        ownBox = document.createElement('div');
        ownBox.id = 'vyProfileOwnActions';
        ownBox.className = 'vy-profile-own-actions';
      }
      if (ownBox.previousElementSibling !== info) {
        info.insertAdjacentElement('afterend', ownBox);
      }

      let storyBtn = $('vyAddStoryProfileBtn');
      if (!storyBtn) {
        storyBtn = document.createElement('button');
        storyBtn.type = 'button';
        storyBtn.id = 'vyAddStoryProfileBtn';
        storyBtn.className = 'btn';
        ownBox.prepend(storyBtn);
      }
      storyBtn.style.display = '';
      storyBtn.textContent = '➕ ' + L('إضافة إلى القصة', 'Add to story', 'Ajouter à la story', 'Hikâyeye ekle');
      storyBtn.onclick = () => {
        if (typeof BR?.vyOpenStory === 'function') BR.vyOpenStory();
        else $('addStory')?.click();
      };

      let secRow = ownBox.querySelector('.vy-own-secondary-row');
      if (!secRow) {
        secRow = document.createElement('div');
        secRow.className = 'vy-own-secondary-row';
        ownBox.appendChild(secRow);
      }

      if (edit.parentNode !== secRow) secRow.appendChild(edit);
      ownBox.classList.remove('hidden');
      edit.style.display = '';
      edit.textContent = '✏️ ' + L('تعديل الملف الشخصي', 'Edit profile', 'Modifier le profil', 'Profili düzenle');
      edit.onclick = () => BR?.vyOpenFullProfileEditor?.();

      let live = $('vyPersonalLiveBtn');
      if (!live) {
        live = document.createElement('button');
        live.type = 'button';
        live.id = 'vyPersonalLiveBtn';
        live.className = 'btn vy-personal-live-btn';
      }
      if (live.parentNode !== secRow) secRow.appendChild(live);
      live.style.display = '';
      live.textContent = L('بث مباشر', 'Live', 'En direct', 'Canlı');
      live.onclick = () => {
        if (window.VYBORA_STAGE_LIVE?.openPersonalLiveEditor) window.VYBORA_STAGE_LIVE.openPersonalLiveEditor();
        else toast(L('وحدة البث المباشر غير متاحة', 'Live module unavailable'));
      };

      ownBox.querySelectorAll('#vyProfileMoreBtn').forEach((b, i) => { if (i > 0) b.remove(); });
      let more = $('vyProfileMoreBtn');
      if (!more) {
        more = document.createElement('button');
        more.type = 'button';
        more.id = 'vyProfileMoreBtn';
      }
      if (more.parentNode !== secRow) secRow.appendChild(more);
      more.style.display = '';
      more.textContent = '⋮';
      more.title = L('المزيد', 'More');
      more.setAttribute('aria-label', more.title);
      more.onclick = openProfileMorePanel;
    }
    guardActions = false;
  }

  async function renderVisitorActions(page, info, target) {
    if (!page || !info || !target?.id) return;
    const targetId = target.id;
    const me = uid();
    let box = $('vyVisitorActions');
    if (!box) {
      box = document.createElement('div');
      box.id = 'vyVisitorActions';
      box.className = 'vy-visitor-actions';
      info.insertAdjacentElement('afterend', box);
    }
    box.dataset.targetId = String(targetId);
    box.innerHTML = `
      <button type="button" class="btn vy-vis-friend-btn" id="vyVisFriendBtn">${esc(L('إضافة صديق', 'Add Friend', 'Ajouter', 'Arkadaş Ekle'))}</button>
      <button type="button" class="btn secondary vy-vis-msg-btn" id="vyVisMsgBtn">${esc(L('مراسلة', 'Message', 'Message', 'Mesaj'))}</button>
      <button type="button" class="btn secondary vy-vis-more-btn" id="vyVisMoreBtn" aria-label="${esc(L('المزيد', 'More'))}">⋮</button>
    `;

    const fBtn = $('vyVisFriendBtn');
    const mBtn = $('vyVisMsgBtn');
    const moreBtn = $('vyVisMoreBtn');

    let relStatus = 'none'; // 'none' | 'sent' | 'incoming' | 'friends'
    const applyFriendBtn = () => {
      if (!fBtn) return;
      if (relStatus === 'friends') {
        fBtn.textContent = L('أصدقاء', 'Friends', 'Amis', 'Arkadaşlar');
        fBtn.className = 'btn secondary vy-vis-friend-btn';
      } else if (relStatus === 'sent') {
        fBtn.textContent = L('تم إرسال الطلب', 'Request Sent', 'Demande envoyée', 'İstek Gönderildi');
        fBtn.className = 'btn secondary vy-vis-friend-btn';
      } else if (relStatus === 'incoming') {
        fBtn.textContent = L('قبول الطلب', 'Accept Request', 'Accepter', 'Kabul Et');
        fBtn.className = 'btn vy-vis-friend-btn';
      } else {
        fBtn.textContent = L('إضافة صديق', 'Add Friend', 'Ajouter', 'Arkadaş Ekle');
        fBtn.className = 'btn vy-vis-friend-btn';
      }
    };

    if (me && BR?.api) {
      try {
        const rows = await BR.api(`/rest/v1/friend_requests?or=(and(sender_id.eq.${encodeURIComponent(me)},receiver_id.eq.${encodeURIComponent(targetId)}),and(sender_id.eq.${encodeURIComponent(targetId)},receiver_id.eq.${encodeURIComponent(me)}))&select=sender_id,receiver_id,status`).catch(() => []);
        const r = Array.isArray(rows) ? rows[0] : null;
        if (r) {
          if (r.status === 'accepted') relStatus = 'friends';
          else if (r.status === 'pending') relStatus = String(r.sender_id) === String(me) ? 'sent' : 'incoming';
        }
        if (box.dataset.targetId === String(targetId)) applyFriendBtn();
      } catch {}
    }

    if (fBtn) {
      fBtn.onclick = async () => {
        if (!me || !BR?.api) return;
        fBtn.disabled = true;
        try {
          if (relStatus === 'none') {
            const res = await BR.api('/rest/v1/rpc/vy_b1_friend_action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_action: 'send', p_user_id: targetId }) }).catch(() => null);
            if (!res || res.ok === false) {
              await BR.api('/rest/v1/friend_requests', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ sender_id: me, receiver_id: targetId, status: 'pending' }) });
            }
            relStatus = 'sent';
            toast(L('تم إرسال طلب الصداقة', 'Friend request sent'));
          } else if (relStatus === 'sent') {
            await BR.api('/rest/v1/rpc/vy_b1_friend_action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_action: 'cancel', p_user_id: targetId }) }).catch(() => null);
            relStatus = 'none';
            toast(L('تم إلغاء الطلب', 'Request cancelled'));
          } else if (relStatus === 'incoming') {
            await BR.api('/rest/v1/rpc/vy_b1_friend_action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_action: 'accept', p_user_id: targetId }) }).catch(() => null);
            relStatus = 'friends';
            toast(L('تم قبول طلب الصداقة', 'Friend request accepted'));
          } else if (relStatus === 'friends') {
            if (!confirm(L('إزالة الصديق؟', 'Remove friend?'))) return;
            await BR.api('/rest/v1/rpc/vy_b1_friend_action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_action: 'remove', p_user_id: targetId }) }).catch(() => null);
            relStatus = 'none';
            toast(L('تمت إزالة الصديق', 'Friend removed'));
          }
          applyFriendBtn();
        } catch (e) {
          toast(String(e?.message || e || 'Error'));
        } finally {
          fBtn.disabled = false;
        }
      };
    }

    if (mBtn) {
      mBtn.onclick = async () => {
        if (!me || !BR?.api) return;
        mBtn.disabled = true;
        try {
          const r = await BR.api('/rest/v1/rpc/vy_b1_open_personal_dm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_target_user_id: targetId }) }).catch(() => null);
          const cid = r && r.ok !== false ? (r.cid || r.conversation_id || r.id) : null;
          if (cid) {
            window.VYBORA_B1_NOTIFICATIONS?.exitStageModeClean?.();
            BR.navigate?.('messages');
            BR.openChat?.(cid, target.full_name || target.username || 'DM');
            return;
          }
          const created = await BR.api('/rest/v1/conversations', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ title: target.full_name || 'DM', created_by: me }) });
          const conv = Array.isArray(created) ? created[0] : created;
          if (conv?.id) {
            await BR.api('/rest/v1/conversation_members', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ conversation_id: conv.id, user_id: me }, { conversation_id: conv.id, user_id: targetId }]) }).catch(() => {});
            BR.navigate?.('messages');
            BR.openChat?.(conv.id, target.full_name || target.username || 'DM');
          }
        } catch (e) {
          toast(L('تعذر فتح المحادثة', 'Could not open chat'));
        } finally {
          mBtn.disabled = false;
        }
      };
    }

    if (moreBtn) {
      moreBtn.onclick = () => {
        document.querySelectorAll('#vyV55ProfMoreBack, .vy-prof-sheet-back').forEach(x => x.remove());
        const back = document.createElement('div');
        back.id = 'vyV55ProfMoreBack';
        const profileUrl = location.href.split('#')[0] + '#profile-' + targetId;
        back.innerHTML = `<div class="vy-v55-pm" role="menu">
          <div class="vy-v55-pm-head"><button type="button" class="vy-v55-pm-back" id="vyVisMoreClose">✕</button><b>${esc(target.full_name || L('خيارات', 'Options'))}</b></div>
          <div class="vy-v55-pm-items" style="display:grid;gap:6px;padding:10px">
            <button type="button" class="vy-v55-pm-item" id="vyVisCopyLink"><span>🔗</span><span>${esc(L('نسخ رابط الملف', 'Copy Profile Link', 'Copier le lien', 'Profil linkini kopyala'))}</span></button>
            <button type="button" class="vy-v55-pm-item" id="vyVisBlock" style="color:#ff6b8b"><span>🚫</span><span>${esc(L('حظر', 'Block', 'Bloquer', 'Engelle'))}</span></button>
            <button type="button" class="vy-v55-pm-item" id="vyVisReport"><span>🚩</span><span>${esc(L('إبلاغ', 'Report', 'Signaler', 'Şikayet et'))}</span></button>
          </div>
        </div>`;
        document.body.appendChild(back);
        back.onclick = e => { if (e.target === back) back.remove(); };
        back.querySelector('#vyVisMoreClose').onclick = () => back.remove();
        back.querySelector('#vyVisCopyLink').onclick = () => {
          back.remove();
          navigator.clipboard?.writeText(profileUrl).then(() => toast(L('تم نسخ رابط الملف', 'Profile link copied'))).catch(() => toast(profileUrl));
        };
        back.querySelector('#vyVisBlock').onclick = async () => {
          back.remove();
          if (!confirm(L('حظر هذا المستخدم؟', 'Block this user?'))) return;
          try {
            await BR.api('/rest/v1/rpc/vy_b1_friend_action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_action: 'block', p_user_id: targetId }) });
            toast(L('تم حظر المستخدم', 'User blocked'));
            BR.navigate?.('home');
          } catch (e) { toast(String(e?.message || e)); }
        };
        back.querySelector('#vyVisReport').onclick = async () => {
          back.remove();
          const reason = prompt(L('سبب الإبلاغ:', 'Report reason:'));
          if (!reason || !reason.trim()) return;
          try {
            await BR.api('/rest/v1/reports', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ reporter_id: me, target_type: 'user', target_id: String(targetId), reason: reason.trim() }) });
            toast(L('تم إرسال البلاغ', 'Report submitted'));
          } catch (e) { toast(String(e?.message || e)); }
        };
      };
    }
  }

  function openProfileMorePanel() {
    document.querySelectorAll('#vyV55ProfMoreBack, .vy-prof-sheet-back').forEach(x => x.remove());
    const back = document.createElement('div');
    back.id = 'vyV55ProfMoreBack';
    const me = uid();
    const profile = BR?.state?.viewingProfile || BR?.state?.profile || {};
    const isVerified = profile.is_verified || profile.verified || false;
    const userUrl = location.href.split('#')[0] + '#profile-' + (BR?.state?.viewingProfile?.id || me || '');

    const cats = [
      {
        id: 'stages', icon: '🎭', label: L('إدارة المسارح', 'Manage Stages', 'Gérer les Stages', 'Sahneler'),
        items: [
          { ic: '➕', label: L('+ إنشاء VYBORA STAGE', '+ Create VYBORA STAGE', '+ Créer une STAGE', '+ STAGE oluştur'), run: () => {
            const cs = $('vyCreateStageProfileBtn');
            if (cs) cs.click();
            else if (window.VYBORA_STAGE?.openCreateWizard) window.VYBORA_STAGE.openCreateWizard();
            else BR?.navigate?.('stages');
          } },
          { ic: '◈', label: L('منصاتي', 'My Stages', 'Mes Stages', 'Sahnelerim'), run: () => BR?.navigate?.('stages') }
        ]
      },
      {
        id: 'appearance', icon: '✨', label: L('المظهر والتخصيص', 'Appearance & Customization', 'Apparence', 'Görünüm'),
        items: [
          { ic: '💎', label: L('وضع الكريستال / المظهر', 'Crystal Mode / Theme', 'Mode Cristal', 'Kristal Modu'), run: (btn) => {
            if (window.VYBORA_CRYSTAL) {
              const on = window.VYBORA_CRYSTAL.toggle();
              window.VYBORA_CRYSTAL.previewEffects?.(btn);
              const badge = btn.querySelector('.vy-v55-pm-badge');
              if (badge) badge.textContent = on ? 'ON' : 'OFF';
              toast(on ? L('تم تفعيل وضع الكريستال ✨', 'Crystal Mode on ✨') : L('تم إيقاف وضع الكريستال', 'Crystal Mode off'));
            } else BR?.navigate?.('settings');
          }, badge: () => window.VYBORA_CRYSTAL?.isOn?.() ? 'ON' : 'OFF' },
          { ic: '🎨', label: L('تخصيص المظهر', 'Theme Customizer', 'Personnaliser le thème', 'Tema özelleştir'), run: () => {
            const rt = $('rightTheme');
            if (rt) rt.click(); else BR?.navigate?.('settings');
          } },
          { ic: '🔗', label: L('مشاركة الملف', 'Share Profile', 'Partager le profil', 'Profili paylaş'), run: () => {
            const shareUrl = userUrl;
            if (navigator.share) navigator.share({ title: $('profileName')?.textContent || 'VYBORA', url: shareUrl }).catch(() => {});
            else navigator.clipboard?.writeText(shareUrl).then(() => toast(L('تم نسخ رابط الملف', 'Profile link copied'))).catch(() => toast(shareUrl));
          } }
        ]
      },
      {
        id: 'account', icon: '🔒', label: L('الحساب والخصوصية', 'Account & Privacy', 'Compte et confidentialité', 'Hesap ve Gizlilik'),
        items: [
          { ic: '🔖', label: L('المحفوظات', 'Saved / Archive', 'Archives', 'Arşiv'), run: () => BR?.navigate?.('archive') },
          { ic: '🛡️', label: L('إعدادات الخصوصية', 'Privacy Settings', 'Confidentialité', 'Gizlilik ayarları'), run: () => {
            const sp = $('settingsPage');
            if (sp) sp.dataset.subpage = 'privacy';
            BR?.navigate?.('settings');
          } }
        ]
      }
    ];

    // Build the profile more panel body with all required items
    const isOwner = String(profile.id) === String(me);
    const profileUrl = location.href.split('#')[0] + '#profile-' + (profile.id || me || '');

    // Determine lock profile state
    let lockLabel, lockRun, lockBadge;
    if (isOwner) {
      // Check if profile is locked (we'll use a local state indicator;
      // actual locking is enforced by DB policies)
      lockLabel = L('قفل الملف الشخصي', 'Lock Profile', 'Verrouiller le profil', 'Profil kilitle');
      lockRun = () => {
        // Toggle lock state - in a real implementation this would
        // update a profile lock flag in the database
        const current = BR?.state?.profile?.account_locked;
        const newState = !current;
        // Try to update via RPC or direct update
        try {
          BR.api(`/rest/v1/profiles?id=eq.${encodeURIComponent(me)}`, {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ account_locked: newState })
          });
        } catch (e) {
          // Fallback: just toggle local state display
          BR?.toast?.(newState ? L('تم قفل الملف الشخصي', 'Profile locked') : L('تم إلغاء قفل الملف الشخصي', 'Profile unlocked'));
        }
      };
      lockBadge = () => {
        // Return badge text based on lock state
        const locked = BR?.state?.profile?.account_locked;
        return locked ? L('مLocked', 'Locked', 'Verrouillé', 'Kilitli') : '';
      };
    } else {
      // For non-owners, show locked status info
      lockLabel = L('مLocked', 'Locked', 'Verrouillé', 'Kilitli');
    }

    // Build the allCats array with all required items
    const allCats = [
      {
        id: 'main', icon: '📄', label: L('خيارات الملف', 'Profile Options', 'Options du profil', 'Profil seçenekleri'),
        items: [
          { ic: '🔗', label: L('نسخ الرابط', 'Copy Profile Link', 'Copier le lien', 'Profil linki kopyala'), run: () => {
            // Copy profile URL to clipboard
            const url = profileUrl;
            navigator.clipboard?.writeText(url).then(() => {
              toast(L('تم نسخ رابط الملف', 'Profile link copied'));
            }).catch(() => {
              // Fallback: set as textarea value
              const fallback = document.createElement('input');
              fallback.value = url;
              fallback.select();
              document.execCommand('copy');
              toast(L('تم نسخ رابط الملف', 'Profile link copied'));
            });
          } },
          { ic: '👁️', label: L('عرض كغيرك', 'View as Others', 'Voir comme les autres', 'Diğer Gibi Görüntüle'), run: () => {
            // View profile as others would see it
            if (BR?.state?.viewingProfile && BR.state.viewingProfile.id !== me) {
              // Already viewing another profile
              state.viewingProfile = null;
              navigate('profile');
              vyRenderOwnProfilePatch();
            } else {
              // Switch to viewing this profile
              BR.state.viewingProfile = profile;
              navigate('profile');
              vyRenderOwnProfilePatch();
            }
          } },
          { ic: '🔒', label: lockLabel || L('قفل الملف الشخصي', 'Lock Profile', 'Verrouiller le profil', 'Profil kilitle'), run: lockRun, badge: lockBadge },
          { ic: '↗', label: L('مشاركة الملف', 'Share Profile', 'Partager le profil', 'Profili paylaş'), run: () => {
            if (navigator.share) navigator.share({ title: $('profileName')?.textContent || 'VYBORA', url: profileUrl }).catch(() => {});
            else navigator.clipboard?.writeText(profileUrl).then(() => toast(L('تم نسخ رابط الملف', 'Profile link copied'))).catch(() => toast(profileUrl));
          } }
        ]
      },
      ...cats  // spread existing categories (stages, appearance, account)
    ];

    back.innerHTML = `<div class="vy-v55-pm" role="menu">
      <div class="vy-v55-pm-head"><button type="button" class="vy-v55-pm-back" id="vyV55PmBack" aria-label="${esc(L('رجوع', 'Back'))}">←</button><b id="vyV55PmTitle">${esc(L('خيارات الملف', 'Profile options'))}</b></div>
      <div id="vyV55PmBody"></div>
    </div>`;
    document.body.appendChild(back);
    back.onclick = e => { if (e.target === back) back.remove(); };
    const body = back.querySelector('#vyV55PmBody');
    const title = back.querySelector('#vyV55PmTitle');
    const backBtn = back.querySelector('#vyV55PmBack');

    const renderMain = () => {
      title.textContent = L('خيارات الملف', 'Profile options');
      body.innerHTML = allCats.map(c => `<div class="vy-v55-pm-cat" data-cat="${c.id}">
        <button type="button" class="vy-v55-pm-cat-head"><span class="vy-v55-cat-ic">${c.icon}</span><span>${esc(c.label)}</span><span class="vy-v55-cat-arrow">›</span></button>
        <div class="vy-v55-pm-items">${c.items.map((it, i) => `<button type="button" class="vy-v55-pm-item" data-cat="${c.id}" data-i="${i}"><span>${it.ic}</span><span>${esc(it.label)}</span>${it.badge ? `<span class="vy-v55-pm-badge">${esc(it.badge?.() || it.badge)}</span>` : ''}</button>`).join('')}</div>
      </div>`).join('');
      body.querySelectorAll('.vy-v55-pm-cat-head').forEach(h => h.onclick = () => h.closest('.vy-v55-pm-cat').classList.toggle('open'));
      body.querySelectorAll('.vy-v55-pm-item').forEach(b => b.onclick = () => {
        const cat = allCats.find(c => c.id === b.dataset.cat);
        const it = cat?.items[Number(b.dataset.i)];
        if (it) { back.remove(); it.run(b); }
      });
    };
    backBtn.onclick = () => { if (body.dataset.sub) { delete body.dataset.sub; renderMain(); } else back.remove(); };
    renderMain();
  }

  /* ---- PROFILE TABS & ALBUMS ---- */
  let profileTab = 'all';
  let albumView = null;
  let tabToken = 0;

  function buildProfileTabs() {
    const page = $('profilePage');
    const tabs = page?.querySelector('.tabs');
    if (!tabs || guardTabs || tabs.dataset.vyV55 === '1') return;
    guardTabs = true;
    tabs.dataset.vyV55 = '1';
    const defs = [
      { k: 'all', label: L('الكل', 'All', 'Tout', 'Tümü') },
      { k: 'photos', label: L('الصور', 'Photos', 'Photos', 'Fotoğraf') },
      { k: 'reels', label: L('ريلز', 'Reels', 'Reels', 'Reels') },
      { k: 'about', label: L('حول', 'About', 'À propos', 'Hakkında') }
    ];
    tabs.innerHTML = defs.map((d, i) => `<button type="button" data-vy-tab="${d.k}" class="${profileTab === d.k ? 'active' : ''}">${esc(d.label)}</button>`).join('');
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => selectProfileTab(b.dataset.vyTab));
    guardTabs = false;
  }
  function selectProfileTab(k) {
    profileTab = k;
    albumView = null;
    tabToken++;
    document.querySelectorAll('#profilePage .tabs button').forEach(b => b.classList.toggle('active', b.dataset.vyTab === k));
    $('vyPersonalLivePanel')?.classList.add('hidden');
    if (k === 'about') showAboutTab();
    else if (k === 'photos') showPhotosTab();
    else if (k === 'reels') showProfileReelsTab();
    else {
      $('myPosts')?.classList.remove('hidden');
      $('vyAboutPanel')?.classList.add('hidden');
      $('vyV55AlbumView')?.remove();
    }
  }
  function ensureAlbumHost() {
    let host = $('vyV55AlbumView');
    if (!host) {
      host = document.createElement('div');
      host.id = 'vyV55AlbumView';
      const my = $('myPosts');
      if (my) my.after(host); else $('profilePage')?.appendChild(host);
    }
    host.classList.remove('hidden');
    return host;
  }
  function showAboutTab() {
    const host = ensureAlbumHost();
    host.innerHTML = '';
    $('myPosts')?.classList.add('hidden');
    BR?.vyLoadAbout?.();
    const p = BR?.state?.viewingProfile || BR?.state?.profile || {};
    const rows = [
      [L('السيرة الذاتية', 'Bio'), p.bio],
      [L('العمل', 'Work'), p.work],
      [L('مكان الإقامة الحالي', 'Current city'), p.current_city || p.location],
      [L('الحالة الاجتماعية', 'Relationship status'), p.relationship_status],
      [L('الموقع / الرابط', 'Website'), p.website],
      [L('المعرف', 'Handle'), cleanHandle(p.username)]
    ].filter(r => r[1]);
    const card = document.createElement('div');
    card.className = 'card vy-v55-about-card';
    card.innerHTML = `<h3>${esc(L('حول', 'About'))}</h3><div class="vy-v55-about-rows">${rows.map(([k, v]) => `<div class="vy-v55-about-row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('') || `<div class="small muted">—</div>`}</div>
      <button type="button" id="vyV55AboutEdit" class="btn secondary" style="margin-top:14px;width:100%">${esc(L('تعديل الملف', 'Edit profile'))}</button>`;
    host.appendChild(card);
    card.querySelector('#vyV55AboutEdit').onclick = () => BR?.vyOpenFullProfileEditor?.();
  }

  async function fetchProfilePosts() {
    const target = BR?.state?.viewingProfile?.id || uid();
    if (!target) return [];
    return api(`/rest/v1/posts?user_id=eq.${encodeURIComponent(target)}&select=*&order=created_at.desc&limit=120`).catch(() => []);
  }
  async function showPhotosTab() {
    const host = ensureAlbumHost();
    $('myPosts')?.classList.add('hidden');
    $('vyAboutPanel')?.classList.add('hidden');
    if (albumView) { renderAlbumContent(host, albumView); return; }
    const token = tabToken;
    host.innerHTML = `<div class="vy-v55-albums-grid"><div class="small muted">${esc(L('جارٍ التحميل…', 'Loading…'))}</div></div>`;
    const posts = await fetchProfilePosts();
    if (token !== tabToken || profileTab !== 'photos' || albumView) return;
    const p = BR?.state?.viewingProfile || BR?.state?.profile || {};
    const avatarPhotos = [p.avatar_url, ...posts.filter(x => /صورة ملف|profile pic|avatar/i.test(x.content || '')).map(imageURL)].filter(Boolean);
    const coverPhotos = [p.cover_url, ...posts.filter(x => /غلاف|cover/i.test(x.content || '')).map(imageURL)].filter(Boolean);
    const custom = await loadCustomAlbums();
    if (token !== tabToken || profileTab !== 'photos' || albumView) return;
    host.innerHTML = `<div class="vy-v55-albums-grid">
      <button type="button" class="vy-v55-album-tile" data-album="avatar"><span>👤</span><b>${esc(L('صور الملف الشخصي', 'Profile Photos'))}</b><small>${avatarPhotos.length}</small></button>
      <button type="button" class="vy-v55-album-tile" data-album="cover"><span>🖼</span><b>${esc(L('صور الغلاف', 'Cover Photos'))}</b><small>${coverPhotos.length}</small></button>
      <button type="button" class="vy-v55-album-tile" data-album="custom"><span>📁</span><b>${esc(L('ألبومات مخصصة', 'Custom Albums'))}</b><small>${custom.length}</small></button>
    </div>`;
    host.querySelectorAll('[data-album]').forEach(b => b.onclick = () => {
      albumView = b.dataset.album;
      renderAlbumContent(host, albumView);
    });
    host._v55Posts = posts;
    host._v55AvatarPhotos = avatarPhotos;
    host._v55CoverPhotos = coverPhotos;
    host._v55Custom = custom;
  }
  function lsAlbums() { try { return JSON.parse(localStorage.getItem('vy_v55_albums') || '[]'); } catch { return []; } }
  function saveLsAlbums(a) { try { localStorage.setItem('vy_v55_albums', JSON.stringify(a.slice(-50))); } catch {} }
  async function loadCustomAlbums() {
    let rows = [];
    try { rows = await api('/rest/v1/vy_profile_albums?select=*&order=created_at.desc&limit=50'); } catch { rows = []; }
    if (!Array.isArray(rows) || !rows.length) return lsAlbums();
    const ids = rows.map(r => r.id).filter(Boolean);
    const photos = {};
    if (ids.length) {
      try {
        const ph = await api(`/rest/v1/vy_profile_album_photos?album_id=in.(${ids.map(encodeURIComponent).join(',')})&select=*&order=created_at.desc&limit=200`).catch(() => []);
        (Array.isArray(ph) ? ph : []).forEach(x => { (photos[String(x.album_id)] = photos[String(x.album_id)] || []).push(x.media_url); });
      } catch {}
    }
    return rows.map(r => ({ id: r.id, name: r.name, photos: photos[String(r.id)] || [] }));
  }
  function renderAlbumContent(host, kind) {
    const posts = host._v55Posts || [];
    const p = BR?.state?.viewingProfile || BR?.state?.profile || {};
    const head = document.createElement('div');
    head.className = 'vy-v55-subhead';
    const title = kind === 'avatar' ? L('صور الملف الشخصي', 'Profile Photos') : kind === 'cover' ? L('صور الغلاف', 'Cover Photos') : L('ألبومات مخصصة', 'Custom Albums');
    head.innerHTML = `<button type="button" id="vyV55AlbBack" aria-label="${esc(L('رجوع', 'Back'))}">←</button><b>${esc(title)}</b>`;
    host.innerHTML = '';
    host.appendChild(head);
    head.querySelector('#vyV55AlbBack').onclick = () => { albumView = null; showPhotosTab(); };

    if (kind === 'avatar' || kind === 'cover') {
      const urls = kind === 'avatar'
        ? [p.avatar_url, ...posts.filter(x => /صورة ملف|profile pic|avatar/i.test(x.content || '')).map(imageURL)].filter(Boolean)
        : [p.cover_url, ...posts.filter(x => /غلاف|cover/i.test(x.content || '')).map(imageURL)].filter(Boolean);
      const grid = document.createElement('div');
      grid.className = 'vy-v55-photo-grid';
      grid.innerHTML = [...new Set(urls)].map(u => `<img src="${esc(u)}" alt="" loading="lazy">`).join('') || `<div class="vy-v55-album-empty">${esc(L('لا توجد صور بعد', 'No photos yet'))}</div>`;
      grid.querySelectorAll('img').forEach(im => im.onclick = () => viewMediaLightbox(im.src));
      host.appendChild(grid);
      return;
    }

    // Custom albums
    const create = document.createElement('div');
    create.style.cssText = 'display:flex;gap:8px;padding:4px 12px 10px';
    create.innerHTML = `<input id="vyV55NewAlbumName" placeholder="${esc(L('اسم الألبوم الجديد…', 'New album name…'))}" style="flex:1;min-width:0;padding:10px 12px;border-radius:12px;border:1px solid rgba(168,85,247,.35);background:rgba(12,6,28,.8);color:#fff;font-size:13px"><button type="button" class="vy-v55-primary" id="vyV55CreateAlbum" style="width:auto;padding:0 14px;min-height:38px;font-size:12.5px">${esc(L('إنشاء', 'Create'))}</button>`;
    host.appendChild(create);
    const list = document.createElement('div');
    list.style.cssText = 'display:grid;gap:8px;padding:0 12px 12px';
    host.appendChild(list);
    const renderList = (albums) => {
      list.innerHTML = albums.map(a => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:12px;background:rgba(45,24,92,.55);border:1px solid rgba(168,85,247,.25);color:#f4eeff">
        <button type="button" data-open="${esc(a.id)}" style="flex:1;min-width:0;text-align:start;background:none;border:0;color:#fff;font-weight:800;font-size:13px">📁 ${esc(a.name)} <small style="opacity:.7">(${a.photos.length})</small></button>
        <button type="button" data-add="${esc(a.id)}" style="width:34px;height:34px;border-radius:10px;border:1px solid rgba(168,85,247,.35);background:rgba(139,92,246,.25);color:#fff">＋</button>
      </div>`).join('') || `<div class="small muted" style="padding:6px 2px">${esc(L('لا توجد ألبومات مخصصة بعد', 'No custom albums yet'))}</div>`;
      list.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
        const a = albums.find(x => String(x.id) === String(b.dataset.open));
        if (!a) return;
        const box = document.createElement('div');
        box.className = 'vy-v55-subhead';
        box.innerHTML = `<button type="button">←</button><b>${esc(a.name)}</b>`;
        const grid = document.createElement('div');
        grid.className = 'vy-v55-photo-grid';
        grid.innerHTML = a.photos.map(u => `<img src="${esc(u)}" alt="" loading="lazy">`).join('') || `<div class="vy-v55-album-empty">${esc(L('الألبوم فارغ', 'Album is empty'))}</div>`;
        grid.querySelectorAll('img').forEach(im => im.onclick = () => viewMediaLightbox(im.src));
        const old = host.querySelectorAll('.vy-v55-subhead, .vy-v55-photo-grid, #vyV55NewAlbumName, #vyV55CreateAlbum');
        old.forEach(x => x.remove());
        host.appendChild(box);
        host.appendChild(grid);
        box.querySelector('button').onclick = () => renderAlbumContent(host, 'custom');
      });
      list.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
        const a = albums.find(x => String(x.id) === String(b.dataset.add));
        addPhotosToAlbum(a, () => renderAlbumContent(host, 'custom'));
      });
    };
    renderList(host._v55Custom || []);
    create.querySelector('#vyV55CreateAlbum').onclick = async () => {
      const name = create.querySelector('#vyV55NewAlbumName').value.trim();
      if (!name) { toast(L('اكتب اسم الألبوم', 'Enter an album name')); return; }
      const me = uid();
      let created = null;
      try {
        const res = await resilientWrite('/rest/v1/vy_profile_albums', 'POST', { user_id: me, name });
        created = Array.isArray(res) ? res[0] : res;
      } catch {}
      if (!created?.id) created = { id: 'local-' + Date.now(), name, photos: [] };
      const albums = [...(host._v55Custom || []), { id: created.id, name, photos: [] }];
      host._v55Custom = albums;
      saveLsAlbums(albums.filter(a => String(a.id).startsWith('local-')));
      renderList(albums);
      create.querySelector('#vyV55NewAlbumName').value = '';
      toast(L('تم إنشاء الألبوم', 'Album created'));
    };
  }
  async function addPhotosToAlbum(album, done) {
    if (!album) return;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.multiple = true;
    inp.onchange = async () => {
      const files = [...(inp.files || [])];
      if (!files.length) return;
      try {
        for (const f of files) {
          const url = await uploads(f, 'albums');
          if (String(album.id).startsWith('local-')) album.photos.push(url);
          else await resilientWrite('/rest/v1/vy_profile_album_photos', 'POST', { album_id: album.id, user_id: uid(), media_url: url });
        }
        toast(L('تمت إضافة الصور', 'Photos added'));
        done();
      } catch (e) { toast(String(e?.message || e)); }
    };
    inp.click();
  }
  function viewMediaLightbox(src) {
    const back = document.createElement('div');
    back.className = 'vy-v55-sheet-back';
    back.innerHTML = `<img src="${esc(src)}" alt="" style="max-width:96vw;max-height:92dvh;border-radius:14px;object-fit:contain">`;
    back.onclick = () => back.remove();
    document.body.appendChild(back);
  }

  async function showProfileReelsTab() {
    const host = ensureAlbumHost();
    $('myPosts')?.classList.add('hidden');
    $('vyAboutPanel')?.classList.add('hidden');
    const token = tabToken;
    host.innerHTML = `<div class="vy-v55-photo-grid"><div class="small muted">${esc(L('جارٍ التحميل…', 'Loading…'))}</div></div>`;
    const posts = (await fetchProfilePosts()).filter(isVideoPost);
    if (token !== tabToken || profileTab !== 'reels') return;
    const grid = document.createElement('div');
    grid.className = 'vy-v55-photo-grid';
    grid.innerHTML = posts.map(p => `<video src="${esc(videoURL(p))}" muted playsinline preload="metadata" data-post="${esc(p.id)}"></video>`).join('') || `<div class="vy-v55-album-empty">${esc(L('لا توجد ريلز لهذا الملف بعد', 'No Reels on this profile yet'))}</div>`;
    host.innerHTML = '';
    host.appendChild(grid);
    grid.querySelectorAll('video').forEach(v => v.onclick = () => {
      BR?.navigate?.('reels');
      setTimeout(() => {
        const slide = document.querySelector(`#vyReelsRoot .vy-v55-reel-slide[data-post="${CSS.escape(v.dataset.post)}"]`);
        slide?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 350);
    });
  }

  /* ===================================================== NAV INVARIANTS */
  function enforceIconOnlyNav() {
    const nav = $('mobileNav');
    if (!nav) return;
    if (!nav.classList.contains('vy-royal-bottom-nav')) {
      window.VYBORA_ROYAL_UI?.buildRoyalBottomNav?.();
      return;
    }
    nav.querySelectorAll('span, .vy-bnav-lbl').forEach(s => s.remove());
    const allowed = ['home', 'friends', 'reels', 'messages', 'notifications'];
    [...nav.querySelectorAll('button')].forEach(b => {
      if (!allowed.includes(b.dataset.page)) b.remove();
    });
  }

  /* ============================================================= INSTALL */
  function enforceAll() {
    if (!installed || !BR?.state?.user) return;
    document.body.classList.add('vy-v55-ux');
    buildPlusButton();
    buildComposer();
    syncComposerAvatar();
    enforceIconOnlyNav();
    if (BR.state.page === 'profile') {
      buildProfileActions();
      buildProfileTabs();
    }
    if (BR.state.page === 'reels') loadReels();
  }

  function install(bridge) {
    if (installed) return;
    installed = true;
    BR = bridge;
    injectStyles();
    document.body.classList.add('vy-v55-ux');

    const baseNavigate = BR.navigate;
    BR.navigate = function (page) {
      const r = typeof baseNavigate === 'function' ? baseNavigate.apply(this, arguments) : undefined;
      setTimeout(() => {
        enforceAll();
        if (page === 'profile' && profileTab !== 'all') setTimeout(() => selectProfileTab(profileTab), 160);
      }, 90);
      return r;
    };

    const mo = new MutationObserver(() => {
      if (!installed || !BR?.state?.user) return;
      if (!guardComposer && !$('vyV55ComposerAvatar')) buildComposer();
      if (!guardTabs && BR.state.page === 'profile') buildProfileTabs();
      if (!guardActions && BR.state.page === 'profile' && !$('vyProfileMoreBtn')) buildProfileActions();
      enforceIconOnlyNav();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    window.addEventListener('vy:auth-ready', () => setTimeout(enforceAll, 120));
    window.addEventListener('vy:identity-changed', () => setTimeout(() => { syncComposerAvatar(); buildProfileActions(); }, 80));
    window.addEventListener('hashchange', () => setTimeout(enforceAll, 80));
    setTimeout(enforceAll, 150);
  }

  window.VYBORA_V55_UX = {
    install,
    get installed() { return installed; },
    enforceAll,
    loadReels,
    openReelPicker,
    openPostPicker,
    openProfileMorePanel,
    selectProfileTab
  };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();

