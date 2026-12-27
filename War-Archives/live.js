const $=id=>document.getElementById(id),missing='暂无记录',title=r=>'第'+'〇一二三四五'[r]+'轮',evil=i=>game.sides[i-1]==='邪恶'
let seats,names,extra={}
document.documentElement.style.overflow='hidden';let games,winFilter=0
function refreshList(){games=parent.archiveSource()
games=games.filter(g=>(!extra.day||g.day===extra.day)&&(!extra.cast||[...g.cast,...g.roles].some(r=>r.includes(extra.cast))||extra.cast==='兰斯洛特'&&g.mode)&&(!extra.outcome||g.kill&&g.w===(extra.outcome==='刺杀成功'?'邪恶':'正义'))&&(!extra.rule||(extra.rule==='湖中女神'?g.lady||g.checks.length:extra.rule==='王者之剑'?g.sword||g.logs.some(a=>a.holder):g.mode)))
for(const g of games){
 g.done=g.logs.filter(a=>a.f!==null);g.j=g.done.filter(a=>a.ok).length;g.id=String(g.index+1).padStart(3,'0')
}
}
refreshList()
function syncTheme(){document.body.classList.toggle('paper',parent.document.body.dataset.theme==='paper')}
syncTheme()
$('home').innerHTML='<div class="hero"><label>AVALON WAR ARCHIVES</label><h1>战争档案中心</h1><div id="stats"></div></div><div class="tools"><nav id="filters"></nav><div><button id="refine" onclick="panel(1)">筛选</button><button id="transfer" onclick="panel(2)">导入与导出</button></div></div><form id="query" hidden><select aria-label="人数" id="size"><option value="0">全部人数</option><option value="6">6 人</option><option value="7">7 人</option><option value="8">8 人</option><option value="9">9 人</option><option value="10">10 人</option></select><label><input type="checkbox" id="tonight"> 今晚 19:00 起</label><input type="search" id="playerName" placeholder="搜索玩家昵称" aria-label="玩家昵称"><input id="day" type="date" aria-label="日期"><select id="cast"><option value="">全部角色配置</option><option>奥伯伦</option><option>莫德雷德</option><option>兰斯洛特</option><option>莫甘娜</option><option>混子</option></select><select id="outcome"><option value="">全部刺杀结果</option><option>刺杀成功</option><option>刺杀失败</option></select><select id="rule"><option value="">全部玩法</option><option>湖中女神</option><option>王者之剑</option><option>阵营转换</option></select><button type="button" onclick="applyQuery(true)">重置</button><button class="share">应用筛选</button></form><article id="backup" hidden><small>备份含私人记录，请妥善保管。</small><div id="downloads"></div><label>导入原版全量 JSON 或应用备份<input type="file" accept=".json" onchange="if(this.files[0])parent.importData(this.files[0])"></label></article><div id="list"></div>'
function variant(g){
 const v=['奥伯伦','莫德雷德','兰斯洛特'].filter(k=>[...g.roles,...g.cast].some(r=>r.includes(k))||(k==='兰斯洛特'&&g.mode))
 return v.length?v.join('、')+'局':g.roles.includes(missing)?missing:'标准局'
}
const crest=w=>'<i class="shield '+(w==='邪恶'?'red':'')+'"></i>'
function track(g){
 const badges=g.done.slice().sort((a,b)=>a.r-b.r).map(a=>{
  const label=title(a.r)+(a.ok?'成功':'失败')
  return '<i role="img" title="'+label+'" aria-label="'+label+'" class="'+(a.ok?'yes':'no')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 21 5V12Q20 18 12 22Q4 18 3 12V5Z"/><path d="'+(a.ok?'M7 12l3 3 7-7':'M9 9l6 6m0-6-6 6')+'"/></svg></i>'
 })
 return '<div class="track">'+(badges.join('')||'暂无记录')+'</div>'
}
function list(f=0){
 winFilter=f
 const rate=w=>!games.length?'—':Math.round(games.filter(g=>g.w===w).length*100/games.length)+'%'
 $('stats').innerHTML='战役　<strong>'+String(games.length).padStart(2,'0')+'</strong>　 /　 正义方胜率　<strong>'+rate('正义')+'</strong>　 /　 邪恶方胜率　<strong>'+rate('邪恶')+'</strong>'
 $('filters').innerHTML=['全部战役','正义方胜利','邪恶方胜利'].map((t,i)=>'<button aria-pressed="'+(f===i)+'" onclick="list('+i+')">'+t+'</button>').join('')
 $('list').innerHTML=games.map((g,i)=>f&&g.w!==['','正义','邪恶'][f]?'':'<button class="campaign" onclick="openGame('+i+',this)">'+crest(g.w)+'<div><label>NO. '+g.id+'　 /　'+g.date+'</label><h2>'+g.w+'方胜利</h2></div><div class="meta">'+g.names.length+' 人 · <b>'+variant(g)+'</b><br>'+g.duration+(g.kill?' · '+(g.w==='邪恶'?'刺杀成功':'刺杀失败'):'')+('<span class="rules">'+[g.lady||g.checks.length?'湖中女神':'',g.sword||g.logs.some(a=>a.holder)?'王者之剑':''].filter(Boolean).join(' · ')+'</span>')+'</div>'+track(g)+'<strong><span class="yes">'+g.j+'</span> : <span class="no">'+(g.done.length-g.j)+'</span></strong><span class="go">回放　›</span></button>').join('')
 if(!$('list').children.length)$('list').textContent='暂无记录'
 const {n,t,q}=parent.archiveQuery()
 $('refine').textContent='筛选'+([n,t,q,...Object.values(extra)].some(Boolean)?' · '+[n,t,q,...Object.values(extra)].filter(Boolean).length:'')
}
function panel(i){
 const box=$(i===1?'query':'backup')
 $(i===1?'backup':'query').hidden=true
 box.hidden=!box.hidden
 const {n,t,q}=parent.archiveQuery()
 $('size').value=n;$('tonight').checked=t;$('playerName').value=q
}
function applyQuery(reset){
 for(const k of ['day','cast','outcome','rule'])extra[k]=reset?($(k).value=''):$(k).value
 parent.archiveQuery(reset?0:+$('size').value,!reset&&$('tonight').checked,reset?'':$('playerName').value.trim())
 $('query').hidden=true;refreshList();list(winFilter)
}
$('query').onsubmit=e=>{e.preventDefault();applyQuery(false)}
$('downloads').innerHTML='<button onclick="parent.releasePanel()">恢复与最近删除</button>'+['全量 JSON','胜率清单','逐局全量','角色榜'].map((v,i)=>'<button onclick="parent.download('+i+')">'+v+'</button>').join('')+' <a href="https://tangqign99.github.io/avalon-app/" target="_blank" rel="noopener">原应用 ↗</a>'
let trigger,loadingReplay=false
async function openGame(i,b){
 if(loadingReplay)return
 loadingReplay=true
 const battle=games[i]
 $('archiveError')?.remove()
 const top=parent.scrollY
 try{
  if(!window.replay){
   b.disabled=true
   await new Promise((ok,fail)=>{const s=document.createElement('script');s.src='War-Archives/actual.js';s.onload=ok;s.onerror=fail;document.head.append(s)})
  }
  if(!b.isConnected)return
  // Keep the list visible until the selected record has rendered successfully.
  replay(battle)
  parent.archiveTools(battle.index)
  trigger=b;window.listTop=top
  $('home').hidden=true;$('detail').hidden=false;parent.scrollTo(0,0)
 }catch(error){
  console.error('战报详情加载失败',error)
  $('detail').hidden=true;$('detail').replaceChildren();$('home').hidden=false
  const message=document.createElement('p')
  message.id='archiveError';message.setAttribute('role','alert')
  message.textContent='战报详情加载失败，请重新点选这场战役或刷新页面。'
  b.after(message)
 }finally{
  b.disabled=false;loadingReplay=false
 }
}

list()
if(!games.length)$('list').innerHTML='<p>暂无记录</p><button onclick="parent.releasePanel()">同步或导入历史</button>'
new ResizeObserver(()=>{if(frameElement)frameElement.style.height=Math.ceil(document.querySelector('main').getBoundingClientRect().height+4)+'px'}).observe(document.querySelector('main'))
