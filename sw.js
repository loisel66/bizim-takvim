const C='biz-v3', SHELL=['icon-192.png','icon-512.png','apple-touch-icon.png','cover.jpg'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||e.request.mode==='navigate') return;
  e.respondWith(caches.match(e.request).then(m=>m||fetch(e.request)));
});
