const VERSION='avalon-realm-1.0.13'
const CORE=['./','sounds.js','legacy-codec.js','cloud.js','pack.js','assets.json','realm.css','settings.js','council.js','realm.js','extras.js','record-editor.js','revisions.js','ledger.js','print.js','night337.js','release.js','table.js','rounds.js','Player-Intelligence/bridge.js','Player-Intelligence/live.js','festival.js','app.js','qrcode.js','app.webmanifest','media/icon-192.png','media/shift.webp','media/cups.webp','media/deck-hd.webp','media/lake.webp','media/sword.webp','media/herald.webp','media/heraldry.webp','media/classic-clean.webp']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(VERSION)
 await c.addAll(CORE.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))
 // Carry forward verified resources, including older installations without hashes.
 const manifest=await (await c.match(new URL('assets.json',self.registration.scope))).json()
 for(const old of (await caches.keys()).filter(k=>k.startsWith('avalon-realm-')&&k!==VERSION)){
  const before=await caches.open(old)
  const available=new Set((await before.keys()).map(r=>r.url))
  for(const f of manifest.files){
   const url=new URL(f.url,self.registration.scope).href
   if(!available.has(url)||CORE.includes(f.url)||await c.match(url))continue
   const hit=await before.match(url)
   if(!hit)continue
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await hit.clone().arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
   if(hash===f.hash)await c.put(url,hit)
  }
 }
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
  if(!url.searchParams.has('offline')&&res.status===200&&req.mode!=='navigate'&&/\.(webp|jpg|png|css|js|mp3|wav)$/.test(url.pathname))await c.put(key,res.clone()).catch(()=>{})
  return res
 })())
})