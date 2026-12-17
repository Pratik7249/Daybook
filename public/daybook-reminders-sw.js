/* Daybook PWA: generated shell list in production; notification-only in development. */
const BUILD = 'DEV_NOTIFICATION_ONLY';
const ASSETS = [];
const PREFIX = 'daybook-shell-';
const CACHE = PREFIX + BUILD;
const production = ASSETS.length > 0;
const assets = new Set(ASSETS);
self.addEventListener('install', event => {
  if (!production) { event.waitUntil(self.skipWaiting()); return; }
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await cache.addAll(ASSETS.map(path => new Request(path, {cache:'reload', credentials:'same-origin'})));
    } catch (error) { await caches.delete(CACHE); throw error; }
    // Keep an existing tab on its original build until it closes or accepts an update.
  })());
});
self.addEventListener('activate', event => event.waitUntil((async () => {
  if (production) await Promise.all((await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('message', event => {
  if (event.data?.type === 'DAYBOOK_ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'DAYBOOK_SHELL_STATUS') event.ports[0]?.postMessage({ready:production, build:BUILD});
});
self.addEventListener('fetch', event => {
  if (!production || event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // The only cached navigation is the exported, public app shell. Never cache API,
  // Firebase authentication, user records, arbitrary HTML, or third-party requests.
  if (event.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match('/')).then(cached => cached || fetch(event.request)));
    return;
  }
  if (url.search || !assets.has(url.pathname) || url.pathname === '/') return;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(cached => cached || fetch(event.request)));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients => {
    const client = clients.find(c => new URL(c.url).origin === self.location.origin);
    return client ? client.focus() : self.clients.openWindow('/');
  }));
});
