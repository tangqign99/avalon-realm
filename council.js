function dateLabel(h){return h.dateOnly||new Date(h.date).toLocaleString()}
function installHistory(){
 if(!window.oldRealm||watch||db.v337Imported)return
 const seed=window.oldRealm.map(validate)
 const merged=[...db.history]
 for(const row of seed){
 const i=merged.findIndex(h=>h.date===row.date||h.original&&h.original.index===row.sourceIndex&&h.original.date===row.original.date&&h.original.startTime===row.original.startTime)
 if(i<0)merged.push(row)
 else if(merged[i].why==='原版导入'&&merged[i].logs.every(a=>a.unknown))merged[i]=row
 }
 const next={...db,history:merged.sort((a,b)=>b.date-a.date),v337Imported:true}
 store.realm=JSON.stringify(next);db=next
}
const manual=h=>!!h.mode&&(h.mode===1||h.manual)
const shifted=h=>h.deck.slice(0,h.r).filter(Boolean).length%2===1
function setShift(r,value){
 if(g.roundEnd||!manual(g)||r<1||r>g.r||g.deck[r-1]===value)return
 checkpoint();g.deck[r-1]=value;refresh()
}
function lanceUI(){
 if(g.roundEnd)return allegiancePanel()
 if(!manual(g)||g.stage==='night')return ''
 const locked=false,cur=g.deck[g.r-1],message=(shifted(g)?'已互换':'初始阵营')+(g.deck.slice(0,g.r).includes(null)?' · 有待记轮次':'')
 return '<div class="lance"><div class="linehead"><b>兰斯洛特</b><span>'+message+'</span></div><div class="shiftRounds">'+g.deck.map((v,i)=>'<button '+(locked||i>=g.r?'disabled':'')+' class="'+(v?'flipped':'')+'" onclick="reviseShift('+(i+1)+')">'+roundTitle(i+1)+'<b>'+(i>=g.r?'—':v?'变节':v===false?'不变':'待记')+'</b></button>').join('')+'</div>'+(locked?'':'<div class="choice">'+btn('本轮不变','setShift(g.r,false)',cur===false)+btn('本轮变节','setShift(g.r,true)',cur===true)+'</div>')+'</div>'
}
function reviseShift(r){
 const dialog=document.createElement('dialog')
 dialog.innerHTML='<h2>'+roundTitle(r)+' · 兰斯洛特</h2><p>更改这一轮会重新计算之后各轮的阵营。</p><div class="choice"><button>不变</button><button>变节</button><button>未记录</button></div><button>取消</button>'
 document.body.append(dialog);dialog.onclose=()=>dialog.remove()
 dialog.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{dialog.close();if(i<3)setShift(r,[false,true,null][i])});dialog.showModal()
}
const phases={draw:'兰斯洛特抽牌',team:'选择队员',revise:'队长调整名单',prepare:'准备发言',speech:'圆桌发言',adjust:'确认队伍',vote:'记录票型',quest:'执行任务',kill:'刺杀梅林',lady:'湖中女神',done:'身份揭晓'}
function scoreBand(){
 const done=completed(),n=score()
 return '<div class="scoreBand '+(n>done.length-n?'aheadGood':n<done.length-n?'aheadEvil':'')+'"><div class="valley" aria-hidden="true"></div><div class="scoreTitle">'+roundTitle(g.afterRound?.r||g.r)+'　·　'+phases[g.stage]+'</div><div class="duel"><span><i class="crestRail">'+scoreCrest(true)+'</i>正义 <b>'+n+'</b></span><i class="royalBlade" aria-hidden="true"></i><span><b>'+(done.length-n)+'</b> 邪恶<i class="crestRail">'+scoreCrest(false)+'</i></span></div>'+track(g)+'</div>'
}
function proposed(){
 const vote=g.stage==='vote',revise=g.stage==='revise',full=g.team.length===size(),lead=g.l
 let selected=Array.from({length:size()},(_,i)=>g.team[i]?'<span>'+person(g.team[i])+'</span>':'<span class="vacant">＋</span>').join('')
 const choice=g.sword&&full&&!vote?swordChoices(lead):''
 const ok=full&&(!g.sword||g.holder)
 return '<div class="linehead"><h2>'+icon('crown')+person(lead)+(revise?' · 调整名单':' · 队长')+'</h2><span>第 '+(1+g.logs.filter(a=>a.r===g.r).length)+' 次提案</span></div><div class="lineup">'+selected+'</div>'+choice+grid(seats(),vote?'no':'team',i=>"pick('"+(vote?'no':'team')+"',"+i+")")+(!revise&&!vote?speechOrder():'')+
 (vote?'<div class="fastVote">'+btn('✓ 全部赞成','bulkVote(false)',!g.no.length)+btn('× 全部反对','bulkVote(true)',g.no.length===g.names.length)+'</div>'+cta('确认投票　'+(g.names.length-g.no.length)+' 赞成 · '+g.no.length+' 反对','vote()'):ok?cta(g.timing&&!revise?'进入发言　→':revise?'确认名单并投票　→':'开始投票　→',revise?"next('vote')":'propose()'):'<big><button disabled>'+(full?'选择一名持剑人':'还需选择 '+(size()-g.team.length)+' 名队员')+'</button></big>')
}
function changeTimer(){
 let d=document.createElement('dialog')
 d.innerHTML='<h2>发言计时</h2><select>'+opt(['不计时','全体发言','轮流发言'],g.timing||0)+'</select><label>秒数<input type="number" min="5" max="3600" value="'+(g.seconds||60)+'"></label><footer><button>保存</button><button>取消</button></footer>'
 document.body.append(d);d.onclose=()=>d.remove()
 const select=d.querySelector('select'),input=d.querySelector('input')
 select.onchange=()=>input.value=+select.value===1?240:60
 let [yes,no]=d.querySelectorAll('button');no.onclick=()=>d.close()
 yes.onclick=()=>{if(!input.value||!input.reportValidity())return;g.timing=+select.value;g.seconds=+input.value;d.close();refresh()};d.showModal()
}
function roundLog(){
 if(!g.logs.length)return '<p class="empty">第一支队伍投票后，此处会显示每人的选择。</p>'
 return [...new Set(g.logs.map(a=>a.r))].reverse().map(r=>'<details class="roundGroup" '+(r===g.logs.at(-1).r?'open':'')+'><summary>'+roundTitle(r)+'　·　'+g.logs.filter(a=>a.r===r).length+' 次提案</summary>'+g.logs.filter(a=>a.r===r).map((a,k)=>'<div class="proposal"><div class="linehead"><b>提案 '+(k+1)+'　'+chip(a.l)+' → '+a.team.map(chip).join('')+'</b><span class="'+(a.f===null?'':a.ok?'blue':'red')+'">'+(a.f===null?'否决':a.ok?'成功':'失败')+'</span></div><div class="votes">'+seats().map(i=>'<span class="'+(a.no.includes(i)?'against':'agree')+(a.team.includes(i)?' aboard':'')+'">'+chip(i)+' '+(a.no.includes(i)?'×':'✓')+'</span>').join('')+'</div><small>'+(g.names.length-a.no.length)+' 赞成　'+a.no.length+' 反对'+(a.f===null?'':'　'+a.f+' 张失败')+(a.holder?'　剑 '+a.holder+(a.target?' → '+a.target:'')+(a.claim?' · '+swordClaims[a.claim]:''):'')+'</small></div>').join('')+'</details>').join('')
}
function council(tools,png){
 const active=['team','revise','vote'].includes(g.stage),decl=g.stage==='speech'||(!g.timing&&g.stage==='vote')?declarations():'',wide=window.matchMedia?.('(min-width:1101px)').matches
 return scoreBand()+((manual(g)&&!g.roundEnd)?'<div class="quickShift">'+lanceUI()+'</div>':'')+'<article class="controls '+g.stage+'">'+(active?proposed():turn())+(wide?'':decl)+'<footer>'+tools+'</footer></article><div class="councilSide"><article><div class="linehead"><h3>'+g.names.length+' 人局</h3><span id="elapsed">'+clockText(Math.floor(((g.end||Date.now())-g.date)/1000))+'</span></div>'+
 (['team','revise'].includes(g.stage)?btn('◷　发言计时 · '+(!g.timing?'关闭':(g.timing===1?'全体 ':'每人 ')+clockText(g.seconds))+'　›','changeTimer()'):'')+(wide?decl:'')+(g.stage==='kill'?'':lanceUI()+checks(g)+moreTools())+'</article><article><details '+(wide?'open':'')+'><summary>提案记录　'+g.logs.length+' 次</summary>'+roundLog()+'</details></article>'+png+'</div>'
}

function scoreCrest(lion){
 return '<i class="houseMark '+(lion?'lion':'raven')+'" aria-hidden="true"></i>'
}

