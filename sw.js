const VERSION='avalon-realm-1.1.11'
const CORE=['portraits.js','portraits.css','./','atlas-data.js','atlas.js','atlas.css','media/parchment-phone.webp','media/castle.webp','watch.html','watch-enhance.js','guest.js','sounds.js','legacy-codec.js','cloud.js','pack.js','assets.json','realm.css','settings.js','council.js','realm.js','extras.js','record-editor.js','revisions.js','ledger.js','print.js','night337.js','release.js','table.js','rounds.js','Player-Intelligence/archives.js','Player-Intelligence/bridge.js','Player-Intelligence/live.js','Player-Intelligence/ui.css','festival.js','app.js','qrcode.js','app.webmanifest','media/icon-192.png','media/shift.webp','media/cups.webp','media/deck-hd.webp','media/deck-back.webp','media/deck-swap.webp','media/lake.webp','media/sword.webp','media/herald.webp','media/heraldry.webp','media/classic-clean.webp']

CORE.push('hand.html','hands.css','hand-link.js','hand-desk.js','voice.js','phone.js')
let progress={version:VERSION.slice('avalon-realm-'.length),percent:0,notes:'新增线下同桌和线上房间。队长用手机组队，玩家各自表决，圆桌自动推进。'}
self.addEventListener('message',e=>{if(e.data==='status')e.source?.postMessage({realmUpdate:progress})})
async function announce(percent){
 progress={...progress,percent}
 for(const client of await self.clients.matchAll({includeUncontrolled:true}))if(client.url.startsWith(self.registration.scope))client.postMessage({realmUpdate:progress})
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(VERSION),scope=self.registration.scope
 const key=f=>new URL(f,scope).href
 const oldName=(await caches.keys()).reverse().find(k=>k.startsWith('avalon-realm-')&&k!==VERSION)
 const old=oldName&&await caches.open(oldName)
 const available=new Set(old?(await old.keys()).map(r=>r.url):[])
 const res=await fetch(key('assets.json'),{cache:'no-store'})
 const manifest=await res.clone().json()
 if(!res.ok||manifest.version!==progress.version)throw Error('version mismatch')
 await c.put(key('assets.json'),res)
 const tasks=manifest.files.filter(f=>CORE.includes(f.url)||available.has(key(f.url)))
 const prior=old&&await old.match(key('assets.json'))
 if(prior){
  const hashes=new Map((await prior.json()).files.map(f=>[f.url,f.hash]))
  progress.bytes=tasks.reduce((n,f)=>n+(available.has(key(f.url))&&hashes.get(f.url)===f.hash?0:f.bytes),0)
 }
 const home=await fetch(key('./'),{cache:'reload'})
 if(!home.ok)throw Error('home')
 await c.put(key('./'),home)
 const valid=async(r,f)=>r&&r.ok&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')===f.hash
 let done=0,index=0
 async function worker(){
  while(index<tasks.length){
   const f=tasks[index++],url=key(f.url)
   let hit=available.has(url)?await old.match(url):null
   if(!await valid(hit,f)){
    hit=await fetch(url,{cache:'reload'})
    if(!await valid(hit,f))throw Error(f.url)
   }
   await c.put(url,hit)
   const pct=Math.floor(++done/tasks.length*99)
   if(pct>=progress.percent+4)await announce(pct)
  }
 }
 await Promise.all(Array.from({length:5},worker))
 await announce(100)
})()))
self.addEventListener('message',event=>{if(event.data==='activate')self.skipWaiting()})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('avalon-realm-')&&k!==VERSION)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url),scope=self.registration.scope
 if(req.method!=='GET'||!req.url.startsWith(scope)||/\/(room\/|tables$)/.test(url.pathname))return
 const key=req.mode==='navigate'?url.pathname.endsWith('/hand.html')?scope+'hand.html':url.pathname.endsWith('/watch.html')?scope+'watch.html':scope:req.url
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
