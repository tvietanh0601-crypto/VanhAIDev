/* Vanh AI Dev Service Worker — scoped to /VanhAIDev/ */
'use strict';

const CACHE_VERSION = 'vanh-ai-2026-12-28-2';
const STATIC_CACHE = `vanh-static-${CACHE_VERSION}`;
const HTML_CACHE = `vanh-html-${CACHE_VERSION}`;
const APP_BASE = new URL('/VanhAIDev/', self.location.origin);
const CORE_ASSETS = [new URL('./', APP_BASE).href, new URL('index.html', APP_BASE).href];
const OWNED_CACHE_PREFIX = 'vanh-';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(STATIC_CACHE);
    // Install should not fail solely because one optional shell URL is unavailable.
    await Promise.all(CORE_ASSETS.map(async url => {
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (response.ok) await cache.put(url, response);
      } catch (error) { console.warn('[Vanh SW] Core asset unavailable:', url, error); }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = new Set([STATIC_CACHE, HTML_CACHE]);
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(OWNED_CACHE_PREFIX) && !keep.has(key))
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isSameOrigin(request) {
  try { return new URL(request.url).origin === self.location.origin; }
  catch (_) { return false; }
}
function isHtmlNavigation(request) {
  return request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');
}
function isSensitiveOrDynamic(url) {
  return /\/auth\/v1\//i.test(url.pathname) || /\/rest\/v1\//i.test(url.pathname) ||
    /\/storage\/v1\//i.test(url.pathname) || /\.workers\.dev$/i.test(url.hostname) ||
    /supabase\.co$/i.test(url.hostname) || /\/functions\/v1\//i.test(url.pathname);
}
function isStaticAsset(url) {
  return /\.(?:css|js|mjs|png|jpe?g|webp|svg|ico|woff2?|ttf)$/i.test(url.pathname);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !isSameOrigin(request)) return;
  const url = new URL(request.url);
  if (isSensitiveOrDynamic(url)) return;

  if (isHtmlNavigation(request)) {
    event.respondWith((async () => {
      const cache = await caches.open(HTML_CACHE);
      try {
        // Network-first: never replace a GitHub Pages 404 response with index.html;
        // the dedicated 404 page captures the slug and routes back to the app.
        const response = await fetch(new Request(request, { cache: 'no-store' }));
        if (response && response.ok) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;
        const shell = await caches.match(new URL('index.html', APP_BASE).href);
        return shell || new Response('Vanh AI Dev đang ngoại tuyến. Hãy kết nối mạng rồi tải lại trang.', {
          status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(STATIC_CACHE);
      try {
        const response = await fetch(new Request(request, { cache: 'no-cache' }));
        if (response && response.ok) await cache.put(request, response.clone());
        return response;
      } catch (_) {
        return await cache.match(request) || Response.error();
      }
    })());
  }
});
