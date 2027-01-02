const classicSlot=id=>[4,5,7,9].indexOf(id)
const portraitSheet=id=>classicSlot(id)>=0?2:id===8?1:0
let artwork
async function loadPrintArt(){
 if(location.protocol==='file:'&&!window.printArt)await new Promise((resolve,reject)=>{
 const s=document.createElement('script');s.onload=resolve;s.onerror=reject;s.src='art.js';document.head.append(s)
 })
 if(location.protocol==='file:'&&!window.cupSheet)await new Promise((resolve,reject)=>{
 const s=document.createElement('script');s.onload=resolve;s.onerror=reject;s.src='cups-local.js';document.head.append(s)
 })
 return Promise.all((window.printArt||['scroll.png','atlas.png','percival.png','classic-clean.png','lake.png','sword.png','shift.png']).concat(window.scoreSheet||'heraldry.png',window.cupSheet||'cups.png').map(async url=>{const img=new Image();img.src=url;await img.decode();return img}))
}
function shareImage(c,h){
 const uri=c.toDataURL(),a=document.createElement('a');a.download='抵抗组织 阿瓦隆-'+h.date+'.png';a.href=uri
 let dlg=document.createElement('dialog');dlg.className='reportPreview';dlg.innerHTML='<img alt="战报预览"><footer><button>保存 PNG</button><button>系统分享</button><button>关闭</button></footer>'
 document.body.append(dlg);dlg.querySelector('img').src=uri
 const [dl,share,close]=dlg.querySelectorAll('button');dl.onclick=()=>{window.cue?.('paper');a.click()};close.onclick=()=>dlg.close();share.hidden=true
 if(navigator.canShare)c.toBlob(blob=>{let data={files:[new File([blob],a.download,{type:'image/png'})]};if(navigator.canShare(data)){share.hidden=false;share.onclick=()=>navigator.share(data).catch(()=>{})}})
 dlg.onclose=()=>dlg.remove();dlg.showModal()
}

async function poster(h,reveal=false){
 try{shareImage(await paintReport(h,reveal&&!watch&&h.stage==='done'),h)}
 catch(e){artwork=null;console.error(e);tablePrompt('战报生成失败，请确认应用已完整解压。')}
}
// A role without a seat uses its first portrait. A match uses seat order.
function matchPortrait(roles,seat){
 const role=roles[seat-1]
 const order=roles.slice(0,seat-1).filter(r=>r===role).length
 return portraitIndex(role,order)
}
function rolePortraitStyle(id){
 const slot=classicSlot(id),file=slot>=0?'classic-clean':id===8?'percival':'atlas'
 const n=slot>=0?2:id===8?1:4,k=slot>=0?slot:id===8?0:id,scale=100/(n-1||1)
 return 'background-image:url(War-Archives/'+file+'.jpg);background-size:'+n*100+'% '+n*100+'%;background-position:'+k%n*scale+'% '+Math.floor(k/n)*scale+'%'
}
function portraitIndex(role,i=0){
 if(role==='爪牙')return i%2?15:12
 if(role==='忠臣')return i%4
 if(/兰斯洛特/.test(role))return /蓝|正/.test(role)?10:11
 return ({莫甘娜:4,奥伯伦:5,梅林:6,刺客:7,派西维尔:8,莫德雷德:9,爪牙:12,混子:13})[role]??14
}
async function paintReport(h,reveal){
 const [art,...sheets]=await (artwork??=loadPrintArt())
 const c=document.createElement('canvas'),p=c.getContext('2d')
 const n=h.names.length,cols=5,bands=Math.ceil(n/cols)
 const done=h.logs.filter(a=>a.f!==null),wins=done.filter(a=>a.ok).length
 const notes=[],roundName=r=>'第'+'〇一二三四五'[r]+'轮'
 const drawIndex=r=>r-(h.roundEnd?2:1)
 const hasDraw=r=>h.mode&&typeof h.deck?.[drawIndex(r)]==='boolean'&&h.stage!=='night'
 if(reveal)for(const e of h.events||[])notes.push(roundName(e.r)+'　'+e.event)
 if(h.why&&!['任务结算','三次任务失败','三次任务成功'].includes(h.why))notes.push(h.why+(h.kill&&!h.why.includes('号被刺')?'　目标 '+h.kill+' 号':''))
 const order=[...new Set(h.logs.map(a=>a.r))]
 const tall=311,base=538+bands*tall
 const showSword=a=>a.f!=null&&!!a.holder
 const bottom=base+73+done.length*69+order.length*100+h.logs.length*58+h.logs.filter(showSword).length*46+notes.length*36+(h.checks||[]).length*54
 c.width=1774;c.height=(bottom+159)*2;p.scale(2,2)
 const gold='#c09143',ink='#342319',navy='#112c4b',wine='#731d23',cream='#fff1cb'
 function box(x,y,w,t,fill){p.fillStyle=fill;p.fillRect(x,y,w,t)}
 function label(t,x,y,size,color=ink,width=850,align='center',font='Microsoft YaHei'){
 p.font='bold '+size+'px "'+font+'","PingFang SC",sans-serif';p.fillStyle=color;p.textAlign=align;p.textBaseline='middle';p.fillText(String(t),x,y,width)}
 function gradient(x,y,x2,y2,...colors){let g=p.createLinearGradient(x,y,x2,y2);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 function stroke(color=gold,width=1){p.strokeStyle=color;p.lineWidth=width;p.stroke()}
 function border(x,y,w,t,rad=6){p.beginPath();p.roundRect(x,y,w,t,rad);stroke()}
 box(0,0,887,bottom+159,gradient(0,0,887,0,'#edd4a6','#fff5df','#fff9eb','#fff5df','#edd4a6'))
 for(let i=0;i<45000;i++)box((i*157.27)%887,(i*31.021)%bottom,1.4,.65,'#7142260d')
 border(10,10,867,bottom+130);border(15,15,857,bottom+120)
 p.drawImage(art,0,0,887,510,0,0,887,510)
 box(0,137,448,42,gradient(0,0,448,0,'#0d1b30','#142641','#13263e'))
 const same=reveal&&db.history.filter(a=>new Date(a.date).toDateString()===new Date(h.date).toDateString()&&a.date<=h.date).length
 label((reveal&&same?'当日第 '+same+' 局  ·  ':'')+n+' 人局'+(h.end?'  ·  '+Math.round((h.end-h.date)/60000)+' 分钟':''),28,157,22,cream,350,'left')
 if(!reveal){
 box(0,0,448,110,gradient(0,0,448,0,'#071324','#0b1a30','#10233c'))
 label('圆桌战报',26,62,74,cream,355,'left','SimSun')
 }
 box(190,355,251,70,gradient(190,0,441,0,'#0c2035','#154368','#091e33'))
 box(445,355,258,70,gradient(445,0,703,0,'#360e17','#791f22','#36131b'))
 label('正 义',269,391,42,cream,134,'center','SimSun');label(wins,382,390,74,cream,70,'center','Georgia')
 label(done.length-wins,506,390,74,cream,70,'center','Georgia');label('邪 恶',621,391,42,cream,134,'center','SimSun')
 const badges=sheets.at(-2)
 for(const i of [0,1])p.drawImage(badges,i*224,0,224,224,(i?756:131)-79,311,158,174)
 // Follow the inner curve of the scroll, keeping the original laurel branches.
 p.save()
 p.beginPath();p.moveTo(316,437);p.quadraticCurveTo(443,430,571,437);p.lineTo(571,494);p.quadraticCurveTo(443,490,316,494);p.closePath();p.clip()
 const paper=p.createLinearGradient(316,0,571,0)
 ;['#f2cd8700','#fae3af','#fff1c9','#fae3af','#f2cd8700'].forEach((v,i)=>paper.addColorStop([0,.065,.5,.935,1][i],v))
 box(316,431,255,65,paper)
 p.restore()
 const stab=h.w==='邪恶'&&h.kill>0
 const inkTone=h.w==='正义'?['#081930','#215079','#0a1c30']:['#460c12','#942637','#540b16']
 const title=h.w?h.w+'方胜利':roundName(h.r)+'进行中'
 const ty=stab?454:465
 p.save()
 p.shadowColor='#fff9de';p.shadowOffsetY=2;p.shadowBlur=1
 p.strokeStyle=inkTone[0];p.lineWidth=.7;label(title,443,ty+1,stab?31:43,gradient(0,ty-20,0,ty+20,...inkTone),222,'center','SimSun')
 p.strokeText(title,443,ty+1,222)
 if(stab)label('— 刺杀胜利 —',443,481,17,wine,174,'center','SimSun')
 p.restore()
 h.names.forEach((nickname,i)=>{
 const row=Math.floor(i/cols),length=Math.min(cols,n-row*cols),step=835/cols,w=step-8,mid=443.5+(i%cols-(length-1)/2)*step
 const role=reveal?h.roles?.[i]:'',id=reveal&&role?matchPortrait(h.roles,i+1):14,team=role?side(h,i):'',color=team==='正义'?navy:team==='邪恶'?wine:'#474034'
 const y=523+row*tall,face=w*5/3-41,x=mid-w/2
 paintKnight(p,sheets[portraitSheet(id)],id,reveal?(role||'未揭晓'):'身份隐藏',x,y,w,face+41,color,i+1)
 const cy=y+face+63
 p.save();p.translate(mid,cy)
 p.beginPath();p.moveTo(-76,0);p.lineTo(-62,-15);p.quadraticCurveTo(0,-19,62,-15);p.lineTo(76,0);p.lineTo(62,15);p.quadraticCurveTo(0,19,-62,15);p.closePath()
 p.fillStyle=gradient(-76,0,76,0,'#d2a252','#f7dda1','#fff4d5','#f7dda1','#d2a252');p.fill();stroke('#986322',1)
 for(const dir of [-1,1]){
 p.save();p.translate(dir*61,0);p.rotate(Math.PI/4);box(-3,-3,6,6,color);p.restore()
 }
 label(nickname,0,1,23,'#402411',107,'center','SimSun')
 p.restore()

 })
 let y=base
 label('✧ 任务回顾',32,y+24,37,wine,300,'left','SimSun')
 label('金底 上车',486,y+26,21,'#805622');label('✓ 赞成',634,y+26,22,'#007664');label('× 反对',775,y+26,22,'#a3312c')
 y+=61
 for(const r of order){
 const rows=h.logs.filter(a=>a.r===r),last=rows.at(-1)
 box(26,y,835,48,gradient(26,0,861,0,navy,'#496480','#f8ebcc','#f8ebcc'));border(26,y,835,48)
 label(roundName(r)+(hasDraw(r)?'':'　✧'),43,y+24,28,cream,220,'left','SimSun')
 if(hasDraw(r)){
 const swap=h.deck[drawIndex(r)]
 p.beginPath();p.roundRect(179,y+5,222,38,8)
 p.fillStyle=swap?wine:navy;p.fill();stroke('#e5c68b')
 p.save();p.beginPath();p.arc(201,y+24,16,0,Math.PI*2);p.clip()
 p.drawImage(sheets[5],185,y+8,32,32);p.restore()
 label('兰斯洛特 · '+(swap?'阵营互换':'阵营不变'),308,y+24,19,cream,169)
 }
 const info=last.f===null?'未发车':(last.ok?'任务成功':'任务失败')+(last.f?' · '+last.f+' 张失败':'')+(reveal&&last.by?' · '+last.by.trim().split(/\s+/).join('、')+' 号出败':'')
 label(info,846,y+24,23,last.ok?'#115e58':wine,hasDraw(r)?430:510,'right')
 y+=48
 const dx=375/n
 label('队长　→　队伍',160,y+20,21)
 for(let j=0;j<n;j++)label(j+1,294+dx*(j+.5),y+20,21)
 label('投票结果',762,y+20,21)
 y+=40
 for(const a of rows){
 const hgt=showSword(a)?104:58,yy=y+29
 box(28,y,831,1,'#cbb68b')
 label('♛',48,yy,24,'#805011',34);label(a.l,82,yy,24);label('→',126,yy,24)
 label(a.team.join(' '),210,yy,23,ink,145)
 for(let j=1;j<=n;j++){
 const x=294+dx*(j-.5),no=a.no.includes(j)
 if(a.team.includes(j))box(x-dx/2+1,y+3,dx-2,52,'#ebc87370')
 label(a.unknown||a.abstain?.includes(j)?'–':no?'×':'✓',x,yy,no?38:31,no?'#c34235':'#007d71',dx-2,'center','Segoe UI Symbol')
 }
 box(678,y+6,174,46,a.f===null?'#f5d9cc':'#d9e8d5')
 label((a.unknown?'未知':(n-a.no.length-(a.abstain?.length||0))+'–'+a.no.length+(a.abstain?.length?' '+a.abstain.length+'弃':''))+'  '+(a.f===null?'否决':'发车'),765,yy,24,a.f===null?wine:'#185747',166)
 if(showSword(a)){
 p.save();p.beginPath();p.arc(63,y+78,20,0,2*Math.PI);p.clip();p.drawImage(sheets[4],42,y+57,42,42);p.restore()
 label('王者之剑　'+a.holder+(a.target?' → '+a.target:a.target===0?' · 未使用':' · 待录入')+(a.claim?'　'+swordClaims[a.claim]:''),105,y+78,21,'#704712',700,'left')
 }
 y+=hgt
 if(a.f!==null){
 const count=a.team.length
 label('任务出牌',124,y+34,21,navy)
 for(let k=0;k<count;k++)p.drawImage(sheets.at(-1),k<count-a.f?159:696,26,400,575,424+(k-(count-1)/2)*48,y+4,42,60)
 label('成功 '+(count-a.f)+'　失败 '+a.f,737,y+34,21,ink,200)
 y+=69
 }
 }
 for(const c of (h.checks||[]).filter(c=>c.r===r)){
 p.drawImage(sheets[3],49,y+3,31,47)
 label('湖中女神　'+c.from+' → '+(c.to||'待录入')+'　'+['待声明','称正义','称邪恶','拒绝声明'][c.claim]+(c.note?'　'+c.note:''),105,y+26,21,navy,700,'left')
 y+=54
 }
 y+=12
 }
 for(const line of notes){label(line,443,y+20,21,ink,790);y+=36}
 p.drawImage(art,0,1615,887,159,0,bottom,887,159)
 box(305,bottom+80,277,52,gradient(305,0,582,0,'#fff3da00','#fff3da','#fff3da','#fff3da','#fff3da','#fff3da','#fff3da00'))
 label(h.dateOnly||new Date(h.date).toLocaleDateString('sv-SE'),443,bottom+107,28,wine,223,'center','Georgia')
 return c
}
const titles=['忠臣','忠臣','忠臣','忠臣','莫甘娜','奥伯伦','梅林','刺客','派西维尔','莫德雷德','正义兰斯洛特','邪恶兰斯洛特','爪牙','混子','未揭晓','爪牙']
function identityGrid(h){
 return '<div class="identityGrid">'+h.names.map((name,i)=>{
 const role=h.roles[i],id=matchPortrait(h.roles,i+1)
 return '<div class="portraitSeat"><button class="faceCard" onclick="showCard('+id+')">'+knightHTML(id,role||'未揭晓',i+1,side(h,i)==='邪恶'?'#801525':side(h,i)==='正义'?'#123c68':'#57412b')+'</button><b>'+esc(name)+'</b></div>'
 }).join('')+'</div>'
}
function gallery(){
 let d=document.createElement('dialog');d.className='gallery';d.innerHTML='<h2>圆桌人物</h2><div class="identityGrid">'+titles.map((v,i)=>i===14?'':'<button class="faceCard" onclick="showCard('+i+')">'+knightHTML(i,v)+'</button>').join('')+'</div><footer><button>关闭</button></footer>';document.body.append(d);d.querySelector('footer button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal()
}
function showCard(i){
 let d=document.createElement('dialog');d.className='portraitView';d.innerHTML=knightHTML(i,titles[i])+'<footer><b>'+titles[i]+'</b><button>保存人物卡</button><button>关闭</button></footer>'
 document.body.append(d);d.onclose=()=>d.remove()
 const saveButton=d.querySelector('button');saveButton.disabled=true;saveButton.textContent='准备中…'
 ;(async()=>{
 const pics=await (artwork??=loadPrintArt()),img=pics[1+portraitSheet(i)],c=document.createElement('canvas')
 c.width=classicSlot(i)>=0?1080:480;c.height=classicSlot(i)>=0?1800:800
 paintKnight(c.getContext('2d'),img,i,titles[i],0,0,c.width,c.height,[4,5,7,9,11,12,15].includes(i)?'#801525':i===13?'#57412b':'#123c68')
 let link=document.createElement('a');link.download=titles[i]+'-'+(i+1)+'.png';link.href=c.toDataURL();link.hidden=true;d.append(link);saveButton.disabled=false;saveButton.textContent='保存人物卡';saveButton.onclick=()=>link.click()
 })().catch(()=>{saveButton.textContent='请重新打开'})
 d.querySelector('button:last-child').onclick=()=>d.close();d.showModal()
}

function paintKnight(p,img,id,name,x,y,w,h,color,seat){
 p.save();p.translate(x,y);p.scale(w/120,h/200)
 const grad=(horizontal,...colors)=>{let g=p.createLinearGradient(0,0,horizontal?120:0,horizontal?0:200);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
 const metal=grad(true,'#743608','#fff4aa','#bc701a','#ffeb93','#fff9cb','#9e5210','#ffdb76','#763208')
 const enamel=grad(true,'#100d16',color,color,'#100d16')
 function shape(path,fill,edge,width=1){const a=new Path2D(path);if(fill){p.fillStyle=fill;p.fill(a)}if(edge){p.strokeStyle=edge;p.lineWidth=width;p.stroke(a)}return a}
 const arch='M7 171V57 Q7 26 60 7 Q113 26 113 57V171Z'
 const plaque='M4 172L16 161H104L116 172V186L106 195H14L4 186Z'
 function rim(d){shape(d,enamel,'#52270a',7);shape(d,null,metal,5);shape(d,null,'#fff1ab',1)}
 p.lineJoin='round';rim(arch)
 const inner='M11 165V57Q11 29 60 12Q109 29 109 57V165Z'
 p.save();p.clip(shape(inner,null,'#f8c96b',2))
 if(classicSlot(id)>=0){
  const slot=classicSlot(id)
  p.drawImage(img,slot%2*896+1,Math.floor(slot/2)*1344+1,894,1342,10,12,100,151)
 }
 else if(id===8)p.drawImage(img,10,12,100,151)
 else p.drawImage(img,id%4*img.width/4+2,Math.floor(id/4)*img.height/4+2,img.width/4-4,img.height/4-4,10,12,100,151)
 p.restore()
 for(let flip of [false,true]){
 p.save();if(flip){p.translate(120,0);p.scale(-1,1)}
 shape('M7 59L0 51L6 53L7 45L10 53L15 51L10 62L7 81L5 62Z',metal,'#693507')
 shape('M12 40Q20 23 44 15Q37 21 34 26L33 21Q22 27 12 40',metal,'#70400e',.6)
 shape('M6 82V153',null,'#fff8bc',1.6)
 p.restore()}
 function jewel(cx,cy,r){p.save();p.translate(cx,cy);p.scale(r,r);shape('M0 -1L.34 -.32L1 0L.34 .32L0 1L-.34 .32L-1 0L-.34 -.32Z','#ffdc75','#68380d',.09);shape('M0 -.56L.25 0L0 .56L-.25 0Z',color,'#fffacb',.08);p.restore()}
 jewel(60,11,11)
 rim(plaque)
 shape('M8 173L18 165H102L112 173V184L104 191H16L8 184Z',null,'#efc576',.9)
 for(const i of [6,114])jewel(i,179,6)
 jewel(60,195,5)
 if(seat){
  p.save()
  p.translate(60,161)
  p.scale(1,200*w/(120*h))
  for(const [radius,fill] of [[12.5,'#542d0d'],[11.5,'#ffda7a'],[10,color]]){
   p.beginPath();p.arc(0,0,radius,0,Math.PI*2);p.fillStyle=fill;p.fill()
  }
  p.textAlign='center';p.textBaseline='middle';p.fillStyle='#fff4ce'
  p.font='bold 16px Georgia,serif';p.fillText(String(seat),0,1,18)
  p.restore()
 }
 p.fillStyle='#fff4ce';p.textAlign='center';p.textBaseline='middle';p.shadowColor='#140900';p.shadowBlur=2
 p.font='bold '+(seat?16:name.length>4?16:21)+'px "Songti SC",SimSun,serif'
 p.fillText(name,60,seat?182.5:179,93)
 p.restore()
}
function knightHTML(id,name,seat,color){
 const tint=color||([4,5,7,9,11,12,15].includes(id)?'#801525':[13,14].includes(id)?'#57412b':'#123c68')
 return '<realm-knight data-index="'+id+'" data-color="'+tint+'" data-seat="'+(seat||'')+'" aria-label="'+esc(name)+'"></realm-knight>'
}
if(typeof customElements!=='undefined')customElements.define('realm-knight',class extends HTMLElement{
 async connectedCallback(){
 const img=new Image();img.src=['atlas.png','percival.png','classic-clean.png'][portraitSheet(+this.dataset.index)];await img.decode()
 const c=document.createElement('canvas');c.width=480;c.height=800
 paintKnight(c.getContext('2d'),img,+this.dataset.index,this.getAttribute('aria-label'),0,0,480,800,this.dataset.color,this.dataset.seat)
 this.replaceChildren(c)
 }
})


