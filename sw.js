const CACHE_NAME = 'vybora-shell-v54';
const APP_SHELL = ['/', '/index.html', '/manifest.json', '/icon.svg', '/icon-192.png', '/icon-512.png', '/games.js', '/games/vy3d.js', '/wallpapers.js', '/vybora-auth-recovery.js', '/vybora-i18n.js', '/vybora-layout-fix.js', '/vybora-search.js', '/social-profile-settings.js', '/vybora-settings-dashboard.js', '/ai.js', '/vybora-icons.js', '/chat-calls-handwriting.js', '/vybora-chat-ui.js', '/vybora-chat-details.js', '/vybora-message-interactions.js', '/vybora-chat-search.js', '/vybora-messaging-settings.js', '/vybora-messaging-extras.js', '/vybora-stickers.js', '/vybora-mobile-nav-scroll.js', '/camera-filters.js', '/vybora-sounds.js', '/vybora-crystal-theme.js', '/vybora-reactions.js', '/vybora-home-redesign.js', '/vybora-verified-badge.js', '/vybora-verified-badge.svg', '/vybora-verified-badge.png', '/vybora-stage-tokens.css', '/vybora-stage-live.js', '/vybora-stage-social.js', '/vybora-stage.js', '/vybora-stage-ai.js', '/vybora-platform-core.js', '/vybora-royal-ui.css', '/vybora-royal-ui.js', '/vybora-live-reactions.js'];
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
