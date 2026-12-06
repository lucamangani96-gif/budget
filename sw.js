// Service worker: rende l'app disponibile offline.
// IMPORTANTE: a ogni aggiornamento dell'app incrementa VERSION.
const VERSION = 'v1.1.0';
const CACHE = `budget-${VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/db.js',
  './js/store.js',
  './js/seed.js',
  './js/models.js',
  './js/recurring.js',
  './js/backup.js',
  './js/charts.js',
  './js/ui/dom.js',
  './js/ui/nav.js',
  './js/ui/home.js',
  './js/ui/transactions.js',
  './js/ui/txform.js',
  './js/ui/balances.js',
  './js/ui/budget.js',
  './js/ui/report.js',
  './js/ui/settings.js',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('budget-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() =>
        req.mode === 'navigate' ? caches.match('./index.html') : Response.error()
      );
    })
  );
});
