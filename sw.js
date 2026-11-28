/* Bizim Takvim — telefonda saklama + otomatik güncelleme */
const C='biz-v5';
const SCOPE=self.registration.scope;
const PAGE=SCOPE; // ./
const SHELL=['manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
const FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(async c=>{
    try{ const r=await fetch(PAGE,{cache:'no-cache'}); if(r.ok) await c.put(PAGE,r); }catch(x){}
    await Promise.all(SHELL.map(u=>fetch(u,{cache:'no-cache'}).then(r=>r.ok&&c.put(u,r)).catch(()=>{})));
  }).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
});

async function notify(){ const cs=await self.clients.matchAll({type:'window'}); cs.forEach(c=>c.postMessage({type:'biz-update'})); }

async function page(e){
  const c=await caches.open(C);
  const cached=await c.match(PAGE);
  const net=fetch(PAGE,{cache:'no-cache'}).then(async r=>{
    if(!r.ok) return r;
    const fresh=r.clone();
    if(cached){
      const [a,b]=await Promise.all([cached.clone().text(),fresh.clone().text()]);
      if(a!==b){ await c.put(PAGE,fresh); notify(); }
    } else await c.put(PAGE,fresh);
    return r;
  });
  if(cached){ e.waitUntil(net.catch(()=>{})); return cached; }
  return net;
}

self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const u=new URL(req.url);
  if(req.mode==='navigate'&&u.href.startsWith(SCOPE)){ e.respondWith(page(e)); return; }
  if(u.href.startsWith(SCOPE)&&u.pathname.endsWith('sw.js')) return;
  const same=u.href.startsWith(SCOPE), font=FONT_HOSTS.includes(u.hostname);
  if(!same&&!font) return;
  e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match(req);
    const net=fetch(req).then(r=>{ if(r&&(r.ok||r.type==='opaque')) c.put(req,r.clone()); return r; });
    if(hit){ e.waitUntil(net.catch(()=>{})); return hit; }
    return net;
  }));
});

/* ---- telefon bildirimleri ---- */
self.addEventListener('push',e=>{
  let d={};
  try{ d=e.data?e.data.json():{}; }catch(x){ d={title:'Bizim Takvim',body:e.data?e.data.text():''}; }
  const opt={body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',data:{url:SCOPE},vibrate:[80,40,80]};
  if(d.tag){ opt.tag=d.tag; opt.renotify=true; }
  e.waitUntil(self.registration.showNotification(d.title||'Bizim Takvim',opt));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){ if(c.url.startsWith(SCOPE)&&'focus' in c) return c.focus(); }
    return self.clients.openWindow(SCOPE);
  }));
});
