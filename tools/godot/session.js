// A command boundary for the Godot game. Only the packaged script is evaluated.
// Saves and UI messages are serialized data. Practice has an independent journal.
const respond = (() => {
  const F = Fleet
  const developer = typeof NIGHT_DEVELOPER !== 'undefined' && NIGHT_DEVELOPER === true
  let g, journal, last, prefs, practice
  const meta = Object.fromEntries('relics quality hands ships ports modes suitsCN foils tempers marks scrolls builds licenses rigging events costs qualities'.split(' ').map(k=>[k,F[k]]))
  const actions = new Set('play discard shift navigate useScroll buy sell store polish license refitShip next supply yard encounter reroll lockGear'.split(' '))
  const formatHand = p => p && {...p,total:F.fmt(p.points),steps:p.steps.map(s=>({...s,left:F.fmt(s.a),right:F.fmt(s.b)}))}
  function init(raw,trial){
    let save
    try {save=JSON.parse(raw)} catch {}
    practice=trial===true?'high':trial||false
    if(practice)save=null
    g=save?.g?.v===1 && /^[A-Z0-9]{1,12}$/.test(save.g.seed) ? F.upgrade(save.g) : F.start('LUNA10')
    const defaultGuide = !(save?.log?.furthest >= 3)
    prefs={best:0,sort:'rank',sound:true,fast:false,calm:false,water:true,guide:defaultGuide,...save?.prefs}
    last=save?.last || null
    if(practice==='high'){
      Object.assign(g,{leg:45,goal:F.target(g,45),maxLeg:45,rig:3,wave:3,trips:9,items:['twins','glass','coinflip','sharkfin','owl'],coins:0,tide:6,breeze:1})
      g.levels[6]=6
      for(const id of [3,16,29,11,24])g.deck[id].foil=id===24?2:3
    }
    if(practice==='long'){
      g.items=['sovereign','chorus','siren','ice','lantern','relay']
      g.licenses=[0,1];g.finish.sovereign=3;g.hand=[0,1,2,3,4,5,6,7,8,9];g.stack=g.deck.map(c=>c.id).slice(10)
      for(const id of g.hand.slice(1))Object.assign(g.deck[id],{r:13,s:1,temper:1,mark:1,foil:4})
    }
    journal=createJournal(save?.log,prefs,g)
  }
  const clone = value => JSON.parse(JSON.stringify(value))
  function exchange(slot, index, expectedKey, expectedOld) {
    const it=g.stock[slot]
    const old=g.items[index]
    if(g.status!=='store'||!Number.isInteger(slot)||!Number.isInteger(index)||it?.type!=='relic'||
      !old||it.k!==expectedKey||old!==expectedOld||g.items.includes(it.k)||g.items.length<F.capacity(g))return null
    const draft=clone(g)
    if(!F.sell(draft,index)||!F.buy(draft,slot))return null
    return draft
  }
  function yardPreview(args) {
    const [type,id,value]=args
    if(type!=='offer'&&!Object.hasOwn(F.costs,type))return {error:'未知改造'}
    const before=type==='rescue'?F.rescue(g)[id]:g.deck[id]
    const draft=clone(g)
    if(type==='offer'){
      if(!Number.isInteger(value)||draft.stock[value]?.type!=='foil'||!Number.isInteger(id)||!F.buy(draft,value,id))
        return {error:'请检查金币、加成和所选的牌'}
    }else if(!F.yard(draft,type,id,value))return {error:'条件不足，请检查金币、牌库与改造次数'}
    const suits=deck=>F.suits.map((_,i)=>deck.filter(c=>c.s===i).length)
    return {yard:{before,after:type==='remove'?null:type==='rescue'||type==='copy'?draft.deck.at(-1):draft.deck[id],
      coins:draft.coins,fee:g.coins-draft.coins,suitsBefore:suits(g.deck),suitsAfter:suits(draft.deck),
      remaining:F.repairs(draft)-draft.repairs}}
  }
  function handle({op,args:a=[]}){
    let hand,err,unlocked=[]
    if(op==='init'){
      if(a[1]&&(!developer||![true,'high','long','single'].includes(a[1])))return {error:'计分演示仅在开发者版可用'}
      init(...a)
    }else if(op==='tryGear'){
      if(!developer||practice||typeof a[1]!=='boolean'||!F.tryGear(g,a[0],a[1]))return {error:'无法试装，请检查版本、船具与空位'}
    }else if(op==='devDeck'){
      if(!developer||practice||!F.devDeck(g,...a))return {error:'无法调整牌组，请检查版本与牌库'}
    }
    else if(op==='peek'){
      const preview=formatHand(F.preview(g,...a))
      return {preview,remaining:preview&&F.fmt(Math.max(0,g.goal-g.score-preview.points)),discard:F.discardError(g,a[0])}
    }
    else if(op==='exchangePreview'){
      const it=g.stock[a[0]]
      if(g.status!=='store'||it?.type!=='relic')return {error:'船具已不在售'}
      return {exchange:g.items.map((old,i)=>{
        const draft=exchange(a[0],i,it.k,old)
        return {old,sale:F.resale(g,old),finish:g.finish[old]||0,
          balance:g.coins+F.resale(g,old)-it.price,tide:draft?.tide,ok:!!draft}
      })}
    }else if(op==='exchange'){
      const draft=exchange(...a)
      if(!draft)return {error:'货架、船具或余额已有变化，请重新比较'}
      g=draft
    }else if(op==='yardPreview')return yardPreview(a)
    else if(op==='new'){
      if(!/^[A-Z0-9]{1,12}$/.test(a[0])||!F.ships[a[1]]||!F.modes[a[2]]||F.ships[a[1]][2]>journal.log.furthest||practice)return {error:'请检查种子与船只'}
      journal.update(g,null,false,true)
      g=F.start(...a);last=null
    }else if(op==='pref'){
      if(!['sort','sound','fast','calm','water','guide'].includes(a[0]))return {error:'未知设置'}
      prefs[a[0]]=a[1]
    }else if(actions.has(op)){
      const result=F[op](g,...a)
      if(!result) return {error:op==='discard'?F.discardError(g,a[0]):op==='play'?F.preview(g,...a)?.err||'请选 1～5 张牌':'条件不足，请检查金币、空位或可用次数'}
      if(op==='play'){hand=result;last=formatHand(result)}
    }else return {error:'未知操作'}
    if(!practice)unlocked=journal.update(g,hand,!!a[1]).unlocked
    const {log}=journal,p=F.port(g),port=i=>F.ports[i]||'无尽海 '+(i-7)
    const shop=g.status==='store'?{
      stockGroups:Object.fromEntries(['relic','foil','lesson'].map(type=>[type,g.stock.flatMap((item,i)=>item?.type===type?[i]:[])])),
      refresh:F.refreshCost(g),locked:g.stock.filter(it=>it?.locked).length,event:F.eventId(g),rescue:F.rescue(g),gifts:F.gifts(g),repairs:F.repairs(g),
      yardCosts:Object.fromEntries(Object.keys(F.costs).map(k=>[k,F.yardCost(g,k)])),
      nextStorm:(()=>{const leg=g.leg+(g.leg%3===0?2:1);return F.stormRule(g.weather[Math.floor(leg/3)%g.weather.length],leg)||[]})(),
      routes:['safe','risk','skip'].map(r=>F.fmt(F.target(g,g.leg+(r==='skip'?2:1),r)))
    }:{}
    return {g,developer,meta:op==='init'?meta:undefined,prefs,log,last,practice,unlocked,shop,
      badges:journal.badges.map(([name,desc,goal])=>[name,desc,log.badges.includes(name)]),
      bases:F.hands.map((_,i)=>[F.base(g,i),F.base(g,i,1)]),
      port:port(p),score:F.fmt(g.score),goal:F.fmt(g.goal),cap:F.cap(g),slots:F.capacity(g),resale:g.items.map(k=>F.resale(g,k)),
      hazard:F.stormRule(g.hazard,g.leg)||[],map:F.ports.map((name,i)=>[name,[0,1,2].map(j=>F.fmt(F.target(g,i*3+j))).join('  /  '),F.stormRule(g.weather[i],i*3+2)[1]]),
      save:practice?null:JSON.stringify({g,prefs,log,last})}
  }
  return line=>{
    try {return JSON.stringify(handle(JSON.parse(line)))}
    catch(e){return JSON.stringify({error:String(e)})}
  }
})()
