const tunes=['湖畔晨光','庭院拨弦','远山和声']
let tuneIndex=[0,1,2].includes(Number(localStorage.realmTune))?Number(localStorage.realmTune):2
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
 const source=sword?row.holder:row.from,target=sword?row.target:row.to
 const list=sword?row.team.filter(n=>n!==source):seats().filter(n=>!g.checks.some(c=>c.r<=r&&c.from===n))
 const labels=sword?swordClaims:['待声明','称为正义方','称为邪恶方','拒绝声明']
 if(row.confirmed)return '<button class="foldClaim" onclick="claimFold('+sword+','+r+',false)">'+emblem(sword?'sword':'lake')+chip(source)+' → '+chip(target)+'<b>'+labels[row.claim||0]+'</b>　✎</button>'
 return '<div class="statement"><h3>'+(sword?'<img src="media/sword.webp" alt=""> 王者之剑':emblem('lake')+' 湖中女神')+'</h3><b>'+person(source)+(sword?' 用剑对象':' 传给 '+(target?person(target):'待录入'))+'</b>'+(sword||!target||g.stage==='done'?'<div class="pills">'+list.map(n=>'<button aria-pressed="'+(n===target)+'" onclick="setRecipient('+sword+','+(n===target?0:n)+','+r+')">'+person(n)+'</button>').join('')+'</div>':'')+'<div class="pills claims">'+labels.map((v,k)=>!sword&&!k?'':'<button '+(!target?'disabled':'')+' aria-pressed="'+((row.claim||0)===k)+'" onclick="recordClaim('+sword+','+k+',false,'+r+');refresh()">'+v+'</button>').join('')+'</div>'+(!sword?'<input placeholder="公开声明备注（选填）" value="'+esc(row.note||'')+'" oninput="recordClaim(false,this.value,true,'+r+')">':'')+(target&&(sword||row.claim)?btn('✓ 确认声明','claimFold('+sword+','+r+',true)',true):'')+'</div>'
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
function ledgerLine(r,from,to,text,tone=''){
 return '<div class="relicLine"><small>'+roundTitle(r)+'</small><span>'+chip(from)+(to?' → '+chip(to):'')+'</span><b class="'+tone+'">'+text+'</b></div>'
}
function lakeLedger(h){
 if(!h.lady)return ''
 return relicSection('lake','湖中女神',chip(h.lady)+'持有',(h.checks||[]).map(c=>ledgerLine(c.r,c.from,c.to,['待声明','称正义','称邪恶','拒绝声明'][c.claim]||'未声明',['','blue','red'][c.claim]||'')+(c.note?'<small>'+esc(c.note)+'</small>':'')).join(''))
}
function swordLedger(h){
 const rows=h.logs.filter(a=>a.holder&&a.f!==null)
 if(!rows.length&&!h.holder)return ''
 return relicSection('sword','王者之剑',h.holder?chip(h.holder)+'持剑':rows.length+' 轮',rows.map(a=>ledgerLine(a.r,a.holder,a.target,a.target===0?'未使用':a.claim?['','称成功','称失败'][a.claim]:a.target?'已翻转':'待录入')).join(''))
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
 const choice=(label,value)=>'<button aria-pressed="'+(g.target===value)+'" onclick="setOne(&quot;target&quot;,'+value+')">'+label+'</button>'
 return '<div class="bladePick"><div class="bladeOwner">'+emblem('sword')+'<span>持剑人</span>'+person(g.holder)+'</div><div class="bladeLabel">选择翻转对象</div><div class="bladeTargets" style="--targets:'+options.length+'">'+options.map(i=>choice(person(i),i)).join('')+'</div><div class="bladeOther">'+choice('不使用',0)+choice('下轮补录',null)+'</div></div>'
}
