const VERSION='avalon-realm-1.0.0-01'
const CORE=['./','realm.css','settings.js','council.js','realm.js','extras.js','ledger.js','print.js','night337.js','release.js','table.js','rounds.js','Player-Intelligence/bridge.js','festival.js','app.js','qrcode.js','app.webmanifest','media/icon-192.png','media/shift.webp','media/cups.webp','media/deck-hd.webp','media/lake.webp','media/sword.webp','media/herald.webp','media/heraldry.webp','media/classic-clean.webp']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(VERSION)
 await c.addAll(CORE.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))
})()))
self.addEventListener('message',event=>{if(event.data==='activate')self.skipWaiting()})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('avalon-realm-')&&k!==VERSION)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url),scope=self.registration.scope
 if(req.method!=='GET'||!req.url.startsWith(scope)||/\/(room\/|tables$)/.test(url.pathname)||req.headers.has('range'))return
 const key=req.mode==='navigate'?scope:req.url
 event.respondWith((async()=>{
  const c=await caches.open(VERSION),hit=await c.match(key)
  if(hit)return hit
  const res=await fetch(req)
  if(res.ok&&req.mode!=='navigate'&&/\.(webp|jpg|png|css|js|mp3|wav)$/.test(url.pathname))await c.put(key,res.clone()).catch(()=>{})
  return res
 })())
})