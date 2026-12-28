const roundTitle=r=>'第'+'〇一二三四五'[r]+'轮'
const chip=i=>'<i class="seatNum">'+i+'</i>'
const person=i=>chip(i)+esc(g.names[i-1])
function roundBoundary(){
 const r=completed().length
 if(r<2||r>=5||score()===3||g.stage!=='team')return
 const lake=g.lady&&r>=2&&g.stage==='team',cards=g.roundEnd
 if(!lake&&!cards)return
 g.afterRound={r,next:g.stage,cards}
 g.stage=lake?'lady':'draw'
}
function advanceBoundary(){
 const t=g.afterRound
 if(t?.cards&&g.stage==='lady'){g.stage='draw';refresh();return}
 g.stage=t?.next||'team'
 if(g.stage==='team')cue('crown',.24)
 if(g.stage==='kill')g.killStart=Date.now()
 largeDrawFor=null;delete g.afterRound;delete g.pendingCard;delete g.lakeChoice
 refresh()
 if(g.stage==='team')passCrown()
}
function lakeSeats(){return seats().filter(i=>i!==g.lady&&!g.checks.some(c=>c.from===i))}
function ladyUI(){
 return '<div class="rite"><small>'+roundTitle(g.afterRound?.r||g.r-1)+' · 任务结束</small><img class="lakeHero" src="media/lake.webp" alt=""><h2>湖中女神</h2><p class="lakeHolder">'+seatFace(g.lady)+esc(g.names[g.lady-1])+'　查验并传给</p><div class="pills">'+lakeSeats().map(i=>btn(seatFace(i)+esc(g.names[i-1]),"setOne('lakeChoice',"+i+")",i===g.lakeChoice)).join('')+'</div><p>下一轮发言时记录公开声明</p>'+(g.lakeChoice?cta('已验人 · 确认传递','transferLake()'):'')+'</div>'
}
function transferLake(){
 if(g.stage!=='lady'||!lakeSeats().includes(g.lakeChoice))return
 checkpoint()
 cue('lake');g.checks.push({r:g.afterRound?.r||g.r-1,from:g.lady,to:g.lakeChoice,claim:0,note:''})
 const from=g.lady
 g.lady=g.lakeChoice;delete g.lakeChoice;advanceBoundary()
 passLake(from,g.lady)
}
function remainingCards(){
 const count=g.deck.filter(Boolean).length
 return [...Array(2-count).fill(true),...Array(5-g.deck.filter(v=>v===false).length).fill(false)]
}
function cardsMoving(){return !!document.querySelector('.deal[data-dealing]')}
function shuffledCards(){
 const a=remainingCards()
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function spreadCards(){
 if(g.stage!=='draw'||g.pendingCard?.value!==undefined||cardsMoving())return
 g.pendingCard={pile:shuffledCards()};save();render()
 queueMicrotask(animateDeck)
}
function liftOrFlip(button,i){
 if(g.stage!=='draw'||g.pendingCard?.value!==undefined||cardsMoving())return
 if(button.getAttribute('aria-pressed')==='true')return flipCard(i)
 liftCard(button)
 cue('brush')
}
function liftCard(button){
 const past=button.parentElement.querySelector('[aria-pressed="true"]')
 past?.setAttribute('aria-pressed','false')
 button.setAttribute('aria-pressed','true')
 const row=button.parentElement
 row.querySelectorAll('.makeRoom').forEach(b=>b.classList.remove('makeRoom'))
 for(const other of [button.previousElementSibling,button.nextElementSibling]){
  if(!other||other.offsetTop!==button.offsetTop)continue
  other.classList.add('makeRoom')
  other.style.setProperty('--nudge',other.offsetLeft<button.offsetLeft?'-3%':'3%')
 }
}
function flipCard(i,manualValue){
 const p=g.pendingCard
 if(g.stage!=='draw'||p?.value!==undefined||cardsMoving())return
 if(manualValue===undefined){
 // An untouched spread has no saved order until the first draw or shuffle.
 const pile=p?.pile||shuffledCards()
 if(!Number.isInteger(i)||i<0||i>=pile.length)return
 g.pendingCard={pile,index:i,value:pile[i]}
 }else{
 if(!remainingCards().includes(manualValue))return
 g.pendingCard={index:0,value:manualValue,manual:true}
 }
 cue('flip');if(g.pendingCard.value)cue('switch',.22)
 save();render()
}
function confirmCard(){
 const p=g.pendingCard
 if(g.stage!=='draw'||typeof p?.value!=='boolean'||!remainingCards().includes(p.value))return
 checkpoint();g.deck[g.afterRound.r-1]=p.value;advanceBoundary()
}
let largeDrawFor=null
function enlargeDraw(button){
 const panel=button.closest('.drawPanel')
 if(panel.parentElement.matches('dialog')){panel.parentElement.close();return}
 const d=document.createElement('dialog')
 d.className='drawViewer'
 d.setAttribute('aria-label','兰斯洛特抽牌')
 largeDrawFor=g.afterRound
 panel.before(d)
 d.append(panel)
 button.textContent='缩小'
 d.onclose=()=>{
  if(!d.isConnected)return
  largeDrawFor=null
  button.textContent='全屏放大'
  d.replaceWith(panel)
  button.focus({preventScroll:true})
 }
 d.onclick=e=>{if(e.target===d)d.close()}
 d.showModal()
}
function drawUI(){
 if(largeDrawFor&&largeDrawFor===g.afterRound)queueMicrotask(()=>{
  const button=document.querySelector('.drawPanel .expandDraw')
  if(button&&!button.closest('dialog'))enlargeDraw(button)
 })
 const p=g.pendingCard||{},remaining=remainingCards(),n=remaining.length
 const head='<div class="rite drawPanel"><small>'+roundTitle(g.afterRound.r)+' · 任务结束</small><h2>'+emblem('shift')+' 兰斯洛特 <button type="button" class="expandDraw" onclick="enlargeDraw(this)">全屏放大</button></h2>'
 const open=typeof p.value==='boolean'
 // Manual results and older saved reveals have no recorded pile.
 const full=!open||Array.isArray(p.pile)
 const count=full?n:1
 const cards=Array.from({length:count},(_,i)=>{
 const chosen=open&&(!full||i===p.index)
 const value=full?p.pile?.[i]:p.value
 const title='第'+(i+1)+'张'+(open?(chosen?' · 已选':'')+(value?' · 阵营互换':' · 空白'):'')
 return '<button aria-label="'+title+'" class="dealSlot '+(chosen?'turned':open?'revealed':'')+'" style="--i:'+i+';--offset:'+(((count-1)/2-i)*102)+'%" '+(open?'disabled':'aria-pressed="false"')+' onclick="liftOrFlip(this,'+i+')"><span class="cardArt back"></span>'+(open?'<span class="cardArt front '+(value?'swap':'empty')+'"></span>':'')+'</button>'
 }).join('')
 const deal='<div class="deal '+(full?'spread ':'')+(open?'opened'+(p.value?' swapped':''):'shuffling')+'" onpointerdown="beginCardSweep(event,this)">'+cards+'</div>'
 if(open)return head+deal+'<h3>'+(full?'第 '+(p.index+1)+' 张 · ':'')+(p.value?'阵营互换':'空白 · 阵营不变')+'</h3>'+cta('确认结果','confirmCard()')+(p.manual?btn('重新录入','delete g.pendingCard;save();render()'):'')+'</div>'
 const shuffle='<div class="dealActions"><span>点一下抽出，再点翻面<small>剩余 '+n+' 张 · 空白 '+remaining.filter(v=>!v).length+' · 互换 '+remaining.filter(Boolean).length+'</small></span><button onclick="spreadCards()">'+icon('shuffle')+(p.pile?' 再洗一次':' 洗牌')+'</button></div>'
 const manual='<h3>手动录入实体牌</h3><div class="pills">'+[false,true].map(v=>'<button '+(remaining.includes(v)?'':'disabled')+' onclick="flipCard(0,'+v+')"><span class="cardArt '+(v?'swap':'empty')+'"></span>'+(v?'阵营互换':'空白')+'</button>').join('')+'</div>'
 return head+deal+shuffle+manual+'</div>'
}
function assassinUI(){
 const i=g.victim
 const candidate=n=>seatFace(n)+esc(g.names[n-1])
 return '<div class="rite finale"><div class="assassinPortrait"></div><div class="killTitle"><small>三次任务成功 · 最终判定</small><h2>刺杀梅林</h2><div id="assassinTime">'+clockText(Math.floor((Date.now()-g.killStart)/1000))+'</div></div><p>选择刺客指认的玩家</p><div class="pills candidates">'+seats().map(n=>btn(candidate(n),"setOne('victim',"+n+")",i===n)).join('')+'</div>'+(i?'<h3>目标　'+candidate(i)+'</h3><div class="pills">'+btn('命中梅林 · 邪恶方胜','kill(g.victim,true)')+btn('未命中 · 正义方胜','kill(g.victim,false)')+'</div>':'')+'</div>'
}
function reelCaptain(){
 const box=document.querySelector('.captainChoice')
 if(!box||!box.animate)return
 const track=document.createElement('span');track.className='reel'
 const order=Array.from({length:16},(_,j)=>(g.l+g.names.length*4-16+j)%g.names.length+1)
 for(const i of order){
 const frame=document.createElement('span');frame.innerHTML=captainBadge(i)+'<span class="captainText"><b>'+esc(g.names[i-1])+'</b><small>手动选择　⌄</small></span>'
 track.append(frame)
 }
 box.replaceChildren(track)
 track.animate([{transform:'translateY(0)'},{transform:'translateY(-1500%)'}],{duration:1500,easing:'cubic-bezier(.12,.54,.17,1)',fill:'forwards'}).onfinish=()=>box.replaceChildren(...track.lastElementChild.children)
}


function beginCardSweep(e,row){
 if(!e.isPrimary||e.button!==0||!row.matches('.shuffling')||cardsMoving())return
 const id=e.pointerId,x=e.clientX,y=e.clientY
 let last=row.querySelector('[aria-pressed="true"]'),time=-Infinity,moved=false
 try{if(localStorage.teamSound!=='0')nvmEnsure()}catch{}
 function move(p){
  if(p.pointerId!==id||!row.isConnected)return
  if(!moved&&Math.hypot(p.clientX-x,p.clientY-y)<9)return
  moved=true
  const next=document.elementFromPoint(p.clientX,p.clientY)?.closest('.dealSlot')
  if(!next||!row.contains(next)||next===last)return
  last=next;liftCard(next)
  const now=performance.now()
  if(now-time>=48){cue('brush');time=now}
 }
 function done(p){
  if(p.pointerId!==id)return
  window.removeEventListener('pointermove',move)
  window.removeEventListener('pointerup',done)
  window.removeEventListener('pointercancel',done)
  if(moved&&p.type==='pointerup'){
   const block=click=>{if(click.detail){click.preventDefault();click.stopPropagation()}}
   row.addEventListener('click',block,true)
   const clear=()=>row.removeEventListener('click',block,true)
   row.addEventListener('pointerdown',clear,{once:true})
   setTimeout(clear,400)
  }
 }
 window.addEventListener('pointermove',move)
 window.addEventListener('pointerup',done)
 window.addEventListener('pointercancel',done)
}

function animateDeck(){
 const row=document.querySelector('.drawPanel .shuffling')
 if(!row)return
 cue('shuffle')
 if(matchMedia('(prefers-reduced-motion:reduce)').matches||!row.animate)return
 row.dataset.dealing='1'
 const box=row.getBoundingClientRect()
 const animations=[...row.children].map((card,i)=>{
  const b=card.getBoundingClientRect(),sign=i%2?1:-1
  const x=box.left+box.width/2-b.left-b.width/2,y=box.top+box.height/2-b.top-b.height/2
  const stack=(dx,angle)=>'translate('+(x+dx)+'px,'+(y-i*.75)+'px) rotate('+angle+'deg) scale(.94)'
  const pile=stack(0,sign*2)
  return card.animate([
   {transform:'none',offset:0},
   {transform:pile,offset:.19},
   {transform:stack(sign*b.width*.48,sign*9),offset:.32},
   {transform:pile,offset:.43},
   {transform:stack(-sign*b.width*.36,-sign*6),offset:.54},
   {transform:pile,offset:.62+i*.028},
   {transform:'none',offset:.82+i*.028},
   {transform:'none',offset:1}
  ],{duration:1100,easing:'ease-in-out'}).finished
 })
 Promise.allSettled(animations).then(()=>delete row.dataset.dealing)
}
