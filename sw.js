const CACHE='gemba-zf3-3.1-1';
const ASSETS=['./','./index.html','./styles.css','./app.js','./core.js','./sync.js','./firebase-config.js','./extras.js','./central.js','./qr.svg','./manifest.webmanifest','./icon.svg'];
const urls=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('gemba-zf3-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
 if(req.mode==='navigate'&&req.url.startsWith(self.registration.scope)){event.respondWith(fetch(req).catch(()=>caches.match('./index.html')));return}
 // Only the application shell is cached. Never cache Firebase or account responses.
 if(urls.has(req.url))event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});
