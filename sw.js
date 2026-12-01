// App-shell cache. Network first, so a new deploy shows on the next online
// launch; the cache serves the shell when the iPad is offline.
// Only same-origin GETs are handled. Alpaca API calls (cross-origin, with the
// keys in headers) are never intercepted or cached.
const CACHE = "ipad-trader-shell-v1";

// The first page load happens before this worker controls the page, so the
// fetch handler never sees it. Install therefore caches the shell itself: the
// page, plus every same-origin file it links (trunk writes hashed names for
// the JS, WASM and CSS into index.html).
async function cacheShell() {
  const cache = await caches.open(CACHE);
  const page = await fetch("./", { cache: "reload" });
  if (!page.ok) {
    throw new Error("app shell fetch failed: " + page.status);
  }
  const html = await page.clone().text();
  await cache.put("./", page);
  const urls = new Set();
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = new URL(m[1], self.registration.scope);
    if (url.origin === self.location.origin) {
      urls.add(url.href);
    }
  }
  await cache.addAll([...urls]);
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) {
    return;
  }
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return resp;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("./"))),
  );
});
