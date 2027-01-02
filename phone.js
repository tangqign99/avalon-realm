(()=>{
 const id=location.hash.slice(1),surface=document.getElementById('hand'),net=document.getElementById('net')
 // Keep the voice controls mounted so a refresh cannot interrupt a held microphone.
 const speechSummary=document.createElement('div')
 net.after(speechSummary)
 const storage='privateHand:'+id
 window.addEventListener('hashchange',()=>location.reload())
 let game,link,pending,seen=false,follow=0,open=false,locked=false
 let useWechat=!/MicroMessenger/i.test(navigator.userAgent),holdTimer,stale=false
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const label=n=>n+'号 '+esc(game.names[n-1])
 // Keep the same fallback portrait when a profile moves from the directory to a seat.
 const portrait=(name,seat)=>Portraits.spectator(name,game.openRoster?Array.from(name).reduce((k,c)=>(k*31+c.codePointAt(0))%16,0):seat)
 const avatar=n=>'<i class="phoneSeat" role="img" aria-label="'+n+'号" style="'+portrait(game.names[n-1],n)+'"><b>'+n+'</b></i>'
 const player=n=>'<span class="phoneName" title="'+label(n).replaceAll('"','&quot;')+'">'+avatar(n)+'<span>'+esc(game.names[n-1])+'</span></span>'
 const who=n=>'<span class="handWho">'+player(n)+'</span>'
 const lineup=(team,holder)=>'<div class="miniTeam">'+team.map(i=>'<strong>'+player(i)+(i===holder?'<img class="swordMark" src="media/sword.webp" alt="持剑人" title="持剑人">':'')+'</strong>').join('')+'</div>'
 const btn=(t,key,val='',c='')=>'<button type="button" class="'+c+'" data-key="'+key+'" data-val="'+val+'">'+t+'</button>'
 const people=(key,allow)=>'<div class="pickSeats">'+game.names.map((n,j)=>allow(j+1)?btn(player(j+1),key,j+1,follow===j+1?'active':''):'').join('')+'</div>'
 const text=t=>'<p>'+t+'</p>'
 const card=(title,body)=>'<section><h2>'+title+'</h2>'+body+'</section>'
 const phases={night:'夜间 · 查看身份',team:'队长组队',talk:'圆桌发言',vote:'组队表决',tally:'表决结果',quest:'执行任务',blade:'王者之剑',bladeClaim:'用剑声明',result:'任务结果',lake:'湖中女神',lakeClaim:'查验声明',draw:'兰斯洛特 · 抽牌',flip:'兰斯洛特',kill:'刺杀梅林',done:'终局'}
 const teamSize=()=>[[2,3,4,3,4],[2,3,3,4,4],[3,4,4,5,5]][Math.min(game.names.length-6,2)][game.r-1]
 let draft,queued,writing,historyOpen=false,listOpen=false,toastTimer
 const clock=()=>game.deadline?'<strong class="handClock" id="mobileClock"></strong>':''
 const updateClock=()=>{
  HandLink.tick(game,document.getElementById('mobileClock'))
  const speech=document.getElementById('speechClock')
  if(speech&&game?.stage==='talk'&&game.deadline){
   HandLink.tick(game,speech)
   const duration=Math.max(1,game.seconds||1)
   speech.style.setProperty('--remaining',Math.min(100,Math.max(0,(game.deadline-HandLink.now())/(duration*10)))+'%')
  }
  const ttl=document.getElementById('pairTTL')
  if(ttl&&game?.expires){
   const left=Math.ceil((game.expires-HandLink.now())/1000)
   ttl.textContent=left>0?'申请还剩 '+left+' 秒有效':'申请已过期，请重新选择'
   if(left<=0)ttl.nextElementSibling.textContent='重新选择座位'
  }
 }
 setInterval(updateClock,250)
 function toast(message){
  clearTimeout(toastTimer)
  document.getElementById('feedback').textContent=message
  toastTimer=setTimeout(()=>{document.getElementById('feedback').textContent=''},3600)
 }
 async function invite(personal=false){
  const url=new URL(location.href)
  if(window.handPreviewHost&&['localhost','127.0.0.1'].includes(url.hostname))url.hostname=window.handPreviewHost
  try{await navigator.clipboard.writeText(url.href);toast(personal?'已复制，请在系统浏览器粘贴打开':'邀请链接已复制，发给同局玩家即可')}
  catch{window.prompt(personal?'请复制到系统浏览器打开':'复制邀请链接发给同局玩家',url.href)}
 }
 function recovery(){
  if(game.ended)return card('对局已结束',text('无法再接回座位。'))
  if(game.revoked)return card('座位已转移',text('请在新页面继续对局。如需换回此设备，请重新申请。')+btn('重新申请回座','restartPair'))
  const manager=game.playMode==='online'?'房主':'公共圆桌'
  if(game.requestedSeat)return card(game.requestedSeat+' 号 · 等待确认',
   text('请在原手机或浏览器上点「允许回座」。')+
   (game.automatic?'':text('原页面无法打开时，请在'+manager+'端确认。'+(game.paused?'':'发牌后需先暂停对局。')))+
   '<small id="pairTTL" role="status"></small>'+btn('取消申请','cancelPair'))
  return card('选择自己的座位号',text(game.automatic?'点号码申请，等待原页面确认。':'点号码申请，等待原页面或'+manager+'确认。')+
   '<div class="returnSeats">'+Array.from({length:game.seatCount},(_,j)=>btn((j+1)+' 号','pair',j+1)).join('')+'</div>')
 }
 function transfer(){
  return '<details class="pairBox" id="transfer"><summary>转到其他浏览器</summary>'+text('用新浏览器打开同一房间，点自己的座位号，再回到这里允许回座。')+
   btn('复制房间链接','copyLink')+'</details>'
 }
 function profilePicker(){
  const options=game.directory.map((name,j)=>{
   if(game.names.some((n,k)=>game.joined[k]&&n===name))return ''
   return btn('<span class="phoneName"><i class="phoneSeat" style="'+portrait(name,j+1)+'"></i><span>'+esc(name)+'</span></span>','profile',j)
  }).join('')
  return '<div class="createPlayer"><input id="newProfile" maxlength="16" placeholder="查找玩家或填新昵称" aria-label="查找玩家或填新昵称" autocomplete="off">'+btn('创建并入座','createProfile')+'</div>'+
   (options?'<small id="profileTotal"></small><div class="pickSeats profiles">'+options+'</div>':'')
 }
 function lobby(){
  const {seat,joined,names,organizer,l,deadline}=game
  if(!seat&&!organizer&&!useWechat&&game.playMode)return card('先选定一个浏览器',
   text('点微信右上角「···」<br>选择「在浏览器打开」后再入座。')+
   text('微信和浏览器的座位不互通，请勿重复入座。')+btn('复制房间链接','copyLink','','primary')+btn('留在微信内入座','wechat'))
  const count=joined.filter(Boolean).length
  const free=game.openRoster
  const choices=names.map((n,j)=>{
   const i=j+1
   if(free&&!joined[j])return ''
   if(!seat&&!joined[j])return btn(player(i),'join',i)
   if(!seat&&!organizer&&game.playMode&&joined[j])return btn(player(i)+'<small>回座</small>','pair',i,'returnSeat')
   if(!game.automatic&&organizer&&joined[j]&&seat!==i)return btn(player(i)+'<small>释放</small>','release',i)
   return '<button disabled>'+player(i)+(seat===i?'<small>我</small>':joined[j]?'<small>已坐</small>':'')+'</button>'
  }).join('')
  const lead=organizer&&!game.automatic?'<label class="firstPick">首任队长<select id="firstPick">'+names.map((n,j)=>'<option value="'+(j+1)+'" '+(j+1===l?'selected':'')+'>'+label(j+1)+'</option>').join('')+'</select></label>':text('首任队长 · '+who(l))
  const seats='<div class="pickSeats">'+choices+'</div>'
  return card(seat?'已入座 · '+count+' / '+names.length:free?'选择自己 · '+count+' / '+names.length+' 已入座':'选择你的座位',
   (organizer?btn('复制邀请链接','invite','','primary')+text(free?'分享链接给朋友，按加入顺序分配座号':'把链接发给朋友，自己也选一个座位'):'')+
   (free&&!seat?profilePicker():'')+
   (!seat&&!organizer&&game.playMode&&count?text('已在其他浏览器入座？点自己的座位号回座。'):'')+
   (free?(count?text('已入座')+seats:''):seat&&!organizer?'':seats)+(free&&!seat?'':lead)+
   (deadline?'<div class="stageTime">即将自动发牌 '+clock()+'</div>':seat?text('等待其他玩家入座 · '+count+' / '+names.length):'')+
   (seat?btn('重新选座','leave'):'')+(!game.automatic&&organizer?btn('管理房间','home'):''))
 }
 function currentDraft(){
  return draft||{team:game.team.slice(),holder:game.holder||0,step:game.step}
 }
 // Send the newest complete selection after an in-flight change. Fast taps never
 // apply a stale toggle to the next captain's roster.
 async function flush(){
  while(queued){
   const change=queued
   queued=null
   if(game?.step!==change.step)continue
   const ok=await link.call('draft',change)
   if(!ok&&!queued&&game?.step===change.step)toast('名单未同步，请核对后重试')
  }
  writing=null;draft=null
  if(!open&&!locked)draw()
 }
 function choose(key,i){
  if(game.stage!=='team'||game.l!==game.seat)return
  const d=currentDraft(),team=d.team.slice()
  let holder=d.holder
  if(key==='pick'){
   if(team.includes(i)){
    team.splice(team.indexOf(i),1)
    if(holder===i)holder=0
   }else{
    if(team.length>=teamSize())return toast('队伍已满，先点已选队员换人')
    team.push(i)
   }
  }else holder=holder===i?0:i
  queued=draft={team,holder,step:game.step}
  if(!writing)writing=flush()
  draw()
 }
 function captainPicker(){
  const {team,holder}=currentDraft(),n=teamSize()
  const players=game.names.map((name,j)=>{
   const i=j+1,on=team.includes(i)
   return btn(player(i)+'<small>'+(on?'✓':i===game.l?'队长':'')+'</small>','pick',i,on?'picked':'')
  }).join('')
  const sword=game.sword&&team.length===n?'<h3>授予王者之剑</h3><div class="equip">'+team.filter(i=>i!==game.l).map(i=>btn(player(i),'equip',i,holder===i?'picked':'')).join('')+'</div>':''
  return '<div class="pickLegend">'+(game.revising?'点已选队员撤下，再选新人':'你是队长 · 选择队员')+'<b>'+team.length+' / '+n+'</b></div><div class="pickSeats crew">'+players+'</div>'+sword+
   (team.length===n&&(!game.sword||holder)?btn(game.revising?'确认名单并投票':game.timing?'确认组队 · 开始发言':'确认组队','propose','','primary'):'<p>'+(team.length===n?'请选持剑人':'还需选择 '+(n-team.length)+' 人')+'</p>')
 }
 const votes=(no,idle=[])=>'<div class="handVotes">'+game.names.map((_,j)=>'<b class="'+(idle.includes(j+1)?'abstain':no.includes(j+1)?'oppose':'')+'">'+(j+1)+(idle.includes(j+1)?'弃':no.includes(j+1)?'×':'✓')+'</b>').join('')+'</div>'
 const myStatement=()=>game.declarations?.find(d=>d.from===game.seat)
 function statement(){
  const d=myStatement()
  if(!d)return text('等待 '+game.declarations.map(x=>who(x.from)+' '+(x.kind==='lake'?'女神':'用剑')+'声明').join('、'))
  const lake=d.kind==='lake'
  return '<h3>第 '+(game.r-1)+' 轮 · '+(lake?'女神查验':'王者之剑')+' → '+who(d.to)+'</h3>'+
   text('现在发言，选择你要公开的说法')+'<div class="choice">'+btn(lake?'称正义':'称原牌成功','claim',1)+btn(lake?'称邪恶':'称原牌失败','claim',2)+'</div>'+btn('不声明','claim',3)
 }
 function powers(){
  const g=game
  const line=(icon,label,rows)=>'<div><img src="media/'+icon+'.webp" alt=""><b>'+label+'</b><span>'+rows+'</span></div>'
  const lake=g.lady?line('lake','湖中女神 '+who(g.lady),[...g.checks,...(g.lakeSkips||[])].sort((a,b)=>a.r-b.r).map(c=>'第'+c.r+'轮 '+c.from+(c.to?'→'+c.to+' '+['待声明','称正义','称邪恶','不声明'][c.claim]:' 号未使用')).join('<br>')):''
  const flip=g.roundEnd?line('shift','兰斯洛特 · '+(g.deck.filter(Boolean).length%2?'已互换':'初始阵营'),[2,3,4].map(r=>{
   const v=g.deck[r-1]
   return '<i class="cardArt '+(v==null?'back':v?'swap':'empty')+'"></i>'+r+'轮'+(v==null?'':v?'互换':'不变')
  }).join(' ')):''
  const blade=g.logs.filter(a=>a.target)
  const sword=blade.length?line('sword','王者之剑',blade.map(a=>'第'+a.r+'轮 '+a.holder+'→'+a.target+' '+[['kill','done'].includes(game.stage)?'未声明':'待声明','称原牌成功','称原牌失败','不声明'][a.claim||0]).join('<br>')):''
  return lake||flip||sword?'<section class="handPowers">'+flip+lake+sword+'</section>':''
 }
 function history(){
  const rows=game.logs.map(a=>{
   const mission=a.f===null?'否决':(a.ok?'成功':'失败')+' · '+a.f+' 张失败'
   const sword=a.holder?'剑 '+a.holder+(a.target?' → '+a.target+' '+[['kill','done'].includes(game.stage)?'未声明':'待声明','称原牌成功','称原牌失败','不声明'][a.claim||0]:' 未使用'):''
   const lake=a.f!==null&&game.checks.find(c=>c.r===a.r)
   const extras=[sword,lake?'女神 '+lake.from+' → '+lake.to+' '+['待声明','称正义','称邪恶','不声明'][lake.claim]:'',a.f!==null&&game.deck[a.r-1]!=null?'双兰'+(game.deck[a.r-1]?'互换':'不变'):''].filter(Boolean).join('　')
   return '<div class="handLog"><div>第'+a.r+'轮 '+who(a.l)+' → '+a.team.join('·')+'<b>'+mission+'</b></div>'+votes(a.no,a.abstain)+(extras?'<small>'+extras+'</small>':'')+'</div>'
  })
  if(['quest','blade','bladeClaim'].includes(game.stage)&&game.playMode){
   rows.push('<div class="handLog">本轮已通过 · '+game.team.join('·')+votes(game.no,game.abstain)+'</div>')
  }
  return rows.length?'<details id="handHistory" '+(historyOpen?'open':'')+'><summary>提案记录 · '+rows.length+' 次</summary>'+rows.reverse().join('')+'</details>':''
 }
 function tableSeats(){
  const g=game
  const seats=g.names.map((_,j)=>{
   const i=j+1
   const tags=[i===g.l?'队长':'',i===g.lady?'女神':'',i===g.holder?'持剑':'',g.team.includes(i)?'出征':''].filter(Boolean)
   return '<div class="endSeat">'+player(i)+'<b>'+tags.join(' · ')+'</b></div>'
  })
  return '<details id="tableList" '+(listOpen?'open':'')+'><summary>圆桌席位 · '+g.names.length+' 人</summary>'+seats.join('')+'</details>'
 }
 function feedback(){
  const g=game
  if(g?.sent)return
  if(g?.stage==='lakeClaim'&&g.checks.at(-1).from===g.seat){
   const w=g.hand.waters.at(-1)
   return {title:'查验结果',icon:'lake',name:who(w.to),result:w.side+'阵营'}
  }
  if(g?.stage==='bladeClaim'&&g.holder===g.seat){
   const b=g.hand.blades.at(-1)
   return {title:'翻牌结果',icon:'sword',name:who(b.to),result:b.original==='fail'?'原牌失败 → 成功':'原牌成功 → 失败'}
  }
 }
 function action(){
  const {stage,seat,hand,team,l,no,holder,lady,logs,checks,received,sent}=game
  const a=logs.at(-1),inTeam=team.includes(seat)
  if(sent)return text('已提交 · 等待其他玩家')
  switch(stage){
   case 'night':
    if(game.playMode){
     if(game.playMode!=='online'&&!seen)return text('遮住屏幕，按住上方卡牌 3 秒，同时查看身份和夜间视野。松手即隐藏。')
     if(game.playMode==='online'&&hand.role==='混子'&&!follow)return text('选择本局跟随对象')+people('follow',n=>n!==seat)
     if(game.playMode!=='online'&&game.neutral.length&&!follow)return text('每人选一位其他玩家。混子选跟随对象，其他人任选，不影响对局。')+people('follow',n=>n!==seat)
     return (follow?text('已选 '+who(follow))+btn('重选','follow',0):'')+btn('完成夜间行动','ready',follow,'primary')
    }
    if(!seen)return text('按住上方卡牌查看，松手立即隐藏')
    if(hand.role==='混子'&&!follow)return text('选择本局跟随对象')+people('follow',n=>n!==seat)
    return (follow?text('跟随 '+who(follow))+btn('重选','follow',0):'')+btn('我已看牌','ready',follow,'primary')
   case 'team':return game.playMode&&seat===l?captainPicker():text(who(l)+(game.revising?' 正在重选 ':' 正在选择 ')+teamSize()+' 名队员')
   case 'talk':return game.declarations?.length?statement():(game.voice?'':text(game.speaker?who(game.speaker)+' 发言中':'全体自由发言'))+
     (game.playMode&&(!game.automatic||game.speaker)&&seat===(game.speaker||l)?btn(game.speaker?'结束我的发言':'提前开始投票','pass'):'')
   case 'vote':return '<div class="choice">'+btn('✓ 赞成','vote','yes','good')+btn('× 反对','vote','no','evil')+'</div>'
   case 'tally':{
    const idle=game.abstain||[],yes=game.names.length-no.length-idle.length
    return '<div class="ballotFaces">'+game.names.map((_,j)=>player(j+1)).join('')+'</div>'+votes(no,idle)+text(yes+' 赞成 · '+no.length+' 反对'+(idle.length?' · '+idle.length+' 弃权':'')+' · '+(yes*2>game.names.length?'组队通过':'组队否决'))
   }
   case 'quest':
    if(!inTeam)return text('等待队员秘密出牌')
    return '<div class="choice missionChoice">'+btn('<i class="cupFace"></i>任务成功','quest','success')+btn('<i class="cupFace broken"></i>任务失败','quest','fail')+'</div>'
   case 'blade':return holder!==seat?text('等待 '+who(holder)+' 决定是否用剑'):text('选择要翻牌的队员')+people('blade',n=>n!==seat&&team.includes(n))+btn('不使用','blade',0)
   case 'lake':return lady!==seat?text('等待 '+who(lady)+' 查验'):text('选择查验对象，女神将传给对方')+people('lake',n=>n!==seat&&!checks.some(c=>c.from===n))
   case 'lakeClaim':case 'bladeClaim':{
    const lake=stage==='lakeClaim'
    if((lake?checks.at(-1).from:holder)!==seat)return text(lake?who(checks.at(-1).from)+' 查验了 '+who(checks.at(-1).to):who(holder)+' 翻转了 '+who(game.target))
    const result=game.playMode&&feedback()
    const shown=result?'<div class="operatorResult">'+result.name+'<strong>'+result.result+'</strong></div>':''
    if(!shown&&!seen)return text('按住上方查看私人结果，松手后确认。')
    if(game.speechClaims)return shown+text('下次组队确认后，再在发言时声明。')+btn('我已查看','ack','','primary')
    return shown+text('请选择向全桌公开的说法')+'<div class="choice">'+btn(lake?'称正义':'称原牌成功','claim',1)+btn(lake?'称邪恶':'称原牌失败','claim',2)+'</div>'+btn('不声明','claim',3)
   }
   case 'result':return HandLink.missionCards(a)+text((a.ok?'任务成功':'任务失败')+' · '+a.f+' 张失败牌')
   case 'draw':return HandLink.spread(game,who)
   case 'flip':return game.draw?HandLink.spread(game,who): '<i class="cardArt '+(game.deck.at(-1)?'swap':'empty')+'"></i>'+text((game.deck.at(-1)?'阵营互换':'阵营不变')+(game.playMode==='online'?' · 右上角显示当前阵营':' · 按住手牌查看当前阵营'))
   case 'kill':return hand.role==='刺客'?text('请指认梅林')+people('kill',n=>n!==seat):text('等待刺客指认梅林')
   case 'done':return text(game.w+'获胜 · '+esc(game.why))+game.roles.map((r,j)=>'<div class="endSeat">'+player(j+1)+'<b>'+esc(r)+'</b><i class="secretPortrait" style="'+rolePortraitStyle(portraitIndex(r,game.roles.slice(0,j).filter(t=>t===r).length))+'"></i></div>').join('')
  }
 }
 const night=()=>game.stage==='night'&&game.playMode
 function identityCard(h){
  return '<div class="secretPortrait" style="'+rolePortraitStyle(portraitIndex(h.role))+'"></div><h2>'+h.role+' · '+h.side+'</h2>'
 }
 function onlineBadge(h){
  return '<span class="onlineRole"><span>'+esc(h.role)+'<small>当前阵营 · '+esc(h.side)+'</small></span><i class="secretPortrait" style="'+rolePortraitStyle(portraitIndex(h.role))+'"></i></span>'
 }
 function privateNotes(h,currentStage){
  const waters=currentStage==='lakeClaim'?h.waters.slice(0,-1):h.waters
  const blades=currentStage==='bladeClaim'?h.blades.slice(0,-1):h.blades
  return (h.follow?text('跟随 '+who(h.follow)):'')+
   waters.map(x=>text('第'+x.r+'轮查验 · '+who(x.to)+' '+x.side)).join('')+
   blades.map(x=>text('第'+x.r+'轮翻牌 · '+who(x.to)+' 原牌'+(x.original==='fail'?'失败':'成功'))).join('')
 }
 const visibleSeats=h=>Array.from(h.vision.matchAll(/(\d+)号/g),m=>Number(m[1]))
 function sightRow(h){
  const ids=visibleSeats(h)
  const title=!ids.length?'本人':h.role==='梅林'?'可见反方':h.role==='派西维尔'?'梅林或莫甘娜':'开局同伴'
  const faces=(ids.length?ids:[game.seat]).map(n=>{
   const role=h.allies?.find(p=>p.seat===n)?.role||(h.evilLancelot===n?'邪恶兰斯洛特':'')
   return '<span class="sightPlayer">'+player(n)+(role?'<small>'+esc(role)+'</small>':'')+'</span>'
  }).join('')
  return '<div class="onlineSight" aria-label="开局视野"><strong>'+title+'</strong>'+faces+(ids.length?'':'<span class="noSight">无额外视野</span>')+'</div>'
 }
 function nightFace(h){
  if(game.playMode==='online'&&h.role==='混子')return text(h.follow?'跟随 '+who(h.follow):'你将与跟随对象同阵营。')
  // Render only the seat numbers provided by the room's private vision.
  const ids=visibleSeats(h)
  let title='反方互认',note='这些是你能认出的同伴。'
  if(h.allies?.length){
   note=h.evilLancelot?'邪恶兰斯洛特看不到其他反方。':''
  }else if(h.evilLancelot){
   note=h.evilLancelot+'号是邪恶兰斯洛特，看不到其他反方。'
  }else if(h.role==='奥伯伦'){
   title='无额外视野'
   note='你和其他反方互不可见。'
  }else if(h.role==='邪恶兰斯洛特'){
   title='邪恶兰斯洛特'
   note='你看不到其他反方。可互认的反方知道你的身份。'
  }else if(!ids.length){
   title=game.playMode==='online'?'无额外视野':'确认自己的座位'
   note=game.playMode==='online'?'确认后等待其他玩家。':'你没有额外视野，请记住自己的号码。'
  }else if(h.role==='梅林'){
   title='梅林 · 可见反方'
   note='记住这些号码，发言时注意隐藏自己。'
  }else if(h.role==='派西维尔'){
   title='派西维尔 · 辨认身份'
   note=ids.length===2?'两人中一位是梅林，另一位是莫甘娜。':'你看到的是梅林或莫甘娜。'
  }
  const faces=h.allies?.length?
   '<div class="nightFaces allyList">'+h.allies.map(p=>'<div>'+player(p.seat)+'<strong>'+esc(p.role)+'</strong></div>').join('')+'</div>':
   (ids.length||game.playMode!=='online'?'<div class="nightFaces">'+(ids.length?ids:[game.seat]).map(player).join('')+'</div>':'')
  const info=faces+(note?text(note):'')
  if(game.playMode==='online')return '<div class="onlineVision"><b>'+title+'</b>'+info+'</div>'
  const sight=h.role==='梅林'?'可见反方':h.role==='派西维尔'?'梅林或莫甘娜':h.role==='邪恶兰斯洛特'?'无额外视野':title
  return identityCard(h)+'<small>'+sight+'</small>'+info
 }
 function face(){
  const result=!game.playMode&&feedback()

  if(result)return '<img class="privateResult" src="media/'+result.icon+'.webp" alt=""><b>'+result.name+'</b><h2>'+result.result+'</h2><small>只有你能看到 · 松手盖住</small>'
  const h=game.hand
  if(night())return nightFace(h)
  return identityCard(h)+sightRow(h)+privateNotes(h)
 }
 function missionTrack(missions){
  const marks=[1,2,3,4,5].map(r=>{
   const result=missions.find(m=>m.r===r)
   const current=!result&&game.r===r&&!['night','done'].includes(game.stage)
   const state=result?(result.ok?'won':'lost'):current?'current':'future'
   const double=r===4&&game.names.length>=7
   const label='第'+r+'轮 · '+({won:'成功',lost:'失败',current:'进行中',future:'未执行'})[state]+(double?' · 两张失败牌才失败':'')
   return '<span class="'+state+(double?' double':'')+'" role="img" aria-label="'+label+'" title="'+label+'">'+(result?(result.ok?'✓':'×'):r)+'</span>'
  })
  return '<div class="missionTrack" role="group" aria-label="五轮任务进度">'+marks.join('')+'</div>'
 }
 function draw(){
  if(!game)return
  speechSummary.replaceChildren()
  const {seat,stage,names,team,r,sword,holder,l,logs,organizer}=game
  const online=game.playMode==='online'
  open=false;clearTimeout(holdTimer)
  const heading=document.querySelector('.myHand header strong')
  const themeButton=document.getElementById('look')
  if(!heading.parentElement.contains(themeButton))heading.parentElement.append(themeButton)
  heading.parentElement.querySelector('.seatHold')?.remove()
  heading.textContent=online?'线上房间':'私人手牌'
  const seated=game.playMode==='table'&&seat&&stage!=='recovery'
  heading.parentElement.classList.toggle('tableSeat',!!seated)
  document.body.dataset.stage=stage
  if(stage==='recovery'){
   surface.innerHTML=recovery()
   updateClock()
   return
  }
  const direct=online&&seat&&game.hand&&!game.paused&&stage!=='done'
  const merged=seated&&!game.paused&&!['done','lobby'].includes(stage)
  const privateResult=!game.playMode&&stage!=='recovery'&&!game.paused?feedback():null
  const subject=merged&&night()?'身份与视野':privateResult?.title||'身份'
  const hint='按住查看'
  const prompt=subject==='身份'?'按住<small>查看身份</small>':hint+'<small>'+subject+'</small>'
  if(direct)heading.innerHTML=who(seat)+onlineBadge(game.hand)
  else if(seated)heading.innerHTML='<span class="myNumber" aria-label="我的座位 '+seat+' 号">'+seat+'</span><span class="seatRoom">'+(merged?'<span class="holdCard">'+prompt+'</span>':'私人手牌<small>'+id.slice(0,6).toUpperCase()+'</small>')+'</span>'
  else heading.innerHTML+=(seat?'<small>'+names.length+' 人 · '+id.slice(0,6).toUpperCase()+'</small>':'')
  if(merged)heading.insertAdjacentHTML('afterend','<button type="button" id="reveal" class="seatHold" aria-label="'+hint+subject+'，松手隐藏"></button>')
  if(seat&&!direct)heading.insertAdjacentHTML('beforeend',who(seat))
  let body=seat?'':'<div class="handMeta"><b>圆桌 '+id.slice(0,6).toUpperCase()+'</b><span>'+names.length+' 人局</span></div>'
  if(game.paused){
   surface.innerHTML=body+'<section>'+HandLink.pausePanel(game,phases[stage],organizer)+'</section>'+(organizer?btn('复制邀请链接','invite','','backToDesk'):'')
   HandLink.wirePair(game,link)
   return
  }
  if(merged)body+='<div class="seatVeil"><div id="privateFace" hidden></div></div>'
  body+=HandLink.pairInbox(game)
  const hasTeam=team.length&&['team','talk','vote','tally','quest','blade','bladeClaim','result'].includes(stage)
  const selected=pending&&['kill','blade','lake','release'].includes(pending.action)&&pending.value
  const confirm=pending?(pending.action==='propose'?lineup(pending.team,pending.holder):'')+text(selected?({kill:'刺杀 ',blade:'翻转任务牌 · ',lake:'查验并传给 ',release:'释放座位 · '})[pending.action]+who(selected):esc(pending.name))+text('提交后不可更改')+'<div class="choice">'+btn('取消重选','cancel')+btn('确认提交','confirm','','primary')+'</div>':''
  if(stage==='lobby'){
   body+=confirm?card('确认操作',confirm):lobby()
  }else{
   const missions=logs.filter(a=>a.f!==null)
   const win=missions.filter(a=>a.ok).length,loss=missions.length-win
   body+=missionTrack(missions)
   body+='<div class="handScore"><b>正义 '+win+'</b><span class="handLead">第'+r+'轮 <span>队长</span>'+who(l)+'</span><b>邪恶 '+loss+'</b></div>'
   if(direct&&stage!=='night'){
    body+=sightRow(game.hand)
   }else if(!online&&!merged&&stage!=='done'){
    body+='<section class="veil" aria-label="私人身份"><button id="reveal"><span>'+hint+(night()?'身份与视野':privateResult?privateResult.title:'身份')+'</span><small>松手盖牌 · 仅你可见</small></button><div id="privateFace" hidden></div></section>'
   }
   const roster=hasTeam&&!(stage==='team'&&seat===l)?lineup(team,holder):''
   const art=({blade:'sword',bladeClaim:'sword',lake:'lake',lakeClaim:'lake'})[stage]
   const speaking=stage==='talk'&&online&&game.voice
   if(speaking){
    speechSummary.innerHTML=body
    body=''
   }
   body+=card((art?'<img class="phaseIcon" src="media/'+art+'.webp" alt="">':'')+'<span>'+(speaking?'出征队员':night()?'夜间 · 身份与视野':game.speechClaims&&stage==='bladeClaim'?'查看原牌':game.speechClaims&&stage==='lakeClaim'?'查看查验结果':game.revising?'队长重选':phases[stage])+'</span>'+(speaking?'':clock()),roster+(direct&&stage==='night'?nightFace(game.hand):'')+(confirm||action()))
   if(game.autoTimeouts&&stage!=='done'&&!game.sent){
    const tip={vote:'第 '+(logs.filter(a=>a.r===r).length+1)+' / '+(game.timing===2?3:5)+' 次提案 · 过半赞成才通过，超时弃权',quest:'未出牌默认成功',blade:'超时不用剑',lake:'超时不查验，女神保留在原持有人手中',kill:'超时视为未命中',team:game.revising?'超时按当前名单补齐并投票':'超时保留已选队员，按座次补齐',talk:game.declarations?.length?'超时默认不声明':'',night:'超时自动结束夜间行动'+(game.neutral.length?'，混子未选则随机跟随':'')}[stage]
    if(tip)body+='<small class="handHint">'+tip+'</small>'
   }
   if(stage!=='night')body+=powers()
   if(direct&&stage!=='night'){
    const notes=privateNotes(game.hand,!pending&&feedback()?stage:null)
    if(notes)body+='<section class="handNotes"><b>我的私人记录</b>'+notes+'</section>'
   }
   body+=history()
   if(online&&stage!=='done')body+=tableSeats()
   if(organizer&&!game.automatic&&stage!=='done')body+=btn('暂停对局','pause','','backToDesk')+HandLink.manageBar(game)
   if(organizer&&(!game.automatic||stage==='done')&&localStorage.getItem('handHost:'+id))body+=btn(stage==='done'?'返回应用 · 查看战报':'管理房间','home','','backToDesk')
  }
  if(seat&&game.playMode&&stage!=='done')body+=transfer()
  const draft=surface.querySelector('#newProfile'),focused=draft&&draft===document.activeElement
  const scroll=surface.querySelector('.profiles')?.scrollTop
  surface.innerHTML=body+'<small class="handHint">'+(merged?'圆桌 '+id.slice(0,6).toUpperCase()+' · 松手盖牌':'私人手牌')+' · 请勿分享屏幕<br>用原浏览器重新打开链接即可回座</small>'
  const field=surface.querySelector('#newProfile')
  if(field&&surface.querySelector('#profileTotal')){
   field.oninput=()=>{
    const q=field.value.trim().toLowerCase()
    let count=0
    for(const b of surface.querySelectorAll('.profiles button')){
     b.hidden=!b.textContent.toLowerCase().includes(q)
     if(!b.hidden)count++
    }
    surface.querySelector('#profileTotal').textContent=count?(q?'找到 ':'可选玩家 ')+count+' 人':'未找到可选玩家，请核对下方已入座名单'
   }
   field.value=draft?.value||''
   field.oninput()
  }
  if(field&&draft){
   field.value=draft.value
   if(focused){field.focus({preventScroll:true});field.setSelectionRange(draft.selectionStart,draft.selectionEnd)}
   if(scroll&&surface.querySelector('.profiles'))surface.querySelector('.profiles').scrollTop=scroll
  }
  if(online)surface.lastElementChild.textContent='房间 '+id.slice(0,6).toUpperCase()+' · 用原浏览器打开链接即可回座'
  if(merged||direct)surface.lastElementChild.append(themeButton)
  HandLink.wirePair(game,link)
  updateClock()
  const historyPanel=document.getElementById('handHistory')
  const list=document.getElementById('tableList')
  if(list)list.ontoggle=()=>{if(list.isConnected)listOpen=list.open}
  if(historyPanel)historyPanel.ontoggle=()=>{if(historyPanel.isConnected)historyOpen=historyPanel.open}
  const select=document.getElementById('firstPick')
  if(select)select.onchange=()=>link.call('captain',{step:game.step,value:+select.value})
  const reveal=document.getElementById('reveal')
  if(reveal){
   reveal.onpointerdown=e=>{if(e.button!==0||!e.isPrimary)return;e.preventDefault();reveal.setPointerCapture(e.pointerId);show()}
   reveal.oncontextmenu=e=>e.preventDefault()
   reveal.onlostpointercapture=hide
   reveal.onblur=hide
   reveal.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)show()}}
   reveal.onkeyup=hide
  }
 }
 function show(){
  if(!game?.hand||open||document.hidden)return
  if(stale||navigator.onLine===false){toast('请等待网络恢复，同步后再看牌');link.sync();return}
  open=true
  const faceEl=document.getElementById('privateFace')
  const delay=!game.playMode&&feedback()?0:night()&&!seen&&!game.sent?3000:500
  const button=document.getElementById('reveal')
  const reveal=()=>{
   if(!open||!button.isConnected||document.hidden||stale||!game.hand)return
   button.classList.remove('holding')
   faceEl.innerHTML=face()
   faceEl.hidden=false
  }
  if(!delay)return reveal()
  button.style.setProperty('--hold-ms',delay+'ms')
  button.classList.add('holding')
  holdTimer=setTimeout(reveal,delay)
 }
 function hide(){
  if(!open)return
  open=false;clearTimeout(holdTimer)
  if(document.getElementById('privateFace')?.hidden){
   if(night()&&!seen&&!game.sent)toast('请保持按住，直到卡牌显示后再松手')
  }
  else seen=true
  const el=document.getElementById('privateFace')
  if(el){el.hidden=true;el.replaceChildren()}
  if(game)draw()
 }
 for(const event of ['pointerup','pointercancel','pagehide','blur','offline'])window.addEventListener(event,hide)
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stale=true;hide()}})
 surface.onclick=async e=>{
  const b=e.target.closest('[data-key]')
  if(!b||locked||!game)return
  const {key,val}=b.dataset
  if(key==='profile'||key==='createProfile'){
   const newName=surface.querySelector('#newProfile')?.value.trim()
   if(key==='createProfile'&&!newName)return toast('请填写昵称')
   locked=true
   try{
    const payload=key==='profile'?{profile:game.directory[+val]}:{newName}
    if(!await link.call('join',{step:game.step,...payload})&&net.textContent)toast(net.textContent)
   }finally{locked=false}
   return
  }
  if(key==='wechat'){useWechat=true;draw();return}
  if(key==='copyLink'){await invite(true);return}
  if(key==='restartPair'&&game.revoked){localStorage.removeItem(storage);location.reload();return}
  if(['pause','pair','cancelPair'].includes(key)){
   const ok=await link.call(key,{step:game.step,value:+val})
   if(!ok&&net.textContent)toast(net.textContent)
   return
  }
  if(key==='home'){location.assign('./');return}
  if(key==='invite'){await invite();return}
  if(key==='pick'||key==='equip'){choose(key,+val);return}
  if(key==='follow'){follow=+val;draw();return}
  if(key==='cancel'){pending=null;draw();return}
  if(key==='confirm'&&!pending)return
  if(key==='quest'&&val==='fail'&&game.hand.side!=='邪恶'){net.textContent='当前身份只能打出成功牌';return}
  if(key!=='confirm'){
   const value=key==='vote'?val==='yes':key==='quest'?val:+val
   let name=b.textContent
   if(['kill','lake','blade'].includes(key)&&value)name=value+'号 '+game.names[value-1]
   if(key==='propose'){
    const d=currentDraft()
    name='确认 '+d.team.join('、')+' 号出征'+(d.holder?'，由 '+d.holder+' 号持剑':'')+'？'
   }
   if(key==='release')name='释放 '+val+' 号的座位？'
   if(key==='claim'&&myStatement())name=(myStatement().kind==='lake'?'女神':'用剑')+' → '+label(myStatement().to)+' · '+b.textContent
   if(key==='ready'&&follow)name='已选 '+label(follow)+' · 完成夜间行动'
   if(key==='kill')name='刺杀 '+name
   if(key==='lake')name='查验并传给 '+name
   if(key==='blade'&&value)name='翻转 '+name+' 的任务牌'
   if(key==='claim'&&!myStatement())name='公开声明 · '+name
   pending={action:key,value,name,step:game.step,kind:myStatement()?.kind}
   if(key==='ready'&&game.playMode==='online'&&game.nightCover&&game.neutral.length&&!follow)pending.value=game.seat%game.names.length+1 // Older rooms require a dummy selection.
   if(key==='propose')Object.assign(pending,currentDraft())
   if(!['join','leave'].includes(key)){draw();return}
  }
  locked=true
  const a=pending;pending=null
  if(writing)await writing
  if(game?.step===a.step){
   const ok=await link.call(a.action,{kind:a.kind,value:a.value,step:a.step,team:a.team,holder:a.holder})
   if(ok){
    const hints={blade:a.value?'已翻转 · 按住查看原牌':'本轮未用剑',lake:'女神已传递 · 按住查看查验结果',vote:'投票已提交',quest:'任务牌已提交',claim:'公开声明已提交',propose:'队伍已确认'}
    if(game.playMode){
     if(a.value)delete hints.blade
     delete hints.lake
    }
    if(hints[a.action])toast(hints[a.action])
   }
  }
  locked=false;draw()
 }
 function setTheme(){
  const night=localStorage.realmStyle==='midnight'
  document.body.dataset.theme=night?'midnight':'paper'
  document.querySelector('meta[name=theme-color]').content=night?'#091423':'#f6e9cd'
  document.getElementById('look').setAttribute('aria-label',night?'切换到纸色':'切换到夜色')
 }
 document.getElementById('look').onclick=()=>{localStorage.realmStyle=document.body.dataset.theme==='midnight'?'paper':'midnight';setTheme()}
 window.addEventListener('storage',e=>{if(e.key==='realmStyle'||e.key===null)setTheme()})
 if(!/^[0-9a-f]{32}$/.test(id)){net.textContent='请用手机扫描圆桌上的二维码';return}
 try{
  setTheme()
  const token=localStorage.getItem(storage)||HandLink.key()
  localStorage.setItem(storage,token)
  link=HandLink.connect(id,token,g=>{
   if(game?.step!==g.step){queued=null;draft=null;historyOpen=false}
   if(!game||game.step!==g.step||game.seat!==g.seat||g.sent){pending=null;follow=0;seen=false}
   const same=game?.step===g.step&&game.seat===g.seat&&game.stage===g.stage
   const holding=same&&(open||document.getElementById('transfer')?.open&&g.sent===game.sent&&
    !g.seatRequests?.length&&!game.seatRequests?.length)
   game=g
   RoomVoice.update(g,player)
   RoomVoice.network(true)
   if(!holding&&!(writing&&same&&g.stage==='team'&&g.seat===g.l))draw()
  },(t,closed,lost)=>{
   net.textContent=t
   if(lost!==undefined){stale=lost;RoomVoice.network(!lost)}
   if(lost)hide()
   if(closed){document.querySelector('.onlineRole')?.remove();RoomVoice.update(null);open=false;speechSummary.replaceChildren();surface.replaceChildren();game=null;localStorage.removeItem(storage)}
  })
  link.sync()
 }catch{net.textContent='浏览器无法保存座位，请允许本地存储后重扫'}
})()
