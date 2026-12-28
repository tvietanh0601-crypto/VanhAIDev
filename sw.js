const VERSION="vanh-ai-2026-12-28-2";
const STATIC_CACHE=`vanh-static-${VERSION}`;
const HTML_CACHE=`vanh-html-${VERSION}`;
const OWNED_PREFIX="vanh-";
self.addEventListener("install",e=>e.waitUntil((async()=>{await caches.open(STATIC_CACHE);await self.skipWaiting()})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith(OWNED_PREFIX)&&k!==STATIC_CACHE&&k!==HTML_CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
const sameOrigin=u=>u.origin===self.location.origin;
const htmlRequest=r=>r.mode==="navigate"||(r.headers.get("accept")||"").includes("text/html");
const bypass=(u,r)=>r.method!=="GET"||/\/(auth|rest|storage|functions|realtime)\//i.test(u.pathname)||/\/(sw|service-worker)\.js$/i.test(u.pathname);
self.addEventListener("fetch",e=>{
 const r=e.request,u=new URL(r.url);if(!sameOrigin(u)||bypass(u,r))return;
 if(htmlRequest(r)){
  e.respondWith((async()=>{const c=await caches.open(HTML_CACHE);try{
   const n=await fetch(new Request(r,{cache:"no-store"}));if(n.ok&&n.type!=="opaque")await c.put(r,n.clone());return n;
  }catch(_){return await c.match(r)||await c.match(new URL("./",self.registration.scope).href)||Response.error()}})());return;
 }
 e.respondWith((async()=>{const c=await caches.open(STATIC_CACHE);try{
  const n=await fetch(r,{cache:"no-store"});if(n.ok&&n.type!=="opaque")await c.put(r,n.clone());return n;
 }catch(_){return await c.match(r)||Response.error()}})());
});
