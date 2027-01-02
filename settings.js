const defaultRoster=['振宁','鹭文','小小','菜头','阿弟','齐齐','延平','小吴','涛','小黄','淏文','宝强','小洪']
const groupIds=[[0,1,2,8],[3,4,5,6,7,9],[10]]
let setupState,swapFrom=-1
function poolList(){
 if(db.registry)return activeNames()
 const freq=new Map()
 for(const h of db.history)for(const n of h.names)freq.set(n,(freq.get(n)||0)+1)
 return [...new Set([...(db.pool||defaultRoster),...freq.keys()])].filter(n=>!db.hidden?.includes(n)).sort((a,b)=>(freq.get(b)||0)-(freq.get(a)||0))
}
function defaults(n){
 return {roles:[0,1,2,3,4,...(n===7?[6]:n>=9?[5]:[]),...([8,10].includes(n)?[8,9]:[])],lady:n!==7,sword:n===8||n===10,mode:[8,10].includes(n)?1:0}
}
function fillSeats(a,n){
 let taken=new Set(a.slice(0,n).filter(Boolean))
 const free=poolList().filter(x=>!taken.has(x))
 return Array.from({length:n},(_,i)=>{
 let x=a[i]||free.shift()||'玩家'+(i+1)
 if(!a[i]){while(taken.has(x))x+='号';taken.add(x)}
 return x
 })
}
function initSettings(){
 if(setupState)return
 const old=db.lastSeats?.map(id=>{const p=registered(id);return p.archived?'':regLabel(p)})||db.names?.split(/\s+/).filter(n=>poolList().includes(n))||[],n=old.length>=6&&old.length<=10?old.length:7
 setupState={...defaults(n),people:fillSeats(old,n),first:1,timing:1,per:60,total:240}
}
function changeCount(n){
 if(!Number.isInteger(n)||n<6||n>10)return
 const s=setupState
 Object.assign(s,defaults(n),{people:fillSeats(s.people,n),first:s.first<=n?s.first:1})
 swapFrom=-1;refreshLobby()
}
function refreshLobby(){if(page==='stats'){render();return}el('setupForm').innerHTML=formHTML()}
function setSeat(i,v){setupState.people[i]=v;swapFrom=-1;refreshLobby()}
function swapSeat(i){
 if(swapFrom<0)swapFrom=i
 else{const a=setupState.people;[a[i],a[swapFrom]]=[a[swapFrom],a[i]];swapFrom=-1}
 refreshLobby()
}
function startSeatDrag(e){
 const zone=e.target.closest('.seatHandle')
 if(!zone||!e.isPrimary||e.button!==0)return
 const handle=e.target.closest('button')||zone
 const row=zone.parentElement,list=row.parentElement,rows=Array.from(list.children),from=rows.indexOf(row)
 const controller=new AbortController(),options={signal:controller.signal}
 let x=e.clientX,y=e.clientY,ghost,frame,moved=false,to=from
 const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches
 handle.setPointerCapture(e.pointerId)
 // Keep the normal number tap, but swallow the click generated after a drag.
 const suppress=event=>{
  if(event.detail){event.preventDefault();event.stopImmediatePropagation()}
 }
 function preview(index){
  if(index===to)return
  const order=rows.slice()
  order.splice(index,0,order.splice(from,1)[0])
  const before=order.map(r=>r.getBoundingClientRect().top)
  order.forEach((r,i)=>{
   r.style.order=i
   r.querySelector('.seatHandle button').textContent=i+1
  })
  if(animate)order.forEach((r,i)=>{
   if(r===row)return
   r.getAnimations().forEach(a=>a.cancel())
   const dy=before[i]-r.getBoundingClientRect().top
   if(dy)r.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],{duration:150,easing:'ease-out'})
  })
  to=index
  ghost.lastChild.textContent=(to+1)+'号 · '+setupState.people[from]
 }
 function position(){
  ghost.style.left=Math.max(4,Math.min(innerWidth-ghost.offsetWidth-4,x-20))+'px'
  ghost.style.top=(y<60?y+18:y-55)+'px'
  const rect=list.getBoundingClientRect()
  const inside=x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom
  const step=(rect.height-row.offsetHeight)/(rows.length-1)
  const slot=Math.round((y-rect.top-row.offsetHeight/2)/step)
  preview(inside?Math.max(0,Math.min(rows.length-1,slot)):from)
  row.classList.toggle('dragTarget',inside)
 }
 function scrollEdge(){
  if(!row.isConnected)return finish()
  const step=y<42?-7:y>innerHeight-42?7:0
  if(step&&moved){window.scrollBy(0,step);position()}
  frame=requestAnimationFrame(scrollEdge)
 }
 function lift(){
  clearTimeout(timer)
  if(!row.isConnected)return finish()
  ghost=document.createElement('div')
  ghost.className='lobbyDrag'
  ghost.setAttribute('aria-hidden','true')
  ghost.append(row.querySelector('.seatPhoto').cloneNode(),(from+1)+'号 · '+setupState.people[from])
  document.body.append(ghost)
  list.classList.add('dragging')
  row.classList.add('dragOrigin')
  position();scrollEdge()
 }
 const timer=setTimeout(lift,160)
 function finish(event){
  if(event?.pointerId!=null&&event.pointerId!==e.pointerId)return
  clearTimeout(timer);cancelAnimationFrame(frame);controller.abort()
  if(ghost||moved){
   handle.addEventListener('click',suppress,{capture:true,once:true})
   handle.addEventListener('pointerdown',()=>handle.removeEventListener('click',suppress,true),{once:true})
  }
  if(!ghost)return
  if(event?.type==='pointerup'){x=event.clientX;y=event.clientY;position()}
  ghost.remove()
  if(!list.isConnected)return
  if(event?.type==='pointerup'&&to!==from){
   const people=setupState.people
   people.splice(to,0,people.splice(from,1)[0])
   swapFrom=-1
  }
  refreshLobby()
 }
 handle.addEventListener('pointermove',event=>{
  if(event.pointerId!==e.pointerId)return
  x=event.clientX;y=event.clientY
  if(Math.hypot(x-e.clientX,y-e.clientY)>10)moved=true
  if(ghost)position()
  else if(Math.abs(y-e.clientY)>=7){moved=true;lift()}
 },options)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,finish,options)
 window.addEventListener('blur',finish,options)
 window.addEventListener('keydown',event=>{if(event.key==='Escape')finish()},options)
}
function roster(change){
 let a=poolList(),people=setupState.people
 change(a,people);db.pool=a;db.names=setupState.people.join(" ");save();refreshLobby()
 if(el('manager')?.open)el('directory').innerHTML=directory()
}
function newPlayer(){
 const names=read('newName').trim().split(/[\s,，]+/).filter(Boolean)
 if(!names.length||names.some(n=>poolList().includes(n))||new Set(names).size!==names.length)return tablePrompt('请输入不重复的昵称')
 db.hidden=(db.hidden||[]).filter(n=>!names.includes(n))
 roster((a,p)=>{for(const x of names){if(!a.includes(x))a.push(x);let i=p.findIndex(t=>/^玩家\d+$/.test(t));if(i>=0&&!p.includes(x))p[i]=x}})
 el('newName').value=''
}
function manageName(i,del){
 const old=poolList()[i],d=document.createElement('dialog')
 d.innerHTML='<form><h2>'+(del?'移除玩家':'修改昵称')+'</h2><p>'+esc(old)+' · 历史对局保留原名</p>'+(del?'':'<input aria-label="新昵称" required autofocus value="'+esc(old)+'">')+'<p role="alert"></p><footer><button class="on">'+(del?'确认移除':'保存昵称')+'</button><button type="button">取消</button></footer></form>'
 document.body.append(d);d.onclose=()=>d.remove();d.querySelector('[type=button]').onclick=()=>d.close()
 d.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 const x=del?'':d.querySelector('input').value.trim()
 if(!del&&x===old)return d.close()
 if(!del&&(!x||/[\s,，]/.test(x)||poolList().includes(x)||setupState.people.includes(x))){d.querySelector('[role=alert]').textContent='昵称不能为空、重复或含空格、逗号';return}
 d.close()
 roster((a,p)=>{
 a.splice(i,1);(db.hidden??=[]).push(old)
 if(x){a.push(x);db.hidden=db.hidden.filter(v=>v!==x)}
 const j=p.indexOf(old);if(j>=0){p[j]=x;setupState.people=fillSeats(p,p.length)}
 })
if(!el('manager').open)el('manager').showModal();el('directory').innerHTML=directory()
 };d.showModal();d.querySelector('input')?.select()
}
function directory(){return poolList().map((n,i)=>'<div><span>'+esc(n)+'</span>'+btn('改名','manageName('+i+',false)')+btn('移除','manageName('+i+',true)')+'</div>').join('')}
function toggleCast(i){
 let s=setupState
 s.roles=s.roles.includes(i)?s.roles.filter(j=>j!==i):s.roles.concat(i)
 if([8,9].includes(i))s.mode=s.roles.includes(8)&&s.roles.includes(9)?1:0
 refreshLobby()
}
function actorName(i){return i===8?'正义兰斯洛特':i===9?'邪恶兰斯洛特':allRoles[i]}

function roleRows(){
 return groupIds.map((group,k)=>'<div class="allegiance side'+k+'"><div class="banner">'+icon(['crown','home','magic'][k])+['正义','邪恶','中立'][k]+'</div><div class="roleList">'+group.map(i=>{
 const active=setupState.roles.includes(i)
 return '<button aria-pressed="'+active+'" onclick="toggleCast('+i+')"><i aria-hidden="true">'+(active?'✓':'')+'</i>'+actorName(i)+'</button>'
 }).join('')+'</div></div>').join('')
}
function chooseTiming(t,v){const s=setupState;if(!v)s.showTimingOptions=t!==0&&s.timing===t&&!s.showTimingOptions;s.timing=t;if(v)s[t===1?'total':'per']=v;refreshLobby()}
function timerControls(){
 const {timing:t,per,total}=setupState
 return '<div class="seg">'+['关闭计时','全体发言','轮流发言'].map((n,i)=>btn(n+(i!==0&&t===i?(setupState.showTimingOptions?' ⌃':' ⌄'):''),'chooseTiming('+i+')',t===i)).join('')+'</div>'+(!t||!setupState.showTimingOptions?'':'<div class="times compactTime">'+(t===1?[180,240,300]:[45,60,75,90]).map(n=>btn(t===1?n/60+'分钟':n+'秒','chooseTiming('+t+','+n+')',n===(t===1?total:per))).join('')+'<label>自定义秒数<input id="customTime" type="number" inputmode="numeric" min="5" max="3600" value="'+(t===1?total:per)+'" oninput="if(this.value&&this.validity.valid){setupState[setupState.timing===1?&quot;total&quot;:&quot;per&quot;]=+this.value;this.closest(&quot;.times&quot;).querySelectorAll(&quot;button&quot;).forEach(b=>b.classList.remove(&quot;on&quot;))}" onchange="if(!this.value||!this.validity.valid)this.value=setupState.timing===1?setupState.total:setupState.per"></label></div>')
}
const playModes=[
 ['实体卡牌','现场发牌 · 手动记录','blades'],
 ['线下无牌','平板开桌 · 手机扫码领牌','compassRose'],
 ['线上房间','链接邀请 · 实时语音','link']
]
let setupMode=0
function chooseMode(mode){
 initSettings()
 const online=mode===2
 if(online!==!!setupState.onlineLobby){
  setupState=online?{...setupState,onlineLobby:true,fixed:setupState,roles:setupState.roles.slice(),people:setupState.people.slice()}:setupState.fixed
 }
 setupMode=mode;swapFrom=-1
 if(page==='home')refreshLobby()
 else show('home')
}
function formHTML(){
 const s=setupState,n=s.people.length,pool=poolList()
 const mode='<div class="countRow"><div class="seg rosterModes">'+playModes.map(([name],i)=>btn(name,'chooseMode('+i+')',i===(s.onlineLobby?2:setupMode===1?1:0))).join('')+'</div></div>'
 return '<div class="roster">'+mode+(s.onlineLobby?'':presetBar())+'<div class="countRow"><h3>'+icon('stats')+'玩家人数</h3><div class="seg">'+[6,7,8,9,10].map(k=>btn(k,'changeCount('+k+')',k===n)).join('')+'</div></div>'+(s.onlineLobby?
 '<div class="roomIntro"><h3>'+icon('link')+' 邀请入座</h3><p>创建 '+n+' 人房间后分享邀请链接。房主和朋友各自选择玩家档案，新朋友可自行创建。</p><p>按加入顺序分配座号，满员后自动发牌。</p></div>':
 '<div class="seatHead"><h3>玩家名称</h3></div><div class="seatList" title="长按号码或头像拖动排序" onpointerdown="startSeatDrag(event)">'+s.people.map((x,i)=>{
 const names=[x,...pool.filter(v=>!s.people.includes(v))]
 return '<div><span class="seatHandle">'+btn(String(i+1),'swapSeat('+i+')',swapFrom===i)+Portraits.lobby(x)+'</span><select aria-label="'+(i+1)+'号玩家" onchange="setSeat('+i+',this.value)">'+names.map(v=>'<option>'+esc(v)+'</option>').join('')+'</select><button title="交换座位" aria-label="交换'+(i+1)+'号座位" class="'+(swapFrom===i?'on':'')+'" onclick="swapSeat('+i+')">⇄</button></div>'
 }).join('')+'</div>'+btn('加入对局','joinTable()'))+'</div>'+
 '<div class="rules"><h3>'+icon('crown')+'本局角色</h3>'+roleRows()+
 '<h3>可选规则</h3><div class="toggles">'+['lady','sword'].map((k,i)=>'<label class="switch">'+['湖中女神','王者之剑'][i]+'<input type=checkbox '+(s[k]?'checked':'')+' onchange="setupState.'+k+'=this.checked"></label>').join('')+'</div><h3>计时模式</h3>'+timerControls()+(s.onlineLobby?
 '<div class="handModes"><button class="handStart" data-play="online" onclick="startGame(&quot;online&quot;)"><b>'+icon('link')+' 创建线上房间</b><small>链接邀请 · 实时语音</small></button></div>':
 setupMode!==1?cta(icon('moon')+' 进入夜间行动语音播报　→','startGame()'):
 '<div class="handModes"><button type="button" class="handStart" data-play="table" onclick="startGame(true)"><b>'+icon('link')+' 创建线下圆桌</b><small>排好座号和姓名 · 扫码认领</small></button></div>')+'</div>'
}
function lobby(){
 initSettings()
 return '<div class="intro"><h1>阿瓦隆</h1><div class="emblem">'+crest+'</div><h2 class="order">抵抗组织</h2><p>莫德雷德的叛徒版</p></div><article class="setup" id="setupForm">'+formHTML()+'</article>'
}
function configure(names,l,mode,good,bad){
 const s=setupState
 if(!s.roles.length)return tablePrompt('请至少选择一个本局角色')
 const enabled=k=>groupIds[k].filter(i=>s.roles.includes(i)).map(i=>allRoles[i])
 good.push(...enabled(0));bad.push(...enabled(1))
 const evil=names.length===10?4:names.length>=7?3:2
 while(bad.includes('爪牙')&&bad.length<evil)bad.push('爪牙')
 while(good.includes('忠臣')&&good.length+bad.length+enabled(2).length<names.length)good.push('忠臣')
 db.pool=[...new Set([...poolList(),...names.filter(n=>!/^玩家\d+$/.test(n))])]
 return {timing:s.timing,seconds:s.timing===1?s.total:s.per,neutral:enabled(2),lady:s.lady?(l===1?names.length:l-1):0,checks:[]}
}


function joinTable(value,confirmed=false){
 if(value===undefined)return tableHall()
 if(!value)return
 try{
  const url=new URL(value.trim())
  if(!['http:','https:'].includes(url.protocol)||!/^([a-f0-9]{32})$/.test(url.searchParams.get('view')))throw Error()
  if(url.origin!==location.origin&&!confirmed)return tablePrompt('打开 '+url.origin+' 上的同桌战报？',()=>joinTable(value,true))
  location.assign(new URL('./watch.html?view='+url.searchParams.get('view'),url).href)
 }catch{tablePrompt('请使用完整的同桌链接')}
}

function playerTools(){initSettings();return '<article class="peopleTools"><div class="addRow"><input placeholder="新增玩家" id="newName" onkeydown="if(event.key===\'Enter\')newPlayer()">'+btn('添加','newPlayer()')+'</div>'+btn('管理姓名 · '+poolList().length,"el('directory').innerHTML=directory();el('manager').showModal()")+'<dialog id="manager"><h2>玩家姓名管理</h2><div id="directory"></div><footer>'+btn('完成',"el('manager').close()")+'</footer></dialog></article>'}

function tableHall(){
 const d=document.createElement('dialog')
 d.className='tableHall'
 d.innerHTML='<h2>同桌大厅</h2><small>进行中的对局 · 只读加入</small><div class="tables">正在查找对局…</div><footer><button>粘贴同桌链接</button><button>刷新</button><button>关闭</button></footer>'
 const list=d.querySelector('.tables')
 const refresh=async()=>{
 try{
 if(!canSync())throw Error()
 const response=typeof cloudEnabled!=='undefined'&&cloudEnabled?Response.json(await cloudRpc('list',{})):await fetch(apiURL('/tables'),{cache:'no-store'})
 if(!response.ok)throw Error()
 const rooms=await response.json()
 if(!d.open)return
 list.innerHTML=rooms.filter(t=>/^[a-f0-9]{32}$/.test(t.id)).map(t=>'<button data-room="'+t.id+'"><b>圆桌 '+t.id.slice(0,6).toUpperCase()+'　·　'+Number(t.n)+' 人</b><span>'+roundTitle(Number(t.r))+'　'+Number(t.j)+' : '+Number(t.e)+'　›</span></button>').join('')||'暂无进行中的对局。开局后自动显示。'
 }catch{list.textContent='当前站点未连接同步服务，可直接粘贴其他服务器的同桌链接。'}
 }
 list.onclick=e=>{const b=e.target.closest('[data-room]');if(b)joinTable(roomLink(b.dataset.room))}
 const [paste,reload,close]=d.querySelectorAll('footer button')
 paste.onclick=()=>{d.close();tablePrompt('粘贴记录员分享的同桌链接，进入只读战报',v=>joinTable(v),true)}
 reload.onclick=refresh;close.onclick=()=>d.close();d.onclick=e=>{if(e.target===d)d.close()}
 document.body.append(d);d.showModal();refresh()
 const interval=setInterval(refresh,5000)
 d.onclose=()=>{clearInterval(interval);d.remove()}
}
