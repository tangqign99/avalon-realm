
window.RoundAtlas=(()=>{
 const {lenses,compare}=TrustLens
 const blank=()=>({mode:'pass',size:0,round:0,seat:0,ordinary:false,reverse:false})
 let state=blank(),data,book,all,center='',peer='',selected=0,pivots=false,flip=false,
  group=0,current=null,visible=[],notice='',sort='',reverseSort=false,roundKey=''
 const pct=n=>n==null?'—':Math.round(n*100)+'%'
 const me=()=>state.reverse?'b':'a',them=()=>state.reverse?'a':'b'
 const frame=()=>document.getElementById('playerFrame')?.contentWindow
 const host=()=>frame()?.document.getElementById('trustMap')
 const player=id=>data.players.get(id)
 const label=id=>data.labels.get(id)||'未记录'
 const name=id=>esc(label(id))
 const avatar=id=>`<i class="taFace" aria-hidden="true" style="${esc(Portraits.css(player(id)||registered(id)))}"></i>`
 const ico={
  orbit:'M17 4A10 10 0 1 0 21 12M12 2v4m0 12v4M2 12h4m12 0h4M12 8l1.4 2.6L16 12l-2.6 1.4L12 16l-1.4-2.6L8 12l2.6-1.4zM19 2v6m-3-3h6',
  filter:'M3 6h9m4 0h5M3 12h4m4 0h10M3 18h11m4 0h3M12 4v4m-5 2v4m11 2v4',
  help:'M12 2a10 10 0 1 0 .01 0 M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3v.1',
  share:'M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2',
  swap:'M3 8h17l-4-4M21 16H4l4 4',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19 19 5',
  turn:'M3 10h11a6 6 0 0 1 0 12M9 4l-6 6 6 6',
  list:'M4 4h16v16H4zM8 8h8m-8 4h8m-8 4h4',
  down:'M6 9l6 6 6-6',eye:'M2 12Q12-2 22 12Q12 26 2 12M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  focus:'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z',
  sword:'M5 3l4 1 10 12-2 2L5 7zm9 16 6-6m-2 5 3 3M3 21l6-6M4 13l6 6M15 7l4-4 2 0-1 4-4 3'
 }
 const svg=k=>`<svg class="taIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ico[k]}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`
 const button=(act,body,cls='',attr='')=>`<button type="button" class="${cls}" data-act="${act}" ${attr}>${body}</button>`
 const press=value=>'aria-pressed="'+!!value+'"'
 const numbered=(n,total,prev,next,noun)=>`<div class="taPager">${button(prev,svg('left'),'','aria-label="上一'+noun+'" '+(n?'':'disabled'))}<span>${n+1} / ${total}</span>${button(next,svg('right'),'','aria-label="下一'+noun+'" '+(n+1===total?'disabled':''))}</div>`
 const lens=()=>lenses[state.mode]
 const idOf=p=>data.roster.indexOf(player(p))
 const keyOf=e=>String(data.history.get(e.rec.game.id)?.date)+'-'+e.rec.order
 const dateOf=e=>shortDate(data.history.get(e.rec.game.id))
 function rebuild(){
  data=TrustLens.index(registryData(),id=>rootPlayer(id))
  data.labels=new Map(data.roster.map(p=>[p.player_id,regLabel(registered(p.player_id))]))
  data.history=new Map(db.history.map(h=>[h.game_id,h]))
  book=null
 }
 function choose(){
  if(!data.players.has(center))center=data.roster[0]?.player_id
  if(!book){
   book=Object.fromEntries(Object.keys(lenses).map(mode=>[mode,TrustLens.pairs(data,{...state,mode})]))
  }
  all=book[state.mode].filter(p=>p[me()]===center).sort(compare)
  if(!data.players.has(peer)||center===peer)peer=all[0]?.[them()]||data.roster.find(p=>p.player_id!==center)?.player_id
  const j=all.findIndex(x=>x[them()]===peer)
  group=Math.floor(Math.max(0,j)/8)
  current=all[j]||null
  if(!current){
   visible=[]
   if(roundKey&&!notice)notice='本机没有这次提案的可比记录，请确认战报已同步。'
   roundKey=''
   return
  }
  if(!current.pivots)pivots=false
  visible=current.events.filter(e=>!pivots||e.pivot)
  if(roundKey){
   const pos=visible.findIndex(e=>keyOf(e)===roundKey)
   if(pos>=0)selected=pos
   else if(!notice)notice='未找到分享的提案，以下显示本机的其他记录。'
   roundKey=''
  }
  if(selected===-1)selected=visible.findIndex(e=>e.pivot&&e.hit)
  if(selected<0||selected>=visible.length)selected=0
 }
 function resetCase(){selected=-1;flip=false;pivots=false;roundKey=''}
 const flag=()=>!!(state.size||state.round||state.seat||state.ordinary)
 function heading(){
  return `<div class="taHead">${frame().relationControls(center,peer)}
   <div class="taTools">${button('filters',svg('filter')+(flag()?'已筛选':'筛选'),'',press(flag()))}${button('help',svg('help')+'读图') }${button('share',svg('share')+'分享','taShare',current?'':'disabled')}</div></div>
   ${notice?`<div class="taAlert" role="status">${esc(notice)}</div>`:''}
   ${flag()?`<div class="taFilters">${esc(filterText())}${button('clear','清除筛选 ×')}</div>`:''}`
 }
 function filterText(){
  return [state.size&&state.size+' 人局',state.round&&'第 '+state.round+' 轮',state.seat&&['','投票人在车上','投票人在车下'][state.seat],state.ordinary&&'不计梅林的票'].filter(Boolean).join(' · ')
 }
 function tabBar(){
  const reverse={pass:'谁放过我',stop:'谁反对我',trust:'谁信任我',change:'换我上车'}
  return `<div class="taTabs">${Object.entries(lenses).map(([key,l])=>button('mode-'+key,state.reverse?reverse[key]:l.name,'',press(state.mode===key))).join('')}</div>`
 }
 // The diagram is a navigable eight-seat compass. Spokes end at actual
 // player buttons. The selected spoke and its two guide stars point to the file.
 const polar=(angle,r)=>[250+r*Math.sin(angle),250-r*Math.cos(angle)].map(x=>x.toFixed(2))
 function compass(count,active){
  let ink=''
  for(let n=0;n<132;n++){
   const a=n*2*Math.PI/132
   ink+=`<path d="M${polar(a,222)}L${polar(a,n%11?227:233)}" opacity="${n%11?.37:.87}"/>`
  }
  for(const radius of [73,81,133,185,216,220,236])ink+=`<circle cx="250" cy="250" r="${radius}" opacity="${radius===220?.6:.29}" ${radius===133?'stroke-dasharray="2 5"':''}/>`
  for(let k=0;k<16;k++){
   ink+=`<g transform="rotate(${22.5*k} 250 250)"><path d="M250 40 244 62 250 55 256 62Z M250 60V165" opacity=".16" fill="var(--dial)" fill-opacity=".2"/>
   <path d="M250 8l3 6 6 1-6 2-3 7-2-7-6-2 6-1z" fill="var(--dial)" opacity="${k%2?.56:.96}"/></g>`
  }
  for(let k=0;k<count;k++){
   const a=k*2*Math.PI/count
   const focused=k===active
   ink+=`<g class="${focused?'taRay':''}" stroke="${focused?'var(--ray)':'var(--spoke)'}" opacity="${focused?1:.48}"><path d="M${polar(a,74)}L${polar(a,172)}" stroke-width="${focused?2.7:1.2}"/>
   <path transform="translate(${polar(a,114).join(' ')}) rotate(${a*180/Math.PI})" fill="${focused?'var(--ray)':'var(--spoke)'}" d="M0-7 3 0 0 7-3 0Z"/></g>`
  }
  return `<svg viewBox="0 0 500 500" aria-hidden="true" class="taCompass"><g stroke="var(--dial)" stroke-width="1" fill="none">${ink}</g></svg>`
 }
 function stars(){
  // Deterministic sky, stable across votes and theme changes.
  return '<svg aria-hidden="true" class="taSky" viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice">'+Array.from({length:220},(_,n)=>{
   const x=(17+n*137.5+Math.sin(n*13)*42)%600,y=(571+n*373.3+Math.cos(n*32)*63)%600
   return n%14?`<circle cx="${x|0}" cy="${y|0}" r="${n%4?.75:1.45}" fill="#fff5da" opacity="${.15+n%7*.08}"/>`:
    `<path transform="translate(${x|0} ${y|0})" fill="#ffd891" opacity=".74" d="M0-5 1-1 4 0 1 1 0 5-1 1-4 0-1-1Z"/>`
  }).join('')+'</svg>'
 }
 const sky=stars()
 function map(){
  const visiblePeers=all.slice(group*8,group*8+8)
  const active=visiblePeers.indexOf(current)
  const centerButton=button('picker',avatar(center)+`<b>${name(center)} ${svg('down')}</b>`,'taCore','aria-label="切换中心玩家，当前为'+name(center)+'"')
  const orbit=visiblePeers.map((p,i)=>{
   const id=p[them()],a=i*2*Math.PI/visiblePeers.length
   return button('peer-'+idOf(id),avatar(id)+`<span>${name(id)}</span><b>${pct(p.rate)}<small>${p.hits}/${p.n}</small></b>`,'taNode',
    `${press(i===active)} style="left:${50+36.4*Math.sin(a)}%;top:${50-36.4*Math.cos(a)}%" title="${name(id)} · ${lens().label} ${p.hits}/${p.n}"`)
  }).join('')
  const direction=state.reverse?'其他人看 '+label(center):label(center)+' 看其他人'
  return `<div class="taSkyPanel">${sky}
    <div class="taMapHeader"><div class="taToggle">${button('out','我看别人','',press(!state.reverse))}${button('in','别人看我','',press(state.reverse))}</div>
    ${button('picker',svg('eye')+'切换玩家 '+svg('down'),'taPick')}</div>
    <div class="taMap" aria-label="${esc(direction)} · ${lens().label}">${compass(visiblePeers.length,active)}${centerButton}${orbit}</div>
    <div class="taFoot"><span>✦　${lens().label}率 · 点头像查票</span>${all.length>8?numbered(group,Math.ceil(all.length/8),'prevPage','nextPage','页'):''}</div>
   </div>`
 }
 function pairText(p){
  const a=name(p.a),b=name(p.b)
  if(state.mode==='change')return `同轮只换一人，换上 ${b} 后，${a} 有 <strong>${p.hits} 次改票</strong>。`
  if(state.mode==='trust')return `${b} 上车的 ${p.n} 次提案中，${a} 投了 <strong>${p.hits} 次赞成</strong>。`
  return `${b} 是车上唯一邪恶方时，${a} 投了 <strong>${p.hits} 次${lens().verb}</strong>。`
 }
 const meter=(title,n,k,alt)=>`<div class="taBar ${alt?'taAlt':''}"><span>${title}</span><i><b style="width:${k?n*100/k:0}%"></b></i><strong>${pct(k?n/k:null)}</strong><small>${n}/${k}</small></div>`
 function alignment(){
  const {a,b}=current
  const votes=book.trust.find(p=>p.a===a&&p.b===b).events
  const good=votes.filter(e=>e.rec.riders.every(r=>r.side==='正义'))
  const evil=votes.filter(e=>e.rec.single===b)
  const yes=group=>group.filter(e=>e.voter.yes).length
  const delta=good.length&&evil.length?Math.round(100*(yes(good)/good.length-yes(evil)/evil.length)):null
  return `<p>${name(b)} 上车时，${name(a)} 在两种队伍中的赞成率</p>
   ${meter('全员正义',yes(good),good.length,true)}
   ${meter('仅对方邪恶',yes(evil),evil.length,false)}
   <p>${delta===null?'两组都需要有记录才能比较。':delta===0?'两组赞成率相近。':'全员正义时的赞成率'+(delta>0?'高 ':'低 ')+Math.abs(delta)+' 个百分点。'}${Math.min(good.length,evil.length)<3?'至少一组不足 3 票，样本较少。':''}</p>
   <p>按当前筛选统计。只比较整车阵营明确、其他队员均为正义方的提案。不同轮次、队长和队友也会影响投票。</p>`
 }
 function summary(p){
  const who=(id,action)=>button(action,avatar(id)+`<b>${name(id)}</b>`,'taWho','title="选为中心玩家"')
  return `<div class="taPair"><div>${who(p.a,'focus-'+idOf(p.a))}<span class="taArrow">→</span>${who(p.b,'focus-'+idOf(p.b))}</div>
   ${button('exchange',svg('swap')+'对调','taFlat','title="查看反方向的投票"')}</div>
   <div class="taRead"><span class="taAmount">${pct(p.rate)}</span><div><small>${lens().label}率　·　${p.games.size} 局 ${p.n} 票${p.n<3?'　·　样本少':''}</small><p>${pairText(p)}</p></div></div>
   ${meter(name(p.a),p.hits,p.n,false)}${meter('同位置好人',p.other,p.total,true)}
   <div class="taHint"><span>${p.total?'对照同一提案中，同在车上或同在车下的其他正义方。':'本组提案没有可对照的同位置正义方。'}</span>${state.mode==='change'?'':button('alignment','正邪对照')}</div>`
 }


 function lesson(p){
  const affected=p.events.filter(e=>e.pivot&&e.voter.yes&&e.hit)
  const losses=affected.filter(e=>data.history.get(e.rec.game.id).logs[e.rec.order-1].ok===false)
  const rejects=p.events.filter(e=>e.hit&&e.pivot&&!e.voter.yes)
  let detail
  if(state.mode==='change'){
   const yes=p.events.filter(e=>e.hit&&e.voter.yes).length
   const changes=[yes&&yes+' 次从反对改为赞成',p.hits-yes&&(p.hits-yes)+' 次从赞成改为反对'].filter(Boolean)
   detail=`换上 ${name(p.b)} 后，${changes.join('，')||'投票都没有变化'}。可对照两次的队长和被换下的人。`
  }else if(!p.hits)detail=`这 ${p.n} 票都投了${state.mode==='stop'?'赞成':'反对'}。换到「${state.mode==='trust'?'换人改票':'信任谁'}」对照，看看同一个人上车时，队伍变化会不会影响投票。`
  else if(state.mode==='stop')detail=`${p.hits} 次反对里，${rejects.length} 次只要改投赞成就能通过。另有 ${p.events.filter(e=>e.hit&&e.rec.yes*2>e.rec.people.length).length} 次在多数赞成时投了反对。`
  else if(affected.length)detail=`有 ${affected.length} 次，${name(p.a)} 改投反对就能否决组队。${losses.length?'其中 '+losses.length+' 次任务后来失败了。':'这些任务后来都成功了。'}`
  else detail=`${p.hits} 次赞成均未左右组队结果。可以看看换人前后的票型，分清是跟票还是逆着多数投票。`
  return `<div class="taLesson">${svg('focus')}<div>${detail}</div></div>`
 }
 function lineUp(rec,e,simulated){
  return `<div class="taVotes" style="--count:${rec.people.length}">${rec.people.map(p=>{
   const yes=simulated&&p.id===e.voter.id?!p.yes:p.yes
   const detail=`${p.seat}号 ${p.name_at_game} · ${p.role||'身份未知'} · ${p.side||'当轮阵营不详'} · ${yes?'赞成':'反对'}${p.leader?' · 队长':''}${p.on?' · 上车':''}`
   return `<div class="taVote ${p.id===e.voter.id?'taVoter':''}" title="${esc(detail)}" aria-label="${esc(detail)}">
    <span class="${p.on?'taIn':''} ${yes?'taYes':'taNo'}">${p.seat}${yes?'✓':'×'}</span><b class="${p.side==='邪恶'?'taEvil':p.side==='正义'?'taGood':''}">${esc(p.name_at_game)}</b></div>`
  }).join('')}</div>`
 }
 function caseFile(){
  const e=visible[selected],{rec,voter,flipped}=e,h=data.history.get(rec.game.id)
  const row=h.logs[rec.order-1]
  const n=rec.people.length,yes=flip?flipped:rec.yes
  const result=flip?yes*2>n:rec.accepted
  const mission=!rec.accepted?'':row.ok?'任务成功':'任务失败'
  const verdict=`${yes} 赞成 · ${n-yes} 反对　${result?'通过':'否决'}`
  const note=flip?(e.pivot?'组队结果改变':'组队结果不变'):(rec.accepted?mission+' · '+row.f+' 张失败牌':'未出征')
  const seats=p=>`${p.seat} 号 ${esc(p.name_at_game)}`
  const teamLine=r=>`<div class="taTeam">${icon('crown')}${state.mode==='change'?'第 '+r.num+' 提 · ':''}${seats(r.people.find(x=>x.leader))} <span>带</span> ${r.riders.map(x=>x.seat).join(' · ')}${r===rec&&rec.r===4&&n>=7?'<em>双失败</em>':''}${r===rec&&e.pivot?'<em>关键票</em>':''}</div>`
  const from=rec.swap?.prev.people[voter.seat-1]
  const swap=rec.swap?`<div class="taSwapLine">与上一提相比，换下 ${seats(rec.swap.removed)}，换上 ${seats(rec.swap.added)}。${name(voter.id)}${from.yes===voter.yes?'仍投':'改投'}${voter.yes?'赞成':'反对'}。</div>`:''
  return `<div class="taFileTop">
    <h3>${svg('list')}逐票回看</h3>
    ${button('pivot','仅关键票 '+current.pivots,'taFilter',press(pivots)+(current.pivots?'':' disabled'))}
    ${numbered(selected,visible.length,'prevCase','nextCase','票')}</div>
    <div class="taProof">
     <div class="taDate">${button('cases','第 '+rec.r+' 轮 · 第 '+rec.num+' 提 '+svg('down'),'taFlat')}<small>${esc(dateOf(e))}</small></div>
     ${state.mode==='change'?teamLine(rec.swap.prev)+lineUp(rec.swap.prev,e,false)+swap:''}
     ${teamLine(rec)}
     ${lineUp(rec,e,flip)}
     <div class="taKey"><span>金框上车</span><span class="taGood">蓝名正义</span><span class="taEvil">红名邪恶</span><span>下划线标记投票人</span></div>
     <div class="taVerdict ${flip?'taSim':''}" aria-live="polite"><b>${flip?'模拟 · ':''}${verdict}</b><span>${note}</span></div>
     ${state.mode!=='change'?swap:''}
     <div class="taProofTools">${button('flip',svg('turn')+(flip?'还原实际票型':'如果 '+voter.seat+' 号改投'+(voter.yes?'反对':'赞成')),'taTest',press(flip))}
     ${button('more',svg('eye')+'看身份','taFlat')}</div>
    </div>`
 }
 function panel(){
  if(!current)return `<div class="taPaper taEmpty">${svg('orbit')}<h2>${name(center)} 和 ${name(peer)} 暂无符合条件的票</h2><p>${lens().help}</p>${flag()?button('clear','清除筛选'):button('picker','换个玩家')}</div>`
  return `<div class="taPaper">${summary(current)}${lesson(current)}<div class="taFile">${caseFile()}</div></div>`
 }
 function matrix(){
  const rows=new Map()
  for(const [mode,entries] of Object.entries(book))for(const pair of entries){
   if(pair[me()]!==center)continue
   const id=pair[them()]
   if(!rows.has(id))rows.set(id,{id})
   rows.get(id)[mode]=pair
  }
  const ordered=[...rows.values()],by=sort||state.mode
  ordered.sort((a,b)=>{
   if(!a[by]||!b[by])return Number(!!b[by])-Number(!!a[by])
   return (reverseSort?-1:1)*compare(a[by],b[by])
  })
  if(!ordered.length)return ''
  return `<div class="taRoster"><div class="taRosterHead"><h3>${svg('orbit')}${name(center)} 的全桌对照</h3><small>满 3 票优先 · 点数字查原票</small></div>
   <div class="taRow taLabels"><span>${state.reverse?'投票人':'上车人'}</span>${Object.keys(lenses).map(m=>button('sort-'+m,lenses[m].label+(by===m?(reverseSort?' ↑':' ↓'):''),'',press(by===m))).join('')}</div>
   ${ordered.map(row=>`<div class="taRow ${row.id===peer?'taChosen':''}">${button('focus-'+idOf(row.id),avatar(row.id)+'<span>'+name(row.id)+'</span>','taName')}
   ${Object.keys(lenses).map(m=>row[m]?button('cell-'+m+'-'+idOf(row.id),`<b>${pct(row[m].rate)}</b><small>${row[m].hits}/${row[m].n}</small>`,'',press(m===state.mode&&row.id===peer)+' aria-label="'+name(row.id)+' '+lenses[m].label+' '+row[m].hits+'/'+row[m].n+'"'):'<span>—</span>').join('')}</div>`).join('')}</div>`
 }
 function body(){
  choose()
  return `${heading()}<div class="taBook"><div class="taLeft">${tabBar()}${map()}</div><div id="taDossier">${panel()}</div></div>${allTables()}`
 }
 function allTables(){
  const list=matrix()
  return list?'<details class="taAll"><summary>全桌投票对照 <small>'+data.games.size+' 局 · '+data.rows.length+' 次有效提案</small></summary>'+list+'</details>':''
 }
 function picker(){
  return `<div class="taChoices">${data.roster.map((p,k)=>button('focus-'+k,avatar(p.player_id)+'<span>'+name(p.player_id)+'</span><small>'+(data.played.get(p.player_id)||0)+' 局</small>','',press(center===p.player_id))).join('')}</div>`
 }
 function choices(){
  const nums=[...new Set([...data.games.values()].map(g=>g.seats.length))].sort((a,b)=>a-b)
  const line=(key,title,options)=>`<fieldset><legend>${title}</legend>${options.map(([v,label])=>button('filter-'+key+'-'+v,label,'',press(Number(state[key])===v))).join('')}</fieldset>`
  return line('size','对局人数',[[0,'全部'],...nums.map(n=>[n,n+' 人'])])+line('round','提案轮次',[[0,'全部'],...[1,2,3,4,5].map(n=>[n,'第 '+n+' 轮'])])+line('seat','投票人的位置',[[0,'不限'],[1,'车上'],[2,'车下']])+line('ordinary','投票人身份',[[0,'全部正义方'],[1,'排除梅林']])+`<div class="taBottom">${button('clear','清除筛选')}${button('close','完成','taShare')}</div>`
 }
 function evidence(){
  const e=visible[selected],{rec}=e,h=data.history.get(rec.game.id),log=h.logs[rec.order-1]
  return `<p>${esc(dateOf(e))} · 第 ${rec.r} 轮第 ${rec.num} 提</p><div class="taPeople">${rec.people.map(p=>`<div>
   <b>${p.seat}</b>${avatar(p.id)}<span>${esc(p.name_at_game)}<small>${p.leader?'队长 ':''}${p.on?'上车':'车下'}</small></span>
   <span class="${p.side==='邪恶'?'taEvil':p.side==='正义'?'taGood':''}">${esc(p.role||'身份未录')}<small>${p.side?'当轮'+p.side:'当轮阵营不详'}</small></span><b class="${p.yes?'taSupport':'taEvil'}">${p.yes?'赞成':'反对'}</b></div>`).join('')}</div>
   <p>${rec.accepted?'实际通过，'+(log.ok?'任务成功':'任务失败')+'。失败牌 '+log.f+' 张。':'实际否决，未执行任务。'}${log.target?'王者之剑由 '+log.holder+' 号翻转 '+log.target+' 号的牌。':''}</p>
   ${rec.r===4&&rec.people.length>=7?'<p>本轮需要两张失败牌。只有一名邪恶方在车上，不能直接认定组队有误。</p>':''}
   <p>同位置好人对照　${e.peers.map(p=>p.seat+' 号'+(p.yes?'赞成':'反对')).join('、')||'无可比票'}</p>`
 }
 function guide(){
  return `<div class="taGuide"><p>中心是你选的玩家。「我看别人」看中心玩家投给了谁，「别人看我」看谁为中心玩家的车投了票。点头像看逐票记录，点中心换人。</p>
   <h4>四种看法</h4>${Object.values(lenses).map(l=>'<p><b>'+l.label+'</b>　'+l.help+'</p>').join('')}
   <h4>怎么读这些数字</h4>
   <p>只看当轮正义方对他人组队的表决，排除投票人自己带队、第五提案、无效队伍和不完整票型。兰斯洛特按当轮反转记录计算，阵营不明时不猜测。单邪统计要求整车阵营都明确。</p>
   <p>换人改票要求两次表决都有效、投票人都不是队长且上车状态不变。每条关系满 3 票优先按比例排序，比例相同先看票数。</p>
   <p>同位置好人是同次表决中其他正义方，和投票人同在队内或同在队外，排除队长与被观察的乘客。按可比较的票计数。</p>
   <p>「关键票」指只翻转这一票就能改变组队结果，过半才通过。模拟不推演后续任务，不改原始战报。</p>
   <p>投票针对整队。剑、双失败规则、发言和已知信息都会影响取舍，比例不能证明某人被骗或识破了谁。</p></div>`
 }


 function hash(){
  const params=new URLSearchParams({...state,reverse:+state.reverse,ordinary:+state.ordinary,center:label(center),peer:label(peer),vote:keyOf(visible[selected])})
  return '#atlas?'+params.toString()
 }
 function readHash(){
  if(location.hash.startsWith('#atlas?')&&!watch&&!g){
   const q=new URLSearchParams(location.hash.slice(7))
   state=blank();resetCase();book=null;sort='';reverseSort=false;notice=''
   if(Object.hasOwn(lenses,q.get('mode')))state.mode=q.get('mode')
   for(const [k,max] of [['size',10],['round',5],['seat',2]]){
    const v=Number(q.get(k));if(Number.isInteger(v)&&v>0&&v<=max)state[k]=v
   }
   for(const key of ['reverse','ordinary'])state[key]=q.get(key)==='1'
   center=data.roster.find(p=>label(p.player_id)===q.get('center'))?.player_id||''
   peer=data.roster.find(p=>label(p.player_id)===q.get('peer'))?.player_id||''
   roundKey=q.get('vote')||''
   if(q.has('center')&&(!center||!peer))notice='当前名册还没匹配到分享的玩家，暂时展示可用记录。'
  }
 }
 function share(){
  const url=new URL(location.href)
  url.hash=hash()
  const p=current
  return `<p>${name(p.a)} → ${name(p.b)}　${lens().label}率 ${pct(p.rate)}（${p.hits}/${p.n}）</p>
   <p>朋友打开链接后，可以看同一组玩家、筛选条件和提案。链接包含玩家昵称，不含照片、笔记或整局数据。对方需要有对应战报。</p>
   <input id="taLink" aria-label="图谱链接" value="${esc(url.href)}" readonly><div class="taBottom">${button('copy','复制链接','taShare')}${navigator.share?button('send','发送给朋友'):''}</div>`
 }
 function cases(){
  return `<div class="taCaseList">${visible.map((e,k)=>button('pick-'+k,`<span>${esc(dateOf(e))}<small>第 ${e.rec.r} 轮 · 第 ${e.rec.num} 提　${e.rec.riders.map(p=>p.seat).join('·')} 号上车</small></span><span>${e.pivot?'关键票　':''}<b class="${e.voter.yes?'taSupport':'taEvil'}">${e.voter.yes?'赞成':'反对'}</b></span>`,'',press(selected===k))).join('')}</div>`
 }
 function dialog(title,inside){
  const d=document.createElement('dialog'),wrap=document.createElement('div')
  wrap.id='trustMap';wrap.appendChild(d);wrap.onclick=act
  d.className='taDialog';d.setAttribute('aria-label',title)
  d.innerHTML=`<div class="taDlgTitle"><h3>${title}</h3>${button('close',svg('close'),'','aria-label="关闭"')}</div><div id="taContents">${inside}</div>`
  d.onclose=()=>wrap.remove()
  document.body.appendChild(wrap);d.showModal()
 }
 function redraw(scroll=''){
  if(!host())return
  notice='';dropHash(true)
  paint()
  if(scroll==='top')host().scrollIntoView({block:'start'})
  else if(scroll==='panel'&&frame().matchMedia('(max-width: 840px)').matches)host().querySelector('#taDossier').scrollIntoView({block:'start'})
 }
 async function act(event){
  const b=event.target.closest('button[data-act]')
  if(!b||!host()||b.disabled)return
  const [cmd,v,w]=b.dataset.act.split('-'),d=b.closest('dialog')
  if(cmd==='close'){d?.close();return}
  if(cmd==='filters')return dialog('筛选提案',choices())
  if(cmd==='help')return dialog('读懂关系图谱',guide())
  if(cmd==='picker')return dialog('切换中心玩家',picker())
  if(cmd==='cases')return dialog('选择提案',cases())
  if(cmd==='more')return dialog('当轮身份与实际票型',evidence())
  if(cmd==='alignment')return dialog('正邪对照',alignment())
  if(cmd==='share')return dialog('分享这条关系',share())
  if(cmd==='copy'||cmd==='send'){
   const input=d.querySelector('input')
   try{
    if(cmd==='send')await navigator.share({title:'圆桌关系图谱',text:label(current.a)+' → '+label(current.b)+' · '+lens().label+'率 '+pct(current.rate),url:input.value})
    else{await navigator.clipboard.writeText(input.value);b.textContent='已复制'}
   }catch(err){if(err.name!=='AbortError'){input.select();b.textContent='请长按复制'}}
   return
  }
  if(cmd==='filter'){
   state[v]=v==='ordinary'?!!Number(w):Number(w)
   book=null;resetCase()
   d.querySelector('#taContents').innerHTML=choices()
   d.onclose=()=>{d.parentElement?.remove();redraw()}
   // Keep the dialog open until the selection is complete.
   return
  }
  if(d){d.onclose=()=>d.parentElement?.remove();d.close()}
  if(cmd==='sort'){
   reverseSort=(sort||state.mode)===v?!reverseSort:false;sort=v
   host().querySelector('.taRoster').outerHTML=matrix()
   return
  }
  if(['pivot','prevCase','nextCase','pick','flip'].includes(cmd)){
   if(cmd==='flip')flip=!flip
   else{
    dropHash(true)
    flip=false
    if(cmd==='pivot'){pivots=!pivots;selected=0;choose()}
    else selected=cmd==='pick'?Number(v):selected+(cmd==='prevCase'?-1:1)
   }
   host().querySelector('.taFile').innerHTML=caseFile()
   host().querySelector('.taFile [data-act="'+(cmd==='pick'?'cases':cmd)+'"]')?.focus({preventScroll:true})
   return
  }
  if(cmd==='exchange'&&!book[state.mode].some(p=>p.a===current.b&&p.b===current.a))return dialog('没有反向记录','<p>在当前条件下，两人反过来还没有可比的票。可以调整筛选，或切换到「信任谁」。</p>')
  resetCase()
  if(cmd==='swap')[center,peer]=[peer,center]
  if(cmd==='clear'){state={...blank(),mode:state.mode,reverse:state.reverse};book=null}
  if(cmd==='peer')peer=data.roster[v].player_id
  if(cmd==='focus'){center=data.roster[v].player_id;peer=''}
  if(cmd==='mode'||cmd==='cell'){
   state.mode=v;sort='';reverseSort=false
   if(cmd==='cell')peer=data.roster[w].player_id
  }
  if(cmd==='out'||cmd==='in')state.reverse=cmd==='in'
  if(cmd==='exchange')state.reverse=!state.reverse
  if(cmd==='prevPage'||cmd==='nextPage')peer=all[(group+(cmd==='prevPage'?-1:1))*8][them()]
  redraw(cmd==='focus'||cmd==='cell'?'top':cmd==='peer'?'panel':'')
 }
 function paint(){
  const div=host()
  if(!div)return
  div.innerHTML=body()
  div.onclick=act
  if(center&&peer)frame().relationFacts()
 }
 function dropHash(keepTab=false){
  if(/^#atlas(\?|$)/.test(location.hash))history.replaceState(null,'',location.pathname+location.search+(keepTab?'#atlas':''))
 }
 function leave(){
  dropHash()
  state=blank();resetCase();book=null;notice='';sort='';reverseSort=false;current=null;visible=[]
 }
 function select(index,id){
  resetCase()
  if(index)peer=id
  else{
   if(id===peer)peer=center
   center=id
  }
  redraw()
 }
 function mount(a,b){
  const retain=current&&a===center&&b===peer&&visible[selected]
  const saved=retain?keyOf(visible[selected]):''
  rebuild()
  center=a||'';peer=b||''
  resetCase()
  roundKey=saved
  const link=/^#atlas(\?|$)/.test(location.hash)
  readHash()
  paint()
  if(link&&!retain)requestAnimationFrame(()=>host()?.scrollIntoView({block:'start'}))
 }
 function loaded(){
  if(!host())return
  frame().refreshPlayerArchives()
 }
 function launch(){
  if(!watch&&!g&&/^#atlas(\?|$)/.test(location.hash)){
   show('stats')
  }
 }
 window.addEventListener('hashchange',launch)
 return {mount,select,loaded,leave}
})()
