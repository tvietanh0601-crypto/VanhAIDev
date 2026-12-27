const CACHE_VERSION = "vanh-ai-v2026-12-27-1";
const STATIC_CACHE = `static-${CACHE_VERSION}`;
const HTML_CACHE = `html-${CACHE_VERSION}`;

// Chỉ đưa các file cốt lõi thực sự tồn tại trên GitHub Pages (/VanhAIDev/)
const CORE_ASSETS = [
  "./",
  "./index.html"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(CORE_ASSETS))
  );
  // Kích hoạt SW mới ngay khi tải xong, không chờ đóng hết tab cũ
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const validCaches = new Set([STATIC_CACHE, HTML_CACHE]);

      await Promise.all(
        keys
          .filter((key) => !validCaches.has(key))
          .map((key) => caches.delete(key))
      );

      // Chiếm quyền điều khiển các tab đang mở ngay lập tức
      await self.clients.claim();
    })()
  );
});

function isHtmlRequest(request) {
  return (
    request.mode === "navigate" ||
    (request.method === "GET" &&
      (request.headers.get("accept") || "").includes("text/html"))
  );
}

function isSameOrigin(request) {
  return new URL(request.url).origin === self.location.origin;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !isSameOrigin(request)) return;

  // 1. HTML / điều hướng: luôn ưu tiên mạng (network-first)
  if (isHtmlRequest(request)) {
    event.respondWith(
      (async () => {
        const htmlCache = await caches.open(HTML_CACHE);
        try {
          const networkResponse = await fetch(
            new Request(request, { cache: "no-store" })
          );
          if (networkResponse && networkResponse.ok) {
            htmlCache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cached = await htmlCache.match(request);
          return cached || (await caches.match("./index.html")) || Response.error();
        }
      })()
    );
    return;
  }

  // 2. Tài nguyên tĩnh cùng origin: stale-while-revalidate
  event.respondWith(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      const cached = await staticCache.match(request);

      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            staticCache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => null);

      return cached || (await networkPromise) || Response.error();
    })()
  );
});
