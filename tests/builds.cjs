'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),F=require('../rules/fleet');
const guideOffer=require('../sim/guide-offer.cjs')(F);
const fresh=(items=[],hand=[0,24,1,2,3,4,5,6])=>{
 const g=F.start('STACK');g.items=items;g.hand=hand;g.stack=g.deck.map(c=>c.id).filter(i=>!hand.includes(i));g.goal=1e80;return g;
};
const shop=()=>Object.assign(fresh(),{status:'store',last:0,coins:200});
test('benchmark can simulate each route with one paid offer per port',()=>{
 assert.equal(F.builds.length,32);
 assert.deepEqual(new Set(F.builds.flatMap(b=>b.keys)),new Set(Object.keys(F.relics)));
 for(const {keys} of F.builds){
  const g=shop();
  for(const k of keys){
   assert.ok(guideOffer(g,k),k);
   const before=structuredClone(g);
   assert.ok(!guideOffer(g,'anchor'));assert.deepEqual(g,before);
   F.next(g);g.status='store';
  }
  assert.equal(new Set(g.items).size,5);assert.ok(!guideOffer(g,'hook'));
 }
});
test('red steel king, held effects, stacking and copy cycles',()=>{
 const g=fresh(['sovereign','chorus']);Object.assign(g.deck[24],{temper:1,mark:1});
 const p=F.preview(g,[0]);assert.equal(p.b,1.5**6);assert.equal(p.chain,2);
 g.deck[24].r=12;assert.equal(F.preview(g,[0]).b,1.5**3);
 g.deck[24].r=13;g.items.unshift('relay');assert.equal(F.preview(g,[0]).b,1.5**9);
 F.shift(g,0,1);assert.equal(F.preview(g,[0]).b,1.5**8);
 g.items=['relay','beacon','sovereign'];assert.equal(F.resolve(g,0),null);assert.equal(F.preview(g,[0]).b,1.5**4);
 g.items=['ice','siren','chorus'];g.deck[24].foil=4;
 assert.ok(Math.abs(F.preview(g,[0]).b-(3.3*1.5)**3)<1e-8);
 g.hazard='rust';assert.ok(Math.abs(F.preview(g,[0]).b-(1.65*1.5)**3)<1e-8);
});
test('first face, played repeats, red mark and glass resolve independently',()=>{
 const g=fresh(['portrait','salute','ball']);Object.assign(g.deck[24],{temper:2,mark:1});
 const p=F.preview(g,[24]);assert.equal(p.a,55);assert.equal(p.b,2**5*2*1.5**4);
 assert.deepEqual(p.steps.filter(s=>s.source==='portrait').map(s=>s.add),['×2','×1.5','×1.5','×1.5','×1.5']);
 g.items=['portrait','salute','ball','masks'];assert.equal(F.preview(g,[0]).b,2*1.5**3);
});
test('wild and stone, two hidden hands and island runs',()=>{
 const same=[5,5,5,4,4].map(r=>({r,s:0}));assert.equal(F.pattern(same).h,10);
 same.forEach(c=>c.r=5);assert.equal(F.pattern(same).h,11);
 same[0].s=2;assert.equal(F.pattern(same).h,9);assert.equal(F.pattern(same,['dyehouse']).h,11);
 same[0].temper=4;assert.equal(F.pattern(same).h,11);
 const g=fresh(['harpoon','gap']);assert.equal(F.preview(g,[0,2,4,6]).h,4);
 g.deck[2].temper=5;const p=F.preview(g,[0,2,4,6]);assert.equal(p.h,0);assert.deepEqual(p.scoring,[2,6]);assert.equal(p.a,73);
 assert.equal(F.preview(g,[2]).a,65);
});
test('glass never breaks during preview, removal remaps cards, minimum deck size protected',()=>{
 let found=0;
 for(let i=0;i<70;i++){
  const g=fresh(['fracture','siphon']);g.seed='CRYSTAL'+i;g.deck[0].temper=2;
  const before=JSON.stringify(g),p=F.preview(g,[0]);assert.equal(before,JSON.stringify(g));
  assert.deepEqual(F.play(g,[0]),p);
  if(p.extras.broken.length){found++;assert.equal(g.deck.length,51);assert.equal(g.stats.broken,1);}
  assert.ok(g.deck.every((c,i)=>c.id===i));assert.ok(g.hand.every(id=>g.deck[id]));
  assert.equal(g.stats.absorbed,1);
 }
 assert.ok(found>0&&found<70);
 const g=fresh([], [0,1]);g.deck.length=24;g.deck[0].temper=2;
 for(let i=0;i<40;i++){g.seed='MIN'+i;assert.deepEqual(F.preview(g,[0]).extras.broken,[]);}
});
test('discard rewards, level growth, scroll storage and use',()=>{
 const g=fresh(['ashes','bounty'],[11,24,37,2,3,4,5,6]);
 for(const id of [11,24,37])g.deck[id].mark=4;
 F.discard(g,[11,24,37]);assert.equal(g.levels[3],2);assert.equal(g.coins,9);assert.equal(g.scrolls.length,2);
 F.discard(g,[2]);assert.equal(g.levels[0],1);
 for(let i=0;i<F.scrolls.length;i++){
  const s=fresh();s.scrolls=[i];const before=structuredClone(s);
  assert.ok(F.canUse(s,0,[0]));assert.deepEqual(s,before);
  assert.ok(F.useScroll(s,0,[0]));assert.ok(!F.useScroll(s,0,[0]));assert.equal(s.stats.used,1);
  if(i===6){assert.equal(F.play(s,[0]).b,3);assert.equal(s.pact,false);}
 }
});
test('held rewards only on win, once, and prior to refill',()=>{
 const g=fresh(['chorus']);Object.assign(g.deck[24],{mark:3,temper:6});g.deck[g.stack.at(-1)].mark=3;
 F.play(g,[0]);assert.equal(g.coins,4);assert.equal(g.levels[0],1);
 g.goal=1;F.play(g,[1]);assert.equal(g.coins,10+g.win.sum);assert.equal(g.levels[0],5);
 assert.equal(F.play(g,[2]),false);
});
test('first-hand clone retains all layers, cards grow once and resale resets',()=>{
 const g=fresh(['press','fisher','cask']);Object.assign(g.deck[0],{mark:1,foil:1,temper:7});g.goal=1;
 const p=F.play(g,[0]);assert.equal(p.a,5+2*(2+50+35));
 assert.deepEqual(g.deck[52],{...g.deck[0],id:52});assert.equal(g.deck[52].bonus,6);assert.ok(g.hand.includes(52));
 F.store(g);const n=g.coins;assert.equal(F.resale(g,'cask'),5);F.sell(g,2);assert.equal(g.coins,n+5);assert.equal(g.stats.age,0);
});
test('licenses and equipment finishes persist and have real costs',()=>{
 const g=shop();for(let i=0;i<F.licenses.length;i++){assert.ok(F.license(g,i));assert.ok(!F.license(g,i));}
 assert.equal(F.capacity(g),6);assert.equal(F.repairs(g),3);assert.equal(F.refreshCost(g),0);
 assert.ok(guideOffer(g,'light'));assert.ok(F.polish(g,'light',2));assert.ok(!F.polish(g,'light',2));
 F.next(g,'skip');assert.equal(g.hand.length,10);assert.equal(g.levels[0],2);assert.equal(g.scrolls.length,1);
 g.hazard='';g.goal=1;assert.equal(F.play(g,[g.hand[0]]).b,17*1.5);assert.equal(g.scrolls.length,2);
 F.store(g);F.sell(g,0);assert.equal(g.finish.light,undefined);
});
test('all routes, all enhancements and marks, deterministic save and replay',()=>{
 for(const [i,{keys}] of F.builds.entries()){
  const g=F.start('CHART'+i);g.items=keys;g.goal=1e80;
  for(const c of g.deck){c.temper=(c.id+i)%F.tempers.length;c.mark=c.id%5;c.foil=c.id%7;}
  for(let t=0;t<4;t++){
   const ids=g.hand.slice(0,t+1),before=JSON.stringify(g),p=F.preview(g,ids);
   assert.equal(before,JSON.stringify(g));assert.deepEqual(p,F.preview(F.upgrade(JSON.parse(before)),ids));
   assert.ok(Number.isFinite(p.points)&&p.points>0);assert.deepEqual(F.play(g,ids),p);
  }
 }
});
test('mirror guide gives both copies a valid target after moving relay to the left of light',()=>{
 const g=shop(),{keys}=F.builds.find(b=>b.keys.includes('mirage'));
 for(const key of keys){
  assert.ok(guideOffer(g,key));
  if(key==='relay')while(g.items.indexOf(key)>0)assert.ok(F.shift(g,g.items.indexOf(key),-1));
  F.next(g);
  assert.ok(F.preview(g,[g.hand[0]]).chain>0);
  for(const k of ['relay','beacon'])if(g.items.includes(k))assert.equal(F.resolve(g,g.items.indexOf(k)),'light');
  g.status='store';
 }
 assert.equal(g.items.at(-1),'chain');
});
test('steady caps stored charges, including old saves, and drops immediately on discard',()=>{
 const g=fresh(['steady']);
 g.stats.steady=7;
 assert.equal(F.play(g,[0]).b,15);
 assert.equal(F.play(g,[1]).b,17);
 assert.equal(g.stats.steady,8);
 g.stats.steady=70;
 const saved=F.upgrade(JSON.parse(JSON.stringify(g)));
 assert.equal(saved.stats.steady,8);
 assert.ok(F.discard(saved,[2,3]));
 assert.equal(F.preview(saved,[4]).b,15);
 saved.stats.steady=0;
 assert.ok(F.discard(saved,[5]));
 assert.equal(F.steadyBonus(saved),0);
});
test('reef doubles once for played rocks only, including when retriggered',()=>{
 const g=fresh(['reef']);
 g.deck[0].temper=g.deck[1].temper=5;
 g.deck[0].mark=1;
 assert.equal(F.preview(g,[2]).points,5+4+64);
 const p=F.preview(g,[0,1,2]);
 assert.equal(p.points,(5+4+64+3*60)*2);
 assert.equal(p.chain,1);
 g.items.push('phantom');
 assert.ok(F.discard(g,[0]));
 assert.equal(F.preview(g,[2]).b,1);
});
test('scale shares at most 400 per side after boosts and before storm penalties',()=>{
 const g=fresh(['scale']);
 assert.equal(F.preview(g,[0]).points,16);
 g.deck[0].bonus=600;
 let p=F.preview(g,[0]);
 assert.deepEqual([p.a,p.b],[407.5,200.5]);
 g.items=['portrait','relay','salute','beacon','scale'];
 g.tide=3;g.hazard='whale';
 const before=JSON.stringify(g);
 p=F.preview(g,[24],true);
 assert.equal(JSON.stringify(g),before);
 const [boost,scale,storm]=p.steps.slice(-3);
 assert.ok(boost.b>400);assert.equal(boost.name,'乘风');
 assert.equal(scale.a,(boost.a+400)/2);
 assert.equal(scale.a+scale.b,boost.a+boost.b);
 assert.equal(storm.b,scale.b/2);
 assert.deepEqual(F.play(g,[24],true),p);
});
test('release guide has no purchase API and the seeded shelf covers all 120 items',()=>{
 assert.equal(F.commission,undefined);
 assert.equal(F.tryGear,undefined);
 const seen=new Set();
 for(let i=0;i<1000;i++){
  const g=F.start('SPECIAL'+i,i%6);
  Object.assign(g,{last:1,status:'won',coins:50,leg:i%24});
  if(i%2===0)g.deck.forEach(c=>c.foil=1);
  const replay=structuredClone(g);
  assert.ok(F.store(g));assert.ok(F.store(replay));assert.deepEqual(g.stock,replay.stock);
  const index=g.stock.length-1,{k,price}=g.stock[index];
  for(const it of g.stock)if(it.type==='relic')seen.add(it.k);
  assert.ok(F.specials[k]);assert.equal(price,F.price(g,F.relics[k][1]));
  g.coins=price-1;assert.ok(!F.buy(g,index));assert.deepEqual(g.items,[]);
  g.coins=price;assert.ok(F.buy(g,index));assert.equal(g.coins,0);
  assert.ok(!F.buy(g,index));assert.deepEqual(g.items,[k]);
  g.coins=100;assert.ok(F.reroll(g));assert.notEqual(g.stock.at(-1).k,k);
 }
 assert.deepEqual(seen,new Set(Object.keys(F.relics)));
 const old=shop();old.ordered=true;old.items=['sovereign'];
 const migrated=F.upgrade(old);
 assert.deepEqual(migrated.items,['sovereign']);assert.equal(migrated.ordered,undefined);
});
