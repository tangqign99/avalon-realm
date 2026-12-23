const tunes=['湖畔晨光','庭院拨弦','远山和声']
let tuneIndex=[0,1,2].includes(Number(localStorage.realmTune))?Number(localStorage.realmTune):0
let sampler,musicNode,musicGain,liveTrack
function musicOptions(){
 return '<div class="musicOptions" role="group" aria-label="夜间配乐">'+tunes.map((s,i)=>'<button onclick="chooseTune('+i+')" aria-pressed="'+(i===tuneIndex)+'">'+s+'</button>').join('')+'<select aria-label="夜间配乐" onchange="chooseTune(Number(this.value))">'+tunes.map((s,i)=>'<option value="'+i+'" '+(i===tuneIndex?'selected':'')+'>'+s+'</option>').join('')+'</select></div>'
}
function stopSample(){
 sampler?.pause();sampler=null
 if(el('listenTune'))el('listenTune').textContent='▶ 试听'
}
function chooseTune(i){
 document.querySelectorAll(".musicOptions select").forEach(s=>s.value=i)
 stopSample();tuneIndex=i;localStorage.realmTune=i
 musicNode?.pause()
 document.querySelectorAll('.musicOptions [aria-pressed]').forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 if(NVM.enabled&&NV.playing&&!NV.paused)nvmStart()
}
function readyTrack(){
 if(location.protocol==='file:'&&!window.tuneData){loadTunes().then(()=>{if(NV.playing&&!NV.paused&&NVM.enabled)readyTrack()}).catch(()=>{});return}
 stopSample()
 const ctx=nvmEnsure()
 if(!ctx)return
 ctx.resume()
 if(liveTrack!==tuneIndex){
 liveTrack=tuneIndex;musicNode?.pause()
 musicNode=new Audio(location.protocol==='file:'?window.tuneData[tuneIndex]:'media/tune-'+tuneIndex+'.wav');musicNode.loop=true
 musicGain=ctx.createGain();musicGain.gain.value=0
 ctx.createMediaElementSource(musicNode).connect(musicGain).connect(ctx.destination)
 }
 musicNode.play().catch(()=>{})
}
function musicVolume(){
 if(musicGain)musicGain.gain.setTargetAtTime(NVM.playing&&NVM.enabled?nvmTargetGain()*2:0,NVM.ctx.currentTime,.12)
}
function swordChoices(lead){
 return '<div class="award"><h3>授予王者之剑</h3><div class="pills">'+g.team.filter(i=>i!==lead).map(i=>'<button aria-pressed="'+(g.holder===i)+'" onclick="setOne(&quot;holder&quot;,'+i+')">'+(g.holder===i?'<img src="media/sword.webp" alt="持剑">'+chip(i):chip(i))+esc(g.names[i-1])+'</button>').join('')+'</div></div>'
}
function statementCard(row,sword,r){
 const face=n=>'<span>'+seatFace(n)+esc(g.names[n-1])+'</span>'
 const source=sword?row.holder:row.from,target=sword?row.target:row.to
 const list=sword?row.team.filter(n=>n!==source):seats().filter(n=>!g.checks.some(c=>c.r<=r&&c.from===n))
 const labels=sword?swordClaims:['待声明','称为正义方','称为邪恶方','拒绝声明']
 if(row.confirmed)return '<button class="foldClaim" onclick="claimFold('+sword+','+r+',false)">'+emblem(sword?'sword':'lake')+chip(source)+' → '+chip(target)+'<b>'+labels[row.claim||0]+'</b>　✎</button>'
 return '<div class="statement"><h3>'+(sword?'<img src="media/sword.webp" alt=""> 王者之剑':emblem('lake')+' 湖中女神')+'</h3><div class="claimPair">'+face(source)+'<small>'+(sword?'用剑 →':'传给 →')+'</small>'+(target?face(target):'待录入')+'</div>'+(!target?'<div class="pills">'+list.map(n=>'<button aria-pressed="'+(n===target)+'" onclick="setRecipient('+sword+','+(n===target?0:n)+','+r+')">'+person(n)+'</button>').join('')+'</div>':'')+'<div class="pills claims">'+labels.map((v,k)=>!k?'':'<button '+(!target?'disabled':'')+' aria-pressed="'+(row.claim===k)+'" onclick="recordClaim('+sword+','+k+',false,'+r+');claimFold('+sword+','+r+',true)">'+v+'</button>').join('')+'</div></div>'
}
function editDraw(j){
 if(g.pendingCard)return tablePrompt('请先确认当前抽牌结果')
 const d=document.createElement('dialog');d.className='drawNotice'
 d.innerHTML='<h2>'+roundTitle(j+1)+' · 更正实体牌</h2><p>更正会重新计算阵营</p><button>空白</button><button>阵营互换</button><button>取消</button>'
 document.body.append(d);d.onclose=()=>d.remove()
 d.querySelectorAll('button').forEach((b,i)=>{b.disabled=i<2&&(g.deck[j]===!!i||g.deck.filter(v=>v===!!i).length>=(i?2:5));b.onclick=()=>{d.close();if(i<2){checkpoint();g.deck[j]=!!i;refresh()}}});d.showModal()
}
document.addEventListener?.('click',e=>{
 const d=e.target
 if(d.id==='nv-overlay'){nvClose();return}
 if(d.tagName!=='DIALOG')return
 const r=d.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
})


function tablePrompt(message,accept,input=false){
 const d=document.createElement('dialog')
 d.innerHTML='<form><p>'+esc(message)+'</p>'+(input?'<input type="'+(input==='name'?'text':'url')+'" required placeholder="'+(input==='name'?'配置名称':'https://')+'" autofocus>':'')+'<footer>'+(accept?'<button type="button">取消</button>':'')+'<button type="submit">'+(accept?'确认':'知道了')+'</button></footer></form>'
 document.body.append(d)
 if(accept)d.querySelector('button').onclick=()=>d.close()
 d.onclose=()=>d.remove()
 d.querySelector('form').onsubmit=e=>{e.preventDefault();d.close();accept?.(d.querySelector('input')?.value)}
 d.showModal()
}

function emblem(type){
 return '<img class="relic '+type+'" src="media/'+type+'.webp" alt="">'
}
function relicSection(type,title,status,body){
 return '<section class="relicBox '+type+'Box"><div class="relicHead">'+emblem(type)+'<b>'+title+'</b><strong>'+status+'</strong></div>'+body+'</section>'
}
function claimFold(sword,r,value){
 const row=(sword?g.logs:g.checks).find(a=>a.r===r&&(!sword||a.f!==null))
 if(!row)return
 row.confirmed=value;refresh()
}
function ledgerLine(r,from,to,text,tone='',action=''){
 return '<div class="relicLine"><small>'+roundTitle(r)+'</small><span>'+chip(from)+(to?' → '+chip(to):'')+'</span><b class="'+tone+'">'+text+'</b>'+action+'</div>'
}
function claimEntry(h,row,sword){
 if(watch||h!==g||page!=='play'||(sword&&row.target===0))return ''
 if(row.r>=g.r&&g.stage!=='done')return ''
 if(row.r===g.r-1&&['team','award','prepare','lady','draw'].includes(g.stage)&&!row.confirmed)return ''
 return '<button class="adjustClaim" aria-label="'+roundTitle(row.r)+(row.confirmed||row.claim?'修改声明':'补录声明')+'" onclick="editClaim('+sword+','+row.r+')">'+'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4"/></svg></button>'
}
function editClaim(sword,r){
 const row=(sword?g.logs:g.checks).find(a=>a.r===r&&(!sword||a.f!==null))
 if(!row)return
 const d=document.createElement('dialog'),target=sword?row.target:row.to
 const options=sword?row.team.filter(n=>n!==row.holder):seats().filter(n=>!g.checks.some(c=>c.r<=r&&c.from===n))
 const labels=sword?swordClaims:['','称为正义方','称为邪恶方','拒绝声明']
 d.className='claimDialog'
 d.innerHTML='<h3>'+roundTitle(r)+' · '+(sword?'王者之剑':'湖中女神')+'</h3><label>'+(sword?'用剑对象':'传递对象')+'<select required><option value="">请选择</option>'+options.map(n=>'<option value="'+n+'" '+(n===target?'selected':'')+'>'+seatName(n)+'</option>').join('')+'</select></label><div class="pills">'+labels.map((v,i)=>i&&v?'<button value="'+i+'" aria-pressed="'+(row.claim===i)+'">'+v+'</button>':'').join('')+'</div>'+'<footer><button>取消</button><button>保存声明</button></footer>'
 document.body.append(d);d.onclose=()=>d.remove()
 let selected=row.claim||null
 const buttons=d.querySelectorAll('.pills button'),[cancel,saveBtn]=d.querySelectorAll('footer button')
 buttons.forEach(b=>b.onclick=()=>{selected=+b.value;buttons.forEach(v=>v.setAttribute('aria-pressed',b===v));saveBtn.disabled=false})
 cancel.onclick=()=>d.close();saveBtn.disabled=selected===null
 saveBtn.onclick=()=>{
  const select=d.querySelector('select')
  if(!select.reportValidity()||selected===null)return
  if(+select.value!==target)setRecipient(sword,+select.value,r)

  row.claim=selected;row.confirmed=true;d.close();refresh()
 }
 d.showModal()
}

function lakeLedger(h){
 if(!h.lady)return ''
 return relicSection('lake','湖中女神',chip(h.lady)+'持有',(h.checks||[]).map(c=>ledgerLine(c.r,c.from,c.to,['待声明','称正义','称邪恶','拒绝声明'][c.claim]||'未声明',['','blue','red'][c.claim]||'',claimEntry(h,c,false))+(c.note?'<small>'+esc(c.note)+'</small>':'')).join(''))
}
function swordLedger(h){
 const rows=h.logs.filter(a=>a.holder&&a.f!==null)
 if(!rows.length&&!h.holder)return ''
 return relicSection('sword','王者之剑',h.holder?chip(h.holder)+'持剑':rows.length+' 轮',rows.map(a=>ledgerLine(a.r,a.holder,a.target,a.target===0?'未使用':a.claim?swordClaims[a.claim]:a.target?'已翻转':'待录入','',claimEntry(h,a,true))).join(''))
}
function allegiancePanel(){
 const n=g.deck.filter(v=>typeof v==='boolean').length,offset=typeof g.deck[0]==='boolean'?0:1
 const tiles=Array.from({length:4-offset},(_,k)=>{
 const i=k+offset
 const v=g.deck[i],known=typeof v==='boolean'
 return '<button '+(!known||g.stage==='kill'||g.stage==='done'?'disabled':'onclick="editDraw('+i+')"')+'><span class="cardArt '+(!known?'back':v?'swap':'empty')+'"></span><small>'+roundTitle(i+1)+'</small><b>'+(!known?'—':v?'互换':'不变')+'</b></button>'
 }).join('')
 return relicSection('shift','兰斯洛特',(shifted(g)?'已互换':'初始阵营')+' · 余 '+(7-n),'<div class="cardRail">'+tiles+'</div>')
}


function swordTargetUI(){
 const options=g.team.filter(i=>i!==g.holder)
 const face=i=>seatFace(i)+'<span>'+esc(g.names[i-1])+'</span>'
 return '<section class="questBlade"><header>'+emblem('sword')+'<strong>王者之剑</strong><small>持剑人</small>'+face(g.holder)+'</header><div class="bladeLabel">选择翻转对象</div><div class="questFaces">'+options.map(i=>'<button aria-pressed="'+(g.target===i)+'" onclick="toggleBladeTarget('+i+')">'+face(i)+'</button>').join('')+'</div></section>'
}
function toggleBladeTarget(i){
 if(g.stage!=='quest'||!g.sword||!g.team.includes(i)||i===g.holder||document.querySelector('.cupPicker.packing'))return
 g.target=g.target===i?0:i
 cue(g.target?'blade':'remove')
 save()
 document.querySelector('.questBlade').outerHTML=swordTargetUI()
}
