/* Bizim Takvim — telefonda saklama + otomatik güncelleme */
const C='biz-v5';
const SCOPE=self.registration.scope;
const PAGE=SCOPE; // ./
const SHELL=['manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
const FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];
const M='biz-media'; // fotoğraf ve sesler: adları hiç değişmez, bir kez indirilir
const MEDIA='https://kozrpvhwciqlznewzsjt.supabase.co/storage/v1/object/public/media/';

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(async c=>{
    try{ const r=await fetch(PAGE,{cache:'no-cache'}); if(r.ok) await c.put(PAGE,r); }catch(x){}
    await Promise.all(SHELL.map(u=>fetch(u,{cache:'no-cache'}).then(r=>r.ok&&c.put(u,r)).catch(()=>{})));
  }).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==M).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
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
  if(u.href.startsWith(MEDIA)&&!req.headers.has('range')){ e.respondWith(media(e,req)); return; }
  const same=u.href.startsWith(SCOPE), font=FONT_HOSTS.includes(u.hostname);
  if(!same&&!font) return;
  e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match(req);
    const net=fetch(req).then(r=>{ if(r&&(r.ok||r.type==='opaque')) c.put(req,r.clone()); return r; });
    if(hit){ e.waitUntil(net.catch(()=>{})); return hit; }
    return net;
  }));
});

async function media(e,req){
  const c=await caches.open(M); const key=req.url;
  const hit=await c.match(key); if(hit) return hit;
  let r; try{ r=await fetch(key,{mode:'cors',credentials:'omit'}); }catch(x){ return fetch(req); }
  if(r&&r.ok){ const copy=r.clone(); e.waitUntil(c.put(key,copy).then(trim).catch(()=>{})); }
  return r;
}
async function trim(){ const c=await caches.open(M); const k=await c.keys(); if(k.length>150) await Promise.all(k.slice(0,k.length-150).map(x=>c.delete(x))); }

/* ---- telefon bildirimleri ---- */
self.addEventListener('push',e=>{
  let d={};
  try{ d=e.data?e.data.json():{}; }catch(x){ d={title:'Bizim Takvim',body:e.data?e.data.text():''}; }
  const opt={body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',data:{url:SCOPE},vibrate:[80,40,80]};
  if(d.tag){ opt.tag=d.tag; opt.renotify=true; }
  e.waitUntil((async()=>{
    // uygulama açık olsa da kapalı olsa da üstten bildirim göster
    await self.registration.showNotification(d.title||'Bizim Takvim',opt);
    const cs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    cs.forEach(c=>c.postMessage({type:'biz-push',title:d.title,body:d.body}));
    try{ if(self.navigator&&self.navigator.setAppBadge){ const n=(await self.registration.getNotifications()).length; await self.navigator.setAppBadge(n||1); } }catch(x){}
  })());
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  try{ self.navigator&&self.navigator.clearAppBadge&&self.navigator.clearAppBadge(); }catch(x){}
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){ if(c.url.startsWith(SCOPE)&&'focus' in c) return c.focus(); }
    return self.clients.openWindow(SCOPE);
  }));
});
