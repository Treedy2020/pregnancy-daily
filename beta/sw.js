const CACHE_PREFIX = 'pregnancy-daily-beta-';
const CACHE_NAME = `${CACHE_PREFIX}20261128-beta4`;
const APP_SHELL = [
  './',
  './index.html',
  './styles.css?v=20261128-beta4',
  './app.js?v=20261128-beta4',
  './calendar.js?v=20261128-beta4',
  './records.js?v=20261128-beta4',
  './care.js?v=20261128-beta4',
  './visuals.js?v=20261128-beta4',
  './meals.js?v=20261128-beta4',
  './meals-ui.js?v=20261128-beta4',
  './manifest.webmanifest',
  './icons/app.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, { cache:'no-store' }).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(new URL('index.html', scope).href) || Response.error();
    }));
    return;
  }
  event.respondWith(caches.open(CACHE_NAME).then(async cache => await cache.match(request) || fetch(request)));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  // Use our own scope, never a notification-provided URL or another environment.
  const target = new URL('./', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(async clients => {
    const client = clients.find(client => {
      const url = new URL(client.url);
      return url.origin === new URL(target).origin && url.pathname === new URL(target).pathname;
    });
    if (client) return client.focus();
    return self.clients.openWindow(target);
  }));
});
