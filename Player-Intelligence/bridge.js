// Authoritative registry lives inside the existing Realm backup. Games keep seat IDs and nickname snapshots.
function registryId(){
 if(globalThis.crypto?.randomUUID)return crypto.randomUUID()
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 bytes[6]=bytes[6]&15|64;bytes[8]=bytes[8]&63|128
 return Array.from(bytes,(n,i)=>([4,6,8,10].includes(i)?'-':'')+n.toString(16).padStart(2,'0')).join('')
}
function rootPlayer(id,reg=db.registry){
 const seen=new Set()
 while(id){
  if(seen.has(id))throw Error('玩家合并链无效')
  seen.add(id)
  const p=reg.players.find(x=>x.player_id===id)
  if(!p)throw Error('未找到玩家')
  if(!p.merged_into)return id
  id=p.merged_into
 }
}
function regLabel(p,reg=db.registry){
 return reg.players.some(q=>q!==p&&!q.merged_into&&q.name===p.name)?p.name+'·'+p.player_id.slice(0,6):p.name
}
function registered(id,reg=db.registry){const x=rootPlayer(id,reg);return reg.players.find(p=>p.player_id===x)}
function registerName(n,reg=db.registry,hidden=false){
 const p={player_id:registryId(),name:n,avatar:reg.players.length%16,note:'',archived:hidden,merged_into:null}
 reg.players.push(p);return p
}
function bindSeats(h,reg=db.registry){
 if(!h?.names||h.openRoster&&h.stage==='lobby')return
 h.game_id ||= registryId()
 const used=new Set()
 h.player_ids=h.names.map((n,i)=>{
  let id=h.player_ids?.[i]
  if(!id){
   let matches=reg.players.filter(p=>p.name===n||regLabel(p,reg)===n||p.aliases?.includes(n))
   id=(matches.length===1&&!used.has(rootPlayer(matches[0].player_id,reg))?matches[0]:registerName(n,reg,db.hidden?.includes(n))).player_id
  }
  const key=rootPlayer(id,reg)
  if(used.has(key))throw Error('同一玩家不能重复入座')
  used.add(key);return id
 })
}
function initRegistry(){
 if(watch)return
 const fresh=!db.registry
 db.registry||={players:[],merges:[],draft:[],version:1}
 if(fresh)for(const n of new Set([...(db.pool||defaultRoster),...(db.hidden||[])]))registerName(n,db.registry,db.hidden?.includes(n))
 for(const h of [...db.history,g])bindSeats(h)
 if(typeof PlayerArchives!=='undefined')PlayerArchives.start()
 if(fresh&&store.realm&&!store.realmBeforeRegistry)try{store.realmBeforeRegistry=store.realm}catch{}
 save()
}
function activeNames(){
 const freq=new Map()
 for(const h of db.history)for(const id of h.player_ids||[]){const key=rootPlayer(id);freq.set(key,(freq.get(key)||0)+1)}
 return db.registry.players.filter(p=>!p.archived&&!p.merged_into).sort((a,b)=>(freq.get(b.player_id)||0)-(freq.get(a.player_id)||0)).map(p=>regLabel(p))
}
function seatIDs(names,create=false){
 return names.map(n=>{
  let p=db.registry.players.find(p=>!p.archived&&!p.merged_into&&regLabel(p)===n)
  if(!p&&create)p=registerName(n)
  return p?.player_id
 })
}
function registryData(){
 const data={...db.registry,games:[],game_players:[],game_events:[],player_achievements:[],accounts:[]}
 for(const h of [...db.history,g]){
  if(!h||h.openRoster&&h.stage==='lobby')continue
  const game_id=h.game_id,done=h!==g&&h.stage==='done',id=n=>h.player_ids[n-1]
  data.games.push({game_id,status:done?'completed':'in_progress',ended_at:new Date(h.end||h.date).toISOString(),kill:h.kill,swaps:h.mode?h.deck.slice(0,h.r).filter(Boolean).length:0,winner:h.w,simulation:false})
  h.names.forEach((n,k)=>data.game_players.push({game_id,seat:k+1,player_id:id(k+1),name_at_game:n,role:done?h.roles?.[k]:null,side:done?side(h,k):null}))
  if(!done)continue
  let seq=0
  const add=(type,info)=>data.game_events.push({game_id,event_id:game_id+'-'+(++seq),seq,type,...info})
  function teamSides(round){
   return Object.fromEntries(h.player_ids.map((pid,i)=>{
    const role=h.roles?.[i]||'',final=side(h,i)
    if(!role.includes('兰斯'))return [pid,final]
    const initial=(role.startsWith('正义')||role.includes('蓝'))?'正义':'邪恶'
    let count=0
    if(h.mode){
     const draw=h.roundEnd||h.deck[0]==null?h.deck.slice(1,Math.max(1,round-1)):h.deck.slice(0,round)
     if(draw.includes(null))return [pid,null]
     count=draw.filter(Boolean).length
    }else{
     const flips=(h.events||[]).filter(e=>/^反转/.test(e.event))
     if(!flips.length&&round>2&&!h.roundEnd)return [pid,null]
     if(!final||((initial===final)!==(flips.length%2===0)))return [pid,null]
     if(flips.some(e=>e.r===round))return [pid,null]
     count=flips.filter(e=>e.r<round).length
    }
    return [pid,count%2?(initial==='正义'?'邪恶':'正义'):initial]
   }))
  }
  for(const a of h.logs){
   add('proposal',{round:a.r,swordRule:!!h.sword,swordOwner:id(a.holder),sides:teamSides(a.r),leader:id(a.l),team:a.team.map(id),accepted:a.f!==null,votes:a.unknown?null:Object.fromEntries(h.player_ids.map((p,k)=>[p,a.abstain?.includes(k+1)?null:!a.no.includes(k+1)]))})
   if(a.f!==null)add('mission',{round:a.r,sides:teamSides(a.r),success:a.ok,fail_submitters:a.by?a.by.split(/[ ,，]+/).map(id):a.f?null:[],holder:id(a.holder),target:id(a.target)})
  }
  if(h.kill)add('assassination',{target:id(h.kill)})
  for(const c of h.checks||[])add('lake',{round:c.r,from:id(c.from),to:id(c.to),claim:c.claim})
 }
 return structuredClone(data)
}
function persistRegistry(data){
 const before=setupState?seatIDs(setupState.people):[]
 const reg=structuredClone({version:1,players:data.players,merges:data.merges,draft:data.draft})
 const added=reg.players.length>db.registry.players.length
 // A history download may have added players while the profile editor was open.
 for(const p of db.registry.players)if(!reg.players.some(x=>x.player_id===p.player_id))reg.players.push(p)
 if(typeof PlayerArchives!=='undefined')PlayerArchives.apply(reg)
 for(const h of [...db.history,g])if(h&&!(h.openRoster&&h.stage==='lobby')&&new Set(h.player_ids.map(i=>rootPlayer(i,reg))).size!==h.names.length)throw Error('同局玩家不能合并')
 store.realm=JSON.stringify({...db,registry:reg})
 db.registry=reg
 if(db.lastSeats){db.lastSeats=[...new Set(db.lastSeats.map(id=>rootPlayer(id)).filter(id=>!registered(id).archived))];db.names=db.lastSeats.map(id=>regLabel(registered(id))).join(" ")}
 if(setupState){
  const used=new Set()
  const names=before.map(id=>{
   if(!id)return ''
   const p=registered(id)
   if(p.archived||used.has(p.player_id))return ''
   used.add(p.player_id);return regLabel(p)
  })
  setupState.people=fillSeats(names,names.length)
 }
 if(added&&typeof PlayerArchives!=='undefined')PlayerArchives.sync()
}
function seatDraft(ids){
 if(g)return tablePrompt('已有进行中的对局，请先结束本局。')
 const people=ids.map(id=>registered(id))
 if(people.length<6||people.length>10||people.some(p=>p.archived)||new Set(people).size!==people.length)return
 initSettings()
 if(setupState.people.length!==people.length)Object.assign(setupState,defaults(people.length))
 setupState.people=people.map(p=>regLabel(p));swapFrom=-1;setupState.first=1
 db.lastSeats=ids.slice();save();show('home')
}
function intelligenceUI(){
 const src='<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="Player-Intelligence/ui.css"><link rel="stylesheet" href="portraits.css"><link rel="stylesheet" href="atlas.css"><main><section class="hero"><label>PLAYER INTELLIGENCE</label><h1>玩家情报中心</h1><div id="overview"></div><div id="archiveSync"><span id="archiveStatus" role="status"></span><button onclick="parent.retryPlayerArchives()">立即同步</button></div></section><nav id="nav"></nav><section id="view"></section><footer>胜率只计算胜方和个人阵营均已记录的完赛对局 · 胜场 / 有效场次</footer></main><script src="Player-Intelligence/live.js"></script>'
 return '<iframe id="playerFrame" title="玩家情报中心" style="width:100%;height:800px;border:0;border-radius:14px" srcdoc="'+esc(src)+'"></iframe><details><summary>更多统计与导出</summary>'+leaders()+'</details>'
}
function pickPlayers(){
 const d=document.createElement('dialog')
 d.innerHTML='<h2>选择玩家</h2><input type="search" placeholder="姓名或 ID"><div id="pickerOptions"></div><textarea rows="2" placeholder="输入新昵称，多个姓名用逗号分隔"></textarea><footer><button>添加并入座</button><button>关闭</button></footer>'
 let i=0
 const display=()=>{
 const v=d.querySelector('input').value.toLowerCase(),pool=activeNames()
 d.querySelector('#pickerOptions').innerHTML='<div>'+setupState.people.map((n,j)=>btn((j+1)+' '+esc(n),'this.closest(&quot;dialog&quot;).chooseSeat('+j+')',j===i)).join('')+'</div><hr>'+db.registry.players.filter(p=>!p.archived&&!p.merged_into&&(p.name+p.player_id).toLowerCase().includes(v)).map(p=>'<button data-id="'+p.player_id+'" '+(setupState.people.includes(regLabel(p))?'disabled':'')+'>'+esc(regLabel(p))+'</button>').join('')
 }
 d.chooseSeat=j=>{i=j;display()}
 d.querySelector('input').oninput=display
 const put=n=>{setupState.people[i]=n;i=(i+1)%setupState.people.length;swapFrom=-1;refreshLobby();display()}
 d.onclick=e=>{if(e.target.dataset.id)put(regLabel(registered(e.target.dataset.id)));if(e.target===d)d.close()}
 d.querySelector('footer button').onclick=()=>{
 const input=d.querySelector('textarea'),batch=[...new Set(input.value.split(/[，,、\n]+/).map(n=>n.trim()).filter(Boolean))]
 if(!batch.length||batch.length>setupState.people.length||batch.some(n=>n.length>24))return tablePrompt('请检查昵称长度和人数')
 const mapped=batch.map(n=>db.registry.players.filter(p=>!p.merged_into&&p.name===n))
 if(mapped.some(a=>a.length>1||a[0]?.archived))return tablePrompt('存在同名或归档档案，请按 ID 选择或恢复')
 const chosen=batch.map((n,j)=>regLabel(mapped[j][0]||registerName(n)))
 for(const n of chosen){
 const other=setupState.people.indexOf(n)
 if(other>=0)setupState.people[other]=setupState.people[i]
 put(n)
 }
 save();input.value=''
 }
 d.querySelector('footer button:last-child').onclick=()=>d.close()
 d.onclose=()=>d.remove();document.body.append(d);display();d.showModal()
}
