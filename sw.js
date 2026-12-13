const CACHE = 'ifsp-offline-v2';
const scope = self.registration.scope;
const assets = ['./','index.html','app.js?v=5','style.css?v=5','cards.json','manifest.webmanifest'].map(p=>new URL(p,scope).href);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(k=>k.startsWith('ifsp-offline-')&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(scope)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const key=req.mode==='navigate'?new URL('index.html',scope).href:req.url;
    // Serve the complete installed shell offline; refresh the card bank when online.
    const cached=await cache.match(key);
    if (req.url === new URL('cards.json',scope).href && cached) {
      try {
        const response = await fetch(req, {cache:'no-cache', signal:AbortSignal.timeout(1800)});
        if(response.ok) { await cache.put(key,response.clone()); return response; }
      } catch {}
    }
    if(cached) {
      return cached;
    }
    try {
      const response=await fetch(req);
      if(response.ok) await cache.put(key,response.clone());
      return response;
    } catch(error) {
      return Response.error();
    }
  })());
});
