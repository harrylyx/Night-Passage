'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../rules/fleet.js');
function port(){
 const g=F.start('LUNA10');
 F.play(g,g.hand.filter(i=>[5,13].includes(g.deck[i].r)));F.store(g);return g;
}
test('vintage saves keep their cards and levels',()=>{
 const g=port();g.levels.pop();g.stock.length=6;
 delete g.ship;delete g.edits;delete g.mode;
 const fixed=F.upgrade(JSON.parse(JSON.stringify(g)));
 assert.equal(fixed.levels.length,12);assert.equal(fixed.ship,0);assert.ok(F.next(fixed));assert.equal(fixed.goal,450);
});
test('all ship modifiers, challenges and 120 unique instruments',()=>{
 assert.equal(new Set(Object.values(F.relics).map(x=>x[0])).size,120);
 assert.equal(F.start('A',1).coins,11);assert.equal(F.start('A',1).throws,2);
 const pirate=port();pirate.ship=2;pirate.leg=2;assert.ok(F.supply(pirate,'bonus',0));assert.ok(!F.supply(pirate,'bonus',0));
 assert.equal(F.start('A',3).deck.length,40);assert.equal(F.start('A',4).goal,375);
 const gold=F.start('A',5);gold.coins=30;assert.equal(F.earnings(gold).interest,0);assert.equal(F.price(gold,4),3);
 const hard=F.start('D20261217',0,2,true);
 assert.equal(hard.goal,375);assert.equal(hard.throws,2);
 assert.equal(hard.weather.slice(0,8).filter(k=>!F.hazards.some(h=>h[0]===k)).length,4);
 assert.deepEqual(hard,F.start(hard.seed,0,2,true));
});
test('yard persists real duplicate cards and respects limits',()=>{
 const g=port();g.coins=100;
 assert.ok(F.yard(g,'enchant',12,3));assert.ok(F.yard(g,'copy',12));
 assert.equal(g.deck.length,53);assert.equal(g.deck.at(-1).foil,3);assert.equal(g.coins,91);
 assert.ok(!F.yard(g,'copy',12));assert.ok(F.next(g));assert.equal(g.repairs,0);
 assert.equal(new Set(g.stack.concat(g.hand)).size,53);
 assert.equal(F.pattern(g.deck.filter(c=>c.r===14)).h,9);
 g.status='store';assert.ok(!F.yard(g,'rank',0,15));assert.ok(F.yard(g,'rank',0,14));assert.ok(F.yard(g,'dye',0,3));
 g.repairs=0;assert.ok(F.yard(g,'remove',1));assert.ok(g.deck.every((c,i)=>c.id===i));assert.ok(F.yard(g,'rescue',1));assert.equal(g.deck.at(-1).foil,2);
 g.deck.length=24;g.repairs=0;assert.equal(F.yard(g,'remove',1),false);
});
test('no double purchases, no invalid negative balance or stale offer',()=>{
 const g=port();assert.ok(F.supply(g,'cache',0));assert.equal(g.items.length,1);assert.equal(g.coins,4);
 assert.ok(!F.supply(g,'cache',0));assert.ok(F.supply(g,'lesson',7));assert.equal(g.broke,1);
 assert.ok(!F.supply(g,'lesson',7));assert.ok(!F.yard(g,'copy',12));assert.equal(g.coins,0);
});
test('events, risk, safe and skip routes',()=>{
 const seen=new Set();
 for(let i=0;i<100;i++){
  const g=port();g.seed='E'+i;g.items=['light'];const id=F.eventId(g);seen.add(id);
  assert.ok(F.encounter(g,0));assert.ok(!F.encounter(g,0));
  if(id===0)assert.notEqual(g.items[0],'light');
  if(id===3)assert.equal(g.coins,8);
  if(id===4)assert.equal(g.levels[6],2);
  F.next(g,'risk');assert.equal(g.goal,630);assert.equal(F.earnings(g).bounty,7);
  if(id===1)assert.equal(g.plays,3);
  if(id===2)assert.equal(g.breeze,0);
  if(id===4)assert.equal(g.throws,0);
 }
 assert.equal(seen.size,5);
 const g=port();assert.ok(F.next(g,'skip'));assert.equal(g.leg,2);assert.ok(g.hazard);
 assert.equal(g.tide,5);assert.equal(g.coins,14);g.status='store';assert.ok(!F.next(g,'skip'));
});
test('discarded ghost card, foil, echo and tide chain resolve only once',()=>{
 const g=F.start('LUNA10');
 g.breeze=1;g.items=['phantom','twins','echo','surge','chain'];
 g.deck[16].foil=2;F.discard(g,[16]);
 const p=F.preview(g,[3]);assert.equal(p.gain,1);
 assert.equal(p.steps.filter(x=>x.name.includes('鎏金')).length,4);
 assert.equal(p.steps.at(-1).name,'锁链');assert.equal(g.tide,0);
 assert.deepEqual(F.play(g,[3]),p);assert.equal(g.tide,1);assert.equal(g.maxChain,4);
});
test('held cards, expanded tide, extra storms and seeded mirror',()=>{
 const g=F.start('LUNA10');
 g.items=['siren','heart','foam','dice','mirage'];g.breeze=1;g.tide=10;
 const before=JSON.stringify(g);const p=F.preview(g,[16]);
 assert.ok(p.steps.some(s=>s.name==='海妖之歌'));assert.equal(p.gain,2);
 assert.ok(p.steps.some(s=>s.name.startsWith('蜃楼')));
 assert.deepEqual(F.preview(g,[16]),p);assert.equal(JSON.stringify(g),before);
 g.hazard='silence';assert.ok(!F.play(g,[16],true));g.hazard='lock';g.history=[{h:0}];assert.ok(!F.play(g,[16]));
 g.hazard='rust';g.deck[16].foil=1;assert.ok(!F.preview(g,[16]).steps.some(s=>s.name==='镀银'));
 g.hazard='tax';g.coins=50;assert.equal(F.play(g,[16]).steps.at(-1).b,Math.max(1,p.b/2));assert.equal(g.tide,12);
});
test('preview every relic, deck size and storm without consuming random state',()=>{
 for(const [i,k] of Object.keys(F.relics).entries()){
  const g=F.start('TEST'+i,i%6,i%3);g.items=[k];g.hazard=F.storms[i%F.storms.length][0];
  const before=JSON.stringify(g);const p=F.preview(g,g.hand.slice(0,4));
  assert.ok(Number.isFinite(p.points)&&p.points>0,k);assert.equal(before,JSON.stringify(g));
 }
});

test('harpoon opens four-card straights even under headwind',()=>{
 const g=F.start('SEA2');g.hand=[12,0,1,2];g.hazard='headwind';
 assert.equal(F.preview(g,g.hand).h,0);g.items=['harpoon'];assert.equal(F.preview(g,g.hand).h,4);
 assert.equal(F.preview(g,g.hand).steps.at(-1).name,'捕鲸叉');
});
test('a depleted deck can never strand the player in a storm',()=>{
 const g=F.start('SEA0');g.stack=[];g.hazard='tempest';g.hand=[0,1,2,3];
 assert.ok(F.discard(g,[3]));assert.equal(g.status,'lost');
 const h=F.start('SEA1');h.stack=[];h.hand=[0,2];h.hazard='fog';
 assert.ok(F.play(h,[2]));assert.equal(h.status,'lost');
});
test('eight distinct plans can clear all storms with public moves',()=>{
 const {run,plans}=require('./routes.cjs');
 for(const [i,seed] of [0,1,1,2,0,0,2,3].entries()){
  const g=run(plans[i],'SEA'+seed);
  assert.equal(g.status,'victory',plans[i][0]);assert.equal(g.history.length,24);
  assert.ok(g.history.slice(-12).filter(x=>x.h===plans[i][1]).length>=6,plans[i][0]);
 }
});
test('new inscriptions work in hand, on discard and as permanent growth',()=>{
 const g=F.start('LUNA10');g.deck[3].foil=4;g.deck[16].foil=5;
 assert.equal(F.preview(g,[16]).b,1.25);
 assert.ok(F.discard(g,[16]));assert.equal(g.tide,1);
 g.deck[3].foil=6;g.items=['echo'];
 assert.equal(F.preview(g,[3]).b,9);assert.equal(g.deck[3].spark,undefined);
 F.play(g,[3]);assert.equal(g.deck[3].spark,1);
 g.status='store';g.coins=10;assert.ok(F.yard(g,'copy',3));assert.equal(g.deck[52].spark,1);
 assert.ok(F.yard(g,'enchant',3,4));assert.equal(g.deck[3].spark,undefined);
});

test('advanced lessons help the transition and pair chip growth slows after level eight',()=>{
 const g=F.start('LUNA10'),ids=[3,16];g.levels[7]=2;
 assert.equal(F.preview(g,ids).points,32*3);
 g.levels[7]=12;assert.equal(F.preview(g,ids).points,68*6);
 g.levels[1]=8;assert.deepEqual(F.base(g,1),[115,9]);assert.deepEqual(F.base(g,1,1),[123,10]);
 g.levels[1]++;assert.deepEqual(F.base(g,1),[123,10]);
});
test('wave builds once per hand, persists through port, stacks with tide and cannot double fire',()=>{
 const g=F.start('LUNA10');g.wave=2;
 const ids=g.hand.filter(i=>[5,13].includes(g.deck[i].r));
 const p=F.preview(g,ids);assert.ok(p.buildWave);assert.equal(g.wave,2);
 F.play(g,ids);assert.equal(g.wave,3);F.store(g);F.next(g);
 g.tide=3;const next=[g.hand[0]];
 const expected=F.preview({...g,wave:0},next).points;
 assert.equal(F.preview(g,next,true).points,4*expected);assert.equal(g.wave,3);
 assert.ok(F.play(g,next,true).crest);assert.equal(g.wave,0);
});
test('all five different sources trigger a volley and repeat hits count once',()=>{
 const g=F.start('LUNA10');g.items=['light','bell','anchor','pearl','chart'];
 const p=F.preview(g,[3]);assert.equal(p.chain,5);assert.equal(p.steps.at(-1).name,'五件齐鸣');
 assert.equal(p.points,(5+5+90+12)*(1+5+15)*2*2);
 g.items=['echo','twins'];g.deck[3].foil=1;
 assert.equal(F.preview(g,[3]).chain,2);
});
test('permanent upgrades, storm cannon, old saves, and the two-hand lock',()=>{
 const g=port();g.coins=66;assert.equal(F.refitShip(g),false);
 g.leg=2;delete g.wave;delete g.rig;
 const old=F.upgrade(g);assert.equal(old.rig,0);assert.equal(old.wave,0);
 for(let j=1;j<=3;j++){assert.ok(F.refitShip(old));assert.equal(old.rig,j)}
 assert.equal(old.coins,0);assert.equal(old.broke,1);assert.ok(!F.refitShip(old));
 F.next(old);old.wave=3;old.hazard='lock';old.history=[{h:0}];
 const [id]=old.hand;assert.ok(F.preview(old,[id]).err);
 old.history=[{h:1}];const burst=F.preview(old,[id]);
 assert.equal(burst.b,6);
 old.hazard='';old.wave=0;assert.equal(F.preview(old,[id]).b,1.5);
 old.hazard='lock';old.round=2;old.history=[{h:0}];assert.equal(F.preview(old,[id]).err,'');
 old.wave=0;assert.equal(F.preview(old,[id]).buildWave,true);
});
test('difficulty ramps and changing shop mix',()=>{
 const g=port();
 for(const [mode,first,last] of [[0,300,160000],[3,354,188800],[1,363,232000],[2,375,296000]]){
  g.mode=mode;assert.equal(F.target(g,0),first);assert.equal(F.target(g,23),last);
 }
 g.coins=1000;
 for(const [leg,na,ns] of [[0,2,2],[2,2,3],[5,2,3]]){
  g.leg=leg;F.reroll(g);
  const offers=g.stock.filter(x=>x.type==='relic').map(x=>x.k);
  assert.equal(new Set(offers).size,6);assert.equal(offers.filter(k=>F.arsenal[k]).length,na);
  assert.equal(offers.filter(k=>F.specials[k]).length,ns);
  const crate=F.gifts(g);
  assert.equal(new Set(crate).size,3);assert.ok(crate.some(k=>F.specials[k]));
 }
});
test('one dye per visit survives rerolls, workshop purchases and reloads, including old saves',()=>{
 for(const route of ['safe','skip','risk']){
  const old=port();old.coins=50;
  // Legacy games cannot identify the type of a completed repair.
  assert.ok(F.yard(old,'rank',0,14));assert.equal(old.dyes,undefined);
  const g=F.upgrade(JSON.parse(JSON.stringify(old)));
  assert.equal(F.yardCost(g,'dye'),2);
  assert.equal(F.yard(g,'dye',0,0),false);
  assert.equal(F.yard(g,'dye',0,4),false);
  assert.ok(F.yard(g,'dye',0,1));assert.equal(g.coins,45);
  assert.ok(F.license(g,2));assert.ok(F.reroll(g));
  const restored=F.upgrade(JSON.parse(JSON.stringify(g)));
  assert.equal(F.yardCost(restored,'dye'),null);
  const before=structuredClone(restored);
  assert.equal(F.yard(restored,'dye',1,1),false);assert.deepEqual(restored,before);
  assert.ok(F.yard(restored,'copy',0));assert.equal(restored.repairs,3);
  assert.equal(F.next(restored,'invalid'),false);assert.equal(restored.dyes,1);
  assert.ok(F.next(restored,route));assert.equal(restored.repairs,0);
  restored.status='won';assert.ok(F.store(restored));
  assert.ok(F.yard(restored,'dye',1,1));assert.equal(restored.deck[0].s,1);
 }
});
test('tide build still reaches the end with one successful dye per port at most',()=>{
 const {run,plans}=require('./routes.cjs');
 const g=run(plans[5],'SEA0',null,{onDepart(s){assert.ok((s.dyes||0)<=1)}});
 assert.equal(g.status,'victory');assert.equal(g.edits,20);
 assert.equal(g.history.length,24);assert.equal(g.score,552475);
});
