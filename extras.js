const el=id=>document.getElementById(id)
const allRoles=['梅林','派西维尔','忠臣','莫甘娜','刺客','莫德雷德','奥伯伦','爪牙','正义兰斯洛特','邪恶兰斯洛特','混子']

function adjacentSpeaker(reverse){
 const n=g.names.length
 return (g.l+(reverse?-2:0)+n)%n
}
function selectSpeaker(reverse){
 g.counter=reverse;g.firstSpeaker=adjacentSpeaker(reverse);if(g.stage==='prepare')return beginSpeech()
 save();render()
}
function speechOrder(){
 if(g.timing!==2)return ''
 return '<div class="firstVoice"><span>首位发言</span>'+[1,0].map(reverse=>{
  const id=adjacentSpeaker(reverse)+1
  return '<button type="button" class="'+(g.firstSpeaker===adjacentSpeaker(reverse)?'on':'')+'" aria-pressed="'+(g.firstSpeaker===adjacentSpeaker(reverse))+'" onclick="selectSpeaker('+reverse+')">'+(reverse?'↶ ':'↷ ')+person(id)+'</button>'
 }).join('')+'</div>'
}
function speechSetup(){return '<h2>'+icon('crown')+person(g.l)+' · 选择发言顺序</h2>'+speechOrder()+'<p>点击首位发言人开始计时，队长最后发言</p>'}
function propose(){if(g.timing===2){delete g.firstSpeaker;delete g.counter;return next('prepare')}if(g.timing)beginSpeech();else next('vote')}
function beginSpeech(){
 primeClock()
 const n=g.names.length,first=adjacentSpeaker(g.counter),dir=g.counter?-1:1
 checkpoint();g.speech={order:g.timing===1?[0]:seats().map((_,i)=>(first+i*dir+n)%n+1),pos:0,seconds:g.seconds,until:Date.now()+1000*g.seconds}
 g.stage='speech';cue('bell',.18);refresh()
}
function left(){let s=g.speech;return s.until?Math.max(0,Math.ceil((s.until-Date.now())/1000)):s.left}
function clockText(v){return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0')}
function clockChange(type){
 if(g?.stage!=='speech'||!g.speech)return
 primeClock()
 let s=g.speech,v=left()
 if(type==='pause'){if(s.until){s.left=v;s.pauseMs=Math.max(0,s.until-Date.now());s.until=0}else{s.until=Date.now()+(s.pauseMs??1000*v);delete s.pauseMs}}
 else if(type==='restart'){s.until=Date.now()+1000*s.seconds}
 else if(type==='reset'){if(!read('editSeconds')||!el('editSeconds').reportValidity())return;g.seconds=s.seconds=+read('editSeconds');s.until=Date.now()+s.seconds*1000}
 else{checkpoint();if(++s.pos>=s.order.length){g.stage=g.timing===2?'revise':'vote';delete g.speech;cancelCountdown()}else s.until=Date.now()+s.seconds*1000}
 refresh()
}
function clockUI(){
 let s=g.speech,i=s.order[s.pos]
 return '<h2>'+(i?person(i):'全体')+' 发言</h2><p>'+s.order.filter(Boolean).map((v,k)=>'<span class="speaker '+(k<s.pos?'past':k===s.pos?'now':'')+'">'+chip(v)+(k<s.pos?'✓':'')+'</span>').join(' ')+'</p><div id="clock" style="--remain:'+(360*left()/s.seconds)+'deg">'+clockText(left())+'</div>'+timerBar(s)+speechBar()+cta(i?(s.pos<s.order.length-1?'下一位发言':'结束发言，调整队伍'):'提前进入投票',"clockChange('next')")+(i&&s.pos<s.order.length-1?'<p>计时结束后自动切换下一位</p>':'')
}
function tick(){
 if(!watch&&g?.stage==='speech'&&g.speech.until)syncClockAudio()
 if(page!=='play'){if(!watch&&g?.stage==='speech'&&g.speech.until&&left()===0)clockChange('next');return}
 if(el('elapsed'))el('elapsed').textContent=clockText(Math.floor(((g.end||Date.now())-g.date)/1000))
 if(g?.stage==='speech'&&el('clock')){let v=left();el('clock').textContent=clockText(v);el('clock').style.setProperty('--remain',(360*v/g.speech.seconds)+'deg');el('clock').classList.toggle('urgent',v<=10&&v>0&&!!g.speech.until);if(!v&&g.speech.until)clockChange('next')}
 if(el('assassinTime'))el('assassinTime').textContent=clockText(Math.floor((Date.now()-(g.killStart||Date.now()))/1000))
}
function checks(h){return lakeLedger(h)+swordLedger(h)}
function privatePanel(){
 if(watch)return ""
 return '<details class="hunt"><summary>'+icon('privateEye')+'梅林推理</summary><div id="huntBody">'+huntBody()+'</div></details>'
}
function knownKey(){return 'knownEvil-'+(g.game_id||g.date)}
function knownSeats(){
 const picked=JSON.parse(sessionStorage.getItem(knownKey())||'[]')
 return [...new Set(picked)].filter(i=>Number.isInteger(i)&&i>=1&&i<=g.names.length).slice(0,g.bad.length)
}
function markKnown(i){
 const known=knownSeats()
 if(known.includes(i))known.splice(known.indexOf(i),1)
 else if(known.length<g.bad.length)known.push(i)
 sessionStorage.setItem(knownKey(),JSON.stringify(known))
 const panel=el('huntBody')
 const expanded=new Set([...panel.querySelectorAll('details[open][data-seat]')].map(d=>d.dataset.seat))
 panel.innerHTML=huntBody()
 for(const d of panel.querySelectorAll('details[data-seat]'))if(expanded.has(d.dataset.seat))d.open=true
}
function rankMerlin(names,logs,known){
 const final=logs.filter(a=>a.f!=null&&a.ok).length>=3
 const candidates=names.map((_,j)=>j+1).filter(i=>!known.includes(i))
 const counts={},votes=[]
 for(const a of logs){
  counts[a.r]=(counts[a.r]||0)+1
  if(a.unknown||!Array.isArray(a.no)||!Array.isArray(a.team)||!a.team.length)continue
  if([a.no,a.team].some(ids=>new Set(ids).size!==ids.length||ids.some(j=>!Number.isInteger(j)||j<1||j>names.length)))continue
  const evil=a.team.filter(i=>known.includes(i))
  votes.push({a,num:counts[a.r],evil,knownYes:known.filter(i=>!a.no.includes(i)).length})
 }
 if(!known.length||candidates.length<2||!votes.length)return {final,rank:[]}
 const rank=candidates.map(i=>{
  const steps=votes.map(({a,num,evil,knownYes})=>{
   const risk=evil.length>0,against=a.no.length,agree=names.length-against
   const yes=+!a.no.includes(i),on=a.team.includes(i)
   const other=candidates.filter(j=>j!==i&&!a.no.includes(j)).length
   // A known opponent on the team fixes the direction of the evidence in both phases.
   const delta=risk?(yes?-against:agree)/names.length:
    final?(other/(candidates.length-1)-knownYes/known.length)*(2*yes-1):
    on?0:yes-agree/names.length
   const why=risk?(yes?'减去全桌反对率':'加上全桌赞成率'):
    final?'其余候选 '+other+'/'+(candidates.length-1)+' · 已知席 '+knownYes+'/'+known.length:
    on?'本人在队，不计分':'无已知席 · 全桌 '+agree+'/'+names.length
   const evidence=(yes?'赞成':'反对')+(risk?'让反方 '+evil.join('、')+' 号上车':'未带已知反方的提案')
   const split=agree===against?'赞反各半':yes?(agree>against?'多数赞成':'少数赞成'):
    against>agree?'多数反对，区分度低':against===1?'唯一反对':'少数反对'
   const salient=!yes&&risk&&agree>against
   const context=agree+' 赞 '+against+' 反 · '+split+(on?' · 本人在队':'')
   return {r:a.r,num,yes,why,delta,evidence,context,salient,team:a.team.join('、')}
  })
  return {i,steps,score:steps.reduce((s,v)=>s+v.delta,0)}
 }).sort((a,b)=>b.score-a.score)
 for(const v of rank)v.place=rank.findIndex(x=>Math.abs(x.score-v.score)<1e-7)+1
 return {final,rank}
}
function huntBody(){
 const known=knownSeats(),limit=g.bad.length
 const controls='<p>点选已知反方（含自己）　'+known.length+' / '+limit+' · 仅本机</p><div class="suspects">'+seats().map(i=>'<button aria-pressed="'+known.includes(i)+'" '+(!known.includes(i)&&known.length>=limit?'disabled':'')+' onclick="markKnown('+i+')">'+seatFace(i)+esc(g.names[i-1])+'</button>').join('')+'</div>'
 if(!g.good.includes('梅林'))return '本局未配置梅林'
 if(!known.length)return controls
 const {final,rank}=rankMerlin(g.names,g.logs,known)
 if(!rank.length)return controls+'<p>等待完整投票记录。</p>'
 const top=rank.filter(v=>v.place===1)
 const lead=top.length===rank.length?'全员同分，暂时无法区分':top.length>1?'并列第一 · '+top.map(v=>v.i+'号').join('、'):'首选 · '+top[0].i+'号 '+esc(g.names[top[0].i-1])
 const fmt=x=>Math.abs(x)<.0005?'0':(x>0?'+':'')+x.toFixed(3)
 const rule=final?'三次任务成功后':'未满三次任务成功'
 const explain=final?'其余候选赞成率减去已知反方赞成率。本人赞成加上差值，反对减去差值。':'本人在队不计分。队外按本人票（赞成 1、反对 0）减全桌赞成率计分。'
 const step=t=>'<div class="huntStep'+(t.salient?' salient':'')+'" title="'+esc('队伍 '+t.team+' · '+t.why)+'"><span>'+
  roundTitle(t.r)+'第'+t.num+'提 · '+esc(t.evidence)+'<small>'+esc(t.context)+'</small></span><b>'+fmt(t.delta)+'</b></div>'
 const candidate=x=>{
  const key=x.steps.filter(t=>t.salient),other=x.steps.filter(t=>!t.salient)
  return '<details class="huntRank" data-seat="'+x.i+'"><summary><small>'+x.place+'</small>'+seatFace(x.i)+'<span>'+esc(g.names[x.i-1])+'</span>'+
   (key.length?'<small class="huntCount">少数反对 '+key.length+' 次</small>':'')+'<b>'+fmt(x.score)+'</b></summary>'+
   key.map(step).join('')+(key.length&&other.length?'<details data-seat="more-'+x.i+'"><summary>其余 '+other.length+' 次提案</summary>'+other.map(step).join('')+'</details>':other.map(step).join(''))+'</details>'
 }
 return controls+'<p><b>'+lead+'</b> · '+rank[0].steps.length+' 次提案</p>'+
 (known.length!==limit?'<p>只按已选的反方座号判断。</p>':'')+
 (top.length===1&&rank[0].score-rank[1].score<.1?'<p>前两名相差不足 0.1 分，谨慎判断。</p>':'')+
 rank.map(candidate).join('')+
 '<details><summary>推理依据 · '+rule+'</summary>'+
 (g.mode?'<p>建议标记开局看到的红兰。当前勾选用于整局复算，翻牌后不会自动更换座号。</p>':'')+
 '<p>有已选反方上车时，反对加全桌赞成率，赞成扣全桌反对率。反对的人越少，加分越多。过半赞成时标记为少数反对。</p><p>没有已选反方上车时，'+explain+'</p><p>计入被否决的提案。分数仅供排序，不代表身份概率。</p></details>'
}
function moreTools(){
 return g.stage==='done'?'':'<details class="strike"><summary>'+icon('blades')+'拍刀</summary><div class="strikeActions">'+btn(icon('blades')+' 刺杀梅林','enterKill()')+'<details><summary>提前结束对局</summary>'+btn('正义方胜','forceEnd(true)')+btn('邪恶方胜','forceEnd(false)')+'</details></div></details>'
}

function enterKill(){stop();checkpoint();g.killStart=Date.now();g.stage='kill';refresh()}
function forceEnd(yes){tablePrompt('按此胜方提前结束并补录身份？',()=>{stop();checkpoint();end(yes?'正义':'邪恶','提前结束');refresh()})}
function failChips(a,i){
 const marked=(a.by||'').split(' ').filter(Boolean)
 return '<section class="failSeats"><strong>'+roundTitle(a.r)+'<small>失败票 '+marked.length+'/'+a.f+'</small></strong><div>'+a.team.map(n=>'<button aria-pressed="'+marked.includes(String(n))+'" onclick="markFail('+i+','+n+')">'+seatFace(n)+'<span>'+esc(g.names[n-1])+'</span></button>').join('')+'</div></section>'
}
function markFail(i,n){let a=g.logs[i],list=(a.by||'').split(' ').filter(Boolean);n=String(n);if(list.includes(n))list=list.filter(x=>x!==n);else if(list.length<a.f)list.push(n);a.by=list.join(' ');save();render()}
function followUI(){return g.neutral?.length?'<label>混子跟随<select onchange="g.follow=+this.value;refresh()">'+opt(['未知',...seats().map(seatName)],g.follow||0)+'</select></label>':''}

let lastView='',oldCount=0
function setTheme(){if(document.body)document.body.dataset.theme=store.realmStyle==='midnight'?'midnight':'paper';document.getElementById?.('playerFrame')?.contentWindow?.syncTheme?.();document.getElementById?.('warFrame')?.contentWindow?.syncTheme?.()}
function theme(){store.realmStyle=document.body.dataset.theme==='paper'?'midnight':'paper';setTheme()}
window.addEventListener('storage',event=>{
 if(event.key==='realmStyle'||event.key===null)setTheme()
})
function paint(rewinding=false){
 const view=page+'-'+(g?.stage||'')+'-'+(g?.r||0)+'-'+(g?.speech?.pos||0)
 const change=lastView&&view!==lastView,action=page==='play'&&lastView.startsWith('play-')
 const n=g?.logs?.length||0
 const ui=el('ui')
 const scroll=typeof window.scrollY==='number'?window.scrollY:0
 draw();setTheme();if(!watch&&page==='play')Portraits.board(g)
 if(document.body){
 const section=ui?.querySelector('section')||document.querySelector('section')
 document.body.dataset.phase=page==='play'?g.stage:page
 if(change||rewinding)document.querySelectorAll?.('.flash').forEach(node=>node.remove())
 if(change&&section&&!rewinding)section.classList.add('arrive')
 if(change&&!action)window.scrollTo(0,0)
 if(action&&change&&scroll>80)document.querySelector('.controls')?.scrollIntoView({block:'start'})
 if(action&&change&&!rewinding){
 let a=g.logs.at(-1)
 let label=g.w?g.w+'方胜利':n>oldCount&&a?a.f===null?'组队否决':a.ok?'任务成功':'任务失败':g.stage==='quest'?'投票通过':g.stage==='kill'?'刺杀时刻':''
 if(label){
 let flash=document.createElement('div');flash.className='flash '+(/邪恶|失败|否决/.test(label)?'loss':'');flash.innerHTML=crest+'<b>'+label+'</b><small>抵抗组织 阿瓦隆</small>';
 flash.setAttribute('role','status');document.body.append(flash);setTimeout(()=>flash.remove(),1500)
 }
 }
 }
 lastView=view;oldCount=n
}


function nightRoster(){
 return '<div class="nightRoster">'+[g.good,g.bad,g.neutral||[]].map((group,k)=>group.length?
  '<div class="'+['blue','red','neutral'][k]+'">'+group.map((role,i)=>
   '<span><i class="castImage" style="'+rolePortraitStyle(matchPortrait(group,i+1))+'"></i>'+esc(role)+'</span>'
  ).join('')+'</div>':'').join('')+'</div>'
}
function nightRoom(){
 if(typeof NV==='undefined')return ''
 state.activeRoles=[...g.good,...g.bad,...(g.neutral||[])].map(voiceRole)
 return '<div class="moonDisk">'+icon('moon')+'</div><small>N I G H T　/　夜间主持</small><h2>夜幕降临</h2>'+nightRoster()+captainPanel()+cta('进入夜间行动语音播报','openNightVoice(false)')+cta('天亮 · 开始记录　→',"stop();next('team')")
}

function extrasForReport(h){
 return (h.stage==='speech'&&h.speech?'<p>当前发言 · '+(h.speech.order[h.speech.pos]||'全体')+' '+(h.speech.order[h.speech.pos]?'号':'')+'</p>':'')+(h.kill?'<p>刺杀目标 · '+h.kill+' 号</p>':'')
}





function captainBadge(n){
 return '<span class="captainBadge">'+icon('crown')+seatFace(n)+'</span>'
}
function captainPanel(){
 const die='<svg class="rollDie" viewBox="0 0 48 48" aria-hidden="true"><path fill="#acaeb4" d="M3 16Q3 12 7 10L21 3Q24 2 27 3L41 10Q45 12 45 16V32Q45 36 41 38L27 45Q24 46 21 45L7 38Q3 36 3 32Z"/><path fill="#e4e5e9" d="M3 16Q3 13 7 15L21 22Q24 23 24 27V42Q24 46 20 44L7 38Q3 36 3 32Z"/><path fill="white" d="M6 11 21 3Q24 2 27 3L42 11Q45 13 41 15L27 22Q24 23 21 22L7 15Q3 13 6 11"/><g fill="#19191e"><g transform="matrix(1 .48 -1 .48 24 12.5)"><circle cx="-4" cy="-4" r="2"/><circle cx="4" cy="-4" r="2"/><circle cx="-4" cy="4" r="2"/><circle cx="4" cy="4" r="2"/></g><g transform="matrix(.88 .44 0 1 14 29.5)">'+[[-6,-6],[6,-6],[0,0],[-6,6],[6,6]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.4"/>').join('')+'</g><g transform="matrix(.88 -.44 0 1 34 29.5)"><circle cx="-6" cy="-6" r="2.4"/><circle r="2.4"/><circle cx="6" cy="6" r="2.4"/></g></g></svg>'
 return '<div class="captainPanel"><div class="captainLegend">首任队长</div><div class="captainActions"><button class="captainChoice" onclick="pickCaptain()" aria-haspopup="dialog" aria-label="手选队长，当前 '+seatName(g.l)+'">'+captainBadge(g.l)+'<span class="captainText" aria-live="polite"><b>'+esc(g.names[g.l-1])+'</b><small>手动选择　⌄</small></span></button><button class="castDie" onclick="captain(0)">'+die+'掷骰选队长</button></div></div>'
}
function pickCaptain(){
 const d=document.createElement('dialog')
 d.className='captainPicker'
 d.innerHTML='<h2>选择首任队长</h2><div>'+seats().map(i=>'<button aria-pressed="'+(i===g.l)+'">'+seatFace(i)+esc(g.names[i-1])+'</button>').join('')+'</div><button>取消</button>'
 document.body.append(d);d.onclose=()=>d.remove()
 d.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>{d.close();if(j<g.names.length)captain(j+1)})
 d.showModal()
}
// Reject the incomplete tail of the byte range, so each seat has exactly floor(256/n) outcomes.
function rollSeat(n,source=crypto){
 if(!Number.isInteger(n)||n<6||n>10)throw RangeError('需要 6 至 10 个座位')
 return randomIndex(n,source)+1
}
function randomIndex(n,source=crypto){
 const byte=new Uint8Array(1),limit=256-256%n
 do{source.getRandomValues(byte)}while(byte[0]>=limit)
 return byte[0]%n
}
function captain(i){
 if(g?.stage!=='night'||document.querySelector('.dieStage'))return
 stopSample()
 const random=!i,n=g.names.length,winner=i||rollSeat(n)
 g.l=winner
 if(g.lady)g.lady=winner===1?n:winner-1
 refresh()
 if(random)throwCaptainDie(g,winner);else cue('crown')
}
function dieFaces(n,result){
 // Draw from the entire table first. The remaining labels are cosmetic.
 const pool=Array.from({length:n},(_,i)=>i+1).filter(i=>i!==result)
 const labels=[result]
 while(labels.length<6)labels.push(pool.splice(randomIndex(pool.length),1)[0])
 const axes=[[0,0,1],[0,0,-1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0]]
 return axes.map(([x,y,z],i)=>{
  const normal=[x,y,z],right=z?[z,0,0]:[-y,x,0],up=z?[0,1,0]:[0,0,1]
  const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>normal.map((v,j)=>.71*(v+a*right[j]+b*up[j])))
  return {points,normal,right,up,num:labels[i]}
 })
}
function drawCaptainDie(ctx,faces,result,motion){
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 const target=faces.find(f=>f.num===result)
 const rx=motion*4*Math.PI-.29,ry=motion*3*Math.PI-.16,rz=motion*Math.PI*2
 function rotate(p){
  const x=dot(p,target.right),y=dot(p,target.up),z=dot(p,target.normal)
  const a=x*Math.cos(rz)-y*Math.sin(rz),b=x*Math.sin(rz)+y*Math.cos(rz)
  const c=a*Math.cos(ry)+z*Math.sin(ry),d=z*Math.cos(ry)-a*Math.sin(ry)
  return [c,b*Math.cos(rx)-d*Math.sin(rx),d*Math.cos(rx)+b*Math.sin(rx)]
 }
 const visible=faces.map(f=>({...f,light:rotate(f.normal)})).filter(f=>f.light[2]>.001)
 // Orthographic rounded box. Trace at lower resolution while tumbling.
 const size=motion>.003?192:480,scale=size*.415
 const surface=ctx.dieSurface||(ctx.dieSurface=document.createElement('canvas'))
 if(surface.width!==size)surface.width=surface.height=size
 const paint=surface.getContext('2d'),image=paint.createImageData(size,size)
 const [a,b,c]=rotate([1,0,0]),[d,e,f]=rotate([0,1,0]),[h,i,j]=rotate([0,0,1])
 for(let row=0;row<size;row++){
  const y=(size/2-row-.5)/scale
  for(let col=0;col<size;col++){
   const x=(col+.5-size/2)/scale
   const A=x*a+y*b,B=x*d+y*e,C=x*h+y*i
   // Start on the bounding cube so grazing rays reach the narrow side faces.
   let z=Math.min(1.24,c?(.71*Math.sign(c)-A)/c:Infinity,f?(.71*Math.sign(f)-B)/f:Infinity,j?(.71*Math.sign(j)-C)/j:Infinity)
   for(let step=0;step<48&&z>=-1.24;step++){
    const u=A+z*c,v=B+z*f,w=C+z*j
    const p=u-Math.max(-.51,Math.min(.51,u)),q=v-Math.max(-.51,Math.min(.51,v)),r=w-Math.max(-.51,Math.min(.51,w))
    const len=Math.sqrt(p*p+q*q+r*r)
    if(len>.201){z-=len-.2;continue}
    const nx=(p*a+q*d+r*h)/len,ny=(p*b+q*e+r*i)/len,nz=(p*c+q*f+r*j)/len
    const gloss=Math.pow(Math.max(0,-.27*nx+.45*ny+.851*nz),42)
    const light=162+80*nz+27*ny-32*nx+37*gloss+9*y-5*x
    const k=(row*size+col)*4
    image.data[k]=light;image.data[k+1]=light+1;image.data[k+2]=light+5;image.data[k+3]=255
    break
   }
  }
 }
 paint.putImageData(image,0,0)
 ctx.clearRect(0,0,480,480);ctx.drawImage(surface,0,0,480,480)
 ctx.save();ctx.translate(240,240);ctx.scale(480*.415,-480*.415)
 for(const face of visible){
  const [x,y,z]=face.light,u=rotate(face.right),v=rotate(face.up)
  ctx.save();ctx.transform(u[0],u[1],-v[0],-v[1],.71*x,.71*y)
  ctx.scale(.01,.01)
  ctx.font='bold '+(face.num===10?82:108)+'px Arial, sans-serif'
  const label=String(face.num),m=ctx.measureText(label)
  const left=(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2
  const baseline=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2
  ctx.fillStyle='#ffffffa0';ctx.fillText(label,left,baseline+1)
  const ink=ctx.createLinearGradient(0,-42,0,42)
  ink.addColorStop(0,'#08090c');ink.addColorStop(.35,'#24252a');ink.addColorStop(1,'#060609')
  ctx.fillStyle=ink;ctx.fillText(label,left,baseline)
  if(face.num===6||face.num===9)ctx.fillRect(-10,43,20,2)
  ctx.restore()
 }
 ctx.restore()
 return visible.reduce((a,b)=>a.light[2]>b.light[2]?a:b).num
}
function throwCaptainDie(game,winner){
 const trigger=document.querySelector('.castDie'),origin=trigger.querySelector('.rollDie').getBoundingClientRect()
 const layer=document.createElement('div'),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
 layer.className='dieStage';layer.innerHTML='<div class="dieShadow"></div><canvas width="480" height="480" aria-hidden="true"></canvas><div role="status"></div>'
 document.body.append(layer)
 const canvas=layer.querySelector('canvas'),ctx=canvas.getContext('2d'),shadow=layer.firstElementChild
 const bounds=canvas.getBoundingClientRect(),dx=origin.x+origin.width/2-bounds.x-bounds.width/2,dy=origin.y+origin.height/2-bounds.y-bounds.height/2
 const faces=dieFaces(game.names.length,winner),start=performance.now()
 if(!reduced){cue('dice');reelCaptain()}
 function frame(now){
  if(game!==g||g.stage!=='night'||!trigger.isConnected){layer.remove();return}
  const t=reduced?1:Math.min(1,(now-start)/1320),u=Math.min(1,t/.68),bounce=Math.max(0,(t-.68)/.32)
  const height=4*u*(1-u)*Math.min(innerHeight*.23,165)+Math.abs(Math.sin(bounce*2*Math.PI))*42*(1-bounce)
  canvas.style.transform='translate('+dx*(1-u)**2+'px,'+(dy*(1-u)**2-height)+'px) scale('+(1-.86*(1-u)**3)+')'
  shadow.style.opacity=String(.55-height/400)
  const top=drawCaptainDie(ctx,faces,winner,(1-t)**2)
  if(t<1)return requestAnimationFrame(frame)
  layer.lastElementChild.textContent='首任队长　'+top+' 号 · '+game.names[top-1]
  cue('crown');layer.classList.add('landed')
  setTimeout(()=>layer.remove(),reduced?750:1080)
 }
 requestAnimationFrame(frame)
}

function declarations(last=g.r-1){
 const c=g.checks?.find(c=>c.r===last&&!c.confirmed),a=g.logs.find(a=>a.r===last&&a.f!==null&&a.holder&&a.target!==0&&!a.confirmed)
 if(!c&&!a)return ''
 return '<div class="declare"><h3>第'+'〇一二三四五'[last]+'轮 · 公开声明</h3>'+(c?statementCard(c,false,last):'')+(a?statementCard(a,true,last):'')+'</div>'
}
const swordClaims=['待录入','称原牌为成功','称原牌为失败','拒绝声明']
function recordClaim(sword,v,note=false,r=g.r-1){
 const row=(sword?g.logs:g.checks).find(a=>a.r===r&&(!sword||a.f!==null))
 if(note)row.note=v;else row.claim=+v
 save();publish()
}

function setRecipient(sword,n,r=g.r-1){
 const row=(sword?g.logs:g.checks).find(a=>a.r===r&&(!sword||a.f!==null))
 if(sword)row.target=n||null
 else{row.to=n;let holder=n||row.from;for(const later of g.checks.filter(c=>c.r>r)){later.from=holder;if(later.to===holder){later.to=0;later.claim=0;later.confirmed=false}holder=later.to||holder}g.lady=holder}
 row.claim=0;refresh()
}

function timerBar(s){
 const name=s.seconds%60===0?s.seconds/60+' 分钟':s.seconds<60?s.seconds+' 秒':clockText(s.seconds)
 const glyph=d=>'<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>'
 return '<div class="timerBar"><button class="pauseKey" onclick="clockChange(&quot;pause&quot;)">'+(s.until?glyph('M8 5v14M16 5v14')+'暂停':glyph('M6 4l13 8-13 8Z')+'继续')+'</button><button class="durationKey" aria-expanded="false" aria-controls="durationForm" onclick="const panel=el(&quot;durationForm&quot;);panel.hidden=!panel.hidden;this.setAttribute(&quot;aria-expanded&quot;,!panel.hidden);if(!panel.hidden)el(&quot;editSeconds&quot;).select()">'+name+glyph('M5 16L16 5l3 3L8 19l-4 1Z M14 7l3 3')+'</button><button title="重新计时" aria-label="按当前时长重新计时" onclick="clockChange(&quot;restart&quot;)">'+glyph('M4 10a8 8 0 1 1 1 7M4 4v6h6')+'</button></div><form id="durationForm" hidden onsubmit="event.preventDefault();clockChange(&quot;reset&quot;)">'+(g.timing===1?minuteButtons(s.seconds):'')+'<label>自定义<input oninput="syncMinutes(this)" id="editSeconds" required type="number" inputmode="numeric" min="5" max="3600" value="'+s.seconds+'"> 秒</label><button type="submit">应用并重计</button></form>'
}

function roundView(b,r){
 const book=b.closest('.book'),h=book?db.history[Number(book.dataset.match)]:g
 const rows=h?.logs.filter(a=>a.r===r),last=rows?.at(-1)
 if(!last)return
 const d=document.createElement('dialog')
 d.className='roundSheet';d.setAttribute('aria-label',roundTitle(r))
 const result=last.f===null?'未发车':last.ok?'✓ 成功':'× 失败'
 const outcome='<strong class="'+(last.ok?'blue':'red')+'">'+result+(last.f?' · '+last.f+' 失败票':'')+'</strong>'
 const line=(img,from,to,label)=>'<div class="roundRelic">'+emblem(img)+'<span>'+chip(from)+(to?' → '+chip(to):'')+'</span><b>'+esc(label)+'</b></div>'
 const checks=(h.checks||[]).filter(c=>c.r===r).map(c=>line('lake',c.from,c.to,['待声明','称正义','称邪恶','拒绝声明'][c.claim]||'未声明')+(c.note?'<p>'+esc(c.note)+'</p>':'')).join('')
 const swap=h.mode&&typeof h.deck?.[r-1]==='boolean'?'<div class="roundRelic">'+emblem('shift')+'<span>兰斯洛特</span><b>'+(h.deck[r-1]?'阵营互换':'不变')+'</b></div>':''
 d.innerHTML='<div class="roundTop"><h2>'+roundTitle(r)+'</h2>'+outcome+'<button aria-label="关闭">×</button></div>'+
 rows.map((a,j)=>'<div class="roundAttempt"><div class="roundHeading"><small>#'+(j+1)+'</small><span>'+icon('crown')+chip(a.l)+' → '+a.team.map(chip).join('')+'</span><b>'+(a.unknown?'':(h.names.length-a.no.length)+' : '+a.no.length+'　')+(a.f===null?'否决':'发车')+'</b></div>'+
 (a.unknown?'<p>票型未收录</p>':'<div class="roundVotes">'+h.names.map((n,k)=>'<span class="'+(a.no.includes(k+1)?'nay':'aye')+'" title="'+esc(n)+'">' +chip(k+1)+' '+(a.no.includes(k+1)?'×':'✓')+'</span>').join('')+'</div>')+
 (a.holder?line('sword',a.holder,a.target,a.f===null?'否决':a.target===0?'未使用':a.claim?swordClaims[a.claim]:a.target?'已翻转':'待录入'):'')+'</div>').join('')+missionSummary(last)+checks+swap+
 (book&&last.by?'<p>出败座号　'+esc(last.by)+'</p>':'')
 d.onclose=()=>d.remove();d.querySelector('button').onclick=()=>d.close();document.body.append(d);d.showModal()
}




