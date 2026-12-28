window.Portraits=(()=>{
 const names='阿弟 菜头 淏文 黄桃 鹭文 小洪 小黄 小李 小吴 小小 小小黄 延平 杨洛 振宁'.split(' ')
 let ids={}
 try{ids=JSON.parse(localStorage.realmPortraits||'{}')||{}}catch{}
 function spectator(name,seat){
  const index=names.indexOf(name)
  return index<0?css({avatar:seat%16}):'background-image:url(media/players/'+index+'.jpg)'
 }
 function bind(players){
  let changed=false
  names.forEach((n,k)=>{
   if(ids[k]&&players.some(p=>p.player_id===ids[k].id))return
   const hits=players.filter(p=>!p.merged_into&&p.name.trim()===n)
   if(hits.length!==1||Object.values(ids).some(v=>v.id===hits[0].player_id))return
   ids[k]={id:hits[0].player_id,base:hits[0].avatar};changed=true
  })
  if(changed)localStorage.realmPortraits=JSON.stringify(ids)
 }
 function css(p){
  if(typeof p.photo==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p.photo))return 'background-image:url('+p.photo+');background-size:cover;background-position:center'
  const k=names.findIndex((_,i)=>ids[i]?.id===p.player_id&&p.player_id&&ids[i].base===p.avatar)
  if(k>=0)return 'background-image:url(media/players/'+k+'.jpg);background-size:cover;background-position:center'
  const a=Number(p.avatar)||0
  return 'background-image:url(Player-Intelligence/atlas.jpg);background-size:400% 400%;background-position:'+a%4*100/3+'% '+Math.floor(a/4)*100/3+'%'
 }
 function settings(){
  return '<details class="versionNews"><summary>'+icon('compassRose')+'圆桌视角</summary><div class="anglePrefs viewPrefs">'+
   '<div class="direction" role="group" aria-label="座位排列方向">'+['↻ 顺时针','↺ 逆时针'].map((label,i)=>'<button type="button" aria-pressed="'+(i===Number(localStorage.angle_mirror==='1'))+'" onclick="Portraits.pref(&quot;mirror&quot;,'+!!i+')">'+label+'</button>').join('')+'</div>'+
   '<button type="button" class="resetAngle" onclick="Portraits.pref(\'reset\')">'+icon('undo')+'恢复默认朝向</button>'+
   '<div class="prefToggles"><label>锁定旋转<input type="checkbox" role="switch" '+(localStorage.angle_lock==='1'?'checked':'')+' onchange="Portraits.pref(&quot;lock&quot;,this.checked)"></label>'+
   (navigator.vibrate?'<label>选人震动<input type="checkbox" role="switch" '+(localStorage.teamBuzz==='0'?'':'checked')+' onchange="localStorage.teamBuzz=+this.checked"></label>':'')+
   '<label>圆桌动效<input type="checkbox" role="switch" '+(localStorage.tableMotion==='0'?'':'checked')+' onchange="setTableMotion(this.checked)"></label>'+
   '</div></div></details>'+cueSettings()
 }
 function pref(k,on){
  if(k==='reset')localStorage.removeItem('tableView')
  else localStorage['angle_'+k]=on?'1':'0'
  document.querySelectorAll('.direction button').forEach((b,i)=>b.setAttribute('aria-pressed',i%2===Number(localStorage.angle_mirror==='1')))
  if(g&&page==='play')board(g)
 }
 let lastBoard
 function board(game){
  const controls=document.querySelector('#ui .inGame .controls')
  if(controls)controls.onpointerdown=e=>{
   const face=e.target.closest('[data-face]')
   if(face)sweepSeats(e,game,+face.dataset.face,false)
  }
  const el=document.querySelector('.controls .board')
  if(!el)return
  const players=db.registry.players
  bind(players)
  const seats=[...el.querySelectorAll('button.seat')],n=seats.length
  const dir=localStorage.angle_mirror==='1'?-1:1,step=360/n*dir
  const saved=JSON.parse(localStorage.tableView||'{}'),key=game.game_id||game.date
  let bottom=saved.key===key&&Number.isInteger(saved.bottom)?saved.bottom:Math.max(0,game.names.indexOf('阿弟'))
  const selecting=['team','revise','adjust'].includes(game.stage)&&!el.classList.contains('voting')
  el.classList.toggle('choosing',selecting)
  if(selecting){
   const ready=game.team.length===size()
   el.classList.toggle('rosterReady',ready)
   el.style.setProperty('--filled',game.team.length/size())
   const label=el.querySelector('.core small')
   label.setAttribute('aria-live','polite')
   if(ready)label.textContent='队伍就绪'
  }
  const prev=selecting&&lastBoard?.key===key&&lastBoard.stage===game.stage?lastBoard.team:null
  lastBoard={key,stage:game.stage,team:game.team.slice()}
  const animate=prev&&tableMotionOn()
  if(animate&&prev.length!==game.team.length){
   el.querySelector('.core b')?.animate([{transform:'scale(.85)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:230})
  }
  seats.forEach((s,j)=>{
   const p=players.find(v=>v.player_id===game.player_ids?.[j])||{avatar:j}
   let pic=s.querySelector('.portrait')
   if(!pic){pic=document.createElement('i');pic.className='portrait';s.prepend(pic)}
   pic.style.cssText=css(p)
   const voting=el.classList.contains('voting'),on=s.classList.contains('on')
   if(animate&&prev.includes(j+1)!==on){
    s.animate([{transform:'translate(-50%,-50%) scale('+(on ? .82:1.18)+')'},{transform:'translate(-50%,-50%) scale('+(on?1.06:.96)+')'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:240,easing:'ease-out'})
    if(on)goldTrace(s)
   }
   if(voting)s.querySelector('.voteSign').textContent=on?'×':'✓'
   s.setAttribute('aria-pressed',voting?!on:on)
   s.title=voting?(on?'反对 · 点击改为赞成':'赞成 · 点击改为反对'):(on?'取消出征':'选择出征')
   if(['award','reaward'].includes(game.stage)){
    s.disabled=!canHold(j+1)
    s.title=s.disabled?'不可持剑':on?'已持剑':'选择持剑者'
   }
   s.title+=' · 长按查看个人轨迹'
   s.setAttribute('aria-label',(j+1)+'号 '+game.names[j]+(game.l===j+1?' 队长':'')+' '+s.title)
   s.dataset.roundSeat=j+1
   s.oncontextmenu=e=>e.preventDefault()
   s.onkeydown=e=>{if(e.key.toLowerCase()==='t'&&!e.repeat){e.preventDefault();playerTrail(j+1)}}
  })
  const place=(offset=0)=>seats.forEach((s,j)=>{
   const a=((j-bottom)*step+offset)*Math.PI/180
   s.style.left=50-40*Math.sin(a)+'%'
   s.style.top=50+40*Math.cos(a)+'%'
  })
  place()
  const locked=localStorage.angle_lock==='1'
  el.classList.toggle('turnable',!locked)
  let drag
  const angle=e=>Math.atan2(e.clientY-drag.y,e.clientX-drag.x)*180/Math.PI
  el.onpointerdown=e=>{
   const start=e.target.closest('button.seat')
   if(start&&e.isPrimary&&e.button===0&&!watch){
    sweepSeats(e,game,seats.indexOf(start)+1,selecting||game.stage==='vote')
    return
   }
   if(locked||e.target.closest('button')||!e.isPrimary||e.button!==0)return
   const r=el.getBoundingClientRect()
   drag={id:e.pointerId,x:r.left+r.width/2,y:r.top+r.height/2,delta:0}
   drag.last=angle(e)
   el.setPointerCapture(e.pointerId)
   el.classList.add('turning')
  }
  el.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return
   const a=angle(e)
   drag.delta+=(a-drag.last+540)%360-180
   drag.last=a;place(drag.delta)
  }
  el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return
   bottom=((bottom-Math.round(drag.delta/step))%n+n)%n
   drag=null;el.classList.remove('turning');place()
   localStorage.tableView=JSON.stringify({key,bottom})
  }
 }
 let railX=0
 function rail(el){
  if(el.dataset.bound)return
  el.dataset.bound='1'
  el.scrollLeft=railX
  let drag,frame,block=false
  let user=false,lastX=0,lastTone=-Infinity
  function startScroll(){
   if(!user)lastX=el.scrollLeft
   user=true
   try{if(localStorage.teamSound!=='0')nvmEnsure()}catch{}
  }
  el.addEventListener('wheel',startScroll,{passive:true})
  el.addEventListener('scrollend',()=>{if(!drag&&!frame)user=false})
  el.onscroll=()=>{
   railX=el.scrollLeft
   if(!user)return
   const now=performance.now(),step=Math.max(36,(el.firstElementChild?.offsetWidth||90)*.7)
   if(Math.abs(railX-lastX)>=step&&now-lastTone>=75){
    const speed=Math.abs(railX-lastX)/Math.max(70,now-lastTone)
    lastTone=now;lastX=railX;cue('rail',0,false,Math.min(1.4,.91+speed*.22))
   }
  }
  el.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return
   cancelAnimationFrame(frame);frame=0;block=false;startScroll()
   if(e.pointerType==='touch')return
   drag={id:e.pointerId,start:e.clientX,last:e.clientX,left:el.scrollLeft,time:performance.now(),v:0}
  }
  el.onpointermove=e=>{
   if(e.pointerId!==drag?.id)return
   const dx=e.clientX-drag.start
   if(!block&&Math.abs(dx)<5)return
   if(!block){block=true;el.setPointerCapture(e.pointerId);el.classList.add('dragging')}
   const now=performance.now()
   drag.v=(drag.last-e.clientX)/Math.max(8,now-drag.time)
   drag.last=e.clientX;drag.time=now;el.scrollLeft=drag.left-dx
  }
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
   if(e.pointerId!==drag?.id)return
   const d=drag;drag=null;el.classList.remove('dragging')
   let last=performance.now()
   if(!block||last-d.time>90||matchMedia('(prefers-reduced-motion:reduce)').matches)return
   function coast(t){
    const dt=Math.min(40,t-last);last=t
    d.v*=Math.exp(-dt/175)
    el.scrollLeft+=d.v*dt
    if(el.isConnected&&Math.abs(d.v)>.035)frame=requestAnimationFrame(coast);else{frame=0;user=false}
   }
   frame=requestAnimationFrame(coast)
  }
  el.addEventListener('click',e=>{if(block&&e.detail){e.preventDefault();e.stopPropagation()}},true)
 }
 function lobby(n){
  const p=db.registry.players.find(p=>!p.merged_into&&regLabel(p)===n)
  return '<i class="seatPhoto" style="'+(p?css(p):'')+'"></i>'
 }
 return {bind,css,settings,pref,board,rail,lobby,spectator}
})()


