'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const F = require('../rules/fleet')
const withTrials = require('../rules/developer.cjs')
const pilot = require('./pilot.cjs')
const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8')
const source=read('godot/rules.txt')
const devSource=read('godot/rules-dev.txt')
function session(developer=false){
  const reply = new Function((developer?devSource:source)+'\nreturn respond')()
  return (op,...args)=>JSON.parse(reply(JSON.stringify({op,args})))
}
test('packaged Godot rules track the original rules, journal and session',()=>{
  assert.equal(source,['rules/fleet.js','rules/journal.js','tools/godot/session.js'].map(read).join('\n'))
  assert.equal(devSource,"const NIGHT_DEVELOPER = true;\n"+[withTrials(read('rules/fleet.js')),read('rules/journal.js'),read('tools/godot/session.js')].join('\n'))
  const meta = session()('init','',false).meta
  assert.deepEqual(meta.quality,F.quality)
  assert.deepEqual(meta.qualities,F.qualities)
  assert.deepEqual(Object.keys(meta.relics),Object.keys(F.relics))
})
test('a complete 24 stage campaign with a save and restore at every port',()=>{
  let send=session(),r=send('init','',false)
  const {actions,g}=pilot('LUNA10')
  for(const [op,...args] of actions){
    const expected=op==='play'?send('peek',...args).preview:null
    r=send(op,...args)
    assert.ok(!r.error,r.error)
    if(expected)assert.deepEqual(r.last,expected)
    if(op==='store'){
      send=session()
      const restored=send('init',r.save,false)
      assert.deepEqual(restored.g,r.g)
      assert.deepEqual(restored.last,r.last)
    }
  }
  assert.equal(r.g.status,'victory')
  assert.deepEqual(r.g,JSON.parse(JSON.stringify(g)))
  assert.equal(r.log.furthest,24)
  assert.equal(send('store').g.status,'store')
  assert.equal(send('next','safe').g.leg,24)
})
test('developer demonstrations do not save or change voyage records',()=>{
  const send=session(true)
  send('init','',false)
  const actual=send('discard',[34,31,21])
  const trial=send('init','',true)
  assert.equal(trial.save,null)
  const ids=[3,16,29,11,24]
  assert.equal(send('discard',[34,31,21]).save,null)
  assert.equal(send('peek',ids,false).preview.points,21666978)
  const win=send('play',ids,true)
  assert.equal(win.last.total,'43,333,956')
  assert.equal(win.save,null)
  assert.deepEqual(win.log.badges,[])
  const resumed=send('init',actual.save,false)
  assert.deepEqual(resumed.g,actual.g)
  assert.deepEqual(resumed.log,actual.log)
})
test('invalid selections and shop commands cannot consume a turn',()=>{
  const send=session()
  send('init','',false)
  assert.ok(send('play',[3,3],false).error)
  assert.ok(send('buy',0).error)
  const r=send('play',[3,16,29,11,24],false)
  assert.equal(r.g.plays,3)
  assert.equal(r.g.coins,10)
})

test('Godot exchange preview is read-only and the commit matches web sell then buy',()=>{
  const actual=F.start('LUNA10')
  assert.ok(F.play(actual,[3,16,29,11,24]))
  assert.ok(F.store(actual))
  // Fill the hold with real gear, preserving a valid eligible shop offer.
  const slot=actual.stock.findIndex(it=>it?.type==='relic')
  const offer=actual.stock[slot]
  actual.items=Object.keys(F.relics).filter(k=>k!==offer.k).slice(0,F.capacity(actual))
  const old=actual.items[0]
  actual.finish[old]=1
  actual.coins=30
  const send=session()
  const before=send('init',JSON.stringify({g:actual}),false)
  const compare=send('exchangePreview',slot)
  assert.equal(compare.save,undefined)
  assert.equal(compare.exchange[0].old,old)
  assert.equal(compare.exchange[0].finish,1)
  assert.ok(compare.exchange[0].ok)
  assert.ok(send('exchange',slot,0,'invalid',old).error)
  assert.ok(send('exchange',slot,0,offer.k,'invalid').error)
  const expected=JSON.parse(JSON.stringify(before.g))
  assert.ok(F.sell(expected,0))
  assert.ok(F.buy(expected,slot))
  const commit=send('exchange',slot,0,offer.k,old)
  assert.deepEqual(commit.g,expected)
  assert.equal(commit.g.items.at(-1),offer.k)
  assert.equal(commit.g.finish[old],undefined)
  assert.equal(commit.g.coins,compare.exchange[0].balance)
  assert.ok(send('exchange',slot,0,offer.k,old).error)
})

test('Godot yard preview preserves state, shows dye deltas and uses the web rules',()=>{
  const send=session()
  send('init','',false)
  assert.equal(send('play',[3,16,29,11,24],false).last.total,'300')
  const before=send('store')
  const card=before.g.deck[3]
  const newSuit=(card.s+1)%4
  const check=send('yardPreview','dye',3,newSuit)
  assert.equal(check.save,undefined)
  assert.equal(check.yard.coins,before.g.coins-2)
  assert.equal(check.yard.suitsAfter[card.s],check.yard.suitsBefore[card.s]-1)
  assert.equal(check.yard.suitsAfter[newSuit],check.yard.suitsBefore[newSuit]+1)
  assert.equal(check.yard.remaining,before.shop.repairs-1)
  const expected=JSON.parse(JSON.stringify(before.g))
  assert.ok(F.yard(expected,'dye',3,newSuit))
  const changed=send('yard','dye',3,newSuit)
  assert.deepEqual(changed.g,expected)
  assert.equal(changed.shop.yardCosts.dye,null)
  assert.ok(send('yardPreview','dye',3,card.s).error)
})


test('formal commands reject any developer fixture and free gear operation',()=>{
  const send=session();
  const start=send('init','',false)
  assert.equal(start.developer,false)
  assert.ok(send('init','','high').error)
  assert.ok(send('init','','long').error)
  assert.ok(send('tryGear','hook',true).error)
  assert.deepEqual(send('peek',[16],false).preview,FmtOriginal(start.g,[16]))
})

function FmtOriginal(g,ids){
  const p=F.preview(g,ids)
  return {...p,total:F.fmt(p.points),steps:p.steps.map(s=>({...s,left:F.fmt(s.a),right:F.fmt(s.b)}))}
}

test('developer try-on matches original developer ownership, cost, capacity and no sell count',()=>{
  const devFleet=new Function(devSource+'\nreturn Fleet')()
  const send=session(true)
  const start=send('init','',false)
  assert.equal(start.developer,true)
  const g=JSON.parse(JSON.stringify(start.g))
  const keys=Object.keys(devFleet.relics).slice(0,6)
  for(const k of keys.slice(0,5)){
    assert.ok(devFleet.tryGear(g,k,true))
    const result=send('tryGear',k,true)
    assert.deepEqual(result.g,g)
    assert.equal(result.g.coins,start.g.coins)
  }
  assert.ok(send('tryGear',keys[5],true).error)
  assert.ok(send('tryGear',keys[0],true).error)
  assert.ok(send('tryGear',keys[0],'true').error)
  assert.ok(devFleet.tryGear(g,keys[0],false))
  assert.deepEqual(send('tryGear',keys[0],false).g,g)
  assert.equal(g.stats.sold,start.g.stats.sold)
  send('init','','single')
  assert.ok(send('tryGear','hook',true).error)
  assert.equal(send('play',[16],false).last.points,10)
  send('init','','long')
  const preview=send('peek',[0],false).preview
  assert.equal(preview.steps.length,166)
  const long=send('play',[0],false)
  assert.deepEqual(long.last,preview)
  assert.equal(long.save,null)
  assert.equal(long.log.badges.length,0)
})

test('shop categories are disjoint and preserve every valid stock slot',()=>{
  const send=session()
  send('init','',false)
  send('play',[3,16,29,11,24],false)
  const current=send('store')
  const groups=current.shop.stockGroups
  assert.deepEqual(Object.keys(groups).sort(),['foil','lesson','relic'])
  const expected=current.g.stock.flatMap((item,i)=>item?[i]:[])
  assert.deepEqual(Object.values(groups).flat().sort((a,b)=>a-b),expected)
  for(const [type,indices] of Object.entries(groups)){
    for(const i of indices)assert.equal(current.g.stock[i].type,type)
  }
  const i=groups.relic[0]
  const j=groups.lesson[0]
  const purchase=send('buy',i)
  assert.equal(purchase.g.stock[i],null)
  assert.ok(purchase.g.items.includes(current.g.stock[i].k))
  const h=current.g.stock[j].k
  const upgrade=send('buy',j)
  assert.equal(upgrade.g.levels[h],current.g.levels[h]+1)
  assert.equal(upgrade.g.stock[j],null)
})

test('gear locks are free and survive reroll, save, travel, and a different shelf layout',()=>{
  for(const developer of [false,true]){
    let send=session(developer)
    send('init','',false)
    send('play',[3,16,29,11,24],false)
    const port=send('store')
    const slots=port.shop.stockGroups.relic
    const lock=(i,on)=>send('lockGear',i,port.g.stock[i].k,on)
    for(const i of [port.shop.stockGroups.foil[0],port.shop.stockGroups.lesson[0]])assert.ok(lock(i,true).error)
    assert.ok(send('lockGear',0,'stale',true).error)
    assert.ok(send('lockGear',0,port.g.stock[0].k,1).error)
    let r
    for(const i of slots)r=lock(i,true)
    assert.equal(r.shop.locked,6)
    assert.ok(lock(0,true).error)
    assert.ok(send('reroll').error)
    assert.equal(lock(1,false).shop.locked,5)
    r=send('reroll')
    assert.equal(r.g.coins,port.g.coins-port.shop.refresh)
    assert.equal(r.g.stats.rerolls,1)
    const expected=slots.filter(i=>i!==1).map(i=>({...port.g.stock[i],locked:true}))
    const checkLocks=state=>{
      assert.deepEqual(state.g.stock.filter(it=>it?.locked),expected)
      assert.equal(new Set(state.g.stock.filter(it=>it?.type==='relic').map(it=>it.k)).size,6)
    }
    checkLocks(r)
    send=session(developer)
    checkLocks(send('init',r.save,false))
    const trip=send('next','skip')
    assert.ok(!trip.error)
    assert.ok(lock(0,false).error)
    send=session(developer)
    const restored=send('init',trip.save,false)
    assert.deepEqual(restored.g,trip.g)
    // At the next port another deep sea slot replaces a legacy one, with no card offer.
    const g=restored.g
    g.status='won'
    g.last=0
    g.coins=50
    g.deck.forEach(c=>c.foil=1)
    send('init',JSON.stringify({g}),false)
    const next=send('store')
    checkLocks(next)
    assert.equal(next.shop.stockGroups.foil.length,0)
    const bought=send('buy',0)
    assert.equal(bought.shop.locked,4)
    assert.equal(bought.g.coins,50-expected[0].price)
    assert.ok(lock(0,false).error)
    const again=send('reroll')
    assert.ok(!again.g.stock.some(it=>it?.k===expected[0].k))
    assert.equal(send('new','CLEAN',0,0,false).g.stock.length,0)
  }
})

test('locked offers clear when equipped elsewhere and never change the subsequent deal',()=>{
  const g=F.start('LUNA10')
  F.play(g,[3,16,29,11,24])
  F.store(g)
  const other=structuredClone(g)
  assert.ok(F.lockGear(g,0,g.stock[0].k,true))
  for(const game of [g,other]){
    F.reroll(game)
    F.next(game)
  }
  assert.deepEqual(g.hand,other.hand)
  assert.deepEqual(g.stack,other.stack)
  const send=session(true)
  g.status='won'
  g.last=0
  send('init',JSON.stringify({g}),false)
  const current=send('store')
  const key=current.g.stock[0].k
  const fitted=send('tryGear',key,true)
  assert.equal(fitted.shop.locked,0)
  assert.equal(fitted.g.stock[0],null)
})

test('single-card offer preview is free, even with no repairs left, and uses the real offer price',()=>{
  const g=F.start('LUNA10',5)
  g.status='won'
  g.last=0
  g.coins=10
  g.repairs=F.repairs(g)
  g.deck[1].foil=2
  const send=session()
  send('init',JSON.stringify({g}),false)
  const before=send('store')
  const slot=before.shop.stockGroups.foil[0]
  const offer=before.g.stock[slot]
  assert.ok(send('yardPreview','offer',1,slot).error)
  assert.ok(send('yardPreview','offer',0,0).error)
  assert.ok(send('yardPreview','enchant',0,offer.k).error)
  const preview=send('yardPreview','offer',0,slot)
  assert.equal(preview.save,undefined)
  assert.equal(preview.yard.before.foil,0)
  assert.equal(preview.yard.after.foil,offer.k)
  assert.equal(preview.yard.fee,offer.price)
  assert.equal(preview.yard.remaining,0)
  const result=send('buy',slot,0)
  assert.deepEqual(result.g.deck[0],preview.yard.after)
  assert.equal(result.g.coins,before.g.coins-offer.price)
  assert.equal(result.g.repairs,g.repairs)
  assert.equal(result.g.edits,0)
  assert.ok(send('buy',slot,2).error)
  assert.deepEqual(session()('init',result.save,false).g,result.g)
})

test('guide preference defaults by furthest leg and persists in saves',()=>{
  const fresh=session()('init','',false)
  assert.equal(fresh.prefs.guide,true)
  const off=session()
  off('init','',false)
  const savedOff=off('pref','guide',false)
  assert.equal(savedOff.prefs.guide,false)
  assert.equal(session()('init',savedOff.save,false).prefs.guide,false)
  const veteran=JSON.parse(savedOff.save)
  delete veteran.prefs.guide
  veteran.log.furthest=3
  assert.equal(session()('init',JSON.stringify(veteran),false).prefs.guide,false)
  const novice=JSON.parse(savedOff.save)
  delete novice.prefs.guide
  novice.log.furthest=2
  assert.equal(session()('init',JSON.stringify(novice),false).prefs.guide,true)
})

test('formal rejects devDeck while developer edits cards freely in play and store',()=>{
  const formal=session(false)
  formal('init','',false)
  assert.ok(formal('devDeck','rank',0,14).error)
  const dev=session(true)
  dev('init','',false)
  const p=dev('devDeck','suit',0,1)
  assert.equal(p.g.deck[0].s,1)
  assert.equal(dev('devDeck','batch_copy',0,4).g.deck.length,56)
  assert.equal(dev('devDeck','add',13,1).g.deck.length,57)
  assert.ok(dev('devDeck','hand',56).g.hand.includes(56))
})

test('exact error reasons for pirate encounter, yard deck limits, and reroll',()=>{
  // Pirate encounter (eventId === 3): find a seed/leg where eventId is 3.
  let seed='LUNA10',leg=0
  for(let l=0;l<40;l++){
    const probe=F.start(seed);probe.leg=l
    if(F.eventId(probe)===3){leg=l;break}
  }
  const gp=F.start(seed)
  gp.status='store';gp.leg=leg;gp.coins=10;gp.tide=F.cap(gp)
  const sp=session()
  sp('init',JSON.stringify({g:gp}),false)
  const fullTideErr=sp('encounter',0).error
  assert.ok(fullTideErr.includes('潮能已满'),fullTideErr)

  gp.tide=0;gp.coins=1
  sp('init',JSON.stringify({g:gp}),false)
  const lowGoldErr=sp('encounter',0).error
  assert.ok(lowGoldErr.includes('金币不足'),lowGoldErr)

  // Yard remove at 24-card floor and deckBefore/deckAfter preview.
  const gy=F.start('LUNA10')
  gy.status='store';gy.coins=50;gy.deck=gy.deck.slice(0,24)
  const sy=session()
  sy('init',JSON.stringify({g:gy}),false)
  const rmErr=sy('yardPreview','remove',0).error
  assert.ok(rmErr.includes('24 张'),rmErr)

  const gOk=F.start('LUNA10')
  gOk.status='store';gOk.coins=50
  sy('init',JSON.stringify({g:gOk}),false)
  const cp=sy('yardPreview','copy',0)
  assert.equal(cp.yard.deckBefore,52)
  assert.equal(cp.yard.deckAfter,53)

  const gMax=F.start('LUNA10')
  gMax.status='store';gMax.coins=50
  while(gMax.deck.length<80)gMax.deck.push({...gMax.deck[0],id:gMax.deck.length})
  sy('init',JSON.stringify({g:gMax}),false)
  const maxErr=sy('yardPreview','copy',0).error
  assert.ok(maxErr.includes('80 张'),maxErr)
})
