// Capture mono speech in 180 ms packets, independent of the device sample rate.
if(typeof AudioWorkletProcessor!=='undefined'){
 class SpeechCapture extends AudioWorkletProcessor{
  constructor(){
   super()
   this.port.onmessage=e=>{
    // Finish a short last syllable without capturing samples after release.
    if(!e.data&&this.run&&this.n)this.port.postMessage({run:this.run,frame:this.frame,tail:true},[this.frame.buffer])
    this.run=e.data;this.frame=new Int16Array(2160)
    this.n=this.phase=this.sum=this.count=0
   }
  }
  process(inputs){
   const input=inputs[0]?.[0]
   if(this.run&&input)for(const sample of input){
    this.sum+=sample;this.count++;this.phase+=12000
    if(this.phase<sampleRate)continue
    this.phase-=sampleRate
    this.frame[this.n++]=Math.max(-32767,Math.min(32767,this.sum*32767/this.count))
    this.sum=this.count=0
    if(this.n===this.frame.length){
     this.port.postMessage({run:this.run,frame:this.frame},[this.frame.buffer])
     this.frame=new Int16Array(2160);this.n=0
    }
   }
   return true
  }
 }
 registerProcessor('speech-capture',SpeechCapture)
}else{
 // One WebRTC audio link per seated listener. Use the existing encrypted
 // broadcast for discovery, SDP and for listeners who cannot traverse NAT.
 function voiceMesh(g,ctx,key,wire,track,isLive,paint){
  const me=g.seat,session=HandLink.key(),peers=new Map()
  let closed=false,outbox=[],flush
  function signal(data){
   if(closed)return
   outbox.push(data)
   if(flush)return
   flush=setTimeout(async()=>{
    flush=null
    const bytes=new TextEncoder().encode(JSON.stringify({me,session,messages:outbox}))
    outbox=[]
    const iv=crypto.getRandomValues(new Uint8Array(12))
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes)
    if(!closed)wire.send('rtc:'+btoa(String.fromCharCode(...iv,...new Uint8Array(encrypted))))
   },100)
  }
  function drop(p){
   peers.delete(p.id)
   p.audio?.disconnect();if(p.sink)p.sink.srcObject=null
   p.pc?.close()
  }
  function refresh(p){
   if(closed||peers.get(p.id)!==p)return
   const up=p.dc?.readyState==='open'&&p.pc.connectionState==='connected'&&(!!p.audio||g.speaker&&g.speaker!==p.id)
   if(!!up===!!p.up)return
   p.up=up
   if(up){
    p.audio?.connect(ctx.destination)
    p.dc.send(isLive()?'on':'off')
   }else{
    p.audio?.disconnect();p.talking=false
   }
   paint()
  }
  function attach(p){
   if(p.tx&&p.pc.signalingState!=='closed')p.tx.sender.replaceTrack(track()).catch(()=>{p.pc.close();refresh(p)})
  }
  function preferOpus(tx){
   const codecs=window.RTCRtpReceiver?.getCapabilities?.('audio')?.codecs
   if(codecs&&tx.setCodecPreferences){
    const rank=c=>c.mimeType.toLowerCase()==='audio/opus'?0:1
    tx.setCodecPreferences([...codecs].sort((a,b)=>rank(a)-rank(b)))
   }
  }
  async function negotiate(p,offer){
   if(!window.RTCPeerConnection)return
   const pc=p.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}],bundlePolicy:'max-bundle'})
   const dc=p.dc=pc.createDataChannel('speaking',{negotiated:true,id:0})
   pc.onconnectionstatechange=dc.onopen=dc.onclose=()=>refresh(p)
   dc.onmessage=e=>{p.talking=e.data==='on';paint()}
   pc.ontrack=e=>{
    if(closed||peers.get(p.id)!==p||g.speaker&&g.speaker!==p.id)return
    // Chromium starts the remote decoder when the stream has a media sink.
    // Only Web Audio is audible, so there is no double playback.
    const stream=new MediaStream([e.track])
    p.sink=new Audio()
    p.sink.muted=true;p.sink.srcObject=stream
    p.sink.play().catch(()=>{})
    p.audio=ctx.createMediaStreamSource(stream)
    refresh(p)
   }
   if(offer){
    await pc.setRemoteDescription(offer)
    p.tx=pc.getTransceivers()[0]
    p.tx.direction='sendrecv'
   }else p.tx=pc.addTransceiver('audio',{direction:'sendrecv'})
   preferOpus(p.tx)
   await p.tx.sender.replaceTrack(track())
   await pc.setLocalDescription(offer?await pc.createAnswer():await pc.createOffer())
   // Bundle candidates to avoid a broadcast per network interface.
   if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
    const timer=setTimeout(resolve,1250)
    pc.onicegatheringstatechange=()=>{
     if(pc.iceGatheringState==='complete'){clearTimeout(timer);resolve()}
    }
   })
   if(peers.get(p.id)===p)signal({to:p.session,sdp:pc.localDescription})
  }
  async function receive(data){
   if(closed||data.length>80000)return
   try{
    const bytes=Uint8Array.from(atob(data.slice(4)),c=>c.charCodeAt(0))
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
    const {me:id,session:remote,messages}=JSON.parse(new TextDecoder().decode(raw))
    if(closed||!Number.isInteger(id)||id===me||id<1||id>g.names.length)return
    if(g.speaker&&me!==g.speaker&&id!==g.speaker)return
    for(const msg of messages){
     if(msg.to&&msg.to!==session)continue
     let p=peers.get(id)
     if(p&&p.session!==remote){
      if(!msg.hello)continue
      drop(p);p=null
     }
     if(!p){
      p={id,session:remote}
      peers.set(id,p)
      if(me<id)negotiate(p).catch(()=>paint())
      if(!msg.to&&!msg.sdp)signal({hello:true,to:remote})
     }
     p.last=Date.now()
     if(me>id&&msg.sdp?.type==='offer'&&!p.pc)negotiate(p,msg.sdp).catch(()=>paint())
     if(me<id&&msg.sdp?.type==='answer'&&p.pc?.signalingState==='have-local-offer')
      await p.pc.setRemoteDescription(msg.sdp)
     paint()
    }
   }catch{} // Stale sessions and malformed signals are ignored.
  }
  signal({hello:true})
  const pulse=setInterval(()=>{
   for(const p of peers.values())if(!p.up&&Date.now()-p.last>26000)drop(p)
   signal({hello:true});paint()
  },10000)
  return {
   receive,
   direct:id=>!!peers.get(id)?.up,
   active:()=>[...peers.values()].filter(p=>p.up&&p.talking).map(p=>p.id),
   size:()=>peers.size,
   count:()=>[...peers.values()].filter(p=>p.up).length,
   relay:()=>[...peers.values()].some(p=>!p.up),
   attach:()=>peers.forEach(attach),
   speaking:on=>{for(const p of peers.values())if(p.up&&p.dc.readyState==='open')p.dc.send(on?'on':'off')},
   close(){closed=true;clearTimeout(flush);clearInterval(pulse);peers.forEach(drop)}
  }
 }
 window.RoomVoice=(()=>{
  const box=document.createElement('section')
  box.className='roomVoice';box.hidden=true
  box.innerHTML='<div><strong>实时语音</strong><small role="status"></small></div><div class="voiceKeys"><button>开启收听</button><button class="primary"></button><button>退出语音</button></div>'
  document.getElementById('hand').before(box)
  box.insertAdjacentHTML('afterbegin','<div class="speechBar"><span></span><strong id="speechClock" role="timer" aria-label="发言剩余时间"></strong></div>')
  const speaker=box.querySelector('.speechBar>span')
  let player,shown
  const [listen,mic,leave]=box.querySelectorAll('button')
  const title=box.querySelector('div:not(.speechBar) strong')
  const info=box.querySelector('small')
  let mesh,g,ctx,channel,key,stream,node,source,ready=false,joined=false,asking=false,live=false,run=0,attempt=0
  let retry,deadline,warning='',optOut=false,pressed=false,online=false,serial=0,connected=false
  const playing=new Set(),speakers=new Map()
  const valid=()=>g?.voice&&!document.hidden&&navigator.onLine!==false&&HandLink.now()<g.deadline
  const allowed=()=>valid()&&connected&&ready&&ctx?.state==='running'&&stream?.active&&(!g.speaker||g.speaker===g.seat)
  function paint(){
   if(box.hidden)return
   const count=mesh?.count()||0
   title.textContent=!ready||!mesh?.size()?'实时语音':count?'直连 '+count+' 人'+(mesh.relay()?' · 混合':''):'实时语音 · 转发'
   const active=[...new Set([...(mesh?.active()||[]),...[...speakers].filter(([,v])=>v.end>ctx?.currentTime).map(([i])=>i)])].map(i=>i+' 号')
   const current=g?.speaker||(live?g?.seat:parseInt(active[0]))
   const label=current?player(current)+'<em>'+(g.speaker?'轮流发言':'正在说话')+'</em>':'全体发言'
   if(shown!==label){speaker.innerHTML=shown=label}
   const blocked=ctx?.state!=='running'
   info.textContent=warning||(optOut?'已退出语音':!connected?'语音正在恢复':blocked?'点一下开启收听':!ready?'连接中…':asking?'等待麦克风授权':live?'正在发言':active.length?active.join('、')+' 正在说话':'正在收听')
   listen.hidden=joined&&!blocked
   listen.textContent=optOut?'恢复收听':'开启收听'
   leave.hidden=!listen.hidden
   mic.hidden=!listen.hidden||!!g.speaker&&g.speaker!==g.seat
   mic.disabled=!ready||!connected||!valid()
   mic.textContent=live?'松开静音':'按住发言'
   mic.setAttribute('aria-pressed',String(live))
  }
  function mute(){
   pressed=false
   if(live){run++;mesh?.speaking(false)}
   live=false
   if(stream)stream.getAudioTracks()[0].enabled=false
   node?.port.postMessage(0)
   paint()
  }
  function speak(){
   if(!allowed()||live)return
   live=true;stream.getAudioTracks()[0].enabled=true
   node.port.postMessage(++run);mesh?.speaking(true);paint()
  }
  function press(){
   if(!valid()||!ready||!connected||!joined||g.speaker&&g.speaker!==g.seat)return
   pressed=true
   if(stream)speak()
   else if(!asking)enableMic()
  }
  mic.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return
   e.preventDefault();mic.setPointerCapture(e.pointerId);press()
  }
  for(const type of ['pointerup','lostpointercapture','pointercancel'])mic.addEventListener(type,mute)
  mic.oncontextmenu=e=>e.preventDefault()
  mic.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)press()}}
  mic.onkeyup=e=>{if(['Enter',' '].includes(e.key))mute()}
  mic.onblur=mute
  function cut(){
   mute();clearTimeout(retry)
   mesh?.close();mesh=null
   channel?.close();channel=null;ready=false;key=null
   for(const sound of playing)sound.stop()
   playing.clear();speakers.clear()
  }
  function release(){
   serial++;asking=false
   node?.disconnect();source?.disconnect()
   stream?.getTracks().forEach(t=>t.stop())
   node=source=stream=null
  }
  function leaveVoice(closeAudio=true){
   joined=false;cut();release()
   if(closeAudio&&ctx){ctx.onstatechange=null;ctx.close();ctx=null}
   warning='';paint()
  }
  // Audio is ephemeral. The room service only supplies channel credentials to seated phones.
  async function send({data}){
   const current=key
   const permitted=()=>current&&key===current&&allowed()&&(data.tail?data.run===run-1:live&&data.run===run)
   if(!permitted()||mesh&&!mesh.relay())return
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const packet=new Uint8Array(8+data.frame.byteLength)
   const header=new DataView(packet.buffer)
   header.setUint32(0,g.seat);header.setUint32(4,Math.floor(HandLink.now()/10)>>>0)
   packet.set(new Uint8Array(data.frame.buffer),8)
   const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,packet)
   if(permitted())channel?.send(btoa(String.fromCharCode(...iv,...new Uint8Array(encrypted))))
  }
  async function receive(data){
   if(typeof data==='string'&&data.startsWith('rtc:'))return mesh?.receive(data)
   if(!valid()||!key||typeof data!=='string'||data.length!==5808)return
   const current=key
   try{
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},current,bytes.slice(12))
    if(!valid()||current!==key||ctx?.state!=='running')return
    const header=new DataView(plain),seat=header.getUint32(0),time=header.getUint32(4)
    if(mesh?.direct(seat)||!seat||seat>g.names.length||seat===g.seat||g.speaker&&g.speaker!==seat)return
    const last=speakers.get(seat)
    if(Math.abs((Math.floor(HandLink.now()/10)-time)|0)>300||last&&((time-last.time)|0)<=0)return
    const pcm=new Int16Array(plain,8)
    const audio=ctx.createBuffer(1,pcm.length,12000)
    const samples=audio.getChannelData(0)
    for(let i=0;i<pcm.length;i++)samples[i]=pcm[i]/32768
    const sound=ctx.createBufferSource()
    sound.buffer=audio;sound.connect(ctx.destination)
    const start=last&&last.end>=ctx.currentTime?last.end:ctx.currentTime+.07
    if(start>ctx.currentTime+.48)return
    speakers.set(seat,{end:start+audio.duration,time})
    playing.add(sound);sound.onended=()=>{playing.delete(sound);paint()}
    sound.start(start);paint()
   }catch{} // Ignore malformed or stale media.
  }
  async function connect(){
   if(!joined||!connected||!valid()||channel)return
   const scope=g.voice.channel
   const mediaKey=await crypto.subtle.importKey('raw',new Uint8Array(g.voice.key),'AES-GCM',false,['encrypt','decrypt'])
   if(!joined||!connected||!valid()||g.voice.channel!==scope||channel)return
   key=mediaKey
   channel=HandLink.audioChannel(scope,receive,ok=>{
    if(scope!==g?.voice?.channel||!joined)return
    ready=ok
    if(ok){
     attempt=0
     if(!mesh)mesh=voiceMesh(g,ctx,mediaKey,channel,
      ()=>g&&(!g.speaker||g.speaker===g.seat)?stream?.getAudioTracks()[0]||null:null,()=>live,paint)
    }
    else{cut();retry=setTimeout(connect,Math.min(8000,700*2**attempt++))}
    paint()
   })
  }
  function unlock(){
   if(!online||optOut||document.hidden||!isSecureContext||!crypto.subtle)return
   if(!ctx){
    ctx=new AudioContext()
    ctx.onstatechange=()=>{if(ctx?.state!=='running')mute();else paint()}
   }
   if(ctx.state!=='running')ctx.resume().catch(()=>paint())
  }
  // Unlock playback on a normal room interaction, without requesting microphone access.
  document.addEventListener('click',unlock,true)
  function listenNow(){
   if(optOut||!valid()||joined)return
   if(!isSecureContext||!crypto.subtle){warning='请用 HTTPS 或本机预览打开';paint();return}
   try{
    unlock();joined=true;warning=''
    connect();paint()
   }catch{warning='无法播放，请重试';paint()}
  }
  async function enableMic(){
   const ticket=++serial
   warning='';asking=true;paint()
   try{
    if(!ctx.audioWorklet||!navigator.mediaDevices)throw Error()
    if(!ctx.captureLoaded){await ctx.audioWorklet.addModule('voice.js');if(ticket!==serial)return;ctx.captureLoaded=true}
    const input=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,noiseSuppression:true,echoCancellation:true,autoGainControl:true}})
    if(ticket!==serial||!valid()){input.getTracks().forEach(t=>t.stop());return}
    stream=input
    const track=input.getAudioTracks()[0]
    track.enabled=false
    mesh?.attach()
    track.onended=()=>{if(input===stream){mute();release();paint()}}
    node=new AudioWorkletNode(ctx,'speech-capture',{numberOfOutputs:0})
    node.port.onmessage=send
    source=ctx.createMediaStreamSource(input);source.connect(node)
    if(pressed)speak()
   }catch{
    if(ticket!==serial)return
    if(ctx?.state==='running'){release();warning='麦克风不可用，当前只听'}
    else{leaveVoice();warning='无法播放，请重试'}
   }finally{if(ticket===serial)asking=false;paint()}
  }
  listen.onclick=()=>{optOut=false;unlock();listenNow();paint()}
  leave.onclick=()=>{optOut=true;leaveVoice()}
  function update(next,renderPlayer){
   if(renderPlayer)player=renderPlayer
   clearTimeout(deadline)
   online=next?.playMode==='online'&&next.stage!=='done'
   if(!next?.voice||next.playMode!=='online'||next.stage!=='talk'||next.paused||!next.seat){
    box.hidden=true;leaveVoice(!online);g=null;optOut=false;return
   }
   if(g&&g.seat!==next.seat){leaveVoice(false);optOut=false}
   if(g?.voice.channel!==next.voice.channel)cut()
   g=next;box.hidden=false
   deadline=setTimeout(()=>{cut();paint()},Math.max(0,g.deadline-HandLink.now()))
   if(joined)connect();else listenNow()
   paint()
  }
  function network(ok){
   connected=ok
   if(!ok)cut()
   else connect()
   paint()
  }
  window.addEventListener('blur',mute)
  window.addEventListener('offline',()=>network(false))
  window.addEventListener('pagehide',()=>leaveVoice())
  window.addEventListener('pageshow',listenNow)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leaveVoice();else listenNow()})
  return {update,network}
 })()
}
