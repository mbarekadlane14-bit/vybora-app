const CACHE_NAME = 'vybora-shell-v83';
const APP_SHELL = ['/', '/index.html', '/manifest.json', '/icon.svg', '/icon-192.png', '/icon-512.png', '/games.js?v=71', '/games/vy3d.js', '/wallpapers.js?v=71', '/vybora-auth-recovery.js?v=71', '/vybora-i18n.js?v=71', '/vybora-layout-fix.js?v=71', '/vybora-search.js?v=71', '/social-profile-settings.js?v=81', '/vybora-settings-dashboard.js?v=71', '/ai.js?v=71', '/vybora-icons.js?v=71', '/chat-calls-handwriting.js?v=71', '/vybora-chat-ui.js?v=71', '/vybora-chat-details.js?v=71', '/vybora-message-interactions.js?v=71', '/vybora-chat-search.js?v=81', '/vybora-messaging-settings.js?v=71', '/vybora-messaging-extras.js?v=83', '/vybora-stickers.js?v=71', '/vybora-mobile-nav-scroll.js?v=71', '/camera-filters.js?v=71', '/vybora-sounds.js?v=71', '/vybora-crystal-theme.js?v=71', '/vybora-reactions.js?v=71', '/vybora-home-redesign.js?v=71', '/vybora-verified-badge.js?v=71', '/vybora-verified-badge.svg', '/vybora-verified-badge.png', '/vybora-stage-tokens.css?v=75', '/vybora-stage-live.js?v=71', '/vybora-stage-social.js?v=75', '/vybora-stage.js?v=83', '/vybora-stage-ai.js?v=71', '/vybora-platform-core.js?v=82', '/vybora-royal-ui.css?v=83', '/vybora-royal-ui.js?v=83', '/vybora-live-reactions.js?v=71', '/vybora-v55-ux.js?v=83', '/vybora-engagement-v69.js?v=83', '/vybora-unified-messaging.js?v=81', '/vybora-batch1.css?v=72', '/vybora-batch1-notifications.js?v=81', '/vybora-batch1-relationships.js?v=82'];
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
