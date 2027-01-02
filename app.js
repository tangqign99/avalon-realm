const root=document.querySelector('main'),store=localStorage,watch=new URLSearchParams(location.search).get('view')
let db=JSON.parse(store.realm||'{"history":[],"undo":[]}'),g=db.game,page=g?'play':!watch&&/^#atlas(\?|$)/.test(location.hash)?'stats':'portal',link='',queue=Promise.resolve()
db.history.forEach(normalizeSides);if(g)normalizeSides(g);installHistory()
function correctRoster(){
 const fix=n=>n==='振宇'?'振宁':n
 let changed=!!store.realm?.includes('振宇')
 for(const h of [...db.history,g])if(h?.names?.includes('振宇')){h.names=h.names.map(fix);changed=true}
 for(const k of ['pool','hidden'])if(db[k]?.includes('振宇')){db[k]=[...new Set(db[k].map(fix))];changed=true}
 if(db.names?.split(' ').includes('振宇')){db.names=db.names.split(' ').map(fix).join(' ');changed=true}
 if(changed&&!watch)save()
}
correctRoster();initRegistry();if(!watch)Portraits.bind(db.registry.players)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(t,f,on=false)=>'<button class="'+(on?'on':'')+'" onclick="'+f+'">'+t+'</button>',go=p=> "show('"+p+"')",cta=(t,f)=>'<big>'+btn(t,f)+'</big>',opt=(items,n)=>items.map((t,i)=>'<option value="'+i+'" '+(n===i?'selected':'')+'>'+t+'</option>').join('')
const seats=()=>g.names.map((_,i)=>i+1),seatName=i=>i+' '+esc(g.names[i-1]),size=()=>[[2,3,2,3,3],[2,3,4,3,4],[2,3,3,4,4],[3,4,4,5,5]][Math.min(g.names.length-5,3)][g.r-1]
function save(){db.game=g;persistRealm(db)}
function show(p){if(page==='stats'&&p!=='stats'&&typeof RoundAtlas!=='undefined')RoundAtlas.leave();stop();page=p;render();if(p==='history'&&typeof cloudEnabled!=='undefined'&&cloudEnabled&&!g)syncArchive(true)}
const read=id=>document.getElementById(id).value
function startGame(cardless=false){
 if(typeof document.getElementById('customTime')?.reportValidity==='function'&&!el('customTime').reportValidity())return
 const online=cardless==='online'
 const names=online?setupState.people.map((_,i)=>'玩家'+(i+1)):setupState.people.slice(),l=online?1:setupState.first,mode=setupState.mode,good=[],bad=[]
 if(new Set(names).size!==names.length)return tablePrompt('昵称不能重复')
 const config=configure(names,l,mode,good,bad);if(!config)return
 let deck=[true,true,false,false,false,false,false]
 for(let i=deck.length-1;i;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 const roundEnd=!!mode&&good.includes('正义兰斯洛特')&&bad.includes('邪恶兰斯洛特')
 const player_ids=online?[]:seatIDs(names,true);if(!online&&new Set(player_ids).size!==names.length)return tablePrompt("玩家重复")
 if(cardless===true||cardless==='online')return HandDesk.create({...config,names,good,bad,first:l,sword:setupState.sword,playMode:cardless==='online'?'online':'table'},player_ids)
 db.lastSeats=player_ids.slice();db.registry.draft=[]
 g={...config,party:gathering()?.end?undefined:gathering()?.id,game_id:registryId(),player_ids,names,l,mode,roundEnd,manual:mode===1,deck:roundEnd?[]:mode===1?Array(5).fill(null):deck.slice(0,5),good,bad,sword:setupState.sword,r:1,stage:'night',team:[],no:[],logs:[],date:Date.now(),roles:[]}
 db.undo=[];db.names=names.join(" ");link='';save();show('play');cue('start');connectTable()
}
function stop(){stopSample();if(typeof NV!=='undefined'&&NV.open)nvClose()}
function checkpoint(){db.undo.push(JSON.stringify(g));if(db.undo.length>45)db.undo.shift()}
function undo(){if(db.undo.length){stop();const current=g;g=normalizeSides(JSON.parse(db.undo.pop()));correctRoster();bindSeats(g);if(g.stage==='speech'&&g.speech.until&&g.speech.until<=Date.now()){g.speech.left=g.speech.seconds;g.speech.until=0}if(current.room){g.room=current.room;g.key=current.key}refresh(true);undoNotice(current,g)}}
function refresh(rewinding=false){save();render(rewinding);publish()}
function pick(k,i){let a=g[k];if(a.includes(i))a.splice(a.indexOf(i),1);else if(k!=='team'||a.length<size())a.push(i);if(k==='no')cue(a.includes(i)?'nay':'aye');if(!g.team.includes(g.holder))delete g.holder;save();render()}
function next(s){checkpoint();g.stage=s;refresh()}
function vote(){
 if(g.no.length*2<g.names.length){cue('pass');next('quest')}
 else finish(null)
}
const completed=()=>g.logs.filter(a=>a.f!==null),score=()=>completed().filter(a=>a.ok).length
function failLimit(){return Math.min(g.team.length,g.bad.length)}
function finish(f){
 if(f!==null&&(!Number.isInteger(f)||f<0||f>failLimit()))return
 checkpoint()
 let ok=f!==null&&f<(g.r===4&&g.names.length>=7?2:1)
 cue(f===null?'veto':ok?'success':'failure')
 g.logs.push({r:g.r,l:g.l,team:g.team,no:g.no,holder:g.holder,target:g.sword&&f!==null&&g.target===undefined?0:g.target,f,ok,remarks:g.remarks})
 delete g.remarks;speechPick=null
 g.l=g.l%g.names.length+1;g.team=[];g.no=[];delete g.target;delete g.holder;delete g.firstSpeaker;g.stage='team'
 if(f!==null){if(score()===3&&(!g.good.includes('梅林')||!g.bad.includes('刺客')))end('正义','三次任务成功');else if(score()===3){g.stage='kill';g.killStart=Date.now()}else if(completed().length-score()===3)end('邪恶','三次任务失败');else {g.r++}}
 else if(g.logs.filter(a=>a.r===g.r&&a.f===null).length>=(g.timing===2?3:5))end('邪恶',g.timing===2?'连续三次否决':'连续五次否决')
 if(f!==null&&score()<3)roundBoundary()
 if(g.stage==='team')cue('crown',f===null?.32:.58)
 refresh()
 if(g.stage==='team')passCrown()
}
function end(w,why){cue(w==='正义'?'light':'dark',g.kill?.32:.6);g.w=w;g.why=why;g.stage='done';g.end=Date.now()}
function kill(i,hit){checkpoint();g.kill=i;cue('kill');end(hit?'邪恶':'正义',i+'号被刺 · '+(hit?'命中梅林':'未命中'));refresh()}
function grid(...args){return board(...args)}
function setOne(k,i){g[k]=i;save();render()}
function turn(){
 if(g.stage==='prepare')return speechSetup()
 if(g.stage==='speech')return clockUI()
 if(g.stage==='adjust')return '<h2>队长最终确认</h2><p>队伍 '+g.team.join(' · ')+'</p>'+btn('调整队伍',"next('revise')")+cta('开始投票',"next('vote')")
 if(g.stage==='draw')return drawUI()
 if(g.stage==='lady')return ladyUI()
 let a=seats(),team=g.team
 if(g.stage==='night')return nightRoom()
 if(g.stage==='quest')return (g.sword?swordTargetUI():'<h2>执行任务 · '+team.map(chip).join('')+'</h2>')+missionPicker()
 if(g.stage==='kill')return assassinUI()
 return reveal()
}
function side(h,i){if(h.factions)return h.factions[i]||'';let role=h.roles[i];if(role==='混子')return h.follow&&h.roles[h.follow-1]!=='混子'?side(h,h.follow-1):'';if(!role)return '';let good=h.good.includes(role);if(role.includes('兰斯')&&manual(h)&&!h.roundEnd&&h.deck.slice(0,h.r).includes(null))return '';if(role.includes('兰斯')&&h.mode&&h.deck.slice(0,h.r).filter(Boolean).length%2)good=!good;return good?'正义':'邪恶'}
let identitySwap=null
function swapIdentity(i){
 if(i===undefined)identitySwap=identitySwap?.game===g?null:{game:g,first:null}
 else if(identitySwap?.game===g&&seats().includes(i+1)){
  const j=identitySwap.first
  if(j===null||j===i)identitySwap.first=j===i?null:i
  else{
   const a=g.roles[i]||'',b=g.roles[j]||''
   g.roles[i]=b;g.roles[j]=a
   identitySwap=null
   return refresh()
  }
 }
 render()
}
function roleChoices(i){
 const pool=[...g.good,...g.bad,...(g.neutral||[])]
 return ['',...new Set(pool)].filter(r=>!r||r==='忠臣'||g.roles[i]===r||!g.roles.includes(r))
}
let reviewFocus
document.addEventListener('click',event=>{
 if(!document.querySelector('.idReview .castRoles') || event.target.closest('button,a,input,select,textarea,label,summary,dialog,[role="button"],[onclick]'))return
 reviewFocus=null
 render()
})
function reviewSeat(i){
 if(identitySwap?.game===g)return swapIdentity(i)
 reviewFocus={game:g,i:reviewFocus?.game===g&&reviewFocus.i===i?-1:i};render()
}
function reviewRole(i,k){
 const r=roleChoices(i)[k]
 if(r===undefined)return
 g.roles[i]=r
 const next=seats().map(n=>(i+n)%g.names.length).find(j=>!g.roles[j])
 reviewFocus={game:g,i:r?(next??-1):i}
 refresh()
}
function identityGrid(){
 const swap=identitySwap?.game===g?identitySwap:null
 const count=seats().filter(n=>g.roles[n-1]).length
 const i=reviewFocus?.game===g?reviewFocus.i:-1
 const portrait=id=>'<i class="castImage" style="'+rolePortraitStyle(id)+'"></i>'
 return '<section class="idReview"><header><strong>初始身份 · '+count+' / '+g.names.length+'</strong><button onclick="swapIdentity()">'+(swap?'取消对调':'⇄ 对调身份')+'</button></header>'+
 '<div class="castSeats">'+g.names.map((name,j)=>'<button onclick="reviewSeat('+j+')" aria-pressed="'+(swap?swap.first===j:i===j)+'">'+seatFace(j+1)+'<span>'+esc(name)+(g.roles[j]?'<small>'+esc(g.roles[j])+'</small>':'')+'</span>'+(g.roles[j]?portrait(matchPortrait(g.roles,j+1)):'')+'</button>').join('')+'</div>'+
 (swap?'<p>'+(swap.first===null?'请选择两名玩家':(swap.first+1)+' 号 ⇄ 请选择另一名玩家')+'</p>':i<0?'':'<div class="castTitle">'+person(i+1)+' · 选择身份</div><div class="castRoles">'+roleChoices(i).map((role,k)=>{
 if(!role)return g.roles[i]?'<button onclick="reviewRole('+i+',0)">清除</button>':''
 const pool=[...g.good,...g.bad,...(g.neutral||[])]
 if(role!==g.roles[i]&&g.roles.filter(r=>r===role).length>=pool.filter(r=>r===role).length)return ''
 return '<button aria-pressed="'+(role===g.roles[i])+'" onclick="reviewRole('+i+','+k+')">'+portrait(portraitIndex(role))+'<span>'+esc(role)+'</span></button>'
 }).join('')+'</div>')+'</section>'
}
function reveal(){
 return Array.from({length:score()===3?g.r-1:g.r},(_,i)=>declarations(i+1)).join('')+identityGrid()+followUI()+SpeechReads.summaryButton()+'<p>点选每张失败牌的提交者，归档后公开。</p>'+g.logs.map((a,i)=>a.f?failChips(a,i):'').join('')+cta('保存战报 · 结束本局','archive()')
}
function assign(i,v){const role=roleChoices(i)[v];if(role===undefined)return;g.roles[i]=role;refresh()}
function archive(){
 if(!g||g.stage!=='done')return
 const empty=g.names.map((_,i)=>g.roles[i]?0:i+1).filter(Boolean)
 if(empty.length)return tablePrompt('请先补录 '+empty.join('、')+' 号的身份')
 const missing=archiveWarnings(g)
 if(missing.length)return tablePrompt('请先补录：'+missing.join('、'))
 if(manual(g)&&!g.roundEnd&&g.deck.slice(0,g.r).includes(null))return tablePrompt('请补录兰斯洛特阵营转换结果')
 let pool=[...g.good,...g.bad,...(g.neutral||[])]
 for(let role of g.roles.filter(Boolean)){if(!pool.includes(role))return tablePrompt('身份数量超出阵容');pool.splice(pool.indexOf(role),1)}
 for(let a of g.logs)if(a.f){let ids=(a.by||'').trim().split(/[ ,，]+/).map(Number);if(ids.length!==a.f||new Set(ids).size!==ids.length||ids.some(i=>!a.team.includes(i)))return tablePrompt('请检查'+roundTitle(a.r)+'失败票归属')}
 const lastSetup={...defaults(g.names.length),count:g.names.length,roles:[...new Set([...g.good,...g.bad,...(g.neutral||[])].map(x=>allRoles.indexOf(x)).filter(i=>i>=0))],ids:g.player_ids.slice(),mode:g.mode,sword:g.sword,lady:!!g.lady,timing:g.timing,total:g.timing===1?g.seconds:240,per:g.timing===2?g.seconds:60}
 const archived={...g}
 for(const field of ['handId','joined','seat','sent','received','step','talkClock','deadline','auto','speaker','paused','nightCover','seatRequests'])delete archived[field]
 delete archived.key
 delete archived.room
 if(typeof cloudEnabled!=='undefined'&&cloudEnabled)archived.awaitingSync=true
 const next={...db,lastSetup,game:null,history:[archived,...db.history],undo:[]}
 try{store.realm=JSON.stringify(next)}catch{
  return tablePrompt('归档写入失败，当前对局已保留。请先下载完整备份，清理空间后重试。',()=>exportSession({...db,game:g}))
 }
 if(g.room)publish(true)
 Object.assign(db,next);g=null;snapshotRealm('归档');show('victory');if(typeof cloudEnabled!=='undefined'&&cloudEnabled)syncArchive(true)
}
function report(h,full=false){
 const done=h.logs.filter(a=>a.f!==null),wins=done.filter(a=>a.ok).length
 let html='<article><strong>'+dateLabel(h)+' · '+h.names.length+'人 '+(h.end?Math.round((h.end-h.date)/60000)+' 分钟':'')+'</strong><h2 class="pastScore">'+scoreCrest(true)+'<span class=blue>正义 '+wins+'</span>　·　<span class=red>'+ (done.length-wins)+' 邪恶</span>'+scoreCrest(false)+'</h2>'+(h.w?h.w+'方胜利 · '+h.why:roundTitle(h.afterRound?.r||h.r)+' · '+({prepare:'准备发言',speech:'发言',adjust:'调整',revise:'调整',draw:'兰斯洛特抽牌',lady:'湖中女神',team:'组队',vote:'投票',quest:'执行',kill:'刺杀',night:'夜间'})[h.stage])+(full?'':'<p>'+h.names.map((n,i)=>' '+(i+1)+' '+esc(n)+(full&&h.roles[i]?'〔'+h.roles[i]+' · '+side(h,i)+'〕':'')).join('　')+'</p>')
 if(h.mode&&h.stage!=='night')html+='<strong>兰斯洛特 · '+h.deck.map((v,i)=>i>=h.r&&h.mode!==3?'—':v?'阵营互换':v===false?'不变':h.roundEnd?'—':'待记').join(' / ')+'</strong><p>'+(h.roundEnd?'第二至第四轮验人后抽牌，否决不抽牌。':'每轮开始生效，否决不重抽。')+''+(h.mode===3?'当前属于邪恶方的兰斯洛特必须出失败。':'')+'</p>'
 if(h.team?.length&&['vote','quest','prepare','speech','adjust'].includes(h.stage))html+='♛ '+h.l+' → '+h.team.join(' ') +(h.holder?' ⚔ '+h.holder:'')+(h.stage==='quest'?' · '+(h.names.length-h.no.length-(h.abstain?.length||0))+' 赞成，反对 '+(h.no.join(' ')||'无'):'')
 html+=(h.events||[]).map(e=>'<p>'+roundTitle(esc(e.r))+' · '+esc(e.event)+'</p>').join('')+extrasForReport(h)+checks(h)+track(h)+'</article>'
 if(!h.logs.length)return html
 html+='<aside><b>任务回顾</b>　✓ 赞成　× 反对　金底上车'
 for(let r=1;r<=h.r;r++){
 let rows=h.logs.filter(a=>a.r===r),last=rows.at(-1);if(!last)continue
 html+='<h3>'+roundTitle(r)+'　'+(last.f===null?'未发车':(last.ok?'成功':'失败')+' · '+last.f+' 张失败票')+(full&&last.by?'　来自 '+esc(last.by):'')+'</h3><table><tr><th>♛ → 队伍</th>'+h.names.map((_,i)=>'<th>'+chip(i+1)+'</th>').join('')+'<th>赞–反</th></tr>'+rows.map(a=>a.unknown?'<tr><th colspan="12">'+a.l+' → '+a.team.join(' · ')+'　票型未收录</th></tr>':'<tr><th>'+chip(a.l)+' → '+a.team.map(chip).join('')+'</th>'+h.names.map((_,i)=>'<td class="'+(a.team.includes(i+1)?'in ':'')+(a.abstain?.includes(i+1)?'">弃':a.no.includes(i+1)?'no">×':'">✓')+'</td>').join('')+'<th>'+(h.names.length-a.no.length-(a.abstain?.length||0))+'–'+a.no.length+(a.abstain?.length?' '+a.abstain.length+'弃':'')+' '+(a.f===null?'否决':'发车')+'</th></tr>'+(a.holder?'<tr><th colspan="12">⚔ '+a.holder+'号持剑 '+(a.target?'→ 翻转 '+a.target+'号':a.target===0?'未使用':'')+'</th></tr>':'' )).join('')+'</table>'+missionSummary(last)
 }
 return html+'</aside>'
}
function stats(){
 let m=new Map()
 for(let h of db.history)h.names.forEach((n,i)=>{let a=m.get(n)||[0,0,0,0,0,0];a[0]++;if(side(h,i)){a[1]++;a[2]+=+(side(h,i)===h.w)}for(let l of h.logs){if(!l.abstain?.includes(i+1)){a[3]++;a[4]+=+!l.no.includes(i+1)}a[5]+=+(l.team.includes(i+1)&&l.f!==null)}m.set(n,a)})
 return [...m].map(([n,[games,known,wins,total,yes,rides]])=>'<article><h2>'+esc(n)+' · '+games+' 局</h2>胜场 '+wins+' / 已知身份 '+known+'<p>赞成 '+yes+' / '+total+' 次　执行任务 '+rides+' 次</p></article>').join('')||'尚未结算对局'
}
function render(rewinding=false){paint(rewinding);updateDevice()}function abandon(){tablePrompt('放弃当前未归档对局？',()=>{if(g?.room){store.removeItem('show-'+g.room);publish(true)}g=null;db.undo=[];save();show('home')})}
const post=(id,key,body)=>typeof cloudEnabled!=='undefined'&&cloudEnabled?cloudRpc('send',{secret:key,payload:JSON.parse(body)}):fetch(apiURL('/room/'+id),{method:'POST',headers:{Authorization:key,'Content-Type':'application/json'},body,signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error();return r.text()})
let opening
async function share(){
 if(!canSync()||!g||watch)return
 if(g.room){publish();return}
 if(opening?.game===g)return opening.task
 const game=g
 if(!game.key){game.key=Array.from(crypto.getRandomValues(new Uint32Array(6))).join('-');save()}
 const task=post('',game.key,'{}').then(id=>{
  if(game!==g||g.stage==='done'||!/^[a-f0-9]{32}$/.test(id))return
  g.room=id;save();link=roomLink(id);publish()
 }).catch(()=>{if(game===g)syncStatus('离线记录')})
 opening={game,task};await task;if(opening?.game===game)opening=null
}
function syncStatus(t){const b=el('syncFlag');if(b)b.textContent=t}
function publish(closing=false){
 if(!g?.room)return
 const {room,key,party,player_ids,game_id,roles,good,bad,neutral,guesses,memo,follow,pendingCard,afterRound,victim,lakeChoice,...data}=g
 data.logs=g.logs.map(({by,...a})=>a)
 data.deck=g.stage==='night'?[]:g.deck.map((v,i)=>g.mode===3||i<g.r?v:null)
 if(g.stage!=='quest')data.no=[]
 if(['team','revise'].includes(g.stage)){data.team=[];delete data.holder}
 delete data.target
 const body=JSON.stringify({...data,listed:!closing&&g.stage!=='done'})
 syncStatus('同步中')
 queue=queue.then(async()=>{if(await post(room,key,body)!=='ok')throw Error();if(g?.room===room)syncStatus('已同步')}).catch(()=>{if(g?.room===room)syncStatus('离线记录')})
}
async function poll(){try{const r=typeof cloudEnabled!=='undefined'&&cloudEnabled?Response.json(await cloudRpc('view',{room:watch})):await fetch(apiURL('/room/'+watch),{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();const h=await r.json();if(!h)throw Error();if(page!=='watch'||document.getElementById('watchStatus')?.dataset.offline||JSON.stringify(h)!==JSON.stringify(g)){g=h;page='watch';render();if(new URLSearchParams(location.search).has('report')){history.replaceState(null,'','?view='+watch);poster(g)}}}catch{const status=document.getElementById('watchStatus');if(status){status.textContent='重连中';status.dataset.offline='1'}else root.textContent='暂时无法连接对局，正在重试'}finally{setTimeout(poll,2000)}}
if(typeof setInterval==='function')setInterval(tick,300);if(watch)poll();else render()

function missionSummary(a){
 if(!a||!Number.isInteger(a.f))return ''
 const ok=a.team.length-a.f
 return '<div class="cupSummary"><div class="cupRow" aria-hidden="true">'+a.team.map((_,i)=>'<i class="cupFace '+(i<ok?'':'broken')+'"></i>').join('')+'</div><small>成功 '+ok+'　失败 '+a.f+'</small></div>'
}
function missionPicker(){
 return '<div class="cupPicker"><p>任务出牌'+(g.r===4&&g.names.length>=7?' · 至少两张失败票才失败':'')+'</p><div class="cupRow">'+g.team.map((_,i)=>'<button type="button" aria-label="第'+(i+1)+'张失败票" aria-pressed="false" onclick="toggleCup(this)"><i class="cupFace"></i><i class="cupFace broken"></i></button>').join('')+'</div><p aria-live="polite">成功 '+g.team.length+'　失败 0</p>'+cta('确认出牌','confirmCups(this)')+'</div>'
}
function toggleCup(btn){
 const area=btn.closest('.cupPicker'),fail=btn.getAttribute('aria-pressed')==='true'
 let n=area.querySelectorAll('[aria-pressed=true]').length
 if(!fail&&n>=failLimit()){navigator.vibrate?.(35);if(tableMotionOn())btn.animate?.([{translate:'-3px'},{translate:'3px'},{translate:'0'}],200);return}
 cue('flip');cue('land',.29)
 if(tableMotionOn())btn.animate([{translate:'0 0',boxShadow:'0 2px 5px #210c0322'},{translate:'0 -10px',boxShadow:'0 15px 15px #210c0355',offset:.42},{translate:'0 0',boxShadow:'0 2px 5px #210c0322'}],340)
 if(g.sword&&g.target>0)swordGleam(btn)
 btn.setAttribute('aria-pressed',String(!fail))
 n+=fail?-1:1
 area.querySelectorAll('.cupRow button').forEach(b=>b.setAttribute('aria-disabled',String(n>=failLimit()&&b.getAttribute('aria-pressed')==='false')))
 area.querySelector('[aria-live]').textContent='成功 '+(g.team.length-n)+'　失败 '+n+(n>=failLimit()?' · 已达上限':'')
}
function confirmCups(btn){
 if(g.stage!=='quest'||!btn.isConnected||btn.disabled)return;const area=btn.closest('.cupPicker'),n=area.querySelectorAll('[aria-pressed=true]').length,game=g;btn.disabled=true;area.classList.add('packing');area.querySelectorAll('button').forEach(b=>b.disabled=true);setTimeout(()=>{if(game===g&&g.stage==='quest'&&btn.isConnected)finish(n)},tableMotionOn()?260:0)
}


if(!watch&&typeof setInterval==='function')setInterval(connectTable,15000)
