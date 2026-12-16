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
 const d=document.createElement('dialog')
 d.className='releasePanel'
 d.innerHTML='<h2>'+({file:'导入完整离线包',online:'补齐离线资源',check:'校验离线资源'})[mode]+'</h2><p aria-live="polite">正在检查本机缓存…</p><progress style="width:100%;accent-color:#a56a31"></progress><p><button hidden>在线修复</button> <button>取消</button></p>'
 const [retry,close]=d.querySelectorAll('button'),info=d.querySelector('p'),bar=d.querySelector('progress')
 document.body.append(d);d.showModal()
 const controller=new AbortController()
 d.onclose=()=>{controller.abort();d.remove()}
 close.onclick=()=>d.close()
 retry.onclick=()=>{d.close();prepareHost('online')}
 try{
  if(mode!=='check')navigator.storage?.persist?.().catch(()=>{})
  await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('请联网刷新，等待离线服务启用')),12000))])
  const {cache,files,size}=await loadPackIndex()
  if(file&&file.size!==size)throw Error('文件大小不符，请使用 Avalon-'+VERSION+'.avalon')
  if(!await cache.match('./'))throw Error('首页缓存缺失，请联网重新打开应用')
  const mime={js:'text/javascript',css:'text/css',webmanifest:'application/manifest+json',html:'text/html;charset=utf-8',mp3:'audio/mpeg',wav:'audio/wav',jpg:'image/jpeg',png:'image/png',webp:'image/webp'}
  let i=0,done=0,bytes=0,failed=0,repaired=0
  bar.max=size
  async function work(){
   while(i<files.length&&d.open){
    const f=files[i++]
    try{
     const hit=await cache.match(f.url)
     if(!hit||!await packValid(f,await hit.arrayBuffer())){
      if(mode==='check')throw Error()
      let data
      if(file)data=await file.slice(f.start,f.start+f.bytes).arrayBuffer()
      else{
       const res=await fetch(f.url+'?offline='+VERSION,{signal:controller.signal,cache:'no-store'})
       if(!res.ok)throw Error()
       data=await res.arrayBuffer()
      }
      if(!await packValid(f,data))throw Error()
      if(!d.open)return
      await cache.put(f.url,new Response(data,{headers:{'Content-Type':mime[f.url.split('.').pop()]||'application/octet-stream'}}))
      repaired++
     }
     done++
    }catch{failed++}
    bar.value=bytes+=f.bytes
    info.textContent=Math.floor(bytes/size*100)+'% · 已校验 '+done+' / '+files.length+' 件 · '+(bytes/1e6).toFixed(1)+' MB'
   }
  }
  await Promise.all(Array.from({length:file?3:5},work))
  if(failed){retry.hidden=false;throw Error(failed+' 件缺失或校验失败，请检查空间后重新导入或在线修复')}
  info.textContent='离线已就绪 · '+done+' 件 · '+(size/1e6).toFixed(1)+' MB · 本次补齐 '+repaired+' 件'
 }catch(e){info.textContent=e.message}
 close.textContent='完成'
}