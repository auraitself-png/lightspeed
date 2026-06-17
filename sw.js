/* ============================================================
   Light-speed — sw.js
   Cache app shell only. Never intercept audio streams.
============================================================ */

const CACHE_NAME = "lightspeed-v2";

const SHELL_FILES = [
  "./index.html",
  "./style.css",
  "./app.js",
  "./library.js",
  "./settings.js",
  "./manifest.json",
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const url = event.request.url;

  // NEVER intercept audio streams — let them go direct to network
  // This is what keeps playback alive in the background
  if (
    url.includes("/v1/tracks/") ||
    url.includes("audius") ||
    url.includes(".mp3") ||
    url.includes(".m3u8") ||
    url.includes("stream")
  ) {
    return; // Fall through to browser — do not touch
  }

  // Shell files: cache first
  event.respondWith(
    caches.match(event.request).then(cached => cached ?? fetch(event.request))
  );
});