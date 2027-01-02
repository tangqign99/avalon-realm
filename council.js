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
 const head='<div class="linehead"><h2>'+icon('crown')+seatFace(g.l)+esc(g.names[g.l-1])+(revise?' · 调整名单':' · 队长')+'</h2><span>第 '+(1+g.logs.filter(a=>a.r===g.r).length)+' 次提案</span>'+carryTeamButton()+'</div>'
 const table=grid(seats(),vote?'no':'team',i=>vote?"pick('no',"+i+")":"teamTap("+i+")")
 if(vote)return head+table+'<div class="fastVote">'+btn('✓ 全部赞成','bulkVote(false)',!g.no.length)+btn('× 全部反对','bulkVote(true)',g.no.length===g.names.length)+'</div>'+cta('确认投票　'+(g.names.length-g.no.length)+' 赞成 · '+g.no.length+' 反对','vote()')
 const label=g.sword?'确认提案 · 选择持剑者':revise?'确认名单并投票':g.timing===2?'选择发言顺序':g.timing?'进入发言':'开始投票'
 return head+table+(full?cta(label+'　→','confirmRoster()'):'<big><button disabled>还需选择 '+(size()-g.team.length)+' 名队员</button></big>')
}
function choosingRoster(){
 return ['team','revise'].includes(g.stage)
}
function carryTeamButton(){
 if(!choosingRoster()||!g.logs.length)return ''
 const previous=g.logs.at(-1).team
 const same=previous.length===g.team.length&&previous.every(i=>g.team.includes(i))
 return '<button type="button" class="carryTeam" onclick="carryTeam()" '+(same?'disabled':'')+' title="上一车 '+previous.join('、')+' 号">'+icon('undo')+'沿用上一车</button>'
}
function carryTeam(){
 if(!g||watch||!choosingRoster()||!g.logs.length)return
 const previous=g.logs.at(-1).team
 const apply=team=>{
  g.team=team.slice()
  delete g.holder
  teamCue(g.team.length===size()?'full':'add')
  save();render()
 }
 if(previous.length<=size())return apply(previous)
 const sheet=reviewSheet('沿用上一车')
 const selected=new Set(g.team.filter(i=>previous.includes(i)))
 sheet.innerHTML='<p>上一车有 '+previous.length+' 人，本轮请选择要保留的 '+size()+' 人。</p><div class="retainRoster">'+
  previous.map(i=>'<button data-keep="'+i+'">'+seatFace(i)+esc(g.names[i-1])+'</button>').join('')+'</div><button class="reviewConfirm">确认沿用</button>'
 const confirm=sheet.querySelector('.reviewConfirm')
 const update=()=>{
  for(const b of sheet.querySelectorAll('[data-keep]')){
   const on=selected.has(+b.dataset.keep)
   b.setAttribute('aria-pressed',on)
   b.disabled=!on&&selected.size===size()
  }
  confirm.disabled=selected.size!==size()
 }
 sheet.querySelectorAll('[data-keep]').forEach(b=>b.onclick=()=>{
  const i=+b.dataset.keep
  if(selected.has(i))selected.delete(i);else selected.add(i)
  update()
 })
 confirm.onclick=()=>{sheet.closest('dialog').close();apply(previous.filter(i=>selected.has(i)))}
 update()
}
function reviewSheet(title){
 const d=document.createElement('dialog')
 d.className='tableReview'
 d.setAttribute('aria-label',title)
 d.innerHTML='<header><strong>'+esc(title)+'</strong><button type="button" aria-label="关闭" autofocus>×</button></header><div class="reviewBody"></div>'
 d.querySelector('button').onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d)d.close()}
 d.onclose=()=>d.remove()
 document.body.append(d)
 d.showModal()
 return d.lastElementChild
}
function teamChange(before,after){
 const out=before.filter(i=>!after.includes(i)),into=after.filter(i=>!before.includes(i))
 if(out.length&&into.length)return '换人 '+out.join('、')+' → '+into.join('、')
 return out.length?'下车 '+out.join('、'):into.length?'上车 '+into.join('、'):'原班人马'
}
function voteChanges(a,b){
 if(!a||!b||a.unknown||b.unknown||!Array.isArray(a.no)||!Array.isArray(b.no))return null
 return {yes:a.no.filter(i=>!b.no.includes(i)&&!b.abstain?.includes(i)),no:b.no.filter(i=>!a.no.includes(i)&&!a.abstain?.includes(i))}
}
function changeLine(a,b){
 const diff=voteChanges(a,b)
 const list=(t,ids,cls)=>ids?.length?'<span class="'+cls+'">'+t+' '+ids.join('、')+'</span>':''
 return '<div class="changeLine"><b>'+teamChange(a.team,b.team)+'</b>'+
  list('改赞',diff?.yes,'towardYes')+list('改反',diff?.no,'towardNo')+
  (diff&&!diff.yes.length&&!diff.no.length?'<span>无人改票</span>':'')+'</div>'
}
function journalRows(){
 const counts={}
 const rows=g.logs.map(a=>({...a,num:counts[a.r]=(counts[a.r]||0)+1}))
 if(['team','revise','award','reaward','adjust','prepare','speech','vote','quest'].includes(g.stage)){
  rows.push({r:g.r,num:(counts[g.r]||0)+1,l:g.l,team:g.team,no:g.stage==='quest'?g.no:null,pending:true,remarks:g.remarks})
 }
 return rows
}
function proposalCompare(rows=journalRows(),right=rows.length-1){
 if(rows.length<2)return
 if(right>1&&rows[right].pending&&!rows[right].team.length)right--
 const sheet=reviewSheet('换人对比')
 const labels=rows.map(a=>roundTitle(a.r)+'第'+a.num+'提'+(a.pending?'（当前）':''))
 compareSelectors(sheet,labels,right?right-1:1,right,(x,y)=>{
  const a=rows[x],b=rows[y],votes=voteChanges(a,b)
  const members=row=>'<div class="crewMembers"><b>'+icon('crown')+row.l+'号</b><span>'+(row.team.join('、')||'待选')+'</span></div>'
  const line=(title,ids,css)=>'<p class="moveRow '+css+'"><strong>'+title+'</strong>'+ (ids.length?ids.map(i=>'<span>'+seatFace(i)+esc(g.names[i-1])+'</span>').join(''):'无')+'</p>'
  const change=a.team.length&&b.team.length?teamChange(a.team,b.team):'当前提案尚未选人'
  return '<div class="twoCrews">'+members(a)+members(b)+'</div><h3>'+change+'</h3>'+
   (votes?line('改投赞成',votes.yes,'towardYes')+line('改投反对',votes.no,'towardNo'):'<p>两次投票都确认后，可对比改票情况。</p>')+
   '<p class="reviewHint">从左侧提案对比到右侧提案，可切换任意两次组队。</p>'
 })
}
function compareSelectors(sheet,labels,left,right,content){
 sheet.innerHTML='<div class="compareSelect">'+['左侧','右侧'].map((t,k)=>'<select aria-label="'+t+'对比对象">'+labels.map((name,j)=>'<option value="'+j+'" '+(j===(k?right:left)?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select>').join('')+'</div><div class="comparison"></div>'
 const picks=sheet.querySelectorAll('select')
 function paint(){
  sheet.lastElementChild.innerHTML=content(left,right)
  sheet.scrollTop=0
 }
 picks[0].onchange=()=>{if(+picks[0].value===right)picks[1].value=right=left;left=+picks[0].value;paint()}
 picks[1].onchange=()=>{if(+picks[1].value===left)picks[0].value=left=right;right=+picks[1].value;paint()}
 paint()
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
function seatFace(i,h=g){
 const p=db.registry.players.find(v=>v.player_id===h.player_ids?.[i-1])
 if(!p&&h===g)return chip(i)
 const style=p?Portraits.css(p):Portraits.spectator(h.names[i-1],i)
 return '<i class="seatFace" data-face="'+i+'" title="'+esc(i+'号 '+h.names[i-1])+'" style="'+style+'"><b>'+i+'</b></i>'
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

function playerTrail(i){
 const sheet=reviewSheet('个人轨迹')
 const rows=journalRows(),logs=rows.filter(a=>Array.isArray(a.no)&&!a.unknown&&!a.abstain?.includes(i))
 const count=fn=>logs.filter(fn).length
 const no=a=>a.no.includes(i),aboard=a=>a.team.includes(i)
 const byPlayer=a=>(a.remarks||[]).filter(x=>x.actor===i)
 const votes=logs.length?Math.round(100*count(a=>!no(a))/logs.length)+'%':'—'
 const entries=rows.map(a=>{
  const known=logs.includes(a)
  const result=a.pending?(phases[g.stage]||'进行中'):a.f===null?'否决':a.ok?'成功':'失败'
  const check=a.f!=null&&g.checks?.find(c=>c.r===a.r&&(c.from===i||c.to===i))
  const lake=check?'女神 '+check.from+' → '+check.to+' · '+(['待声明','称正义','称邪恶','拒绝声明'][check.claim]||'未声明'):''
  const sword=a.f!=null&&a.holder&&(a.holder===i||a.target===i)?
   '持剑 '+a.holder+(a.target?' → '+a.target+(a.claim?' · '+swordClaims[a.claim]:''):' · 未使用'):''
  const notes=speechLines(byPlayer(a),g.names)+[sword,lake].filter(Boolean).map(text=>'<div class="speechLine">'+esc(text)+'</div>').join('')
  return '<div class="trailRow"><span>'+a.r+' 轮 '+a.num+' 提'+(a.l===i?icon('crown'):'')+'</span>'+
   '<span>'+(aboard(a)?'上车':'队外')+'</span><b class="'+(known?no(a)?'towardNo':'towardYes':'')+'">'+(a.abstain?.includes(i)?'— 弃权':known?no(a)?'× 反对':'✓ 赞成':a.pending?'待确认':'未记录')+'</b>'+
   '<span class="'+(a.f!=null?a.ok?'towardYes':'towardNo':'')+'">'+result+'</span></div>'+notes
 }).join('')
 const targets=kind=>[...new Set(rows.flatMap(a=>byPlayer(a).filter(x=>x.kind===kind||kind===1&&x.kind===0).flatMap(x=>x.to||[])))]
 const ties=[1,2,3].map(k=>targets(k).length?'<span>'+speechKinds[k]+'　'+targets(k).join('、')+' 号</span>':'').join('')
 const stats=[['提案上车',rows.filter(aboard).length],['实际出征',rows.filter(a=>aboard(a)&&(a.f!=null||a.pending&&g.stage==='quest')).length],['带队',rows.filter(a=>a.l===i).length],['赞成率',votes]]
 sheet.innerHTML='<div class="trailHead">'+seatFace(i)+'<strong>'+esc(g.names[i-1])+'</strong><button>高亮提案</button></div>'+
  '<div class="trailStats">'+stats.map(([t,n])=>'<div><b>'+n+'</b>'+t+'</div>').join('')+'</div>'+
  '<p class="reviewHint">已投 '+logs.length+' 次　上车投反对 '+count(a=>aboard(a)&&no(a))+' 次</p>'+
  (ties?'<div class="trailTies">'+ties+'</div>':'')+
  '<div class="trailRow trailLabels"><span>轮次</span><span>位置</span><span>投票</span><span>结果</span></div>'+
  (entries||'<p>暂无提案</p>')
 sheet.querySelector('button').onclick=()=>{
  markJournal(i);sheet.closest('dialog').close()
  document.querySelector('.journal')?.scrollIntoView({block:'nearest'})
 }
}
let highlightedSeat=0,highlightGame=null
function markJournal(i){
 const journal=document.querySelector('#ui .journal')
 if(!journal)return
 if(highlightGame!==(g.game_id||g.date))highlightedSeat=0
 highlightGame=g.game_id||g.date
 if(i!==undefined)highlightedSeat=i
 journal.classList.toggle('tracking',!!highlightedSeat)
 for(const target of journal.querySelectorAll('[data-player]')){
  const on=+target.dataset.player===highlightedSeat
  target.classList.toggle('tracked',on)
  target.setAttribute('aria-pressed',on)
 }
 const clear=journal.querySelector('.clearTrack')
 clear.hidden=!highlightedSeat
 if(highlightedSeat)clear.textContent=highlightedSeat+'号 ×'
}
function journalPlayer(i){
 return 'data-player="'+i+'" role="button" tabindex="0" onclick="markJournal(highlightedSeat==='+i+'?0:'+i+')" onpointerdown="sweepSeats(event,g,'+i+',false)" oncontextmenu="return false" onkeydown="if(event.key===&quot;Enter&quot;||event.key===&quot; &quot;){event.preventDefault();this.click()}else if(event.key===&quot;t&quot;)playerTrail('+i+')"'
}
function roundLog(){
 if(!g.logs.length)return '<p class="empty">第一支队伍投票后，此处会显示每人的选择。</p>'
 return [...new Set(g.logs.map(a=>a.r))].reverse().map(r=>{
  const proposals=g.logs.filter(a=>a.r===r)
  const rows=proposals.map((a,k)=>{
   const idle=a.abstain||[]
   const votes=seats().map(i=>'<span class="'+(idle.includes(i)?'abstain':a.no.includes(i)?'against':'agree')+(a.team.includes(i)?' aboard':'')+'" '+journalPlayer(i)+' aria-label="'+i+'号 '+esc(g.names[i-1])+(a.team.includes(i)?'上车，':'')+(idle.includes(i)?'弃权':a.no.includes(i)?'反对':'赞成')+'">'+i+'<svg aria-hidden="true" viewBox="0 0 16 16"><path d="'+(idle.includes(i)?'M2 8h12':a.no.includes(i)?'M4 4l8 8M12 4l-8 8':'M2 8l4 4 8-9')+'"/></svg>'+'</span>').join('')
   const face=i=>'<span class="journalFace" '+journalPlayer(i)+' aria-label="'+i+'号 '+esc(g.names[i-1])+'">'+seatFace(i)+'</span>'
   const successes=a.team.length-a.f
   const seal=ok=>'<svg class="'+(ok?'blue':'red')+'" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 21 5V12Q20 18 12 22Q4 18 3 12V5Z"/><path d="'+(ok?'M7 12l3 3 7-7':'M9 9l6 6m0-6-6 6')+'"/></svg>'
   const blade=a.target>0?'<img class="usedSword" src="media/sword.webp" alt="已使用王者之剑">':''
   const result=a.f===null?'否决':blade+'<span class="questSeal" role="img" aria-label="任务'+(a.ok?'成功':'失败')+'，成功牌'+successes+'张，失败牌'+a.f+'张">'+a.team.map((_,i)=>seal(i<successes)).join('')+'</span>'
   const sword=a.f!==null&&a.holder&&a.target>0?'剑 '+a.holder+' → '+a.target+(a.claim?' · '+swordClaims[a.claim]:''):''
   const yes=g.names.length-a.no.length-idle.length,no=a.no.length
   const remarks=speechLines(a.remarks,g.names)
   return `<section class="proposal proposalCard">
    <div class="compactLine"><strong>提案 ${k+1}</strong><div class="proposalTeam">${icon('crown')}${face(a.l)} → ${a.team.map(face).join('')}</div><b class="${a.f===null?'':a.ok?'blue':'red'}">${result}</b></div>
    <div class="proposalVotes"><div class="votes">${votes}</div>
     <div class="proposalTally" aria-label="${yes} 赞成，${no} 反对"><b class="agree">${yes}<span> 赞成</span></b><b class="against">${no}<span> 反对</span></b>${idle.length?`<b>${idle.length}弃</b>`:""}</div>
    </div>
    ${k?changeLine(proposals[k-1],a):''}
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
 const current=pending?'<div class="running"><header>'+icon('crown')+g.l+' 号　'+roundTitle(g.r)+' · 提案 '+(1+g.logs.filter(a=>a.r===g.r).length)+'<small>'+({award:'授剑中',reaward:'重新授剑',vote:'投票中',quest:'出征中',speech:'发言中',revise:'调整中',adjust:'调整中'}[g.stage]||'组队中')+'</small></header><div class="pendingSeats">'+seats().map(i=>'<div '+journalPlayer(i)+' class="'+(g.team.includes(i)?'aboard':'')+'">'+seatFace(i)+'<span>'+esc(g.names[i-1])+'</span>'+(g.stage==='vote'?(g.no.includes(i)?'<em class=reject>×</em>':'<em>✓</em>'):'')+'</div>').join('')+'</div></div>':''

 const rows=journalRows(),prev=rows.at(-2),latest=rows.at(-1)
 const changes=prev&&pending&&g.team.length===size()?changeLine(prev,latest):''
 const compare=rows.length>1?'<button onclick="proposalCompare()">换人对比</button>':''
 const journal='<article class="journal"><div class="journalCaption">'+icon('bookOpen')+'提案记录 <small>'+g.logs.length+' 次</small>'+
  '<div class="journalActions"><button class="clearTrack" aria-label="取消高亮" onclick="markJournal(0)" hidden></button>'+compare+'</div></div>'+current+changes+(g.logs.length?roundLog():'')+'</article>'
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
 return '<div class="rmTitle">圆桌言行<i></i><small>'+roundTitle(g.r)+' · 提案 '+(g.logs.filter(a=>a.r===g.r).length+1)+'</small>'+
  (watch?'':'<button type="button" class="listenOpen" onclick="SpeechReads.edit()">听感标记</button>')+close+'</div><div class="remarkActions">'+actions+'</div>'+body+recent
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

// Recorder-only guesses. Never put them in the public remarks, game object or inference inputs.
window.SpeechReads=(()=>{
 const notMerlin='不像梅林'
 const loose=['偏正义','偏邪恶','存疑',notMerlin]
 const short=role=>({[notMerlin]:'非梅林','正义兰斯洛特':'蓝兰','邪恶兰斯洛特':'红兰','派西维尔':'派西','莫德雷德':'莫德','莫甘娜':'莫甘','奥伯伦':'奥伯'}[role]||role)
 const sideOf=role=>['偏正义','梅林','派西维尔','忠臣','正义兰斯洛特'].includes(role)?1:
  ['偏邪恶','莫甘娜','刺客','莫德雷德','奥伯伦','爪牙','邪恶兰斯洛特'].includes(role)?-1:0
 const tone=role=>role===notMerlin?'readNotMerlin':sideOf(role)>0?'readGood':sideOf(role)<0?'readEvil':'readUnsure'
 const key=h=>'realmSpeechReads:'+(h.game_id||h.cloudId||h.date)
 const proposal=(h,r)=>1+h.logs.filter(a=>a.r===r).length
 function rows(h){
  if(!h||watch)return []
  try{
   const values=JSON.parse(localStorage.getItem(key(h))||'[]')
   return values.filter(x=>x&&Number.isInteger(x.r)&&x.r>=1&&x.r<=h.r&&Number.isInteger(x.p)&&x.p>=1&&
    x.p<=proposal(h,x.r)-(x.r<h.r?1:0)&&Number.isInteger(x.i)&&x.i>=1&&x.i<=h.names.length&&
    (loose.includes(x.role)||allRoles.includes(x.role))&&typeof x.note==='string')
    .sort((a,b)=>a.r-b.r||a.p-b.p||a.i-b.i)
  }catch{return []}
 }
 function summaryButton(index){
  const live=index===undefined,h=live?g:db.history[index],n=rows(h).length
  if(!n&&!live)return ''
  return '<button type="button" class="readReport" '+(!n?'hidden':'')+' onclick="'+(live?'SpeechReads.summary()':'parent.SpeechReads.summary(game.index)')+'">听感汇总 · '+n+' 条<span>仅本机　›</span></button>'
 }
 function edit(){
  if(watch||!g||!['speech','revise','vote'].includes(g.stage))return
  // Pin the proposal and player even when the countdown advances during input.
  const h=g,r=h.r,p=proposal(h,r),speaker=h.speech?.order[h.speech.pos]||0
  let i=speaker
  const quick=loose.filter(role=>role!==notMerlin||h.good.includes('梅林'))
  const cast=[...new Set([...h.good,...h.bad,...(h.neutral||[])])]
  const options=[...quick,...cast]
  const choice=role=>'<button type="button" data-choice="'+options.indexOf(role)+'" class="'+tone(role)+'">'+role+'</button>'
  const sheet=reviewSheet('听感标记')
  sheet.classList.add('listening')
  const label=roundTitle(r)+' · 提案 '+p
  const match=(x,n=i)=>x.r===r&&x.p===p&&x.i===n
  const current=()=>rows(h).find(x=>match(x))
  function write(role,note){
   const data=rows(h).filter(x=>!match(x))
   if(role)data.push({r,p,i,role,note})
   try{
    if(data.length)localStorage.setItem(key(h),JSON.stringify(data))
    else localStorage.removeItem(key(h))
   }catch{
    sheet.querySelector('.readSave').textContent='本机保存失败，请检查存储空间'
    return false
   }
   sheet.querySelector('.readSave').textContent=role?'已存本机':'已清除本次标记'
   for(const button of document.querySelectorAll('#ui .readReport')){
    button.hidden=!data.length
    button.firstChild.textContent='听感汇总 · '+data.length+' 条'
   }
   return true
  }
  sheet.innerHTML='<div class="readContext"><b>'+label+'</b><span class="readSave" role="status">仅本机 · 自动保存</span></div>'+
   '<div class="readPeople">'+h.names.map((n,k)=>'<button type="button" data-person="'+(k+1)+'">'+seatFace(k+1,h)+'<span>'+esc(n)+'</span><small></small></button>').join('')+'</div>'+
   '<div class="readTarget"></div><div class="readChoices readQuick">'+quick.map(choice).join('')+'</div>'+
   '<div class="readChoices">'+cast.map(choice).join('')+'</div>'+
   '<input class="readNote" aria-label="听感依据" placeholder="补一句依据（选填）" maxlength="100" autocomplete="off">'+
   '<div class="readContext"><button type="button" data-clear>清除本次</button><button type="button" data-summary>听感汇总 ›</button><button type="button" class="reviewConfirm">完成</button></div>'
  const note=sheet.querySelector('.readNote'),status=sheet.querySelector('.readSave')
  function paint(){
   const data=rows(h),selected=data.find(x=>match(x))
   for(const b of sheet.querySelectorAll('[data-person]')){
    const n=+b.dataset.person,role=data.find(x=>match(x,n))?.role
    b.setAttribute('aria-pressed',String(n===i))
    const tag=b.querySelector('small')
    tag.textContent=role?short(role):'—'
    tag.className=tone(role)
   }
   sheet.querySelector('.readTarget').textContent=i?i+'号 '+h.names[i-1]+(selected?.role===notMerlin?' · 不像梅林，仅记听感':' · 你判断的开局身份'):'先点头像，再选身份或阵营'
   for(const b of sheet.querySelectorAll('[data-choice]')){
    b.disabled=!i
    b.setAttribute('aria-pressed',String(selected?.role===options[+b.dataset.choice]))
   }
   note.disabled=!selected
   note.value=selected?.note||''
   sheet.querySelector('[data-clear]').disabled=!selected
   sheet.querySelector('[data-summary]').disabled=!data.length
  }
  sheet.onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.hasAttribute('data-person')){
    i=+b.dataset.person
    status.textContent='仅本机 · 自动保存'
   }else if(b.hasAttribute('data-choice')){
    if(!write(options[+b.dataset.choice],note.value))return
   }else if(b.hasAttribute('data-clear')){
    if(!write('',''))return
   }else if(b.hasAttribute('data-summary'))return summary()
   else return sheet.closest('dialog').close()
   paint()
  }
  note.oninput=()=>{const item=current();if(item)write(item.role,note.value)}
  paint()
 }
 function summary(index){
  const h=index===undefined?g:db.history[index],data=rows(h)
  if(!data.length)return
  const reveal=index!==undefined||h.stage==='done'&&h.names.every((_,i)=>!!h.roles[i])
  const truth=i=>reveal?h.roles?.[i-1]:''
  const rounds=Array.from({length:Math.max(...data.map(x=>x.r))},(_,k)=>k+1)
  const ids=h.names.map((_,k)=>k+1).filter(i=>data.some(x=>x.i===i))
  const last=(i,r)=>data.findLast(x=>x.i===i&&x.r===r)
  const sheet=reviewSheet('听感汇总')
  sheet.classList.add('listening','readAnalysis')
  const badge=role=>'<span class="'+tone(role)+'" title="'+esc(role)+'">'+esc(short(role))+'</span>'
  const people=ids.map(i=>{
   const actual=truth(i)
   const entries=data.filter(x=>x.i===i).map(x=>'<div class="readEntry"><small>'+roundTitle(x.r)+' · 提案 '+x.p+'</small><b class="'+tone(x.role)+'">'+x.role+'</b>'+
    (x.note?'<span>'+esc(x.note)+'</span>':'')+'</div>').join('')
   return '<details><summary class="readGrid"><b>'+i+' '+esc(h.names[i-1])+'</b>'+
    rounds.map(r=>{const guess=last(i,r);return guess?badge(guess.role):'<span>—</span>'}).join('')+
    (reveal?badge(actual||'未知'):'')+'</summary>'+entries+'</details>'
  }).join('')
  const analysis=rounds.map(r=>{
   const picks=ids.map(i=>last(i,r)).filter(Boolean)
   if(!picks.length)return ''
   const total=s=>picks.filter(x=>sideOf(x.role)===s).length
   const changes=[],merlins=picks.filter(x=>x.role==='梅林').map(x=>x.i+'号')
   const unlikely=picks.filter(x=>x.role===notMerlin)
   const checked=unlikely.filter(x=>truth(x.i))
   const missed=checked.find(x=>truth(x.i)==='梅林')
   const checkText=checked.length?'排除正确 '+(checked.length-Number(!!missed))+'/'+checked.length+(missed?'，误排 '+missed.i+' 号梅林':''):''
   for(const {i} of picks){
    const prev=data.findLast(x=>x.i===i&&x.r<r)
    const series=[prev,...data.filter(x=>x.i===i&&x.r===r)].filter(Boolean).map(x=>x.role).filter((v,k,a)=>v!==a[k-1])
    if(series.length>1)changes.push(i+'号 '+series.map(badge).join(' → '))
   }
   const roles=picks.filter(x=>truth(x.i)&&!loose.includes(x.role))
   const camps=picks.filter(x=>sideOf(truth(x.i))&&sideOf(x.role))
   const hits=[]
   if(roles.length)hits.push('角色命中 '+roles.filter(x=>x.role===truth(x.i)).length+'/'+roles.length)
   if(camps.length)hits.push('阵营命中 '+camps.filter(x=>sideOf(x.role)===sideOf(truth(x.i))).length+'/'+camps.length)
   return '<section class="readRound"><div class="readContext"><b>'+roundTitle(r)+' · '+picks.length+' 人</b><span>正义 '+total(1)+'　邪恶 '+total(-1)+'　未定阵营 '+total(0)+'</span></div>'+
    (merlins.length?'<div>判断为梅林　'+merlins.join('、')+'</div>':'')+
    (unlikely.length?'<div class="readNotMerlin">不像梅林　'+unlikely.map(x=>x.i+'号').join('、')+(checkText?'　<b>'+checkText+'</b>':'')+'</div>':'')+
    (changes.length?'<div>改判　'+changes.join('　')+'</div>':'')+
    (hits.length?'<strong>'+hits.join('　')+'</strong>':'')+'</section>'
  }).reverse().join('')
  sheet.style.setProperty('--readCols',rounds.length+Number(reveal))
  sheet.innerHTML='<div class="readContext"><b>'+ids.length+' 人 · '+data.length+' 条听感</b><span>仅本机 · 不参与评分</span></div>'+
   '<p>每轮显示最后一次判断。点玩家查看各次提案和依据。</p>'+
   '<div class="readGrid"><b>玩家</b>'+rounds.map(r=>'<span>'+r+'轮</span>').join('')+(reveal?'<span>开局</span>':'')+'</div>'+people+
   '<h4>逐轮分析</h4>'+analysis+
   (reveal?'<p>按开局身份核对。角色命中只统计具体角色，阵营命中只统计有明确阵营的判断。「不像梅林」单独核对。</p>':'')
 }
 return {edit,summary,summaryButton}
})()

function tableMotionOn(){
 return localStorage.tableMotion!=='0'&&!matchMedia('(prefers-reduced-motion: reduce)').matches
}
function setTableMotion(enabled){
 localStorage.tableMotion=enabled?'1':'0'
 document.body.classList.toggle('quietTable',!enabled)
}
function goldTrace(seat){
 seat.insertAdjacentHTML('beforeend','<svg class="pickRing" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="1"/></svg>')
 const ring=seat.lastElementChild
 ring.addEventListener('animationend',()=>ring.remove(),{once:true})
}
function passCrown(){
 if(!tableMotionOn())return
 const previous=document.querySelector('[data-round-seat="'+g.logs.at(-1)?.l+'"]')
 const tag=document.querySelector('.board .captain .leaderTag')
 if(!previous||!tag||previous.contains(tag))return
 const a=previous.getBoundingClientRect(),b=tag.parentElement.getBoundingClientRect()
 const x=a.left-b.left,y=a.top-b.top
 tag.animate([{translate:x+'px '+y+'px'},{translate:x*.46+'px '+(y*.46-15)+'px',scale:1.08},{translate:'0 0'}],{duration:460,easing:'ease-in-out'})
}
function passLake(from,to){
 if(!tableMotionOn())return
 const holder=document.querySelector('[data-round-seat="'+from+'"]')
 const receiver=document.querySelector('[data-round-seat="'+to+'"]')
 const a=holder?.getBoundingClientRect(),b=receiver?.getBoundingClientRect()
 // When a draw follows the transfer the round table is off screen.
 const onTable=a&&b&&Math.min(a.top,b.top)>0&&Math.max(a.bottom,b.bottom)<innerHeight
 const x=onTable?b.left+b.width/2:innerWidth/2+55,y=onTable?b.top+b.height/2:52
 const dx=onTable?a.left-b.left:-110,dy=onTable?a.top-b.top:0
 const wave=document.createElement('div')
 wave.className='lakeRipple'
 wave.style.left=x+'px';wave.style.top=y+'px'
 wave.setAttribute('aria-hidden','true')
 wave.innerHTML='<img src="media/lake.webp" alt="">'+
  '<svg width="1" height="1"><path pathLength="1" d="M'+dx+' '+dy+' Q'+dx/2+' '+(dy/2-32)+' 0 0"/></svg>'+
  (onTable?'':'<div class="lakeRoute"><b>'+from+'</b><b>'+to+'</b></div>')
 document.body.append(wave)
 wave.firstChild.animate([{translate:dx+'px '+dy+'px'},{translate:dx/2+'px '+(dy/2-16)+'px'},{translate:'0 0'}],{duration:305,easing:'ease-out',fill:'forwards'})
 wave.animate([{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.68},{opacity:0}],500).finished.then(()=>wave.remove(),()=>wave.remove())
}
function swordGleam(node){
 if(!node||!tableMotionOn())return
 const light=document.createElement('i')
 light.className='swordGleam'
 node.append(light)
 light.addEventListener('animationend',()=>light.remove(),{once:true})
}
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
 if(!tableMotionOn())return
 if(blocked){
  seat.animate([0,-4,4,-3,3,0].map(x=>({translate:x+'px 0'})),240)
  return
 }
 if(remove){
  seat.animate([{boxShadow:'0 0 0 8px #e6a34488'},{boxShadow:'0 0 0 0 transparent'}],200)
  return
 }
 if(kind==='full'){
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
function sweepSeats(e,game,first,allowSweep=true){
 if(game?.handId&&game.playMode)allowSweep=false
 if(!e.isPrimary||e.button!==0)return
 const stage=game.stage,vote=stage==='vote',field=vote?'no':'team'
 const add=!game[field].includes(first),seen=new Set()
 let active=false,held=false
 const hold=setTimeout(()=>{
  if(!e.target.isConnected||g!==game||game.stage!==stage)return
  held=true
  playerTrail(first)
 },365)
 const host=document.documentElement
 function mark(i){
  if(seen.has(i)||g!==game||game.stage!==stage)return
  seen.add(i)
  if(game[field].includes(i)===add)return
  if(vote)pick('no',i)
  else if(!add||game.team.length<size())teamTap(i)
 }
 function move(p){
  if(p.pointerId!==e.pointerId||held)return
  if(!active){
   if(Math.hypot(e.clientX-p.clientX,e.clientY-p.clientY)<10)return
   clearTimeout(hold)
   if(!allowSweep)return
   active=true
   if(host.hasPointerCapture!==undefined&&host.isConnected)try{host.setPointerCapture(e.pointerId)}catch{}
   mark(first)
  }
  const s=document.elementFromPoint(p.clientX,p.clientY)?.closest('.controls .board .seat')
  if(s)mark([...s.closest('.board').querySelectorAll('.seat')].indexOf(s)+1)
 }
 function stop(p){
  if(p.type!=='blur'&&p.pointerId!==e.pointerId)return
  clearTimeout(hold)
  window.removeEventListener('blur',stop)
  window.removeEventListener('pointermove',move)
  window.removeEventListener('pointerup',stop)
  window.removeEventListener('pointercancel',stop)
  if(active||held){
   const suppress=c=>{if(c.detail&&(held||c.target.closest('.controls .board'))){c.preventDefault();c.stopImmediatePropagation()}}
   const clear=()=>window.removeEventListener('click',suppress,true)
   window.addEventListener('click',suppress,true)
   window.addEventListener('pointerdown',clear,{once:true,capture:true})
   setTimeout(clear,400)
  }
 }
 window.addEventListener('blur',stop)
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
