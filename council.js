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
const phases={draw:'兰斯洛特抽牌',team:'选择队员',revise:'队长调整名单',prepare:'准备发言',speech:'圆桌发言',adjust:'确认队伍',vote:'记录票型',quest:'执行任务',kill:'刺杀梅林',lady:'湖中女神',done:'身份揭晓'}
function scoreBand(){
 const done=completed(),n=score()
 return '<div class="scoreBand '+(n>done.length-n?'aheadGood':n<done.length-n?'aheadEvil':'')+'"><div class="valley" aria-hidden="true"></div><div class="scoreTitle">'+roundTitle(g.afterRound?.r||g.r)+'　·　'+phases[g.stage]+'</div><div class="duel"><span><i class="crestRail">'+scoreCrest(true)+'</i>正义 <b>'+n+'</b></span><i class="royalBlade" aria-hidden="true"></i><span><b>'+(done.length-n)+'</b> 邪恶<i class="crestRail">'+scoreCrest(false)+'</i></span></div>'+track(g)+'</div>'
}
function proposed(){
 const vote=g.stage==='vote',revise=g.stage==='revise',full=g.team.length===size(),lead=g.l
 let selected=Array.from({length:size()},(_,i)=>g.team[i]?'<span>'+person(g.team[i])+'</span>':'<span class="vacant">＋</span>').join('')
 const choice=g.sword&&full&&!vote?swordChoices(lead):''
 const ok=full&&(!g.sword||g.holder)
 return '<div class="linehead"><h2>'+icon('crown')+person(lead)+(revise?' · 调整名单':' · 队长')+'</h2><span>第 '+(1+g.logs.filter(a=>a.r===g.r).length)+' 次提案</span></div><div class="lineup">'+selected+'</div>'+choice+grid(seats(),vote?'no':'team',i=>"pick('"+(vote?'no':'team')+"',"+i+")")+(!revise&&!vote?speechOrder():'')+
 (vote?'<div class="fastVote">'+btn('✓ 全部赞成','bulkVote(false)',!g.no.length)+btn('× 全部反对','bulkVote(true)',g.no.length===g.names.length)+'</div>'+cta('确认投票　'+(g.names.length-g.no.length)+' 赞成 · '+g.no.length+' 反对','vote()'):ok?cta(g.timing&&!revise?'进入发言　→':revise?'确认名单并投票　→':'开始投票　→',revise?"next('vote')":'propose()'):'<big><button disabled>'+(full?'选择一名持剑人':'还需选择 '+(size()-g.team.length)+' 名队员')+'</button></big>')
}
function changeTimer(){
 let d=document.createElement('dialog')
 d.innerHTML='<h2>发言计时</h2><select>'+opt(['不计时','全体发言','轮流发言'],g.timing||0)+'</select><label>秒数<input type="number" min="5" max="3600" value="'+(g.seconds||60)+'"></label><footer><button>保存</button><button>取消</button></footer>'
 document.body.append(d);d.onclose=()=>d.remove()
 const select=d.querySelector('select'),input=d.querySelector('input')
 select.onchange=()=>input.value=+select.value===1?240:60
 let [yes,no]=d.querySelectorAll('button');no.onclick=()=>d.close()
 yes.onclick=()=>{if(!input.value||!input.reportValidity())return;g.timing=+select.value;g.seconds=+input.value;d.close();refresh()};d.showModal()
}
function roundLog(){
 if(!g.logs.length)return '<p class="empty">第一支队伍投票后，此处会显示每人的选择。</p>'
 return [...new Set(g.logs.map(a=>a.r))].reverse().map(r=>{
  const proposals=g.logs.filter(a=>a.r===r)
  const rows=proposals.map((a,k)=>{
   const votes=seats().map(i=>'<span class="'+(a.no.includes(i)?'against':'agree')+(a.team.includes(i)?' aboard':'')+'">'+chip(i)+' '+(a.no.includes(i)?'×':'✓')+'</span>').join('')
   const result=a.f===null?'否决':a.ok?'成功':'失败'
   const sword=a.holder?'　剑 '+a.holder+(a.target?' → '+a.target:'')+(a.claim?' · '+swordClaims[a.claim]:''):''
   const remarks=speechLines(a.remarks,g.names)
   return `<section class="proposal proposalCard">
    <div class="proposalHeading"><strong>${roundTitle(r)} · 提案 ${k+1}</strong><span class="${a.f===null?'':a.ok?'blue':'red'}">${result}</span></div>
    <div class="proposalTeam">队长 ${chip(a.l)} <span>→</span> ${a.team.map(chip).join('')}</div>
    <div class="votes">${votes}</div>
    <div class="proposalTally">${g.names.length-a.no.length} 赞成　${a.no.length} 反对${a.f===null?'':'　'+a.f+' 张失败'}${sword}</div>
    ${remarks?'<div class="proposalWords">'+remarks+'</div>':''}
   </section>`
  }).join('')
  return '<details class="roundGroup" '+(r===g.logs.at(-1).r?'open':'')+'><summary>'+roundTitle(r)+'　·　'+proposals.length+' 次提案</summary>'+rows+'</details>'
 }).join('')
}
function council(tools,png){
 const active=['team','revise','vote'].includes(g.stage),decl=g.stage==='speech'||(!g.timing&&g.stage==='vote')?declarations():'',wide=window.matchMedia?.('(min-width:1101px)').matches
 return scoreBand()+((manual(g)&&!g.roundEnd)?'<div class="quickShift">'+lanceUI()+'</div>':'')+'<article class="controls '+g.stage+'">'+(active?proposed():turn())+(g.stage==='speech'?'':speechBar())+(wide?'':decl)+'<footer>'+tools+'</footer></article><div class="councilSide"><article><div class="linehead"><h3>'+g.names.length+' 人局</h3><span id="elapsed">'+clockText(Math.floor(((g.end||Date.now())-g.date)/1000))+'</span></div>'+
 (['team','revise'].includes(g.stage)?btn('◷　发言计时 · '+(!g.timing?'关闭':(g.timing===1?'全体 ':'每人 ')+clockText(g.seconds))+'　›','changeTimer()'):'')+(wide?decl:'')+(g.stage==='kill'?'':lanceUI()+checks(g)+moreTools())+'</article><article><details '+(wide?'open':'')+'><summary>提案记录　'+g.logs.length+' 次</summary>'+roundLog()+'</details></article>'+png+'</div>'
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
  const buttons=seats().filter(n=>actor||p.kind<=1||n!==p.actor).map(n=>'<button aria-pressed="'+p.to.includes(n)+'" onclick="remarkSeat('+n+')"><b>'+n+'</b><span>'+esc(g.names[n-1])+'</span></button>').join('')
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
