// Recheck the earlier two-dye study under the released one-dye rule.
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const assert=require('node:assert/strict');
const {run}=require('./economy-base.cjs');
const {plans,follow,decide}=require('./economy.cjs');
const {interval}=require('./economy-report.cjs');
const actions=['存钱','课程','染色'];
const plan=plans.find(p=>p[0]==='同花');
function compare(dir){
 const samples=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,'.cache','samples.json.gz'))));
 const byStop=new Map([3,9,15,21,23].map(n=>[n,[]]));
 for(const r of samples.filter(r=>r.plan===plan[0])){
  run(plan,r.seed,null,{through:10,maxDyes:1,beforeLesson(s){
   const stop=s.leg+1;
   if(![3,9].includes(stop)||!actions.every(k=>decide(structuredClone(s),plan,k)))return;
   const choices=Object.fromEntries(actions.map(k=>[k,follow(s,plan,'常规',k,24)]));
   byStop.get(stop).push({seed:r.seed,choices});
  }});
  for(const f of r.forks)if(byStop.has(f.stop)&&actions.every(k=>f.choices[k]))
   byStop.get(f.stop).push({seed:r.seed,choices:f.choices});
 }
 const result=[['通过航段','样本','选择','平均花费','直接过关','通过24','比课程直接多过','差值百分点','下界','上界','比课程主线多过','差值百分点24','下界24','上界24']];
 for(const [stop,rows] of byStop){
  if(!rows.length)continue;
  assert.equal(new Set(rows.map(r=>r.seed)).size,rows.length);
  for(const action of actions){
   const sum=f=>rows.reduce((a,r)=>a+Number(f(r)),0);
   const value=f=>sum(r=>f(r.choices[action]));
   function diff(f){
    const delta=r=>Number(f(r.choices[action]))-Number(f(r.choices['课程']));
    return [sum(delta),(100*sum(delta)/rows.length).toFixed(2),...interval(rows,delta)];
   }
   const direct=c=>c.first.direct,won=c=>c.max>=24;
   result.push([stop,rows.length,action,(value(c=>c.cost)/rows.length).toFixed(2),value(direct),value(won),...diff(direct),...diff(won)]);
  }
 }
 fs.writeFileSync(path.join(dir,'flush.csv'),result.map(r=>r.join(',')).join('\n')+'\n');
}
if(require.main===module)compare(process.argv[2]||path.join(__dirname,'economy'));
