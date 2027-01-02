// The invitation only names the room. Each browser keeps a separate seat credential.
const HandLink=(()=>{
 const origin='https://nzbpopxrxniixnhnqktw.supabase.co'
 const apikey='sb_publishable_d63FdIEU3JPG_3wIbrBD_A_g7NSroZw'
 const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
 let offset=0
 const now=()=>Date.now()+offset
 const missionCards=a=>'<div class="deskCards">'+a.team.map((_,k)=>'<span class="cupFace'+(k<a.f?' broken':'')+'" role="img" aria-label="'+(k<a.f?'任务失败':'任务成功')+'"></span>').join('')+'</div>'
 const remaining=g=>Math.max(0,Math.ceil((g.deadline-now())/1000))
 const duration=left=>[Math.floor(left/60),left%60].map(n=>String(n).padStart(2,'0')).join(':')
 function tick(g,el){
  if(!el||!g?.deadline)return
  const left=remaining(g)
  const text=left?duration(left):g.auto?'切换中…':'已超时 · 等待操作'
  if(el.textContent!==text)el.textContent=text
  el.classList.toggle('urgent',left<=10)
 }
 function pairInbox(g){
  return (g.seatRequests||[]).filter(p=>p.expires>now()).map(({seat})=>{
   const name=String(g.names[seat-1]).replaceAll('&','&amp;').replaceAll('<','&lt;')
   return '<div class="pairNotice" data-request-seat="'+seat+'"><b>'+seat+' 号 '+name+' · 回座申请</b>'+
    '<p>请核对本人。允许后，原页面将失效。</p><div><button type="button" data-reply="declinePair">拒绝</button>'+
    '<button type="button" class="primary" data-reply="rebind">允许回座</button></div></div>'
  }).join('')
 }
 function spread(g,person){
  const d=g.draw,open=g.stage==='flip',mine=!open&&g.seat===d.seat
  const cards=Array.from({length:d.count},(_,n)=>{
   const chosen=(open?d.index:d.lift)===n
   const face=open?(d.faces[n]?'swap':'empty'):'back'
   const title='第 '+(n+1)+' 张'+(open?(d.faces[n]?' · 互换':' · 空白'):chosen?' · 再点翻面':'')
   return '<button type="button" class="'+(chosen?'raised':'')+'" style="--n:'+n+'" aria-label="'+title+'" aria-pressed="'+chosen+'" '+(mine?'data-pick="'+n+'"':'disabled')+'><i class="cardArt '+face+'"></i></button>'
  }).join('')
  const swaps=2-g.deck.filter(Boolean).length
  const tip=open?(d.automatic?'超时自动抽牌':person(d.seat)+' 翻开第 '+(d.index+1)+' 张')+' · '+(d.faces[d.index]?'阵营互换':'阵营不变'):
   mine?(d.lift<0?'点一下抽出，再点同一张翻面':'再点第 '+(d.lift+1)+' 张翻面，或选其他牌'):'请被验者 '+person(d.seat)+' 在手机翻牌'
  return '<div class="handSpread"><b>'+tip+'</b><div class="fanRow '+(open?'turnedOver':d.lift<0?'redeal':'')+'">'+cards+'</div>'+
   (open?'':'<small>剩余 '+d.count+' 张 · 空白 '+(d.count-swaps)+' · 互换 '+swaps+' · 超时自动抽牌</small>')+
   (mine?'<button type="button" data-pick="-1">'+(d.shuffle?'再洗一次':'洗牌')+'</button>':'')+'</div>'
 }
 function forceLabel(g){
  if(g.paused||g.playMode!=='table')return ''
  if(g.stage==='night')return '强制开始组队'
  if(g.stage==='talk')return g.timing===2?'结束整轮发言':'结束发言'
  return ''
 }
 function forceButton(g){
  return g.management&&forceLabel(g)?'<button data-host-action="forceNext" class="primary">'+forceLabel(g)+'</button>':''
 }
 function manageBar(g){
  if(!g.management)return ''
  return '<div class="managerTools"><button data-host-action="undo" '+(g.management.back?'':'disabled')+'>撤销上一步</button><button data-host-action="extend">＋30 秒</button>'+
   (g.paused?'':'<button data-host-action="remind">提醒全桌</button>')+
   forceButton(g)+'</div>'
 }
 function confirmForce(g,link){
  const tip=g.stage==='night'?'立即结束夜间，未确认的玩家按超时处理。'+(g.neutral.length?'混子未选择时将随机跟随。':''):
   (g.timing===2?'跳过本轮剩余发言，进入队长重选。':'立即进入投票。')+'未表态的声明按不发言处理。'
  confirmManagement(g,link,forceLabel(g),tip,'确认继续','forceNext')
 }
 function confirmUndo(g,link){
  const {back,speaker}=g.management
  const tip={night:'重看原有身份和视野，不重新发牌',team:'队长重新调整组队名单',talk:speaker?speaker+' 号重新发言':'回到圆桌发言',vote:'原票作废，全员重新投票',tally:'回到公开票型，清空本次任务出牌',quest:'本次出牌作废，出征队员全部重新出牌',bladeClaim:'重看原牌，不可更换翻牌对象',result:'重看同一任务结果，不能改牌',lakeClaim:'重看同一次查验，不可换人',flip:'重看同一张反转牌，不重新抽牌'}[back]
  confirmManagement(g,link,'撤销上一步',tip+'。撤销后全桌暂停，核对后再继续。','确认撤销','undo')
 }
 function confirmManagement(g,link,title,tip,label,action){
  const {revision}=g.management,step=g.step
  const d=document.createElement('dialog')
  d.className='deskUndo'
  d.dataset.key=g.step+'-'+revision
  d.innerHTML='<h3>'+title+'？</h3><p>'+tip+'</p><button autofocus>取消</button> <button class="primary">'+label+'</button>'
  d.onclose=()=>d.remove()
  d.querySelector('button').onclick=()=>d.close()
  d.lastElementChild.onclick=()=>{d.close();link.call(action,{step,revision})}
  document.body.append(d);d.showModal()
 }
 function pausePanel(g,stage,manager){
  if(g.speechClaims)stage=({lakeClaim:'查看查验结果',bladeClaim:'查看原牌'})[g.stage]||stage
  const n=g.paused.rebound
  return '<div class="roomPause"><h2>对局已暂停</h2><b>'+stage+' · 剩余 '+duration(Math.ceil(g.paused.left/1000))+'</b>'+
   (g.paused.rewound?'<p>已撤销，继续后从本环节重新开始。</p>':'<p>手牌已盖住，已提交的操作会保留。</p>')+pairInbox(g)+
   (manager?(n?'<p class="paired">'+n+' 号已换绑，原页面已失效</p>':'')+
    '<details class="pairBox"><summary>更换手机或浏览器</summary><p>请玩家用新设备打开房间，点自己的座位号。收到申请后，在这里核对本人并允许回座。</p></details>'+
    manageBar(g)+'<button class="primary" id="resumeRoom">继续对局</button>':'<p>等待'+(g.playMode==='online'?'房主':'公共圆桌')+'继续对局</p>')+'</div>'
 }
 let expiryTimer
 function wirePair(g,link){
  const step=g.step,resume=document.getElementById('resumeRoom')
  const modal=document.querySelector('dialog.deskUndo')
  if(modal&&modal.dataset.key!==step+'-'+g.management?.revision)modal.close()
  for(const b of document.querySelectorAll('[data-host-action]'))b.onclick=()=>{
   const action=b.dataset.hostAction
   if(action==='undo')confirmUndo(g,link)
   else if(action==='forceNext')confirmForce(g,link)
   else link.call(action,{step})
  }
  for(const b of document.querySelectorAll('[data-pick]'))b.onclick=()=>{
   const value=Number(b.dataset.pick)
   link.call(value<0?'shuffle':g.draw.lift===value?'turn':'lift',{step,value,shuffle:g.draw.shuffle})
  }
  document.getElementById('hostNote')?.remove()
  const ms=g.notice?.at+6000-now()
  if(ms>0){
   const note=document.createElement('div')
   note.id='hostNote';note.role='status'
   note.textContent=g.notice.type==='extend'?'本环节已加时 30 秒':'全桌提醒 · 请查看当前环节'
   document.body.append(note);setTimeout(()=>note.remove(),ms)
  }
  if(resume)resume.onclick=()=>link.call('resume',{step})
  clearTimeout(expiryTimer)
  function expire(){
   let next=Infinity
   for(const row of document.querySelectorAll('[data-request-seat]')){
    const p=g.seatRequests.find(p=>p.seat===Number(row.dataset.requestSeat))
    if(!p||p.expires<=now()){row.remove();continue}
    next=Math.min(next,p.expires)
   }
   if(Number.isFinite(next))expiryTimer=setTimeout(expire,Math.max(100,next-now()))
  }
  expire()
  for(const button of document.querySelectorAll('[data-request-seat] [data-reply]')){
   const value=Number(button.closest('[data-request-seat]').dataset.requestSeat)
   const {requestId}=g.seatRequests.find(p=>p.seat===value)
   button.onclick=()=>{
    const action=button.dataset.reply
    if(action==='rebind'&&!window.confirm('确认将 '+value+' 号 '+g.names[value-1]+' 的手牌转给申请回座的新页面？'))return
    link.call(action,{step,value,requestId})
   }
  }
 }
 async function request(body,c=new AbortController()){
  const start=Date.now()
  const timer=setTimeout(()=>c.abort(),12500)
  try{
   const res=await fetch(origin+'/functions/v1/ar-hand',{method:'POST',body:JSON.stringify(body),signal:c.signal,cache:'no-store',
    headers:{'Content-Type':'application/json',apikey},referrerPolicy:'no-referrer'})
   const r=await res.json()
   if(!res.ok||r.error)throw Object.assign(Error(r.error||'房间服务暂不可用'),{closed:r.closed,known:!!r.error})
   if(r.serverTime)offset=r.serverTime-Date.now()+Math.min(350,(Date.now()-start)/2)
   return r
  }catch(e){
   if(e.known)throw e
   throw Error('网络未连通，正在恢复进度')
  }finally{clearTimeout(timer)}
 }
 function connect(id,token,receive,status){
  let ver=0,timer,fail=0,busy=false,reading=null,ended=false,game,refresh=false
  let socket,heartbeat,retry,connected=false,seq=0,pong=0,attempt=0
  const listeners=new AbortController()
  function disconnect(){
   clearTimeout(retry);clearInterval(heartbeat);connected=false
   if(socket){socket.onclose=null;socket.close();socket=null}
  }
  function stop(){
   ended=true;clearTimeout(timer);listeners.abort();disconnect();reading?.abort()
  }
  function watch(){
   if(ended||document.hidden||navigator.onLine===false||socket||!window.WebSocket)return
   const topic='realtime:hand-'+id
   try{socket=new WebSocket(origin.replace('https:', 'wss:')+'/realtime/v1/websocket?apikey='+apikey+'&vsn=1.0.0')}
   catch{return}
   const ws=socket
   const push=(topic,event,payload)=>ws.send(JSON.stringify({topic,event,payload,ref:String(++seq)}))
   ws.onopen=()=>{
    if(socket!==ws)return
    push(topic,'phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[]}})
    pong=Date.now()
    heartbeat=setInterval(()=>{
     if(ws.readyState!==1||Date.now()-pong>45000)return ws.close()
     push('phoenix','heartbeat',{})
    },20000)
   }
   ws.onmessage=e=>{
    if(socket!==ws)return
    let m
    try{m=JSON.parse(e.data)}catch{return}
    pong=Date.now()
    if(m.topic!==topic)return
    if(m.event==='phx_reply'&&m.payload?.status==='ok'){
     connected=true;attempt=0;sync()
    }else if(m.event==='broadcast'&&m.payload?.event==='refresh'&&m.payload.payload?.version>ver){
     if(busy||reading)refresh=true
     else{clearTimeout(timer);timer=setTimeout(sync,65)}
    }else if(['phx_error','phx_close'].includes(m.event))ws.close()
   }
   ws.onclose=()=>{
    if(socket!==ws)return
    socket=null;connected=false;clearInterval(heartbeat);later()
    if(!ended&&!document.hidden)retry=setTimeout(watch,Math.min(30000,1200*2**attempt++))
   }
  }
  function later(){
   clearTimeout(timer)
   if(ended||document.hidden||reading||busy||navigator.onLine===false)return
   const fast=['team','lobby'].includes(game?.stage)
   let ms=connected?(fast?3200:8000):(fast?850:1700)
   if(game?.auto)ms=Math.min(ms,Math.max(220,game.deadline-now()+100+Math.random()*260))
   if(refresh){ms=90;refresh=false}
   if(fail)ms=Math.min(15000,1200*2**fail)
   timer=setTimeout(sync,ms)
  }
  async function call(action='sync',args={}){
   const poll=action==='sync'
   if(ended||busy||poll&&reading)return false
   if(poll)reading=new AbortController()
   else{busy=true;status(action==='draft'?'同步中…':'提交中…')}
   clearTimeout(timer)
   try{
    const r=await request({id,token,action,...args,version:ver},poll?reading:undefined)
    if(ended)return false
    fail=0
    if(r.game&&r.version>ver){
     game=r.game
     receive(game);ver=r.version
     if(game.stage==='done'||game.revoked||game.ended)stop()
    }
    if(r.expired){status('已超时，本次操作未提交',false,false);return false}
    if(!poll||!busy)status('',false,false)
    return true
   }catch(e){
    if(ended)return false
    if(e.closed)stop()
    if(poll)fail++
    status(e.message,!!e.closed,!e.known||poll?true:undefined)
    if(!poll&&!e.closed)refresh=true
    return false
   }finally{
    if(poll)reading=null
    else busy=false
    later()
   }
  }
  function sync(){
   if(document.hidden||navigator.onLine===false){disconnect();return}
   watch();call()
  }
  function restore(){
   fail=0
   if(reading||busy)refresh=true
   sync()
  }
  function offline(){
   clearTimeout(timer);disconnect();reading?.abort()
   status('网络已断开，恢复后自动同步',false,true)
  }
  for(const event of ['online','pageshow','visibilitychange'])(event==='visibilitychange'?document:window).addEventListener(event,restore,{signal:listeners.signal})
  window.addEventListener('offline',offline,{signal:listeners.signal})
  window.addEventListener('pagehide',disconnect,{signal:listeners.signal})
  if(navigator.onLine===false)offline()
  return {sync,call,stop}
 }
 function audioChannel(channel,receive,status){
  const topic='realtime:voice-'+channel
  const ws=new WebSocket(origin.replace('https:','wss:')+'/realtime/v1/websocket?apikey='+apikey+'&vsn=1.0.0')
  let seq=0,ready=false,last=Date.now()
  function push(topic,event,payload){
   if(ws.readyState===1)ws.send(JSON.stringify({topic,event,payload,ref:String(++seq)}))
  }
  const pulse=setInterval(()=>{
   if(Date.now()-last>30000)return ws.close()
   push('phoenix','heartbeat',{})
  },12000)
  ws.onopen=()=>push(topic,'phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[]}})
  ws.onmessage=e=>{
   let m
   try{m=JSON.parse(e.data)}catch{return}
   last=Date.now()
   if(m.topic!==topic)return
   if(m.event==='phx_reply'&&m.payload?.status==='ok'){ready=true;status(true)}
   else if(m.event==='broadcast'&&m.payload?.event==='voice')receive(m.payload.payload?.data)
   else if(['phx_close','phx_error','phx_reply'].includes(m.event))ws.close()
  }
  ws.onclose=()=>{clearInterval(pulse);status(false)}
  return {
   send(data){
    if(ready&&ws.bufferedAmount<24000)push(topic,'broadcast',{type:'broadcast',event:'voice',payload:{data}})
   },
   close(){clearInterval(pulse);ws.onclose=ws.onmessage=ws.onopen=null;ws.close()}
  }
 }
 return {audioChannel,key,request,connect,tick,now,pairInbox,pausePanel,wirePair,missionCards,manageBar,spread}
})()
