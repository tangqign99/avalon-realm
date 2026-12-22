function dateLabel(h){return h.dateOnly||new Date(h.date).toLocaleString()}
function installHistory(){
 if(!window.oldRealm||watch||db.v337Imported)return
 const seed=window.oldRealm.map(validate)
 const merged=[...db.history]
 for(const row of seed){
 const i=merged.findIndex(h=>h.date===row.date||h.original&&h.original.index===row.sourceIndex&&h.original.date===row.original.date&&h.original.startTime===row.original.startTime)
 if(i<0)merged.push(row)
 else if(merged[i].why==='原版导入'&&merged[i].logs.every(a=>a.unknown))merged[i]=row
 }
 const next={...db,history:merged.sort((a,b)=>b.date-a.date),v337Imported:true}
 store.realm=JSON.stringify(next);db=next
}
const manual=h=>!!h.mode&&(h.mode===1||h.manual)
const shifted=h=>h.deck.slice(0,h.r).filter(Boolean).length%2===1
function setShift(r,value){
 if(g.roundEnd||!manual(g)||r<1||r>g.r||g.deck[r-1]===value)return
 checkpoint();g.deck[r-1]=value;refresh()
}
function lanceUI(){
 if(g.roundEnd)return allegiancePanel()
 if(!manual(g)||g.stage==='night')return ''
 const locked=false,cur=g.deck[g.r-1],message=(shifted(g)?'已互换':'初始阵营')+(g.deck.slice(0,g.r).includes(null)?' · 有待记轮次':'')
 return '<div class="lance"><div class="linehead"><b>兰斯洛特</b><span>'+message+'</span></div><div class="shiftRounds">'+g.deck.map((v,i)=>'<button '+(locked||i>=g.r?'disabled':'')+' class="'+(v?'flipped':'')+'" onclick="reviseShift('+(i+1)+')">'+roundTitle(i+1)+'<b>'+(i>=g.r?'—':v?'变节':v===false?'不变':'待记')+'</b></button>').join('')+'</div>'+(locked?'':'<div class="choice">'+btn('本轮不变','setShift(g.r,false)',cur===false)+btn('本轮变节','setShift(g.r,true)',cur===true)+'</div>')+'</div>'
}
function reviseShift(r){
 const dialog=document.createElement('dialog')
 dialog.innerHTML='<h2>'+roundTitle(r)+' · 兰斯洛特</h2><p>更改这一轮会重新计算之后各轮的阵营。</p><div class="choice"><button>不变</button><button>变节</button><button>未记录</button></div><button>取消</button>'
 document.body.append(dialog);dialog.onclose=()=>dialog.remove()
 dialog.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{dialog.close();if(i<3)setShift(r,[false,true,null][i])});dialog.showModal()
}
const phases={award:'授予王者之剑',reaward:'重新授剑',draw:'兰斯洛特抽牌',team:'选择队员',revise:'队长调整名单',prepare:'准备发言',speech:'圆桌发言',adjust:'确认队伍',vote:'记录票型',quest:'执行任务',kill:'刺杀梅林',lady:'湖中女神',done:'身份揭晓'}
function scoreBand(){
 const done=completed(),n=score()
 return '<div class="scoreBand '+(n>done.length-n?'aheadGood':n<done.length-n?'aheadEvil':'')+'"><div class="valley" aria-hidden="true"></div><div class="scoreTitle">'+roundTitle(g.afterRound?.r||g.r)+'　·　'+phases[g.stage]+'</div><div class="duel"><span><i class="crestRail">'+scoreCrest(true)+'</i>正义 <b>'+n+'</b></span><i class="royalBlade" aria-hidden="true"></i><span><b>'+(done.length-n)+'</b> 邪恶<i class="crestRail">'+scoreCrest(false)+'</i></span></div>'+track(g)+'</div>'
}
function proposed(){
 const vote=g.stage==='vote',revise=g.stage==='revise',full=g.team.length===size()
 const head='<div class="linehead"><h2>'+icon('crown')+seatFace(g.l)+esc(g.names[g.l-1])+(revise?' · 调整名单':' · 队长')+'</h2><span>第 '+(1+g.logs.filter(a=>a.r===g.r).length)+' 次提案</span></div>'
 const table=grid(seats(),vote?'no':'team',i=>vote?"pick('no',"+i+")":"teamTap("+i+")")
 if(vote)return head+table+'<div class="fastVote">'+btn('✓ 全部赞成','bulkVote(false)',!g.no.length)+btn('× 全部反对','bulkVote(true)',g.no.length===g.names.length)+'</div>'+cta('确认投票　'+(g.names.length-g.no.length)+' 赞成 · '+g.no.length+' 反对','vote()')
 const label=g.sword?'确认提案 · 选择持剑者':revise?'确认名单并投票':g.timing===2?'选择发言顺序':g.timing?'进入发言':'开始投票'
 return head+table+(full?cta(label+'　→','confirmRoster()'):'<big><button disabled>还需选择 '+(size()-g.team.length)+' 名队员</button></big>')
}
function confirmRoster(){
 if(!['team','revise'].includes(g.stage)||g.team.length!==size())return
 teamCue('confirm')
 if(g.sword)next(g.stage==='revise'?'reaward':'award')
 else if(g.stage==='revise')next('vote')
 else propose()
}
function canHold(i){return g.team.includes(i)&&i!==g.l}
function chooseBlade(i){
 if(!['award','reaward'].includes(g.stage)||!canHold(i))return
 setOne('holder',i)
}
function confirmBlade(){
 if(!['award','reaward'].includes(g.stage)||!canHold(g.holder))return
 if(g.stage==='reaward')next('vote')
 else propose()
}
function bladeTable(){
 const ready=canHold(g.holder)
 return '<div class="bladeHead"><img src="media/sword.webp" alt="">'+(ready?person(g.holder)+' · 持剑':'点选出征队员 · 队长除外')+'</div>'+
 grid(seats(),'holder',i=>'chooseBlade('+i+')')+
 (ready?cta('确认授剑 · '+(g.timing&&g.stage==='award'?'进入发言':'进入投票'),'confirmBlade()'):'<big><button disabled>请选择持剑者</button></big>')
}
function seatFace(i){
 const p=db.registry.players.find(v=>v.player_id===g.player_ids?.[i-1])
 if(!p)return chip(i)
 return '<i class="seatFace" title="'+esc(i+'号 '+g.names[i-1])+'" style="'+Portraits.css(p)+'"><b>'+i+'</b></i>'
}

function minuteButtons(seconds){
 return '<div class="minuteButtons">'+[180,240,300].map(n=>'<button type="button" aria-pressed="'+(n===seconds)+'" onclick="setMinutes(this,'+n+')">'+n/60+' 分钟</button>').join('')+'</div>'
}
function setMinutes(button,n){
 const field=button.closest('form,dialog').querySelector('input[type=number]')
 field.value=n;field.dispatchEvent(new Event('input'))
}
function syncMinutes(field){
 field.closest('form,dialog').querySelectorAll('.minuteButtons button').forEach((b,i)=>b.setAttribute('aria-pressed',+field.value===180+60*i))
}
function changeTimer(){
 const d=document.createElement('dialog')
 d.className='timeDialog'
 d.innerHTML='<h2>发言计时</h2><select>'+opt(['不计时','全体发言','轮流发言'],g.timing||0)+'</select>'+minuteButtons(g.seconds)+'<label>自定义<input type="number" inputmode="numeric" required min="5" max="3600" value="'+(g.seconds||240)+'"> 秒</label><footer><button>保存</button><button>取消</button></footer>'
 document.body.append(d);d.onclose=()=>d.remove()
 const select=d.querySelector('select'),input=d.querySelector('input')
 const update=()=>{
  d.querySelector('.minuteButtons').hidden=+select.value!==1
  input.parentNode.hidden=!+select.value
  syncMinutes(input)
 }
 input.oninput=()=>syncMinutes(input)
 select.onchange=()=>{input.value=+select.value===1?240:60;update()}
 update()
 const [yes,no]=d.querySelectorAll('footer button');no.onclick=()=>d.close()
 yes.onclick=()=>{if(+select.value&&!input.reportValidity())return;g.timing=+select.value;g.seconds=+input.value;d.close();refresh()}
 d.showModal()
}

function roundLog(){
 if(!g.logs.length)return '<p class="empty">第一支队伍投票后，此处会显示每人的选择。</p>'
 return [...new Set(g.logs.map(a=>a.r))].reverse().map(r=>{
  const proposals=g.logs.filter(a=>a.r===r)
  const rows=proposals.map((a,k)=>{
   const votes=seats().map(i=>'<span class="'+(a.no.includes(i)?'against':'agree')+(a.team.includes(i)?' aboard':'')+'">'+chip(i)+' '+(a.no.includes(i)?'×':'✓')+'</span>').join('')
   const result=a.f===null?'否决':a.ok?'成功':'失败'
   const sword=a.f!==null&&a.holder?'　剑 '+a.holder+(a.target?' → '+a.target:'')+(a.claim?' · '+swordClaims[a.claim]:''):''
   const remarks=speechLines(a.remarks,g.names)
   return `<section class="proposal proposalCard">
    <div class="compactLine"><strong>提案 ${k+1}</strong><div class="proposalTeam">${icon('crown')}${seatFace(a.l)} → ${a.team.map(seatFace).join('')}</div><b class="${a.f===null?'':a.ok?'blue':'red'}">${result}</b></div>
    <div class="votes">${votes}</div>
    <div class="proposalTally">${g.names.length-a.no.length} 赞成　${a.no.length} 反对${a.f===null?'':'　'+a.f+' 张失败'}${sword}</div>
    ${remarks?'<div class="proposalWords">'+remarks+'</div>':''}
   </section>`
  }).join('')
  return '<div class="roundGroup"><div class="roundCaption">'+roundTitle(r)+'　·　'+proposals.length+' 次提案</div>'+rows+'</div>'
 }).join('')
}
function council(tools,png){
 const active=['team','revise','vote'].includes(g.stage),decl=g.stage==='speech'||(!g.timing&&g.stage==='vote')?declarations():''
 const timer=g.stage==='team'?'<button class="teamClock" onclick="changeTimer()">'+icon('dialTime')+'<span>'+(['不计时','全体发言','轮流发言'][g.timing||0])+'</span>'+(g.timing?'<b>'+clockText(g.seconds)+'</b>':'')+'<i>⌄</i></button>':''
 const submitted=g.logs.filter(a=>a.f!==null).length
 const toolsUI=g.stage==='kill'?privatePanel():moreTools()+Portraits.settings()
 const pending=['award','reaward','team','speech','prepare','revise','adjust','vote','quest'].includes(g.stage)
 const current=pending?'<div class="running"><header>'+icon('crown')+g.l+' 号　'+roundTitle(g.r)+' · 提案 '+(1+g.logs.filter(a=>a.r===g.r).length)+'<small>'+({award:'授剑中',reaward:'重新授剑',vote:'投票中',quest:'出征中',speech:'发言中',revise:'调整中',adjust:'调整中'}[g.stage]||'组队中')+'</small></header><div class="pendingSeats">'+seats().map(i=>'<div class="'+(g.team.includes(i)?'aboard':'')+'">'+seatFace(i)+'<span>'+esc(g.names[i-1])+'</span>'+(g.stage==='vote'?(g.no.includes(i)?'<em class=reject>×</em>':'<em>✓</em>'):'')+'</div>').join('')+'</div></div>':''
 const status='<article class="tableStatus"><div>'+icon('group')+'<b>'+g.names.length+' 人</b><small>玩家</small></div><div>'+icon('dialTime')+'<b id="elapsed">'+clockText(Math.floor(((g.end||Date.now())-g.date)/1000))+'</b><small>对局时长</small></div><div>'+icon('banner')+'<b>'+(g.logs.length?submitted+' / '+g.logs.length:'—')+'</b><small>通过 / 提案</small></div></article>'
 const journal='<article class="journal"><div class="journalCaption">'+icon('bookOpen')+'提案记录 <small>'+g.logs.length+' 次</small></div>'+current+(g.logs.length?roundLog():'')+'</article>'
 return scoreBand()+((manual(g)&&!g.roundEnd)?'<div class="quickShift">'+lanceUI()+'</div>':'')+
 '<article class="controls '+(g.stage==='award'?'bladeStep':g.stage)+'">'+timer+decl+(active?proposed():['award','reaward'].includes(g.stage)?bladeTable():turn())+(g.stage==='speech'?'':speechBar())+'<footer>'+tools+'</footer></article>'+
 '<div class="councilSide">'+status+journal+(g.stage==='kill'?'':'<div class="powers">'+lanceUI()+checks(g)+'</div>')+
 (toolsUI?'<article class="tableTools">'+toolsUI+'</article>':'')+png+'</div>'

}

function scoreCrest(lion){
 return '<i class="houseMark '+(lion?'lion':'raven')+'" aria-hidden="true"></i>'
}


const speechKinds=['跳派西','推车','不同车','女神验人']
function speechLines(notes,names){
 const valid=n=>Number.isInteger(n)&&n>=1&&n<=names.length
 const who=n=>'<span class="saidPerson"><em>'+n+'</em></span>'
 return (Array.isArray(notes)?notes:[]).flatMap(x=>{
  if(!x||!valid(x.actor)||!Number.isInteger(x.kind)||!speechKinds[x.kind]||!Array.isArray(x.to)||!x.to.every(valid))return []
  const label=['跳派西','推车','不同车','要求女神验'][x.kind]
  return ['<div class="speechLine"><span>'+who(x.actor)+'</span><b>'+label+'</b><span>'+(x.kind===0&&x.to.length?'推 ':'')+x.to.map(who).join('、')+'</span></div>']
 }).join('')
}
let speechPick
function speechBar(){
 if(!['speech','vote','revise'].includes(g.stage))return ''
 return '<div id="speechBar">'+speechBarBody()+'</div>'
}
function remarkIcon(k){
 const paths=['M3 6l5 4 4-7 4 7 5-4-2 11H5z M6 21h12 M12 11v3','M3 5h3l2 11h10l3-8H8 M10 20h.1 M17 20h.1 M12 4h6m-3-3 3 3-3 3','M4 5h4c4 0 4 14 8 14h5m-3-3 3 3-3 3 M4 19h4c1 0 2-1 3-4 M14 8l2-3h5m-3-3 3 3-3 3','M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0c0-4-4-7-7-12Z M9 14l3-3 3 3-3 3Z']
 return '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
}
function speechBarBody(){
 const notes=g.remarks||[],p=speechPick?.game===g&&speechPick.index===g.logs.length?speechPick:null
 const actions=speechKinds.map((t,k)=>'<button aria-pressed="'+(p?.kind===k)+'" onclick="pickRemark('+k+')">'+remarkIcon(k)+'<span>'+t+'</span></button>').join('')
 const close=p?'<button class="rmClose" aria-label="取消录入" onclick="pickRemark('+p.kind+')">×</button>':''
 let body=''
 if(p){
  const actor=!p.actor
  const buttons=seats().filter(n=>actor||p.kind<=1||n!==p.actor).map(n=>'<button aria-pressed="'+p.to.includes(n)+'" onclick="remarkSeat('+n+')">'+seatFace(n)+'<span>'+esc(g.names[n-1])+'</span></button>').join('')
  const prompt=actor?'选择发言人':'<button class="rmActor" onclick="remarkSeat(0)">'+seatName(p.actor)+' ▾</button><span>'+['推车 · 可选','推荐上车 · 多选','不跟谁同车？','想验谁？'][p.kind]+'</span>'
  const done=p.kind===0&&!actor?'<button class="rmDone" onclick="commitRemark()">'+(p.to.length?'一起记下':'只记跳派西')+'</button>':p.kind===1&&!actor?'<button class="rmDone" '+(!p.to.length?'disabled':'')+' onclick="commitRemark()">确认 '+p.to.length+'</button>':''
  body='<div class="rmPick"><div class="remarkHead">'+prompt+done+'</div><div class="remarkSeats">'+buttons+'</div></div>'
 }
 const recent=notes.length&&!p?'<details class="rmLog"><summary>'+speechLines(notes.slice(-1),g.names)+'<span>'+notes.length+' 条 ⌄</span></summary>'+notes.map((x,i)=>'<div class="rmEntry">'+speechLines([x],g.names)+btn('撤销','removeRemark('+i+')')+'</div>').reverse().join('')+'</details>':''
 return '<div class="rmTitle">圆桌言行<i></i><small>'+roundTitle(g.r)+' · 提案 '+(g.logs.filter(a=>a.r===g.r).length+1)+'</small>'+close+'</div><div class="remarkActions">'+actions+'</div>'+body+recent
}
function paintRemark(){el('speechBar').innerHTML=speechBarBody()}
function pickRemark(kind){
 const auto=g.stage==='speech'?g.speech.order[g.speech.pos]:0
 const same=speechPick?.game===g&&speechPick.index===g.logs.length&&speechPick.kind===kind
 speechPick=same?null:{kind,game:g,index:g.logs.length,actor:auto,to:[]}
 paintRemark()
}
function remarkSeat(n){
 const p=speechPick
 if(!p||p.game!==g||p.index!==g.logs.length)return
 if(!n){p.actor=0;p.to=[]}
 else if(!p.actor)p.actor=n
 else if(p.kind<=1)p.to=p.to.includes(n)?p.to.filter(x=>x!==n):[...p.to,n]
 else{p.to=[n];return commitRemark()}
 paintRemark()
}
function commitRemark(){
 const p=speechPick
 if(!p||p.game!==g||p.index!==g.logs.length||!p.actor||p.kind&&!p.to.length)return
 g.remarks??=[]
 g.remarks.push({actor:p.actor,kind:p.kind,to:p.to})
 speechPick=null;save();paintRemark()
}
function removeRemark(i){g.remarks.splice(i,1);save();paintRemark()}

function teamCue(kind){
 try{
  if(localStorage.teamBuzz!=='0')navigator.vibrate?.(({full:[12,35,14],remove:6,add:10,blocked:15,confirm:18})[kind])
 }catch{}
 try{
  if(localStorage.teamSound==='0')return
  const ctx=nvmEnsure()
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
  function tone(freq,level,length,delay=0,drop=1){
   const t=ctx.currentTime+delay,o=ctx.createOscillator(),a=ctx.createGain()
   o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*drop,t+length)
   a.gain.setValueAtTime(.0001,t);a.gain.linearRampToValueAtTime(level,t+.003);a.gain.exponentialRampToValueAtTime(.0001,t+length)
   o.connect(a);a.connect(ctx.destination);o.start(t);o.stop(t+length)
  }
  const base={add:430,remove:320,full:440,confirm:240,blocked:165}[kind]
  tone(base,.115,.105,0,.66);tone(base*2.72,.05,.053,0,.81);tone(base*4.2,.023,.026)
  if(kind==='full'||kind==='confirm'){
   const f=kind==='full'?1046:784
   tone(f,.053,.24,.055);tone(f*1.51,.03,.18,.067);tone(2.71*f,.021,.09,.05)
  }
 }catch{}
}
function teamTap(i){
 const remove=g.team.includes(i),blocked=!remove&&g.team.length>=size()
 const kind=blocked?'blocked':remove?'remove':g.team.length+1===size()?'full':'add'
 teamCue(kind)
 if(!blocked)pick('team',i)
 const board=document.querySelector('.board.choosing')
 if(!board)return
 const seat=board.querySelectorAll('.seat')[i-1],label=board.querySelector('.core small')
 if(blocked){
  label.textContent='队伍已满'
  board.classList.add('overLimit')
  clearTimeout(board.resetHint)
  board.resetHint=setTimeout(()=>{label.textContent='队伍就绪';board.classList.remove('overLimit')},950)
 }
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return
 if(blocked){
  seat.animate([0,-4,4,-3,3,0].map(x=>({translate:x+'px 0'})),240)
  return
 }
 if(remove){
  seat.animate([{boxShadow:'0 0 0 8px #e6a34488'},{boxShadow:'0 0 0 0 transparent'}],200)
  return
 }
 const ray=document.createElement('i')
 ray.className='pickRay'
 const dx=parseFloat(seat.style.left)-50,dy=parseFloat(seat.style.top)-50
 ray.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
 board.append(ray)
 ray.animate([{opacity:0,clipPath:'inset(0 0 0 85%)'},{opacity:1,clipPath:'inset(0 15% 0 25%)'},{opacity:0,clipPath:'inset(0 95% 0 0)'}],350).onfinish=()=>ray.remove()
 seat.classList.add('glint')
 if(kind==='full'){
  board.classList.add('completePulse')
  g.team.forEach((n,k)=>board.querySelectorAll('.seat')[n-1].animate([{filter:'brightness(1)'},{filter:'brightness(1.38)'},{filter:'brightness(1)'}],{duration:215,delay:k*65}))
  board.closest('.controls').querySelector('big button:enabled')?.classList.add('teamShine')
 }
}
