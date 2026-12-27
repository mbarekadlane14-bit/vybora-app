const CACHE_NAME = 'vybora-shell-v70';
// VYBORA shell v70 — versioned assets match index.html ?v=70 tags.
const APP_SHELL = ['/', '/index.html', '/manifest.json', '/icon.svg', '/icon-192.png', '/icon-512.png', '/games.js?v=70', '/games/vy3d.js', '/wallpapers.js?v=70', '/vybora-auth-recovery.js?v=70', '/vybora-i18n.js?v=70', '/vybora-layout-fix.js?v=70', '/vybora-search.js?v=70', '/social-profile-settings.js?v=70', '/vybora-settings-dashboard.js?v=70', '/ai.js?v=70', '/vybora-smart-suggest.js?v=70', '/vybora-icons.js?v=70', '/chat-calls-handwriting.js?v=70', '/vybora-chat-ui.js?v=70', '/vybora-chat-details.js?v=70', '/vybora-message-interactions.js?v=70', '/vybora-chat-search.js?v=70', '/vybora-messaging-settings.js?v=70', '/vybora-messaging-extras.js?v=70', '/vybora-stickers.js?v=70', '/vybora-mobile-nav-scroll.js?v=70', '/camera-filters.js?v=70', '/vybora-sounds.js?v=70', '/vybora-crystal-theme.js?v=70', '/vybora-reactions.js?v=70', '/vybora-home-redesign.js?v=70', '/vybora-verified-badge.js?v=70', '/vybora-verified-badge.svg', '/vybora-verified-badge.png', '/vybora-stage-tokens.css?v=70', '/vybora-stage-live.js?v=70', '/vybora-stage-social.js?v=70', '/vybora-stage.js?v=70', '/vybora-stage-ai.js?v=70', '/vybora-stage-messaging-v56.js?v=70', '/vybora-platform-core.js?v=70', '/vybora-royal-ui.css?v=70', '/vybora-royal-ui.js?v=70', '/vybora-post-composer.js?v=70', '/vybora-v55-ux.js?v=70', '/vybora-live-reactions.js?v=70', '/vybora-stage-messaging-v56.css?v=70', '/vybora-comments-v2.js?v=70', '/vybora-comment-reactions-page.js?v=70', '/vybora-engagement-v69.js?v=70', '/vybora-unified-messaging.js?v=70'];
self.addEventListener('install', event => {
  // Cache each shell asset independently with Promise.allSettled so a single
  // missing/404 file can never abort the whole service worker installation.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(APP_SHELL.map(url =>
      fetch(url, { cache: 'reload' })
        .then(res => (res && res.ok) ? cache.put(url, res.clone()) : null)
        .catch(() => null)
    ));
  })());
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('vybora-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (/\/(rest\/v1|auth\/v1|storage\/v1|realtime\/v1|api)\/|supabase\.co/i.test(url.href)) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put('/index.html', response.clone());
        }
        return response;
      } catch {
        return (await caches.match('/index.html')) || (await caches.match('/')) || Response.error();
      }
    })());
    return;
  }
  if (/\.(?:css|js|svg|png|webp|woff2?)$/i.test(url.pathname) || url.pathname === '/manifest.json') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      } catch { return cached || Response.error(); }
    })());
  }
});



