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
}
let records
const rows=id=>records.get(root(id))||[]
function stats(a){let games=a.filter(r=>r.valid),n=games.length,w=games.filter(r=>r.won).length;return {count:a.length,n,w,rate:n?w/n:null}}
const percent=n=>n==null?na:Math.round(n*100)+'%'
function trophies(id){
 const result=[],a=rows(id).slice().reverse()
 function medal(title,rule,goal,measure){
  let at='',value=0
  for(const r of a){value=measure(r,value);if(!at&&value>=goal)at=date(r)}
  result.push({player_id:id,title,rule,goal,value,at})
 }
 const count=(title,rule,goal,test)=>medal(title,rule,goal,(r,v)=>v+Number(!!test(r)))
 count('圆桌常客','参与 50 局',50,()=>true)
 count('百战骑士','参与 100 局',100,()=>true)
 for(const side of [good,bad])count(side===good?'王庭守卫':'夜幕行者',side+'方获胜 5 局',5,r=>r.side===side&&r.won)
 for(const role of new Set([...roles,...a.map(x=>x.role).filter(Boolean)]))count(esc(role)+'专精',esc(role)+'获胜 3 局',3,r=>r.role===role&&r.won)
 let run=0,hidden=0,attempts=0,hits=0
 const wins=new Set()
 medal('连胜之王','连续获胜 5 局',5,(r,v)=>Math.max(v,run=r.won?run+1:0))
 medal('全能玩家','用 8 种角色获胜',8,r=>{if(r.won&&r.role)wins.add(r.role);return wins.size})
 count('命运双骑','担任兰斯洛特且一局互换两次',1,r=>r.role?.includes('兰斯洛特')&&r.swaps===2)
 medal('神隐梅林','连续 3 次进入刺杀阶段未被刺中',3,(r,v)=>{
  if(r.role==='梅林'&&r.kill)hidden=Number(r.kill)===r.seat?0:hidden+1
  return Math.max(v,hidden)
 })
 medal('精准刺客','至少 5 次刺杀，命中率达到 80%',5,r=>{
  if(r.role==='刺客'&&r.kill&&validSide(r.winner)){attempts++;if(r.winner===bad)hits++}
  return attempts>=5&&hits/attempts>=.8?5:Math.min(attempts,4)
 })
 result.at(-1).detail=attempts?hits+' / '+attempts+' 次 · '+percent(hits/attempts):na
 return result
}
function honors(id){return trophies(id).filter(x=>x.at)}
function trophyUI(id){
 return '<div class="trophies">'+trophies(id).sort((a,b)=>Number(!!b.at)-Number(!!a.at)).map(m=>'<div class="'+(m.at?'earned':'')+'"><i>⚜</i><div><b>'+m.title+'</b><small>'+m.rule+'</small><small>'+(m.at?'解锁于 '+m.at:m.detail||m.value+' / '+m.goal)+'</small><progress max="'+m.goal+'" value="'+(m.at?m.goal:m.value)+'"></progress></div></div>').join('')+'</div>'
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

function abilities(id){
 const axes=[
 ['投票判断','正义方投票时，赞成纯正义队伍或反对含邪恶成员的队伍。'],
 ['组队甄别','担任正义方队长时，提案中全员为正义方的比例。'],
 ['提案通过','担任队长时，提案获得表决通过的比例。'],
 ['出征守护','作为正义方出征时，任务成功的比例。'],
 ['潜入队伍','作为邪恶方时，参与出征的任务占已执行任务的比例。'],
 ['任务破坏','作为邪恶方出征时，任务失败的比例。按团队结果统计。']
 ].map(([label,rule])=>({label,rule,n:0,hits:0}))
 function add(k,hit){if(typeof hit==='boolean'){axes[k].n++;axes[k].hits+=Number(hit)}}
 for(const r of rows(id)){

  const events=db.game_events.filter(e=>e.game_id===r.game_id)
  const passed=new Map()
  for(const e of events)if(e.type==='proposal'){
   if(e.leader===r.player_id)add(2,e.accepted)
   if(!e.team?.length)continue
   if(e.accepted)passed.set(e.round,e.team)
   if(e.sides[r.player_id]!==good||!e.team.every(p=>validSide(e.sides[p])))continue
   const clean=e.team.every(p=>e.sides[p]===good),vote=e.votes?.[r.player_id]
   if(typeof vote==='boolean')add(0,vote===clean)
   if(e.leader===r.player_id)add(1,clean)
  }
  for(const e of events)if(e.type==='mission'&&passed.has(e.round)){
   const riding=passed.get(e.round).includes(r.player_id)
   if(e.sides[r.player_id]===bad)add(4,riding)
   if(!riding||typeof e.success!=='boolean')continue
   if(e.sides[r.player_id]===good)add(3,e.success)
   if(e.sides[r.player_id]===bad)add(5,!e.success)
  }
 }
 return axes
}
function radar(id){
 const a=abilities(id),pt=(i,r)=>[180+Math.sin(i*Math.PI/3)*r,152-Math.cos(i*Math.PI/3)*r]
 const ring=r=>a.map((_,i)=>pt(i,r).join(',')).join(' ')
 const dots=a.map((v,i)=>v.n?pt(i,105*v.hits/v.n):null)
 const path=dots.map((p,i)=>p&&dots[(i+1)%6]?`M${p} L${dots[(i+1)%6]}`:'').join('')
 return `<article class="ability"><div><label>TACTICAL PROFILE</label><h3>六维能力</h3>
 <svg viewBox="0 0 360 304" role="img" aria-label="六维能力图，中心为零，外圈为百分之百">
 <defs><linearGradient id="field" x2="0" y2="1"><stop stop-color="#63cfff" stop-opacity=".54"/><stop offset="1" stop-color="#da9b41" stop-opacity=".24"/></linearGradient></defs>
 <g stroke="currentColor" fill="none" opacity=".45">${[21,42,63,84,105].map(r=>`<polygon points="${ring(r)}"/>`).join('')}${a.map((_,i)=>`<path d="M180 152L${pt(i,105)}" stroke-dasharray="3 4"/>`).join('')}</g>
 <g class="radarShape">${dots.every(Boolean)?`<polygon points="${dots.join(' ')}" fill="url(#field)"/>`:''}<path d="${path}" stroke="currentColor" stroke-width="2" fill="none"/>${dots.map((p,i)=>p?`<circle cx="${p[0]}" cy="${p[1]}" r="4" stroke="var(--panel)" fill="currentColor"><title>${a[i].label} · ${a[i].hits}/${a[i].n}</title></circle>`:'').join('')}</g>
 ${a.map((v,i)=>{let [x,y]=pt(i,132);return `<text x="${x}" y="${y}" text-anchor="middle" fill="var(--ink)" font-size="14">${v.label}<tspan x="${x}" dy="17" fill="currentColor" font-weight="bold">${v.n?percent(v.hits/v.n):'—'}</tspan></text>`}).join('')}</svg></div>
 <div><h3>能力明细</h3><small>全部完赛对局 · 点击指标查看计算方式</small>
 ${a.map(v=>`<details><summary><span>${v.label}</span><b>${v.n?percent(v.hits/v.n):na}</b><small>${v.n?v.hits+' / '+v.n+' 次':'—'}</small></summary>${v.rule}</details>`).join('')}
 <small>每圈 20% · 无法确定当轮阵营时跳过相关指标 · 团队结果受队友和角色影响</small></div></article>`
}

const $=id=>document.getElementById(id),modal=$('modal'),view=$('view')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const tabs=['玩家名册','综合排行','角色专精','荣誉墙','好友默契','创建对局','今日胜率']
let tab=0,query='',archived=false,focusID,limit=10,order='rate',rankRole='梅林',rankSide='',left,right,seat=null
const short=id=>id.slice(0,6).toUpperCase(),name=id=>esc(find(id)?.name||na)
const avatar=p=>`<i class="avatar" style="background-position:${p.avatar%4*100/3}% ${Math.floor(p.avatar/4)*100/3}%"></i>`
const opt=(value,label,sel)=>`<option value="${esc(value)}" ${value===sel?'selected':''}>${esc(label)}</option>`
const choices=(sel,exclude)=>active().filter(p=>p.player_id!==exclude).map(p=>opt(p.player_id,p.name+' · '+short(p.player_id),sel)).join('')
const rate=s=>s.n?`${percent(s.rate)} <small>${s.w}/${s.n}</small>`:na
const medals=id=>db.player_achievements.filter(a=>a.player_id===id)
const icon=side=>`<i class="shield ${side===bad?'evil':''}"></i>`
const metric=(label,value)=>`<div class="metric"><small>${label}</small><strong>${value}</strong></div>`
function go(i){parent.scrollTo(0,0);tab=i;focusID=null;query='';seat=null;render()}
function render(){
 $('overview').innerHTML=`在册 <b>${active().length}</b> 人　 ·　 已完成 <b>${db.games.filter(g=>g.status==='completed').length}</b> 局　 ·　 归档 <b>${db.players.filter(p=>p.archived&&!p.merged_into).length}</b> 人`
 $('nav').innerHTML=[0,1,6,2,3,4,5].map(i=>`<button aria-pressed="${i===tab}" onclick="go(${i})">${tabs[i]}</button>`).join('')
 if(focusID)return profile(focusID)
 if(tab===0||tab===5)return roster()
 if(tab===4)return friends()
 if(tab===3)return wall()
 ranking()
}
function roster(){
 const draft=tab===5
 view.innerHTML=(draft?seating():'')+`<div class="toolbar"><input id="search" type="search" placeholder="搜索昵称或玩家 ID" value="${esc(query)}" oninput="query=this.value;cards()">
 ${draft?'':`<button onclick="archived=!archived;query='';render()">${archived?'返回名册':'已归档'}</button>`}
 <button class="primary" onclick="edit()">＋ 新增玩家</button></div><div class="cards" id="cards"></div>`
 cards()
}
function cards(){
 $('cards').innerHTML=db.players.filter(p=>!p.merged_into&&p.archived===(tab===0&&archived)&&(p.name+p.player_id).toLowerCase().includes(query.trim().toLowerCase())).map(p=>({p,a:rows(p.player_id)})).sort((x,y)=>y.a.length-x.a.length).map(({p,a})=>{
 const id=p.player_id,s=stats(a),tag=medals(id).at(-1),picked=db.draft.includes(id)
 return `<button class="card" ${tab===5&&picked?'disabled':''} onclick="${tab===5?'addSeat':'openProfile'}('${id}')"><span class="id">◆　${short(id)}</span>${avatar(p)}<b>${name(id)}</b><small>${tab===5?(picked?'已入座':'＋ 加入圆桌'):tag?'✧ '+tag.title:'未获称号'}</small><div>${s.count} 局 <em>${rate(s)}</em></div></button>`
 }).join('')||'<article>暂无记录</article>'
}
function openProfile(id){focusID=id;limit=10;render();parent.scrollTo(0,frameElement.offsetTop+view.offsetTop-85)}
function profile(id){
 const p=find(id),a=rows(id),s=stats(a),side=t=>stats(a.filter(r=>r.side===t))
 const history=a.map(r=>`<details><summary>${date(r)}　${r.seat}号 ${esc(r.name_at_game)}　${esc(r.role||na)}　<b class="${r.won?'win':'loss'}">${r.valid?r.won?'胜':'负':na}</b></summary><p>${r.side?r.side+'方':na}　·　${r.winner?r.winner+'方胜利':na}</p>${db.game_events.filter(e=>e.game_id===r.game_id&&e.type==='proposal').map(e=>`<div>第 ${e.round} 轮　${e.team.includes(r.player_id)?'出征提名':'未入队'}　投票 ${e.votes?e.votes[r.player_id]?'赞成':'反对':na}　${e.accepted?'通过':'否决'}</div>`).join('')}</details>`).join('')
 view.innerHTML=`<div class="toolbar"><button onclick="focusID=null;render()">‹ 返回</button><button onclick="edit('${id}')">编辑资料</button><button onclick="archivePlayer('${id}')">${p.archived?'恢复':'归档'}</button><button onclick="mergeDialog('${id}')">合并档案</button></div>
 <article class="profile">${avatar(p)}<div><label>PLAYER　/　${short(id)}</label><h2>${name(id)}</h2><small>${esc(p.note||'暂无备注')}</small><details><summary>身份标识与曾用名</summary>${id}<p>${esc([...new Set([...a.map(r=>r.name_at_game),...(p.aliases||[])])].join('、')||na)}</p>${db.players.filter(x=>x.merged_into&&root(x.player_id)===id).map(x=>`<p>已合并　${esc(x.name)} · ${x.player_id}　${esc(x.note)}</p>`).join('')}</details></div></article>
 <div class="metrics">${metric('总场次',a.length)}${metric('总胜率',rate(s))}${metric(icon(good)+'正义方',rate(side(good)))}${metric(icon(bad)+'邪恶方',rate(side(bad)))}</div>
 ${radar(id)}
 <div class="split"><article><h3>胜率轨迹</h3><div class="toolbar">${[10,30,0].map(k=>`<button aria-pressed="${limit===k}" onclick="limit=${k};profile('${id}')">${k?'近 '+k+' 局':'全部'}</button>`).join('')}</div>${curve(a)}</article><article><h3>角色表现</h3>${[...new Set(a.map(r=>r.role).filter(Boolean))].map(t=>{const x=stats(a.filter(r=>r.role===t));return `<div class="line">${esc(t)}<span>${x.count} 局</span><b>${rate(x)}</b></div>`}).join('')||na}</article></div>
 <details open><summary>荣誉印记 · ${medals(id).length} 枚</summary>${trophyUI(id)}</details>
 <article><h3>对局记录 · ${a.length} 局</h3>${history||na}</article>`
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
function edit(id){
 const p=id?find(id):player(query,active().length%16)
 popup(id?'编辑玩家':'新增玩家',`<input maxlength="24" required id="nickname" value="${esc(p.name)}" placeholder="玩家昵称"><div class="faces">${Array.from({length:16},(_,i)=>`<label><input type="radio" name="face" value="${i}" ${p.avatar===i?'checked':''} aria-label="头像 ${i+1}">${avatar({avatar:i})}</label>`).join('')}</div><textarea id="note" placeholder="备注" maxlength="500">${esc(p.note)}</textarea>`,()=>{
 const v=$('nickname').value.trim()
 if(v.length>24)throw Error('昵称过长');if(!v)throw Error('请输入昵称')
 if(!id&&tab===5&&db.draft.length>=10)throw Error('已满 10 人')
 if(db.players.some(q=>q!==p&&!q.merged_into&&q.name===v)&&!confirm('已有同名档案。确认这是另一位玩家？'))return false
 if(id&&v!==p.name)p.aliases=[...(p.aliases||[]),p.name]
 Object.assign(p,{name:v,avatar:+modal.querySelector(':checked').value,note:$('note').value})
 query='';if(!id){db.players.push(p);if(tab===5)db.draft.push(p.player_id);query='';archived=false}
 })
}
function archivePlayer(id){const p=find(id);if(!p.archived&&!confirm('归档后保留全部记录，并从待开局座位移除。确认归档？'))return;p.archived=!p.archived;db.draft=db.draft.filter(x=>x!==id);save();render()}
function mergeDialog(id){popup('合并玩家档案',`<p>将「${name(id)}」并入下方档案。保留原始 ID、历史姓名和对局。</p><select id="target" required><option value="">选择保留的玩家</option>${choices('',id)}</select>`,()=>{
 const dest=$('target').value
 if(!confirm('确认将 '+find(id).name+' 并入 '+find(dest).name+'（'+short(dest)+'）？合并后不可直接撤销。'))return false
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
let shownDay
setInterval(()=>{if(tab===6&&!focusID&&shownDay!==rankDay(Date.now()))ranking()},15000)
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
 let scores=active().map(p=>({p,...performance(p.player_id)})).filter(x=>today?x.n>0:kind?x.count>=3:x.n>=3)
 scores.sort((a,b)=>b.rate-a.rate||b.n-a.n)
 const buttons=(key,items,current)=>'<section class="rankMenu '+key+'"><h4>'+({order:'排行指标',side:'阵营筛选',role:'选择角色'})[key]+'</h4><div>'+items.map(([v,label])=>'<button aria-pressed="'+(v===current)+'" data-rank="'+key+'" value="'+esc(v)+'" onclick="selectRank(this)">'+esc(label)+'</button>').join('')+'</div></section>'
 const categories=[['rate','胜率'],...Object.entries(kinds).map(([k,v])=>[k,v[0]])]
 const cast=[...new Set([...roles,...db.game_players.map(r=>r.role).filter(Boolean),'莫德雷德','正义兰斯洛特','邪恶兰斯洛特'])]
 view.innerHTML=`<div>${tab===1?buttons('order',categories,order):today?'<h2>今日胜率 · '+day+'</h2>':'<h2>角色专精</h2>'}
 ${roleOnly?buttons('role',cast.map(r=>[r,r]),rankRole):''}
 ${bySide?buttons('side',[['','总胜率'],[good,'正义方胜率'],[bad,'邪恶方胜率']],rankSide):''}<small>${today?'本机时间 · 当日 12:00 至次日 12:00 前结束的对局':(kind?kind[1]+' · ':'')+'仅在册玩家 · 至少 3 局有效样本'}</small></div>
 <h3 class="rankHeading">${today?'今日胜率':roleOnly?esc(rankRole)+'胜率':kind?kind[0]:rankSide?rankSide+'方胜率':'总胜率'}<small>${scores.length} 人</small></h3><div class="ranking">${scores.map((x,i)=>`<button class="rank" onclick="openProfile('${x.p.player_id}')"><strong>${i<3?'♛ ':''}${i+1}</strong>${avatar(x.p)}<b>${name(x.p.player_id)}<small>　${short(x.p.player_id)}</small></b><div class="bar"><i style="width:${percent(x.rate)}"></i></div><span>${x.w} ${kind?kind[2]:'胜'} / ${x.n} ${kind?kind[3]:'局'}</span><em>${percent(x.rate)}</em></button>`).join('')||na}</div>`
}
function friends(){
 if(active().length<2){view.textContent=na;return}
 if(!active().some(p=>p.player_id===left))left=active()[0].player_id
 if(right===left||!active().some(p=>p.player_id===right))right=active().find(p=>p.player_id!==left).player_id
 const x=pair(left,right)
 view.innerHTML=`<article class="duo"><div>${avatar(find(left))}<select onchange="left=this.value;friends()">${choices(left)}</select></div><button onclick="[left,right]=[right,left];friends()" aria-label="交换视角">⇄</button><div>${avatar(find(right))}<select onchange="right=this.value;friends()">${choices(right,left)}</select></div></article>
 <div class="metrics">${metric('共同对局',x.count+' 局')}${metric('同阵营胜率',rate(x.same))}${metric('对阵胜率',rate(x.diff))}${metric('投票一致性',x.total?percent(x.agree/x.total)+' <small>'+x.agree+'/'+x.total+'</small>':na)}</div>
 <article>共同出征　${joint(left,right).rides} 次　 ·　 对阵胜场　${x.diff.n?x.diff.w+' : '+(x.diff.n-x.diff.w):na}</article>${connections(left)}<article>以 ${name(left)} 的视角统计。对阵胜率仅计双方阵营不同的对局。投票一致性按两人均有记录的提案计算，包括共同赞成与共同反对。</article>`
}
function wall(){
 const groups=new Map()
 db.player_achievements.forEach(a=>{if(find(a.player_id).archived)return;if(!groups.has(a.title))groups.set(a.title,[]);groups.get(a.title).push(a)})
 view.innerHTML='<div class="wall">'+([...groups].map(([title,group])=>`<article><label>✧　${group.length} 人获得</label><h2>${title}</h2><small>${group[0].rule}</small><div>${group.map(a=>`<button onclick="openProfile('${a.player_id}')">${avatar(find(a.player_id))}${name(a.player_id)}</button>`).join('')}</div></article>`).join('')||na)+'</div>'
}
function seating(){
 return `<article><div class="toolbar"><h3>圆桌席位　${db.draft.length} / 10</h3><button onclick="quick()">连续录入</button><button class="primary" onclick="start()" ${db.draft.length<6?'disabled':''}>前往开局</button></div>
 <small>可选 6–10 人 · 点击两个座位交换 · 右侧 × 移除</small><div class="seats">${db.draft.map((id,i)=>`<div><button aria-pressed="${i===seat}" onclick="swap(${i})">${i+1}　${name(id)}<small>　${short(id)}</small></button><button onclick="db.draft.splice(${i},1);seat=null;save();render()">×</button></div>`).join('')}</div></article>`
}
function addSeat(id){
 if(db.draft.length>=10)return alert('已满 10 人')
 if(!db.draft.includes(root(id))&&!find(root(id)).archived)db.draft.push(root(id))
 query='';save();render()
}
function swap(i){if(seat===null)seat=i;else{[db.draft[seat],db.draft[i]]=[db.draft[i],db.draft[seat]];seat=null;save()}render()}
function quick(){
 popup('连续录入',`<p>按顺序输入昵称，逗号、顿号或换行分隔。已有档案自动入座，新名字创建档案。</p><textarea id="batch" required placeholder="青岚、星野、白榆"></textarea>`,()=>{
 const input=$('batch').value.split(/[，,、\n]+/).map(n=>n.trim()).filter(Boolean)
 if(!input.length||input.some(n=>n.length>24))throw Error('请填写 1–24 字的昵称')
 const added=[],ids=new Set(db.draft)
 for(const n of input){
  let candidates=db.players.filter(p=>!p.merged_into&&p.name===n)
  if(candidates.length>1||candidates[0]?.archived)throw Error(n+' 有同名或归档档案，请在名册确认 ID')
  const p=candidates[0]||added.find(p=>p.name===n)||player(n,(db.players.length+added.length)%16)
  if(ids.has(p.player_id))continue
  if(!candidates.length)added.push(p)
  ids.add(p.player_id)
 }
 if(ids.size>10)throw Error('合计超过 10 人，未写入')
 db.players.push(...added);db.draft=[...ids];query=''
 })
}

function start(){
 const ids=db.draft.map(root)
 if(ids.length<6||ids.length>10||new Set(ids).size!==ids.length)return
 parent.seatDraft(ids)
}
rebuild()
render()

function joint(a,b){
 const ids=new Set(rows(a).map(r=>r.game_id))
 let rides=0,led=0
 for(const e of db.game_events){
  if(!ids.has(e.game_id)||e.type!=='proposal'||!e.accepted)continue
  const team=e.team.map(root)
  if(team.includes(a)){
   if(team.includes(b))rides++
   if(root(e.leader)===b)led++
  }
 }
 return {rides,led}
}
function connections(id){
 const peers=active().filter(p=>p.player_id!==id).map(p=>({id:p.player_id,...pair(id,p.player_id),...joint(id,p.player_id)}))
 function best(title,fn,detail){
  const scores=peers.map(fn),max=Math.max(-1,...scores)
  return metric(title,max<0?na:peers.filter((p,i)=>scores[i]===max).map(p=>name(p.id)+' <small>'+detail(p)+'</small>').join('、'))
 }
 return '<h3>'+name(id)+' 的圆桌关系</h3><div class="metrics">'+
 best('最佳搭档 · 同阵营胜场',p=>p.same.w||-1,p=>p.same.w+' / '+p.same.n)+
 best('同阵营胜率最高 · 至少 3 局',p=>p.same.n>=3?p.same.rate:-1,p=>rate(p.same))+
 best('投票分歧最大 · 至少 3 次',p=>p.total>=3?1-p.agree/p.total:-1,p=>(p.total-p.agree)+' / '+p.total)+
 best('最常带我出征',p=>p.led||-1,p=>p.led+' 次')+
 best('共同出征最多',p=>p.rides||-1,p=>p.rides+' 次')+'</div>'
}