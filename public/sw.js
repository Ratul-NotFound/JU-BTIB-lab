// BTIB Lab Progressive Web App Service Worker
// Security rule: NEVER cache authenticated routes (/admin, /faculty, /portal),
// /api endpoints, /login, /register, or Next.js Server Actions.

const CACHE_VERSION = "btib-lab-v1";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const PAGES_CACHE = `${CACHE_VERSION}-pages`;
const MEDIA_CACHE = `${CACHE_VERSION}-media`;

const OFFLINE_URL = "/offline";

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/images/btib-logo.png",
  "/images/ju-logo.png",
];

// Sensitive or auth-bound paths that must NEVER be written to CacheStorage
const NEVER_CACHE_PREFIXES = [
  "/api/",
  "/admin",
  "/faculty",
  "/portal",
  "/login",
  "/register",
];

const IS_LOCALHOST =
  self.location.hostname === "localhost" ||
  self.location.hostname === "127.0.0.1" ||
  self.location.hostname === "[::1]";

function isNeverCachePath(pathname) {
  return NEVER_CACHE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix)
  );
}

async function trimCache(cacheName, maxItems) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxItems) {
      await Promise.all(keys.slice(0, keys.length - maxItems).map((k) => cache.delete(k)));
    }
  } catch {
    // Non-critical cache maintenance error
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await Promise.allSettled(
        PRECACHE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: "reload" }))
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const existingNames = await caches.keys();
      await Promise.all(
        existingNames
          .filter((name) => !name.startsWith(CACHE_VERSION))
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (!event.data || typeof event.data !== "object") return;
  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Only handle GET requests (never intercept POST Server Actions or mutations)
  if (request.method !== "GET") return;

  // Never intercept Next.js RSC/Server Action requests
  if (
    request.headers.has("Next-Action") ||
    request.headers.has("RSC") ||
    request.headers.has("Next-Router-State-Tree")
  ) {
    return;
  }

  const url = new URL(request.url);

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  // Never interfere with Next.js dev HMR / hot updates
  if (
    url.pathname.includes("webpack-hmr") ||
    url.pathname.includes("hot-update") ||
    url.pathname === "/sw.js"
  ) {
    return;
  }

  // 1. Authenticated / API routes: Network-Only (with branded /offline fallback for document navigations)
  if (isNeverCachePath(url.pathname)) {
    if (request.mode === "navigate") {
      event.respondWith(
        fetch(request).catch(async () => {
          const cachedOffline = await caches.match(OFFLINE_URL);
          return (
            cachedOffline ||
            new Response("Offline — please reconnect to access the BTIB Lab portal.", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        })
      );
    }
    return;
  }

  // 2. Document navigations for public pages: Network-First with cache fallback -> /offline
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);
          if (
            networkResponse &&
            networkResponse.ok &&
            networkResponse.type === "basic" &&
            !IS_LOCALHOST
          ) {
            const cache = await caches.open(PAGES_CACHE);
            cache.put(request, networkResponse.clone());
            trimCache(PAGES_CACHE, 35);
          }
          return networkResponse;
        } catch {
          const cachedPage = await caches.match(request);
          if (cachedPage) return cachedPage;
          const cachedOffline = await caches.match(OFFLINE_URL);
          return (
            cachedOffline ||
            new Response("You are currently offline.", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        }
      })()
    );
    return;
  }

  // 3. Immutable Next.js build static chunks (production only, never cache dev chunks on localhost)
  if (url.pathname.startsWith("/_next/static/") && !IS_LOCALHOST) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok && response.type === "basic") {
          const cache = await caches.open(STATIC_CACHE);
          cache.put(request, response.clone());
        }
        return response;
      })()
    );
    return;
  }

  // 4. Icons, fonts, and local images: Stale-While-Revalidate
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/images/") ||
    request.destination === "font"
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(MEDIA_CACHE);
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && res.ok && res.type === "basic") {
              cache.put(request, res.clone());
              trimCache(MEDIA_CACHE, 60);
            }
            return res;
          })
          .catch(() => cached);

        return cached || (await networkPromise) || Response.error();
      })()
    );
  }
});
