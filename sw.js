// Service worker: bewaart de app op het toestel zodat ze zonder internet werkt.
// Verhoog VERSION bij elke nieuwe versie, dan haalt de telefoon de nieuwe bestanden op.
const VERSION = 'sport-papa-v1';
// Enkel eigen caches opruimen: de andere versies (jouw, zus) staan op hetzelfde domein (github.io) met een andere naam.
const PREFIX = VERSION.replace(/\d+$/, '');
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/ui.js', 'js/store.js', 'js/dates.js',
  'js/data/foods.js', 'js/data/recipes.js', 'js/data/quick-foods.js',
  'js/nutrition/calc.js', 'js/nutrition/planner.js', 'js/nutrition/food-store.js', 'js/nutrition/prices.js', 'js/nutrition/free.js', 'js/nutrition/off.js',
  'js/views/today.js', 'js/views/week.js', 'js/views/recipes.js', 'js/views/shopping.js', 'js/views/profile.js', 'js/views/free.js',
  'js/views/training.js', 'js/views/exercises.js', 'js/views/workout.js', 'js/views/calm.js', 'js/calm/calm.js',
  'js/data/exercises.js', 'js/data/videos.js',
  'js/training/catalog.js', 'js/training/library.js', 'js/training/training-store.js', 'js/training/muscles.js', 'js/training/complaints.js', 'js/views/body.js', 'js/views/review.js', 'js/review.js', 'js/views/measure.js', 'js/views/foods.js', 'js/views/progress.js', 'js/progress.js', 'js/views/calendar.js', 'js/calendar.js', 'js/measure.js', 'js/measure-store.js', 'js/posture.js', 'js/views/posture.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' → niet de HTTP-cache van de browser (GitHub Pages: 10 min), anders blijft een oude versie hangen
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k.startsWith(PREFIX)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Eerst het netwerk (zodat updates meteen binnenkomen), zonder internet uit de cache.
self.addEventListener('fetch', (e) => {
  // enkel de app zelf (zelfde herkomst); online zoekresultaten e.d. niet bewaren
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }) // altijd bij de server nagaan of er een nieuwere versie is
      .then((res) => {
        // site even weg (bv. 404)? dan de bewaarde versie gebruiken
        if (!res.ok) return caches.match(e.request, { ignoreSearch: true }).then((c) => c || res);
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
