// Service worker de musilingo: precachea todo para funcionar offline.
// Al publicar cambios, subí CACHE para que los celulares bajen la versión nueva.
const CACHE = "musilingo-v8";
const CONTENT = ["content/curso.js"];
const PRECACHE = [
  "./", "index.html", "engine.js", "staff.js", "trino.js", "audio.js", "sync.js", "manifest.json", ...CONTENT,
  "assets/fonts/nunito-latin-wght.woff2", "assets/img/trino.svg",
  "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/icons/icon-180.png", "assets/icons/icon-maskable-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// stale-while-revalidate: responde al toque desde caché y actualiza en segundo plano
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const fresh = fetch(req).then(res => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached || (req.mode === "navigate" ? cache.match("index.html") : undefined));
      return cached || fresh;
    })
  );
});
