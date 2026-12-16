let filterN=0,todayOnly=false,minimum=0,searchName=''
function games(){
 let cutoff=new Date();cutoff.setHours(19,0,0,0);if(cutoff>Date.now())cutoff.setDate(cutoff.getDate()-1)
 return db.history.filter(h=>(!filterN||filterN===h.names.length)&&(!todayOnly||h.date>=cutoff)&&h.names.some((n,i)=>n.includes(searchName)||registered(h.player_ids[i]).name.includes(searchName)))
}
function filters(){
 return '<article class="filters">'+[0,6,7,8,9,10].map(n=>btn(n?n+'人':'全部','filterN='+n+';render()',n===filterN)).join('')+btn('今晚 · 19:00','todayOnly=!todayOnly;render()',todayOnly)+'<input type=search placeholder="查找玩家，回车确认" value="'+esc(searchName)+'" onchange="searchName=this.value.trim();render()">'+(page==='stats'?btn('满 10 局入榜','minimum=minimum?0:10;render()',minimum>0):'')+'<details><summary>导入与导出</summary><p><a href="https://tangqign99.github.io/avalon-app/" target="_blank" rel="noopener" style="color:inherit">打开原应用导出历史 ↗</a>　选择算分台 → 全量 JSON。备份包含私人记录，请妥善保管。</p>'+['全量 JSON','胜率清单','逐局全量','角色榜'].map((n,i)=>btn(n,'download('+i+')')).join('')+'<label>导入原版全量 JSON 或秘境备份<input type=file accept=".json" onchange="importData(this.files[0])"></label></details></article>'
}
function archiveUI(){
 return '<iframe title="战争档案中心" id="warFrame" style="display:block;width:100%;border:0;height:640px" srcdoc="&lt;!doctype html&gt;&lt;meta charset=utf-8&gt;&lt;link rel=stylesheet href=War-Archives/archive.css&gt;&lt;main&gt;&lt;section id=home&gt;&lt;/section&gt;&lt;section id=detail hidden&gt;&lt;/section&gt;&lt;/main&gt;&lt;script src=War-Archives/live.js&gt;&lt;/script&gt;"></iframe><div id="warOriginal"></div>'
}
function shareArchive(i){return poster(db.history[i],true)}
function archiveQuery(n,t,q){
 if(arguments.length){filterN=n;todayOnly=t;searchName=q}
 return {n:filterN,t:todayOnly,q:searchName}
}
function archiveSource(){
 return games().map(h=>({
 day:new Date(h.date).toLocaleDateString("sv-SE"),lady:!!h.lady,sword:!!h.sword,shifts:h.mode?(h.deck||[]).slice(0,h.r).map(v=>typeof v==='boolean'?v:null):[],cast:[...(h.good||[]),...(h.bad||[])].map(esc),index:db.history.indexOf(h),names:h.names.map(esc),roles:h.names.map((_,k)=>esc(h.roles?.[k]||'暂无记录')),
 sides:h.names.map((_,k)=>side(h,k)),date:h.date?esc(shortDate(h)):'暂无记录',
 duration:h.date&&h.end&&h.end>=h.date?Math.round((h.end-h.date)/60000)+' 分钟':'暂无记录',
 w:esc(h.w||''),why:esc(h.why||''),kill:h.kill,mode:h.mode,
 logs:h.logs.map(a=>({r:a.r,l:a.l,team:a.team,no:a.unknown?null:a.no,f:a.f,ok:a.ok,
 by:String(a.by||'').split(/[ ,，]+/).map(Number).filter(n=>a.team.includes(n)),holder:a.holder,target:a.target,claim:swordClaims[a.claim]||''})),
 checks:(h.checks||[]).map(c=>({r:c.r,from:c.from,to:c.to,claim:['','正义方','邪恶方','拒绝声明'][c.claim]||''}))
 }))
}
function archiveTools(i){
 const h=db.history[i],area=el('warOriginal')

 area.innerHTML=h?'<div class="book" data-match="'+i+'">'+btn('纠正记录','editRecord('+i+')')+btn('删除对局','removeMatch('+i+')')+'<details><summary>完整任务记录</summary>'+report(h,true)+'</details>'+(h.memo?'<details><summary>本机笔记</summary>'+esc(h.memo)+'</details>':'')+'</div>':''
}
const pct=(w,n)=>n?Math.round(100*w/n)+'%':'—'
function ranking(role=false,history=games()){
 let map=new Map()
 for(let h of history)h.names.forEach((n,i)=>{
 const pid=rootPlayer(h.player_ids[i]);n=regLabel(registered(pid));const key=role?h.roles[i]:pid;if(!key)return
 let a=map.get(key)||{key:role?key:n,pid,total:0,known:0,wins:0,good:0,gw:0,evil:0,ew:0,rides:0,votes:0,yes:0,roles:new Map(),list:[]}
 a.total++
 let f=side(h,i),win=f===h.w
 if(f){a.known++;a.wins+=+win;if(f==='正义'){a.good++;a.gw+=+win}else{a.evil++;a.ew+=+win}}
 for(let row of h.logs){if(!row.unknown){a.votes++;a.yes+=+!row.no.includes(i+1)}if(row.f!==null&&row.team.includes(i+1))a.rides++}
 let label=role?n:h.roles[i]||'未揭晓',r=a.roles.get(label)||[0,0];r[0]+=+!!f;r[1]+=+win;a.roles.set(label,r)
 a.list.push(shortDate(h)+'　'+h.names.length+'人　'+(i+1)+'号 · '+label+' · '+(f?(win?'胜':'负'):'未知'))
 map.set(key,a)
 })
 return [...map.values()].sort((a,b)=>b.wins/(b.known||1)-a.wins/(a.known||1)||b.total-a.total)
}
function download(i){
 let rows=i===2?[['时间','人数','胜方','结果','成功','失败','失败票','刺杀目标','湖中女神次数','用剑次数','身份'],...games().map(h=>[dateLabel(h),h.names.length,h.w,h.why,h.logs.filter(a=>a.ok).length,h.logs.filter(a=>a.f!==null&&!a.ok).length,h.logs.reduce((s,a)=>s+(a.f||0),0),h.names[h.kill-1]||'',h.checks?.length||0,h.logs.filter(a=>a.target).length,h.names.map((n,j)=>n+' '+(h.roles[j]||'?')).join(' / ')])]:[['名称','场次','已知身份','胜','胜率','正义场次','正义方胜','邪恶场次','邪恶方胜'],...ranking(i===3).map(a=>[a.key,a.total,a.known,a.wins,pct(a.wins,a.known),a.good,a.gw,a.evil,a.ew])]
 const data=i?'\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'):JSON.stringify({schema:'realm1',games:db.history,parties:db.parties,pool:poolList(),registry:db.registry})
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:i?'text/csv':'application/json'}));a.download='Avalon-'+['备份.json','胜率.csv','对局.csv','角色.csv'][i];a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function convert(h){
 const names=Array.from({length:h.playerCount},(_,i)=>h.identities[i]?.name||'座位'+(i+1)),seat=n=>Number.parseInt(n)||names.indexOf(n)+1
 const date=!h.startTime?Date.parse(h.date+"T12:00:00+08:00")+h.index:Date.parse((String(h.startTime).includes(':')&&!String(h.startTime).includes('-')?h.date+' ':'')+(h.startTime||h.date))
 let logs=h.missions.map(m=>({r:m.round,l:seat(m.leader)||'?',team:m.team.map(seat).filter(Boolean),unknown:true,no:[],ok:['success','good',true,'成功'].includes(m.result),f:m.failCount??(m.result==='success'?0:1),by:m.failVoters?.map(seat).filter(Boolean).join(' ')||''}))
 return {original:h,names,date,dateOnly:h.startTime?'':h.date,end:Date.parse(h.endTime)||null,w:h.winner==='good'?'正义':'邪恶',roles:names.map((_,i)=>h.identities[i]?.role||''),factions:names.map((_,i)=>({good:'正义',evil:'邪恶'})[h.identities[i]?.faction]||''),why:'原版导入',kill:seat(h.assassinTarget),logs,r:Math.max(1,...logs.map(a=>a.r)),stage:'done'}
}
function normalizeSides(h){
 if(Array.isArray(h.names))h.names=h.names.map(n=>n==='振宇'?'振宁':n)
 const role=v=>typeof v==='string'&&v.includes('兰斯洛特')?(/[蓝正]/.test(v)?'正义兰斯洛特':/[红反邪]/.test(v)?'邪恶兰斯洛特':v):v
 for(const k of ['roles','good','bad'])if(Array.isArray(h[k]))h[k]=h[k].map(role)
 if(h.guesses)for(const k of Object.keys(h.guesses))h.guesses[k]=role(h.guesses[k])
 const fix=v=>typeof v==='string'?v.replace(/正方|好人/g,'正义').replace(/反方|坏人/g,'邪恶'):v
 for(let k of ['w','why'])if(h[k])h[k]=fix(h[k])
 if(h.factions)h.factions=h.factions.map(fix)
 for(let c of h.checks||[])c.claim=fix(c.claim)
 for(let e of h.events||[])e.event=fix(e.event)
 return h
}
function validate(h){
 normalizeSides(h)
 const num=n=>Number.isInteger(n)&&n>=1&&n<=10
 if(!Array.isArray(h.names)||!num(h.names.length)||!h.names.every(n=>typeof n==='string')||!Array.isArray(h.roles)||!Number.isFinite(h.date)||!['正义','邪恶'].includes(h.w)||!num(h.r)||h.r>5||!Array.isArray(h.logs))throw Error()
 if(!h.factions){if(!Array.isArray(h.good)||!Array.isArray(h.deck))throw Error()}
 for(let a of h.logs){if(!num(a.r)||!(num(a.l)||a.l==='?')||!a.team.every(num)||!a.no.every(num)||![a.target,a.holder,a.f].every(v=>v==null||v===0||num(v)))throw Error()}
 for(let key of ['roles','good','factions'])if(h[key]?.some(n=>n&&typeof n!=='string'))throw Error()
 for(let v of [h.why,h.roles,h.checks?.map(c=>[c.r,c.from,c.to,c.claim]),h.lady,h.mode,h.factions,h.deck,h.good,h.logs,h.follow])if(/[<>&]/.test(JSON.stringify(v)))throw Error()
 return h
}
async function importData(file,quiet=false){
 if(!file)return
 try{
 let d=JSON.parse((await file.text()).replace(/^\uFEFF/,''));if(!['avalon-export-v1','realm1'].includes(d.schema))throw Error()
 let ids=new Set(db.history.map(h=>h.date)),rows=d.games.map(h=>validate(d.schema==='realm1'?h:convert(h))).filter(h=>{if(ids.has(h.date)||db.history.some(x=>x.original&&h.original&&x.original.date===h.original.date&&x.original.index===h.original.index&&x.original.startTime===h.original.startTime))return false;ids.add(h.date);return true})
 const merged={...db,history:[...db.history,...rows].sort((a,b)=>b.date-a.date),pool:[...new Set([...poolList(),...(d.pool||[]).filter(n=>typeof n==='string')])]}
 if(Array.isArray(d.parties)){
  merged.parties=[...(db.parties||[])]
  for(const p of d.parties)if(typeof p?.id==='string'&&Number.isFinite(p.date)&&!merged.parties.some(x=>x.id===p.id))merged.parties.push({id:p.id,date:p.date,end:Number.isFinite(p.end)?p.end:Math.max(p.date,...rows.filter(x=>x.party===p.id).map(x=>x.end||x.date))})
  merged.parties.sort((a,b)=>a.date-b.date)
 }
 merged.registry=structuredClone(db.registry)
 const reg=merged.registry,uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v)
 if(d.registry){
  if(!db.history.length&&!g&&!db.lastSeats&&reg.players.every(p=>defaultRoster.includes(p.name)&&!p.archived&&!p.note&&!p.aliases))reg.players=[]
  for(const p of d.registry.players){
   if(!uuid(p.player_id)||typeof p.name!=='string'||!p.name.trim()||!Number.isInteger(p.avatar)||p.avatar<0||p.avatar>15||p.aliases&&!Array.isArray(p.aliases))throw Error()
   if(!reg.players.some(x=>x.player_id===p.player_id))reg.players.push(p)
  }
  for(const p of reg.players)rootPlayer(p.player_id,reg)
  for(const m of d.registry.merges||[])if(!reg.merges.some(v=>v.source===m.source))reg.merges.push(m)
 }else for(const n of d.pool||[])if(typeof n==='string'&&!reg.players.some(p=>p.name===n))registerName(n,reg)
 for(const h of rows){
  if(!d.registry)delete h.player_ids
  if(!uuid(h.game_id)||db.history.some(x=>x.game_id===h.game_id))h.game_id=registryId()
  bindSeats(h,reg)
 }
 snapshotRealm('导入前');store.realm=JSON.stringify(merged);db=merged;setupState=undefined;if(!quiet||page==='history')render();if(!quiet)tablePrompt('新增 '+rows.length+' 局，重复时间已跳过')
 }catch{tablePrompt('导入未完成，请检查备份格式和浏览器存储空间。')}
}
function replayPanel(h,i){
 if(!h.logs.length)return ''
 return '<details><summary>逐次回放 · '+h.logs.length+' 次提案</summary><input aria-label="回放进度" type=range min=1 max="'+h.logs.length+'" value=1 oninput="frame('+i+',this.value)"><div id="frame'+i+'">'+frameHTML(h,1)+'</div></details>'
}
function frameHTML(h,n){
 let a=h.logs[n-1]
 return '<article>'+roundTitle(a.r)+'　♛ '+a.l+' → '+a.team.join(' · ')+'<p>'+(a.unknown?'原版未收录逐人票型':h.names.map((x,i)=>'<span class="'+(a.no.includes(i+1)?'red':'blue')+'">'+esc(x)+(a.no.includes(i+1)?' ×':' ✓')+'</span>').join('　'))+'</p>'+(a.f===null?'否决':a.ok?'成功':'失败')+missionSummary(a)+'</article>'
}
function frame(i,n){el('frame'+i).innerHTML=frameHTML(db.history[i],+n)}
function editRecord(i){
 let h=db.history[i],dlg=document.createElement('dialog')
 dlg.innerHTML='<h2>纠正战报</h2><select id="winner">'+opt(['正义','邪恶'],h.w==='邪恶'?1:0)+'</select>'+h.names.map((n,j)=>'<label>'+(j+1)+'<input id="nickname'+j+'" value="'+esc(n)+'"></label>').join('')+h.logs.map((a,j)=>a.unknown?'':'<label>'+roundTitle(a.r)+' · '+a.l+'号组队　反对座号<input id="nay'+j+'" value="'+a.no.join(' ')+'"></label>').join('')+h.logs.map((a,j)=>a.f?'<label>'+roundTitle(a.r)+' · '+a.f+' 张失败牌 · 提交座号<input id="submitters'+j+'" placeholder="暂无记录，多个座号用空格分隔" value="'+esc(a.by||'')+'"></label>':'').join('')+'<p>修改票型须保留实际发车结果。</p><footer><button>确认保存</button><button>取消</button></footer>'
 document.body.append(dlg);dlg.onclose=()=>dlg.remove()
 let [yes,no]=dlg.querySelectorAll('button');no.onclick=()=>dlg.close()
 yes.onclick=()=>{
 let names=h.names.map((_,j)=>read('nickname'+j).trim())
 if(names.some(n=>!n)||new Set(names).size!==names.length)return tablePrompt('昵称重复或空白')
 let logs=structuredClone(h.logs)
 for(let [j,a] of logs.entries()){
 if(a.f){
 const ids=read('submitters'+j).trim().split(/[ ,，]+/).filter(Boolean).map(Number)
 if((ids.length||a.by)&&(ids.length!==a.f||new Set(ids).size!==ids.length||ids.some(n=>!a.team.includes(n))))return tablePrompt(roundTitle(a.r)+'请填写对应数量的出征座号')
 a.by=ids.join(' ')
 }
 if(a.unknown)continue
 let nay=read('nay'+j).trim().split(/[ ,，]+/).filter(Boolean).map(Number)
 if(new Set(nay).size!==nay.length||nay.some(n=>!Number.isInteger(n)||n<1||n>names.length)||(nay.length*2>=names.length)!==(a.f===null))return tablePrompt('请检查反对座号与发车结果')
 a.no=nay
 }
 let w=+read('winner')?'邪恶':'正义'
 const ids=h.player_ids.slice()
 for(let k=0;k<names.length;k++)if(names[k]!==h.names[k]){
 const hits=db.registry.players.filter(p=>!p.merged_into&&(p.name===names[k]||regLabel(p)===names[k]))
 if(hits.length>1)return tablePrompt('重名玩家请使用名册中的昵称·ID前六位')
 ids[k]=hits[0]?.player_id||null
 }
 if(new Set(ids.filter(Boolean).map(id=>rootPlayer(id))).size!==ids.filter(Boolean).length)return tablePrompt('同一玩家不能重复入座')
 const player_ids=ids.map((id,k)=>id||registerName(names[k]).player_id)
 if(applyRevision(h,{...h,player_ids,names,logs,why:w===h.w?h.why:'赛后修正',w},'纠正记录'))dlg.close()
 }
 dlg.showModal()
}


function removeMatch(i){
 const h=db.history[i],d=document.createElement('dialog')
 d.innerHTML='<h2>删除这局记录？</h2><p>'+esc(dateLabel(h))+'　'+h.names.length+'人 · '+esc(h.w)+'方胜</p><p>'+h.names.map(esc).join('、')+'</p><p>仅删除本机记录，玩家统计会重新计算。可在最近删除中恢复。</p><footer><button autofocus>取消</button><button class="danger">确认删除</button></footer>'
 document.body.append(d);d.onclose=()=>d.remove()
 const [cancel,ok]=d.querySelectorAll('button')
 cancel.onclick=()=>d.close()
 ok.onclick=()=>{
 snapshotRealm('删除前');const updated={...db,trash:[h,...(db.trash||[])],pool:poolList(),history:db.history.filter(row=>row!==h)}
 try{store.realm=JSON.stringify(updated)}catch{return tablePrompt('空间不足，未删除。请先导出备份')}db=updated;d.close();render()
 }
 d.showModal()
}
let scoreOrder=1,expandedRanks=false,roleRanks=false,spanDays=0
const statTitles=['场次','胜率','正义方胜率','邪恶方胜率','挡刀率','梅林被刺率','关键投票','带队通过','首轮上车']
function metrics(a,history){
 let streak=0,max=0,current=0,latest=true
 let pairs=[[a.gw,a.good],[a.ew,a.evil],[0,0],[0,0],[0,0],[0,0],[0,0]]
 function count(k,y){pairs[k][1]++;pairs[k][0]+=Number(y)}
 for(const h of history){
 const i=h.player_ids.findIndex(id=>rootPlayer(id)===a.pid),seat=i+1
 if(i<0)continue
 const f=side(h,i),win=f===h.w
 if(f){
 streak=win?streak+1:0;max=Math.max(max,streak)
 if(latest&&win)current++;else latest=false
 if(h.kill>0&&f==='正义'){
 if(h.roles[i]==='梅林')count(3,h.kill===seat)
 else count(2,win&&h.kill===seat)
 }}
 for(const row of h.logs){
 if(row.l===seat)count(5,row.f!==null)
 if(row.f===null)continue
 if(row.r===1)count(6,row.team.includes(seat))
 if(f&&row.r>=3&&!row.unknown)count(4,!row.no.includes(seat)===(f==='正义'?!!row.ok:!row.ok))
 }}
 const scores=[a.total,a.known?a.wins/a.known:-1,...pairs.map(([w,n],i)=>n>=(i===2?4:i===3?2:1)?w/n:-1)]
 return {...a,current,max,pairs,scores}
}
function leaders(){
 const history=games().filter(h=>!spanDays||Date.now()-h.date<spanDays*86400000)
 const list=ranking(roleRanks,history).filter(a=>(roleRanks||a.total>=minimum)&&(roleRanks||a.key.includes(searchName))).map(a=>roleRanks?{...a,scores:[a.total,a.wins/(a.known||1)]}:metrics(a,history)).sort((a,b)=>b.scores[scoreOrder]-a.scores[scoreOrder]||b.total-a.total)
 return filters()+'<section class="profiles"><header>'+btn('个人数据','roleRanks=false;render()',!roleRanks)+btn('角色榜','roleRanks=true;scoreOrder=1;render()',roleRanks)+'<select aria-label="统计周期" onchange="spanDays=+this.value;render()">'+[0,7,15,30].map(n=>'<option value="'+n+'" '+(n===spanDays?'selected':'')+'>'+(n?'近 '+n+' 天':'全部日期')+'</option>').join('')+'</select><select aria-label="排序指标" onchange="scoreOrder=+this.value;render()">'+opt(statTitles.slice(0,roleRanks?2:9),scoreOrder)+'</select></header><p>'+history.length+' 局 · '+list.length+(roleRanks?' 个角色':' 位玩家')+'　按'+statTitles[scoreOrder]+'排序</p>'+ (list.slice(0,expandedRanks?undefined:8).map((a,i)=>{
 const rate=k=>a.scores[k]<0?'—':Math.round(a.scores[k]*100)+'%'
 return '<details class="folio"><summary><em>'+String(i+1).padStart(2,'0')+'</em><b>'+esc(a.key)+'</b><small>'+a.total+' 局 · '+a.wins+' 胜</small><strong>'+rate(1)+'</strong><small>'+(scoreOrder>1?statTitles[scoreOrder]+' '+rate(scoreOrder):roleRanks?'角色胜率':'最高 '+a.max+' 连胜')+'</small></summary>'+
 (roleRanks?'':'<p>当前 '+a.current+' 连胜　·　赞成 '+pct(a.yes,a.votes)+'　·　出任务 '+a.rides+' 次</p><div class="figures">'+a.pairs.map(([w,n],k)=>'<div>'+statTitles[k+2]+'<b>'+rate(k+2)+'</b>'+w+' / '+n+'</div>').join('')+'</div><p>关键投票从第三轮起统计已发车的提案。挡刀和梅林被刺分别满 4 次、2 次刺杀样本后显示比率。</p>')+
 '<div class="matchRows">'+a.list.map(v=>'<div>'+esc(v)+'</div>').join('')+'</div><h3>'+(roleRanks?'玩家':'角色')+'表现</h3>'+[...a.roles].map(([name,[t,w]])=>'<details><summary>'+esc(name)+'　'+w+' 胜 / '+t+' 局　'+pct(w,t)+'</summary>'+a.list.filter(l=>l.includes(' · '+name+' · ')).map(esc).join('<br>')+'</details>').join('')+'</details>'
 }).join('')||'<p>没有符合筛选条件的记录</p>')+(list.length>8?btn(expandedRanks?'收起':'查看全部','expandedRanks=!expandedRanks;render()'):'')+'</section>'
}

function shortDate(h){
 const d=new Date(h.date),z=n=>String(n).padStart(2,'0')
 return h.dateOnly||d.getFullYear()+'.'+z(d.getMonth()+1)+'.'+z(d.getDate())+'　'+z(d.getHours())+':'+z(d.getMinutes())
}
function summaryTotals(){
 const n=db.history.length,j=db.history.filter(h=>h.w==='正义').length
 return '<article class="totals"><div>累计对局<b>'+n+' 局</b></div><div>'+scoreCrest(true)+'正义方胜率<b>'+pct(j,n)+'</b>'+j+' 胜</div><div>'+scoreCrest(false)+'邪恶方胜率<b>'+pct(n-j,n)+'</b>'+(n-j)+' 胜</div><meter min="0" max="'+(n||1)+'" value="'+j+'"></meter></article>'
}
function matchSummary(h){
 const a=h.logs.filter(l=>l.f!==null),j=a.filter(l=>l.ok).length
 return '<summary class="matchTitle"><span>'+esc(shortDate(h))+'　'+h.names.length+' 人</span><b class="'+(h.w==='正义'?'blue':'red')+'">'+h.w+'方胜利</b><strong>'+scoreCrest(true)+j+' : '+(a.length-j)+scoreCrest(false)+'</strong><small>'+esc(h.why||'任务结算')+'</small><div>'+h.names.map(n=>'<span>'+esc(n)+'</span>').join('')+'</div></summary>'
}
