let game,events,pos,timer,selected
function replay(g){
 game=g;names=g.names;seats=names.map((_,k)=>k+1);selected=1;events=[]
 g.logs.forEach((a,i)=>{events.push({a,i,phase:'组队'});if(g.logs[i-1]?.r!==a.r&&g.checks?.some(c=>c.r===a.r-1))events.push({a,i,phase:'声明'});a.speechRows?.forEach((line,k)=>events.push({a,i,phase:'言行',line,k}));events.push({a,i,phase:'表决'});if(a.holder&&a.f!==null)events.push({a,i,phase:'授剑'})
 if(a.f!==null)events.push({a,i,phase:'任务'})
 if(a.f!==null&&g.checks?.some(c=>c.r===a.r))events.push({a,i,phase:'验人'})
 if(a.f!==null&&typeof g.shifts[a.r-1]==='boolean')events.push({a,i,phase:'抽牌'})})
 const hit=g.w==='邪恶',killer=g.roles.indexOf('刺客')+1
 g.ending=g.kill&&!killer?'刺客暂无记录 · 目标 '+g.kill+'号':g.kill?(killer+'号 '+names[killer-1]+' → '+g.kill+'号 '+names[g.kill-1]+' · '+g.roles[g.kill-1]+' · '+(hit?'刺杀成功':'刺杀失败')):''
 if(g.kill&&g.logs.length)events.push({a:g.logs.at(-1),i:g.logs.length-1,phase:'刺杀'})
 $('detail').innerHTML=`<div class="row warActions"><div><button onclick="closeGame()">‹ 全部战役</button><button onclick="parent.editRecord(game.index)">编辑战报</button><button class="share" onclick="this.disabled=true;parent.shareArchive(game.index).finally(()=>this.disabled=false)">↗ 保存分享复盘</button></div><label>NO. ${g.id}　 /　${g.date}</label><b>${g.w}方胜利</b></div>
 <article class="roster"><div id="identities"></div></article>
 ${g.kill?verdict(killer,g.kill,hit):''}
 <div id="reviewSlot"></div>
 ${parent.SpeechReads?.summaryButton(g.index)||''}
 <div class="grid"><article class="map"><div class="row"><h3>圆桌战术图</h3><small>◆ 出征　·　点座位看表现</small></div><nav id="rounds"></nav><div id="arena"></div><div id="relics"></div><div id="personal"></div></article>
 <div class="stack"><article><div class="row"><h3>战役时间轴</h3><b id="index"></b></div><div id="now" aria-live="polite"></div>
 <input aria-label="回放进度" type="range" min="0" max="${events.length-1}" id="seek" oninput="jump(+this.value)">
 <div class="row"><button id="prev" onclick="jump(pos-1)">‹ 上一步</button><button id="play" onclick="play()">▶ 播放</button><button id="next" onclick="jump(pos+1)">下一步 ›</button></div></article>
 <article class="roundLedger"><div class="row"><h3>提案记录</h3><small><b class="vYes">赞成</b>　<b class="vNo">反对</b>　金框上车</small></div><div id="matrix" style="--n:${seats.length}"></div><div id="proposalDetail"></div></article></div></div>
 <article><div class="row"><h3>战役分析</h3><small>全局统计</small></div><div id="metrics"></div><p id="turning"></p><div id="public"></div></article>
`
 $('matrix').innerHTML=proposalHistory(g)
 const known=g.logs.filter(a=>a.no),agree=known.filter(a=>!a.abstain?.length&&!a.no.length||a.no.length===seats.length).length
 $('metrics').innerHTML=[['组队通过率',pct(g.done.length,g.logs.length)],['全票一致率',pct(agree,known.length)],['提案否决',g.logs.length-g.done.length+' 次'],['失败牌',g.done.reduce((n,a)=>n+a.f,0)+' 张']].map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join('')
 const last=g.done.at(-1),four=g.done.find(a=>a.r===4)
 $('turning').textContent=(known.length<g.logs.length?'逐人投票缺失的提案不计入一致率和赞成率。 ':'')+'关键转折　'+(last?(four?.f===1&&four.ok?'第四轮一张失败牌，任务仍成功。':'')+title(last.r)+'，'+(names[last.l-1]||missing)+' 带队，任务'+(last.ok?'成功':'失败')+'。':missing)+(g.ending||g.why)
 $('public').innerHTML=highlights(g)+'<h3>失败牌提交者</h3>'+g.done.map(a=>'<div>'+title(a.r)+'　'+failNames(a)+'</div>').join('')
 $('identities').style.setProperty('--players',seats.length);$('identities').innerHTML=seats.map(s=>'<button class="portraitCard" onclick="choose('+s+')" aria-label="'+s+'号 '+names[s-1]+' '+g.roles[s-1]+'"><canvas width="360" height="600"></canvas><span>'+names[s-1]+'</span></button>').join('')
 document.querySelectorAll('.portraitCard canvas').forEach((canvas,k)=>paintSeat(canvas,k+1,g.roles[k]))
 if(events.length)jump(events.length-1);else{$('arena').textContent=missing;$('seek').disabled=true;['prev','next','play'].forEach(id=>$(id).disabled=true)}
 renderMerlinReview(g)
}
function portrait(s){
 const role=game.roles[s-1],id=faceIndex(role,s)
 if(role===missing)return ''
 const slot=classicSlot(id),sheet=slot>=0?'classic-clean':id===8?'percival':'atlas',x=slot>=0?slot%2:id===8?0:id%4,y=slot>=0?Math.floor(slot/2):id===8?0:Math.floor(id/4),n=sheet==='atlas'?4:sheet==='percival'?1:2
 return 'background-image:linear-gradient(transparent 55%,#050a14 98%),url(War-Archives/'+sheet+'.jpg);background-size:100% 100%,'+n*100+'% '+n*100+'%;background-position:center,'+100*x/(n-1||1)+'% '+100*y/(n-1||1)+'%'}
function pct(a,b){return b?Math.round(a/b*100)+'%':missing}
function proposalHistory(g){
 const counts={}
 return g.logs.map((a,i)=>{
  const n=counts[a.r]=(counts[a.r]||0)+1,passed=a.f!==null,known=Array.isArray(a.no)
  const heading=n===1?'<h4>第'+a.r+'轮任务 · 需要'+a.team.length+'名队员</h4>':''
  const tally=known?(seats.length-a.no.length-(a.abstain?.length||0))+'∶'+a.no.length+(a.abstain?.length?' · '+a.abstain.length+'弃':'')+' → ':'票型缺失 · '
  const votes=seats.map(s=>{
   const on=a.team.includes(s),no=known&&a.no.includes(s)
   const label=s+'号 '+names[s-1]+(on?' · 上车':'')+(a.abstain?.includes(s)?' · 弃权':known?no?' · 反对':' · 赞成':' · 票型缺失')
   return '<span data-voter="'+s+'" title="'+label+'" aria-label="'+label+'" class="'+(a.abstain?.includes(s)?'abstain':known?no?'no':'yes':'')+(on?' team':'')+'">'+s+'</span>'
  }).join('')
  const row='<button class="spectatorProposal '+(passed?'passed':'rejected')+'" data-log="'+i+'" onclick="voteAt('+i+',event)">'+
   '<span class="spectatorLine"><strong title="'+names[a.l-1]+'">'+a.l+'号队长 → '+a.team.join('·')+'</strong><small>第'+n+'次组队</small>'+
   '<b class="'+(passed?'vYes':'vNo')+'">'+tally+(passed?'通过组队':'否决组队')+'</b></span><span class="spectatorVotes">'+votes+'</span></button>'
  let mission=''
  if(passed){
   const cards=Number.isInteger(a.f)&&a.f>=0&&a.f<=a.team.length?
    '<span class="spectatorCard fail">失败</span>'.repeat(a.f)+'<span class="spectatorCard">成功</span>'.repeat(a.team.length-a.f):''
   const who=a.f?'<small title="'+failNames(a)+'">出败 '+(a.by?.length?a.by.join('、')+'号':'未录')+(a.by?.length&&a.by.length<a.f?'等':'')+'</small>':''
   const task=events.findIndex(e=>e.i===i&&e.phase==='任务')
   mission='<button class="spectatorMission" onclick="jump('+task+')"><strong class="'+(a.ok?'vYes':'vNo')+'">'+(a.ok?'任务成功':'任务失败')+'</strong><span class="spectatorCards">'+cards+'</span>'+who+'</button>'
  }
  const actions=Object.values(proposalActions(g,a,i)).map(x=>'<button class="spectatorEvent" title="'+x.detail+'" onclick="jump('+x.event+')"><img alt="'+x.label+'" src="media/'+x.kind+'.webp">'+x.short+(x.kind==='sword'&&a.target&&a.claim?' '+a.claim:'')+'</button>').join('')
  return heading+row+mission+(actions?'<div class="spectatorEvents">'+actions+'</div>':'')
 }).join('')||'<p>暂无提案记录</p>'
}

function failNames(a){return !a.f?'无失败牌':a.by?.length?a.by.map(s=>s+'号 '+names[s-1]).join('、')+(a.by.length<a.f?' · 其余暂无记录':''):missing}
function choose(s){
 if(!events.length)return
 selected=s
 const matrix=$('matrix'),track=matrix.dataset.voter===String(s)?0:s
 matrix.dataset.voter=track
 matrix.classList.toggle('tracking',!!track)
 matrix.querySelectorAll('[data-voter]').forEach(b=>b.classList.toggle('tracked',+b.dataset.voter===track))
 draw()
}
function voteAt(i,event){
 const s=Number(event?.target.dataset.voter)
 if(s)choose(s)
 else jump(events.findIndex(e=>e.i===i&&e.phase==='表决'))
}
function jump(n){if(!events.length)return;pause();pos=Math.max(0,Math.min(events.length-1,n));draw()}
function closeGame(){pause();parent.archiveTools(-1);$('detail').hidden=true;$('detail').innerHTML='';$('home').hidden=false;trigger.focus({preventScroll:true});requestAnimationFrame(()=>requestAnimationFrame(()=>parent.scrollTo(0,window.listTop||0)))}
function pause(){clearInterval(timer);timer=null;$('play').textContent='▶ 播放'}
function play(){if(timer)return pause();if(pos===events.length-1)jump(0);$('play').textContent='Ⅱ 暂停';timer=setInterval(()=>{pos++;draw();if(pos===events.length-1)pause()},1900)}
function draw(){
 const {a,i,phase}=events[pos],g=game,s=selected
 const completed=events.slice(0,pos+1).filter(e=>e.phase==='任务'),j=completed.filter(e=>e.a.ok).length
 $('rounds').innerHTML=[1,2,3,4,5].map(r=>'<button '+(g.logs.some(b=>b.r===r)?'':'disabled')+' aria-pressed="'+(a.r===r)+'" onclick="jump(events.findLastIndex(e=>e.a.r==='+r+'&&e.phase!==&quot;刺杀&quot;))">'+title(r)+'</button>').join('')
 const pts=seats.map((_,k)=>[50+38*Math.sin(k*2*Math.PI/seats.length),50-38*Math.cos(k*2*Math.PI/seats.length)])
 $('arena').classList.toggle('crowded',seats.length>8);const pt=n=>pts[n-1].join(',')
 const lake=g.checks?.filter(c=>c.r<=a.r&&(c.r<a.r||phase==='验人'||phase==='抽牌')).at(-1)
 const holder=phase==='刺杀'?null:lake?.to??g.checks?.[0]?.from
 const sword=['授剑','任务','验人','抽牌'].includes(phase)?a.holder:null
 const icon=t=>'<img alt="'+(t==='lake'?'湖中女神':'王者之剑')+'" src="War-Archives/'+t+'.jpg">'
 const badge=n=>(n===a.l&&!killing?'<em>♛ 队长</em>':'')+(n===holder||n===sword?'<aside>'+(n===holder?icon('lake'):'')+(n===sword?icon('sword'):'')+'</aside>':'')
 const who=n=>n?n+'号 '+names[n-1]:missing
 const statement=c=>c.claim==='拒绝声明'?c.claim:c.claim?'声明'+c.claim:missing
 const check=lake?who(lake.from)+' → '+who(lake.to)+' · '+statement(lake):who(holder)+' 持有'
 const blade=who(sword)+(a.target===0?' · 未使用':a.target?' → '+who(a.target):' · '+missing)+(a.claim?' · '+a.claim:'')
 $('relics').innerHTML=(holder?'<button class="lake" '+(!lake?'disabled':'onclick="jump(events.findIndex(e=>e.a.r==='+lake.r+'&&e.phase===&quot;验人&quot;))"')+'>'+icon('lake')+'<span>湖中女神<br>'+check+'</span></button>':'')+(sword?'<button class="sword" onclick="jump(events.findIndex(e=>e.i==='+i+'&&e.phase===&quot;授剑&quot;))">'+icon('sword')+'<span>王者之剑<br>'+blade+'</span></button>':'')
 const oldScore=$('arena').querySelector('strong')?.textContent
 const killing=phase==='刺杀'
 $('arena').innerHTML='<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="30" stroke-dasharray=".3 1.1" stroke-width="2"/><circle cx="50" cy="50" r="26"/>'+a.team.filter(n=>!killing&&n!==a.l&&pts[n-1]&&pts[a.l-1]).map(n=>'<path d="M'+pt(a.l)+' Q50 50 '+pt(n)+'"/>').join('')+'</svg><div class="score"><label>'+title(a.r)+'</label><strong>'+j+' : '+(completed.length-j)+'</strong>'+phase+'</div>'+seats.map((n,k)=>'<button aria-pressed="'+(n===s)+'" style="left:'+pts[k][0]+'%;top:'+pts[k][1]+'%" class="node '+(n===a.l&&!killing?'leader ':'')+(!game.sides[n-1]?'':evil(n)?'no':'yes')+(!killing&&a.team.includes(n)?' deployed':'')+'" onclick="choose('+n+')">' +(killing?(n===g.kill?'<em>目标</em>':g.roles[n-1]==='刺客'?'<em>刺客</em>':''):badge(n))+'<b>'+n+' '+names[k]+'</b><small>'+g.roles[k]+(!killing&&a.team.includes(n)?' ◆':'')+'</small></button>').join('')
 const votes=g.logs.filter(t=>t.no&&!t.abstain?.includes(s))
 const score=$('arena').querySelector('strong')
 if(oldScore&&oldScore!==score.textContent&&!document.body.classList.contains('still')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)score.animate([{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:350})
 $('personal').innerHTML='<b>'+s+' '+names[s-1]+(s===g.me?' · 我':'')+'　'+(game.sides[s-1]?game.sides[s-1]+'方':missing)+'</b>　出征 '+g.done.filter(t=>t.team.includes(s)).length+' 次　赞成率 '+pct(votes.filter(t=>!t.no.includes(s)).length,votes.length)+'　带队 '+g.logs.filter(t=>t.l===s).length+' 次'
 $('index').textContent=(pos+1)+' / '+events.length;$('seek').value=pos;$('prev').disabled=!pos;$('next').disabled=pos===events.length-1
 $('now').innerHTML='<b>'+title(a.r)+' · 提案 '+g.logs.slice(0,i+1).filter(t=>t.r===a.r).length+' · '+phase+'</b>　'+(phase==='言行'?events[pos].line:killing?g.ending:phase==='抽牌'?(g.shifts[a.r-1]?'兰斯洛特 · 阵营互换':'兰斯洛特 · 阵营不变'):['验人','声明'].includes(phase)?check:phase==='授剑'?blade:phase==='任务'?(a.ok?'成功':'失败')+'　'+failNames(a):phase==='表决'?(a.no?(seats.length-a.no.length-(a.abstain?.length||0))+' 赞成 / '+a.no.length+' 反对':'暂无记录')+'　'+(a.f===null?'否决':'通过'):'♛ '+names[a.l-1]+'　队伍 '+a.team.join(' · '))
 $('proposalDetail').innerHTML=proposalDetail(g,a,i,phase)
 $('matrix').querySelector('[aria-current]')?.removeAttribute('aria-current')
 $('matrix').querySelector('[data-log="'+i+'"]')?.setAttribute('aria-current','step')
}

const classicSlot=id=>[4,5,7,9].indexOf(id)
const sheets=new Map()
function faceIndex(name,s){return name==='忠臣'?parent.matchPortrait(game.roles,s):parent.portraitIndex(name)}
async function paintSeat(canvas,s,name){
 const id=faceIndex(name,s)
 const file=classicSlot(id)>=0?'classic-clean':id===8?'percival':'atlas'
 if(!sheets.has(file)){const img=new Image();img.src='War-Archives/'+file+'.jpg';sheets.set(file,img.decode().then(()=>img))}
 const img=await sheets.get(file)
 paintKnight(canvas.getContext('2d'),img,id,name,0,0,360,600,!game.sides[s-1]?'#57412b':evil(s)?'#801525':'#123c68',s)
}
let reviewRank=[]
function reviewDuel(){
 const open=[...$('reviewSlot').querySelectorAll('.mrEntry[open]')].map(row=>+row.dataset.seat)
 parent.openMerlinDuel(reviewRank,open,game.index)
}
function renderMerlinReview(g,input){
 // The archive is loaded on demand and can be newer than the open app tab.
 const slot=$('reviewSlot')
 const open=new Set([...slot.querySelectorAll('.mrEntry[open]')].map(d=>d.dataset.seat))
 try{
  if(typeof parent.merlinRoster!=='function'||typeof parent.rankMerlin!=='function'){
   slot.innerHTML='<div class="merlinReview">梅林推测需要新版页面，请刷新后重新打开此战报。</div>'
   return
  }
  slot.innerHTML=merlinReview(g,$('mrOberon')?.checked)
  if(!input)return
  const panel=slot.querySelector('.merlinReview')
  panel.open=true
  for(const row of panel.querySelectorAll('.mrEntry'))row.open=open.has(row.dataset.seat)
  $(input.id)?.focus({preventScroll:true})
 }catch(error){
  console.error('梅林推测加载失败',error)
  slot.innerHTML='<div class="merlinReview">梅林推测暂时无法显示。<button onclick="renderMerlinReview(game)">重试</button></div>'
 }
}
function merlinReview(g,includeOberon=true){
 // Reconstruct the initial night. Subjective marks are applied only when rendering.
 const {known,oberon,mordred}=parent.merlinRoster(g.roles)
 const ballots=g.logs.map(({r,l,team,no,f,ok,unknown})=>({r,l,team,no,f,ok,unknown}))
 // Preserve role counts without exposing which player has which role.
 const cast=g.roles.slice().sort()
 const {final,rank,profile}=parent.rankMerlin(g.names,ballots,known,includeOberon?oberon:0,mordred,cast)
 reviewRank=rank
 const truth=g.roles.indexOf('梅林')+1
 const person=i=>i+'号 '+g.names[i-1]
 const incomplete=g.names.some((_,i)=>!g.roles[i]||g.roles[i]===missing)
 if(incomplete||!truth||!rank.length)return '<div class="merlinReview">梅林推测　'+
  (incomplete?'初始身份不全，无法还原梅林视角。':!truth?'本局未配置梅林。':'有效票型或候选人不足，无法排名。')+'</div>'
 const count=rank[0].steps.length
 const best=rank.filter(x=>x.place===1)
 const result=best.length===rank.length?'全员同分':best.length===1?'算法首选 '+person(best[0].i):'并列首选 '+best.map(x=>x.i).join('、')+' 号'
 const actual=rank.find(x=>x.i===truth)
 const placement=x=>(rank.some(t=>t!==x&&t.place===x.place)?'并列':'')+'第 '+x.place+' 名'
 const answer=actual?'梅林 '+person(truth)+' · '+placement(actual):'梅林身份未记录'
 const fmt=n=>(n>0.0005?'+':'')+(Math.abs(n)<.0005?'0':n.toFixed(3))
 const step=t=>'<div class="mrVote"><span>'+title(t.r)+'第'+t.num+'提 · '+t.evidence+
  '<small>'+t.context+' · '+t.why+'</small>'+t.clues.map(c=>'<small class="mrClue">'+c+'</small>').join('')+
  '</span><b class="stepScore">'+fmt(t.delta+t.behavior)+
  (t.behavior?'<small>投票 '+fmt(t.delta)+'</small><small>行为 '+fmt(t.behavior)+'</small>':'')+'</b></div>'
 const entry=x=>'<details class="mrEntry" data-seat="'+x.i+'"><summary><b>'+placement(x)+'</b><span>'+person(x.i)+
  (x.i===truth?' <span class="mrTruth">梅林</span>':'')+(x.bonus?'<span class="mrBonus"> · 两项 +1</span>':'')+'</span><strong>'+fmt(x.score)+'</strong></summary>'+
  '<p>投票分 '+fmt(x.base)+' · 行为分 '+fmt(x.behavior)+(x.bonus?' · 双线索 +1':'')+(x.contrast?' · 同车对比 '+fmt(x.contrast.extra):'')+(x.minority?' · <span style="white-space:nowrap">少数反对 '+x.minority+' 次</span>':'')+
  (x.leadTie?' · 同分同次数，带队避开人数 '+fmt(x.avoided):'')+
  (x.tiebreak?' · 同分按少数反对次数排序':'')+(x.contrast?parent.merlinContrastDetail(x.contrast):'')+'</p>'+x.steps.map(step).join('')+'</details>'
 const perspective=oberon?(includeOberon?'含奥伯伦':'未标奥伯伦'):''
 const stage=g.kill?'刺杀前 · '+(final?'三次任务成功':'提前拍刀'):'未进入刺杀 · 截至最后一次有效表决'
 return '<details class="merlinReview"><summary><b>梅林推测'+(g.kill?'':'<em class="mrTrial">未刺杀 · 终局试算</em>')+'</b><strong>'+result+(perspective?'<span class="mrSight"> · '+perspective+'</span>':'')+'</strong><span>'+answer+'</span></summary>'+
  (typeof parent.archiveMerlinFaces==='function'?parent.archiveMerlinFaces(rank,g.index):'')+
  (typeof parent.openMerlinDuel==='function'?'<button class="reviewDuel" onclick="reviewDuel()">双人对决</button>':'')+
  '<p>'+stage+' · '+profile+' · 重算 '+count+' 次提案'+
  (count<ballots.length?'，跳过 '+(ballots.length-count)+' 次不完整票型':'')+'</p>'+
  '<p>按梅林视角计入的反方　'+[...known,...(oberon&&includeOberon?[oberon]:[])].sort((a,b)=>a-b).map(person).join('　')+'</p>'+
  (oberon?'<label class="mrOption"><input id="mrOberon" type="checkbox" onchange="renderMerlinReview(game,this)" '+(includeOberon?'checked':'')+'>计入奥伯伦 · '+person(oberon)+'</label><p>梅林能看见奥伯伦。座号取自归档，关闭可模拟实战中尚未猜到他的情况。</p>':'')+
  (mordred?'<p>莫德雷德 '+person(mordred)+' 对梅林隐藏，仅排除其候选资格。</p>':'')+
  '<p>按初始身份认人，兰斯洛特反转不改变开局视角。刺杀目标和梅林答案不计分。</p>'+
  (rank[0].contrast===null?'<p>可见反方尚未标全，暂不计同车对比奖励。</p>':rank[0].contrast?'<p>同车对比只看本人在队且赞反都有的提案。有可见反方同车时，反对率既高于本人无可见反方同车时，又高于可比提案中同车其他候选人的平均反对率，整局加 0.5 分。</p>':'')+
  (typeof parent.merlinCandidates==='function'?parent.merlinCandidates(rank,entry,g.index):rank.map(entry).join(''))+'</details>'
}
function verdict(from,to,hit){
 const actor=s=>!s?'<span>刺客暂无记录</span>':'<span class="actor"><i style="'+portrait(s)+'"></i><span><b>'+s+'号 '+names[s-1]+'</b><small>'+game.roles[s-1]+'</small></span></span>'
 return '<button class="ending '+(hit?'hit':'miss')+'" onclick="jump(events.length-1)"><span class="finalLabel">终局判定<b>刺杀梅林</b></span>'+actor(from)+'<span class="aim" aria-label="指认"><svg viewBox="0 0 140 24"><polygon points="0,12 10,8 15,11 32,11 27,2 34,4 40,10 118,9 139,12 118,15 40,14 34,20 27,22 32,13 15,13 10,16"/></svg></span>'+actor(to)+'<strong>'+(hit?'刺杀成功':'刺杀失败')+'</strong></button>'
}
function paintKnight(p,img,id,name,x,y,w,h,color,seat){
 p.save();p.translate(x,y);p.scale(w/120,h/200)
 const grad=(horizontal,...colors)=>{let g=p.createLinearGradient(0,0,horizontal?120:0,horizontal?0:200);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
 const metal=grad(true,'#743608','#fff4aa','#bc701a','#ffeb93','#fff9cb','#9e5210','#ffdb76','#763208')
 const enamel=grad(true,'#100d16',color,color,'#100d16')
 function shape(path,fill,edge,width=1){const a=new Path2D(path);if(fill){p.fillStyle=fill;p.fill(a)}if(edge){p.strokeStyle=edge;p.lineWidth=width;p.stroke(a)}return a}
 const arch='M7 171V57 Q7 26 60 7 Q113 26 113 57V171Z'
 const plaque='M4 172L16 161H104L116 172V186L106 195H14L4 186Z'
 function rim(d){shape(d,enamel,'#52270a',7);shape(d,null,metal,5);shape(d,null,'#fff1ab',1)}
 p.lineJoin='round';rim(arch)
 const inner='M11 165V57Q11 29 60 12Q109 29 109 57V165Z'
 p.save();p.clip(shape(inner,null,'#f8c96b',2))
 if(classicSlot(id)>=0){
  const slot=classicSlot(id)
  p.drawImage(img,slot%2*img.width/2+1,Math.floor(slot/2)*img.height/2+1,img.width/2-2,img.height/2-2,10,12,100,151)
 }
 else if(id===8)p.drawImage(img,10,12,100,151)
 else p.drawImage(img,id%4*img.width/4+2,Math.floor(id/4)*img.height/4+2,img.width/4-4,img.height/4-4,10,12,100,151)
 p.restore()
 for(let flip of [false,true]){
 p.save();if(flip){p.translate(120,0);p.scale(-1,1)}
 shape('M7 59L0 51L6 53L7 45L10 53L15 51L10 62L7 81L5 62Z',metal,'#693507')
 shape('M12 40Q20 23 44 15Q37 21 34 26L33 21Q22 27 12 40',metal,'#70400e',.6)
 shape('M6 82V153',null,'#fff8bc',1.6)
 p.restore()}
 function jewel(cx,cy,r){p.save();p.translate(cx,cy);p.scale(r,r);shape('M0 -1L.34 -.32L1 0L.34 .32L0 1L-.34 .32L-1 0L-.34 -.32Z','#ffdc75','#68380d',.09);shape('M0 -.56L.25 0L0 .56L-.25 0Z',color,'#fffacb',.08);p.restore()}
 jewel(60,11,11)
 rim(plaque)
 shape('M8 173L18 165H102L112 173V184L104 191H16L8 184Z',null,'#efc576',.9)
 for(const i of [6,114])jewel(i,179,6)
 jewel(60,195,5)
 if(seat){
  p.save()
  p.translate(60,161)
  p.scale(1,200*w/(120*h))
  for(const [radius,fill] of [[12.5,'#542d0d'],[11.5,'#ffda7a'],[10,color]]){
   p.beginPath();p.arc(0,0,radius,0,Math.PI*2);p.fillStyle=fill;p.fill()
  }
  p.textAlign='center';p.textBaseline='middle';p.fillStyle='#fff4ce'
  p.font='bold 16px Georgia,serif';p.fillText(String(seat),0,1,18)
  p.restore()
 }
 p.fillStyle='#fff4ce';p.textAlign='center';p.textBaseline='middle';p.shadowColor='#140900';p.shadowBlur=2
 p.font='bold '+(seat?16:name.length>4?16:21)+'px "Songti SC",SimSun,serif'
 p.fillText(name,60,seat?182.5:179,93)
 p.restore()
}

function highlights(g){
 const notes=[],put=(label,value)=>notes.push('<div class="warNote"><b>'+label+'</b><span>'+value+'</span></div>')
 const n=g.names.length
 const seatsOf=fn=>g.names.filter((_,i)=>fn(i+1)).join('、')
 for(const r of new Set(g.logs.map(a=>a.r))){
  const group=g.logs.filter(a=>a.r===r)
  if(group.length===5&&group[4].f!==null)put('孤注一掷',title(r)+' · 四次否决后第五次发车')
  group.forEach((a,i)=>{
   if(!a.no||a.abstain?.length)return
   const y=n-a.no.length,tag=title(r)+' · 提案 '+(i+1)
   if(!a.no.length)put('全票赞成',tag)
   if(Math.abs(y-a.no.length)===1)put('一票之差',tag+'　'+y+' : '+a.no.length)
  })
 }
 if(g.kill&&g.w==='邪恶')put('精准刺杀',g.ending)
 g.shifts.forEach((v,i)=>{if(v)put('阵营互换',title(i+1))})
 const failed=g.done.filter(a=>!a.ok),streak=seatsOf(s=>{
  let run=0;return failed.some(a=>(run=a.no?.includes(s)?run+1:0)>=2)
 })
 if(streak)put('连续反对失败队伍',streak+' · 至少两次')
 const leaders=seatsOf(s=>g.done.some(a=>a.l===s)&&!failed.some(a=>a.l===s))
 if(leaders)put('发车后全部成功',leaders)
 const rides=g.names.map((_,i)=>g.done.filter(a=>a.team.includes(i+1)).length)
 const max=Math.max(0,...rides.filter((_,i)=>g.sides[i]==='邪恶'))
 if(max)put('终局邪恶方出征最多',seatsOf(s=>rides[s-1]===max&&g.sides[s-1]==='邪恶')+' · '+max+' 次')
 const idle=seatsOf(s=>!rides[s-1])
 if(g.done.length&&idle)put('未出征',idle)
 return '<h3>本局高光</h3>'+(notes.join('')||missing)
}

function proposalActions(g,a,i){
 const who=n=>names[n-1]?n+'号 '+names[n-1]:missing
 const out={}
 function add(kind,label,phase,short,detail){
  const event=events.findIndex(e=>e.i===i&&e.phase===phase)
  out[kind]={kind,label,phase,short,detail,event}
 }
 if(a.holder){
  const target=a.f===null?'否决':a.target===0?'未用':a.target?'→'+a.target:'待录'
  add('sword','王者之剑',a.f===null?'表决':'授剑',a.holder+target,who(a.holder)+(a.f===null?' · 提案否决':a.target===0?' · 未使用':a.target?' → '+who(a.target):' · 对象暂无记录')+(a.claim?' · '+a.claim:''))
 }
 if(a.f!==null){
  const c=g.checks.find(c=>c.r===a.r)
  if(c){
   const refused=c.claim==='拒绝声明'
   const label=refused?'拒绝声明':c.claim?'声明'+c.claim:missing
   const tone=refused?'refused':c.claim==='正义方'?'just':c.claim==='邪恶方'?'evil':''
   add('lake','湖中女神','验人',c.from+'→'+c.to+'<small class="lakeVerdict '+tone+'">'+(refused?c.claim:c.claim?'称'+c.claim.replace(/方$/,''):'未声明')+'</small>',who(c.from)+' → '+who(c.to)+' · '+label)
  }
  const v=g.shifts[a.r-1]
  if(typeof v==='boolean')add('shift','兰斯洛特','抽牌',v?'互换':'不变',v?'阵营互换':'阵营不变')
 }
 return out
}
function proposalDetail(g,a,i,phase){
 const num=g.logs.slice(0,i+1).filter(b=>b.r===a.r).length
 const result=phase==='言行'?'发言中':a.f===null?'否决':(a.ok?'任务成功':'任务失败')+(a.f?' · '+a.f+' 张失败':'')
 return '<div class="row"><b>'+title(a.r)+' · 提案 '+num+'</b><strong class="'+(a.ok?'yes':'no')+'">'+result+'</strong></div><p>♛ '+a.l+' '+(names[a.l-1]||missing)+'　→　'+a.team.join(' · ')+'</p>'+
 (a.speechRows?.slice(0,phase==='言行'?events[pos].k+1:['组队','声明'].includes(phase)?0:undefined).join('')||'')+Object.values(proposalActions(g,a,i)).map(x=>'<button class="inlineRite" aria-pressed="'+(phase===x.phase)+'" onclick="jump('+x.event+')"><img alt="" src="media/'+x.kind+'.webp"><b>'+x.label+'</b><span>'+x.detail+'</span></button>').join('')
}
