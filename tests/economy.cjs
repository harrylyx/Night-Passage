'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const F=require('../rules/fleet'),{run}=require('./routes.cjs');
const {plans,follow,sample,policies,cap}=require('../sim/economy.cjs');
const {alternate}=require('../sim/economy-coating.cjs');
const {summarize}=require('../sim/economy-report.cjs');
const file=name=>fs.readFileSync(path.resolve(__dirname,'../sim/economy',name.endsWith('.gz')?'.cache':'.',name));
const data=JSON.parse(zlib.gunzipSync(file('samples.json.gz')));
test('3.2 baseline reconciles every closed port and replayed continuation',()=>{
 for(const r of data){
  assert.equal(r.flow.length,Math.min(cap-1,r.max));
  let cash=4;
  for(const s of r.flow){
   assert.equal(s.start,cash);
   assert.equal(s.left,s.start+s.income-s.spent);
   assert.equal(s.income,s.pay+s.spare+s.interest+s.extra+s.other+s.event+s.sale);
   assert.equal(s.spent,s.lesson+s.yard+s.gear+s.hull+s.toll);
   cash=s.left;
  }
  if(r.max>=12){
   assert.deepEqual(Object.keys(r.variants),policies);
   assert.equal(r.variants['常规'].max,r.max);
  }
  for(const f of r.forks){
   for(const row of Object.values(f.choices)){
    assert.equal(row.first.clear,+(row.max>f.stop));
    assert.ok(row.max<=cap&&row.max>=f.stop);
    assert.ok(row.cost<=f.budget);
   }
  }
 }
 const s=summarize(data);
 for(const row of [...s.policy,...s.choice])for(const n of [24,30,36]){
  assert.equal(row['通过'+n]-row['对照通过'+n],row['增胜'+n]-row['减胜'+n]);
 }
 for(const name of ['ledger','policy','choice'])assert.equal(file(name+'.csv').toString(),[Object.keys(s[name][0]),...s[name].map(Object.values)].map(r=>r.join(',')).join('\n')+'\n');
});
test('matched snapshots are immutable, and all five-card subsets of a ten-card hand are eligible',()=>{
 const g=F.start('TEST');
 g.coins=30;g.status='store';g.last=5;g.leg=14;g.maxLeg=15;
 const original=structuredClone(g);
 assert.equal(follow(g,plans[0],'常规','舷窗',16).cost,16);
 assert.deepEqual(g,original);
 assert.ok(F.license(g,1));assert.ok(F.next(g));assert.equal(g.hand.length,10);
 const masks=new Set(),engine={...F,preview(s,ids,b){masks.add(ids.join(','));return F.preview(s,ids,b)}};
 const tail=g.hand.slice(-2).join(',');
 run(plans[0],g.seed,null,{initial:g,through:16,engine});
 assert.ok(masks.size>=637);assert.ok(masks.has(tail));
});
test('diagnostic preserves coating points and wave but only counts natural triggers toward the volley',()=>{
 const g=F.start('MINT0');g.items=['coin','broker','diamond','harbor','ice'];
 g.finish=Object.fromEntries(g.items.map(k=>[k,1]));
 const ids=g.hand.slice(0,1),p=F.preview(g,ids),q=alternate.preview(g,ids);
 assert.equal(p.chain,5);assert.equal(q.chain,5);assert.equal(q.a,p.a);
 assert.equal(q.buildWave,p.buildWave);assert.equal(p.b,2*q.b);
 g.finish={};assert.deepEqual(F.preview(g,ids),alternate.preview(g,ids));
 g.items=['light','bell','anchor','chart','pearl'];
 assert.equal(F.preview(g,ids).chain,5);
 assert.deepEqual(F.preview(g,ids),alternate.preview(g,ids));
});
test('one full set of purchase forks reproduces saved results',()=>{
 const record=data.find(r=>r.max>=24&&r.plan===plans[0][0]);
 assert.deepEqual(sample(record.seed,plans[0]),record);
});
test('long horizon and coating counts match the paired source records',()=>{
 const [head,...pairs]=file('long-pairs.csv').toString().trim().split('\n').map(x=>x.split(','));
 for(const row of file('long.csv').toString().trim().split('\n').slice(1)){
  const [plan,name,n,,...summary]=row.split(','),group=pairs.filter(p=>plan==='合计'||p[1]===plan);
  assert.equal(group.length,+n);
  for(const [i,leg] of [24,30,36,39,42,45,48].entries())assert.equal(group.filter(p=>+p[head.indexOf(name)]>=leg).length,+summary[i]);
 }
 const audit=JSON.parse(zlib.gunzipSync(file('coating.json.gz')));
 for(const {arms} of audit)for(const a of Object.values(arms)){
  assert.ok(a.hits>=a.dependent&&a.hits<=a.plays&&a.max>=12&&a.max<=48);
 }
});
test('endless purchases start from the same hybrid survivors and reproduce the control',()=>{
 const read=k=>JSON.parse(zlib.gunzipSync(file(k+'.json.gz')));
 const last=read('endless'),original=read('coating').filter(r=>r.arms['银转极光'].max>=36);
 assert.equal(last.length,original.length);
 for(const [i,{seed,plan,arms}] of last.entries()){
  const source=original[i],control=arms['继续原策略'],hybrid=source.arms['银转极光'];
  assert.deepEqual([seed,plan,control.max,control.purse],[source.seed,source.plan,hybrid.max,hybrid.wallets[47]??null]);
  assert.equal(arms['每港风契'].spend,arms['每港风契'].casts*5);
  assert.equal(control.spend,0);
 }
 for(const line of file('endless.csv').toString().trim().split('\n').slice(1)){
  const [route,op,total,wins,up,down]=line.split(',');
  const rows=last.filter(r=>route==='合计'||r.plan===route);
  assert.equal(rows.length,+total);
  assert.equal(rows.filter(r=>r.arms[op].max>=48).length,+wins);
  assert.equal(rows.filter(r=>r.arms['继续原策略'].max>=48).length,+wins-up+Number(down));
 }
});
