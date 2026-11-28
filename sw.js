const CACHE_PREFIX = 'pregnancy-daily-prod-';
const CACHE_NAME = `${CACHE_PREFIX}20261128-prod8`;
const APP_SHELL = [
  './',
  './index.html',
  './styles.css?v=20261128-prod8',
  './app.js?v=20261128-prod8',
  './calendar.js?v=20261128-prod8',
  './records.js?v=20261128-prod8',
  './care.js?v=20261128-prod8',
  './growth.js?v=20261128-prod8',
  './wishes.js?v=20261128-prod8',
  './motion.js?v=20261128-prod8',
  './visuals.js?v=20261128-prod8',
  './meals.js?v=20261128-prod8',
  './meals-ui.js?v=20261128-prod8',
  './manifest.webmanifest',
  './icons/launch/640x1136.png',
  './icons/launch/1136x640.png',
  './icons/launch/750x1334.png',
  './icons/launch/1334x750.png',
  './icons/launch/1242x2208.png',
  './icons/launch/2208x1242.png',
  './icons/launch/1125x2436.png',
  './icons/launch/2436x1125.png',
  './icons/launch/1170x2532.png',
  './icons/launch/2532x1170.png',
  './icons/launch/1179x2556.png',
  './icons/launch/2556x1179.png',
  './icons/launch/1206x2622.png',
  './icons/launch/2622x1206.png',
  './icons/launch/828x1792.png',
  './icons/launch/1792x828.png',
  './icons/launch/1284x2778.png',
  './icons/launch/2778x1284.png',
  './icons/launch/1290x2796.png',
  './icons/launch/2796x1290.png',
  './icons/launch/1320x2868.png',
  './icons/launch/2868x1320.png',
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
