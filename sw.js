// Service worker: makes the page installable and usable offline.
// - Page files (same origin): network first, so new data shows as soon as it is
//   published; the last copy is used when offline.
// - Leaflet (unpkg.com): cache first, the version is pinned in the URL.
// - Map tiles and everything else: straight to the network, not cached here.
const CACHE = "porto-urban-operations-v4";
const SHELL = [
  "./", "index.html", "data.js", "data-later.js", "history.js", "roads.js", "boundary.js", "construction.js", "cycle.js", "pdm.js", "rail.js", "developments.js",
  "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png",
];
const LEAFLET = [
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll([...SHELL, ...LEAFLET]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // cache: "no-cache" checks with the server every time (a cheap 304 when unchanged),
    // so the browser's HTTP cache cannot hand back a stale data file.
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html"))),
    );
    return;
  }

  if (url.hostname === "unpkg.com") {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});
