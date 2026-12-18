const watch=new URLSearchParams(location.search).get('view'),page='watch',el=id=>document.getElementById(id)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const swordClaims=['未声明','称原牌为成功','称原牌为失败'],roundTitle=r=>'第'+'〇一二三四五'[r]+'轮'
let g
function theme(){document.body.dataset.theme=document.body.dataset.theme==='paper'?'midnight':'paper'}
function tablePrompt(t){alert(t)}
function poster(){location.assign('./?view='+watch+'&report=1')}
async function refreshBoard(){
 const ui=el('ui')
 try{
  const data=cloudEnabled?await cloudRpc(watch?'view':'list',watch?{room:watch}:{}):await (await fetch(watch?'/room/'+watch:'/tables',{cache:'no-store',signal:AbortSignal.timeout(8000)})).json()
  if(!watch){
   ui.innerHTML='<article><h2>同桌对局</h2>'+data.filter(r=>/^[a-f0-9]{32}$/.test(r.id)).map(r=>'<p><a style="color:inherit" href="?view='+r.id+'">圆桌 '+r.id.slice(0,6).toUpperCase()+' · '+Number(r.n)+' 人 · '+roundTitle(Number(r.r))+'　'+Number(r.j)+' : '+Number(r.e)+' ›</a></p>').join('')+(data.length?'':'暂无进行中的对局')+'</article>'
  }else{
   if(!data)throw Error()
   if(JSON.stringify(data)!==JSON.stringify(g)||el('watchStatus')?.dataset.offline){watchBoard(ui,data);g=data;try{sessionStorage.setItem('watch:'+watch,JSON.stringify(data))}catch{}}
  }
 }catch{
  const status=el('watchStatus')
  if(status){status.textContent='上次进度 · 重连中';status.dataset.offline='1'}
  else ui.textContent='暂时无法连接同桌服务，正在重试…'
 }finally{setTimeout(refreshBoard,watch?2000:8000)}
}
if(watch)try{
 const saved=JSON.parse(sessionStorage.getItem('watch:'+watch))
 if(saved){watchBoard(el('ui'),saved);g=saved;el('watchStatus').textContent='上次进度 · 同步中';el('watchStatus').dataset.offline='1'}
}catch{}
if(!watch||/^[a-f0-9]{32}$/.test(watch))refreshBoard()
else el('ui').textContent='对局链接无效'