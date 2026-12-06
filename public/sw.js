/* Prompt Vault SW — icons only. Never cache HTML/auth (breaks classroom sessions). */
const CACHE = "prompt-vault-shell-v14";
const PRECACHE = [
  "/icons/icon-192-v2.png",
  "/icons/icon-512-v2.png",
  "/manifest.webmanifest",
];

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Let the network handle pages, APIs, auth, RSC — cookies stay correct.
  if (
    req.mode === "navigate" ||
    url.pathname.startsWith("/api") ||
    url.pathname.startsWith("/auth") ||
    url.pathname.startsWith("/login") ||
    url.pathname.startsWith("/_next") ||
    url.searchParams.has("_rsc")
  ) {
    return;
  }

  // Cache only static icons / manifest.
  if (
    !url.pathname.startsWith("/icons/") &&
    url.pathname !== "/manifest.webmanifest"
  ) {
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) void cache.put(req, res.clone());
      return res;
    }),
  );
});
