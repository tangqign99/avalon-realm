const uid=()=>parent.registryId(),good='正义',bad='邪恶',na='暂无记录'
const roles=['梅林','派西维尔','忠臣','刺客','莫甘娜','奥伯伦','莫德雷德','正义兰斯洛特','邪恶兰斯洛特','爪牙','混子']
function player(name,avatar){return {player_id:uid(),name,avatar,note:'',archived:false,merged_into:null}}

let db=parent.registryData()
function syncTheme(){document.body.classList.toggle('paper',parent.document.body.dataset.theme==='paper')}
syncTheme()
document.documentElement.style.overflow='hidden'
document.body.insertAdjacentHTML('beforeend','<dialog id="modal"></dialog>')
new ResizeObserver(()=>{if(frameElement)frameElement.style.height=Math.ceil(document.querySelector('main').getBoundingClientRect().height+8)+'px'}).observe(document.querySelector('main'))
const find=id=>db.players.find(p=>p.player_id===id)
function root(id){while(find(id)?.merged_into)id=find(id).merged_into;return id}
const active=()=>db.players.filter(p=>!p.merged_into&&!p.archived)
const validSide=s=>[good,bad].includes(s)
function rebuild(){
 reviewCache=null
 honorEvents=new Map()
 for(const e of db.game_events){
  if(!honorEvents.has(e.game_id))honorEvents.set(e.game_id,[])
  honorEvents.get(e.game_id).push(e)
 }
 const finished=new Map(db.games.filter(g=>g.status==='completed').map(g=>[g.game_id,g]))
 records=new Map()
 for(const row of db.game_players){
  const game=finished.get(row.game_id);if(!game)continue
  const id=root(row.player_id),valid=validSide(row.side)&&validSide(game.winner)
  if(!records.has(id))records.set(id,[])
  records.get(id).push({...row,...game,valid,won:valid?row.side===game.winner:null})
 }
 for(const a of records.values())a.sort((x,y)=>y.ended_at.localeCompare(x.ended_at))
 db.player_achievements=db.players.filter(p=>!p.merged_into).flatMap(p=>honors(p.player_id))
 try{
  const prev=JSON.parse(localStorage.medalLevels||'null')
  const now=Object.fromEntries(db.player_achievements.map(m=>[JSON.stringify([m.player_id,m.title]),m.tier]))
  if(prev&&Object.keys(now).some(k=>now[k]>(prev[k]||0)))parent.cue('honor')
  localStorage.medalLevels=JSON.stringify(now)
 }catch{}
}
let records,honorEvents
const rows=id=>records.get(root(id))||[]
function stats(a){let games=a.filter(r=>r.valid),n=games.length,w=games.filter(r=>r.won).length;return {count:a.length,n,w,rate:n?w/n:null}}
const percent=n=>n==null?na:Math.round(n*100)+'%'
function trophies(id){
 const result=[],a=rows(id).slice().reverse()
 function medal(title,rule,measure){
  const levels=[3,6,10]
  let value=0
  const dates=[]
  for(const r of a){
   value=measure(r,value)
   while(dates.length<3&&value>=levels[dates.length])dates.push(date(r))
  }
  const tier=dates.length
  result.push({player_id:id,title,rule,levels,tier,dates,grade:['','铜','银','金'][tier],goal:levels[Math.min(tier,2)],value,at:dates.at(-1)||''})
 }
 const count=(title,rule,test)=>medal(title,rule,(r,v)=>v+Number(!!test(r)))
 let hidden=0
 medal('神隐梅林','作为梅林连续躲过刺杀',(r,v)=>{
  if(r.role==='梅林'&&r.kill)hidden=Number(r.kill)===r.seat?0:hidden+1
  return Math.max(v,hidden)
 })
 const guard=r=>r.won&&r.side===good&&r.role&&r.role!=='梅林'&&Number(r.kill)===r.seat
 count('替梅林挡枪','正义方非梅林被刺中，正义方获胜',guard)
 count('以假乱真','以派西维尔身份成功挡枪',r=>r.role==='派西维尔'&&guard(r))
 count('命运双骑','担任兰斯洛特，发生阵营互换后最终获胜',r=>r.role?.includes('兰斯洛特')&&r.swaps>0&&r.won)
 count('一击定局','担任刺客刺中梅林并获胜',r=>r.role==='刺客'&&r.won&&r.side===bad&&r.kill&&db.game_players.some(p=>p.game_id===r.game_id&&p.seat===Number(r.kill)&&p.role==='梅林'))
 const feats=new Map(a.map(r=>{
  const events=honorEvents.get(r.game_id)||[]
  const missions=new Map(events.filter(e=>e.type==='mission').map(e=>[e.round,e]))
  let led=0,unanimous=false,infiltrated=false,decisive=false
  let quests=0,warned=false,veto=false
  const lake=events.some(e=>e.type==='lake'&&e.from===id&&e.to&&e.claim==='邪恶方'&&missions.get(e.round)?.sides?.[e.to]===bad)
  const size=db.game_players.filter(p=>p.game_id===r.game_id).length
  for(const e of events){
   if(e.type!=='proposal'||!e.team?.length)continue
   const m=missions.get(e.round),on=e.team.includes(id),own=e.leader===id
   const votes=Object.values(e.votes||{})
   const opposed=!own&&e.sides?.[id]===good&&e.votes?.[id]===false
   if(!e.accepted){
    const need=e.round===4&&size>=7?2:1
    if(e.accepted===false&&opposed&&votes.length===size&&votes.every(v=>typeof v==='boolean')&&votes.filter(Boolean).length===Math.floor(size/2)&&e.team.filter(p=>e.sides[p]===bad).length>=need)veto=true
    continue
   }
   if(opposed&&m?.success===false)warned=true
   if(own&&votes.length===size&&votes.every(v=>v===true))unanimous=true
   if(m?.success===true){
    if(on&&e.sides?.[id]===good)quests++
    if(own&&e.sides?.[id]===good)led++
    if(!own&&e.sides?.[id]===good&&votes.length===size&&votes.every(v=>typeof v==='boolean')&&e.votes[id]&&votes.filter(Boolean).length===Math.floor(size/2)+1)decisive=true
   }
   if(on&&e.sides?.[id]===bad&&e.sides[e.leader]===good&&m?.success===false&&m.target!==id&&m.fail_submitters?.includes(id))infiltrated=true
  }
  const comeback=r.won&&r.side===good&&[1,2].every(k=>missions.get(k)?.success===false)&&[3,4,5].every(k=>missions.get(k)?.success===true)
  return [r.game_id,{led,unanimous,infiltrated,decisive,comeback,quests,warned,veto,lake}]
 }))
 const feat=(title,rule,key,min=1)=>count(title,rule,r=>feats.get(r.game_id)[key]>=min)
 feat('众望所归','本人带队获得全票赞成','unanimous')
 feat('常胜队长','单局以正义方队长身份带队完成 2 次成功任务','led',2)
 feat('关键一票','正义方赞成他人提案，改票即可否决，且任务成功的局数','decisive')
 feat('暗度陈仓','邪恶方随正义方队长出征，本人出败且任务失败，排除被剑翻转','infiltrated')
 feat('绝境翻盘','前两轮任务失败，后三轮全部成功，最终以正义方获胜','comeback')
 feat('湖光识影','持湖中女神查验后声明邪恶方，且目标在该轮确属邪恶方','lake')
 feat('三战告捷','单局以正义方身份出征并成功 3 次','quests',3)
 feat('提前示警','正义方反对他人提案，该队仍发车且任务失败','warned')
 feat('力挽狂澜','正义方关键反对票否决他人提案，队中邪恶人数达到破坏门槛','veto')
 return result
}
function honors(id){return trophies(id).filter(x=>x.at)}
function trophyUI(id){
 return '<div class="trophies">'+trophies(id).sort((a,b)=>b.tier-a.tier).map(m=>{
  const next=m.tier===3?'已达金级':'下一档 '+['铜','银','金'][m.tier]+' · '+m.value+' / '+m.goal
  return '<div class="'+(m.at?'earned':'')+'"><i class="metal'+m.tier+'">'+(m.grade||'⚜')+'</i><div><b>'+m.title+'</b><small>'+m.rule+'</small><small>'+m.levels.map((n,i)=>'铜银金'[i]+' '+n).join('　')+'</small><small>'+(m.at?m.grade+'级 · '+m.at+'　':'')+next+'</small>'+(m.detail?'<small>'+m.detail+'</small>':'')+'<progress max="'+m.goal+'" value="'+(m.tier===3?m.goal:m.value)+'"></progress></div></div>'
 }).join('')+'</div>'
}
function save(){rebuild();parent.persistRegistry(db)}
function merge(source,target){
 if(!find(source)||!find(target)||source===target||root(source)!==source||root(target)!==target||find(target).archived)throw Error('请选择独立的有效档案')
 const occupied=new Set(db.game_players.filter(r=>root(r.player_id)===source).map(r=>r.game_id))
 if(db.game_players.some(r=>root(r.player_id)===target&&occupied.has(r.game_id)))throw Error('两人曾在同一局占用不同座位，无法合并。')
 find(source).merged_into=target
 db.merges.push({source,target,at:new Date().toISOString()})
 db.draft=[...new Set(db.draft.map(root))]
 save()
}
function pair(a,b){
 const shared=rows(a).map(x=>[x,rows(b).find(y=>y.game_id===x.game_id)]).filter(([x,y])=>y)
 let same=[],diff=[],agree=0,total=0
 for(const [x,y] of shared){
  if(x.valid&&y.valid)(x.side===y.side?same:diff).push(x)
  for(const e of db.game_events)if(e.game_id===x.game_id&&e.type==='proposal'){
   let l=e.votes?.[x.player_id],r=e.votes?.[y.player_id]
   if(typeof l==='boolean'&&typeof r==='boolean'){total++;if(l===r)agree++}
  }
 }
 return {count:shared.length,same:stats(same),diff:stats(diff),agree,total}
}

const dimensions=[
 ['投票判断','正义方对他人提案的投票是否符合任务安全方向。'],
 ['关键表决','上述投票中，自己改票能逆转表决结果的部分。'],
 ['组队方向','正义方带安全队，邪恶方带具备破坏条件的队。'],
 ['提案通过','本人带队通过表决的次数，含无法判断队伍安全性的提案。'],
 ['潜入出征','邪恶方每局只取最高分，按局平均。正义方带队时，未获提名 50，提名未通过 65，成功上车 80，本人出败且任务失败 90。破坏后再潜入 94，随正义方两次、三次破坏分别为 97、100。未记名或被剑翻转不计个人破坏。'],
 ['对局胜率','按个人最终阵营计算。']
]
const signed=n=>(n>0?'+':'')+Number(n.toFixed(1))
function reviewGame(r,events,seats){
 const id=r.player_id,turn={},lines=[],axes=dimensions.map(()=>[0,0])
 const count=(i,v)=>{axes[i][0]+=Number(v);axes[i][1]++}
 let best=0,broken=false,strikes=0
 const missions=new Map(events.filter(e=>e.type==='mission').map(e=>[e.round,e]))
 let votes=0,weight=0,lead=0,finish=0
 for(const e of events){
  if(e.type!=='proposal')continue
  const k=turn[e.round]=(turn[e.round]||0)+1
  const team=e.team||[],side=e.sides||{},own=e.leader===id,chosen=team.includes(id)
  const need=e.round===4&&seats.size>=7?2:1
  const b=team.filter(p=>side[p]===bad).length,u=team.filter(p=>!validSide(side[p])).length
  const extra=e.swordRule&&(!e.swordOwner||side[e.swordOwner]!==good)?1:0
  const safe=!team.length?null:b>=need?false:b+u+extra<need?true:null
  const vote=e.votes?.[id],yes=Object.values(e.votes||{}).filter(Boolean).length
  const prefix=e.round+'轮'+k+'提 · '+(seats.get(e.leader)||'?')+'号带 '+team.map(p=>seats.get(p)||'?').join('·')
  let label='不计',detail=''
  if(team.length&&side[id]===bad&&validSide(side[e.leader])&&typeof e.accepted==='boolean'){
   const m=missions.get(e.round),infiltrate=side[e.leader]===good
   const sabotage=chosen&&e.accepted&&m?.success===false&&m.target!==id&&m.fail_submitters?.includes(id)
   if(infiltrate){
    const level=chosen&&e.accepted?(broken?94:80):broken?0:chosen?65:50
    best=Math.max(best,level)
    if(sabotage)best=Math.max(best,++strikes===1?90:strikes===2?97:100)
   }
   if(sabotage)broken=true
  }
  if(own&&k<5&&typeof e.accepted==='boolean')count(3,e.accepted)
  if(k>=5)detail='第五提案，跳过组队和表决'
  else if(!validSide(side[id])||safe===null)detail='阵营、队伍或用剑影响不明'
  else if(own){
   const right=(side[id]===good)===safe
   count(2,right);lead+=right?1:-1;label=right?'组队 +1':'组队 −1';detail='本人提案 · '+(safe?'安全':'可破坏')
  }else if(side[id]!==good)detail='邪恶方投票动机未知'
  else if(typeof vote!=='boolean'||Object.keys(e.votes).length!==seats.size)detail='票型不全'
  else{
   const pivot=yes===Math.floor(seats.size/2)+Number(vote),right=vote===safe,w=pivot?3:1
   count(0,right);if(pivot)count(1,right)
   votes+=right?w:-w;weight+=w;label=(pivot?'关键':'投票')+(right?' +':' −')+w
   detail=(safe?'安全':'可破坏')+' · '+(vote?'赞成':'反对')+' · '+yes+'∶'+(seats.size-yes)
  }
  lines.push([prefix,detail+' · '+(chosen?'入队':'未入队')+' · '+(e.accepted?'通过':'否决')+' · '+(typeof vote==='boolean'?vote?'赞成':'反对':'票型未知'),label])
 }
 if(best){
  axes[4]=[best,1]
  lines.push(['潜入出征',({50:'未获提名',65:'提名未通过',80:'成功上车',90:'潜入并破坏',94:'破坏后再潜入',97:'两次潜入并破坏',100:'三次潜入并破坏'})[best],best+' 分'])
 }
 const won=r.valid?(r.won?3:-3):0
 if(r.valid)count(5,r.won)
 if(r.kill&&[...seats.values()].includes(Number(r.kill))&&r.valid){
  const target=Number(r.kill)===r.seat
  if(r.role==='刺客')finish=r.winner===bad?2:-2
  else if(r.role==='梅林')finish=target?-2:2
  else if(r.role&&target&&r.side===good&&r.won)finish=1
  lines.push(['刺杀 · '+Number(r.kill)+'号',r.role==='刺客'?'刺客结算':r.role==='梅林'?'梅林结算':finish?'挡刀结果':'未计分',signed(finish)])
 }
 const v=weight?3*votes/weight:0,l=axes[2][1]?2*lead/axes[2][1]:0
 return {axes,lines,total:v+l+finish+won,summary:'投票 '+signed(v)+'　组队 '+signed(l)+'　刺杀 '+signed(finish)+'　胜负 '+signed(won)}
}
let reviewCache=null
function buildReviews(){
 const events=new Map(),seats=new Map()
 for(const e of db.game_events){if(!events.has(e.game_id))events.set(e.game_id,[]);events.get(e.game_id).push(e)}
 for(const p of db.game_players){if(!seats.has(p.game_id))seats.set(p.game_id,new Map());seats.get(p.game_id).set(p.player_id,p.seat)}
 function individual(id){
 const games=rows(id).map(r=>reviewGame(r,events.get(r.game_id)||[],seats.get(r.game_id)))
 const axes=dimensions.map(([label,rule],i)=>{
  let n=0,hits=0,rateSum=0
  const links=[]
  games.forEach((g,j)=>{const [a,b]=g.axes[i];if(b){n+=b;hits+=a;rateSum+=a/b;links.push(j)}})
  return {label,rule,n,hits,links,score:!n?null:Math.round(i===4?rateSum/n:40+60*(rateSum+2.5)/(links.length+5))}
 })
 return {games,axes}
 }
 const reviews=new Map([...records.keys()].map(id=>[id,individual(id)]))
 for(const i of dimensions.keys()){
  const group=[...reviews.values()].map(r=>r.axes[i])
  const peers=group.filter(a=>a.links.length>=3)
  const mean=f=>peers.reduce((sum,a)=>sum+f(a),0)/peers.length
  const avg=peers.length?mean(a=>a.score):0
  const spread=peers.length?Math.max(6,Math.sqrt(mean(a=>(a.score-avg)**2))):6
  for(const a of group){
   const n=a.links.length
   if(!n)continue
   a.base=a.score
   a.peerCount=peers.length
   if(peers.length<2)continue
   const z=(a.base-avg)/spread*Math.sqrt(n/(n+5))
   a.relative=Math.min(100,Math.max(0,70+25*z))
   a.score=Math.round(.6*a.base+.4*a.relative)
  }
 }
 return reviews
}
function reviewSet(id){
 if(!reviewCache)reviewCache=buildReviews()
 return reviewCache.get(root(id))||{games:[],axes:dimensions.map(([label,rule])=>({label,rule,n:0,hits:0,links:[],score:null}))}
}
function goEvidence(i){
 const d=document.getElementById('evidence'+i)
 if(d){d.open=true;d.scrollIntoView({block:'start'})}
}
function radar(id,review){
 const a=review.axes,pt=(i,r)=>[180+Math.sin(i*Math.PI/3)*r,152-Math.cos(i*Math.PI/3)*r]
 const ring=r=>a.map((_,i)=>pt(i,r).join(',')).join(' ')
 const dots=a.map((v,i)=>v.n?pt(i,105*v.score/100):null)
 const path=dots.map((p,i)=>p&&dots[(i+1)%6]?`M${p} L${dots[(i+1)%6]}`:'').join('')
 return `<article class="ability"><div><label>TACTICAL PROFILE</label><h3>六维表现 · 试算</h3>
 <svg viewBox="0 0 360 304" role="img" aria-label="六维表现图，外圈为100分">
 <defs><linearGradient id="field" x2="0" y2="1"><stop stop-color="#63cfff" stop-opacity=".54"/><stop offset="1" stop-color="#da9b41" stop-opacity=".24"/></linearGradient></defs>
 <g stroke="currentColor" fill="none" opacity=".45">${[21,42,63,84,105].map(r=>`<polygon points="${ring(r)}"/>`).join('')}${a.map((_,i)=>`<path d="M180 152L${pt(i,105)}" stroke-dasharray="3 4"/>`).join('')}</g>
 <g class="radarShape">${dots.every(Boolean)?`<polygon points="${dots.join(' ')}" fill="url(#field)"/>`:''}<path d="${path}" stroke="currentColor" stroke-width="2" fill="none"/>${dots.map((p,i)=>p?`<circle cx="${p[0]}" cy="${p[1]}" r="4" stroke="var(--panel)" fill="currentColor"><title>${a[i].label} · ${a[i].score} 分</title></circle>`:'').join('')}</g>
 ${a.map((v,i)=>{let [x,y]=pt(i,132);return `<text style="cursor:pointer" onclick="document.getElementById('axis${i}').open=true;document.getElementById('axis${i}').scrollIntoView()" x="${x}" y="${y}" text-anchor="middle" fill="var(--ink)" font-size="14">${v.label}<tspan x="${x}" dy="17" fill="currentColor" font-weight="bold">${v.n?v.score+'分':'—'}</tspan></text>`}).join('')}</svg></div>
 <div><h3>能力明细</h3><small>全部完赛对局 · 点击指标查看计算方式</small>
 ${a.map((v,i)=>`<details id="axis${i}"><summary><span>${v.label}</span><b>${v.n?v.score+'分':na}</b><small>${v.n?i===4?v.n+' 局':v.hits+' / '+v.n+' 次':'—'}</small></summary>${v.rule}<p>${v.n?(i===4?'单局最高分均值 '+(v.hits/v.n).toFixed(1)+' · ':'实际 '+percent(v.hits/v.n)+' · ')+v.links.length+' 局'+(v.links.length<5?' · 样本较少':''):na}</p>${v.n?'<p>个人 '+v.base+' 分 · '+(v.relative==null?'参照人数不足，仅用个人分':'相对 '+v.relative.toFixed(1)+' 分 · 参照 '+v.peerCount+' 人')+'</p>':''}${v.links.map(j=>'<button onclick="goEvidence('+j+')">'+date(rows(id)[j])+' · '+(i===4?review.games[j].axes[i][0]+' 分':review.games[j].axes[i].join('/'))+'</button>').join('')}</details>`).join('')}
 <small>个人分占 60%，相对分占 40%。各项以至少 3 局的玩家为参照，样本越少，越靠近相对分基准 70。个人分每局等权。潜入按档位计分，其他维度加入 5 局 50% 的中性参考，再按 40 ＋ 60 × 调整后比例计分。分数不等于胜率。无样本不评分。</small></div></article>`
}

const $=id=>document.getElementById(id),modal=$('modal'),view=$('view')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
function roleFace(role,record){
 if(!role||role===na)return na
 let id=parent.portraitIndex(role)
 if(record&&role==='忠臣'){
  const roles=[]
  for(const row of db.game_players)if(row.game_id===record.game_id)roles[row.seat-1]=row.role
  id=parent.matchPortrait(roles,record.seat)
 }
 return '<i class="roleFace" role="img" aria-label="'+esc(role)+'" style="'+parent.rolePortraitStyle(id)+'"></i>'
}
function hasToday(){
 const day=rankDay(Date.now())
 return active().some(p=>rows(p.player_id).some(r=>r.valid&&rankDay(r.ended_at)===day))
}
function friendlyName(p){
 const matches=active().filter(q=>q.name===p.name)
 if(matches.length<2)return p.name
 return p.name+'（'+(matches.indexOf(p)+1)+'）'
}

const tabs=['玩家名册','综合排行','角色专精','荣誉墙','玩家关系',null,'今日胜率']
let tab=0,query='',archived=false,focusID,limit=10,order='rate',rankRole='梅林',rankSide='',left,right,seat=null
const name=id=>esc(find(id)?.name||na)
const avatar=p=>'<i class="avatar" style="'+parent.Portraits.css(p)+'"></i>'
const opt=(value,label,sel)=>`<option value="${esc(value)}" ${value===sel?'selected':''}>${esc(label)}</option>`
const choices=(sel,exclude)=>active().filter(p=>p.player_id!==exclude).map(p=>opt(p.player_id,friendlyName(p),sel)).join('')
const rate=s=>s.n?`${percent(s.rate)} <small>${s.w}/${s.n}</small>`:na
const medals=id=>db.player_achievements.filter(a=>a.player_id===id)
const icon=side=>`<i class="shield ${side===bad?'evil':''}"></i>`
const metric=(label,value)=>`<div class="metric"><small>${label}</small><strong>${value}</strong></div>`
function go(i){if(i!==4)parent.RoundAtlas?.leave();parent.scrollTo(0,0);tab=i;focusID=null;query='';seat=null;render()}
function render(){
 showArchiveStatus()
 $('overview').innerHTML=`在册 <b>${active().length}</b> 人　 ·　 已完成 <b>${db.games.filter(g=>g.status==='completed').length}</b> 局　 ·　 归档 <b>${db.players.filter(p=>p.archived&&!p.merged_into).length}</b> 人`
 const today=hasToday()
 if(!today&&tab===6)tab=0
 $('nav').innerHTML=(today?[6,0,1,2,3,4]:[0,1,2,3,4]).map(i=>`<button aria-pressed="${i===tab}" onclick="go(${i})">${tabs[i]}</button>`).join('')
 if(focusID)return profile(focusID)
 if(tab===0)return roster()
 if(tab===4)return friends()
 if(tab===3)return wall()
 ranking()
}
function roster(){
 view.innerHTML=`<div class="toolbar"><input id="search" type="search" placeholder="搜索昵称" value="${esc(query)}" oninput="query=this.value;cards()">
 <button onclick="archived=!archived;query='';render()">${archived?'返回名册':'已归档'}</button>
 <button class="primary" onclick="edit()">＋ 新增玩家</button></div><div class="cards" id="cards"></div>`
 cards()
}
function cards(){
 parent.Portraits.bind(db.players)
 $('cards').innerHTML=db.players.filter(p=>!p.merged_into&&p.archived===(tab===0&&archived)&&p.name.toLowerCase().includes(query.trim().toLowerCase())).map(p=>({p,a:rows(p.player_id)})).sort((x,y)=>y.a.length-x.a.length).map(({p,a})=>{
 const id=p.player_id,s=stats(a)
 return `<button class="card" aria-current="${focusID===id}" onclick="openProfile('${id}')">${avatar(p)}<b>${name(id)}</b><small>${s.count} 局</small></button>`
 }).join('')||'<article>暂无记录</article>'
 parent.Portraits.rail($('cards'))
}
function openProfile(id){focusID=id;limit=10;render();parent.scrollTo(0,frameElement.offsetTop+view.offsetTop-85)}
function profile(id){
 const p=find(id),a=rows(id),s=stats(a),side=t=>stats(a.filter(r=>r.side===t))
 const review=reviewSet(id)
 const history=a.map((r,i)=>{
  const g=review.games[i]
  return `<details id="evidence${i}"><summary>${date(r)} · ${r.seat}号 ${esc(r.name_at_game)} · ${roleFace(r.role,r)}　${r.valid?r.won?'胜':'负':na}　<b>${signed(g.total)} 分</b></summary>
  <p>${esc(r.side||na)} · ${g.summary}</p>
  ${g.lines.map(([title,detail,label])=>'<p><b>'+esc(title)+'　'+label+'</b><br><small>'+detail+'</small></p>').join('')}</details>`
 }).join('')
 view.innerHTML=`<div class="toolbar"><button onclick="focusID=null;render()">‹ 返回</button><button onclick="edit('${id}')">编辑资料</button>${p.archived?'':'<button onclick="openRelations(\''+id+'\')">玩家关系</button>'}<button onclick="archivePlayer('${id}')">${p.archived?'恢复':'归档'}</button><button onclick="mergeDialog('${id}')">合并档案</button></div>
 <article class="profile">${avatar(p)}<div><h2>${name(id)}</h2><small>${esc(p.note||'暂无备注')}</small><details><summary>曾用名与合并记录</summary><p>${esc([...new Set([...a.map(r=>r.name_at_game),...(p.aliases||[])])].join('、')||na)}</p>${db.players.filter(x=>x.merged_into&&root(x.player_id)===id).map(x=>`<p>已合并　${esc(x.name)}　${esc(x.note)}</p>`).join('')}</details></div></article>
 <div class="metrics">${metric('总场次',a.length)}${metric('总胜率',rate(s))}${metric(icon(good)+'正义方',rate(side(good)))}${metric(icon(bad)+'邪恶方',rate(side(bad)))}</div>
 ${radar(id,review)}
 <div class="split"><article><h3>胜率轨迹</h3><div class="toolbar">${[10,30,0].map(k=>`<button aria-pressed="${limit===k}" onclick="limit=${k};profile('${id}')">${k?'近 '+k+' 局':'全部'}</button>`).join('')}</div>${curve(a)}</article><article><h3>角色表现</h3>${[...new Set(a.map(r=>r.role).filter(Boolean))].map(t=>{const x=stats(a.filter(r=>r.role===t));return `<div class="line roleLine">${roleFace(t)}<span>${x.count} 局</span><b>${rate(x)}</b></div>`}).join('')||na}</article></div>
 <details open><summary>荣誉印记 · ${medals(id).length} 枚</summary>${trophyUI(id)}</details>
 <article><h3>逐局贡献 · ${a.length} 局</h3><details><summary>试算规则 · 单局最高 10 分</summary>表决按方向 ±1，关键票权重 3，取加权平均 ×3。本人提案只算组队方向，平均 ×2。第五提案不计两项。胜负 ±3，梅林与刺客按刺杀结果 ±2，其他正义方成功挡刀 +1。安全指邪恶人数不足破坏门槛，可能因用剑改变判断时跳过。缺失项不计，六维图不再叠加到贡献分。</details>${history||na}</article>`
 view.insertAdjacentHTML('afterbegin','<div class="cards" id="cards"></div>');cards()
 const rail=$('cards'),selected=rail.querySelector('[aria-current=true]')
 if(selected){
  const box=selected.getBoundingClientRect(),area=rail.getBoundingClientRect()
  if(box.left<area.left||box.right>area.right)rail.scrollLeft+=box.left-area.left+(box.width-area.width)/2
 }
}
function date(g){return new Date(g.ended_at).toLocaleDateString('sv-SE')}
function curve(a){
 const x=a.slice(0,limit||a.length).reverse(),s=stats(x)
 if(!s.n)return na
 let n=0,w=0
 const dots=x.map((r,i)=>{if(!r.valid)return null;n++;w+=+r.won;return {x:15+370*i/Math.max(1,x.length-1),y:128-116*w/n,title:date(r)+' · '+w+'/'+n}}).filter(Boolean)
 return `<svg viewBox="0 0 400 145" role="img" aria-label="所选区间内逐局累计胜率"><path d="M15 12H385M15 70H385M15 128H385" stroke="currentColor" opacity=".24"/><polyline points="${dots.map(d=>d.x+','+d.y).join(' ')}" stroke="currentColor" stroke-width="2.5" fill="none"/>${dots.map(d=>`<circle cx="${d.x}" cy="${d.y}" r="3" fill="currentColor"><title>${d.title}</title></circle>`).join('')}</svg><small>区间累计胜率 · 0–100%　${rate(s)}<br>${date(x[0])} → ${date(x.at(-1))}</small>`
}
function popup(t,html,submit){
 modal.innerHTML=`<form><h2>${t}</h2>${html}<p id="error" role="alert"></p><div class="toolbar"><button type="button" onclick="modal.close()">取消</button><button class="primary">确认</button></div></form>`
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();try{if(submit()===false)return;modal.close();save();render()}catch(err){$('error').textContent=err.message}}
 if(!modal.open)modal.showModal()
 const top=Math.max(12,-frameElement.getBoundingClientRect().top+parent.innerHeight*.1)
 modal.style.cssText='position:fixed;bottom:auto;top:'+top+'px;margin:0 auto;max-height:'+(parent.innerHeight*.8)+'px'
}
modal.onclick=e=>{if(e.target===modal)modal.close()}
function setupPhoto(p){
 const input=$('portraitFile'),preview=$('portraitPreview'),form=input.form,submit=form.querySelector('button.primary')
 let pending=p.photo||'',revision=0
 const show=()=>{preview.style.cssText=parent.Portraits.css({...p,photo:pending,avatar:+form.querySelector('input[name=face]:checked').value})}
 show()
 form.querySelectorAll('input[name=face]').forEach(item=>item.onclick=()=>{
  revision++;pending='';input.value='';submit.disabled=false;$('error').textContent='';show()
 })
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  const ticket=++revision
  submit.disabled=true;$('error').textContent=''
  const url=URL.createObjectURL(file)
  try{
   if(file.size>20*1024*1024)throw Error('请选择 20 MB 以内的照片')
   const img=new Image();img.src=url;await img.decode()
   if(ticket!==revision||!input.isConnected)return
   const c=document.createElement('canvas'),w=img.naturalWidth,h=img.naturalHeight,d=Math.min(w,h)
   c.width=c.height=240
   const ctx=c.getContext('2d')
   ctx.fillStyle='#f8eddb';ctx.fillRect(0,0,240,240)
   ctx.drawImage(img,(w-d)/2,(h-d)/2,d,d,0,0,240,240)
   pending=c.toDataURL('image/jpeg',.85);show()
  }catch(err){if(ticket===revision&&input.isConnected)$('error').textContent=file.size>20*1024*1024?err.message:'图片读取失败，请换用 JPG、PNG 或 WebP'}
  finally{URL.revokeObjectURL(url);if(ticket===revision)submit.disabled=false}
 }
 return ()=>pending
}

function edit(id){
 let photo
 const p=id?find(id):player(query,active().length%16)
 popup(id?'编辑玩家':'新增玩家',`<input maxlength="24" required id="nickname" value="${esc(p.name)}" placeholder="玩家昵称"><div class="uploadBox"><i class="avatar" id="portraitPreview"></i><label>上传头像<input type="file" accept="image/*" id="portraitFile"></label><small>居中裁切 · 仅本机</small></div><div class="faces">${Array.from({length:16},(_,i)=>`<label><input type="radio" name="face" value="${i}" ${p.avatar===i?'checked':''} aria-label="头像 ${i+1}">${avatar({player_id:id,avatar:i})}</label>`).join('')}</div><textarea id="note" placeholder="备注" maxlength="500">${esc(p.note)}</textarea>`,()=>{
 const v=$('nickname').value.trim()
 if(v.length>24)throw Error('昵称过长');if(!v)throw Error('请输入昵称')
 if(db.players.some(q=>q!==p&&!q.merged_into&&q.name===v)&&!confirm('已有同名档案。确认这是另一位玩家？'))return false
 if(id&&v!==p.name)p.aliases=[...(p.aliases||[]),p.name]
 Object.assign(p,{name:v,photo:photo(),avatar:+modal.querySelector(':checked').value,note:$('note').value})
 query='';if(!id){db.players.push(p);query='';archived=false}
 })
 photo=setupPhoto(p)
}
function showArchiveStatus(){
 const line=$('archiveStatus')
 if(!line)return
 const status=parent.playerArchiveStatus()
 line.textContent=status.text
 line.nextElementSibling.hidden=!status.enabled
}
function refreshPlayerArchives(){
 // Keep edit forms bound to their original object until they finish.
 const pending=modal.open?modal:parent.document.querySelector('.taDialog[open]')
 if(pending){
  pending.addEventListener('close',refreshPlayerArchives,{once:true})
  return
 }
 db=parent.registryData()
 rebuild()
 render()
}
function archivePlayer(id){
 const p=find(id)
 const hint=parent.playerArchiveStatus().enabled?'联网后将同步到其他设备。':''
 if(!p.archived&&!confirm('归档后保留历史对局，并从待开局座位移除。'+hint+'确认归档？'))return
 try{parent.setPlayerArchive(id,!p.archived)}
 catch{alert('归档状态未能完整保存，请检查本机存储空间后重试。')}
}
function mergeDialog(id){popup('合并玩家档案',`<p>将「${name(id)}」并入下方档案。保留历史姓名和对局。</p><select id="target" required><option value="">选择保留的玩家</option>${choices('',id)}</select>`,()=>{
 const dest=$('target').value
 if(!confirm('确认将 '+find(id).name+' 并入 '+friendlyName(find(dest))+'？合并后不可直接撤销。'))return false
 merge(id,dest);focusID=dest
})}

function selectRank(b){
 if(b.dataset.rank==='order')order=b.value
 else if(b.dataset.rank==='role')rankRole=b.value
 else rankSide=b.value
 ranking()
}
function rankDay(time){
 const d=new Date(time)
 if(d.getHours()<12)d.setDate(d.getDate()-1)
 return date({ended_at:d})
}
let shownDay=rankDay(Date.now())
setInterval(()=>{
 const day=rankDay(Date.now())
 if(shownDay!==day){shownDay=day;render()}
},15000)
function ranking(){
 const today=tab===6,day=rankDay(Date.now())
 if(today)shownDay=day
 const roleOnly=tab===2,bySide=tab===1&&order==='rate'
 const kinds={hidden:['神隐梅林','未被刺中 / 梅林进入刺杀','神隐','局'],guard:['挡刀率','被刺中且正义胜 / 正义方非梅林进入刺杀','挡刀','局'],hit:['刺杀成功率','刺中梅林 / 刺客执行刺杀','命中','局'],ride:['首轮上车率','首轮出征 / 首轮已发车的参赛局','上车','局'],launch:['发车成功率','通过提案 / 本人担任队长的提案','通过','次'],quest:['出征成功率','成功任务 / 本人出征任务','成功','次'],lead:['带队任务成功率','成功任务 / 本人带队发车任务','成功','次']}
 const kind=tab===1&&kinds[order],events=new Map()
 const assassination=kind&&['hidden','guard','hit'].includes(order)
 const targets=new Map()
 if(assassination){
  const kills=new Map(db.games.filter(g=>Number(g.kill)>0).map(g=>[g.game_id,Number(g.kill)]))
  for(const p of db.game_players)if(kills.get(p.game_id)===p.seat)targets.set(p.game_id,p)
 }
 if(kind&&!assassination)for(const e of db.game_events){
  if(!events.has(e.game_id))events.set(e.game_id,[])
  events.get(e.game_id).push(e)
 }
 function performance(id){
  const samples=rows(id)
  if(!kind)return stats(samples.filter(r=>(!today||rankDay(r.ended_at)===day)&&(!roleOnly||r.role===rankRole)&&(!bySide||!rankSide||r.side===rankSide)))
  let w=0,n=0,count=0
  for(const game of samples){
   if(assassination){
    const target=targets.get(game.game_id)
    if(!target||!game.role)continue
    const struck=target.seat===game.seat
    if(order==='hidden'&&game.role==='梅林'){n++;w+=Number(!struck)}
    if(order==='guard'&&game.valid&&game.side===good&&game.role!=='梅林'){n++;w+=Number(struck&&game.winner===good)}
    if(order==='hit'&&game.role==='刺客'&&target.role){n++;w+=Number(target.role==='梅林')}
    count=n
    continue
   }
   const before=n
   let pending=null
   for(const e of events.get(game.game_id)||[]){
    if(e.type==='proposal'){
     pending=e.accepted===true?e:null
     if(order==='launch'&&root(e.leader)===id&&typeof e.accepted==='boolean'){n++;w+=Number(e.accepted)}
     if(order==='ride'&&pending&&e.round===1&&e.team?.length){n++;w+=Number(e.team.some(p=>root(p)===id));break}
    }else if(e.type==='mission'&&pending){
     if(typeof e.success==='boolean'&&((order==='lead'&&root(pending.leader)===id)||(order==='quest'&&pending.team?.some(p=>root(p)===id)))){n++;w+=Number(e.success)}
     pending=null
    }
   }
   if(n>before)count++
  }
  return {count,w,n,rate:n?w/n:null}
 }
 const cast=roleOnly?[...new Set([...roles,...db.game_players.map(r=>r.role).filter(Boolean)])].filter(role=>active().some(p=>rows(p.player_id).filter(r=>r.valid&&r.role===role).length>=3)):[]
 if(roleOnly&&!cast.includes(rankRole))rankRole=cast[0]||''
 if(roleOnly&&!rankRole){view.innerHTML='<article>暂无记录 · 任一在册玩家以同一角色完成 3 局有效对局后显示专精榜</article>';return}
 let scores=active().map(p=>({p,...performance(p.player_id)})).filter(x=>today?x.n>0:kind?x.count>=3:x.n>=3)
 scores.sort((a,b)=>b.rate-a.rate||b.n-a.n)
 const buttons=(key,items,current)=>'<section class="rankMenu '+key+'"><h4>'+({order:'排行指标',side:'阵营筛选',role:'选择角色'})[key]+'</h4><div>'+items.map(([v,label])=>'<button aria-pressed="'+(v===current)+'" data-rank="'+key+'" value="'+esc(v)+'" onclick="selectRank(this)">'+(key==='role'?roleFace(v)+'<span>'+esc(label)+'</span>':esc(label))+'</button>').join('')+'</div></section>'
 if(tab===1){
  const groups=[['胜率','rate'],['出征与带队','ride','launch','quest','lead'],['刺杀与掩护','hidden','guard','hit']]
  const group=groups.find(a=>a.includes(order))||groups[0]
  const option=(k,v,label,on)=>'<button data-rank="'+k+'" value="'+v+'" aria-pressed="'+on+'" onclick="selectRank(this)">'+label+'</button>'
  const filters=bySide?['',good,bad].map(v=>option('side',v,v?v+'方':'全部阵营',rankSide===v)):group.slice(1).map(v=>option('order',v,kinds[v][0],order===v))
  view.innerHTML='<section class="league"><div class="leagueTools"><div>'+groups.map(a=>option('order',a===group?order:a[1],a[0],a===group)).join('')+'</div><div class="leagueSub">'+filters.join('')+'</div></div>'+
   '<div class="leagueTitle"><h3>'+(kind?kind[0]:rankSide?rankSide+'方胜率':'总胜率')+'</h3><small>'+scores.length+' 人上榜 · 至少 3 局</small></div>'+
   (kind?'<small class="formula">'+kind[1]+'</small>':'')+
   '<div class="leagueList">'+(scores.map((x,i)=>'<button class="leagueRow" onclick="openProfile(this.value)" value="'+esc(x.p.player_id)+'"><strong>'+(i+1)+'</strong>'+avatar(x.p)+'<b>'+name(x.p.player_id)+'</b><div class="gauge"><i style="width:'+percent(x.rate)+'"></i></div><span>'+x.w+' '+(kind?kind[2]:'胜')+' / '+x.n+' '+(kind?kind[3]:'局')+'</span><em>'+percent(x.rate)+'</em></button>').join('')||'<p>暂无符合条件的记录</p>')+'</div></section>'
  return
 }
 view.innerHTML=`<div>${today?'<h2>今日胜率 · '+day+'</h2>':'<h2>角色专精</h2>'}
 ${roleOnly?buttons('role',cast.map(r=>[r,r]),rankRole):''}
 ${bySide?buttons('side',[['','总胜率'],[good,'正义方胜率'],[bad,'邪恶方胜率']],rankSide):''}<small>${today?'本机时间 · 当日 12:00 至次日 12:00 前结束的对局':(kind?kind[1]+' · ':'')+'仅在册玩家 · 至少 3 局有效样本'}</small></div>
 <h3 class="rankHeading">${today?'今日胜率':roleOnly?esc(rankRole)+' · 胜率':kind?kind[0]:rankSide?rankSide+'方胜率':'总胜率'}<small>${scores.length} 人</small></h3><div class="ranking">${scores.map((x,i)=>`<button class="rank" onclick="openProfile('${x.p.player_id}')"><strong>${i<3?'♛ ':''}${i+1}</strong>${avatar(x.p)}<b>${name(x.p.player_id)}</b><div class="bar"><i style="width:${percent(x.rate)}"></i></div><span>${x.w} ${kind?kind[2]:'胜'} / ${x.n} ${kind?kind[3]:'局'}</span><em>${percent(x.rate)}</em></button>`).join('')||na}</div>`
}
function openRelations(id){left=id;right=null;go(4)}
function friends(){
 if(active().length<2){view.innerHTML='<div id="trustMap">至少需要两位在册玩家才能查阅关系</div>';return}
 view.innerHTML='<div id="trustMap"></div><div id="friendStats"></div>'
 parent.RoundAtlas.mount(left,right)
}
function relationControls(a,b){
 left=a;right=b
 const pick=(id,k,exclude)=>`<label>${avatar(find(id))}<select aria-label="${k===0?'中心玩家':'对照玩家'}" onchange="parent.RoundAtlas.select(${k},this.value)">${choices(id,exclude)}</select></label>`
 return `<div class="taSelectors">${pick(a,0)}<button type="button" data-act="swap" aria-label="交换中心和对照玩家">⇄</button>${pick(b,1,a)}</div>`
}
function relationFacts(){
 const x=pair(left,right),journey=joint(left,right)
 $('friendStats').innerHTML=`<h3>好友默契 · ${name(left)} 与 ${name(right)}</h3><div class="metrics">${metric('共同对局',x.count+' 局')}${metric('同阵营胜率',rate(x.same))}${metric('对阵胜率',rate(x.diff))}${metric('投票一致性',x.total?percent(x.agree/x.total)+' <small>'+x.agree+'/'+x.total+'</small>':na)}</div>
 <article>共同出征　${journey.rides} 次　 ·　 任务成功 ${journey.missions?journey.success+'/'+journey.missions:na}　 ·　 对阵胜场　${x.diff.n?x.diff.w+' : '+(x.diff.n-x.diff.w):na}</article>${connections(left)}<article>以 ${name(left)} 的视角统计。对阵胜率仅计双方阵营不同的对局。投票一致性按两人均有记录的提案计算，包括共同赞成与共同反对。</article>`
}
function wall(){
 const list=active().map(p=>({p,items:medals(p.player_id).sort((a,b)=>b.tier-a.tier)}))
 list.sort((a,b)=>b.items.length-a.items.length||a.p.name.localeCompare(b.p.name,'zh-CN'))
 let rank=0
 view.innerHTML='<div class="honorList">'+(list.map(({p,items},i)=>{
  const id=p.player_id
  if(!i||items.length!==list[i-1].items.length)rank=i+1
  return `<button class="honorRow" onclick="openProfile('${id}')">
   <span class="honorRank">${items.length?rank:'—'}</span>${avatar(p)}
   <strong>${name(id)}</strong><span class="honorTotal">⚜ ${items.length} 枚</span>
   <span class="honorBadges">${items.map(a=>'<span class="metal'+a.tier+'" title="'+a.rule+' · '+a.levels.join(' / ')+'">'+a.grade+' · '+a.title+'</span>').join('')||'<small>暂无荣誉</small>'}</span>
  </button>`
 }).join('')||na)+'</div>'
}
rebuild()
tab=/^#atlas(\?|$)/.test(parent.location.hash)?4:hasToday()?6:0
render()

function joint(a,b){
 const result={rides:0,led:0,success:0,missions:0,proposals:0,support:0,first:0,invited:0}
 for(const row of rows(a)){
  let together=false
  for(const e of honorEvents.get(row.game_id)||[]){
   if(e.type==='proposal'){
    const team=e.team.map(root)
    const leader=root(e.leader)
    if(leader===a){
     const v=Object.entries(e.votes||{}).find(([id])=>root(id)===b)?.[1]
     if(typeof v==='boolean'){result.proposals++;if(v)result.support++}
    }
    together=e.accepted&&team.includes(a)&&team.includes(b)
    if(!e.accepted)continue
    if(leader===b&&team.includes(a))result.led++
    if(leader===a&&team.includes(b))result.invited++
    if(together){result.rides++;if(e.round===1)result.first++}
   }else if(e.type==='mission'&&together){
    if(typeof e.success==='boolean'){result.missions++;if(e.success)result.success++}
    together=false
   }
  }
 }
 return result
}
function comparePeer(id){
 parent.RoundAtlas.select(1,id)
 $('trustMap').scrollIntoView({block:'start'})
}
function connections(id){
 const peers=active().filter(p=>p.player_id!==id).map(p=>({id:p.player_id,...pair(id,p.player_id),...joint(id,p.player_id)}))
 function best(title,fn,detail){
  const scores=peers.map(fn),max=Math.max(-1,...scores)
  const winners=peers.filter((p,i)=>scores[i]===max&&max>=0)
  return '<section class="bond"><h4>'+title+'</h4>'+(winners.map(p=>'<button onclick="comparePeer(this.value)" value="'+esc(p.id)+'" aria-pressed="'+(p.id===right)+'">'+avatar(find(p.id))+'<span>'+name(p.id)+'</span><b>'+detail(p)+'</b></button>').join('')||'<small>'+na+'</small>')+'</section>'
 }
 const fraction=(n,d)=>percent(n/d)+' <small>'+n+'/'+d+'</small>'
 return '<h3>'+name(id)+' 的圆桌关系</h3><small>点头像对比两人 · 比率至少 3 个有效样本 · 同分并列</small><div class="bonds">'+
 best('最佳搭档 · 同阵营胜场',p=>p.same.w||-1,p=>p.same.w+' 胜 / '+p.same.n+' 局')+
 best('同阵营胜率最高',p=>p.same.n>=3?p.same.rate:-1,p=>rate(p.same))+
 best('对阵克星 · 对方胜率',p=>p.diff.n>=3&&p.diff.w<p.diff.n/2?1-p.diff.rate:-1,p=>fraction(p.diff.n-p.diff.w,p.diff.n))+
 best('交手最多 · 我的胜负',p=>p.diff.n||-1,p=>p.diff.w+' 胜 '+(p.diff.n-p.diff.w)+' 负')+
 best('投票最一致',p=>p.total>=3?p.agree/p.total:-1,p=>fraction(p.agree,p.total))+
 best('投票分歧最大',p=>p.total>=3?1-p.agree/p.total:-1,p=>fraction(p.total-p.agree,p.total))+
 best('最支持我的提案',p=>p.proposals>=3?p.support/p.proposals:-1,p=>fraction(p.support,p.proposals))+
 best('最常反对我的提案',p=>p.proposals>=3?1-p.support/p.proposals:-1,p=>fraction(p.proposals-p.support,p.proposals))+
 best('最常带我出征',p=>p.led||-1,p=>p.led+' 次')+
 best('我最常带谁出征',p=>p.invited||-1,p=>p.invited+' 次')+
 best('共同出征最多',p=>p.rides||-1,p=>p.rides+' 次')+
 best('共同出征成功率最高',p=>p.missions>=3?p.success/p.missions:-1,p=>fraction(p.success,p.missions))+
 best('首轮同车最多',p=>p.first||-1,p=>p.first+' 次')+'</div>'
}

