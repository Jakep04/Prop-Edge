const CACHE = "prop-edge-v37";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        c.addAll([
          "./",
          "./index.html",
          "./research.js?v=37",
          "./arena.js?v=37",
          "./arena.css?v=36",
          "./assets/teko.ttf",
          "./assets/manrope.ttf",
          "./assets/barlow-bold.ttf",
          "./assets/route.svg",
          "./assets/court.svg",
          "./directory.js?v=37",
          "./snapshots.js?v=29",
          "./props.js?v=37",
          "./book-links.js?v=26",
          "./propline.js?v=37",
          "./books.js?v=37",
          "./availability.js?v=33",
          "./desk.js?v=37",
          "./app.js?v=28",
          "./manifest.webmanifest",
        ]),
      ),
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (/^prop-edge-v[0-9]+$/.test(key) && key !== CACHE)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (e) => {
  if (
    e.request.method === "GET" &&
    new URL(e.request.url).origin === self.location.origin
  )
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.open(CACHE).then((cache) => cache.match(e.request)),
      ),
    );
});
