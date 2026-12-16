async function prepareHost(start){
 const enter=()=>{if(start)show('home')}
 if(!window.isSecureContext||!navigator.serviceWorker||!window.caches||location.protocol==='file:'){
  if(!start)tablePrompt('请用 HTTPS 在线版下载离线资源')
  return enter()
 }
 const key='pack-'+VERSION
 try{if(start&&store[key]==='ok'&&await caches.has('avalon-realm-'+VERSION))return enter()}catch{return enter()}
 const d=document.createElement('dialog')
 d.className='releasePanel'
 d.innerHTML='<h2>记录人 · 离线资源</h2><p>正在检查本机缓存…</p><progress style="width:100%;accent-color:#a56a31"></progress><p><button hidden>继续下载</button> <button>'+(start?'跳过，在线开局':'关闭')+'</button></p>'
 const [retry,skip]=d.querySelectorAll('button'),info=d.querySelector('p'),bar=d.querySelector('progress')
 document.body.append(d);d.showModal()
 const controller=new AbortController()
 d.onclose=()=>{controller.abort();d.remove();enter()}
 skip.onclick=()=>d.close()
 async function run(){
  retry.hidden=true
  try{
   const pack=await (await fetch('assets.json',{signal:controller.signal})).json()
   if(pack.version!==VERSION)throw Error('版本更新中，请刷新')
   const cache=await caches.open('avalon-realm-'+VERSION)
   let i=0,done=0,bytes=0,failed=0
   bar.max=pack.files.reduce((s,f)=>s+f.bytes,0)
   async function work(){
    while(i<pack.files.length&&d.open){
     const f=pack.files[i++]
     try{
      if(!await cache.match(f.url)){
       const resp=await fetch(f.url,{signal:controller.signal,cache:'reload'})
       if(resp.status!==200)throw Error()
       await cache.put(f.url,resp)
      }
      bar.value=bytes+=f.bytes
      info.textContent=Math.floor(bytes/bar.max*100)+'% · '+(++done)+' / '+pack.files.length+' 件 · '+(bytes/1e6).toFixed(1)+' / '+(bar.max/1e6).toFixed(1)+' MB'
     }catch{failed++}
    }
   }
   await Promise.all(Array.from({length:5},work))
   if(!d.open)return
   if(failed)throw Error(failed+' 件未下载，请检查网络和存储空间')
   await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('离线服务未启动，请刷新')),10000))])
   store[key]='ok'
   if(start)d.close();else info.textContent='已就绪 · '+done+' 件 · '+(bytes/1e6).toFixed(1)+' MB'
  }catch(e){info.textContent=e.message+' · 可续传';retry.hidden=false}
 }
 retry.onclick=run;run()
}