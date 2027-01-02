function remapSeats(s,a,b){
 const move=n=>n===a?b:n===b?a:n
 for(const k of ['names','roles','player_ids','factions'])if(s[k])[s[k][a-1],s[k][b-1]]=[s[k][b-1],s[k][a-1]]
 for(const row of s.logs){
  for(const k of ['l','holder','target'])if(row[k])row[k]=move(row[k])
  if(row.abstain)row.abstain=row.abstain.map(move)
  row.team=row.team.map(move);row.no=row.no.map(move).sort((a,b)=>a-b)
  if(row.by)row.by=String(row.by).split(/[ ,，]+/).filter(Boolean).map(Number).map(move).join(' ')
 }
 for(const c of s.checks||[]){c.from=move(c.from);c.to=move(c.to)}
 for(const k of ['kill','follow','lady','l','me'])if(s[k])s[k]=move(s[k])
}
function editRecord(index){
 const h=db.history[index],s=revisionState(h),d=revisionDialog(h,'编辑整局')
 d.classList.add('fullEdit')
 const initial=structuredClone(s)
 s.checks??=[];s.deck??=[];s.roles=Array.from(s.names,(_,i)=>s.roles?.[i]||'')
 s.factions=s.names.map((_,i)=>side(h,i)||'')
 const tabs=['概况','玩家','提案','行动'],roles=[...new Set([...allRoles,...s.roles.filter(Boolean)])]
 const pool=db.registry.players.filter(p=>!p.merged_into)
 let section=0,round=1,bindings=[]
 const local=t=>t?new Date(t-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,19):''
 const choices=()=>s.names.map((n,i)=>[i+1,(i+1)+'号 '+n])
 const people=()=>[[0,'无 / 待补'],...choices()]
 const field=(name,control)=>'<label><span>'+name+'</span>'+control+'</label>'
 function bind(fn){bindings.push(fn);return ' data-bind="'+(bindings.length-1)+'"'}
 function input(label,value,fn,attrs=''){
  return field(label,'<input '+attrs+bind(fn)+' value="'+esc(value??'')+'">')
 }
 function select(label,value,opts,fn){
  return field(label,'<select'+bind(v=>fn(opts[+v][0]))+'>'+opts.map(([k,t],i)=>'<option value="'+i+'" '+(value===k?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>')
 }
 const nums=v=>v.trim()?v.trim().split(/[ ,，、]+/).map(Number):[]
 const display=v=>(v||[]).join(' ')
 const toggle=(label,key)=>select(label,!!s[key],[[false,'关闭'],[true,'开启']],v=>s[key]=v)
 const roundBar=()=>'<nav>'+[1,2,3,4,5].map(r=>'<button data-round="'+r+'" class="'+(round===r?'on':'')+'">'+roundTitle(r)+'</button>').join('')+'</nav>'
 function basics(){
  const dt='type="datetime-local" step="1"'
  return '<section><h3>对局时间</h3>'+input('开始时间',s.dateOnly?'':local(s.date),v=>{s.date=v?new Date(v).getTime():NaN;s.dateOnly=null;paint()},dt)+
   (s.dateOnly?input('仅改日期',s.dateOnly,v=>{if(v){s.dateOnly=v;s.date=Date.parse(v+'T12:00:00+08:00')+s.date%1000}},'type="date"')+'<small>原记录没有开局时间，可以只改日期。</small>':'')+
   input('结束时间',local(s.end),v=>{s.end=v?new Date(v).getTime():null;paint()},dt)+
   input('时长（分）',s.end&&s.date?Math.round((s.end-s.date)/60000):'',v=>{s.end=v?s.date+Number(v)*60000:null;paint()},'type="number" min="0"')+
   '</section><section><h3>胜负与规则</h3>'+select('胜方',s.w,[['正义','正义方'],['邪恶','邪恶方']],v=>s.w=v)+input('胜因',s.why,v=>s.why=v,'maxlength="100"')+
   select('刺杀目标',s.kill||0,people(),v=>s.kill=v)+select('混子跟随',s.follow||0,people(),v=>s.follow=v)+toggle('王者之剑','sword')+
   select('女神持有人',s.lady||0,[[0,'未启用'],...choices()],v=>s.lady=v)+select('兰斯洛特',s.mode||0,[[0,'未启用'],[1,'手动记录'],[2,'抽牌'],[3,'公开牌序']],v=>s.mode=v)+
   input('本机笔记',s.memo,v=>s.memo=v,'maxlength="2000"')+'</section>'
 }
 function roster(){
  return '<p>昵称只改本局。更换档案会转移这局战绩，换座会同步移动所有座号。</p>'+s.names.map((n,i)=>{
   const id=s.player_ids[i]
   return '<section><h3>'+(i+1)+' 号</h3>'+select('玩家档案',id,[[null,'新增玩家'],...pool.map(p=>[p.player_id,regLabel(p)]),...(id&&!pool.some(p=>p.player_id===id)?[[id,n]]:[])],v=>{s.player_ids[i]=v;s.names[i]=pool.find(p=>p.player_id===v)?.name||'';paint()})+
   input('本局昵称',n,v=>s.names[i]=v.trim(),'maxlength="40"')+
   select('初始身份',s.roles[i],[['','未揭晓'],...roles.map(t=>[t,t])],v=>{s.roles[i]=v;s.factions[i]=!v||v==='混子'?'':(['梅林','派西维尔','忠臣','正义兰斯洛特'].includes(v)!==(v.includes('兰斯洛特')&&s.deck.filter(Boolean).length%2===1)?'正义':'邪恶');paint()})+
   select('最终阵营',s.factions[i],[['','未知'],['正义','正义方'],['邪恶','邪恶方']],v=>s.factions[i]=v)+
   select('交换座位',i+1,choices(),v=>{remapSeats(s,i+1,v);paint()})+'</section>'
  }).join('')+'<button data-add="seat" '+(s.names.length>=10?'disabled':'')+'>增加座位</button> <button data-cut="seat" '+(s.names.length<=6?'disabled':'')+'>移除末座</button>'
 }
 function proposals(){
  let count=0
  return roundBar()+'<p>座号用空格分隔。反对票留空表示全票赞成，资料缺失请选择「暂无记录」。</p>'+s.logs.map((a,i)=>{
   if(a.r!==round)return ''
   return '<section><h3>第 '+(++count)+' 次提案</h3>'+select('所属轮次',a.r,[1,2,3,4,5].map(r=>[r,roundTitle(r)]),v=>{a.r=v;s.logs.sort((a,b)=>a.r-b.r);round=v;paint()})+select('队长',a.l,[['?','未知'],...choices()],v=>a.l=v)+input('出征座号',display(a.team),v=>a.team=nums(v))+
    select('投票记录',!!a.unknown,[[false,'已记录'],[true,'暂无记录']],v=>{a.unknown=v;paint()})+
    (a.unknown?'':input('反对座号',display(a.no),v=>a.no=nums(v)))+
    (a.unknown?'':input('弃权座号',display(a.abstain||[]),v=>a.abstain=nums(v)))+
    select('提案结果',a.f===null?'reject':a.ok?'ok':'fail',[['reject','否决'],['ok','发车 · 任务成功'],['fail','发车 · 任务失败']],v=>{a.ok=v==='ok';a.f=v==='reject'?null:a.ok?0:round===4&&s.names.length>=7?2:1;a.by='';paint()})+
    (a.f===null?'':input('失败票数',a.f,v=>a.f=+v,'type="number" min="0" max="4"')+input('出败座号',a.by,v=>a.by=nums(v).join(' ')))+
    select('持剑人',a.holder||0,people(),v=>{a.holder=v||undefined;if(!v){delete a.target;delete a.claim}else s.sword=true;paint()})+
    (a.holder&&a.f!==null?select('翻转对象',a.target??-1,[[-1,'待补'],[0,'未使用'],...choices()],v=>{a.target=v===-1?null:v;if(v<=0)a.claim=0;paint()})+(a.target?select('用剑声明',a.claim||0,[[0,'待声明'],[1,'原牌成功'],[2,'原牌失败'],[3,'拒绝声明']],v=>a.claim=v):''):'')+
    '<button data-up="'+i+'" '+(count===1?'disabled':'')+'>上移</button> <button data-remove="'+i+'">移除此提案</button></section>'
  }).join('')+'<button data-add="proposal">＋ 新增提案</button>'
 }
 function actions(){
  const c=s.checks.find(a=>a.r===round)
  return roundBar()+'<section><h3>湖中女神</h3>'+(!c?'<button data-add="lake">补录传递</button>':
   select('持有人',c.from,people(),v=>c.from=v)+select('接收人',c.to,people(),v=>c.to=v)+select('声明',c.claim||0,[[0,'待声明'],[1,'正义方'],[2,'邪恶方'],[3,'拒绝声明']],v=>c.claim=v)+input('备注',c.note,v=>c.note=v,'maxlength="100"')+'<button data-cut="lake">移除本轮传递</button>')+
   '</section><section><h3>兰斯洛特</h3>'+select('抽牌结果',s.deck[round-1]??null,[[null,'无记录'],[false,'阵营不变'],[true,'阵营互换']],v=>{
    if(!!s.deck[round-1]!==!!v)s.roles.forEach((r,i)=>{if(r.includes('兰斯洛特')&&s.factions[i])s.factions[i]=s.factions[i]==='正义'?'邪恶':'正义'})
    s.deck[round-1]=v;if(v!==null)s.mode||=1
   })+'</section><p>授剑、翻转对象和声明在「提案」内按队伍修改。</p>'
 }
 d.innerHTML='<h2>编辑战报</h2><nav>'+tabs.map((t,i)=>'<button data-tab="'+i+'">'+t+'</button>').join('')+'</nav><div class="editorFields"></div><div role="alert"></div><footer><button data-versions>历史版本</button><button data-exit>取消</button><button data-save class="on">保存新版本</button></footer>'
 const area=d.querySelector('.editorFields'),msg=d.querySelector('[role=alert]')
 function paint(){
  bindings=[]
  d.querySelectorAll('[data-tab]').forEach((b,i)=>b.classList.toggle('on',i===section))
  area.innerHTML=[basics,roster,proposals,actions][section]()
 }
 d.onchange=e=>{const k=e.target.dataset.bind;if(k!=null)bindings[k](e.target.value)}
 d.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  const p=b.dataset
  if('versions'in p){if(JSON.stringify(initial)!==JSON.stringify(s))return tablePrompt('请先保存当前修改，再查看历史版本。');d.close();return versionsFor(index)}
  if('exit'in p)return d.close()
  if('save'in p)return commit()
  if(p.tab!=null){section=+p.tab;area.scrollTop=0}
  if(p.round){round=+p.round;area.scrollTop=0}
  if(p.add==='seat'){s.names.push('');s.roles.push('');s.factions.push('');s.player_ids.push(null)}
  if(p.cut==='seat')for(const k of ['names','roles','factions','player_ids'])s[k].pop()
  if(p.add==='proposal'){s.logs.push({r:round,l:1,team:[],no:[],unknown:true,f:null,ok:false,by:''});s.logs.sort((a,b)=>a.r-b.r)}
  if(p.add==='lake')s.checks.push({r:round,from:s.checks.find(c=>c.r===round-1)?.to||0,to:0,claim:0})
  if(p.cut==='lake')s.checks=s.checks.filter(c=>c.r!==round)
  if(p.remove!=null)s.logs.splice(+p.remove,1)
  if(p.up!=null){const j=+p.up;[s.logs[j],s.logs[j-1]]=[s.logs[j-1],s.logs[j]]}
  paint()
 }
 function commit(){
  try{
   if(!Number.isFinite(s.date)||s.end!=null&&(!Number.isFinite(s.end)||s.end<s.date))throw Error('请检查开始和结束时间')
   if(db.history.some(x=>x!==h&&x.date===s.date))throw Error('开始时间与另一局重复，请核对到秒')
   s.checks.sort((a,b)=>a.r-b.r)
   if(!sameValue((s.checks||[]).map(c=>c.to),(initial.checks||[]).map(c=>c.to)))s.lady=s.checks.at(-1)?.to||0
   s.r=Math.max(1,...s.logs.map(a=>a.r))
   if(s.logs.length)s.l=s.logs.at(-1).l
   if(!sameValue(s.deck,initial.deck)&&s.events)s.events=s.events.filter(e=>!/(反转|互换|变节)/.test(e.event))
   if(!sameValue(s.roles,initial.roles))refreshCast(s)
   if(s.logs.some(a=>a.holder)&&!s.sword)throw Error('仍有授剑记录，请启用王者之剑或移除授剑')
   if(s.checks.length&&!s.lady)throw Error('仍有传递记录，请检查湖中女神')
   if(s.deck.some(v=>typeof v==='boolean')&&!s.mode)throw Error('仍有抽牌记录，请检查兰斯洛特')
   validateEdit(s,initial)
   tablePrompt('保存为新版本？时间、参战玩家与统计将按修改后的记录重新计算。原版可从历史版本恢复。',()=>{
    try{
     const reg=structuredClone(db.registry)
     bindSeats(s,reg)
     if(applyRevision(h,s,'整局纠正',null,null,reg))d.close()
    }catch(err){msg.textContent=err.message}
   })
  }catch(err){msg.textContent=err.message}
 }
 paint();d.showModal()
}
function validateEdit(s,old){
 const n=s.names.length,seat=v=>Number.isInteger(v)&&v>=1&&v<=n
 const valid=list=>Array.isArray(list)&&list.every(seat)&&new Set(list).size===list.length
 const check=(ok,msg)=>{if(!ok)throw Error(msg)}
 check(n>=5&&n<=10&&s.names.every(v=>typeof v==='string'&&v.trim()&&v.length<=80)&&new Set(s.names).size===n,'请检查人数和昵称，不能重复或留空')
 check(Number.isFinite(s.date)&&Math.abs(s.date)<8640000000000000&&(!s.end||Number.isFinite(s.end)&&s.end>=s.date&&s.end<8640000000000000),'对局时间无效')
 check(!s.dateOnly||/^\d{4}-\d\d-\d\d$/.test(s.dateOnly),'日期无效')
 check(['正义','邪恶'].includes(s.w)&&(!s.why||typeof s.why==='string'&&!/[<>&]/.test(s.why)),'请检查胜方和胜因')
 check(s.roles.length===n&&s.roles.every(r=>typeof r==='string'&&!/[<>&]/.test(r))&&(!s.factions||s.factions.length===n&&s.factions.every(v=>['正义','邪恶',''].includes(v))),'请检查身份和阵营')
 for(const v of [s.lady,s.kill,s.follow])check(!v||seat(v),'请检查女神、刺杀或跟随的座号')
 check(!s.mode||[1,2,3].includes(s.mode),'兰斯洛特模式无效')
 check(!s.deck||s.deck.length<=5&&s.deck.every(v=>v==null||typeof v==='boolean')&&s.deck.filter(Boolean).length<=2,'阵营互换最多两次')
 const launched=new Set(),counts={}
 for(const [i,a] of s.logs.entries()){
  const m=roundTitle(a.r)+' · '
  check([1,2,3,4,5].includes(a.r)&&(!i||s.logs[i-1].r<=a.r),m+'轮次无效')
  counts[a.r]=(counts[a.r]||0)+1
  const unchanged=old&&old.names.length===n&&sameValue(a,old.logs[i])
  check(valid(a.team)&&valid(a.no)&&(a.l==='?'||seat(a.l)),m+'请检查队长、队伍和反对座号')
  check(a.f===null||Number.isInteger(a.f)&&a.f>=0&&a.f<=a.team.length,m+'请检查失败票数')
  check(!a.holder||seat(a.holder),m+'持剑人不在座位中')
  check(!a.target||seat(a.target),m+'翻转对象不在座位中')
  check(!a.by||typeof a.by==='string'&&/^[\d ,，]+$/.test(a.by),m+'请检查出败座号')
  if(!unchanged){
   check(counts[a.r]<=5&&!launched.has(a.r),m+'每轮最多五次提案，发车后不能再提案')
   check(a.team.length>0,m+'请填写出征成员')
   const expected=[[2,3,2,3,3],[2,3,4,3,4],[2,3,3,4,4],[3,4,4,5,5]][Math.min(n-5,3)][a.r-1]
   if(old?.names.length!==n||!sameValue(old.logs[i]?.team,a.team)||a.r!==old.logs[i]?.r)check(a.team.length===expected,m+'出征人数应为 '+expected+' 人')
   check(valid(a.abstain||[])&&!a.no.some(i=>a.abstain?.includes(i)),m+'弃权座号有误或与反对票重复')
   check(a.unknown||((a.no.length+(a.abstain?.length||0))*2>=n)===(a.f===null),m+'赞成票数与提案结果不符')
   if(a.f!=null){
    check(a.f<=(n===10?4:n>=7?3:2),m+'失败票数超过邪恶方人数')
    check(a.ok===(a.f<(n>=7&&a.r===4?2:1)),m+'任务结果与失败票数不符')
    if(a.by){const ids=a.by.split(/[ ,，]+/).map(Number);check(valid(ids)&&ids.length===a.f&&ids.every(x=>a.team.includes(x)),m+'出败座号必须来自队伍且数量与票数相符')}
   }
   check(!a.holder||a.team.includes(a.holder)&&a.holder!==a.l,m+'持剑人应为队长以外的出征成员')
   check(!a.target||a.holder&&a.target!==a.holder&&a.team.includes(a.target),m+'翻转对象须为另一位出征成员')
  }
  if(a.f!==null)launched.add(a.r)
 }
 check(s.logs.length||!old?.logs.length,'请至少保留一条提案')
 check(s.r===Math.max(1,...s.logs.map(a=>a.r)),'请核对结束轮次')
 const held=new Set()
 for(const [i,c] of (s.checks||[]).entries()){
  const prev=s.checks[i-1]
  check(seat(c.from)&&seat(c.to)&&c.from!==c.to&&[0,1,2,3].includes(c.claim??0)&&[1,2,3,4,5].includes(c.r),'请检查湖中女神传递座号及声明')
  if(!sameValue(s.checks,old?.checks))check(launched.has(c.r)&&(!prev||prev.r<c.r&&(c.r!==prev.r+1||prev.to===c.from))&&!held.has(c.to),'请检查湖中女神传递顺序与轮次')
  held.add(c.from)
 }
}
const sharedEditFields=['date','dateOnly','end','names','roles','factions','w','why','kill','follow','r','sword','lady','mode','deck','logs','checks']
function publicPart(k,value){
 if(!value||!['checks','logs'].includes(k))return value
 const fields=k==='checks'?['r','from','to','claim']:['r','l','team','no','unknown','ok','f','by','holder','target','claim']
 return value.map(row=>{
  const item=Object.fromEntries(fields.map(f=>[f,row[f]??null]))
  if(k==='logs'){
   item.no=[...item.no].sort((a,b)=>a-b)
   item.unknown=!!item.unknown
   item.by=String(item.by||'').trim().split(/[ ,，]+/).filter(Boolean).map(Number).sort((a,b)=>a-b).join(' ')
  }
  item.claim=item.claim||0
  return item
 })
}
function fullPatch(before,after){
 const fields={}
 for(const k of sharedEditFields){
  const a=publicPart(k,before[k]),b=publicPart(k,after[k])
  if(!sameValue(a,b))fields[k]=[a,b]
 }
 if(!Object.keys(fields).length&&sameValue(before.player_ids,after.player_ids))return {}
 const seats=after.player_ids.map(id=>before.player_ids.indexOf(id))
 return {edit108:{fields,seats}}
}
function readFullPatch(h,{fields,seats}){
 const base=revisionState(h),s=structuredClone(base)
 for(const [k,[old,value]] of Object.entries(fields)){
  if(!sharedEditFields.includes(k))throw Error()
  const now=publicPart(k,base[k])
  if(sameValue(now,publicPart(k,value)))continue
  if(!sameValue(publicPart(k,old),now))return null
  if(k==='logs'||k==='checks'){
   s[k]=publicPart(k,value)?.map((a,i)=>{
    const prev=k==='checks'?base.checks?.find(x=>x.r===a.r):base.logs[i]
    return {...(prev?.r===a.r?prev:{}),...a}
   })??null
  }else s[k]=value
 }
 if(/[<>&]/.test(JSON.stringify([s.logs,s.checks,s.sword,s.mode,s.deck,s.kill,s.follow])))throw Error()
 validateEdit(s,base)
 if(!sameValue(s.roles,base.roles))refreshCast(s)
 if(!sameValue(s.deck,base.deck)&&s.events)s.events=s.events.filter(e=>!/(反转|互换|变节)/.test(e.event))
 const reg=structuredClone(db.registry)
 if(seats.length!==s.names.length||!seats.every(i=>Number.isInteger(i)&&i>=-1&&i<base.names.length))throw Error()
 s.player_ids=seats.map(i=>i<0?null:base.player_ids[i])
 bindSeats(s,reg)
 return {state:s,registry:reg}
}
function refreshCast(s){
 s.good=s.roles.filter(r=>['梅林','派西维尔','忠臣','正义兰斯洛特'].includes(r))
 s.bad=s.roles.filter(r=>r&&r!=='混子'&&!s.good.includes(r))
}
