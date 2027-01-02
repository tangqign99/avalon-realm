const cloudURL='https://nzbpopxrxniixnhnqktw.supabase.co',publicKey='sb_publishable_d63FdIEU3JPG_3wIbrBD_A_g7NSroZw',cloudEnabled=!!(cloudURL&&publicKey)
async function cloudRequest(path,args){
 const r=await fetch(cloudURL+'/rest/v1/'+path,{method:args?'POST':'GET',headers:{apikey:publicKey,'Content-Type':'application/json'},body:args?JSON.stringify(args):undefined,signal:AbortSignal.timeout(path.startsWith('game_records')?45000:12000),cache:'no-store'})
 if(!r.ok)throw Error('服务未就绪 '+r.status)
 return r.json()
}
const cloudRpc=(name,args)=>cloudRequest('rpc/ar_realm_v1_'+name,args)
function legacyExport(h){
 const label=i=>i+'号 '+h.names[i-1],stamp=t=>new Date(t+28800000).toISOString().slice(0,19).replace('T',' ')
 const identities=h.names.map((name,index)=>({name,index,role:({'正义兰斯洛特':'兰斯洛特(蓝)','邪恶兰斯洛特':'兰斯洛特(红)'})[h.roles[index]]||h.roles[index]||''}))
 const flips={},draws=h.mode?h.deck.slice(0,h.r):[]
 identities.forEach(({role},i)=>{if(role.startsWith('兰斯洛特'))flips[i]=draws.filter(Boolean).length%2===1})
 const missions=Array.from({length:5},(_,round)=>{
  const rows=h.logs.filter(a=>a.r===round+1),a=rows.at(-1)
  const launchAttempts=rows.map(x=>({leader:label(x.l),team:x.team.map(label),votes:x.unknown?{}:Object.fromEntries(h.names.map((_,i)=>[label(i+1),x.abstain?.includes(i+1)?'abstain':x.no.includes(i+1)?'reject':'approve'])),approved:x.f!==null,ex:x.holder?{holder:x.holder-1,holderName:label(x.holder),used:x.target==null?null:!!x.target,target:x.target?x.target-1:null,targetName:x.target?label(x.target):''}:null}))
  return {round,size:[[2,3,4,3,4],[2,3,3,4,4],[3,4,4,5,5]][Math.min(h.names.length-6,2)][round],leader:a?label(a.l):'',team:a?.team.map(label)||[],votes:launchAttempts.at(-1)?.votes||{},result:a?.f!=null?(a.ok?'success':'fail'):rows.length>=5?'fail':null,failCount:a?.f||0,failVoters:String(a?.by||'').split(/[ ,，]+/).map(Number).filter(Boolean).map(label),launchFailures:rows.filter(x=>x.f===null).length,launchAttempts}
 })
 const original={_uuid:h.game_id,_tzMigrated:true,date:stamp(h.date).slice(0,10),startTime:stamp(h.date),endTime:h.end?stamp(h.end):'',identities,playerCount:h.names.length,winner:h.w==='正义'?'good':'evil',missions,currentRound:h.r-1,activeRoles:identities.map(i=>i.role),assassinTarget:h.kill?label(h.kill):null,assassinSuccess:!!h.kill&&h.w==='邪恶',lancelotEnabled:!!h.mode,lancelotFlips:flips,lancelotDrawResults:draws,lancelotFlipCount:draws.filter(Boolean).length,lancelotFlipRounds:draws.flatMap((x,i)=>x?[i]:[]),lancelotDrawRounds:draws.flatMap((v,i)=>typeof v==='boolean'?[i]:[]),huntFollow:h.follow?h.follow-1:null,excaliburEnabled:!!h.sword,
 ladyCheckHistory:(h.checks||[]).filter(c=>c.to).map(c=>({round:c.r-1,holder:c.from-1,target:c.to-1,holderName:label(c.from),targetName:label(c.to),result:['','good','evil','skip'][c.claim]||''})),
 excaliburHistory:h.logs.filter(a=>a.holder&&a.f!==null).map(a=>({round:a.r-1,leader:a.l-1,leaderName:label(a.l),team:a.team.map(label),holder:a.holder-1,holderName:label(a.holder),used:a.target==null?null:!!a.target,target:a.target?a.target-1:null,targetName:a.target?label(a.target):'',feedbackRecorded:!!a.claim}))}
 const compact={...legacyCodec.encode(original),_uuid:h.game_id}
 original.realmExtra={date:h.date,end:h.end,why:h.why,mode:h.mode,lady:h.lady||0,follow:h.follow||0,checks:h.checks,lakeSkips:h.lakeSkips,abstentions:h.logs.map(a=>a.abstain),deck:draws,remarks:h.logs.map(a=>a.remarks),claims:h.logs.map(a=>a.claim),factions:h.names.map((_,i)=>side(h,i))}
 return {original,compact}
}
function legacyImport(row){
 const v=row.game_data_v2,raw=row.game_data,h=v?.pc?legacyCodec.decode(v):v?.playerCount?v:raw,x=raw?.realmExtra||{}
 if(!['good','evil'].includes(h.winner)||!Array.isArray(h.identities)||h.identities.length!==h.playerCount||h.playerCount<5||h.playerCount>10)throw Error()
 const names=h.identities.map(p=>p.name),roles=h.identities.map(p=>({'红兰斯洛特':'兰斯洛特(红)','蓝兰斯洛特':'兰斯洛特(蓝)'})[p.role]||p.role||''),logs=[]
 const seat=s=>parseInt(s)||names.indexOf(s)+1
 const idx=v=>typeof v==='number'?v+1:seat(v)
 const readTime=t=>t?Date.parse((t.includes('-')?'':h.date+'T')+t.replace(' ','T')+(/Z|[+-]\d\d:\d\d$/.test(t)?'':'+08:00')):NaN
 // V337's 11 undated starts used the original export index at local noon.
 const oldIndex={3:25,18:26,19:27,21:28,28:29,29:30,32:1,34:2,35:3,36:4,37:5}[row.id]
 const date=x.date||readTime(h.startTime)||(oldIndex?Date.parse(h.date+'T12:00:00+08:00')+oldIndex:Date.parse(row.created_at))
 if(!Number.isFinite(date))throw Error()
 for(const [i,m] of (h.missions||[]).entries()){
  if(!m.result&&i>h.currentRound)continue
  const r=i+1,attempts=Array.isArray(m.launchAttempts)&&m.launchAttempts.length?m.launchAttempts:m.result?[{...m,approved:true}]:[]
  for(const a of attempts){
   const votes=Object.entries(a.votes||{}),done=!!m.result&&a===attempts.at(-1)&&!(m.launchFailures>=5&&!a.approved)
   const l=seat(a.leader)||'?',team=(a.team||[]).map(seat)
   logs.push({r,l,team,abstain:x.abstentions?.[logs.length]||votes.filter(([,v])=>v==='abstain').map(([k])=>seat(k)),no:votes.filter(([k,v])=>v==='reject'&&!x.abstentions?.[logs.length]?.includes(seat(k))).map(([k])=>seat(k)).sort((a,b)=>a-b),unknown:votes.length!==names.length,f:done?m.failCount??null:null,ok:!!done&&m.result==='success',by:done?(m.failVoters||[]).map(seat).join(' '):'',holder:a.ex?.holder!=null?idx(a.ex.holder):undefined,target:a.ex?.target!=null?idx(a.ex.target):a.ex?.used===false?0:undefined,remarks:x.remarks?.[logs.length],claim:x.claims?.[logs.length]})
  }
 }
 const factions=x.factions||roles.map((s,i)=>{
  if(!s||s==='混子')return ''
  const good=['派西维尔','梅林','忠臣','兰斯洛特(蓝)','亚瑟的忠臣'].includes(s)
  if(!good&&!['莫甘娜','莫德雷德','刺客','奥伯伦','爪牙','兰斯洛特(红)','莫德雷德的爪牙'].includes(s))return ''
  return good!==!!h.lancelotFlips?.[i]?'正义':'邪恶'
 })
 if(h.huntFollow!=null&&roles.includes('混子'))factions[roles.indexOf('混子')]=factions[h.huntFollow]||''
 for(const s of h.excaliburHistory||[]){
  const a=logs.find(a=>a.r===s.round+1&&a.f!==null)
  if(a&&s.holder!=null){a.holder=idx(s.holder);a.target=s.used===false?0:s.target!=null?idx(s.target):undefined}
 }
 const draws=x.deck||Array.from({length:4},(_,i)=>h.lancelotDrawRounds?.includes(i)||h.lancelotFlipRounds?.includes(i)?(h.lancelotDrawResults?.[i]??(h.lancelotFlipRounds?.includes(i)?true:null)):null)
 const lakes=h.ladyCheckHistory?.length?h.ladyCheckHistory:raw?.ladyCheckHistory||[]
 const lakeOffset=lakes[0]?.round===1?1:0
 const checks=x.checks||lakes.map(a=>({r:a.round+lakeOffset,from:idx(a.holder),to:idx(a.target),claim:a.result==='good'?1:a.result==='evil'?2:a.result==='skip'?3:0}))
 return validate({cloudId:row.id,game_id:v?._uuid||raw?._uuid,names,roles,factions,date,dateOnly:h.startTime?'':h.date,end:x.end||readTime(h.endTime)||null,logs,checks,lakeSkips:x.lakeSkips,follow:x.follow??(h.huntFollow!=null?h.huntFollow+1:0),lady:x.lady??(checks.at(-1)?.to||0),sword:!!h.excaliburEnabled,mode:x.mode||(h.lancelotEnabled||draws.some(v=>typeof v==='boolean')?1:0),deck:draws,w:h.winner==='good'?'正义':'邪恶',why:x.why||(h.assassinSuccess?'刺杀成功':'原版导入'),kill:h.assassinTarget?seat(h.assassinTarget):0,stage:'done',r:Math.max(1,...logs.map(a=>a.r))})
}
let syncing,syncAgain=false
function syncArchive(quiet=false){
 if(typeof db==='undefined'||!cloudEnabled||watch||!navigator.onLine){if(!quiet)tablePrompt('请联网后重试');return}
 if(syncing){if(!quiet||db.history.some(h=>h.awaitingSync||h.revisions?.some(v=>v.pending)))syncAgain=true;return syncing}
 syncing=(async()=>{
  let skipped=0,added=0,enriched=false
  try{
   let forceRead=!quiet||!db.cloudCursor||db.history.some(h=>!h.cloudId)
   for(const h of db.history.filter(a=>a.awaitingSync))try{
    forceRead=true
    if(!await cloudRpc('append',legacyExport(h.revisions?.length?{...h,...h.revisions[0].before}:h)))throw Error()
    delete h.awaitingSync;save()
   }catch{break}
   const known=[...db.history,...(db.trash||[])],seen=new Set(known.map(h=>h.game_id).filter(Boolean)),times=new Set(known.flatMap(h=>[h.date,h.revisions?.[0]?.before?.date])),games=[]
   let cursor=forceRead?0:db.cloudCursor
   for(let offset=0;;){
    const rows=await cloudRequest('game_records?select=id,game_data,game_data_v2,created_at&order=id.asc&limit=100&id=gt.'+cursor)
    if(!rows.length)break
    for(const row of rows)try{
     const h=legacyImport(row)
     if(seen.has(h.game_id)||times.has(h.date)||known.some(a=>a.cloudId===row.id)){
      const old=db.history.find(a=>a.cloudId===row.id||h.game_id&&a.game_id===h.game_id)||db.history.find(a=>!a.cloudId&&(a.date===h.date||a.revisions?.[0]?.before?.date===h.date))
      if(old&&!old.cloudId){old.cloudId=row.id;enriched=true}
      if(old?.revisions?.length)continue
      const prior=old?revisionState(old):null
      if(old&&h.checks.length&&(old.cloudId===row.id||old.original&&old.names.join()===h.names.join())){
       old.checks??=[]
       for(const b of h.checks){
        const c=old.checks.find(t=>t.from===b.from&&t.to===b.to)
        if(c){
         if(c.r===b.r+1&&!row.game_data?.realmExtra){c.r=b.r;enriched=true}
         if(!c.claim&&b.claim){c.claim=b.claim;enriched=true}
        }else if(!old.checks.some(t=>t.r===b.r)){old.checks.push(b);enriched=true}
       }
       old.checks.sort((a,b)=>a.r-b.r)
      }
      if(old&&!old.rites103&&(old.original||old.cloudId===row.id)&&old.logs.length===h.logs.length&&old.names.join()===h.names.join()){
       old.rites103=true;enriched=true
       if(!old.checks?.length||old.checks.some(c=>!Number.isInteger(c.from)||!Number.isInteger(c.to)))old.checks=h.checks
       if(h.checks.length)old.lady=h.lady
       if(h.mode&&(!old.mode||!old.deck?.length||(!old.roundEnd&&old.cloudId===row.id&&!row.game_data?.realmExtra))) {old.mode=h.mode;old.deck=h.deck}
       if(h.sword)old.sword=true
       old.logs.forEach((a,i)=>{const b=h.logs[i];if(b.holder&&a.r===b.r&&(!a.holder||!Number.isInteger(a.holder)||a.target==null)){a.holder=b.holder;a.target=b.target}})
      }
      if(old&&prior&&!sameValue(prior,revisionState(old))){
       old.revisions=[{at:Date.now(),before:prior,id:registryId(),reason:'补齐云端记录'}]
      }
      continue
     }
     if(h.game_id)seen.add(h.game_id)
     times.add(h.date);games.push(h)
    }catch{skipped++}
    cursor=Number(rows.at(-1).id);if(!Number.isSafeInteger(cursor))throw Error()
    if(rows.length<100)break
   }
   if(enriched){save();if(page==='history'&&!g)render()}
   if(games.length&&!g){
    const before=db.history.length
    await importData(new Blob([JSON.stringify({schema:'realm1',games})]),true)
    added=db.history.length-before
   }
   if(!g&&added===games.length&&!skipped&&cursor>0&&cursor!==db.cloudCursor){db.cloudCursor=cursor;save()}
   const revStatus=typeof syncRevisions==='function'&&!g?await syncRevisions():''
   if(typeof PlayerArchives!=='undefined'&&(added||enriched||!quiet))await PlayerArchives.sync()
   store.cloudStatus='新增 '+added+' 局 · 本机 '+db.history.length+' 局'+ (db.history.some(a=>a.awaitingSync)?' · 有待上传对局':'')+(skipped?' · '+skipped+' 条待检查':'')+revStatus
  }catch{store.cloudStatus='同步未完成 · 本机记录保留，联网后重试'}
  if(page==='stats'&&(added||enriched)&&typeof RoundAtlas!=='undefined')RoundAtlas.loaded()
  if(!quiet)tablePrompt(store.cloudStatus)
 })().finally(()=>{syncing=null;if(syncAgain){syncAgain=false;return syncArchive(true)}})
 return syncing
}
if(cloudEnabled&&typeof window!=='undefined'){
 const refreshHistory=()=>{if(typeof db!=='undefined'&&!watch&&!g&&!location.hash.startsWith('#import='))syncArchive(true)}
 window.addEventListener('load',refreshHistory)
 window.addEventListener('online',refreshHistory)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshHistory()})
 setInterval(()=>{if(typeof db!=='undefined'&&!document.hidden&&(page==='history'||db.history.some(h=>h.awaitingSync||h.revisions?.some(v=>v.pending))))refreshHistory()},60000)
}
