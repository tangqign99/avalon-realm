// Archive state has its own keys. A stale tab saving a whole game cannot undo a
// newer decision, even offline. Only explicit actions and legacy archives queue writes.
const PlayerArchives=(()=>{
 const prefix='realmPlayerArchive:'
 function read(id){
  const value=store.getItem(prefix+id)
  if(!value)return null
  try{
   const state=JSON.parse(value)
   if(typeof state.archived==='boolean'&&Number.isSafeInteger(state.revision)&&state.revision>=0)return state
  }catch{}
  return null
 }
 const write=(id,value)=>store.setItem(prefix+id,JSON.stringify(value))
 const available=()=>typeof cloudEnabled!=='undefined'&&cloudEnabled
 const frame=()=>document.getElementById('playerFrame')?.contentWindow
 let message='',running,again=false,conflict=false
 function status(){
  if(!available())return '玩家归档仅保存在本机'
  if(!navigator.onLine)return '玩家归档已存本机，联网后同步'
  return message||'玩家归档待同步'
 }
 function tell(text){
  message=text
  frame()?.showArchiveStatus?.()
 }
 function apply(reg){
  const hidden=new Set()
  let changed=false
  for(const p of reg.players){
   if(p.merged_into)continue
   const state=read(p.player_id)
   if(state&&p.archived!==state.archived){p.archived=state.archived;changed=true}
   if(p.archived)hidden.add(p.player_id)
  }
  if(reg.draft?.some(id=>hidden.has(id))){
   reg.draft=reg.draft.filter(id=>!hidden.has(id));changed=true
  }
  return changed
 }
 function init(reg){
  apply(reg)
  queueLegacy(reg)
 }
 function queueLegacy(reg){
  for(const p of reg.players){
   if(p.merged_into||!p.archived||read(p.player_id))continue
   // A full device must still be able to open its previous roster.
   try{write(p.player_id,{archived:true,revision:0,pending:registryId()})}
   catch{message='本机空间不足，归档待同步'}
  }
 }
 function refresh(){
  if(watch||!db.registry)return
  if(!apply(db.registry))return
  // Patch the latest stored copy, never replace a game from another tab.
  const saved=JSON.parse(store.realm||'null')
  if(saved?.registry&&apply(saved.registry)){
   try{store.realm=JSON.stringify(saved)}catch{tell('本机空间不足，归档暂存于同步队列')}
  }
  if(setupState){
   const hidden=new Set(db.registry.players.filter(p=>p.archived&&!p.merged_into).map(p=>regLabel(p)))
   if(setupState.people.some(n=>hidden.has(n))){
    const names=setupState.people.map(n=>hidden.has(n)?'':n)
    setupState.people=fillSeats(names,names.length);swapFrom=-1
   }
   if(!g&&document.getElementById('setupForm'))refreshLobby()
  }
  frame()?.refreshPlayerArchives?.()
 }
 function set(id,archived){
  if(watch||!db.registry.players.some(p=>p.player_id===id&&!p.merged_into))throw Error('未找到独立玩家档案')
  const prior=read(id)
  // If a request is in flight, preserve it until acknowledged. A quick reversal
  // then uses its new revision, including after a lost response and a reload.
  const next=prior?.sent!==undefined?{...prior,archived}:
   {archived,key:prior?.key,revision:prior?.revision||0,pending:registryId()}
  write(id,next)
  conflict=false
  refresh()
  sync()
 }
 // Cloud history contains seat names but not installation-specific player IDs.
 // Use the original name across renames. Duplicate names require the same saved ID.
 async function identities(){
  const names=new Map(),list=[]
  for(const p of db.registry.players){
   if(p.merged_into)continue
   const name=(p.aliases?.find(n=>typeof n==='string'&&n.trim())||p.name).trim().normalize('NFC')
   names.set(name,(names.get(name)||0)+1)
   list.push({id:p.player_id,name})
  }
  return Promise.all(list.map(async({id,name})=>{
   const same=names.get(name)>1
   // Keep a binding that was already synced, even if a namesake joins later.
   const bound=read(id)?.key
   if(bound)return {id,key:bound,same}
   const bytes=new TextEncoder().encode('avalon-realm/player/v1/'+(same?'id/'+id:'name/'+name))
   const hash=await crypto.subtle.digest('SHA-256',bytes)
   return {id,key:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''),same}
  }))
 }
 function validateRow(row,key){
  if(!row||row.player_key!==key||typeof row.archived!=='boolean'||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('归档数据无效')
  return row
 }
 async function reconcile({id,key},remote){
  if(!db.registry.players.some(p=>p.player_id===id&&!p.merged_into))return
  if(remote)validateRow(remote,key)
  const local=read(id)
  if(!local?.pending){
   if(remote&&(!local||remote.revision>local.revision))
    write(id,{key,archived:remote.archived,revision:remote.revision})
   return
  }
  if(!remote&&local.revision>0)throw Error('云端归档版本缺失')
  if(!remote||remote.revision===local.revision){
   local.sent??=local.archived
   local.key=key
   write(id,local)
   const rows=await cloudRpc('set_player_archive',{p_key:key,p_archived:local.sent,p_revision:local.revision})
   remote=validateRow(rows[0],key)
  }
  const current=read(id)
  if(current?.pending!==local.pending)return
  if(current.sent!==undefined&&current.archived!==current.sent&&remote.archived===current.sent){
   write(id,{key,archived:current.archived,revision:remote.revision,pending:registryId()})
   again=true
  }else{
   if(remote.archived!==current.archived)conflict=true
   write(id,{key,archived:remote.archived,revision:remote.revision})
  }
 }
 async function exchange(){
  tell('正在同步玩家归档…')
  try{
   queueLegacy(db.registry)
   const roster=await identities()
   if(db.registry.players.some(p=>!p.merged_into&&p.archived&&!read(p.player_id)))return tell('本机空间不足，归档待同步')
   let incomplete=false
   for(let i=0;i<roster.length;i+=100){
    const group=roster.slice(i,i+100)
    const rows=await cloudRpc('player_archives',{p_keys:group.map(p=>p.key)})
    const byKey=new Map(rows.map(r=>[r.player_key,r]))
    for(const p of group){
     try{await reconcile(p,byKey.get(p.key))}catch{incomplete=true}
    }
   }
   if(incomplete)return tell('部分归档待同步，已保留本机记录')
   tell(conflict?'另一台设备已更新归档，已采用服务器记录':
    roster.some(p=>p.same)?'归档已同步 · 同名档案按玩家 ID 匹配':'玩家归档已同步')
  }catch(e){
   tell(e.message==='服务未就绪 404'?'归档已存本机，服务器尚未开通同步':'归档同步未完成，已保留本机记录')
  }finally{refresh()}
 }
 function sync(){
  if(watch||!db.registry||!available()||!navigator.onLine){tell('');return}
  if(running){again=true;return running}
  running=exchange().finally(()=>{
   running=null
   if(again){again=false;return sync()}
  })
  return running
 }
 function start(){
  init(db.registry)
  window.addEventListener('storage',e=>{if(e.key?.startsWith(prefix))refresh()})
  if(!available())return
  window.addEventListener('load',sync)
  window.addEventListener('online',sync)
  window.addEventListener('offline',()=>tell(''))
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
  setInterval(()=>{
   if(!document.hidden&&(page==='stats'||db.registry.players.some(p=>read(p.player_id)?.pending)))sync()
  },60000)
 }
 return {start,init,apply,set,sync,status,available}
})()
// The player panel is a same-origin srcdoc with an isolated copy of the roster.
function playerArchiveStatus(){return {text:PlayerArchives.status(),enabled:PlayerArchives.available()}}
function setPlayerArchive(id,archived){PlayerArchives.set(id,archived)}
function retryPlayerArchives(){return PlayerArchives.sync()}
