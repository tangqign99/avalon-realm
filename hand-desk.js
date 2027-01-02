const HandDesk=(()=>{
 let link,room='',creating=false,notice='',closed=false,script,clock
 const secret=id=>'handHost:'+id
 const phases={lobby:'扫码入座',night:'夜间确认',team:'队长组队',talk:'圆桌发言',vote:'组队表决',tally:'公开票型',quest:'任务出牌',blade:'王者之剑',bladeClaim:'用剑声明',result:'任务结算',lake:'湖中女神',lakeClaim:'查验声明',draw:'兰斯洛特 · 抽牌',flip:'兰斯洛特',kill:'刺杀梅林',done:'终局揭晓'}
 function status(t,ended){
  notice=t;if(ended)closed=true
  if(el('handConnection'))el('handConnection').textContent=t
  if(ended)render()
 }
 function bind(){
  if(room===g.handId&&link)return
  link?.stop();link=null
  const id=room=g.handId,token=store.getItem(secret(id))
  closed=!token;notice=token?'':'本机缺少房主凭证'
  if(!token||g.stage==='done')return
  link=HandLink.connect(id,token,h=>{
   if(g?.handId!==id)return
   if(!h.playMode&&h.step===g.step&&['team','talk'].includes(g.stage))return
   // Seat updates must not reset the captain chosen locally before the deal.
   if(!h.playMode&&g.stage==='lobby'&&h.stage==='lobby'){h.l=g.l;h.lady=g.lady}
   const {handId,game_id,player_ids,party,timing,seconds}=g
   g={roles:[],handId,game_id,player_ids,party,timing,seconds,...h}
   if(h.openRoster&&h.profiles){
    g.player_ids=h.profiles.map(p=>{
     if(!p)return null
     if(!db.registry.players.some(x=>x.player_id===p.id))registerName(p.name).player_id=p.id
     return p.id
    })
    delete g.profiles
   }
   if(!h.playMode&&g.stage==='talk'&&timing)g.talkClock={pos:0,until:Date.now()+seconds*1000}
   save();render()
  },status)
  link.sync()
 }
 async function create(config,ids){
  if(g||creating)return
  const b=document.querySelector('[data-play="'+config.playMode+'"]'),title=b?.innerHTML
  const token=HandLink.key()
  config.nightCover=config.playMode!=='online';config.speechClaims=true;config.autoTimeouts=true
  creating=true
  if(b){b.disabled=true;b.textContent='正在开桌…'}
  try{
   if(config.playMode==='online'){
    config.owner=HandLink.key()
    if(typeof syncing!=='undefined'&&syncing)await syncing
    if(g||page!=='home')return
    const list=activeNames(),ids=seatIDs(list)
    config.directory=list.map((name,j)=>({name,id:ids[j]}))
   }
   const {game:h,id}=await HandLink.request({action:'create',config,token})
   if(g||page!=='home'){await HandLink.request({action:'close',id,token});return}
   if(config.directory&&!h.openRoster){
    await HandLink.request({action:'close',id,token})
    throw Error('房间服务尚未支持自主入座')
   }
   store.setItem(secret(id),token)
   if(config.owner)store.setItem('privateHand:'+id,config.owner)
   if(!h.openRoster){db.lastSeats=ids.slice();db.registry.draft=[];db.names=h.names.join(' ')}
   db.undo=[]
   g={roles:[],...h,l:config.first,lady:config.lady,handId:id,game_id:registryId(),player_ids:ids,timing:config.timing,seconds:config.seconds,party:gathering()?.end?undefined:gathering()?.id}
   save()
   if(config.owner)return enter()
   show('play');cue('start')
  }catch(e){tablePrompt(e.message||'未能创建房间')}
  finally{creating=false;if(b){b.disabled=false;b.innerHTML=title}}
 }
 function enter(){location.assign('./hand.html#'+g.handId)}
 function joinURL(){
  const url=new URL('./hand.html',location.href)
  if(window.handPreviewHost&&['localhost','127.0.0.1'].includes(url.hostname))url.hostname=window.handPreviewHost
  url.hash=g.handId
  return url.href
 }
 function qr(){
  if(!window.qrcode){
   if(!script){
    script=document.createElement('script');script.src='qrcode.js'
    script.onload=()=>{
     if(g?.handId&&g.stage==='lobby')render()
     const slot=document.querySelector('.handResume .handQR')
     if(slot&&g?.handId)slot.innerHTML=qr()
    }
    script.onerror=()=>{script=null;status('二维码加载失败，可复制下方链接')}
    document.head.append(script)
   }
   return '正在生成二维码…'
  }
  const q=qrcode(0,'M');q.addData(joinURL());q.make();return q.createSvgTag(5,20)
 }
 async function copy(){
  try{await navigator.clipboard.writeText(joinURL());status('已复制入座链接')}
  catch{window.prompt('长按复制入座链接',joinURL())}
 }
 function reopen(){
  const d=document.createElement('dialog')
  d.className='handResume'
  d.innerHTML='<h2>扫码回座</h2><div class="handQR">'+qr()+'</div>'+
   '<p>原浏览器扫码自动回座。'+(g.playMode?'<br>换设备时，扫码后点自己的座位号。<br>由原页面确认，掉线时可暂停后在圆桌确认。':'')+'</p>'+
   '<form method="dialog"><button type="button">复制链接</button><button>关闭</button></form>'
  d.querySelector('button').onclick=copy
  d.onclose=()=>d.remove()
  document.body.append(d);d.showModal()
 }
 function send(action,value){
  if(!link||closed)return
  const payload={value,step:g.step}
  if(action==='propose')Object.assign(payload,{team:g.team,holder:g.holder,discuss:!!g.timing})
  link.call(action,payload)
 }
 function leave(){
  const id=g.handId
  tablePrompt(closed?'退出本地圆桌？':'解散本桌？所有手机将退出，未归档记录会丢失。',async()=>{
   if(g?.handId!==id)return
   if(!closed){
    try{await HandLink.request({action:'close',id,token:store.getItem(secret(id))})}
    catch(e){if(!e.closed){status(e.message);return}}
   }
   if(g?.handId!==id)return
   clearInterval(clock);link?.stop();link=null;room='';store.removeItem(secret(id));g=null;db.undo=[];save();show('home')
  })
 }
 function complete(){
  const id=g.handId
  archive()
  if(!g){link?.stop();link=null;room='';store.removeItem(secret(id))}
 }
 const next=title=>g.playMode?'':cta(title,"HandDesk.send('next')")
 const person=i=>'<span class="deskWho">'+seatFace(i)+'<span>'+esc(g.names[i-1])+'</span></span>'
 const faces=ids=>'<div class="deskFaces">'+ids.map(i=>'<span>'+seatFace(i)+esc(g.names[i-1])+'</span>').join('')+'</div>'
 function roster(){
  return '<div class="deskRoster">'+seats().map(i=>'<button class="'+(g.joined[i-1]?'seated':'')+'" onclick="HandDesk.release('+i+')" '+(!g.joined[i-1]?'disabled':'')+'>'+seatFace(i)+
   '<b>'+esc(g.names[i-1])+'</b><small>'+(g.joined[i-1]?'✓ 已入座':'等待扫码')+'</small></button>').join('')+'</div>'
 }
 function release(i){
  tablePrompt('释放 '+seatName(i)+' 的座位，允许重新扫码？',()=>send('release',i))
 }
 function lobby(){
  const n=g.joined.filter(Boolean).length,all=n===g.names.length
  return '<section class="deskLobby"><article class="deskInvite"><small>线下同桌　/　公共圆桌</small><h2>扫码领取私人手牌</h2>'+
   '<div class="handQR">'+qr()+'</div><b>圆桌 '+g.handId.slice(0,6).toUpperCase()+'</b><p>每人用自己的手机扫码，选择座位。<br>面对面发言，手牌只在手机上查看。</p>'+
   btn('复制入座链接','HandDesk.copy()')+'</article><article class="deskSeats"><div class="deskHead"><h2>玩家入座</h2><b>'+n+' / '+g.names.length+'</b></div>'+
   HandLink.pairInbox(g)+roster()+'<p>点已入座的玩家可释放座位。请在发牌前核对名单。</p>'+nightRoster()+
   captainPanel()+
   (all?phaseClock()+cta('立即发牌', "HandDesk.send('deal',g.l)"):'<big><button disabled>等待 '+(g.names.length-n)+' 人入座</button></big>')+'</article></section>'
 }
 let choosingCaptain=false
 async function captain(n){
  if(g?.stage!=='lobby'||closed||choosingCaptain||document.querySelector('.dieStage'))return
  const id=g.handId,winner=n||rollSeat(g.names.length)
  const panel=document.querySelector('.deskSeats .captainActions')
  if(!panel)return
  stopSample()
  nvmEnsure()
  choosingCaptain=true
  panel.setAttribute('aria-busy','true')
  try{
   if(g.playMode){
    if(!await link.call('captain',{value:winner,step:g.step}))return
   }else{
    g.l=winner
    if(g.lady)g.lady=winner===1?g.names.length:winner-1
    save();render()
   }
   if(g?.handId!==id||g.stage!=='lobby'||g.l!==winner||!document.querySelector('.deskSeats .castDie'))return
   if(n)cue('crown')
   else throwCaptainDie(g,winner)
  }finally{
   choosingCaptain=false
   panel.removeAttribute('aria-busy')
  }
 }
 function clockStep(op){
  const t=g.talkClock
  if(!t)return
  if(op==='pause'){
   if(t.until){t.left=Math.max(0,t.until-Date.now());t.until=0}
   else t.until=Date.now()+t.left
  }else{
   if(g.timing===2&&op==='next')t.pos=(t.pos+1)%g.names.length
   t.until=Date.now()+g.seconds*1000
  }
  save();render()
 }
 function timer(){
  const t=g.talkClock
  if(!t)return ''
  const who=g.timing===2?seatName((g.l+t.pos)%g.names.length+1)+' 发言':'全体发言'
  return '<div class="deskTime"><b>'+who+'</b><strong id="handTimer"></strong>'+btn(t.until?'暂停':'继续',"HandDesk.clockStep('pause')")+btn(g.timing===2?'下一位':'重置',"HandDesk.clockStep('next')")+'</div>'
 }
 function tickTime(){
  const t=g?.talkClock,b=el('handTimer')
  if(!t||!b)return
  const left=Math.max(0,Math.ceil((t.until?t.until-Date.now():t.left)/1000))
  b.textContent=clockText(left);b.classList.toggle('red',left<=10)
 }
 function team(){
  if(g.playMode){
   const hint=g.revising?'队长正在重选队员':g.stage==='team'?'队长正在手机上组队':g.speaker?person(g.speaker)+' 发言':'全体发言'
   return '<div class="linehead liveHead"><h2>'+icon('crown')+seatFace(g.l)+esc(g.names[g.l-1])+' · 队长</h2>'+phaseClock()+'</div>'+
    '<div class="deskPicking">'+grid(seats(),'team',()=>'')+'</div>'+
    (g.declarations?.length?prompt('等待 '+g.declarations.map(x=>person(x.from)+' '+(x.kind==='lake'?'女神':'用剑')+'声明').join('、')):'')+prompt(hint+(g.sword?(g.holder?'　·　'+person(g.holder)+' 持剑':'　·　待授剑'):''))
  }
  const full=g.team.length===size(),ready=full&&(!g.sword||canHold(g.holder))
  return timer()+'<div class="linehead"><h2>'+icon('crown')+seatFace(g.l)+esc(g.names[g.l-1])+' · 队长</h2><span>第 '+(1+g.logs.filter(x=>x.r===g.r).length)+' 次提案</span></div>'+
   grid(seats(),'team',i=>'teamTap('+i+')')+(full&&g.sword?swordChoices(g.l):'')+
   (ready?cta(g.timing&&g.stage==='team'?'确认名单 · 开始发言':'确认名单 · 手机投票',"HandDesk.send('propose')"):'<big><button disabled>'+(full?'请指定持剑者':'还需选择 '+(size()-g.team.length)+' 名队员')+'</button></big>')
 }
 function prompt(t){return '<p class="deskInstruction">'+t+'</p>'}
 function phaseName(){
  if(g.speechClaims&&g.stage==='bladeClaim')return '查看原牌'
  if(g.speechClaims&&g.stage==='lakeClaim')return '查看查验结果'
  return phases[g.stage]
 }
 function phaseClock(){
  if(!g.deadline)return ''
  const t={lobby:'自动发牌',team:g.revising?'队长重选':'组队',talk:g.speaker&&g.speaker!==g.l?'下一位发言':g.timing===2?'队长重选':'开始投票',tally:'公布票型',result:'任务结算',flip:'进入下一轮'}
  return '<div class="deskTime">'+(t[g.stage]||phaseName())+'<strong id="handDeadline"></strong></div>'
 }
 function progress(n){
  return '<div class="deskMeter"><progress max="'+n+'" value="'+g.received+'"></progress><b>'+g.received+' / '+n+'</b></div>'
 }
 function controls(){
  const n=g.names.length,a=g.logs.at(-1),c=g.checks.at(-1)
  const hero='<h2>'+phaseName()+'</h2>'
  const cardTeam=faces(g.team)+(g.sword&&g.holder?prompt(person(g.holder)+' 持剑'):'')
  switch(g.stage){
   case 'night':return hero+nightRoster()+(g.playMode==='online'?prompt('请在各自手机上确认身份和开局视野。'):g.playMode?
    prompt('全员同时低头，遮住屏幕。按住卡牌 3 秒，一次看完身份和夜间视野。<br>松手盖牌后，'+(g.neutral.length?'每人选一位其他玩家，再':'')+'确认完成，等全员结束后一起抬头。'):
    prompt('请在手机上查看身份和夜间视野，确认后自动开局。')+progress(n))
   case 'team':case 'talk':return team()
   case 'vote':return hero+cardTeam+prompt('请全员在手机上投票，收齐后同时公布。')+progress(n)
   case 'tally':{
    const idle=g.abstain||[],yes=n-g.no.length-idle.length,pass=yes*2>n
    return hero+cardTeam+'<div class="deskVotes">'+seats().map(i=>'<span class="'+(idle.includes(i)?'':g.no.includes(i)?'red':'blue')+'">'+seatFace(i)+'<small>'+esc(g.names[i-1])+'</small>'+(idle.includes(i)?'弃权':g.no.includes(i)?'反对':'赞成')+'</span>').join('')+'</div>'+
     prompt(yes+' 赞成 · '+g.no.length+' 反对 · '+(idle.length?idle.length+' 弃权 · ':'')+(pass?'通过':'否决'))+next(pass?'进入任务出牌':g.logs.filter(x=>x.r===g.r).length>=(g.timing===2?3:5)?'连续否决 · 结算':'队长交接')
   }
   case 'quest':return hero+cardTeam+prompt('出征队员请在手机上秘密出牌。')+progress(g.team.length)
   case 'blade':return hero+cardTeam+prompt('请 '+person(g.holder)+' 在手机上决定是否用剑')
   case 'bladeClaim':return hero+prompt(person(g.holder)+' 翻转了 '+person(g.target)+' 的任务牌，'+(g.speechClaims?'等待持剑人查看原牌。':'请在手机上声明。'))
   case 'result':return '<h2 class="'+(a.ok?'blue':'red')+'">任务'+(a.ok?'成功':'失败')+'</h2>'+HandLink.missionCards(a)+
    prompt('成功 '+(a.team.length-a.f)+' 张 · 失败 '+a.f+' 张')+(a.target?prompt('用剑 '+person(a.holder)+' → '+person(a.target)+' · '+(swordClaims[a.claim]||'待发言声明')):'')+next('确认结果 · 继续')
   case 'lake':return hero+prompt('请 '+person(g.lady)+' 在手机上选择查验对象')
   case 'lakeClaim':return hero+prompt(person(c.from)+' 已传给 '+person(c.to)+(g.speechClaims?' · 等待查看结果':' · 等待公开声明'))
   case 'draw':return hero+HandLink.spread(g,person)
   case 'flip':if(g.draw)return hero+HandLink.spread(g,person)+next('进入下一轮')
    return hero+'<span class="cardArt '+(g.deck.at(-1)?'swap':'empty')+'"></span>'+prompt(g.deck.at(-1)?'阵营互换':'阵营不变')+next('进入下一轮')
   case 'kill':return hero+prompt('三次任务成功，等待刺客在手机上指认梅林。')
   case 'done':return '<h2>'+g.w+'方胜利</h2>'+prompt(esc(g.why))+'<div class="deskRoster">'+seats().map(i=>'<span>'+seatFace(i)+'<b>'+esc(g.names[i-1])+'</b><small>'+g.roles[i-1]+'</small></span>').join('')+'</div>'+cta('保存战报 · 结束本局','HandDesk.complete()')
  }
 }
 function draw(){
  bind()
  if(g.stage!=='lobby'||closed)document.querySelector('dialog.captainPicker[open]')?.close()
  const online=g.playMode==='online'
  const header='<div class="deskTop"><b>'+(online?'线上房间':'线下同桌')+' · '+g.handId.slice(0,6).toUpperCase()+'</b><span id="handConnection" role="status">'+esc(notice)+'</span>'+
   (!g.automatic&&g.playMode&&!g.paused&&!['lobby','done'].includes(g.stage)&&!closed?btn('暂停对局',"HandDesk.send('pause')"):'')+
   (!g.paused&&!closed?HandLink.manageBar(g):'')+
   (!g.automatic&&!['lobby','done'].includes(g.stage)&&!closed?btn('扫码回座','HandDesk.reopen()'):'')+btn('◐','theme()')+(g.automatic&&!closed&&!['lobby','done'].includes(g.stage)?'':btn(closed?'退出':'解散本桌','HandDesk.leave()'))+'</div>'
  const journal='<article class="journal"><div class="journalCaption">'+icon('bookOpen')+'提案记录 <small>'+g.logs.length+' 次</small><div class="journalActions"><button class="clearTrack" aria-label="取消高亮" onclick="markJournal(0)" hidden></button></div></div>'+roundLog()+'</article>'
  const powers=g.stage==='night'?'':'<div class="powers">'+lanceUI()+checks(g)+'</div>'
  clearInterval(clock)
  if(g.paused){
   el('ui').innerHTML=header+'<section><article class="onlineResume">'+HandLink.pausePanel(g,phases[g.stage],!closed)+'</article></section>'
   if(!closed)HandLink.wirePair(g,link)
   return
  }
  if(online&&g.stage!=='done'){
   el('ui').innerHTML=header+'<article class="onlineResume"><h2>线上房间</h2>'+HandLink.pairInbox(g)+prompt(g.names.length+' 人局 · '+phases[g.stage])+
    (closed?'':cta('返回我的手牌','HandDesk.enter()')+btn('复制邀请链接','HandDesk.copy()'))+'</article>'
   if(!closed)HandLink.wirePair(g,link)
   return
  }
  el('ui').innerHTML=header+(g.stage==='lobby'?lobby():'<section class="game inGame handGame">'+scoreBand()+
   '<div class="playColumn">'+(['team','talk'].includes(g.stage)?'':phaseClock())+'<article class="controls handControl '+(g.stage==='talk'?'team':g.stage)+'">'+controls()+'</article></div>'+
   '<div class="councilSide">'+journal+powers+'</div></section>')
  if(!closed)HandLink.wirePair(g,link)
  if(g.deadline){
   const tick=()=>HandLink.tick(g,el('handDeadline'))
   tick();clock=setInterval(tick,250)
  }
  if(g.talkClock){tickTime();clock=setInterval(tickTime,500)}
 }
 return {create,draw,send,copy,reopen,release,captain,leave,complete,clockStep,enter}
})()
