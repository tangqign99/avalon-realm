async function loadPackIndex(){
 const cache=await caches.open('avalon-realm-'+VERSION)
 const response=await cache.match('assets.json')||await fetch('assets.json',{cache:'no-store'})
 const pack=await response.json()
 if(pack.version!==VERSION)throw Error('请刷新并更新应用版本')
 let size=0
 for(const f of pack.files){f.start=size;size+=f.bytes}
 return {cache,files:pack.files,size}
}
async function packStatus(out){
 try{
  const {cache,files,size}=await loadPackIndex()
  const keys=new Set((await cache.keys()).map(r=>r.url))
  const have=files.filter(f=>keys.has(new URL(f.url,location.href).href))
  const n=have.reduce((sum,f)=>sum+f.bytes,0)
  out.textContent=(have.length===files.length&&keys.has(new URL('./',location.href).href)?'已缓存全部资源':'待补齐')+' · '+have.length+' / '+files.length+' 件 · '+(n/1e6).toFixed(1)+' / '+(size/1e6).toFixed(1)+' MB'
 }catch{out.textContent='请联网打开一次，启用离线功能'}
}
async function packValid(f,data){
 if(data.byteLength!==f.bytes)return false
 const hash=await crypto.subtle.digest('SHA-256',data)
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===f.hash
}
async function prepareHost(mode,file){
 if(document.querySelector('dialog[open][data-pack]'))return
 const d=document.createElement('dialog')
 d.dataset.pack='';d.className='releasePanel'
 d.innerHTML='<h2>'+({file:'导入完整离线包',online:'补齐离线资源',check:'校验离线资源'})[mode]+'</h2><p aria-live="polite">正在启动离线服务，请保持页面开启…</p><progress style="width:100%;accent-color:#a56a31"></progress><p><button hidden>在线修复</button> <button>取消</button></p>'
 const [retry,close]=d.querySelectorAll('button'),info=d.querySelector('p'),bar=d.querySelector('progress')
 document.body.append(d);d.showModal()
 const again=document.createElement('button')
 again.hidden=true;close.before(again)
 again.onclick=()=>{d.close();prepareHost(mode,file)}
 const controller=new AbortController()
 d.onclose=()=>{controller.abort();d.remove()}
 close.onclick=()=>d.close()
 retry.onclick=()=>{d.close();prepareHost('online')}
 try{
  if(mode!=='check')navigator.storage?.persist?.().catch(()=>{})
  if(file)info.textContent='已选择 '+file.name+'，正在等待离线服务…'
  let timer,notice=setTimeout(()=>{info.textContent='首次启动正在联网准备基础资源，请保持页面开启，无需重复点击。'},5000)
  try{
   await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('离线服务未就绪。请确认网络可用后点重试，无需重新选文件。')),90000)
    controller.signal.onabort=()=>reject(Error('已取消'))
   })])
  }finally{clearTimeout(timer);clearTimeout(notice)}
  if(!d.open)return
  info.textContent='正在检查资源清单…'
  const {cache,files,size}=await loadPackIndex()
  // 1.0.10 has the same file order. Never replace current scripts with older ones.
  const oldLengths=file?.size===42732177?{'realm.js':11449,'pack.js':3967,'release.js':10241}:{'realm.js':11449,'pack.js':6175,'release.js':10702}
  if(file?.size===42735221)Object.assign(oldLengths,{'realm.js':11713,'pack.js':6286})
  oldLengths['Player-Intelligence/live.js']=24034
  if(file?.size===42735447)Object.assign(oldLengths,{'realm.js':11713,'pack.js':6432,'Player-Intelligence/live.js':24114})
  oldLengths['realm.css']=104194
  if(file?.size===42738952)Object.assign(oldLengths,{'realm.js':11713,'pack.js':6564,'release.js':14075,'Player-Intelligence/live.js':24114})
  Object.assign(oldLengths,{'watch.html':1190,'guest.js':1679})
  if(file?.size===42741790)Object.assign(oldLengths,{'realm.js':11713,'pack.js':6748,'release.js':14484,'Player-Intelligence/live.js':24114,'realm.css':106439})
  Object.assign(oldLengths,{'night337.js':81151,'sounds.js':48615,'extras.js':14893})
  if(file?.size===42758782)Object.assign(oldLengths,{"watch.html":17630,"guest.js":1997,"pack.js":6982,"sounds.js":48615,"realm.css":106439,"realm.js":11713,"extras.js":14893,"night337.js":81151,"release.js":14484,"Player-Intelligence/live.js":24114})
  oldLengths['council.js']=7116
  if(file?.size===42759713)Object.assign(oldLengths,{"watch.html":17630,"guest.js":1997,"pack.js":7329,"sounds.js":48622,"realm.css":106880,"council.js":7116,"realm.js":11713,"extras.js":15049,"night337.js":81131,"release.js":14484,"Player-Intelligence/live.js":24114})
  if(file?.size===42765144)Object.assign(oldLengths,{"watch.html":20155,"guest.js":1997,"pack.js":7640,"sounds.js":48622,"realm.css":107866,"council.js":7190,"realm.js":13226,"extras.js":15071,"night337.js":81131,"release.js":14484,"Player-Intelligence/live.js":24114})
  if(file?.size===42765409)Object.assign(oldLengths,{"watch.html":20155,"guest.js":1997,"pack.js":7919,"sounds.js":48622,"realm.css":107866,"council.js":7190,"realm.js":13226,"extras.js":15057,"night337.js":81131,"release.js":14484,"Player-Intelligence/live.js":24114})
  if(file?.size===42767391)Object.assign(oldLengths,{"watch.html":20155,"guest.js":1997,"pack.js":8198,"sounds.js":48622,"realm.css":107866,"council.js":7190,"realm.js":13226,"extras.js":15057,"night337.js":81131,"release.js":14484,"Player-Intelligence/live.js":25817})
  oldLengths['festival.js']=9513
  if(file?.size===42768132)Object.assign(oldLengths,{"watch.html":20155,"guest.js":1997,"pack.js":8477,"sounds.js":48622,"realm.css":107866,"council.js":7190,"realm.js":13226,"extras.js":15057,"night337.js":81131,"release.js":14484,"festival.js":9513,"Player-Intelligence/live.js":26279})
  oldLengths['Player-Intelligence/ui.css']=9590
  if(file?.size===42769599)Object.assign(oldLengths,{"watch.html":20155,"guest.js":1997,"pack.js":8808,"sounds.js":48622,"realm.css":107866,"council.js":7190,"realm.js":13226,"extras.js":15057,"night337.js":81131,"release.js":14484,"festival.js":9812,"Player-Intelligence/live.js":27116,"Player-Intelligence/ui.css":9590})
  oldLengths['Player-Intelligence/bridge.js']=8900
  if(file?.size===42772259)Object.assign(oldLengths,{"watch.html":20155,"guest.js":1997,"pack.js":9188,"sounds.js":48622,"realm.css":107866,"council.js":7190,"realm.js":13226,"extras.js":15057,"night337.js":81131,"release.js":14484,"festival.js":9925,"Player-Intelligence/bridge.js":8900,"Player-Intelligence/live.js":27360,"Player-Intelligence/ui.css":11513})
  const previous=[42772259,42769599,42768132,42767391,42765409,42765144,42759713,42758782,42741790,42732177,42734846,42735221,42735447,42738952].includes(file?.size)&&VERSION==='1.0.24'
  if(previous){
   let offset=0
   for(const f of files){f.start=offset;offset+=oldLengths[f.url]??f.bytes}
   if(offset!==file.size)throw Error('资源清单已变化，请使用当前版本的离线包')
  }
  if(file&&!previous&&file.size!==size){
   again.textContent='重新选文件';again.onclick=()=>{d.close();releasePanel()}
   throw Error('文件不匹配。所选 '+file.name+'（'+file.size.toLocaleString()+' 字节），本版需要 Avalon-'+VERSION+'.avalon（'+size.toLocaleString()+' 字节）。请确认版本及下载是否完整。')
  }
  let source
  if(file){
   info.textContent='正在读取 '+file.name+' · '+(file.size/1e6).toFixed(1)+' MB'
   try{source=new Uint8Array(await file.arrayBuffer())}
   catch{throw Error('文件读取失败。请先在“文件”中下载到本机，再重试。')}
  }
  if(!await cache.match('./'))throw Error('首页缓存缺失，请联网重新打开应用')
  const mime={js:'text/javascript',css:'text/css',webmanifest:'application/manifest+json',html:'text/html;charset=utf-8',mp3:'audio/mpeg',wav:'audio/wav',jpg:'image/jpeg',png:'image/png',webp:'image/webp'}
  let reason="",i=0,done=0,bytes=0,failed=0,repaired=0
  bar.max=size
  async function work(){
   while(i<files.length&&d.open){
    const f=files[i++]
    try{
     const hit=await cache.match(f.url)
     if(!hit||!await packValid(f,await hit.arrayBuffer())){
      if(mode==='check')throw Error()
      let data
      if(previous&&oldLengths[f.url])throw Error('新版基础文件缺失，请点在线修复')
      if(file)data=source.subarray(f.start,f.start+f.bytes)
      else{
       const res=await fetch(f.url+'?offline='+VERSION,{signal:controller.signal,cache:'no-store'})
       if(!res.ok)throw Error('下载失败 HTTP '+res.status)
       data=await res.arrayBuffer()
      }
      if(!await packValid(f,data))throw Error('内容校验未通过')
      if(!d.open)return
      await cache.put(f.url,new Response(data,{headers:{'Content-Type':mime[f.url.split('.').pop()]||'application/octet-stream'}}))
      repaired++
     }
     done++
    }catch(e){
     failed++
     reason ||= e.name==='QuotaExceededError'?'本机存储空间不足，请释放空间后重试':mode==='check'?'缓存缺失或损坏':e instanceof TypeError&&!file?'网络或缓存写入异常':e.message
    }
    bar.value=bytes+=f.bytes
    info.textContent=Math.floor(bytes/size*100)+'% · 校验通过 '+done+' / '+files.length+' 件 · '+(bytes/1e6).toFixed(1)+' MB · 已补齐 '+repaired+' 件'
   }
  }
  await Promise.all(Array.from({length:file?3:5},work))
  if(!d.open)return
  if(failed){retry.hidden=false;throw Error(reason+'。通过 '+done+' 项，剩余 '+failed+' 项。已成功的资源会保留。')}
  info.textContent='离线已就绪 · '+done+' 件 · '+(size/1e6).toFixed(1)+' MB · 本次补齐 '+repaired+' 件'
  close.textContent='完成'
 }catch(e){
  info.textContent='尚未完成 · '+e.message
  again.textContent ||= '重试'
  again.hidden=false;close.textContent='关闭';bar.hidden=true
 }
}