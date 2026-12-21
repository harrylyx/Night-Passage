'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const F=require('../rules/fleet'),prior=require('../sim/economy-base.cjs').fleet;
const {plans}=require('../sim/economy.cjs'),{trial}=require('../sim/economy-trim.cjs');
const {play}=require('../sim/economy-crosswind.cjs'),{checkpoint}=require('../sim/economy-steel.cjs');
function csv(name){
 const [keys,...rows]=fs.readFileSync(path.resolve(__dirname,'../sim/economy/'+name+'.csv'),'utf8').trim().split('\n').map(r=>r.split(','));
 return rows.map(r=>{
  assert.equal(r.length,keys.length);assert.ok(!/NaN|Infinity|undefined/.test(r.join(',')));
  return Object.fromEntries(r.map((v,i)=>[keys[i],v]));
 });
}
test('campaign still restricts headwind and all goals are unchanged',()=>{
 const g=F.start('WINDS'),ids=g.hand.slice(0,5);g.hazard='headwind';g.tide=6;
 for(const route of ['safe','risk'])for(let leg=0;leg<100;leg++)assert.equal(F.target(g,leg,route),prior.target(g,leg,route));
 for(g.leg=0;g.leg<24;g.leg++){
  assert.deepEqual(F.preview(g,ids,true),prior.preview(g,ids,true));
  assert.equal(F.play(g,ids,true),false);
 }
 assert.equal(F.stormRule('headwind',23)[2],prior.hazards[2][2]);
 assert.match(F.stormRule('headwind',24)[2],/乘风/);
});
test('3.2 endless saves get the new choice and pay once, including two kickers',()=>{
 const g=F.upgrade(JSON.parse(JSON.stringify(prior.start('LUNA10'))));
 Object.assign(g,{goal:1e9,leg:26,breeze:2,hazard:'headwind',tide:2,hand:[0,13,2,4,8,9,15,16]});
 g.stack=g.deck.map(c=>c.id).filter(id=>!g.hand.includes(id));
 const ids=g.hand.slice(0,5);g.levels[1]=40;
 for(const tide of [2,3]){
  g.tide=tide;
  const before=structuredClone(g);
  for(const boost of tide===2?[false,true]:[false]){
   assert.ok(F.preview(g,ids,boost).err);assert.equal(F.play(g,ids,boost),false);
  }
  assert.deepEqual(g,before);
 }
 assert.deepEqual(F.preview(g,ids.slice(0,4),true),prior.preview(g,ids.slice(0,4),true));
 const p=F.preview(g,ids,true),plain=F.preview({...g,hazard:''},ids,true);
 assert.equal(p.scoring.length,2);assert.equal(p.steps.at(-1).name,'逆风');
 assert.equal(p.b,plain.b*.05);assert.equal(p.steps.at(-2).name,'乘风');
 assert.deepEqual(F.play(g,ids,true),p);
 assert.equal(g.used,3);assert.equal(g.tide,0);assert.equal(g.score,p.points);
 assert.equal(g.plays,3);
});
test('harbor bypasses the penalty, and a weak five card play retains at least one multiplier',()=>{
 const g=F.start('NEWWIND');
 g.weather[8]='headwind';g.status='store';g.leg=25;g.tide=3;
 const shield=structuredClone(g);shield.items=['harbor'];
 assert.ok(F.next(g));assert.equal(g.hazard,'headwind');
 assert.ok(F.next(shield));assert.equal(shield.hazard,'');
 const ids=g.hand.slice(0,5);
 assert.equal(F.preview(g,ids,true).b,1);
 assert.ok(!F.preview(shield,ids,false).err);
 assert.equal(F.preview(shield,ids,true).steps.at(-1).name,'乘风');
});
test('published engine matches the selected simulation, and all four trim arms reconcile',()=>{
 const wind=csv('crosswind-pairs').filter(r=>r.name==='乘风后乘0.05');
 const r=wind[0],base=checkpoint(plans[0],r.seed);
 const result=play(base,r.policy,F);
 for(const k of Object.keys(result))assert.equal(result[k],+r[k]);
 const pairs=csv('trim-pairs'),summary=csv('trim');
 for(const s of summary){
  const group=pairs.filter(x=>x.路线===s.路线&&x.方案===s.方案);
  assert.equal(group.length,+s.通过36);
  for(const goal of [48,60,72,84,90])assert.equal(group.filter(x=>x.通过>=goal).length,+s['通过'+goal]);
  if(s.方案==='只精简'||s.方案==='不精简不淬钢')assert.ok(group.every(x=>+x.淬钢===0&&+x.赤印===0));
 }
 const first=pairs[0],plan=plans.find(p=>p[0]===first.路线);
 assert.deepEqual(trial(plan,first.seed).map(r=>Object.values(r).map(String)),pairs.slice(0,4).map(Object.values));
});
