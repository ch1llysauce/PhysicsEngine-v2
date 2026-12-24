const CACHE_NAME = "physicsengine-v2-shell-v1";

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./style.css",
  "./main.js",
  "./physics.js",
  "./equations.js",
  "./draw.js",
  "./ui.js",
  "./export.js",
  "./api.js",
  "./config.js",
  "./supabase.js",
  "./favicon.svg",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Cache KaTeX stylesheet/fonts for offline math rendering
  if (url.origin === "https://cdn.jsdelivr.net" && url.pathname.includes("/npm/katex@")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(request, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  // Never intercept ML API proxy, Supabase auth/DB, or external origins
  if (url.origin !== self.location.origin || url.pathname.startsWith("/ml-api")) {
    return;
  }

  // Network-first for same-origin app shell so deployments stay fresh while working offline
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(request, copy));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          return caches.match("./index.html");
        }
        return new Response("Offline", { status: 503, statusText: "Offline" });
      })
  );
});
