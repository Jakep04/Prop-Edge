const CACHE = "prop-edge-v38";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        c.addAll([
          "./",
          "./index.html",
          "./research.js?v=38",
          "./arena.js?v=37",
          "./arena.css?v=38",
          "./assets/teko.ttf",
          "./assets/manrope.ttf",
          "./assets/barlow-bold.ttf",
          "./assets/route.svg",
          "./assets/court.svg",
          "./directory.js?v=38",
          "./snapshots.js?v=29",
          "./props.js?v=38",
          "./book-links.js?v=26",
          "./propline.js?v=37",
          "./books.js?v=37",
          "./availability.js?v=33",
          "./desk.js?v=38",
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
// Only the versioned shell can be served offline. Never match data feeds,
// odds, player JSON or another application on the same Pages origin.
const root = new URL(self.registration.scope);
async function shellResponse(request, navigation) {
  const cache = await caches.open(CACHE);
  const fallback = () => cache.match(navigation ? root.href : request);
  // During an outage WebKit can report online even as origin connections drop.
  // Load the exact installed script/style version as one consistent shell.
  const url = new URL(request.url);
  const versioned = /\.(js|css)$/.test(url.pathname) && url.searchParams.has("v");
  if (versioned || self.navigator.onLine === false) {
    const hit = await fallback();
    if (hit) return hit;
  }
  try {
    const response = await fetch(
      request,
      navigation ? { signal: AbortSignal.timeout(8000) } : {},
    );
    if (response.status < 500) return response;
    return (await fallback()) || response;
  } catch {
    return (await fallback()) || Response.error();
  }
}
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== root.origin ||
    !url.pathname.startsWith(root.pathname)
  )
    return;
  const path = url.pathname.slice(root.pathname.length);
  const navigation =
    request.mode === "navigate" && (path === "" || path === "index.html");
  if (
    navigation ||
    /^(?:assets\/[^/]+|[^/]+\.(?:css|js|webmanifest))$/.test(path)
  )
    event.respondWith(shellResponse(request, navigation));
});
