// A gathering groups archived games without changing their seat or name snapshots.
function gathering(){return db.parties?.at(-1)}
function dayReport(){
 const d=new Date()
 const date=d.setHours(0,0,0,0),tomorrow=new Date(date)
 return {daily:true,date,end:tomorrow.setDate(tomorrow.getDate()+1)}
}
function partyGames(p=gathering()){
 return p?db.history.filter(h=>h.stage==='done'&&(p.daily?h.date>=p.date&&h.date<p.end:h.party===p.id)).sort((a,b)=>a.date-b.date):[]
}
function partySwitch(){
 if(g)return tablePrompt('请先结束本局')
 const p=gathering()
 if(p&&!p.end)return tablePrompt('结束聚会并保留战报？',()=>{p.end=Date.now();save();render()})
 ;(db.parties??=[]).push({id:registryId(),date:Date.now()});save();render()
}
function partyTotals(p){
 const list=partyGames(p),map=new Map()
 for(const h of list)h.player_ids.forEach((key,i)=>{
  const id=rootPlayer(key),r=map.get(id)||{name:regLabel(registered(id)),games:0,w:0,n:0,run:0,best:0,rides:0,hits:0}
  r.games++
  const faction=side(h,i),valid=['正义','邪恶'].includes(faction)&&['正义','邪恶'].includes(h.w)
  if(valid){r.n++;if(faction===h.w)r.w++}
  r.run=valid&&faction===h.w?r.run+1:0;r.best=Math.max(r.best,r.run)
  r.rides+=h.logs.filter(a=>a.f!==null&&a.team.includes(i+1)).length
  if(h.kill&&h.w==='邪恶'&&h.roles[i]==='刺客')r.hits++
  r.rescues=(r.rescues||0)+Number(h.kill===i+1&&h.w==='正义'&&faction==='正义'&&!!h.roles[i]&&h.roles[i]!=='梅林')
  map.set(id,r)
 })
 const ranks=[...map.values()].sort((a,b)=>b.w-a.w||a.n-b.n||b.games-a.games)
 const awards=['best','hits','rides','rescues'].map((k,i)=>{
  const top=Math.max(0,...ranks.map(x=>x[k]))
  return [['最长连胜','刺杀成功','出征最多','最佳掩护'][i],top?ranks.filter(x=>x[k]===top).map(x=>x.name).join('、')+' · '+top+(i?' 次':' 局'):'暂无记录']
 })
 const count=w=>list.filter(h=>h.w===w).length
 return {ranks,awards,list,line:list.length+' 局　'+ranks.length+' 人　'+Math.round((p?.daily?list.reduce((n,h)=>n+Math.max(0,(h.end||h.date)-h.date),0):(p?.end||Date.now())-(p?.date||Date.now()))/60000)+' 分钟',score:'正义  '+count('正义')+'   :   '+count('邪恶')+'  邪恶'}
}
function portal(){
 initSettings()
 const t=partyTotals(dayReport())
 return '<div class="gate"><div class="intro"><h1>阿瓦隆</h1><div class="emblem">'+crest+'</div><h2 class="order">抵抗组织</h2><p>莫德雷德的叛徒版</p></div><article class="entry">'+
 (g?'<p>'+g.names.length+' 人 · '+roundTitle(g.r)+' · '+(phases[g.stage]||'夜间行动')+'</p>'+cta('继续对局',go('play')):'<div class="gateModes">'+playModes.map(([name,tip,symbol],i)=>'<button onclick="chooseMode('+i+')">'+icon(symbol)+'<span><b>'+name+'</b><small>'+tip+'</small></span><span aria-hidden="true">›</span></button>').join('')+'</div>')+
 '<div class="gatePair">'+btn(icon('link')+' 加入对局','joinTable()')+btn(icon('crown')+' '+'本日战报',"partyIndex=-1;show('party')")+'</div>'+
 (t.list.length?'<p>'+t.line+'<br><b>'+t.score+'</b></p>':'')+
 '<div class="gatePair">'+btn(icon('history')+' 战争档案',go('history'))+btn(icon('stats')+' 玩家情报',go('stats'))+'</div><button class="releaseBtn" onclick="releasePanel()">备份与设置 · '+VERSION+'</button></article></div>'
}
let partyIndex=-1
function gatheringView(){
 const all=db.parties||[],latest=gathering(),p=all[partyIndex]||dayReport()
 const t=partyTotals(p)
 return '<article class="feast"><small>AVALON　 /　 ROUND TABLE</small><h1>'+(p.daily?'本日战报':p.end?'历史聚会':'今夜战况')+'</h1>'+
 (all.length?'<select aria-label="战报范围" onchange="partyIndex=+this.value;render()"><option value="-1">本日战报</option>'+all.map((x,i)=>'<option value="'+i+'" '+(x===p?'selected':'')+'>'+new Date(x.date).toLocaleString()+(x.end?'':' · 进行中')+'</option>').reverse().join('')+'</select>':'')+
 (p.daily?'<small>按开局日期 · 本地时间 00:00 换日</small>':'')+(p?'<p>'+t.line+'</p><h2>'+t.score+'</h2>':'')+
 (t.list.length?t.ranks.map((x,i)=>'<div class="rankLine"><b>'+(x.n?i+1:'—')+'</b><strong>'+esc(x.name)+'</strong><small>'+x.games+' 局</small><span>'+(x.n?x.w+' 胜 '+(x.n-x.w)+' 负':'暂无记录')+'</span></div>').join('')+'<small>按胜场排序 · 未知阵营不计胜负</small><h3>'+(p.daily?'本日荣誉':'聚会荣誉')+'</h3>'+t.awards.map(([k,v])=>'<p>'+k+'　<b>'+esc(v)+'</b></p>').join('')+cta(p.daily?'保存本日战报':'保存历史战报','partyPoster()'):'<p>暂无已结束的对局</p>')+
 (!g?btn(latest&&!latest.end?'结束聚会':'开启新聚会','partyIndex=-1;partySwitch()'):'')+btn(g?'继续对局':'开局',go(g?'play':'home'))+'</article>'
}
function partyPoster(){
 const p=db.parties?.[partyIndex]||dayReport(),t=partyTotals(p),paper=document.body.dataset.theme==='paper'
 const c=document.createElement('canvas'),ctx=c.getContext('2d'),ink=paper?'#392616':'#fff0d7',gold=paper?'#894418':'#eac68a'
 c.width=1080;c.height=895+82*t.ranks.length+80*Math.ceil(t.list.length/8)
 const bg=ctx.createLinearGradient(0,0,0,c.height)
 bg.addColorStop(0,paper?'#f1d7ab':'#1a344b');bg.addColorStop(.55,paper?'#fff7df':'#0a1523');bg.addColorStop(1,paper?'#edd0a2':'#182c43')
 ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle=gold;ctx.lineWidth=2
 for(const a of [26,36])ctx.strokeRect(a,a,c.width-2*a,c.height-2*a)
 const line=(s,y,size,x=540,align='center',w=920,color=ink)=>{ctx.fillStyle=color;ctx.font='600 '+size+'px serif';ctx.textAlign=align;ctx.fillText(s,x,y,w)}
 line('✦    A V A L O N    R E A L M    ✦',100,26,540,'center',900,gold)
 line(p.daily?'本日战报':'历史聚会',195,70);line(new Date(p.date).toLocaleDateString()+'　·　'+t.line,255,32);line(t.score,343,52,540,'center',900,gold)
 let y=400
 const blue=paper?'#225e78':'#8cd9ff',red=paper?'#953728':'#ff9a86'
 const total=t.list.length,justice=t.list.filter(h=>h.w==='正义').length
 ctx.fillStyle=red;ctx.fillRect(82,366,916,10);ctx.fillStyle=blue;ctx.fillRect(82,366,916*justice/total,10)
 t.list.forEach((h,i)=>{
  const x=137+i%8*115,base=440+80*Math.floor(i/8)
  const wins=h.logs.filter(a=>a.f!==null&&a.ok).length,loss=h.logs.filter(a=>a.f!==null&&!a.ok).length
  ctx.fillStyle=h.w==='正义'?'#225e78':'#953728';ctx.beginPath();ctx.roundRect(x-51,base-39,102,64,11);ctx.fill()
  line('第 '+(i+1)+' 局',base-14,18,x,'center',96,'#fff3d7')
  line((wins+loss?wins+' : '+loss:'—')+(h.kill?' ⚔':''),base+14,23,x,'center',98,'#fff')
 })
 y+=80*Math.ceil(total/8)
 line('蓝 · 正义胜     红 · 邪恶胜     数字为任务比分     ⚔ 刺杀',y+22,23,540,'center',900,gold)
 line('圆桌战绩     /     按胜场排序',y+85,31,540,'center',900,gold)
 y+=160
 t.ranks.forEach((x,i)=>{ctx.fillStyle=paper?'#93522010':'#ffffff09';ctx.fillRect(76,y-49,928,70)
 line(x.n?i+1:'—',y,34,126,'center',65,gold);line(x.name,y,37,200,'left',360);line(x.games+' 局',y,27,520);line(x.n?Math.round(x.w/x.n*100)+'%':'—',y,34,663,'center',125,gold);line(x.n?x.w+' 胜 '+(x.n-x.w)+' 负':'暂无记录',y,34,957,'right',235);y+=82})
 line('✦   圆桌荣誉   ✦',y+15,32,540,'center',850,gold);y+=62
 t.awards.forEach(([k,v])=>{line(k,y+25,32,105,'left',180,gold);line(v,y+25,32,973,'right',655);y+=62})
 shareImage(c,{date:new Date(p.date).toLocaleDateString().replaceAll('/','-')+'-'+(p.daily?'本日战报':'历史聚会')})
}
function configSnapshot(){
 const {roles,lady,sword,mode,timing,total,per,people}=setupState
 return {roles:[...roles],lady,sword,mode,timing,total,per,count:people.length}
}
function savePreset(){
 tablePrompt('为配置命名',value=>{
  const name=value.trim().slice(0,24);if(!name)return tablePrompt('请输入名称')
  const list=db.presets??=[]
  const add=()=>{db.presets=list.filter(x=>x.name!==name).concat({name,...configSnapshot()});save();refreshLobby()}
  if(list.some(x=>x.name===name))tablePrompt('覆盖同名配置？',add);else add()
 },'name')
}
function presetBar(){
 return (db.lastSetup?'<div class="lastLine">'+btn('沿用上一局 · '+db.lastSetup.count+' 人','rematch(1)')+'</div>':'')+'<details class="presets"><summary>常用配置'+(db.presets?.length?' · '+db.presets.length:'')+'</summary>'+
 [7,8,10].map(n=>btn(n+' 人推荐','usePreset('+(-n)+')')).join('')+
 (db.presets||[]).map((x,i)=>'<div>'+btn(esc(x.name)+' · '+x.count+' 人','usePreset('+i+')')+btn('删除','removePreset('+i+')')+'</div>').join('')+btn('＋ 保存当前配置','savePreset()')+'</details>'
}
function removePreset(i){tablePrompt('删除此配置？',()=>{db.presets.splice(i,1);save();refreshLobby()})}
function usePreset(i){
 const x=i<0?{...defaults(-i),count:-i,timing:1,total:240,per:60}:db.presets[i]
 setupState={...x,roles:x.roles.slice(),people:fillSeats(setupState.people,x.count),first:1};swapFrom=-1;refreshLobby()
}
function rematch(mode){
 if(g)return
 const x=db.lastSetup
 if(!x||mode===2){swapFrom=-1;setupState=undefined;return show('home')}
 const people=x.ids.map(id=>registered(id)).map(p=>p&&!p.archived?regLabel(p):'')
 const available=people.every(Boolean)&&new Set(people).size===people.length
 setupState={...x,roles:x.roles.slice(),first:1,people:fillSeats(people,x.count)}
 swapFrom=-1;show('home')
 if(!available)return tablePrompt('上局名册已调整，请先核对座位')
 if(mode===0)startGame()
}
function celebration(h){
 const a=h.logs.filter(x=>x.f!==null),j=a.filter(x=>x.ok).length,assassin=h.roles.indexOf('刺客')
 return '<article class="victory '+(h.w==='邪恶'?'fallen':'')+'">'+scoreCrest(h.w==='正义')+'<h1>'+esc(h.w)+'方胜利</h1><h3>'+esc(h.why)+'</h3><h2>正义 '+j+'　✦　'+(a.length-j)+' 邪恶</h2>'+
 (h.kill?'<p>'+(assassin>=0?esc(h.names[assassin]):'刺客')+'　⚔　'+esc(h.names[h.kill-1])+'</p>':'')+
 '<p>'+Math.round((h.end-h.date)/60000)+' 分钟　·　'+h.names.length+' 人局</p><p>'+h.logs.length+' 次提案　'+(h.logs.length-a.length)+' 次否决　'+(h.mode?h.deck.slice(0,h.r).filter(Boolean).length+' 次转换':'')+'</p>'+
 btn('查看复盘','openLastBattle()')+btn('保存战报','shareArchive(0)')+cta('原班人马再来一局','rematch(0)')+btn('调整座位','rematch(1)')+btn('重新配置','rematch(2)')+btn('本日战报',"partyIndex=-1;show('party')")+btn('跳过动效',"this.parentNode.classList.add('still')")+'</article>'
}
function openLastBattle(){
 archiveQuery(0,false,'');show('history')
 const frame=el('warFrame')
 frame.addEventListener('load',()=>{const b=frame.contentDocument.querySelector('.campaign');if(b)b.click()},{once:true})
}
function bulkVote(against){cue(against?'nay':'aye');g.no=against?seats():[];save();render()}
function seatMarks(i){
 return (g.lady===i?'<img src="media/lake.webp" alt="湖中女神">':'')+(g.holder===i?'<img src="media/sword.webp" alt="持剑">':'')
}
function nightAura(step,i,n){
 const el=document.getElementById('nightAura')
 if(!el)return
 const phase=i===n-1&&i>=0?'dawn':/派西|派希/.test(step)?'knight':/梅林/.test(step)?'seer':/红色|邪恶|坏人|反派|反方|爪牙/.test(step)?'raven':'moon'
 el.className=phase
 el.innerHTML=(phase==='raven'?scoreCrest(false):phase==='knight'?scoreCrest(true):icon(phase==='moon'?'moon':phase==='dawn'?'crown':'magic'))+'<span>'+esc((step||'夜幕降临').replaceAll('红色方','邪恶方').replaceAll('蓝色方','正义方'))+'</span>'
}