// Compact spectator view. Private notes stay on this device.
(() => {
 let tab='board',game,notes,saved=true,tracked=0;
 const undo=[];
 const key = () => 'avalon-private-watch:' + (watch || 'local');
 function read(){
  let n;
  try{n=JSON.parse(localStorage.getItem(key()))}catch{}
  return {text:typeof n?.text==='string'?n.text:'',guesses:{...n?.guesses}};
 }
 function save(){
  try{localStorage.setItem(key(),JSON.stringify(notes));saved=true}catch{saved=false}
  const counter=document.querySelector('.noteCount');
  if(counter)counter.textContent=notes.text.length+'/2000'+(saved?'':' · 保存失败');
 }
 const safe = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const groups=[
  ['正义方','梅林','派西维尔','忠臣','正义兰斯洛特'],
  ['邪恶方','莫甘娜','莫德雷德','奥伯伦','刺客','爪牙','邪恶兰斯洛特'],
  ['笔记','身份','视野','梅/娜','排水','混子','未知']
 ];
 const style = document.createElement('style');
 style.textContent = `
 #ui .watchShell{max-width:660px;display:flex;flex-direction:column;height:var(--watchHeight,100dvh);min-height:0;padding-bottom:env(safe-area-inset-bottom,0px)}
 #ui .watchShell>header{flex:none}
 .reportPreview{width:min(94vw,600px);max-height:92dvh;padding:0;border:1px solid var(--wBorder);border-radius:10px;background:var(--wb)}
 .reportPreview::backdrop{background:#100c09aa}
 .reportPreview img{width:100%;display:block}
 .reportPreview footer{display:flex;gap:8px;position:sticky;bottom:0;padding:8px;background:var(--wb)}
 .reportPreview button{flex:1;background:#ad8f571a;border:1px solid var(--wBorder);border-radius:6px;color:var(--wt);font:600 14px system-ui;min-height:42px}
 .reportPreview button:first-child{background:#8d4019;color:white}
 .spectatorBoard{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
 #ui .watchScore{gap:12px;padding:2px 0;font:600 13px system-ui}
 #ui .watchScore span{gap:4px}
 #ui .watchScore b{font-size:21px}
 .spectatorTrack{display:flex;justify-content:space-between;flex:1;max-width:270px;background:linear-gradient(var(--wBorder),var(--wBorder)) center/100% 1px no-repeat}
 .spectatorTrack em{display:grid;place-items:center;width:24px;height:24px;border:1px solid var(--wBorder);color:var(--wMuted);border-radius:50%;background:var(--wb);font:600 13px system-ui}
 .spectatorTrack em.double{border-color:#d49f44;outline:1px solid #bf8639;outline-offset:2px}
 .spectatorTrack .current{color:var(--wGold);border-color:currentColor;background-color:#bf8c3426}
 .spectatorTrack .won,.spectatorCard{background:#285b7b;color:white}
 .watchShell .vYes{color:var(--yes)}.watchShell .vNo{color:var(--no)}
 .spectatorTrack .lost,.spectatorCard.fail{background:#a3352e;color:white}
 #ui .spectatorNav{display:flex;flex:none;border-top:1px solid var(--wBorder)}
 #ui .spectatorNav button{display:grid;justify-items:center;gap:2px;flex:1;padding:6px 0;color:var(--wMuted);font-size:12px}
 #ui .spectatorNav svg{width:21px;height:21px}
 #ui .spectatorNav button[aria-selected=true]{color:var(--wGold);font-weight:700}
 .spectatorRound h3{display:flex;align-items:center;gap:8px;margin:8px 0 4px;color:var(--wGold);font:600 13px/18px system-ui}
 .spectatorRound h3:before,.spectatorRound h3:after{content:"";height:1px;flex:1;background:var(--wBorder)}
 .spectatorProposal{border-left:3px solid var(--yes);border-radius:5px;background:#b68d4c10;padding:4px 6px;margin-bottom:3px;font-size:13px}
 .spectatorProposal.rejected{border-color:#bb6a42}
 .spectatorProposal.pending{border-color:var(--wGold)}
 .spectatorLine{display:flex;align-items:center;gap:6px;white-space:nowrap;font-weight:600}
 .spectatorLine>span{color:var(--wGold)}
 .spectatorLine small{font-size:11px;color:var(--wMuted);font-weight:400}
 .spectatorLine b{margin-left:auto;font-size:12px}
 .spectatorVotes{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:2px;margin-top:4px}
 .spectatorVotes span{border-radius:3px;text-align:center;font:600 13px/22px system-ui;background:#9992;color:var(--wMuted)}
 .spectatorVotes .yes{background:#48a68c35;color:var(--yes)} .spectatorVotes .no{background:#cf534431;color:var(--no)}
 .spectatorVotes .team{box-shadow:inset 0 0 0 2px #995309,inset 0 0 0 3px #efbd57}
 .spectatorVotes [data-voter]{cursor:pointer;touch-action:manipulation}
 .spectatorBoard.tracking [aria-pressed=false]{opacity:.55}
 .spectatorVotes [aria-pressed=true]{background:#f6bf5e;color:#482300;font-weight:800;filter:drop-shadow(0 1px 2px #48260055)}
 .spectatorVotes .yes[aria-pressed=true]{background:#00745b;color:white}
 .spectatorVotes .no[aria-pressed=true]{background:#b02b30;color:white}
 body[data-theme=midnight] .spectatorVotes .team{box-shadow:inset 0 0 0 2px #ffcf66,inset 0 0 0 3px #985c13}
 .spectatorMission{display:flex;align-items:center;gap:8px;padding:4px 8px;border-radius:5px;background:#285b7b0e;font-size:13px}
 .spectatorMission>strong{border-right:1px solid var(--wBorder);padding-right:8px}
 .spectatorCards{display:flex;gap:3px}
 .spectatorCard{border-radius:3px;padding:0 4px;font:600 11px/19px system-ui}
 .spectatorEvents{display:flex;align-items:center;flex-wrap:wrap;gap:3px 10px;padding:3px 5px 0}
 .spectatorEvent{display:flex;align-items:center;gap:4px;font-size:12px;color:var(--wMuted);white-space:nowrap}
 .spectatorEvent img{width:16px;height:18px;object-fit:contain}
 @media(max-width:360px){.spectatorLine{gap:4px;font-size:12px}.spectatorLine b,.spectatorLine small{font-size:11px}#ui .watchScore{gap:6px}}
 .writing header{position:relative}
 .writing header h2{position:absolute;left:50%;transform:translateX(-50%);margin:0;font-size:16px}
 .writing header:has([data-offline]) h2{display:none}
 #ui .writing .watchScore>span{display:none}
 .writing .spectatorTrack{max-width:none}
 .writing .spectatorTrack em{width:31px;height:31px;font-size:16px}
 #ui .watchShell .noteConfig{align-self:center;border:1px solid var(--wBorder);border-radius:20px;padding:5px 12px;background:#ae904311;color:var(--wGold);font-size:12px;margin:8px auto 4px}
 .spectatorNotes{display:flex;flex-direction:column;flex:1;min-height:0;padding:0 3px}
 .noteActions{display:flex;align-items:center;gap:5px;color:var(--wMuted);font-size:12px}
 .noteCount{margin-right:auto}
 #ui .noteActions button{font-size:13px;min-width:46px;min-height:40px;background:#ad8f5710;border-radius:5px}
 .spectatorNotes textarea{flex:1;width:100%;min-height:0;background:none;color:inherit;caret-color:var(--wGold);border:none;outline:none;padding:5px 0;font:16px/1.5 system-ui,sans-serif;resize:none}
 .spectatorNotes textarea:focus-visible{box-shadow:inset 0 -1px var(--wBorder)}
 .notePad{flex:none;border-block:1px solid var(--wBorder);background:#bb914c0c;padding:6px 0;display:grid;gap:5px}
 .notePad>div{display:grid;gap:4px}
 .notePad .tagKeys{grid-template-columns:1fr .74fr .74fr 1.2fr 1.4fr}
 #ui .notePad button{min-height:38px;font-size:clamp(11px,3.25vw,14px);border:1px solid var(--wBorder);border-radius:11px;white-space:nowrap}
 #ui .notePad button:active,#ui .noteActions button:active{filter:brightness(1.25)}
 #ui .notePad button:disabled{opacity:.55;cursor:default}
 #ui .notePad .tagKeys button{background:linear-gradient(#a38a6a,#6b5640);color:white;box-shadow:inset 0 1px #ffffff38}
 #ui .notePad .tagKeys button:first-child{background:linear-gradient(#527b96,#305570)}
 #ui .notePad .tagKeys button:nth-child(2){background:linear-gradient(#5eaa70,#387a48)}
 #ui .notePad .tagKeys button:nth-child(3){background:linear-gradient(#c96d43,#963d19)}
 .notePad .editKeys{grid-template-columns:1.32fr 1.75fr .85fr 1fr .9fr;gap:4px}
 #ui .editKeys button{font-size:clamp(10px,3vw,13px);color:var(--wMuted)}
 #ui .editKeys button:nth-child(3){font-size:18px;margin-left:6px}
 .spectatorTable{flex:none;text-align:center;padding:7px 0 10px}
 .spectatorTable>strong{display:block;color:var(--wGold);font-size:16px;letter-spacing:.04em}
 .spectatorTable>small{display:block;margin:3px 0;color:var(--wMuted)}
 .spectatorSeats{display:flex;flex-wrap:wrap;justify-content:center;row-gap:8px;padding-top:7px}
 #ui .spectatorSeats button{display:grid;justify-items:center;gap:4px;flex:0 0 20%;min-width:0;font-size:12px;line-height:16px;touch-action:manipulation;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
 #ui .spectatorSeats button.inserted i{outline:3px solid var(--wGold);outline-offset:2px}
 .spectatorSeats i{position:relative;display:block;width:clamp(34px,min(11vw,5.6dvh),50px);aspect-ratio:1;border-radius:50%;box-shadow:0 0 0 1px var(--wBorder);background-size:cover;background-position:center;background-color:#896c40}
 .spectatorSeats i b{position:absolute;left:-6px;top:-3px;min-width:19px;padding:0 2px;border:1px solid #c29c58;background:#2a2119;color:#fff2d9;border-radius:20px;font:600 11px/17px system-ui}
 .spectatorSeats i svg{position:absolute;width:19px;height:19px;right:-3px;top:-8px;color:#ffca63;filter:drop-shadow(0 1px 1px #392113)}
 .spectatorSeats .captain i{box-shadow:0 0 0 2px #ca9948}
 .spectatorSeats span{display:block;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;max-width:17vw}
 .spectatorSeats em{position:absolute;bottom:-2px;left:50%;transform:translateX(-50%);white-space:nowrap;font:600 10px/15px system-ui;padding:0 3px;border-radius:4px;background:#776043;color:white}
 .spectatorSeats em.good{background:#285b91}.spectatorSeats em.evil{background:#a32b39}
 #ui .watchDialog{width:min(90vw,380px);max-height:85dvh;padding:16px;background:var(--wb);color:var(--wt);border:1px solid var(--wBorder);border-radius:14px}
 #ui .watchDialog::backdrop{background:#090604ac}
 .watchDialog h3{text-align:center;font-size:16px;margin:0 0 10px;color:var(--wGold)}
 .watchDialog h4{margin:8px 0 4px;color:var(--wMuted);font:13px system-ui}
 .watchDialog>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
 #ui .watchDialog button{min-height:38px;border-radius:8px;background:#ac905429}
 #ui .watchDialog .good button{background:#426b9d;color:white}
 #ui .watchDialog .evil button{background:#9a2335;color:white}
 #ui .watchDialog button[aria-pressed=true]{outline:2px solid var(--wGold);outline-offset:-2px}
 #ui .watchDialog>button{display:block;width:100%;margin-top:10px}
 #ui .watchDialog .noteOptions{margin-top:12px}
 .watchShell.short .spectatorTable>small,.watchShell.short .noteConfig{display:none!important}
 .watchShell.short .spectatorTable{padding:3px 0}
 .watchShell.short .spectatorSeats i{width:32px}
 .watchShell.tight .spectatorTable,.watchShell.tight .watchScore{display:none}
 #ui .watchShell.tight .spectatorNav button{display:flex;justify-content:center;gap:5px;align-items:center}
 #ui .watchShell.tight .notePad button{min-height:32px}
 #ui .watchShell.tight .noteActions button{min-height:30px}
 `;
 document.head.append(style);
 function missionCards(a){
  const count=a.team?.length;
  const result='<strong class="'+(a.ok?'vYes':'vNo')+'">'+(a.ok?'任务成功':'任务失败')+'</strong>';
  if(!count||!Number.isInteger(a.f)||a.f<0||a.f>count)return result;
  // Only totals are public. Group the cards without associating them with seats.
  const cards='<span class="spectatorCard fail">失败</span>'.repeat(a.f)+
   '<span class="spectatorCard">成功</span>'.repeat(count-a.f);
  return '<span class="spectatorMission">'+result+
   '<span class="spectatorCards" role="img" aria-label="'+(count-a.f)+' 张成功牌，'+a.f+' 张失败牌">'+cards+'</span></span>';
 }
 function proposalRow(a,h){
  const known=Array.isArray(a.no)&&!a.unknown,team=a.team||[];
  const tally=known?(h.names.length-a.no.length-(a.abstain?.length||0))+'∶'+a.no.length+(a.abstain?.length?' · '+a.abstain.length+'弃':'')+' → ':'';
  const state=a.pending?'pending':a.f===null?'rejected':'passed';
  const result=a.pending?(phases[h.stage]||'组队中'):a.f===null?'否决组队':'通过组队';
  const votes=h.names.map((name,j)=>{
   const id=j+1,aboard=team.includes(id),no=known&&a.no.includes(id);
   const label=id+' 号 '+safe(name)+(aboard?' · 上车':'')+(a.abstain?.includes(id)?' · 弃权':known?no?' · 反对':' · 赞成':'');
   return '<span class="'+(a.abstain?.includes(id)?'abstain':known?no?'no':'yes':'')+(aboard?' team':'')+'" title="'+label+'" aria-label="'+label+'" role="button" tabindex="0" data-voter="'+id+'" aria-pressed="'+(tracked===id)+'">'+id+'</span>';
  }).join('');
  return '<div class="spectatorProposal '+state+'"><div class="spectatorLine"><span title="'+safe(h.names[a.l-1])+'">'+safe(a.l)+'号队长 → '+(team.length?safe(team.join('·')):'待选')+'</span>'+
   '<small>第'+a.num+'次组队</small><b class="'+(a.pending?'':a.f===null?'vNo':'vYes')+'">'+tally+result+'</b></div>'+
   (known||team.length?'<div class="spectatorVotes">'+votes+'</div>':'')+'</div>';
 }
 function roundEvents(h,r,done){
  const events=[];
  function add(image,title,text){
   events.push('<span class="spectatorEvent"><img alt="'+title+'" title="'+title+'" src="media/'+image+'.webp">'+text+'</span>');
  }
  if(done?.holder&&done.target)add('sword','王者之剑',safe(done.holder)+'→'+safe(done.target)+' '+(['待声明','称原成功','称原失败','拒绝声明'][done.claim]||'未声明'));
  for(const c of h.checks||[]){
   if(c.r===r)add('lake','湖中女神',safe(c.from)+'→'+safe(c.to||'?')+' '+(['待声明','称正义','称邪恶','拒绝声明'][c.claim]||'未声明'));
  }
  const shift=h.mode?h.deck?.[r-1]:null;
  if(typeof shift==='boolean')add('shift','兰斯洛特',shift?'阵营互换':'阵营不变');
  return events.length?'<div class="spectatorEvents">'+events.join('')+'</div>':'';
 }
 function missionSizes(n){
  return [[2,3,2,3,3],[2,3,4,3,4],[2,3,3,4,4],[3,4,4,5,5]][Math.min(3,Math.max(0,n-5))];
 }
 function fitScreen(){
  const shell=document.querySelector('.watchShell');
  if(!shell)return;
  const height=Math.round(window.visualViewport?.height||innerHeight);
  shell.style.setProperty('--watchHeight',height+'px');
  shell.classList.toggle('short',height<690);
  shell.classList.toggle('tight',height<500);
 }
 window.addEventListener('resize',fitScreen);
 window.visualViewport?.addEventListener('resize',fitScreen);
 function dialog(title,html){
  const box=document.createElement('dialog');
  box.className='watchDialog';
  box.setAttribute('aria-label',title);
  box.innerHTML='<h3>'+safe(title)+'</h3>'+html+'<button type="button">关闭</button>';
  document.querySelector('.watchShell').append(box);
  box.lastElementChild.onclick=()=>box.close();
  box.onclose=()=>box.remove();
  box.showModal();
  return box;
 }
 function showConfig(){
  const h=game,n=h.names.length;
  const features=[h.lady?'湖中女神 · '+safe(h.lady)+' 号持有':'',h.sword?'王者之剑':'',h.mode?'兰斯洛特':''].filter(Boolean);
  dialog('房间配置','<p>'+n+' 人局 · 每轮出征 '+missionSizes(n).join(' / ')+' 人</p>'+
   (n>=7?'<p>第四轮需要两张失败牌才会失败。</p>':'')+
   (features.length?'<p>'+features.join('　')+'</p>':'')+'<p>私人笔记和身份标记只保存在本机。</p>');
 }
 function pickGuess(id){
  const box=dialog('为'+id+'号玩家标记猜测身份',groups.map(([title,...items],i)=>
   '<h4>'+title+'</h4><div class="'+['good','evil','neutral'][i]+'">'+items.map(r=>
    '<button data-guess="'+r+'" aria-pressed="'+(notes.guesses[id]===r)+'">'+r+'</button>').join('')+'</div>').join('')+
   '<div class="noteOptions"><button data-insert>写入 '+id+' 号</button><button data-guess="">清除标记</button></div>');
  box.querySelector('[data-insert]').onclick=()=>{box.close();quickInput(id+'号')};
  box.querySelectorAll('[data-guess]').forEach(button=>button.onclick=()=>{
   if(button.dataset.guess)notes.guesses[id]=button.dataset.guess;
   else delete notes.guesses[id];
   save();box.close();renderSeats();
  });
 }
 function phaseName(h){
  return h.w?h.w+'方胜利':h.stage==='night'?'夜间行动':phases[h.stage]||'进行中';
 }
 function renderSeats(){
  const h=game,table=document.querySelector('.spectatorTable');
  table.hidden=tab!=='notes';
  if(table.hidden){table.replaceChildren();return}
  const phase=phaseName(h);
  table.innerHTML='<strong>第 '+(h.afterRound?.r||h.r)+' 轮 · '+safe(phase)+'</strong><small>观战中</small><div class="spectatorSeats">'+h.names.map((name,i)=>{
   const id=i+1,guess=notes.guesses[id],captain=h.l===id&&!h.w;
   const camp=groups[0].includes(guess)?'good':groups[1].includes(guess)?'evil':'';
   const label=id+'号 '+name+(captain?' · 队长':'')+(guess?' · 猜测'+guess:'');
   const portrait=window.Portraits?.spectator?.(name,i)||'';
   return '<button title="'+safe(label)+'" aria-label="'+safe(label)+'" class="'+(captain?'captain':'')+'">'+
    '<i style="'+portrait+'"><b>'+id+'</b>'+(captain?icon('crown'):'')+(guess?'<em class="'+camp+'">'+safe(guess)+'</em>':'')+'</i><span>'+safe(name)+'</span></button>';
  }).join('')+'</div>';
  table.querySelectorAll('button').forEach((button,i)=>bindSeat(button,i+1));
 }
 function bindSeat(button,id){
  let timer,origin,held=false;
  const cancel=()=>{clearTimeout(timer);origin=null};
  button.title+=' · 轻点标记身份，长按写入号码';
  button.oncontextmenu=e=>e.preventDefault();
  button.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   cancel();held=false;
   origin={x:e.clientX,y:e.clientY};
   button.setPointerCapture(e.pointerId);
   timer=setTimeout(()=>{
    if(!button.isConnected||document.hidden||tab!=='notes')return;
    held=true;
    quickInput(id+'号');
    button.classList.add('inserted');
    setTimeout(()=>button.classList.remove('inserted'),350);
   },450);
  };
  button.onpointermove=e=>{
   if(origin&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>10){cancel();held=true}
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=cancel;
  button.onclick=e=>{
   if(held&&e.detail){held=false;return}
   pickGuess(id);
  };
 }
 function updateText(area){
  notes.text=area.value;
  save();
  document.querySelector('[data-edit="undo"]').disabled=!undo.length;
 }
 function quickInput(value){
  const area=document.querySelector('.spectatorNotes textarea');
  const {selectionStart:start,selectionEnd:end,value:before}=area;
  if(value==='divider'){
   const ctx=document.createElement('canvas').getContext('2d');
   ctx.font=getComputedStyle(area).font;
   const width=Math.max(1,ctx.measureText('─').width);
   value=(start&&before[start-1]!=='\n'?'\n':'')+'─'.repeat(Math.max(1,Math.floor((area.clientWidth-4)/width)))+'\n';
  }
  if(before.length-end+start+value.length>area.maxLength){
   document.querySelector('.noteCount').textContent='最多 2000 字';return;
  }
  undo.push({before,start,end});
  if(undo.length>100)undo.shift();
  area.setRangeText(value,start,end,'end');
  if(area.selectionEnd===area.value.length)area.scrollTop=area.scrollHeight;
  updateText(area);
 }
 function noteEditor(body){
  body.className='spectatorNotes';
  const tags=['🛒推车','✅保','❌踩','🤝同阵营','⚔️不同阵营'];
  body.innerHTML='<button class="noteConfig">房间配置</button>'+
   '<div class="noteActions"><span class="noteCount">'+notes.text.length+'/2000'+(saved?'':' · 保存失败')+'</span><button data-copy>复制</button><button data-clear>清空</button></div>'+
   '<textarea maxlength="2000" aria-label="私人笔记" placeholder="记录发言、站边与疑点…"></textarea>'+
   '<div class="notePad"><div class="tagKeys">'+tags.map(tag=>'<button>'+tag+'</button>').join('')+'</div>'+
   '<div class="editKeys"><button data-edit="blur">⌄ 收起键盘</button><button data-edit="undo">↶ 撤回快捷输入</button><button data-edit="arrow" aria-label="箭头">➜</button><button data-edit="divider">─ 分隔</button><button data-edit="enter">↵ 换行</button></div></div>';
  body.querySelector('.noteConfig').onclick=showConfig;
  const area=body.querySelector('textarea'),copy=body.querySelector('[data-copy]');
  area.value=notes.text;
  area.setSelectionRange(notes.text.length,notes.text.length);
  area.oninput=()=>{undo.length=0;updateText(area)};
  body.querySelector('[data-edit="undo"]').disabled=!undo.length;
  copy.onclick=async()=>{
   if(!area.value)return;
   try{await navigator.clipboard.writeText(area.value);copy.textContent='已复制'}
   catch{area.focus();area.select();copy.textContent='已全选'}
   setTimeout(()=>{copy.textContent='复制'},1500);
  };
  body.querySelector('[data-clear]').onclick=()=>{
   if(!area.value)return;
   const box=dialog('清空本局笔记？','<p>已标记的身份会保留。</p><button data-confirm>确认清空</button>');
   box.querySelector('[data-confirm]').onclick=()=>{area.value='';undo.length=0;updateText(area);box.close()};
  };
  const pad=body.querySelector('.notePad');
  pad.onpointerdown=e=>{if(document.activeElement===area)e.preventDefault()};
  pad.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const action=b.dataset.edit;
   if(action==='blur'){area.blur();return}
   if(action==='undo'){
    const step=undo.pop();if(!step)return;
    area.value=step.before;area.setSelectionRange(step.start,step.end);updateText(area);return;
   }
   quickInput(({arrow:'➜',divider:'divider',enter:'\n'})[action]||b.textContent);
  };
 }
 function boardContent(h,now){
  const sizes=missionSizes(h.names.length),counts={};
  const columns=h.logs.map(a=>({...a,num:counts[a.r]=(counts[a.r]||0)+1}));
  if(!h.w&&['team','revise','speech','prepare','adjust','vote','quest','award','reaward'].includes(h.stage)){
   columns.push({r:h.r,l:h.l,team:h.team||[],num:(counts[h.r]||0)+1,abstain:h.abstain,no:h.stage==='quest'?h.no:null,pending:true});
  }
  const rounds=sizes.map((size,i)=>{
   const r=i+1,logs=columns.filter(a=>a.r===r);
   if(!logs.length&&r!==now)return '';
   const done=logs.find(a=>a.f!=null);
   return '<section class="spectatorRound"><h3>第'+r+'轮任务 · 需要'+size+'名队员</h3>'+
    logs.map(a=>proposalRow(a,h)).join('')+(done?missionCards(done):'')+roundEvents(h,r,done)+'</section>';
  }).join('');
  return rounds+(h.kill?'<p>刺杀目标 · '+safe(h.kill)+'号 '+safe(h.names[h.kill-1])+'</p>':'');
 }
 function scoreStrip(h,now){
  const done=h.logs.filter(a=>a.f!=null),won=done.filter(a=>a.ok).length;
  const progress=missionSizes(h.names.length).map((size,i)=>{
   const r=i+1,m=done.find(a=>a.r===r),double=r===4&&h.names.length>=7;
   const label=roundTitle(r)+(m?m.ok?'成功':'失败':'需'+size+'人'+(double?'，两张失败牌才失败':''));
   return '<em title="'+label+'" aria-label="'+label+'" class="'+(m?m.ok?'won':'lost':now===r?'current':'')+(double?' double':'')+'">'+(m?m.ok?'✓':'×':size)+'</em>';
  }).join('');
  return '<span>正义 <b>'+won+'</b></span><div class="spectatorTrack">'+progress+'</div><span><b>'+(done.length-won)+'</b> 邪恶</span>';
 }
 function setup(ui){
  ui.innerHTML='<div class="watchShell"><header><div><small id="watchStatus"></small><strong></strong></div><h2 hidden>笔记</h2>'+
   '<button type="button" aria-label="切换主题">◐</button><button type="button" aria-label="保存公开战报">保存战报</button></header>'+
   '<div class="watchScore"></div><div id="watchPane"></div><div class="spectatorTable"></div><div class="spectatorNav" role="tablist" aria-label="观战模式"></div></div>';
  const shell=ui.querySelector('.watchShell');
  const board=shell.querySelector('#watchPane');
  board.addEventListener('click',e=>{
   const id=Number(e.target.dataset.voter);
   if(!id)return;
   tracked=tracked===id?0:id;
   board.classList.toggle('tracking',!!tracked);
   board.querySelectorAll('[data-voter]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.voter===tracked));
  });
  board.addEventListener('keydown',e=>{
   if(e.target.dataset.voter&&['Enter',' '].includes(e.key)){
    e.preventDefault();e.target.click();
   }
  });
  const [mode,share]=shell.querySelectorAll('header button');
  mode.onclick=theme;
  share.onclick=async()=>{
   share.disabled=true;share.textContent='生成中…';
   try{await poster(game,false)}
   finally{share.disabled=false;share.textContent='保存战报'}
  };
  const nav=shell.querySelector('.spectatorNav');
  const links=[
   ['board','对局记录','M4 3h16v18H4z M8 8h8M8 12h8M8 16h5'],
   ['notes','私人笔记','M13 4H4v17h16v-9M9 15l1-4 9-9 3 3-9 9z M16 5l3 3']
  ];
  for(const [id,label,path] of links){
   const b=document.createElement('button');
   b.setAttribute('role','tab');b.setAttribute('aria-controls','watchPane');b.dataset.tab=id;
   b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'+label;
   b.onclick=()=>{if(tab!==id){tab=id;render(ui,game,false)}};
   nav.append(b);
  }
  return shell;
 }
 let boardScroll=null;
 function render(ui,h,sync=true){
  game=h;
  notes??=read();
  const shell=ui.querySelector('.watchShell')||setup(ui);
  const now=h.afterRound?.r||h.r,writing=tab==='notes';
  const pane=shell.querySelector('#watchPane'),status=shell.querySelector('#watchStatus');
  const wasWriting=shell.classList.contains('writing');
  if(!wasWriting&&writing)boardScroll=pane.scrollTop;
  if(sync){
   delete status.dataset.offline;
   status.textContent='● 对局观战';
  }
  shell.style.setProperty('--n',h.names.length);
  shell.classList.toggle('writing',writing);
  shell.querySelector('header h2').hidden=!writing;
  shell.querySelector('header strong').textContent=writing?'':h.names.length+' 人局 · '+roundTitle(now)+
   (h.w||['night','lady','kill','done','draw'].includes(h.stage)?' · '+phaseName(h):'');
  shell.querySelector('header button:last-child').hidden=writing;
  shell.querySelector('.watchScore').innerHTML=scoreStrip(h,now);
  shell.querySelectorAll('.spectatorNav button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===tab)));
  if(writing&&!wasWriting)noteEditor(pane);
  renderSeats();
  fitScreen();
  if(!writing){
   const follow=pane.scrollHeight-pane.scrollTop-pane.clientHeight<10;
   pane.className='spectatorBoard'+(tracked?' tracking':'');
   pane.innerHTML=boardContent(h,now);
   if(wasWriting&&boardScroll!==null)pane.scrollTop=boardScroll;
   else if(follow)pane.scrollTop=pane.scrollHeight;
  }
 }
 window.watchBoard=render;
})();
