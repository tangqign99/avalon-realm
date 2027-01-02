const VERSION='1.1.11',SYNC_ORIGIN='',canBrowser=typeof navigator!=='undefined'
const hostedPages=()=>location.hostname?.endsWith('.github.io')
const canSync=()=>canBrowser&&/^https?:$/.test(location.protocol)&&(!hostedPages()||SYNC_ORIGIN||typeof cloudEnabled!=='undefined'&&cloudEnabled)
const apiURL=p=>SYNC_ORIGIN+p
const roomLink=id=>new URL('./watch.html?view='+id,location.href).href
let localMusic,wake,lockBusy=false,storageWarned=false,upgrade,installApp
function loadTunes(){
 if(location.protocol!=='file:'||window.tuneData)return Promise.resolve()
 return localMusic??=new Promise((ok,no)=>{const s=document.createElement('script');s.onload=ok;s.onerror=()=>{localMusic=null;no()};s.src='music-data.js';document.head.append(s)})
}
function persistRealm(data){
 try{store.realm=JSON.stringify(data);storageWarned=false}
 catch{
  snapshotRealm('空间不足')
  if(!storageWarned){storageWarned=true;tablePrompt('浏览器空间不足，最新进度未写入本地存储。请立即下载完整备份。',()=>exportSession(db))}
 }
}
function exportSession(data){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({schema:'realm1',games:data.history,registry:data.registry,parties:data.parties,pool:data.pool,session:data})],{type:'application/json'}))
 a.download='Avalon-'+data.history.length+'局-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
let vault
function storageVault(){
 return vault??=new Promise((ok,no)=>{
  const req=indexedDB.open('AvalonRealmCopies',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('copies',{keyPath:'id',autoIncrement:true})
  req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)
 })
}
async function snapshotRealm(reason){
 if(!canBrowser||watch)return
 try{
  const json=JSON.stringify(db),v=await storageVault(),tx=v.transaction('copies','readwrite'),s=tx.objectStore('copies')
  s.add({at:Date.now(),reason,json,count:JSON.parse(json).history.length})
  const req=s.getAllKeys()
  req.onsuccess=()=>req.result.slice(0,-10).forEach(id=>s.delete(id))
  await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=no})
  return true
 }catch{if(typeof console!=='undefined')console.warn('本机快照不可用');return false}
}
async function releasePanel(){
 const d=document.createElement('dialog');d.className='releasePanel'
 d.classList.add('vaultUI')
 d.innerHTML=`<div class="vaultHead"><h2>备份与设置</h2><button id="closeSettings" aria-label="关闭设置">×</button></div>
 <div class="vaultTabs"><button aria-pressed="true">常用设置</button><button aria-pressed="false">备份与恢复</button></div>
 <div id="generalPane">${Portraits.settings()}<details class="versionNews"><summary>版本更新公告 <b>V1.1.11</b></summary><ul><li>首页可直接选择实体卡牌、线下无牌或线上房间。支持 6 至 10 人无卡开局。线下用平板开桌扫码入座，线上由房主用手机分享链接。线上语音优先直连，无法直连时自动转发。线上自动收听，按住发言、松手静音。线上身份直接显示。线下夜间按住一次查看身份和视野，松手隐藏。可见玩家显示头像、昵称和座号，能互认的反方可查看队友身份。</li><li>队长在手机上选队员、授剑，其他设备同步显示。投票、出牌和查验由本人操作，收齐后自动推进。需联网，原浏览器可回座。</li><li>夜间限时 30 秒。线上玩家自行选档案或创建昵称，对局自动推进。线下公共圆桌可暂停、撤销、加时、提醒全桌，也可提前结束夜间和发言。线下同桌由被女神查验的玩家抽兰斯洛特牌，点一下抽出，再点同一张翻面。</li></ul><h4>V1.1.10</h4><ul><li>在圆桌言行旁点「听感标记」，记录对玩家身份、阵营的判断和依据。轮流发言时自动选中发言人。</li><li>在梅林推理和历史详情查看「听感汇总」，按轮回顾改判，单独核对「不像梅林」。听感仅存本机，不影响推理评分。</li></ul><h4>V1.1.9</h4><ul><li>梅林推理切到「主观排除」后，点头像排除，再点恢复。标记仅保存在本机，原评分和排名不变。</li><li>未进入刺杀的对局也能在历史详情里查看梅林推测，按最后一次有效表决试算。</li><li>玩家关系整合圆桌图谱与好友默契，支持从个人档案进入。图谱背景、刻线和头像高亮跟随纸色与夜色切换。</li><li>查看单邪赞成、单邪反对、上车获赞和换人改票。可按人数、轮次、位置和身份筛选，逐票回看，模拟改票并分享选中的提案。</li></ul><h4>V1.1.8</h4><ul><li>归档和恢复玩家后自动同步到服务器。玩家名册可查看同步状态，离线时先存本机，联网后重试。</li><li>升级时补传本机原有的归档。按原昵称匹配，同名档案按玩家 ID 匹配。头像和备注仍保留在本机。</li><li>组队可沿用上一车、对比换人。长按头像查看个人轨迹，点选玩家可高亮历次提案中的投票。</li><li>梅林推理新增同车投票对比和双人对决，历史复盘中也能对比两位候选人。</li><li>圆桌增加选人、队长交接、传递湖中女神和翻剑等动效，可在圆桌视角中关闭。</li></ul><h4>V1.1.7</h4><ul><li>梅林推理按梅林开局可见的反方计分。可单独标记奥伯伦和莫德雷德，兰斯洛特以初始身份为准。</li><li>7 人奥伯伦局和 8 人双兰局自动应用对应的行为分。提案显示合计，改票和带队得分可逐项核对。</li><li>历史详情新增刺杀前的梅林推测，提案沿用观战票型，补全反转记录并修复部分历史详情空白的问题。</li></ul><h4>V1.1.6</h4><ul><li>观战记录和私人笔记沿用同一主题，切页或刷新后保留选择。</li><li>梅林推理支持同时展开多位玩家。反对已标记的反方上车时，按全桌赞成比例加分。兰斯洛特建议标记初始红兰。</li><li>对局中隐藏顶部导航，梅林推理移至撤销左侧。圆桌视角、音效与试听、拍刀和公开战报独立成栏，音量显示百分比。</li></ul><h4>V1.1.5</h4><ul><li>对局观战采用紧凑票型与任务卡，新增本机私人笔记、身份标记和快捷输入。</li><li>开局长按座号或头像区域拖动排座。提案记录突出上车玩家，梅林推理补充具体票型和少数反对线索。</li><li>反转牌摊开可选、可洗，点击抽出后再翻面。横屏三栏自适应，长按记录可修改反转、查验和用剑声明。</li></ul><h4>V1.1.4</h4><ul><li>夜间阵容逐张显示角色卡，忠臣使用不同肖像。首任队长支持头像选择，掷骰时显示立体数字骰子。对局工具可在原位展开和收起。</li></ul><h4>V1.1.3</h4><ul><li>移除独立统计栏，对局时长以怀表样式显示在战况横幅右下方，与圆桌居中对齐。</li></ul><h4>V1.1.2</h4><ul><li>提案逐张显示任务牌与用剑标志，湖中女神和刺杀支持头像选人，优化身份录入、综合排行和本日战报。</li></ul><h4>V1.1.1</h4><ul><li>滑动组队与改票、高清抽牌和任务翻牌、倒计时提醒、操作音效与撤销反馈。</li></ul><h4>V1.1.0</h4><ul><li>圆桌头像与选人反馈、每次提案选择发言方向、全屏抽牌与亮牌、梅林分阶段推理、复盘战报优化。</li></ul><h4>V1.0.24</h4><ul><li><strong>圆桌言行</strong>　发言和投票时点座号记录跳派西、推车、不同车和要求女神验人。跳派西可同时推车，合为一条。</li><li><strong>战争档案</strong>　点投票矩阵中的提案可查看对应言行，拖动时间轴可逐条回放。忠臣画像按出场顺序分配。</li><li><strong>玩家情报</strong>　六维评分结合个人与同桌表现，点开指标可查看样本和逐局依据。</li><li><strong>荣誉墙</strong>　按玩家列出 14 项荣誉，达成 3、6、10 次依次解锁铜、银、金级。</li></ul><small>历史对局保留，未录入的言行不会自动补写。</small></details><div id="pwa"></div>
 <label class="wakeRow">对局屏幕常亮<input type="checkbox" id="light" ${store.awake==='off'?'':'checked'} ${navigator.wakeLock?'':'disabled'}></label>
 ${navigator.wakeLock?'':'<small>当前环境不支持屏幕常亮</small>'}</div>
 <div id="backupPane" hidden><strong>本机档案 · ${db.history.length} 局</strong>
 <div class="vaultActions"><button id="full">下载完整备份</button><label>合并对局<input id="merge" aria-label="合并对局" type="file" accept=".json"></label></div>
 <small>导入 JSON 备份时自动跳过重复对局。</small>
 <p>本机快照<button id="take">创建快照</button></p>
 <details><summary>恢复快照 · 最近 10 份</summary><div id="copies">正在读取</div></details>
 <details ${db.trash?.length?'':'hidden'}><summary>最近删除 · ${db.trash?.length||0}</summary><div id="bin"></div></details>
 <small id="space"></small></div>`
 const tabs=[...d.querySelectorAll('.vaultTabs button')]
 tabs.forEach((button,i)=>button.onclick=()=>{
  tabs.forEach(t=>t.setAttribute('aria-pressed',t===button))
  q('generalPane').hidden=!!i;q('backupPane').hidden=!i;d.scrollTop=0
 })
 document.body.append(d);d.onclose=()=>d.remove();d.showModal()
 const q=k=>d.querySelector('#'+k)
 if(!watch&&window.isSecureContext&&navigator.serviceWorker&&location.protocol!=='file:'){
  const box=document.createElement('section')
  box.className='offlineTools'
  box.innerHTML='<strong>离线资源</strong><p id="packState">检查资源中…</p><div class="vaultActions"><label id="pickPack" style="display:inline-flex;position:relative;overflow:hidden;border-radius:10px;padding:12px;background:#874017;color:white">导入离线包<input type="file" aria-label="导入离线包" id="packInput" style="position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer"></label> <button id="onlinePack">在线补齐</button> <button id="verifyPack">校验</button></div>'
  q('pwa').before(box)
  q('packInput').onclick=e=>{e.target.value='';q('packState').textContent='请选择“文件”中的 Avalon-'+VERSION+'.avalon，无需解压。'}
  q('packInput').oncancel=()=>{q('packState').textContent='未选择文件，未开始导入。可重新选择。'}
  q('packInput').onchange=e=>{const f=e.target.files[0];if(f){d.close();prepareHost('file',f)}}
  q('onlinePack').onclick=()=>{d.close();prepareHost('online')}
  q('verifyPack').onclick=()=>{d.close();prepareHost('check')}
  packStatus(q('packState'))
 }
 if(typeof cloudEnabled!=='undefined'&&cloudEnabled)item('pwa',store.cloudStatus||'历史记录','同步历史',()=>{d.close();syncArchive()})
 q('full').onclick=()=>exportSession(db)
 q('take').onclick=async()=>{const ok=await snapshotRealm('手动');d.close();if(ok){releasePanel();document.querySelector('.vaultUI[open] .vaultTabs button:last-child')?.click()}else tablePrompt('快照不可用，请下载完整备份',()=>exportSession(db))}
 q('light').onchange=e=>{store.awake=e.target.checked?'on':'off';updateDevice()}
 q('merge').onchange=e=>{const f=e.target.files[0];if(f){d.close();importData(f)}}
 q('closeSettings').onclick=()=>d.close()
 function item(where,text,label,click){
  const row=document.createElement('p'),b=document.createElement('button')
  row.textContent=text+' ';b.textContent=label;b.onclick=click;row.append(b);q(where).append(row)
 }
 for(const h of db.trash||[])item('bin',dateLabel(h),'恢复',()=>{
  if(db.history.some(x=>x.game_id===h.game_id))return tablePrompt('这局已在档案中')
  db.trash=db.trash.filter(x=>x!==h);db.history.push(h);db.history.sort((x,y)=>y.date-x.date);save();d.close();render();releasePanel()
 })
 if(installApp)item('pwa','桌面应用','安装',()=>installApp?.prompt())
 if(!watch&&navigator.serviceWorker&&location.protocol!=='file:')item('pwa','当前版本 '+VERSION,'检查更新',()=>checkRealm(true))
 if(navigator.storage?.estimate)navigator.storage.estimate().then(x=>{q('space').textContent='浏览器存储已用 '+Math.ceil(x.usage/1048576)+' MB · 快照仅保存在本机'})
 try{
  const v=await storageVault(),req=v.transaction('copies').objectStore('copies').getAll()
  req.onsuccess=()=>{
   q('copies').textContent=req.result.length?'':'暂无记录'
   for(const x of req.result.reverse())item('copies',new Date(x.at).toLocaleString()+' · '+x.reason+' · '+x.count+' 局','恢复',()=>{
    if(g)return tablePrompt('请先结束当前对局')
    tablePrompt('将替换本机当前档案，恢复前会自动备份。继续吗？',async()=>{
     if(!await snapshotRealm('恢复前'))return tablePrompt('恢复前备份失败，未替换')
     try{const copy=JSON.parse(x.json);if(copy.game){delete copy.game.room;delete copy.game.key}store.realm=JSON.stringify(copy);location.reload()}catch{tablePrompt('恢复失败，请检查存储空间')}
    })
   })
  }
 }catch{q('copies').textContent='本机快照不可用，请下载完整备份'}
}
async function updateDevice(){
 syncClockAudio()
 if(!canBrowser||watch)return
 if(g?.stage==='night'&&location.protocol==='file:')loadTunes().catch(()=>{})
 if(!navigator.wakeLock)return
 const needed=g&&g.stage!=='done'&&store.awake!=='off'&&!document.hidden
 if(!needed){wake?.release().catch(()=>{});wake=null;return}
 if(wake&&!wake.released||lockBusy)return
 lockBusy=true
 try{wake=await navigator.wakeLock.request('screen')}catch{}finally{lockBusy=false}
}
async function invite(){
 if(!canSync())return tablePrompt('当前站点尚未连接同步服务。局域网使用请通过电脑的局域网地址打开。')
 if(!g.room)await share()
 if(!g?.room)return
 const url=roomLink(g.room)
 if(!window.qrcode)await new Promise(ok=>{const s=document.createElement('script');s.src='qrcode.js';s.onload=s.onerror=ok;document.head.append(s)})
 const d=document.createElement('dialog');d.className='invite'
 let svg=''
 if(window.qrcode){const qr=qrcode(0,'M');qr.addData(url);qr.make();svg=qr.createSvgTag(5,18)}
 d.innerHTML='<h2>扫码加入 · '+g.room.slice(0,6).toUpperCase()+'</h2>'+svg+'<p>同桌只读 · 无需登录</p><input readonly><footer><button>复制链接</button><button>完成</button></footer>'
 document.body.append(d);d.onclose=()=>d.remove();d.showModal()
 const input=d.querySelector('input');input.value=url;input.onclick=()=>input.select()
 const [copy,close]=d.querySelectorAll('button');close.onclick=()=>d.close()
 copy.onclick=async()=>{input.select();try{await navigator.clipboard.writeText(url);copy.textContent='已复制'}catch{if(document.execCommand('copy'))copy.textContent='已复制';else copy.textContent='请长按复制'}}
}
function connectTable(){
 if(typeof g!=='undefined'&&g?.handId)return
 if(!canSync()||watch||!g||g.stage==='done')return
 if(g.room)publish();else share()
}
if(canBrowser){
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installApp=e})
 document.addEventListener('visibilitychange',()=>{updateDevice();if(!document.hidden)connectTable()})
 window.addEventListener('online',connectTable)
 window.addEventListener('load',()=>{
  connectTable()
  if(!watch&&location.hash.startsWith('#import='))receiveArchive()
  if(!watch&&db.history.length&&!store.copiedV1)snapshotRealm('首次启动').then(ok=>{if(ok)store.copiedV1='yes'})
  if('serviceWorker' in navigator&&location.protocol!=='file:'){
   let controlled=!!navigator.serviceWorker.controller
   navigator.serviceWorker.oncontrollerchange=()=>{if(controlled&&!g)location.reload();controlled=true}
   checkRealm()
  }
 })
}
async function receiveArchive(){
 const input=location.hash.slice(8)
 history.replaceState(null,'',location.pathname+location.search)
 try{
  const zip=Uint8Array.from(atob(input),c=>c.charCodeAt(0))
  const text=await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
  const data=JSON.parse(text)
  if(data.schema!=='realm1'||!Array.isArray(data.games))throw Error()
  tablePrompt('从本机备份合并 '+data.games.length+' 局？已有记录会保留，重复对局会跳过。',()=>importData(new Blob([text])))
 }catch{tablePrompt('自动迁移不可用，请从备份与设置中选择历史 JSON 合并。')}
}
let realmReg,updateBox,updateState={},later=false,autoApply=false,checking=false,lastCheck=0
function updatePrompt(force=false){
 if(g||watch||(!force&&(later||(!updateBox?.open&&document.querySelector('dialog[open]')))))return
 if(!updateBox?.open){
  const d=updateBox=document.createElement('dialog')
  d.className='releasePanel'
  d.innerHTML='<h2></h2><p></p><progress max="100" style="width:100%;accent-color:#a56a31"></progress><p aria-live="polite"></p><button>稍后更新</button> <button>立即更新</button>'
  d.onclose=()=>{d.remove();if(updateBox===d){later=true;autoApply=false}}
  document.body.append(d);d.showModal()
  d.querySelector('button').onclick=()=>d.close()
 }
 const d=updateBox,[note,status]=d.querySelectorAll('p'),[cancel,ok]=d.querySelectorAll('button'),bar=d.querySelector('progress')
 const {version,percent,notes,error,current,bytes}=updateState
 const ready=upgrade?.state==='installed'
 d.querySelector('h2').textContent=error?'更新未完成':current?'已是最新版本':upgrade?'发现新版本':'正在检查更新'
 note.textContent='V'+VERSION+(version?' → V'+version:'')+(notes?' · '+notes:'')+(bytes?' · 资源约 '+Math.ceil(bytes/1024)+' KB':'')
 bar.hidden=!!(error||current)
 if(percent==null)bar.removeAttribute('value');else bar.value=ready?100:percent
 status.textContent=error|| (current?'无需更新':ready?'已就绪 · 100%':upgrade?'正在校验并补齐资源 '+(percent??0)+'%':'正在连接更新服务…')
 cancel.textContent=error||current?'关闭':'稍后更新'
 ok.hidden=!!current;ok.disabled=autoApply&&!error
 ok.textContent=error?'重试':autoApply?'准备完成后自动更新':'立即更新'
 ok.onclick=()=>{if(error)return checkRealm(true);autoApply=true;updatePrompt()}
 if(autoApply&&ready&&!g&&d.open)upgrade.postMessage('activate')
}
function trackRealm(sw){
 if(!sw||!navigator.serviceWorker.controller||watch||upgrade===sw)return
 upgrade=sw;updateState={};later=false
 sw.onstatechange=()=>{
  if(upgrade!==sw)return
  if(sw.state==='redundant'){upgrade=null;autoApply=false;updateState={error:'新版资源未能完整加载，已保留当前版本。请联网重试。'}}
  updatePrompt()
 }
 sw.postMessage('status')
 updatePrompt()
}
async function checkRealm(manual=false){
 if(watch||!navigator.serviceWorker||location.protocol==='file:')return
 if(manual&&g)return tablePrompt('对局结束后可安装更新')
 if(manual){later=false;if(!upgrade)updateState={};updatePrompt(true)}
 if(checking||upgrade||(!manual&&Date.now()-lastCheck<60000))return
 lastCheck=Date.now();checking=true
 try{
  realmReg ||= await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
  realmReg.onupdatefound=()=>trackRealm(realmReg.installing)
  trackRealm(realmReg.waiting||realmReg.installing)
  if(!upgrade&&navigator.serviceWorker.controller){
   await realmReg.update()
   trackRealm(realmReg.waiting||realmReg.installing)
  }
  if(!upgrade)updateState=navigator.onLine===false?{error:'当前离线，请联网后重试。'}:{current:true}
 }catch{if(!upgrade)updateState={error:'检查失败，请确认网络连接后重试。当前版本可以继续使用。'}}
 finally{checking=false;if(updateBox?.open)updatePrompt()}
}
if(canBrowser&&navigator.serviceWorker){
 navigator.serviceWorker.addEventListener('message',e=>{
  if(e.source!==upgrade||!e.data?.realmUpdate)return
  updateState=e.data.realmUpdate;updatePrompt()
 })
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkRealm()})
 window.addEventListener('online',()=>{lastCheck=0;checkRealm()})
 setInterval(()=>{if(upgrade&&!later&&!g&&!updateBox?.open&&!document.hidden)updatePrompt()},2000)
}
