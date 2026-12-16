const VERSION='avalon-realm-1.0.1'
const CORE=['./','sounds.js','legacy-codec.js','cloud.js','pack.js','assets.json','realm.css','settings.js','council.js','realm.js','extras.js','ledger.js','print.js','night337.js','release.js','table.js','rounds.js','Player-Intelligence/bridge.js','festival.js','app.js','qrcode.js','app.webmanifest','media/icon-192.png','media/shift.webp','media/cups.webp','media/deck-hd.webp','media/lake.webp','media/sword.webp','media/herald.webp','media/heraldry.webp','media/classic-clean.webp']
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
 if(req.method!=='GET'||!req.url.startsWith(scope)||/\/(room\/|tables$)/.test(url.pathname))return
 const key=req.mode==='navigate'?url.pathname.endsWith('/watch.html')?scope+'watch.html':scope:req.url
 event.respondWith((async()=>{
  const c=await caches.open(VERSION),hit=await c.match(key)
  if(hit&&req.headers.has('range')){
    const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range'))
    if(!m)return fetch(req)
    const b=await hit.blob(),start=+m[1],end=m[2]?Math.min(+m[2],b.size-1):b.size-1
    if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+b.size}})
    return new Response(b.slice(start,end+1),{status:206,headers:{'Content-Type':b.type,'Content-Range':'bytes '+start+'-'+end+'/'+b.size,'Content-Length':end-start+1,'Accept-Ranges':'bytes'}})
  }
  if(hit)return hit
  const res=await fetch(req)
  if(res.status===200&&req.mode!=='navigate'&&/\.(webp|jpg|png|css|js|mp3|wav)$/.test(url.pathname))await c.put(key,res.clone()).catch(()=>{})
  return res
 })())
})