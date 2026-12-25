'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../rules/fleet'),pilot=require('./pilot.cjs');
const fresh=()=>F.start('LUNA10');
test('52 unique cards, reproducible deal, opening resources',()=>{
 const g=fresh();
 assert.deepEqual(g,fresh());assert.notDeepEqual(g.stack,F.start('LUNA11').stack);
 assert.deepEqual([new Set(g.hand.concat(g.stack)).size,g.hand.length,g.plays,g.throws,g.coins],[52,8,4,3,4]);
});
test('9 hands, A low, no wraparound, kicker filtering',()=>{
 const rows=[
  [[14,11,8],0,1],[[10,10,7],1,2],[[9,9,8,8,6],2,4],[[2,2,2,6],3,3],
  [[14,2,3,5,4],4,5],[[14,10,11,12,13],4,5],[[14,3,4,5,13],0,1],
  [[2,4,7,9,11],5,5,true],[[9,9,9,13,13],6,5],[[7,7,7,7,6],7,4],[[8,9,10,11,12],8,5,true]];
 for(const [r,h,n,flush] of rows){
  const p=F.pattern(r.map((r,i)=>({r,s:flush?1:i%4})));
  assert.equal(p.h,h);assert.equal(p.scoring.length,n);
 }
});
test('base and level increments',()=>{
 const g=fresh(),rules=[[5,1,10,1],[10,2,15,1],[20,2,20,1],[30,3,20,2],[30,4,30,3],[35,4,15,2],[40,4,25,2],[60,7,30,3],[100,8,40,4]];
 rules.forEach(([a,b,c,d],i)=>{
  assert.deepEqual(F.base(g,i),[a,b]);g.levels[i]=2;assert.deepEqual(F.base(g,i),[a+c,b+d]);
 });
});
test('first 24 goals, rewards and capped interest',()=>{
 const g=fresh(),goals=[300,800,2000,5000,11500,23000,45000,80000];
 for(let i=0;i<24;i++){
   assert.equal(g.goal,goals[Math.floor(i/3)]*[1,1.5,2][i%3]);
   assert.equal(F.earnings(g).pay,3+i%3);
   g.status='store';F.next(g);
 }
 for(const [coins,interest] of [[4,0],[5,1],[24,4],[25,5],[80,5]]){
  g.coins=coins;assert.equal(F.earnings(g).interest,interest);
 }
});
test('first turn 75×4, reward collected once, shop blocked until settlement',()=>{
 const g=fresh(),ids=g.hand.filter(id=>[13,5].includes(g.deck[id].r));
 assert.equal(F.store(g),false);assert.equal(F.play(g,[ids[0],ids[0]]),false);
 assert.equal(F.preview(g,ids).points,300);assert.equal(F.play(g,ids).points,300);
 assert.equal(g.status,'won');assert.equal(g.coins,10);assert.equal(g.tide,1);assert.equal(F.play(g,ids),false);
 assert.ok(F.store(g));assert.equal(F.store(g),false);
 assert.ok(F.buy(g,3));assert.equal(g.coins,7);assert.equal(F.buy(g,3),false);assert.equal(g.levels[6],2);
});
test('relic ordering, foil, tide energy',()=>{
 const g=fresh(),ids=[16,3];g.items=['light','pearl'];
 assert.equal(F.preview(g,ids).points,(10+10)*14);
 F.shift(g,0,1);assert.equal(F.preview(g,ids).points,(10+10)*9);
 g.tide=3;g.deck[3].foil=1;assert.equal(F.play(g,ids,true).points,70*9*2);assert.equal(g.tide,0);assert.equal(g.used,3);
});
test('discard & play guards, no duplicate cards, storm rule restrictions',()=>{
 const g=fresh();assert.equal(g.weather.length,14);assert.equal(new Set(g.weather).size,14);
 g.hazard='reef';assert.equal(F.play(g,[16]),false);
 g.hazard='headwind';assert.equal(F.play(g,g.hand.slice(0,5)),false);
 g.hazard='toll';g.coins=0;assert.equal(F.discard(g,[16]),false);
 g.hazard='frost';assert.equal(F.discard(g,g.hand.slice(0,3)),false);
 g.hazard='';for(let i=0;i<3;i++)assert.ok(F.discard(g,g.hand.slice(0,3)));
 assert.equal(F.discard(g,[g.hand[0]]),false);assert.equal(new Set(g.hand.concat(g.stack)).size,43);
 for(let i=0;i<4;i++)F.play(g,[g.hand[0]]);
 assert.equal(g.status,'lost');
});
test('complete unmodified playthrough reaches endless',()=>{
 const {g}=pilot('LUNA10');assert.equal(g.status,'victory');assert.equal(g.history.length,24);assert.equal(g.score,233772);assert.equal(g.record,186384);
 F.store(g);F.next(g);assert.equal(g.leg,24);assert.equal(g.goal,132000);
});
test('scores use grouped digits then a four-digit mantissa and compact exponent',()=>{
 for(const [value,label] of [[9999999,'9,999,999'],[1e7,'10,000,000'],[14444652,'14,444,652'],
   [99999999,'99,999,999'],[1e8,'100,000,000'],[144000000,'144,000,000'],[99999999999,'99,999,999,999'],
   [1e11,'1.000e11'],[1.44e12,'1.440e12'],[1.444223e27,'1.444e27'],[9.99999e99,'1.000e100']]){
   assert.equal(F.fmt(value),label);
 }
});
