const el=id=>document.getElementById(id)
const allRoles=['梅林','派西维尔','忠臣','莫甘娜','刺客','莫德雷德','奥伯伦','爪牙','正义兰斯洛特','邪恶兰斯洛特','混子']

function speechOrder(){
 if(g.timing!==2)return ''
 return '<details><summary>发言顺序 · '+person((g.firstSpeaker??g.l%g.names.length)+1)+(g.counter?' 逆时针':' 顺时针')+'</summary><select onchange="g.firstSpeaker=+this.value;save();render()">'+opt(seats().map(seatName),g.firstSpeaker??g.l%g.names.length)+'</select><select onchange="g.counter=+this.value;save();render()">'+opt(['顺时针','逆时针'],g.counter||0)+'</select></details>'
}
function speechSetup(){return speechOrder()+cta('进入发言','beginSpeech()')}
function propose(){if(g.timing)beginSpeech();else next('vote')}
function beginSpeech(){
 primeClock()
 const n=g.names.length,first=g.firstSpeaker??(g.l%n),dir=g.counter?-1:1
 checkpoint();g.speech={order:g.timing===1?[0]:seats().map((_,i)=>(first+i*dir+n)%n+1),pos:0,seconds:g.seconds,until:Date.now()+1000*g.seconds}
 g.stage='speech';refresh()
}
function left(){let s=g.speech;return s.until?Math.max(0,Math.ceil((s.until-Date.now())/1000)):s.left}
function clockText(v){return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0')}
function clockChange(type){
 let s=g.speech,v=left()
 if(type==='pause'){if(s.until){s.left=v;s.until=0}else s.until=Date.now()+1000*v}
 else if(type==='restart'){s.until=Date.now()+1000*s.seconds}
 else if(type==='reset'){if(!read('editSeconds')||!el('editSeconds').reportValidity())return;g.seconds=s.seconds=+read('editSeconds');s.until=Date.now()+s.seconds*1000}
 else{checkpoint();if(type==='end'||++s.pos>=s.order.length){g.stage='vote';delete g.speech}else s.until=Date.now()+s.seconds*1000}
 refresh()
}
function clockUI(){
 let s=g.speech,i=s.order[s.pos]
 return '<h2>'+(i?person(i):'全体')+' 发言</h2><p>'+s.order.filter(Boolean).map((v,k)=>'<span class="speaker '+(k<s.pos?'past':k===s.pos?'now':'')+'">'+chip(v)+(k<s.pos?'✓':'')+'</span>').join(' ')+'</p><div id="clock" style="--remain:'+(360*left()/s.seconds)+'deg">'+clockText(left())+'</div>'+timerBar(s)+cta(i&&s.pos<s.order.length-1?'下一位发言':'提前进入投票',"clockChange('next')")+(i?btn('结束所有发言',"clockChange('end')")+btn('调整队伍',"next('revise')"):'')+(i&&s.pos<s.order.length-1?'<p>计时结束后自动切换下一位</p>':'')
}
function tick(){
 if(!watch&&g?.stage==='speech'&&g.speech.until)clockCue(left())
 if(page!=='play'){if(!watch&&g?.stage==='speech'&&g.speech.until&&left()===0)clockChange('next');return}
 if(el('elapsed'))el('elapsed').textContent=clockText(Math.floor(((g.end||Date.now())-g.date)/1000))
 if(g?.stage==='speech'&&el('clock')){let v=left();el('clock').textContent=clockText(v);el('clock').style.setProperty('--remain',(360*v/g.speech.seconds)+'deg');el('clock').classList.toggle('urgent',v<=10);if(!v&&g.speech.until)clockChange('next')}
 if(el('assassinTime'))el('assassinTime').textContent=clockText(Math.floor((Date.now()-(g.killStart||Date.now()))/1000))
}
function checks(h){return lakeLedger(h)+swordLedger(h)}
function privatePanel(){
 const choices=['未知',...new Set([...g.good,...g.bad,...(g.neutral||[])])]
 return '<details><summary>私人推理 · 仅本机</summary>'+seats().map(i=>'<label>'+person(i)+'<select style="width:55%" onchange="predict('+i+',this.value)">'+opt(choices,choices.indexOf(g.guesses?.[i]))+'</select></label>').join('')+'<p id=prob>'+probability()+'</p><textarea placeholder="发言笔记" oninput="g.memo=this.value;save()">'+esc(g.memo||'')+'</textarea></details>'
}
function predict(i,v){let choices=['未知',...new Set([...g.good,...g.bad,...(g.neutral||[])])];(g.guesses??={})[i]=choices[v];save();el('prob').textContent=probability()}
function moreTools(){
 return g.stage==='done'?'':privatePanel()+'<details><summary>局中刺杀与提前结束</summary>'+btn('刺客亮明身份',"enterKill()")+btn('正义方胜','forceEnd(true)')+btn('邪恶方胜','forceEnd(false)')+'</details>'
}
function enterKill(){stop();checkpoint();g.killStart=Date.now();g.stage='kill';refresh()}
function forceEnd(yes){tablePrompt('按此胜方提前结束并补录身份？',()=>{stop();checkpoint();end(yes?'正义':'邪恶','提前结束');refresh()})}
function failChips(a,i){return '<p>'+roundTitle(a.r)+' · 最终失败牌 '+a.f+' 张</p>'+a.team.map(n=>btn(person(n),'markFail('+i+','+n+')',(a.by||'').split(' ').includes(String(n)))).join('')}
function markFail(i,n){let a=g.logs[i],list=(a.by||'').split(' ').filter(Boolean);n=String(n);if(list.includes(n))list=list.filter(x=>x!==n);else if(list.length<a.f)list.push(n);a.by=list.join(' ');save();render()}
function followUI(){return g.neutral?.length?'<label>混子跟随<select onchange="g.follow=+this.value;refresh()">'+opt(['未知',...seats().map(seatName)],g.follow||0)+'</select></label>':''}

let lastView='',oldCount=0
function setTheme(){if(document.body)document.body.dataset.theme=store.realmStyle==='midnight'?'midnight':'paper';document.getElementById?.('playerFrame')?.contentWindow?.syncTheme?.();document.getElementById?.('warFrame')?.contentWindow?.syncTheme?.()}
function theme(){store.realmStyle=document.body.dataset.theme==='paper'?'midnight':'paper';setTheme()}
function paint(rewinding=false){
 const view=page+'-'+(g?.stage||'')+'-'+(g?.r||0)+'-'+(g?.speech?.pos||0)
 const change=lastView&&view!==lastView,action=page==='play'&&lastView.startsWith('play-')
 const n=g?.logs?.length||0
 const ui=el('ui')
 const scroll=typeof window.scrollY==='number'?window.scrollY:0
 draw();setTheme()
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


function nightRoom(){
 if(typeof NV==='undefined')return ''
 state.activeRoles=[...g.good,...g.bad,...(g.neutral||[])].map(voiceRole)
 return '<div class="moonDisk">'+icon('moon')+'</div><small>N I G H T　/　夜间主持</small><h2>夜幕降临</h2><div class="castline">'+[g.good,g.bad,g.neutral||[]].map((group,k)=>'<span>'+[...new Set(group)].map(r=>esc(r)+(group.filter(t=>t===r).length>1?' ×'+group.filter(t=>t===r).length:'')).join(' · ')+'</span>').join('')+'</div>'+captainPanel()+cta('进入夜间行动语音播报','openNightVoice(false)')+cta('天亮 · 开始记录　→',"stop();next('team')")
}
function probability(){
 let possible=[...g.good,...g.bad,...(g.neutral||[])]
 for(let r of Object.values(g.guesses||{})){if(r==='未知')continue;let i=possible.indexOf(r);if(i<0)return '身份预测与阵容冲突';possible.splice(i,1)}
 return possible.length?'未标注座位中正义方占比 '+Math.round(100*possible.filter(r=>g.good.includes(r)).length/possible.length)+'% · 按初始身份':'已全部标注'
}
function shareImage(c,h){
 const uri=c.toDataURL(),a=document.createElement('a');a.download='抵抗组织 阿瓦隆-'+h.date+'.png';a.href=uri
 let dlg=document.createElement('dialog');dlg.innerHTML='<img alt="战报预览"><footer><button>保存 PNG</button><button>系统分享</button><button>关闭</button></footer>'
 document.body.append(dlg);dlg.querySelector('img').src=uri
 const [dl,share,close]=dlg.querySelectorAll('button');dl.onclick=()=>a.click();close.onclick=()=>dlg.close();share.hidden=true
 if(navigator.canShare)c.toBlob(blob=>{let data={files:[new File([blob],a.download,{type:'image/png'})]};if(navigator.canShare(data)){share.hidden=false;share.onclick=()=>navigator.share(data).catch(()=>{})}})
 dlg.onclose=()=>dlg.remove();dlg.showModal()
}

function extrasForReport(h){
 return (h.stage==='speech'&&h.speech?'<p>当前发言 · '+(h.speech.order[h.speech.pos]||'全体')+' '+(h.speech.order[h.speech.pos]?'号':'')+'</p>':'')+(h.kill?'<p>刺杀目标 · '+h.kill+' 号</p>':'')
}





let cuePlayer,cueKey=''
const cueFiles={30:'3kirmp',10:'3xcag',3:'48fi',2:'48j5',1:'48f9'}
function primeClock(){
 if(typeof Audio==='undefined')return
 cuePlayer??=new Audio()
 cuePlayer.src=NV_AU_SILENT
 cuePlayer.play().catch(()=>{})
}
function clockCue(v){
 if(!cueFiles[v]||typeof Audio==='undefined')return
 const key=g.speech.until+'-'+v
 if(key===cueKey)return
 cueKey=key
 cuePlayer??=new Audio()
 cuePlayer.src='voice/xiaoxiao/'+cueFiles[v]+'.mp3';cuePlayer.volume=.64;cuePlayer.preservesPitch=true;cuePlayer.playbackRate=v>3?.85:.93
 cuePlayer.play().catch(()=>{if(window.speechSynthesis)window.speechSynthesis.speak(new SpeechSynthesisUtterance(v+(v>=10?'秒':'')))})
}
function captainPanel(){
 const die='<svg class="rollDie" viewBox="0 0 48 48" aria-hidden="true"><path fill="#fff1cc" d="M24 2 45 13 24 25 3 13Z"/><path fill="#edbe75" d="M3 15 23 27V47L3 35Z"/><path fill="#ffdda4" d="M25 27 45 15V35L25 47Z"/><g fill="#743315">'+[[24,13],[9,24],[17,37],[31,37],[35,31],[39,25]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.4"/>').join('')+'</g></svg>'
 return '<div class="captainPanel"><div class="captainLegend">首任队长</div><div class="captainActions"><button class="captainChoice" onclick="pickCaptain()" aria-haspopup="dialog" aria-label="手选队长，当前 '+seatName(g.l)+'"><span class="seal">'+icon('crown')+g.l+'</span><span class="captainText" aria-live="polite"><b>'+esc(g.names[g.l-1])+'</b><small>手动选择　⌄</small></span></button><button class="castDie" onclick="captain(0)">'+die+'掷骰选队长</button></div></div>'
}
function pickCaptain(){
 const d=document.createElement('dialog')
 d.className='captainPicker'
 d.innerHTML='<h2>选择首任队长</h2><div>'+seats().map(i=>'<button aria-pressed="'+(i===g.l)+'"><b>'+i+'</b>'+esc(g.names[i-1])+'</button>').join('')+'</div><button>取消</button>'
 document.body.append(d);d.onclose=()=>d.remove()
 d.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>{d.close();if(j<g.names.length)captain(j+1)})
 d.showModal()
}
function captain(i){
 if(g.stage!=='night')return;stopSample()
 g.l=i||1+Math.floor(Math.random()*g.names.length)
 if(g.lady)g.lady=g.l===1?g.names.length:g.l-1
 refresh()
 if(!i&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
 document.querySelector('.rollDie')?.animate?.([{transform:'rotate(-35deg)'},{transform:'translateY(-10px) rotate(185deg) scale(1.16)'},{transform:'rotate(360deg)'}],{duration:1350,easing:'ease-out'})
 reelCaptain()
 }
}
function declarations(last=g.r-1){
 const c=g.checks?.find(c=>c.r===last),a=g.logs.find(a=>a.r===last&&a.f!==null&&a.holder&&a.target!==0)
 if(!c&&!a)return ''
 return '<div class="declare"><h3>第'+'〇一二三四五'[last]+'轮 · 公开声明</h3>'+(c?statementCard(c,false,last):'')+(a?statementCard(a,true,last):'')+'</div>'
}
const swordClaims=['未声明','称原牌为成功','称原牌为失败']
function recordClaim(sword,v,note=false,r=g.r-1){
 const row=(sword?g.logs:g.checks).find(a=>a.r===r&&(!sword||a.f!==null))
 if(note)row.note=v;else row.claim=+v
 save();publish()
}

function setRecipient(sword,n,r=g.r-1){
 const row=(sword?g.logs:g.checks).find(a=>a.r===r&&(!sword||a.f!==null))
 if(sword)row.target=n||null
 else{row.to=n;let holder=n||row.from;for(const later of g.checks.filter(c=>c.r>r)){later.from=holder;if(later.to===holder){later.to=0;later.claim=0}holder=later.to||holder}g.lady=holder}
 row.claim=0;refresh()
}

function timerBar(s){
 const name=s.seconds%60===0?s.seconds/60+' 分钟':s.seconds<60?s.seconds+' 秒':clockText(s.seconds)
 const glyph=d=>'<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>'
 return '<div class="timerBar"><button class="pauseKey" onclick="clockChange(&quot;pause&quot;)">'+(s.until?glyph('M8 5v14M16 5v14')+'暂停':glyph('M6 4l13 8-13 8Z')+'继续')+'</button><button class="durationKey" aria-expanded="false" aria-controls="durationForm" onclick="const panel=el(&quot;durationForm&quot;);panel.hidden=!panel.hidden;this.setAttribute(&quot;aria-expanded&quot;,!panel.hidden);if(!panel.hidden)el(&quot;editSeconds&quot;).select()">'+name+glyph('M5 16L16 5l3 3L8 19l-4 1Z M14 7l3 3')+'</button><button title="重新计时" aria-label="按当前时长重新计时" onclick="clockChange(&quot;restart&quot;)">'+glyph('M4 10a8 8 0 1 1 1 7M4 4v6h6')+'</button></div><form id="durationForm" hidden onsubmit="event.preventDefault();clockChange(&quot;reset&quot;)"><label><input id="editSeconds" required type="number" inputmode="numeric" min="5" max="3600" value="'+s.seconds+'"> 秒</label><button type="submit">应用并重计</button></form>'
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
 const checks=(h.checks||[]).filter(c=>c.r===r).map(c=>line('lake',c.from,c.to,['未声明','称正义','称邪恶'][c.claim]||'未声明')+(c.note?'<p>'+esc(c.note)+'</p>':'')).join('')
 const swap=h.mode&&typeof h.deck?.[r-1]==='boolean'?'<div class="roundRelic">'+emblem('shift')+'<span>兰斯洛特</span><b>'+(h.deck[r-1]?'阵营互换':'不变')+'</b></div>':''
 d.innerHTML='<div class="roundTop"><h2>'+roundTitle(r)+'</h2>'+outcome+'<button aria-label="关闭">×</button></div>'+
 rows.map((a,j)=>'<div class="roundAttempt"><div class="roundHeading"><small>#'+(j+1)+'</small><span>'+icon('crown')+chip(a.l)+' → '+a.team.map(chip).join('')+'</span><b>'+(a.unknown?'':(h.names.length-a.no.length)+' : '+a.no.length+'　')+(a.f===null?'否决':'发车')+'</b></div>'+
 (a.unknown?'<p>票型未收录</p>':'<div class="roundVotes">'+h.names.map((n,k)=>'<span class="'+(a.no.includes(k+1)?'nay':'aye')+'" title="'+esc(n)+'">' +chip(k+1)+' '+(a.no.includes(k+1)?'×':'✓')+'</span>').join('')+'</div>')+
 (a.holder?line('sword',a.holder,a.target,a.f===null?'否决':a.target===0?'未使用':a.claim?swordClaims[a.claim]:a.target?'已翻转':'待录入'):'')+'</div>').join('')+missionSummary(last)+checks+swap+
 (book&&last.by?'<p>出败座号　'+esc(last.by)+'</p>':'')
 d.onclose=()=>d.remove();d.querySelector('button').onclick=()=>d.close();document.body.append(d);d.showModal()
}
