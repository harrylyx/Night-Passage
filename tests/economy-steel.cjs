'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const F=require('../rules/fleet'),{plans}=require('../sim/economy.cjs');
const {model,checkpoint,voyage,variants,legs}=require('../sim/economy-steel.cjs');
const {invest}=require('../sim/economy-treasury.cjs');
function csv(file){
 const [keys,...lines]=fs.readFileSync(path.resolve(__dirname,'../sim/economy',file+'.csv'),'utf8').trim().split('\n').map(x=>x.split(','));
 return lines.map(line=>{
  assert.equal(line.length,keys.length);
  assert.ok(line.every(v=>!/undefined|NaN|Infinity/.test(v)));
  return Object.fromEntries(line.map((v,i)=>[keys[i],v]));
 });
}
test('curves preserve the first 16 ports and change once per subsequent port',()=>{
 const s=F.start('IRON0');
 for(const rate of [1.72,1.80]){
  const E=model({rate});
  for(let i=0;i<48;i++)for(const route of ['safe','risk'])assert.equal(E.target(s,i,route),F.target(s,i,route));
  for(let i=48;i<90;i++)assert.equal(E.target(s,i),Math.ceil(60000*1.65**8*rate**(Math.floor(i/3)-15)*[1,1.5,2][i%3]-1e-8));
  const g=structuredClone(s);g.leg=47;g.status='store';
  assert.ok(E.next(g));assert.equal(g.goal,E.target(s,48));
 }
});
test('red steel changes neither other held effects nor chorus repetitions',()=>{
 const s=F.start('IRON1'),card=s.deck[s.hand[0]],ids=s.hand.slice(1,2);
 for(const repeat of [1,1.25,1.5]){
  const E=model({repeat});
  for(const items of [[],['chorus']]){
   s.items=items;card.mark=1;card.temper=0;card.foil=4;
   assert.deepEqual(E.preview(s,ids),F.preview(s,ids));
   card.foil=0;card.temper=1;card.mark=0;
   assert.deepEqual(E.preview(s,ids),F.preview(s,ids));
   const natural=F.preview(s,ids);
   card.mark=1;
   const p=E.preview(s,ids);
   assert.equal(p.b,natural.b*repeat);
   assert.equal(p.steps.filter(t=>t.name==='赤印 · 淬钢').length,Number(repeat>1));
   assert.equal(p.steps.filter(t=>t.name==='无声合唱 · 淬钢').length,items.length);
  }
 }
});
test('steel first continues with seals only after the last plain card',()=>{
 const g=F.start('IRON0');g.status='store';g.coins=100;
 const opt={steel:true,mark:true,steelFirst:true};
 assert.equal(invest(g,opt),8);
 assert.equal(g.deck.filter(c=>c.temper===1).length,2);
 assert.ok(!g.deck.some(c=>c.mark));
 g.repairs=0;for(const c of g.deck.slice(0,-1))c.temper=1;
 assert.equal(invest(g,opt),9);assert.ok(g.deck.every(c=>c.temper===1));assert.equal(g.deck[0].mark,1);
});
test('paired exports reconcile and independent engine reproduces a stored run',()=>{
 const pairs=csv('steel-pairs'),summary=csv('steel'),stages=csv('steel-stages');
 const names=Object.keys(variants),key=r=>r.种子+'-'+r.路线;
 const control=new Map(pairs.filter(r=>r.方案===names[0]).map(r=>[key(r),r]));
 assert.equal(pairs.length,control.size*names.length);
 for(const r of pairs){
  assert.ok(+r.已通过>=36&&+r.已通过<=90);
  if(variants[r.方案].rate)assert.equal(r.ratio48,control.get(key(r)).ratio48);
  if(r.方案==='只淬钢')for(const leg of legs)assert.equal(+r['red'+leg],0);
 }
 for(const s of summary){
  const group=pairs.filter(r=>r.方案===s.方案&&(s.路线==='合计'||r.路线===s.路线));
  assert.equal(group.length,+s.过36样本);
  for(const leg of legs){
   const won=group.filter(r=>r.已通过>=leg).length;
   const ref=group.filter(r=>control.get(key(r)).已通过>=leg).length;
   assert.equal(won,+s['通过'+leg]);
   assert.equal(won-ref,s['增胜'+leg]-s['减胜'+leg]);
  }
  const records=stages.filter(r=>r.方案===s.方案&&s.路线===r.路线);
  assert.equal(records.length,9);
  for(const r of records){
   assert.equal(+r.过末段,group.filter(g=>+g.已通过>=+r.结束段).length);
   assert.ok(Number.isInteger(+r.各组共同样本));
  }
 }
 const r=pairs[0],plan=plans.find(p=>p[0]===r.路线),base=checkpoint(plan,r.种子);
 const snapshot=structuredClone(base),replay=voyage(plan,base,r.方案);
 assert.deepEqual(base,snapshot);assert.equal(replay.max,+r.已通过);
 for(const t of replay.stages.filter(t=>legs.includes(t.leg)))assert.equal(+t.ratio.toFixed(4),+r['ratio'+t.leg]);
});
test('permit-first order keeps saved funds during a shortfall and validates paired results',()=>{
 const {play,purchases,arms}=require('../sim/economy-order.cjs');
 const s=F.start('KEEL0');s.status='store';s.items=['siren','anchor','helm','chart','chain'];
 s.coins=25;purchases(s,{wait:true});
 assert.equal(s.coins,25);assert.equal(s.repairs,0);
 s.coins=29;purchases(s,{wait:true});
 assert.equal(s.coins,8);assert.equal(s.repairs,0);
 assert.deepEqual(s.licenses,[6]);assert.equal(s.scrolls.length,1);
 s.coins=30;purchases(s,{wait:true});assert.equal(s.coins,8);
 assert.deepEqual(s.licenses,[6,0]);assert.equal(s.repairs,0);
 const pairs=csv('order-pairs'),summary=csv('order');
 for(const r of pairs)if(r.双证两航令段){
  assert.ok(+r.副桅购入段<=+r.双证两航令段&&+r.远望台购入段<+r.双证两航令段);
 }
 for(const r of summary){
  const rows=pairs.filter(x=>x.路线===r.路线&&x.方案===r.方案);
  const base=pairs.filter(x=>x.路线===r.路线&&x.方案===Object.keys(arms)[0]);
  assert.equal(rows.length,+r.过36样本);
  assert.equal(rows.filter(x=>x.双证两航令段&&+x.双证两航令段<48).length,+r.到48前双证两航令);
  for(const leg of [48,60,72,84,90]){
   const count=rs=>rs.filter(x=>+x.已通过>=leg).length;
   assert.equal(count(rows),+r['通过'+leg]);
   assert.equal(count(rows)-count(base),r['增胜'+leg]-r['减胜'+leg]);
  }
 }
 const r=pairs[0],plan=plans.find(p=>p[0]===r.路线),base=checkpoint(plan,r.种子);
 assert.equal(play(plan,base,r.方案).已通过,voyage(plan,base,Object.keys(variants)[0]).max);
 for(const row of pairs.slice(0,Object.keys(arms).length))assert.deepEqual(Object.values(play(plan,base,row.方案)).map(String),Object.values(row));
});
test('experimental headwind applies only to five selected cards after 36',()=>{
 const wind=require('../sim/economy-headwind.cjs');
 const g=F.start('KEEL1');g.hazard='headwind';const five=g.hand.slice(0,5);
 for(const factor of [.25,.5,1]){
  const E=wind.model(factor);g.leg=35;assert.ok(E.preview(g,five).err);
  g.leg=38;
  assert.ok(F.preview(g,five).err);assert.equal(E.preview(g,five).err,'');
  assert.deepEqual(E.preview(g,five.slice(0,4)),F.preview(g,five.slice(0,4)));
  const clear=F.preview({...g,hazard:''},five);
  assert.equal(E.preview(g,five).b,Math.max(1,clear.b*factor));
 }
 const pairs=csv('headwind-pairs');
 for(const r of csv('headwind')){
  const rows=pairs.filter(row=>row.策略===r.策略&&row.方案===r.方案);
  assert.equal(rows.length,+r.样本);
  assert.equal(rows.filter(row=>+row.逆风失败).length,+r.逆风失败);
  assert.equal(rows.reduce((n,row)=>n+Number(row.逆风五张出牌),0),+r.逆风五张出牌);
  if(r.方案.startsWith('五张'))assert.ok(+r.逆风五张出牌>0);
  else assert.equal(+r.逆风五张出牌,0);
  for(const leg of [48,60,72,84,90])assert.equal(rows.filter(row=>row.通过>=leg).length,+r['通过'+leg]);
 }
});
