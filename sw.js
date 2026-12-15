/* Anderson's Game Night service worker.
   Bump VERSION on every release so phones pick up the new files. */
const VERSION = "v1.0.0";
const CACHE = "gn-" + VERSION;
const RUNTIME = "gn-runtime";
const PRECACHE = [
  "./",
  "manifest.webmanifest",
  "music.mp3",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png",
  "bs.html",
  "c4.html",
  "catan.html",
  "checkers.html",
  "chess.html",
  "dice.html",
  "disc.html",
  "dots.html",
  "flip7.html",
  "golf.html",
  "index.html",
  "kart.html",
  "phase10.html",
  "pong.html",
  "pool.html",
  "pp.html",
  "sea.html",
  "skyjo.html",
  "sniper.html",
  "soreyjr.html",
  "uno.html",
  "who.html",
  "wordjr.html",
  "zoom.html"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("gn-") && k !== CACHE && k !== RUNTIME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Pages: network first so updates show up, cache when offline.
  if (url.origin === location.origin && (req.mode === "navigate" || url.pathname.endsWith(".html"))) {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("./")))
    );
    return;
  }

  // Our own files (music, icons): cache first. Range requests (audio seeking) go straight to the network.
  if (url.origin === location.origin) {
    if (req.headers.has("range")) return;
    e.respondWith(caches.match(req).then((r) => r || fetch(req)));
    return;
  }

  // Google Fonts and the word list: serve the cached copy, refresh it in the background.
  if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || url.hostname === "cdn.jsdelivr.net") {
    e.respondWith(
      caches.open(RUNTIME).then((c) =>
        c.match(req).then((hit) => {
          const net = fetch(req).then((res) => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }).catch(() => hit);
          return hit || net;
        })
      )
    );
  }
});
