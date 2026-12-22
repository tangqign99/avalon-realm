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
 if(g.stage==='kill')g.killStart=Date.now()
 largeDrawFor=null;delete g.afterRound;delete g.pendingCard;delete g.lakeChoice
 refresh()
}
function lakeSeats(){return seats().filter(i=>i!==g.lady&&!g.checks.some(c=>c.from===i))}
function ladyUI(){
 return '<div class="rite"><small>'+roundTitle(g.afterRound?.r||g.r-1)+' · 任务结束</small><img class="lakeHero" src="media/lake.webp" alt=""><h2>湖中女神</h2><p>'+person(g.lady)+'　查验并传给</p><div class="pills">'+lakeSeats().map(i=>btn(person(i),"setOne('lakeChoice',"+i+")",i===g.lakeChoice)).join('')+'</div><p>下一轮发言时记录公开声明</p>'+(g.lakeChoice?cta('已验人 · 确认传递','transferLake()'):'')+'</div>'
}
function transferLake(){
 if(g.stage!=='lady'||!lakeSeats().includes(g.lakeChoice))return
 checkpoint()
 g.checks.push({r:g.afterRound?.r||g.r-1,from:g.lady,to:g.lakeChoice,claim:0,note:''})
 g.lady=g.lakeChoice;delete g.lakeChoice;advanceBoundary()
}
function remainingCards(){
 const count=g.deck.filter(Boolean).length
 return [...Array(2-count).fill(true),...Array(5-g.deck.filter(v=>v===false).length).fill(false)]
}
function cardsMoving(){return document.querySelector('.deal.shuffling .dealSlot:last-child')?.getAnimations?.().some(a=>a.playState==='running')}
function spreadCards(){
 if(g.stage!=='draw'||g.pendingCard?.value!==undefined||(g.pendingCard&&(!g.pendingCard.pile||cardsMoving())))return
 const a=remainingCards()
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 g.pendingCard={pile:a};save();render()
}
function flipCard(i,manualValue){
 const p=g.pendingCard
 if(g.stage!=='draw'||p?.value!==undefined)return
 if(p?.pile){
 if(cardsMoving())return
 if(!Number.isInteger(i)||i<0||i>=p.pile.length)return
 g.pendingCard={pile:p.pile,index:i,value:p.pile[i]}
 }else{
 if(!remainingCards().includes(manualValue))return
 g.pendingCard={index:0,value:manualValue,manual:true}
 }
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
 const p=g.pendingCard,remaining=remainingCards(),n=remaining.length
 const head='<div class="rite drawPanel"><small>'+roundTitle(g.afterRound.r)+' · 任务结束</small><h2>'+emblem('shift')+' 兰斯洛特 <button type="button" class="expandDraw" onclick="enlargeDraw(this)">全屏放大</button></h2>'
 if(!p)return head+'<div class="cardArt back"></div><p>剩余 '+n+' 张　·　空白 '+remaining.filter(v=>!v).length+'　互换 '+remaining.filter(Boolean).length+'</p>'+cta('洗牌并抽卡','spreadCards()')+'<h3>手动录入实体牌</h3><div class="pills">'+[false,true].map(v=>'<button '+(remaining.includes(v)?'':'disabled')+' onclick="flipCard(0,'+v+')"><span class="cardArt '+(v?'swap':'empty')+'"></span>'+(v?'阵营互换':'空白')+'</button>').join('')+'</div></div>'
 const open=typeof p.value==='boolean'
 // Manual results and older saved reveals have no recorded pile.
 const full=Array.isArray(p.pile)
 const count=full?p.pile.length:1
 const cards=Array.from({length:count},(_,i)=>{
 const chosen=open&&(!full||i===p.index)
 const value=full?p.pile[i]:p.value
 const title='第'+(i+1)+'张'+(open?(chosen?' · 已选':'')+(value?' · 阵营互换':' · 空白'):'')
 return '<button aria-label="'+title+'" class="dealSlot '+(chosen?'turned':open?'revealed':'')+'" style="--i:'+i+';--offset:'+(((count-1)/2-i)*102)+'%" '+(open?'disabled':'')+' onclick="flipCard('+i+')"><span class="cardArt back"></span>'+(open?'<span class="cardArt front '+(value?'swap':'empty')+'"></span>':'')+'</button>'
 }).join('')
 return head+'<div class="deal '+(full?'spread ':'')+(open?'opened':'shuffling')+'">'+cards+'</div>'+(open?'<h3>'+(full?'第 '+(p.index+1)+' 张 · ':'')+(p.value?'阵营互换':'空白 · 阵营不变')+'</h3>'+cta('确认结果','confirmCard()')+(p.manual?btn('重新录入','delete g.pendingCard;save();render()'):''):'<div class="dealActions"><button onclick="spreadCards()">'+icon('shuffle')+' 再洗一次</button></div>')+'</div>'
}
function assassinUI(){
 const i=g.victim
 return '<div class="rite finale"><div class="assassinPortrait"></div><div class="killTitle"><small>三次任务成功 · 最终判定</small><h2>刺杀梅林</h2><div id="assassinTime">'+clockText(Math.floor((Date.now()-g.killStart)/1000))+'</div></div><p>选择刺客指认的玩家</p><div class="pills">'+seats().map(n=>btn(person(n),"setOne('victim',"+n+")",i===n)).join('')+'</div>'+(i?'<h3>目标　'+person(i)+'</h3><div class="pills">'+btn('命中梅林 · 邪恶方胜','kill(g.victim,true)')+btn('未命中 · 正义方胜','kill(g.victim,false)')+'</div>':'')+'</div>'
}
function reelCaptain(){
 const box=document.querySelector('.captainChoice')
 if(!box||!box.animate)return
 const track=document.createElement('span');track.className='reel'
 const order=Array.from({length:16},(_,j)=>(g.l+g.names.length*4-16+j)%g.names.length+1)
 for(const i of order){
 const frame=document.createElement('span');frame.innerHTML='<span class="seal">'+icon('crown')+i+'</span><span class="captainText"><b>'+esc(g.names[i-1])+'</b><small>手动选择　⌄</small></span>'
 track.append(frame)
 }
 box.replaceChildren(track)
 track.animate([{transform:'translateY(0)'},{transform:'translateY(-1500%)'}],{duration:1500,easing:'cubic-bezier(.12,.54,.17,1)',fill:'forwards'}).onfinish=()=>box.replaceChildren(...track.lastElementChild.children)
}

