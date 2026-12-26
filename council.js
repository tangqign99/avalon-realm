function dateLabel(h){return h.dateOnly||new Date(h.date).toLocaleString()}
function installHistory(){
 if(!window.oldRealm||watch)return
 const through=db.localHistoryThrough||0
 const seed=window.oldRealm.filter(row=>row.cloudId?row.cloudId>through:!db.v337Imported).map(validate)
 if(!seed.length)return
 const merged=[...db.history]
 for(const row of seed){
 const matches=h=>h.date===row.date||h.revisions?.[0]?.before?.date===row.date||
  (row.cloudId&&h.cloudId===row.cloudId)||(row.game_id&&h.game_id===row.game_id)||
  (row.original&&h.original&&h.original.index===row.sourceIndex&&h.original.date===row.original.date&&h.original.startTime===row.original.startTime)
 if(db.trash?.some(matches))continue
 const i=merged.findIndex(matches)
 if(i<0)merged.push(row)
 else if(!row.cloudId&&merged[i].why==='原版导入'&&merged[i].logs.every(a=>a.unknown))merged[i]=row
 }
 const next={...db,history:merged.sort((a,b)=>b.date-a.date),v337Imported:true,localHistoryThrough:Math.max(through,...seed.map(row=>row.cloudId||0))}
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
 return '<div class="scoreBand '+(n>done.length-n?'aheadGood':n<done.length-n?'aheadEvil':'')+'"><div class="valley" aria-hidden="true"></div><div class="scoreTitle"><svg viewBox="0 0 32 38" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="16" cy="4" r="3"/><path d="M12 8h8M5 12l-2 3m24-3 2 3" stroke-width="2.5"/><circle cx="16" cy="23" r="14" fill="#ce9948"/><circle cx="16" cy="23" r="11.8" fill="#fff0ca"/><circle cx="16" cy="23" r="9.5" stroke-dasharray="1 3.974"/><path d="M11 19l5 4 5-7" stroke-width="1.9" stroke-linecap="round"/><circle cx="16" cy="23" r="1.2" fill="#a15520"/></svg><span>对局时长</span><b id="elapsed">'+clockText(Math.floor(((g.end||Date.now())-g.date)/1000))+'</b></div><div class="duel"><span><i class="crestRail">'+scoreCrest(true)+'</i>正义 <b>'+n+'</b></span><i class="royalBlade" aria-hidden="true"></i><span><b>'+(done.length-n)+'</b> 邪恶<i class="crestRail">'+scoreCrest(false)+'</i></span></div>'+track(g)+'</div>'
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
 cue('blade');if(g.stage==='reaward')next('vote')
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
   const votes=seats().map(i=>'<span class="'+(a.no.includes(i)?'against':'agree')+(a.team.includes(i)?' aboard':'')+'" role="img" aria-label="'+i+'号'+(a.team.includes(i)?'上车，':'')+(a.no.includes(i)?'反对':'赞成')+'">'+i+'<svg aria-hidden="true" viewBox="0 0 16 16"><path d="'+(a.no.includes(i)?'M4 4l8 8M12 4l-8 8':'M2 8l4 4 8-9')+'"/></svg>'+'</span>').join('')
   const successes=a.team.length-a.f
   const seal=ok=>'<svg class="'+(ok?'blue':'red')+'" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 21 5V12Q20 18 12 22Q4 18 3 12V5Z"/><path d="'+(ok?'M7 12l3 3 7-7':'M9 9l6 6m0-6-6 6')+'"/></svg>'
   const blade=a.target>0?'<img class="usedSword" src="media/sword.webp" alt="已使用王者之剑">':''
   const result=a.f===null?'否决':blade+'<span class="questSeal" role="img" aria-label="任务'+(a.ok?'成功':'失败')+'，成功牌'+successes+'张，失败牌'+a.f+'张">'+a.team.map((_,i)=>seal(i<successes)).join('')+'</span>'
   const sword=a.f!==null&&a.holder&&a.target>0?'剑 '+a.holder+' → '+a.target+(a.claim?' · '+swordClaims[a.claim]:''):''
   const yes=g.names.length-a.no.length,no=a.no.length
   const remarks=speechLines(a.remarks,g.names)
   return `<section class="proposal proposalCard">
    <div class="compactLine"><strong>提案 ${k+1}</strong><div class="proposalTeam">${icon('crown')}${seatFace(a.l)} → ${a.team.map(seatFace).join('')}</div><b class="${a.f===null?'':a.ok?'blue':'red'}">${result}</b></div>
    <div class="proposalVotes"><div class="votes">${votes}</div>
     <div class="proposalTally" aria-label="${yes} 赞成，${no} 反对"><b class="agree">${yes}<span> 赞成</span></b><b class="against">${no}<span> 反对</span></b></div>
    </div>
    ${sword?'<div class="proposalSword">'+sword+'</div>':''}
    ${remarks?'<div class="proposalWords">'+remarks+'</div>':''}
   </section>`
  }).join('')
  return '<div class="roundGroup"><div class="roundCaption">'+roundTitle(r)+'　·　'+proposals.length+' 次提案</div>'+rows+'</div>'
 }).join('')
}
function council(tools,png){
 const active=['team','revise','vote'].includes(g.stage),decl=g.stage==='speech'||(!g.timing&&g.stage==='vote')?declarations():''
 const timer=g.stage==='team'?'<button class="teamClock" onclick="changeTimer()">'+icon('dialTime')+'<span>'+(['不计时','全体发言','轮流发言'][g.timing||0])+'</span>'+(g.timing?'<b>'+clockText(g.seconds)+'</b>':'')+'<i>⌄</i></button>':''

 const hunt=g.stage==='done'?'':privatePanel()
 const toolsUI=g.stage==='kill'?'':Portraits.settings()+moreTools()
 const actions='<footer><div class="matchActions">'+hunt+tools+'</div></footer>'
 const toolbar='<article class="toolPanel"><div class="tableTools">'+toolsUI.replaceAll('<details class=', '<details name="gameTool" class=')+png+'</div></article>'
 const pending=['award','reaward','team','speech','prepare','revise','adjust','vote','quest'].includes(g.stage)
 const current=pending?'<div class="running"><header>'+icon('crown')+g.l+' 号　'+roundTitle(g.r)+' · 提案 '+(1+g.logs.filter(a=>a.r===g.r).length)+'<small>'+({award:'授剑中',reaward:'重新授剑',vote:'投票中',quest:'出征中',speech:'发言中',revise:'调整中',adjust:'调整中'}[g.stage]||'组队中')+'</small></header><div class="pendingSeats">'+seats().map(i=>'<div class="'+(g.team.includes(i)?'aboard':'')+'">'+seatFace(i)+'<span>'+esc(g.names[i-1])+'</span>'+(g.stage==='vote'?(g.no.includes(i)?'<em class=reject>×</em>':'<em>✓</em>'):'')+'</div>').join('')+'</div></div>':''

 const journal='<article class="journal"><div class="journalCaption">'+icon('bookOpen')+'提案记录 <small>'+g.logs.length+' 次</small></div>'+current+(g.logs.length?roundLog():'')+'</article>'
 return scoreBand()+((manual(g)&&!g.roundEnd)?'<div class="quickShift">'+lanceUI()+'</div>':'')+
 '<div class="playColumn"><article class="controls '+(g.stage==='award'?'bladeStep':g.stage)+'">'+timer+decl+(active?proposed():['award','reaward'].includes(g.stage)?bladeTable():turn())+(g.stage==='speech'?'':speechBar())+actions+'</article>'+toolbar+'</div>'+
 '<div class="councilSide">'+journal+(g.stage==='kill'?'':'<div class="powers">'+lanceUI()+checks(g)+'</div>')+'</div>'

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
 cue(kind)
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

// Independent mix for interface cues. No speech or music gain is modified.
const cueGroups=[
 ['teamSound','操作',{add:'选择队员',remove:'取消选择',blocked:'队伍已满',full:'满员',confirm:'确认组队',aye:'赞成',nay:'反对',flip:'翻牌',paper:'保存战报',brush:'划过牌背',rail:'滑动头像',land:'落牌'}],
 ['realmEvents','事件',{start:'开局',dice:'掷骰',crown:'队长交接',bell:'开始发言',pass:'通过',veto:'否决',lake:'湖中女神',blade:'授剑',shuffle:'洗牌',switch:'阵营互换',kill:'刺杀',honor:'荣誉解锁'}],
 ['realmResults','胜负',{success:'任务成功',failure:'任务失败',light:'正义方胜利',dark:'邪恶方胜利'}]
]
function cueSettings(){
 const volume=Number(localStorage.realmVolume??65)
 const speaker='<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12"/></svg>'
 return '<details class="versionNews"><summary>'+speaker+'音效与试听</summary><div class="anglePrefs cuePrefs">'+
 '<div class="prefToggles">'+cueGroups.map(([key,name])=>'<label>'+name+'<input type="checkbox" role="switch" '+(localStorage[key]==='0'?'':'checked')+' onchange="localStorage.'+key+'=+this.checked"></label>').join('')+'</div>'+
 '<div class="cueVolume"><label for="cueLevel">音量</label><input id="cueLevel" type="range" min="0" max="100" value="'+volume+'" oninput="this.nextElementSibling.value=this.value+&quot;%&quot;;localStorage.realmVolume=this.value"><output for="cueLevel">'+volume+'%</output></div>'+
 '<select aria-label="试听音效">'+cueGroups.map(([,n,list])=>'<optgroup label="'+n+'">'+Object.entries(list).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</optgroup>').join('')+'</select><button type="button" onclick="cue(this.previousElementSibling.value,0,true)">'+speaker+'试听</button></div></details>'
}
function cue(kind,delay=0,preview=false,pitch=1){
 try{
  const group=cueGroups.find(([,name,items])=>Object.hasOwn(items,kind))
  const volume=Math.min(100,Number(localStorage.realmVolume??65))
  if(watch||!group||(!preview&&localStorage[group[0]]==='0')||!(volume>0))return
  const ctx=nvmEnsure()
  if(!ctx)return
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
  const bus=ctx.createGain(),start=ctx.currentTime+delay
  const speechLeft=typeof g!=='undefined'&&g?.stage==='speech'&&g.speech?.until?left():Infinity
  const talking=(typeof NV!=='undefined'&&NV.playing&&!NV.paused)||window.speechSynthesis?.speaking||[31,30,29,28,11,10,9,8].includes(speechLeft)||speechLeft<=3
  bus.gain.value=volume/65*(talking?.26:1)
  bus.connect(ctx.destination)
  function sound(f,d,v,offset=0,end=f,type='sine',attack=.003){
   const t=start+offset,a=ctx.createGain()
   let src
   if(type==='noise'){
    src=ctx.createBufferSource()
    const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*d),ctx.sampleRate),data=b.getChannelData(0)
    for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
    src.buffer=b
    const filter=ctx.createBiquadFilter()
    filter.type='bandpass';filter.frequency.setValueAtTime(f,t);filter.frequency.exponentialRampToValueAtTime(end,t+d)
    src.connect(filter);filter.connect(a)
   }else{
    src=ctx.createOscillator();src.type=type
    src.frequency.setValueAtTime(f,t);src.frequency.exponentialRampToValueAtTime(end,t+d)
    src.connect(a)
   }
   a.gain.setValueAtTime(.0001,t);a.gain.linearRampToValueAtTime(v,t+attack);a.gain.exponentialRampToValueAtTime(.0001,t+d)
   a.connect(bus);src.start(t);src.stop(t+d)
  }
  const rustle=(t,d=.14,f=3500)=>sound(f,d,.17,t,800,'noise',.015)
  const chime=(f,t=0)=>{sound(f,.47,.072,t);sound(f*2.71,.21,.028,t);sound(f*1.51,.29,.036,t+.012)}
  const knock=(f,t=0)=>{sound(f,.13,.14,t,f*.56);sound(f*2.72,.06,.06,t,f*2)}
  switch(kind){
   case 'add':case 'remove':case 'blocked':case 'full':case 'confirm':
    knock({add:480,remove:285,blocked:165,full:495,confirm:240}[kind])
    if(['add','remove','full'].includes(kind))sound(1400,.046,.09,0,580,'noise')
    if(kind==='full'||kind==='confirm')chime(kind==='full'?1046:784,.056)
    break
   case 'aye':sound(650,.17,.1,0,920);break
   case 'nay':knock(226);break
   case 'bell':chime(880);break
   case 'crown':chime(1175);chime(1568,.09);break
   case 'honor':[659,988,1318].forEach((f,i)=>chime(f,i*.11));break
   case 'dice':[0,.087,.21,.36,.51,.61,.68].forEach((t,i)=>knock(335+i%3*82,t));break
   case 'brush':sound(3900,.085,.105,0,1250,'noise',.009);sound(470,.045,.038,0,240);break
   case 'rail':sound(740*pitch,.065,.042,0,480*pitch);sound(1380*pitch,.036,.017);break
   case 'land':knock(168);sound(900,.07,.08,0,350,'noise');break
   case 'flip':rustle(0);rustle(.064,.085,5100);break
   case 'paper':rustle(0,.34,1900);rustle(.18,.21);break
   case 'shuffle':
    rustle(0,.26,1600)
    for(let i=0;i<12;i++)rustle(.18+i*.034,.08,2450+i%4*850)
    rustle(.62,.35,2850);knock(184,.93);break
   case 'pass':knock(180);rustle(0,.11,1100);chime(659,.09);break
   case 'veto':for(let i=0;i<4;i++){rustle(i*.041,.12,2600-i*480);knock(300-i*44,i*.041)}break
   case 'lake':sound(480,.23,.12,0,1430);sound(690,.29,.065,.12,1840);break
   case 'blade':case 'kill':rustle(0,.27,5700);sound(kind==='kill'?1650:590,.29,.07,0,kind==='kill'?220:1840);chime(1318,.095);break
   case 'switch':sound(330,.42,.1,0,990);sound(990,.45,.09,.1,330);break
   default:{
    const notes={start:[196,294,392],success:[392,523,659,784],failure:[392,311,233,196],light:[392,494,587,784],dark:[294,220,175,147]}[kind]
    if(kind==='success')chime(1046,.36)
    if(kind==='failure')sound(170,.73,.086,.26,85,'triangle',.09)
    notes.forEach((f,i)=>{sound(f,.72,.088,i*.105,f,'triangle',.056);sound(f/2,.77,.055,i*.105,f/2,'sine',.06)})
   }
  }
 }catch{}
}

// Keep capture on the document because a selection rebuilds the board.
function sweepSeats(e,game,first){
 const stage=game.stage,vote=stage==='vote',field=vote?'no':'team'
 const add=!game[field].includes(first),seen=new Set()
 let active=false
 const host=document.documentElement
 function mark(i){
  if(seen.has(i)||g!==game||game.stage!==stage)return
  seen.add(i)
  if(game[field].includes(i)===add)return
  if(vote)pick('no',i)
  else if(!add||game.team.length<size())teamTap(i)
 }
 function move(p){
  if(p.pointerId!==e.pointerId)return
  if(!active){
   if(Math.hypot(e.clientX-p.clientX,e.clientY-p.clientY)<10)return
   active=true
   if(host.hasPointerCapture!==undefined&&host.isConnected)try{host.setPointerCapture(e.pointerId)}catch{}
   mark(first)
  }
  const s=document.elementFromPoint(p.clientX,p.clientY)?.closest('.controls .board .seat')
  if(s)mark([...s.closest('.board').querySelectorAll('.seat')].indexOf(s)+1)
 }
 function stop(p){
  if(p.pointerId!==e.pointerId)return
  window.removeEventListener('pointermove',move)
  window.removeEventListener('pointerup',stop)
  window.removeEventListener('pointercancel',stop)
  if(active){
   const suppress=c=>{if(c.detail&&c.target.closest('.controls .board')){c.preventDefault();c.stopImmediatePropagation()}}
   const clear=()=>window.removeEventListener('click',suppress,true)
   window.addEventListener('click',suppress,true)
   window.addEventListener('pointerdown',clear,{once:true,capture:true})
   setTimeout(clear,400)
  }
 }
 window.addEventListener('pointermove',move)
 window.addEventListener('pointerup',stop)
 window.addEventListener('pointercancel',stop)
}
function undoNotice(before,after){
 document.getElementById('undoNotice')?.remove()
 const notice=document.createElement('div')
 notice.id='undoNotice';notice.setAttribute('role','status')
 const last=before.logs.length>after.logs.length?before.logs.at(-1):null
 const action=last?(last.f===null?'提案否决':'任务结算'):before.checks?.length>after.checks?.length?'女神传递':after.stage==='draw'?'抽牌结果':before.stage==='done'?'对局结算':before.stage==='quest'?'投票确认':before.stage==='speech'?'开始发言':before.stage==='award'?'确认提案':before.stage==='vote'?'进入投票':before.stage==='prepare'?'确认队伍':before.stage==='kill'?'进入刺杀':before.stage==='team'?'队长确认':'上一步'
 notice.textContent='已撤销'+action+' · '+roundTitle(after.r)+' '+(phases[after.stage]||'')
 document.body.append(notice);setTimeout(()=>notice.remove(),1850)
}
