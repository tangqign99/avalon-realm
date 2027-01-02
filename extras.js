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
function tintClock(v){
 const clock=el('clock')
 if(!clock)return
 clock.classList.toggle('urgent',v<=10&&v>0)
 clock.style.setProperty('--warning',Math.max(0,Math.min(10,11-v))*10+'%')
}
function tick(){
 if(!watch&&g?.stage==='speech'&&g.speech.until)syncClockAudio()
 if(page!=='play'){if(!watch&&g?.stage==='speech'&&g.speech.until&&left()===0)clockChange('next');return}
 if(el('elapsed'))el('elapsed').textContent=clockText(Math.floor(((g.end||Date.now())-g.date)/1000))
 if(g?.stage==='speech'&&el('clock')){let v=left();el('clock').textContent=clockText(v);el('clock').style.setProperty('--remain',(360*v/g.speech.seconds)+'deg');tintClock(v);if(!v&&g.speech.until)clockChange('next')}
 if(el('assassinTime'))el('assassinTime').textContent=clockText(Math.floor((Date.now()-(g.killStart||Date.now()))/1000))
}
function checks(h){return lakeLedger(h)+swordLedger(h)}
function privatePanel(){
 if(watch)return ""
 return '<details class="hunt"><summary>'+icon('privateEye')+'梅林推理</summary>'+SpeechReads.summaryButton()+'<div id="huntBody">'+huntBody()+'</div></details>'
}
// Use the night host's actual show-of-thumbs list. Never infer seats from final sides.
function merlinRoster(roles){
 const known=roles.flatMap((r,j)=>{
  const role=r==='莫德雷德的爪牙'?'爪牙':voiceRole(r)
  return role!=='奥伯伦'&&NV_EVIL_THUMB.includes(role)?[j+1]:[]
 })
 return {known,oberon:roles.indexOf('奥伯伦')+1,mordred:roles.indexOf('莫德雷德')+1}
}
function knownKey(){return (g.bad.includes('莫德雷德')?'merlinSight-':'knownEvil-')+(g.game_id||g.date)}
function knownLimit(){return merlinRoster(g.bad).known.length}
function knownSeats(){
 const picked=JSON.parse(sessionStorage.getItem(knownKey())||'[]')
 return [...new Set(picked)].filter(i=>Number.isInteger(i)&&i>=1&&i<=g.names.length).slice(0,knownLimit())
}
function specialSeat(role,known){
 const i=Number(sessionStorage.getItem(knownKey()+'-'+role))
 return g.bad.includes(role)&&seats().includes(i)&&!known.includes(i)?i:0
}
function markSpecial(role,i){
 const known=knownSeats()
 if(!['奥伯伦','莫德雷德'].includes(role)||!g.bad.includes(role)||known.includes(i))return
 if(i&&i===specialSeat(role==='奥伯伦'?'莫德雷德':'奥伯伦',known))return
 const key=knownKey()+'-'+role
 if(i===0)sessionStorage.removeItem(key)
 else if(seats().includes(i))sessionStorage.setItem(key,String(i))
 refreshHunt()
}
function markKnown(i){
 const known=knownSeats()
 if(known.includes(i))known.splice(known.indexOf(i),1)
 else if(known.length<knownLimit()&&seats().includes(i)&&i!==specialSeat('奥伯伦',known)&&i!==specialSeat('莫德雷德',known))known.push(i)
 sessionStorage.setItem(knownKey(),JSON.stringify(known))
 refreshHunt()
}
function refreshHunt(excluding){
 const panel=el('huntBody')
 const expanded=new Set([...panel.querySelectorAll('details[open][data-seat]')].map(d=>d.dataset.seat))
 panel.innerHTML=huntBody(excluding??!!panel.querySelector('.huntModes .excludeMode[aria-pressed=true]'))
 for(const d of panel.querySelectorAll('details[data-seat]'))if(expanded.has(d.dataset.seat))d.open=true
 if(excluding!==undefined)panel.querySelector('.huntModes [aria-pressed=true]').focus({preventScroll:true})
}
function rankMerlin(names,logs,known,oberon=0,mordred=0,roles=[]){
 // Mordred stays in the unseen voting baseline, but cannot be a candidate or a comparison peer.
 known=[...new Set([...known,oberon].filter(i=>i!==mordred&&Number.isInteger(i)&&i>=1&&i<=names.length))]
 const side=known.includes(oberon)?'可见反方（含奥伯伦）':'可见反方'
 const final=logs.filter(a=>a.f!=null&&a.ok).length>=3
 const unseen=names.map((_,j)=>j+1).filter(i=>!known.includes(i))
 const candidates=unseen.filter(i=>i!==mordred)
 const complete=known.length===3&&roles.includes('刺客')&&roles.includes('莫甘娜')&&!roles.includes('莫德雷德')
 const seven=complete&&names.length===7&&roles.includes('奥伯伦')&&known.includes(oberon)
 const eight=complete&&names.length===8&&roles.some(r=>r==='邪恶兰斯洛特'||r==='兰斯洛特(红)')
 const profile=seven?'7 人奥伯伦':eight?'8 人双兰':'通用规则'
 const counts={},votes=[]
 for(const a of logs){
  counts[a.r]=(counts[a.r]||0)+1
  if(a.unknown||!Array.isArray(a.no)||!Array.isArray(a.team)||!a.team.length)continue
  if([a.no,a.team].some(ids=>new Set(ids).size!==ids.length||ids.some(j=>!Number.isInteger(j)||j<1||j>names.length)))continue
  const evil=a.team.filter(i=>known.includes(i))
  votes.push({a,num:counts[a.r],evil,knownYes:known.filter(i=>!a.abstain?.includes(i)&&!a.no.includes(i)).length})
 }
 if(!known.length||candidates.length<2||!votes.length)return {final,rank:[],profile}
 const sight=roles.length?merlinRoster(roles):null
 const sightComplete=!!sight&&known.length===sight.known.length+Number(!!sight.oberon)&&(!sight.oberon||known.includes(oberon))
 const splitVotes=sightComplete?votes.filter(({a})=>a.no.length>0&&a.no.length<names.length):[]
 const rank=candidates.map(i=>{
  const steps=votes.map(({a,num,evil,knownYes},j)=>{
   const idle=a.abstain||[],active=names.length-idle.length
   const voters=unseen.filter(j=>!idle.includes(j)),visible=known.filter(j=>!idle.includes(j))
   if(idle.includes(i))return {r:a.r,num,why:'未参与表决',delta:0,evidence:'弃权',context:'弃权不计票型分',team:a.team.join('、'),clues:[],behavior:0,avoided:0}
   const risk=evil.length>0,against=a.no.length,agree=active-against
   const yes=+!a.no.includes(i),on=a.team.includes(i)
   const other=voters.filter(j=>j!==i&&!a.no.includes(j)).length
   let raw,why
   if(!final){
    raw=on?0:(risk?-1:1)*(yes-agree/active)
    why=on?'本人在队，该票记零':(risk?'队外反向计分':'队外正向计分')+' · 有效票赞成 '+agree+'/'+active
   }else if(risk&&agree===against){
    raw=yes?-.5:.5
    why='有可见反方上车，平票时反对加 0.5，赞成减 0.5'
   }else{
    let support=other,total=voters.length-1
    let label='其余未亮明席位赞成 '
    if(risk&&agree<against){
     // Give other candidates in the same team position a second vote.
     const peers=voters.filter(j=>a.team.includes(j)===on)
     support+=peers.filter(j=>!a.no.includes(j)).length
     total+=peers.length
     label=(on?'在队':'队外')+'同位置加权后赞成 '
    }
    raw=total&&visible.length?(support/total-knownYes/visible.length)*(2*yes-1):0
    why=label+support+'/'+total+' · '+side+'赞成 '+knownYes+'/'+visible.length
   }
   const delta=risk&&!yes?Math.max(0,raw):risk&&agree>against?Math.min(0,raw):raw
   // Only use consecutive proposals. Never bridge a missing ballot or a new round.
   const prev=votes[j-1]
   const first=a.r===1&&!yes&&known.length>=2&&knownYes===known.length
   const reduced=a.l===i&&prev&&prev.a.r===a.r&&prev.num+1===num&&prev.a.no.includes(i)&&
    prev.a.no.length*2>=names.length&&prev.evil.length>evil.length
   const clues=[]
   let behavior=0
   if(seven&&a.r===1&&a.l===i){
    behavior+=risk?-1:1
    clues.push('首轮组队'+(risk?'带了可见反方，组队分 −1':'未带可见反方，组队分 +1'))
   }
   if(eight&&a.r===1&&!risk&&on){
    behavior+=.5
    clues.push('首轮在没有可见反方的队伍中，行为分 +0.5')
   }
   if((seven||eight)&&prev&&prev.a.r===a.r&&prev.num+1===num&&!prev.a.abstain?.includes(i)&&prev.a.team.includes(i)===on&&
    prev.a.no.includes(i)!==a.no.includes(i)&&(yes?prev.evil.length>evil.length:prev.evil.length<evil.length)){
    behavior+=.5
    clues.push('与上提同在'+(on?'队内':'队外')+'，可见反方 '+prev.evil.length+' → '+evil.length+' 人，改投'+(yes?'赞成':'反对')+'，行为分 +0.5')
   }
   const avoided=a.l===i?(a.team.length-Number(on))*known.length/(names.length-1)-evil.length:0
   if(first)clues.push('首轮'+side+'全赞成，本人反对')
   if(reduced)clues.push('反对第'+prev.num+'提后接任队长，车上可见反方从 '+prev.evil.join('、')+' 号减至 '+(evil.length?evil.join('、')+' 号':'0 人'))
   const evidence=(yes?'赞成':'反对')+(risk?'让反方 '+evil.join('、')+' 号上车':'未带可见反方的提案')
   const split=agree===against?'赞反各半':yes?(agree>against?'多数赞成':'少数赞成'):
    against>agree?'多数反对，区分度低':against===1?'唯一反对':'少数反对'
   const salient=!yes&&risk&&agree>against
   const context=agree+' 赞 '+against+' 反 · '+split+(evil.includes(oberon)?' · '+oberon+' 号按奥伯伦计':'')+(on?' · 本人在队':'')+(raw!==delta?(yes?' · 赞成不加分':' · 反对不扣分'):'')
   return {r:a.r,num,yes,why,delta,evidence,context,salient,team:a.team.join('、'),first,reduced:!!reduced,clues,behavior,avoided}
  })
  const base=steps.reduce((s,v)=>s+v.delta,0)
  const bonus=steps.some(t=>t.first)&&steps.some(t=>t.reduced)?1:0
  const minority=steps.filter(t=>t.salient).length
  const behavior=steps.reduce((s,v)=>s+v.behavior,0)
  const avoided=steps.reduce((s,v)=>s+v.avoided,0)
  const contrast=sightComplete?merlinContrast(splitVotes,i,candidates):null
  return {i,steps,base,bonus,minority,behavior,avoided,contrast,score:base+bonus+behavior+(contrast?.extra||0)}
 })
 const compare=(a,b)=>Math.abs(a.score-b.score)>=1e-7?b.score-a.score:
  b.minority-a.minority||(Math.abs(a.avoided-b.avoided)<1e-7?0:b.avoided-a.avoided)
 rank.sort(compare)
 for(const v of rank){
  v.place=rank.findIndex(x=>compare(x,v)===0)+1
  v.tiebreak=rank.some(x=>Math.abs(x.score-v.score)<1e-7&&x.minority!==v.minority)
  v.leadTie=rank.some(x=>Math.abs(x.score-v.score)<1e-7&&x.minority===v.minority&&Math.abs(x.avoided-v.avoided)>=1e-7)
 }
 return {final,rank,profile}
}
function merlinContrast(votes,i,candidates){
 const risky=[],clean=[],own=[],peers=[]
 const mean=values=>values.length?values.reduce((s,x)=>s+x,0)/values.length:null
 for(const {a,evil} of votes){
  if(a.abstain?.includes(i)||!a.team.includes(i))continue
  const no=Number(a.no.includes(i))
  if(!evil.length){clean.push(no);continue}
  risky.push(no)
  const others=a.team.filter(j=>j!==i&&!a.abstain?.includes(j)&&candidates.includes(j))
  if(!others.length)continue
  // Compare the same proposals and give each proposal equal weight, regardless of team size.
  own.push(no)
  peers.push(mean(others.map(j=>Number(a.no.includes(j)))))
 }
 const higher=(a,b)=>a.length&&b.length&&mean(a)>mean(b)+1e-7
 const extra=higher(risky,clean)&&higher(own,peers) ? .5 : 0
 return {extra,risky,clean,own,peerRate:mean(peers)}
}
function merlinContrastDetail(c){
 if(!c)return ''
 if(!c.risky.length&&!c.clean.length)return '<small>本人在队时暂无赞反都有的提案。</small>'
 const pct=x=>Number((100*x).toFixed(1))+'%'
 const rate=v=>{
  if(!v.length)return '无样本'
  const no=v.filter(Boolean).length
  return pct(no/v.length)+'（'+no+'/'+v.length+'）'
 }
 const personal='<small>本人在队反对率 · 有可见反方 '+rate(c.risky)+' · 无可见反方 '+rate(c.clean)+'</small>'
 if(!c.risky.length)return personal
 return personal+'<small>'+(c.own.length?'同车对比（'+c.own.length+' 提） · 本人反对 '+rate(c.own)+' · 同车其他候选人平均反对 '+pct(c.peerRate):'有可见反方上车时，无其他同车候选人可比。')+'</small>'
}
function huntBody(excluding=false){
 if(!g.good.includes('梅林'))return '本局未配置梅林'
 const known=knownSeats(),limit=knownLimit(),oberon=specialSeat('奥伯伦',known),mordred=specialSeat('莫德雷德',known)
 const base=g.bad.filter(r=>r!=='奥伯伦'&&r!=='莫德雷德').map(r=>voiceRole(r)==='兰斯洛特(红)'?'初始红兰':r)
 const marked=merlinMarks(g)
 const candidates=seats().filter(i=>!known.includes(i)&&i!==oberon&&i!==mordred)
 const count=candidates.filter(i=>marked.has(i)).length
 let controls='<div class="huntModes" role="group" aria-label="头像操作">'+
  '<button type="button" aria-pressed="'+!excluding+'" onclick="refreshHunt(false)">梅林可见的反方 '+known.length+'/'+limit+'</button>'+
  '<button type="button" class="excludeMode" aria-pressed="'+excluding+'" onclick="refreshHunt(true)">主观排除 <b>'+count+'</b></button></div>'+
  '<div class="markHelp">'+(excluding?'点头像排除，再点恢复 · 不改评分'+merlinReset(count):'点选'+[...new Set(base)].map(esc).join('、')+' · 仅本机')+'</div>'+
  '<div class="suspects" style="--seats:'+g.names.length+';--half:'+Math.ceil(g.names.length/2)+'">'+seats().map(i=>{
   const candidate=candidates.includes(i),off=candidate&&marked.has(i)
   if(excluding&&candidate)return merlinMarkAvatar(g,i,off)
   const style=known.includes(i)?'known':!candidate?'guessed':off?'excluded':''
   const disabled=excluding||(!known.includes(i)&&(!candidate||known.length>=limit))
   return '<button type="button" class="'+style+'" aria-pressed="'+known.includes(i)+'" '+(disabled?'disabled':'onclick="markKnown('+i+')"')+'>'+seatFace(i)+'<span>'+esc(g.names[i-1])+'</span></button>'
  }).join('')+'</div>'
 const pick=(role,id,label,current,other,help)=>!g.bad.includes(role)?'':'<div class="sightPick"><label for="'+id+'">'+label+'</label><select id="'+id+'" onchange="markSpecial(&quot;'+role+'&quot;,+this.value)"><option value="0">暂不标记</option>'+
  seats().filter(i=>!known.includes(i)&&i!==other).map(i=>'<option value="'+i+'"'+(i===current?' selected':'')+'>'+i+' 号 '+esc(g.names[i-1])+'</option>').join('')+'</select>'+
  (current?'<button onclick="markSpecial(&quot;'+role+'&quot;,0)">清除</button>':'')+'</div><p>'+help+'</p>'
 controls+=pick('奥伯伦','oberonSeat','推测奥伯伦',oberon,mordred,oberon?oberon+' 号按梅林可见的反方重算全部提案，移出候选。':'梅林能看见他。可根据场上行为标记，未标记时保留为候选。')
 controls+=pick('莫德雷德','mordredSeat','莫德雷德',mordred,oberon,'梅林看不见他。标记后只移出候选，不计入可见反方。')
 const selected=known.length+Number(!!oberon)
 if(!selected)return controls
 const {final,rank,profile}=rankMerlin(g.names,g.logs,known,oberon,mordred,g.bad)
 if(!rank.length)return controls+'<p>等待完整投票记录。</p>'
 const top=rank.filter(v=>v.place===1)
 const lead=top.length===rank.length?'全员同分，暂时无法区分':top.length>1?'并列第一 · '+top.map(v=>v.i+'号').join('、'):'算法首选 · '+top[0].i+'号 '+esc(g.names[top[0].i-1])
 const fmt=x=>Math.abs(x)<.0005?'0':(x>0?'+':'')+x.toFixed(3)
 const rule=final?'三次任务成功后':'未满三次任务成功'
 const explain=final?'用其余未亮明席位的赞成率减去梅林可见反方的赞成率。本人赞成取原值，反对取相反数。</p><p>有可见反方上车时，平票按反对加 0.5、赞成减 0.5。多数反对时，未亮明席位中本人计 1 票、其他与本人同在队或同在队外的各 2 票，其余各 1 票。':'本人在队时该票记零。队外用本人票（赞成 1、反对 0）减全桌赞成率。有可见反方上车时取相反数。'
 const step=t=>'<div class="huntStep'+(t.salient?' salient':'')+'" title="'+esc('队伍 '+t.team+' · '+t.why)+'"><span>'+
  roundTitle(t.r)+'第'+t.num+'提 · '+esc(t.evidence)+'<small>'+esc(t.context)+'</small><small>'+esc(t.why)+'</small>'+t.clues.map(c=>'<small><strong>'+esc(c)+'</strong></small>').join('')+'</span><b class="stepScore">'+fmt(t.delta+t.behavior)+
  (t.behavior?'<small>投票 '+fmt(t.delta)+'</small><small>行为 '+fmt(t.behavior)+'</small>':'')+'</b></div>'
 const candidate=x=>{
  const key=x.steps.filter(t=>t.salient||t.clues.length),other=x.steps.filter(t=>!t.salient&&!t.clues.length)
  const note=x.bonus?'两条线索齐全，另加 1 分。留意派西维尔。':x.steps.some(t=>t.first||t.reduced)?'双线索只满足一项。':''
  return '<details class="huntRank" data-seat="'+x.i+'"><summary><small>'+x.place+'</small>'+seatFace(x.i)+'<span>'+esc(g.names[x.i-1])+'</span>'+
   (x.bonus?'<small class="huntCount">两项 +1</small>':x.minority?'<small class="huntCount">少数反对 '+x.minority+' 次</small>':'')+'<b>'+fmt(x.score)+'</b></summary>'+
   '<div class="huntStep salient"><span>投票分 '+fmt(x.base)+' · 行为分 '+fmt(x.behavior)+(x.contrast?' · 同车对比 '+fmt(x.contrast.extra):'')+(x.minority?' · <span style="white-space:nowrap">少数反对 '+x.minority+' 次</span>':'')+merlinContrastDetail(x.contrast)+'<small>'+note+(x.tiebreak?'同分按少数反对次数排序。':'')+(x.leadTie?'再同分看带队避开人数 '+fmt(x.avoided)+'。':'')+'</small></span></div>'+
   key.map(step).join('')+(key.length&&other.length?'<details data-seat="more-'+x.i+'"><summary>其余 '+other.length+' 次提案</summary>'+other.map(step).join('')+'</details>':other.map(step).join(''))+'</details>'
 }
 return controls+'<div class="duelPrompt"><p><b>'+lead+'</b> · '+profile+' · '+rank[0].steps.length+' 次提案</p><button type="button" onclick="liveMerlinDuel()">双人对决</button></div>'+
 (!rank[0].contrast?'<p>可见反方尚未标全，暂不计同车对比奖励。</p>':'')+
 (selected<2?'<p>标记至少两名反方后，再判断首轮反方是否同票。</p>':'')+
 (top.length===1&&rank[0].leadTie?'<p>总分和少数反对次数相同，按带队避开人数排序。</p>':top.length===1&&rank[0].tiebreak?'<p>同分时，少数反对次数多的排在前面。</p>':top.length===1&&rank[0].score-rank[1].score<.1?'<p>前两名相差不足 0.1 分，谨慎判断。</p>':'')+
 merlinCandidates(rank,candidate)+
 '<details><summary>推理依据 · '+rule+'</summary>'+
 '<p>同车对比只看本人在队、赞反都有的提案。标全可见反方后，若有可见反方同车时的反对率高于没有时，且在可比较的提案中高于同车其他候选人，整局加 0.5 分。第二项只比较有可见反方和其他候选人同车的提案，每提等权。缺少任一对比或打平都不加分。</p>'+
 '<p>每条提案右侧为投票分与行为分之和，双线索奖励全局另计。标全可见反方后，7 人奥伯伦局首轮带队避开全部可见反方加 1 分，带入减 1 分。8 人双兰局首轮在没有可见反方的队中每次加 0.5 分。</p><p>这两种配置同轮连续提案中，若本人都在队或都在队外，可见反方增多改投反对、减少改投赞成，各加 0.5 分。以上单独计入行为分。</p><p>各配置同分且少数反对次数相同，再比较历次带队随机预计带入的可见反方人数减实际人数的总和。</p>'+
 (g.mode?'<p>建议标记开局看到的红兰。当前勾选用于整局复算，翻牌后不会自动更换座号。</p>':'')+
 '<p>'+explain+'</p><p>有可见反方上车，反对始终不扣分。若过半赞成，赞成不加分。总分相同，优先看这类提案中少数反对的次数。</p>'+
 '<p>首轮可见反方全赞成时本人反对，并且曾反对一支有可见反方的队伍，紧接着在同轮带队减少可见反方人数。两条都出现时全局加 1 分，不限先后，不重复加分。</p><p>按当前标记复算全部提案，含被否决的提案。分数只用于排序，不代表身份概率。</p></details>'
}
// Subjective marks stay on this device, separate from game data and the scoring inputs.
const temporaryMerlinMarks=new Map()
function merlinMarkKey(h){
 return 'merlinExcluded-'+(h.game_id||h.cloudId||h.date)
}
function merlinMarks(h){
 const key=merlinMarkKey(h)
 if(temporaryMerlinMarks.has(key))return new Set(temporaryMerlinMarks.get(key))
 try{
  const ids=JSON.parse(localStorage.getItem(key)||'[]')
  return new Set(ids.filter(i=>Number.isInteger(i)&&i>0&&i<=h.names.length))
 }catch{return new Set()}
}
function merlinReset(count,archive=false){
 return '<button type="button" class="markReset" data-mark="0" '+(count?'':'hidden')+' onclick="'+(archive?'parent.toggleMerlinMark(this,game.index)':'toggleMerlinMark(this)')+'">全部恢复</button>'
}
function merlinMarkAvatar(h,i,off,archive=false){
 const name=esc(h.names[i-1])
 return '<button type="button" class="markAvatar'+(off?' excluded':'')+'" data-mark="'+i+'" aria-pressed="'+off+
  '" aria-label="主观排除 '+i+' 号 '+name+'" onclick="'+(archive?'parent.toggleMerlinMark(this,game.index)':'toggleMerlinMark(this)')+'">'+
  seatFace(i,h)+'<span>'+name+'</span></button>'
}
function archiveMerlinFaces(rank,index){
 const h=db.history[index],marked=merlinMarks(h)
 const ids=rank.map(x=>x.i).sort((a,b)=>a-b)
 return '<div class="markHelp"><b>主观排除</b>点头像排除，再点恢复'+merlinReset(ids.some(i=>marked.has(i)),true)+'</div>'+
  '<div class="mrFaces">'+ids.map(i=>merlinMarkAvatar(h,i,marked.has(i),true)).join('')+'</div>'
}
function toggleMerlinMark(button,index){
 const h=index===undefined?g:db.history[index]
 const key=merlinMarkKey(h),marked=merlinMarks(h),seat=+button.dataset.mark
 if(!seat)marked.clear()
 else if(marked.has(seat))marked.delete(seat)
 else marked.add(seat)
 try{
  if(marked.size)localStorage.setItem(key,JSON.stringify([...marked]))
  else localStorage.removeItem(key)
  temporaryMerlinMarks.delete(key)
 }catch{temporaryMerlinMarks.set(key,marked)}

 // Update only the marks. Keep the open evidence, scroll position and original ranking.
 const panel=button.closest('#huntBody,.merlinReview')
 const faces=panel.querySelectorAll('.markAvatar')
 let count=0
 for(const face of faces){
  const off=marked.has(+face.dataset.mark)
  face.classList.toggle('excluded',off)
  face.setAttribute('aria-pressed',String(off))
  if(off)count++
 }
 panel.querySelector('.markReset').hidden=!count
 if(!seat)faces[0]?.focus({preventScroll:true})
 if(index===undefined)panel.querySelector('.excludeMode b').textContent=count
 const list=panel.querySelector('.merlinCandidates')
 if(!list)return
 const remaining=[]
 for(const pick of list.querySelectorAll('.merlinPick')){
  const i=+pick.querySelector('details').dataset.seat,off=marked.has(i)
  pick.classList.toggle('marked',off)
  if(!off)remaining.push({i,place:+pick.dataset.place})
 }
 list.querySelector('[role=status]').textContent=merlinMarkHint(count,remaining)
}
function merlinMarkHint(count,remaining){
 if(!count)return ''
 if(!remaining.length)return '已排除全部候选，仍保留评分'
 const first=remaining.filter(x=>x.place===remaining[0].place)
 const next=first.length>1&&first.length===remaining.length?'其余同分':'排除后参考 '+first.map(x=>x.i+'号').join('、')
 return '已排除 '+count+' 人 · '+next
}
function merlinCandidates(rank,entry,index){
 const h=index===undefined?g:db.history[index]
 const marked=merlinMarks(h),remaining=rank.filter(x=>!marked.has(x.i))
 const count=rank.length-remaining.length
 return '<div class="merlinCandidates"><div class="markHint" role="status">'+merlinMarkHint(count,remaining)+'</div>'+
  rank.map(x=>'<div class="merlinPick'+(marked.has(x.i)?' marked':'')+'" data-place="'+x.place+'">'+entry(x)+
   '<span class="markBadge">已排除</span></div>').join('')+'</div>'
}
function liveMerlinDuel(){
 const known=knownSeats()
 const {rank}=rankMerlin(g.names,g.logs,known,specialSeat('奥伯伦',known),specialSeat('莫德雷德',known),g.bad)
 const open=[...el('huntBody').querySelectorAll('.huntRank[open]')].map(row=>+row.dataset.seat)
 openMerlinDuel(rank,open)
}
function openMerlinDuel(rank,open,index){
 if(rank.length<2||watch)return
 const h=index===undefined?g:db.history[index]
 const marked=merlinMarks(h)
 const names=rank.map(x=>x.i+'号 '+h.names[x.i-1]+(marked.has(x.i)?' · 已排除':''))
 const available=rank.flatMap((x,n)=>marked.has(x.i)?[]:[n])
 const order=[...new Set([...open.map(i=>rank.findIndex(x=>x.i===i)).filter(n=>n>=0),...available,...rank.keys()])]
 const sheet=reviewSheet('梅林双人对决')
 const fmt=x=>Math.abs(x)<.0005?'0':(x>0?'+':'')+x.toFixed(3)
 const points=v=>v.delta+v.behavior
 compareSelectors(sheet,names,order[0],order[1],(x,y)=>{
  const a=rank[x],b=rank[y],gap=Math.abs(a.score-b.score)
  const top=a.place<b.place?a:b
  const lead=a.place===b.place?'同分并列':top.i+' 号'+(gap>=1e-7?' 领先 '+gap.toFixed(3):a.minority!==b.minority?' 同分，少数反对更多':' 同分，带队避开值更高')
  const other=top===a?b:a
  const sources=[['投票分',top.base-other.base],['行为分',top.behavior-other.behavior],['双线索奖励',top.bonus-other.bonus],['同车对比奖励',(top.contrast?.extra||0)-(other.contrast?.extra||0)]]
  const breakdown=sources.filter(([,n])=>Math.abs(n)>=.0005).sort((a,b)=>b[1]-a[1]).map(([name,n])=>name+' '+fmt(n))
  const reason=gap>=.0005?'<small>'+breakdown.join('　')+'</small>':''
  const row=(name,fn,style='')=>'<div class="duelStat '+style+'"><b>'+fn(a)+'</b><span>'+name+'</span><b>'+fn(b)+'</b></div>'
  const summary=row('综合评分',v=>fmt(v.score),'total')+row('投票分',v=>fmt(v.base))+
   row('行为分',v=>fmt(v.behavior))+row('双线索',v=>fmt(v.bonus))+row('同车对比',v=>v.contrast?fmt(v.contrast.extra):'未标全')+
   row('少数反对',v=>v.minority+' 次')+row('带队避开值',v=>fmt(v.avoided))
  const different=[],same=[]
  const cell=t=>'<div><b class="'+(t.yes==null?'':t.yes?'towardYes':'towardNo')+'">'+(t.yes==null?'弃权':t.yes?'赞成':'反对')+'</b> '+fmt(points(t))+
   (t.behavior?'<small>含行为 '+fmt(t.behavior)+'</small>':'')+'</div>'
  a.steps.forEach((t,j)=>{
   const u=b.steps[j],diff=t.yes!==u.yes||Math.abs(t.delta-u.delta)>1e-7||Math.abs(t.behavior-u.behavior)>1e-7||
    t.first!==u.first||t.reduced!==u.reduced||gap<1e-7&&Math.abs(t.avoided-u.avoided)>1e-7
   const notes=(step,i)=>step.clues.map(line=>'<small>'+i+' 号　'+esc(line)+'</small>').join('')
   const driver=Math.abs(t.avoided-u.avoided)>1e-7?'<small>本提带队避开值　'+fmt(t.avoided)+' / '+fmt(u.avoided)+'</small>':''
   const r='<details class="duelStep"><summary>'+cell(t)+'<span>'+t.r+' 轮 '+t.num+' 提</span>'+cell(u)+'</summary>'+
    '<div>队伍 '+esc(t.team)+' 号'+[t,u].map((step,k)=>'<small>'+(k?b:a).i+' 号　'+esc(step.evidence)+' · '+esc(step.context)+' · '+esc(step.why)+'</small>'+notes(step,(k?b:a).i)).join('')+driver+'</div></details>'
   ;(diff?different:same).push(r)
  })
  const bonus=a.contrast&&b.contrast?'<details class="duelExtra"><summary>同车反对率</summary>'+[a,b].map(v=>'<strong>'+v.i+' 号</strong>'+merlinContrastDetail(v.contrast)).join('')+'</details>':''
  return '<h3>'+lead+reason+'</h3>'+summary+bonus+'<h4>投票或线索不同　'+different.length+' 次</h4>'+
   (different.join('')||'<p class="reviewHint">两人的投票与逐提线索一致。</p>')+
   (same.length?'<details class="duelExtra"><summary>其余 '+same.length+' 次提案</summary>'+same.join('')+'</details>':'')+
   '<p class="reviewHint">点提案查看两人的票型和计分依据。双线索、同车对比按整局计分。</p>'
 })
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
 if(!watch&&page==='play'){
  document.body.classList.toggle('quietTable',localStorage.tableMotion==='0')
  markJournal()
  if(g?.stage==='speech')tintClock(left())
 }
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
 if(g?.handId&&g.stage==='lobby')return HandDesk.captain(i)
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
 const lobby=game.stage==='lobby'&&game.handId
 const layer=document.createElement('div'),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
 layer.className='dieStage';layer.innerHTML='<div class="dieShadow"></div><canvas width="480" height="480" aria-hidden="true"></canvas><div role="status"></div>'
 document.body.append(layer)
 const canvas=layer.querySelector('canvas'),ctx=canvas.getContext('2d'),shadow=layer.firstElementChild
 const bounds=canvas.getBoundingClientRect(),dx=origin.x+origin.width/2-bounds.x-bounds.width/2,dy=origin.y+origin.height/2-bounds.y-bounds.height/2
 const faces=dieFaces(game.names.length,winner),start=performance.now()
 if(!reduced){cue('dice');reelCaptain()}
 function frame(now){
  // Other guests joining replace the lobby DOM and the public game object.
  const active=lobby?g?.handId===lobby&&g.stage==='lobby'&&g.l===winner:game===g&&g.stage==='night'&&trigger.isConnected
  if(!active){layer.remove();return}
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
 rows.map((a,j)=>'<div class="roundAttempt"><div class="roundHeading"><small>#'+(j+1)+'</small><span>'+icon('crown')+chip(a.l)+' → '+a.team.map(chip).join('')+'</span><b>'+(a.unknown?'':(h.names.length-a.no.length-(a.abstain?.length||0))+' : '+a.no.length+'　')+(a.f===null?'否决':'发车')+'</b></div>'+
 (a.unknown?'<p>票型未收录</p>':'<div class="roundVotes">'+h.names.map((n,k)=>'<span class="'+(a.abstain?.includes(k+1)?'abstain':a.no.includes(k+1)?'nay':'aye')+'" title="'+esc(n)+'">' +chip(k+1)+' '+(a.abstain?.includes(k+1)?'弃':a.no.includes(k+1)?'×':'✓')+'</span>').join('')+'</div>')+
 (a.holder?line('sword',a.holder,a.target,a.f===null?'否决':a.target===0?'未使用':a.claim?swordClaims[a.claim]:a.target?'已翻转':'待录入'):'')+'</div>').join('')+missionSummary(last)+checks+swap+
 (book&&last.by?'<p>出败座号　'+esc(last.by)+'</p>':'')
 d.onclose=()=>d.remove();d.querySelector('button').onclick=()=>d.close();document.body.append(d);d.showModal()
}




