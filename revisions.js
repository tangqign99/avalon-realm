// Only editable public fields travel in patches. Seat ids and notes stay on the device.
const revisionFields=['date','dateOnly','end','events','roles','kill','follow','r','memo','l','me','good','bad','names','player_ids','w','why','checks','lady','sword','deck','mode','factions','logs']
function revisionState(h){
 return structuredClone(Object.fromEntries(revisionFields.map(k=>[k,h[k]??null])))
}
const sameValue=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function revisionPatch(before,after){
 const changes={}
 const diff=(path,a,b)=>{if(!sameValue(a,b))changes[path]=[a??null,b??null]}
 for(const k of ['w','why','sword','mode','lady'])diff(k,before[k],after[k])
 for(const k of ['names','deck','factions'])for(let i=0;i<Math.max(before[k]?.length||0,after[k]?.length||0);i++)diff(k+'.'+i,before[k]?.[i]??null,after[k]?.[i]??null)
 after.logs.forEach((a,i)=>{for(const k of ['no','by','holder','target','claim'])diff('logs.'+i+'.'+k,before.logs[i]?.[k]??null,a[k]??null)})
 for(let r=1;r<=5;r++){
  const value=s=>{const a=s.checks?.find(c=>c.r===r);return a?[a.from,a.to,a.claim||0]:null}
  diff('lake.'+r,value(before),value(after))
 }
 return changes
}
function applyRevision(h,next,reason,remoteId,restoreId,registry=db.registry){
 if(!db.history.includes(h)){tablePrompt('战报已更新，请重新打开');return false}
 const before=revisionState(h),after=revisionState(next)
 if(sameValue(before,after))return true
 const changes=reason==='整局纠正'||restoreId&&h.revisions?.some(v=>v.reason==='整局纠正'||v.reason==='同步整局纠正')?fullPatch(before,after):revisionPatch(before,after)
 const v={at:Date.now(),reason,id:remoteId||registryId(),before}
 if(restoreId)changes.restore=restoreId
 if(!remoteId&&Object.keys(changes).length)v.pending=changes
 const updated={...h,...after,revisions:[...(h.revisions||[]),v]}
 for(const k of revisionFields)if(updated[k]===null)delete updated[k]
 const history=db.history.map(a=>a===h?updated:a).sort((a,b)=>b.date-a.date)
 try{store.realm=JSON.stringify({...db,registry,history})}catch{tablePrompt('本机空间不足，未修改战报，请先导出完整备份');return false}
 db.history=history;db.registry=registry
 if(!remoteId){render();if(typeof cloudEnabled!=='undefined'&&cloudEnabled)syncArchive(true)}
 return true
}
function revisionDialog(h,title){
 const d=document.createElement('dialog')
 d.className='revisionPanel'
 d.innerHTML='<h2>'+title+'</h2><p>'+esc(shortDate(h))+' · '+h.names.length+' 人</p>'
 document.body.append(d);d.onclose=()=>d.remove()
 return d
}
function versionsFor(i){
 const h=db.history[i],d=revisionDialog(h,'历史版本'),list=h.revisions||[]
 if(h.syncConflict)d.insertAdjacentHTML('beforeend','<p>云端有不同的修改。本机版本已保留，请核对后再补录。</p>')
 if(list.some(v=>v.pending))d.insertAdjacentHTML('beforeend','<p>修改已保存在本机，联网后会继续同步。</p>')
 const states=[...list.map(v=>({...revisionState(h),...v.before})),revisionState(h)]
 for(let j=states.length-1;j>=0;j--){
  const s=states[j],v=list[j-1],line=document.createElement('section')
  const msg=v?esc(v.reason)+' · '+new Date(v.at).toLocaleString():'原始战报 · 首次留存'
  line.innerHTML='<b>V'+(j+1)+'　'+msg+'</b><p>'+esc(s.w)+'方胜 · 验人 '+(s.checks?.length||0)+' 次 · 授剑 '+s.logs.filter(a=>a.holder).length+' 次 · 互换 '+(s.deck||[]).filter(Boolean).length+' 次</p><details><summary>查看战报</summary>'+'<p>'+esc(shortDate(s))+' · '+s.names.map((n,k)=>(k+1)+' '+esc(n)+' '+esc(s.roles?.[k]||'')).join('　')+'</p>'+report({...h,...s,deck:s.deck||[],checks:s.checks||[]},true)+'</details>'
  const b=document.createElement('button')
  b.textContent=j===list.length?'当前版本':'恢复此版'
  b.disabled=j===list.length
  b.onclick=()=>tablePrompt('恢复 V'+(j+1)+'？当前战报会保留在历史版本中。',()=>{if(applyRevision(h,s,'恢复 V'+(j+1),null,list[j].id))d.close()})
  line.append(b);d.append(line)
 }
 const close=document.createElement('button');close.textContent='关闭';close.onclick=()=>d.close();d.append(close);d.showModal()
}
function eligibleRounds(h){
 return h.logs.filter(a=>a.f!==null&&a.r>=2&&a.r<=4&&h.logs.some(b=>b.r>a.r)).map(a=>a.r)
}
function archiveWarnings(h){
 const out=[]
 for(const r of eligibleRounds(h)){
  const c=h.checks?.find(x=>x.r===r)
  if(h.lady&&(!c?.from||!c.to||!c.claim))out.push(roundTitle(r)+'湖中女神'+(!c?.to?'传递':'声明'))
  if(h.roundEnd&&typeof h.deck?.[r-1]!=='boolean')out.push(roundTitle(r)+'兰斯洛特抽牌')
 }
 for(const a of h.logs)if(h.sword&&a.f!==null&&(!a.holder||a.target==null))out.push(roundTitle(a.r)+'王者之剑')
 for(const a of h.logs)if(h.sword&&a.f!==null&&a.target&&!a.claim&&h.logs.some(b=>b.r>a.r))out.push(roundTitle(a.r)+'王者之剑声明')
 return out
}
function editActions(i){
 const h=db.history[i],d=revisionDialog(h,'补录行动')
 const seats=h.names.map((n,i)=>[i+1,(i+1)+'号 '+esc(n)])
 function select(id,label,values,current){
  return '<label>'+label+'<select id="'+id+'">'+[['','暂无记录'],...values].map(([n,t])=>'<option value="'+n+'" '+(n===current?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'
 }
 const rounds=new Set(eligibleRounds(h))
 d.innerHTML+='<small>只填确定的内容，留空保留原记录。传递与抽牌记在任务结束的轮次。</small>'
 h.logs.forEach((a,j)=>{
  if(a.f===null)return
  const r=a.r,c=h.checks?.find(b=>b.r===r),team=seats.filter(([n])=>a.team.includes(n))
  const optional=rounds.has(r)
  d.innerHTML+='<section><h3>'+roundTitle(r)+'　'+(a.ok?'成功':'失败')+'</h3><b>王者之剑</b>'+select('sw'+j,'持剑人',team.filter(([n])=>n!==a.l||a.holder===n),a.holder)+select('to'+j,'翻转对象',[[0,'未使用'],...team],a.target)+select('sc'+j,'声明',[[1,'原牌成功'],[2,'原牌失败'],[3,'拒绝声明']],a.claim)+
   (optional||c?'<b>湖中女神</b>'+select('fr'+r,'持有人',seats,c?.from)+select('lk'+r,'传给',seats,c?.to)+select('cl'+r,'声明',[[1,'正义方'],[2,'邪恶方'],[3,'拒绝声明']],c?.claim):'')+
   (optional?'<b>兰斯洛特</b>'+select('dr'+r,'抽牌',[[0,'阵营不变'],[1,'阵营互换']],typeof h.deck?.[r-1]==='boolean'?+h.deck[r-1]:null):'')+'</section>'
 })
 d.innerHTML+='<footer><button>取消</button><button class="on">保存新版本</button></footer>'
 const [cancel,ok]=d.querySelectorAll('footer button');cancel.onclick=()=>d.close()
 const readN=id=>{const s=d.querySelector('#'+id)?.value;return s?Number(s):undefined}
 ok.onclick=()=>{
  const next=revisionState(h)
  next.checks??=[]
  for(const [j,a] of next.logs.entries()){
   if(a.f===null)continue
   const r=a.r,w=readN('sw'+j)??a.holder,t=readN('to'+j)??a.target,q=readN('sc'+j)??a.claim
   const warn=msg=>tablePrompt(roundTitle(r)+' · '+msg)
   if(w||t!=null||q){
    if(!w||w===t||!a.team.includes(w)||t&&!a.team.includes(t))return warn('请检查持剑人和翻转对象')
    if(t===0&&readN('sc'+j))return warn('未使用王者之剑时无需声明')
    a.holder=w;if(t!=null)a.target=t
    if(!t)delete a.claim;else if(q)a.claim=q
    next.sword=true
   }
   const old=next.checks.find(c=>c.r===r),from=readN('fr'+r)??old?.from,to=readN('lk'+r)??old?.to,claim=readN('cl'+r)??old?.claim
   if(from||to||claim){
    if(!from||!to||from===to)return warn('请填写不同的持有人和接收人')
    if(!old)next.checks.push({r,from,to,claim:claim||0})
    else Object.assign(old,{from,to,claim:claim||0})
   }
   const draw=readN('dr'+r)
   if(draw!=null){next.deck??=[];next.deck[r-1]=!!draw;next.mode||=1}
  }
  next.checks.sort((a,b)=>a.r-b.r)
  const held=new Set()
  for(const [k,c] of next.checks.entries()){
   const prev=next.checks[k-1]
   if(prev&&prev.r+1===c.r&&prev.to!==c.from||held.has(c.to)||held.has(c.from))return tablePrompt(roundTitle(c.r)+'的传递顺序不符，不能传回此前的持有人')
   held.add(c.from);next.lady=c.to
  }
  if(next.deck?.filter(Boolean).length>2)return tablePrompt('阵营互换最多两次')
  if(next.factions&&next.deck&&next.deck.filter(Boolean).length%2!==(h.deck||[]).filter(Boolean).length%2){
   next.factions=next.factions.map((v,k)=>h.roles[k]?.includes('兰斯洛特')&&v?(v==='正义'?'邪恶':'正义'):v)
  }
  if(applyRevision(h,next,'补录行动'))d.close()
 }
 d.showModal()
}
function mergePatch(h,patch){
 const next=revisionState(h),seat=n=>Number.isInteger(n)&&n>=1&&n<=h.names.length
 const bounded=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
 const text=s=>typeof s==='string'&&s.trim()&&s.length<=120&&!/[<>&]/.test(s)
 if(!patch||typeof patch!=='object'||Array.isArray(patch))throw Error()
 const target=patch.restore&&h.revisions?.find(v=>v.id===patch.restore)?.before
 let conflict=false
 for(const [path,pair] of Object.entries(patch)){
  if(path==='restore')continue
  if(!Array.isArray(pair)||pair.length!==2)throw Error()
  const [was,v]=pair
  if(v===null||v===''){
   if(target){
    const delta=revisionPatch(next,target)[path]
    if(sameValue(delta,pair)){
     const [k,n,prop]=path.split('.')
     if(k==='lake')next.checks=next.checks.filter(c=>c.r!==+n)
     else if(k==='logs')delete next.logs[n][prop]
     else if(k==='deck'||k==='factions')next[k][n]=null
     else if(['lady','mode','sword','why'].includes(k))next[k]=v
    }
   }
   continue
  }
  const [type,n,key]=path.split('.'),i=Number(n)
  let obj=next,field=type,valid=false
  if(type==='lake'&&i>=1&&i<=5&&Number.isInteger(i)){
   if(!Array.isArray(v)||!seat(v[0])||!seat(v[1])||v[0]===v[1]||!bounded(v[2],3))throw Error()
   next.checks??=[]
   const c=next.checks.find(a=>a.r===i),old=c?[c.from,c.to,c.claim||0]:null
   if(sameValue(old,v))continue
   if(c&&!sameValue(old,was)){conflict=true;continue}
   const value={r:i,from:v[0],to:v[1],claim:v[2]||c?.claim||0}
   if(c)Object.assign(c,value);else next.checks.push(value)
   continue
  }
  if(type==='logs'&&bounded(i,next.logs.length-1)){
   obj=next.logs[i];field=key
   if(key==='no')valid=Array.isArray(v)&&v.every(seat)&&new Set(v).size===v.length&&(v.length*2>=h.names.length)===(obj.f===null)
   if(key==='by')valid=typeof v==='string'&&/^\d+( \d+)*$/.test(v)&&v.split(' ').length===obj.f&&v.split(' ').every(x=>obj.team.includes(+x))
   if(key==='holder'||key==='target')valid=key==='target'&&v===0||obj.team.includes(v)
   if(key==='claim')valid=bounded(v,2)
  }else if(['names','factions','deck'].includes(type)&&bounded(i,type==='deck'?4:h.names.length-1)){
   obj=next[type]??=[];field=i
   valid=type==='names'?text(v):type==='deck'?typeof v==='boolean':['正义','邪恶'].includes(v)
  }else if(type==='w')valid=['正义','邪恶'].includes(v)
  else if(type==='why')valid=text(v)
  else if(type==='sword')valid=typeof v==='boolean'
  else if(type==='mode')valid=bounded(v,3)
  else if(type==='lady')valid=seat(v)||v===0&&!!target
  if(!valid)throw Error()
  const current=obj[field]??null
  if(sameValue(current,v))continue
  if(current!=null&&!sameValue(current,was)){conflict=true;continue}
  obj[field]=v
 }
 if(conflict)return null
 if(new Set(next.names).size!==h.names.length||next.deck?.filter(Boolean).length>2)throw Error()
 next.checks?.sort((a,b)=>a.r-b.r)
 if(!sameValue(h.names,next.names)){
  next.player_ids=h.player_ids.map((id,i)=>next.names[i]===h.names[i]?id:db.registry.players.find(p=>p.name===next.names[i]&&!p.merged_into)?.player_id||registerName(next.names[i]).player_id)
 }
 return next
}
async function syncRevisions(){
 let changed=false
 try{
  for(const h of db.history){
   if(!h.cloudId)continue
   for(const v of h.revisions||[])if(v.pending){
    if(!await cloudRpc('revise',{gid:h.cloudId,eid:v.id,patch:v.pending}))throw Error()
    delete v.pending;save()
   }
  }
  // A revision can arrive between fetching games and fetching edits.
  // Replay from the earliest unmatched revision when its game is available.
  db.waitingEdits??={}
  for(const item of db.history){
   const first=db.waitingEdits[item.cloudId]
   if(first){db.revisionSeq=Math.min(db.revisionSeq||0,first-1);delete db.waitingEdits[item.cloudId]}
  }
  for(;;){
   const cursor=Number(db.revisionSeq)||0
   const rows=await cloudRequest('ar_realm_v1_revisions?select=seq,record_id,edit_id,changes&order=seq.asc&seq=gt.'+cursor+'&limit=100')
   if(!rows.length)break
   for(const row of rows){
    if(!Number.isSafeInteger(row.seq)||row.seq<=db.revisionSeq)throw Error()
    const h=db.history.find(x=>x.cloudId===row.record_id)
    if(!h&&Number.isSafeInteger(row.record_id))db.waitingEdits[row.record_id]??=row.seq
    if(h&&!h.revisions?.some(v=>v.id===row.edit_id)){
     let next,reg
     try{if(row.changes.edit108){const result=readFullPatch(h,row.changes.edit108);next=result?.state;reg=result?.registry}else next=mergePatch(h,row.changes)}catch{next=null}
     if(!next){h.syncConflict=true}
     else if(!sameValue(next,revisionState(h))){
      if(!applyRevision(h,next,row.changes.edit108?'同步整局纠正':'同步修订',row.edit_id,null,reg))throw Error()
      changed=true
     }
    }
    db.revisionSeq=row.seq
   }
   save()
   if(rows.length<100)break
  }
  return db.history.some(h=>h.syncConflict)?' · 有冲突，保留本机版本':''
 }catch{return ' · 修订同步待重试'}
 finally{if(changed&&page==='history'&&!g)render()}
}