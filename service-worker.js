/* Vanh AI Dev service worker.
   Chỉ cache vỏ ứng dụng và tài nguyên tĩnh cùng origin.
   Không cache API, đăng nhập, dữ liệu chat hay phản hồi AI. */
const CACHE_NAME = "vanh-ai-dev-shell-v1";
const APP_ROOT = new URL("./", self.registration.scope);
const SHELL_URLS = [
  new URL("./", self.registration.scope).href,
  new URL("./index.html", self.registration.scope).href,
  new URL("./manifest.json", self.registration.scope).href,
  new URL("./styles.css", self.registration.scope).href
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("vanh-ai-dev-shell-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache auth, database, AI, chat, or function endpoints.
  if (/\/(auth|rest|functions|storage|rpc)(\/|$)/i.test(url.pathname)) return;

  // Navigation: network-first, with cached app shell as fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        return (await caches.match(request)) ||
               (await caches.match(new URL("./index.html", self.registration.scope).href)) ||
               Response.error();
      })
    );
    return;
  }

  // Static same-origin files: cache-first, then store successful responses.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
