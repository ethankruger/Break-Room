// Offline support. Everything is cached on install, then served from the cache.
/* stamp:start */
const VERSION = '1d81082aec03';
const FILES = [
  "index.html",
  "manifest.webmanifest",
  "css/base.css",
  "css/games.css",
  "css/screens.css",
  "js/core/challenge.js",
  "js/core/clock.js",
  "js/core/dates.js",
  "js/core/match.js",
  "js/core/progress.js",
  "js/core/rng.js",
  "js/core/scoring.js",
  "js/core/store.js",
  "js/games/closest.js",
  "js/games/deepcut.js",
  "js/games/deepscene.js",
  "js/games/dockscene.js",
  "js/games/higherlower.js",
  "js/games/index.js",
  "js/games/merge.js",
  "js/games/rules/closest.js",
  "js/games/rules/deepcut.js",
  "js/games/rules/higherlower.js",
  "js/games/rules/merge.js",
  "js/games/rules/stacker.js",
  "js/games/rules/timeline.js",
  "js/games/stacker.js",
  "js/games/timeline.js",
  "js/main.js",
  "js/ui/art.js",
  "js/ui/audio.js",
  "js/ui/badges.js",
  "js/ui/boss.js",
  "js/ui/dom.js",
  "js/ui/home.js",
  "js/ui/icons.js",
  "js/ui/intro.js",
  "js/ui/play.js",
  "js/ui/result.js",
  "js/ui/settings.js",
  "js/ui/share.js",
  "js/ui/stats.js",
  "data/closest.json",
  "data/deepcut/brands.json",
  "data/deepcut/food.json",
  "data/deepcut/geo.json",
  "data/deepcut/gym.json",
  "data/deepcut/movies.json",
  "data/deepcut/music.json",
  "data/deepcut/nba.json",
  "data/higherlower.json",
  "data/timeline.json",
  "fonts/bagel.woff2",
  "fonts/barlow-500.woff2",
  "fonts/barlow-700.woff2",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/icon.svg",
  "icons/sheet.svg"
];
/* stamp:end */

const PREFIX = 'break-room-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// A new version waits until the page asks for it, so a round is never interrupted.
self.addEventListener('message', (e) => { if (e.data === 'activate') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
    return (await cache.match(key, { ignoreSearch: true })) ?? fetch(e.request);
  })());
});
