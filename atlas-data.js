// Atlas reads the same round-specific allegiances as the player archive.
// A ballot may describe several passengers, but only once per ordered pair.
const TrustLens=(()=>{
 const lenses={
  pass:{name:'放过谁',label:'单邪赞成',verb:'赞成',help:'对方是车上唯一的邪恶方时，你投了多少赞成票？'},
  stop:{name:'反对谁',label:'单邪反对',verb:'反对',help:'对方是车上唯一的邪恶方时，你投了多少反对票？'},
  trust:{name:'信任谁',label:'上车获赞',verb:'赞成',help:'只要对方在车上，不分阵营，看你有多常投赞成。'},
  change:{name:'换人改票',label:'换人改票',verb:'改票',help:'同轮相邻提案只换一人，对方新上车时，你改了几次票？'}
 }
 function index(data,resolve){
  const games=new Map(),played=new Map(),rows=[]
  const players=new Map(data.players.filter(p=>!p.merged_into&&!p.archived).map(p=>[p.player_id,p]))
  for(const g of data.games)if(g.status==='completed'&&!g.simulation)
   games.set(g.game_id,{id:g.game_id,seats:[],records:[],counts:{}})
  for(const r of data.game_players){
   const game=games.get(r.game_id)
   if(!game)continue
   const id=resolve(r.player_id)
   game.seats.push({...r,id})
   played.set(id,(played.get(id)||0)+1)
  }
  for(const game of games.values())game.seats.sort((a,b)=>a.seat-b.seat)
  for(const e of data.game_events){
   const game=games.get(e.game_id)
   if(!game||e.type!=='proposal')continue
   const seats=game.seats,order=game.records.length+1,num=game.counts[e.round]=(game.counts[e.round]||0)+1
   const team=(e.team||[]).filter(Boolean),on=new Set(team)
   const expected=[[2,3,2,3,3],[2,3,4,3,4],[2,3,3,4,4],[3,4,4,5,5]][Math.min(seats.length-5,3)]?.[e.round-1]
   const valid=num<5&&on.size===expected&&on.size===team.length&&team.length===e.team.length&&
    seats.some(s=>s.player_id===e.leader)&&team.every(id=>seats.some(s=>s.player_id===id))&&
    seats.every(s=>typeof e.votes?.[s.player_id]==='boolean')
   const people=seats.map(s=>({...s,yes:e.votes?.[s.player_id],on:on.has(s.player_id),leader:s.player_id===e.leader,side:e.sides?.[s.player_id]}))
   const riders=valid?team.map(id=>people.find(p=>p.player_id===id)):[]
   const opp=riders.filter(p=>p.side==='邪恶')
   const yes=people.filter(p=>p.yes).length
   const rec={game,order,num,r:e.round,people,yes,valid,accepted:e.accepted,riders,
    single:opp.length===1&&riders.every(p=>p.side==='邪恶'||p.side==='正义')?opp[0].id:null}
   const prev=game.records.at(-1)
   game.records.push(rec)
   if(!valid)continue
   if(prev?.valid&&prev.r===rec.r&&prev.riders.length===riders.length){
    const added=riders.filter(p=>!prev.riders.some(x=>x.id===p.id))
    if(added.length===1)rec.swap={added:added[0],removed:prev.riders.find(p=>!on.has(p.player_id)),prev}
   }
   rows.push(rec)
  }
  const roster=[...players.values()].sort((a,b)=>(played.get(b.player_id)||0)-(played.get(a.player_id)||0)||a.name.localeCompare(b.name,'zh-CN'))
  return {games,played,rows,players,roster}
 }
 function pairs(data,filter){
  const result=new Map(),{mode,size,round,seat,ordinary}=filter
  const swap=mode==='change'
  for(const rec of data.rows){
   const {people,yes,riders}=rec
   if((size&&people.length!==size)||(round&&rec.r!==round))continue
   const targets=swap?(rec.swap?[rec.swap.added]:[]):mode==='trust'?riders:riders.filter(p=>p.id===rec.single)
   if(!targets.length)continue
   const before=p=>rec.swap.prev.people[p.seat-1]
   const allowed=p=>p.side==='正义'&&!p.leader&&(!ordinary||p.role!=='梅林')&&
    (!seat||(seat===1)===p.on)&&(!swap||(!before(p).leader&&before(p).on===p.on))
   const voters=people.filter(allowed)
   const hit=p=>swap?p.yes!==before(p).yes:mode==='stop'?!p.yes:p.yes
   for(const voter of voters)for(const target of targets){
    if(voter.id===target.id||!data.players.has(voter.id)||!data.players.has(target.id))continue
    const key=voter.id+'>'+target.id
    let pair=result.get(key)
    if(!pair){
     pair={a:voter.id,b:target.id,events:[],hits:0,pivots:0,other:0,total:0,games:new Set()}
     result.set(key,pair)
    }
    const peers=voters.filter(p=>p.id!==voter.id&&p.id!==target.id&&p.on===voter.on)
    const flipped=yes+(voter.yes?-1:1)
    const pivot=rec.accepted===(yes*2>people.length)&&rec.accepted!==(flipped*2>people.length)
    const event={rec,voter,target,hit:hit(voter),pivot,flipped,peers,others:peers.filter(hit).length}
    pair.events.push(event)
    pair.games.add(rec.game.id)
    pair.hits+=Number(event.hit)
    pair.pivots+=Number(pivot)
    pair.other+=event.others
    pair.total+=peers.length
   }
  }
  for(const p of result.values()){
   p.n=p.events.length;p.rate=p.hits/p.n
   p.baseline=p.total?p.other/p.total:null
  }
  return [...result.values()]
 }
 function compare(a,b){
  return Number(b.n>=3)-Number(a.n>=3)||b.rate-a.rate||b.n-a.n
 }
 return {index,pairs,lenses,compare}
})()
