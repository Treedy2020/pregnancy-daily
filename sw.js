const CACHE_PREFIX = 'pregnancy-daily-prod-';
const CACHE_NAME = `${CACHE_PREFIX}20261128-prod3`;
const APP_SHELL = [
  './',
  './index.html',
  './styles.css?v=20261128-prod3',
  './app.js?v=20261128-prod3',
  './calendar.js?v=20261128-prod3',
  './records.js?v=20261128-prod3',
  './care.js?v=20261128-prod3',
  './visuals.js?v=20261128-prod3',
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
  const betaPath = new URL('beta/', scope).pathname;
  // The parent worker must never serve or cache a beta request, even on its first visit.
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname) || url.pathname === betaPath.slice(0, -1) || url.pathname.startsWith(betaPath)) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, { cache:'no-store' }).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(new URL('index.html', scope).href) || Response.error();
    }));
    return;
  }
  event.respondWith(caches.open(CACHE_NAME).then(async cache => await cache.match(request) || fetch(request)));
});
