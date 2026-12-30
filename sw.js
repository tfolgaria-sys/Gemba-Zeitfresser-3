const CACHE='gemba-zf3-3.1-2';
const ASSETS=['./','./index.html','./styles.css?v=3.1.1','./app.js?v=3.1.1','./core.js?v=3.1.1','./sync.js?v=3.1.1','./firebase-config.js?v=3.1.1','./extras.js?v=3.1.1','./central.js?v=3.1.1','./qr.svg','./manifest.webmanifest','./icon.svg'];
const urls=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(p=>new Request(p,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('gemba-zf3-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
 if(req.mode==='navigate'&&req.url.startsWith(self.registration.scope)){event.respondWith(fetch(req).catch(()=>caches.match('./index.html')));return}
 // Only the application shell is cached. Never cache Firebase or account responses.
 if(urls.has(req.url))event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});
