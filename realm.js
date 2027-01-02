const crest='<svg class="crest" aria-hidden="true"><use href="#crest"/></svg>'
const paths={
 undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
 link:'M10 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
 exit:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
 home:'M4 4l16 16m-7-2 5-5M4 20L20 4m-9 14-5-5M4 4l1 5M4 4l5 1m11-1-1 5m1-5-5 1',
 history:'M4 6v5h5M4 11a8 8 0 1 1 1 6M12 8v5l3 2',
 stats:'M3 20v-3q0-4 6-4t6 4v3M9 4a3.5 3.5 0 1 0 .01 0M16 4q6 3 0 7m1 3q4 0 4 6',
 crown:'M3 6l5 5 4-7 4 7 5-5-2 11H5ZM6 20h12',
 moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
 magic:'M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2Z',
 shuffle:'M3 6h3c5 0 7 12 11 12h4l-3-3m3 3-3 3M3 18h3l3-4m5-6 3-2h4l-3-3m3 3-3 3'
}
function icon(k){return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'}
function scene(){
 return '<div class="world"><div class="fog"></div>'+Array.from({length:46},(_,i)=>'<i style="left:'+i*37%100+'%;top:'+i*71%100+'%;animation-delay:-'+i*.6+'s;animation-duration:'+(7+i%7)+'s"></i>').join('')+'</div>'
}
function board(list,k,fn){
 const round=['team','no','holder'].includes(k)
 if(!round)return '<div class=row>'+list.map(i=>btn(person(i),fn(i),g[k]===i)).join('')+'</div>'
 const len=list.length
 return '<div class="board '+(k==='no'?'voting':'')+'"><div class="dial">'+compass()+'</div><div class="core">'+crest+'<b>'+(k==='holder'?'<img class=bladeMedal src=media/sword.webp alt=王者之剑>':k==='team'?g.team.length+' / '+size():'<div class="voteTotals"><strong>✓ '+(len-g.no.length)+'</strong><strong>× '+g.no.length+'</strong></div>')+'</b><small>'+roundTitle(g.r)+'</small></div>'+list.map((i,j)=>{
 const a=j*2*Math.PI/len
 return '<button style="left:'+(50+40*Math.sin(a))+'%;top:'+(50-40*Math.cos(a))+'%" class="seat '+(i===g.l?"captain ":"")+(k==='holder'?(canHold(i)?(g.holder===i?'on':'eligible'):'unavailable'):(g[k].includes(i)?'on':''))+'" onclick="'+fn(i)+'">'+(i===g.l?'<i class="leaderTag">'+icon('crown')+'队长</i>':'')+'<b>'+i+'</b><span>'+esc(g.names[j])+'</span><em>'+seatMarks(i)+'</em>'+(k==='no'?'<i class="voteSign">'+(g.no.includes(i)?'×':'✓')+'</i>':'')+'</button>'
 }).join('')+'</div>'
}
function draw(){
 const home=page==='home',play=page==='play'
 const nav=watch?'':[['home',g?'对局':'开局'],['history','历史'],['stats','玩家']].map(([k,t])=>btn(icon(k)+t,go(k==='home'&&g?'play':k),page===k||k==='home'&&play)).join('')
 if(!root.querySelector('.world'))root.innerHTML=scene()+'<div id="ui"></div>'
 if(play&&!watch&&g?.handId)return HandDesk.draw()
 if(watch){
  const ui=document.getElementById('ui')
  if(g)watchBoard(ui,g)
  return
 }
 const title={history:'圆桌编年史',stats:'骑士档案',watch:'公开战报'}
 const png=btn(icon('bookOpen')+'保存公开战报','poster({...g,roles:[],logs:g.logs.map(({by,...a})=>a)})')
 const tools='<div class="gameTools">'+btn(icon('undo')+'撤销','undo()')+btn(icon('exit')+'放弃本局','abandon()')+'</div>'+(canSync()?'<small id="syncFlag">'+(g?.room?'对局观战 · '+g.room.slice(0,6).toUpperCase():'正在连接')+'</small>':'')
 const content=page==='portal'?portal():page==='party'?gatheringView():page==='victory'?celebration(db.history[0]):home?lobby():play?(g.stage==='night'?'<article class="controls night">'+nightRoom()+'<footer>'+tools+'</footer></article>':council(tools,png)):(['stats','history'].includes(page)?'':'<h1>'+title[page]+'</h1>')+(page==='stats'?intelligenceUI():archiveUI())
 document.getElementById('ui').innerHTML=(play?'':'<nav>'+(home?'<button id="backPortal" style="margin-right:auto;min-height:40px;height:auto;padding:6px 9px;border:1px solid currentColor;border-radius:12px;font-size:14px;white-space:nowrap" onclick="partyIndex=-1;show(&quot;portal&quot;)">‹ 返回首页</button>':'<div role="button" aria-label="返回首页" tabindex="0" onclick="partyIndex=-1;show(&quot;portal&quot;)" onkeydown="if(event.key===&quot;Enter&quot;)this.click()">'+crest+'<b>抵抗组织 阿瓦隆</b></div>')+nav+'<button aria-label="切换纸色与夜色" title="切换纸色与夜色" onclick="theme()">◐</button>'+'</nav>')+'<section class="'+(home?'lobby':play?(g.stage==='night'?'game':'game inGame'):'records')+'">'+content+'</section>'
 
}
function compass(){
 let ticks=''
 for(let i=0;i<60;i++)ticks+='<path transform="rotate('+i*6+' 100 100)" d="M100 5v'+(i%5?3:8)+'"/>'
 return '<svg class="compass" viewBox="0 0 200 200" aria-hidden="true"><g stroke="currentColor" fill="none" stroke-width=".7">'+ticks+'<circle cx="100" cy="100" r="83"/><circle cx="100" cy="100" r="46"/>'+Array.from({length:16},(_,i)=>'<g transform="rotate('+i*22.5+' 100 100)"><path d="M100 '+(i%2?31:19)+' 108 50 100 54 92 50Z"/><path fill="currentColor" opacity=".48" d="M100 '+(i%2?31:19)+' 100 54 92 50Z"/></g>').join('')+'</g></svg>'
}
function track(h){
 let missions=h.logs.filter(a=>a.f!==null)
 return '<div class="track">'+Array.from({length:5},(_,i)=>'<b '+(i===3&&h.names.length>=7?'title="两张失败票才失败" aria-label="第四轮，两张失败票才失败" data-double="true"':'')+' role="button" tabindex="0" onkeydown="if(event.key===&quot;Enter&quot;||event.key===&quot; &quot;){event.preventDefault();this.click()}" onclick="roundView(this,'+(i+1)+')" class="'+(missions[i]?missions[i].ok?'success':'failed':i+1===h.r?'current':'')+'">'+(missions[i]?missions[i].ok?'✓':'×':i+1)+(i===3&&h.names.length>=7?'<svg class="doubleCup" viewBox="0 0 26 14" aria-hidden="true"><path fill="currentColor" d="M1 1h10Q11 8 7 8v3h3v2H2v-2h3V8Q1 8 1 1M15 1h10Q25 8 21 8v3h3v2h-8v-2h3V8Q15 8 15 1"/></svg>':'')+'</b>').join('')+'</div>'
}






// The spectator only receives public proposals. Keep the selected column on updates.
let watchPick=null,watchColumns=[],watchPanned=false
window.addEventListener?.('resize',()=>{
 if(typeof watch==='undefined'||!watch||!g||page!=='watch')return
 const box=el('ui')?.querySelector('.watchScroll'),col=box?.querySelector('.watchCol')
 if(!col)return
 const width=col.getBoundingClientRect().width
 if(watchPick===null&&!watchPanned)box.scrollLeft=box.scrollWidth
 else box.scrollLeft=width*(watchPick===null?Math.round(box.scrollLeft/width):Math.max(0,watchPick-2))
})
function watchSelect(index){
 if(!watch||!g)return
 watchPick=index;watchPanned=false
 watchBoard(el('ui'),g,true)
}
function watchRound(r){
 const idx=watchColumns.findLastIndex(a=>a.r===r)
 if(idx>=0)watchSelect(idx)
}
function watchBoard(ui,h,focus=false){
 const old=ui.querySelector('.watchScroll'),scroll=old?.scrollLeft||0
 const n=h.names.length,done=h.logs.filter(a=>a.f!==null),won=done.filter(a=>a.ok).length
 const now=h.afterRound?.r||h.r,phase=h.w?h.w+'方胜利':h.stage==='night'?'夜间行动':phases[h.stage]||'进行中'
 const counts={}
 watchColumns=h.logs.map(a=>({...a,num:counts[a.r]=(counts[a.r]||0)+1}))
 if(!h.w&&['team','revise','speech','prepare','adjust','vote','quest'].includes(h.stage)){
  watchColumns.push({r:h.r,num:(counts[h.r]||0)+1,l:h.l,team:h.team||[],holder:h.holder,abstain:h.abstain,no:h.stage==='quest'?h.no:null,pending:true})
 }
 if(watchPick!==null&&(!watchColumns[watchPick]||watchPick>=watchColumns.length))watchPick=null
 const pos=watchPick??watchColumns.length-1,a=watchColumns[pos],r=a?.r||now
 const iconPic=(file,t)=>'<img src="media/'+file+'.webp" alt="'+t+'" title="'+t+'">'
 const icons={
  lake:'M2 9Q12 0 22 9Q12 19 2 9ZM9 9a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 18q3-3 6 0t6 0t7 0',
  sword:'M9 16 20 5l1-3-4 1L6 14m-2-3 9 9m-5-4-5 5',
  shift:'M3 7h17l-4-4m5 14H4l4 4'}
 const glyph=k=>'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
 const rows=[1,2,3,4,5].map(k=>{
  const lake=h.checks?.find(c=>c.r===k),s=watchColumns.findLast(x=>x.r===k&&x.holder&&x.f!==null),flip=h.mode&&k<=now?h.deck?.[k-1]:null
  return {lake:lake&&[esc(lake.from)+'→'+esc(lake.to||'?'),['待声明','称正义','称邪恶','拒绝'][lake.claim]||'未声明',['','','evil',''][lake.claim]||''],
   sword:s&&[esc(s.holder)+(s.target?'→'+esc(s.target):' 持剑'),s.target===0?'未用':s.pending?'待执行':!s.target?'待补录':['待声明','称原成功','称原失败'][s.claim]||'待声明',s.claim===2?'evil':''],
   shift:typeof flip==='boolean'?[flip?'互换':'不变','',flip?'flip':'']:null}
 })
 const actions=['lake','sword','shift'].map(key=>rows.some(v=>v[key])?'<div class="actionLine '+key+'">'+rows.map((v,i)=>{
  const x=v[key]
  return x?'<button class="'+x[2]+'" aria-pressed="'+(r===i+1)+'" aria-label="'+roundTitle(i+1)+({lake:'湖中女神',sword:'王者之剑',shift:'兰斯洛特'})[key]+x[0]+x[1]+'" onclick="watchRound('+(i+1)+')">'+glyph(key)+x[0]+(x[1]?'<small>'+x[1]+'</small>':'')+'</button>':'<span>·</span>'
 }).join('')+'</div>':'').join('')
 const stage=roundTitle(now)+' · '+esc(phase)
 const tabs=[1,2,3,4,5].map(k=>{
  const m=done.find(x=>x.r===k),has=watchColumns.some(x=>x.r===k)
  return '<button '+(has?'':'disabled')+' aria-pressed="'+(k===r)+'" onclick="watchRound('+k+')">'+roundTitle(k)+'<b class="'+(!m?'':m.ok?'vYes':'vNo')+'">'+(m?m.ok?'✓':'×':k===now&&!h.w?'•':'')+'</b></button>'
 }).join('')
 const names=h.names.map((v,i)=>'<div title="'+esc(v)+'" onclick="tablePrompt(this.title)"><b>'+(i+1)+'</b><span>'+esc(v)+'</span></div>').join('')
 const cols=watchColumns.map((x,i)=>{
  const known=Array.isArray(x.no)&&!x.unknown,yes=known?n-x.no.length-(x.abstain?.length||0):0
  const cells=h.names.map((name,k)=>{
   const id=k+1,aboard=x.team.includes(id),no=known&&x.no.includes(id)
   return '<span class="'+(aboard?'aboard ':'')+(x.abstain?.includes(id)?'waiting':known?no?'neg':'pos':'waiting')+'" title="'+esc(name)+(aboard?' · 出征提名':'')+'">'+(x.abstain?.includes(id)?'弃':known?no?'×':'✓':aboard?'◆':'·')+'</span>'
  }).join('')
  const outcome=x.pending?(x.no?'执行':'待投'):x.f===null?'否决':x.ok?'成功':'失败'
  return '<button aria-pressed="'+(i===pos)+'" aria-label="'+roundTitle(x.r)+'第'+x.num+'次提案，队长'+esc(x.l)+'号，'+outcome+'" onclick="watchSelect('+i+')" class="watchCol '+(x.num===1?'start':'')+'"><b>'+esc(x.r)+'·'+x.num+'</b><em>'+icon('crown')+esc(x.l||'—')+'</em>'+cells+'<strong>'+(known?yes+':'+x.no.length:'—')+'</strong><small class="'+(x.pending?'':x.f===null?'vReject':x.ok?'vYes':'vNo')+'">'+outcome+'</small></button>'
 }).join('')
 const lake=(h.checks||[]).find(c=>c.r===r)
 const lakeInfo=lake?esc(lake.from)+' → '+esc(lake.to||'待选')+'　'+(['待声明','称正义','称邪恶','拒绝声明'][lake.claim]||'未声明'):''
 const sword=a?.holder?esc(a.holder)+(a.f===null?' 持剑 · 否决':a.target===0?' 未使用':a.target?' → '+esc(a.target)+(a.claim?'　'+esc(swordClaims[a.claim]||''):'　未声明'):a.pending?' 持剑':' 持剑 · 待补录'):''
 const shift=h.mode&&typeof h.deck?.[r-1]==='boolean'?(h.deck[r-1]?'阵营互换':'阵营不变'):''
 const marks=(lakeInfo?'<span>'+iconPic('lake','湖中女神')+lakeInfo+'</span>':'')+(sword?'<span>'+iconPic('sword','王者之剑')+sword+'</span>':'')+(shift?'<span>'+iconPic('shift','兰斯洛特')+shift+'</span>':'')
 const info=a?'<div class="watchTeam"><b>'+roundTitle(r)+' · '+a.num+' 提</b><span>'+(a.team.length?'队伍 '+esc(a.team.join(' · ')):'组队中')+'</span><strong>'+(Number.isInteger(a.f)?a.f+' 张失败':a.f===null?'未发车':'')+'</strong></div>':''
 const holder=h.lady?'<span>'+iconPic('lake','湖中女神')+esc(h.lady)+' 持有</span>':''
 ui.innerHTML='<div class="watchShell" style="--n:'+n+'"><header><div><small id="watchStatus">● 对局观战</small><strong>'+stage+'</strong></div><button onclick="theme()" aria-label="切换主题">◐</button><button onclick="poster(g)" aria-label="保存公开战报">保存战报</button></header>'+
 '<div class="watchScore"><span>'+scoreCrest(true)+'正义 <b>'+won+'</b></span><i>✦</i><span><b>'+(done.length-won)+'</b> 邪恶'+scoreCrest(false)+'</span></div>'+
 '<div class="watchTabs">'+tabs+'</div>'+actions+'<div class="watchKey"><span class="vYes">✓ 赞成</span><span class="vNo">× 反对</span><span>▣ 入队</span>'+holder+'<button onclick="watchSelect(null)" '+(watchPick===null&&!watchPanned?'disabled':'')+'>'+(watchPick===null&&!watchPanned?'最新':'回最新')+'</button></div>'+
 (cols?'<div class="watchScroll"><div class="watchGrid" style="--count:'+watchColumns.length+';--n:'+n+'"><div class="watchNames"><b>轮 · 提案</b><em>队长</em>'+names+'<strong>赞 : 反</strong><small>结果</small></div>'+cols+'</div></div>':'<div class="watchEmpty">'+crest+'<p>等待第一支队伍</p></div>')+
 '<div class="watchDetail">'+info+(marks?'<div class="watchMarks">'+marks+'</div>':'')+(h.kill?'<div>刺杀目标 · '+esc(h.kill)+' 号</div>':'')+'</div></div>'
 const box=ui.querySelector('.watchScroll'),col=ui.querySelector('.watchCol[aria-pressed=true]')
 if(!box||!col)return
 box.onscroll=()=>{watchPanned=box.scrollWidth-box.scrollLeft-box.clientWidth>3;const b=ui.querySelector('.watchKey button');if(watchPick===null&&b){b.disabled=!watchPanned;b.textContent=watchPanned?'回最新':'最新'}}
 if(watchPick===null)box.scrollLeft=watchPanned?scroll:box.scrollWidth
 else{
  box.scrollLeft=scroll
  const label=ui.querySelector('.watchNames').getBoundingClientRect(),rect=col.getBoundingClientRect()
  if(focus||rect.left<label.right||rect.right>box.getBoundingClientRect().right)box.scrollLeft+=rect.left-label.right-(box.clientWidth-label.width-rect.width)/2
 }
}Object.assign(paths,{
 blades:'M4 3l4 1 12 13-3 3L4 7zM14 19l5-5M17 4l4-1-1 4-5 5M9 14l-5 5 2 2 5-5M5 14l5 5',
 dialTime:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l4 2',
 group:'M10 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8M2 21v-2q0-5 8-5t8 5v2M17 5q6 3 0 7M20 15q3 1 2 6',
 banner:'M5 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0',
 bookOpen:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 privateEye:'M2 12Q12-3 22 12 12 27 2 12M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
 compassRose:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M16 8l-2 6-6 2 2-6z'
})
