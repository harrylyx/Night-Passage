'use strict';
// Reuse 3.2 checkpoint and shop rules. Measure five-card exceptions on the same deals.
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {source,run,fleet}=require('./economy-base.cjs');
const {plans}=require('./economy.cjs'),{checkpoint}=require('./economy-steel.cjs');
const {shop}=require('./economy-coating.cjs'),{purchases,arms}=require('./economy-order.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function wind(rate){
 const mod={exports:{}};
 const guard="(hz==='headwind'&&ids.length>4)",step="if(hz==='whale'&&g.round===0)";
 assert.ok(source.includes(guard)&&source.includes(step)&&[.1,.05,.02,.01].includes(rate));
 const code=source.replace(guard,"(hz==='headwind'&&ids.length>4&&(g.leg<24||!boost))")
  .replace(step,"if(g.leg>=24&&hz==='headwind'&&ids.length>4&&boost)step('逆风',0,0,"+rate+");"+step);
 new Function('module',code)(mod);return mod.exports;
}
const engines={'3.2':fleet,...Object.fromEntries([.1,.05,.02,.01].map(rate=>['乘风后乘'+rate,wind(rate)]))};
const plan=plans[0];
function play(base,purchase,engine){
 let storms=0,five=0,first=0;
 const counted={...engine,play(s,ids,boost){
  if(s.hazard==='headwind'){
   storms+=Number(!s.round);five+=Number(ids.length===5);
   const p=engine.play(s,ids,boost);
   first+=Number(s.round===1&&s.score>=s.goal);
   return p;
  }
  return engine.play(s,ids,boost);
 }};
 const g=run(plan,base.seed,null,{initial:structuredClone(base),engine:counted,through:90,shop(s){
  shop(engine,s,plan,'银转极光');purchases(s,arms[purchase]);
 }});
 return {max:g.maxLeg,storms,five,first,lost:Number(g.status==='lost'&&g.hazard==='headwind')};
}
const policies=['即时投资留8','先副桅远望台再精简留25'];
function sample(seed){
 const base=checkpoint(plan,seed);
 if(base.maxLeg<36)return [];
 return policies.flatMap(policy=>Object.entries(engines).map(([name,engine])=>({seed,policy,name,...play(base,policy,engine)})));
}
function save(dir,data){
 const rows=[];
 for(const p of policies)for(const name of Object.keys(engines)){
  const rs=data.filter(r=>r.name===name&&r.policy===p),sum=k=>rs.reduce((t,r)=>t+r[k],0);
  rows.push({策略:p,逆风:name,过36样本:rs.length,逆风失败:sum('lost'),逆风场次:sum('storms'),首手通过:sum('first'),逆风出五张:sum('five'),
   ...Object.fromEntries([48,60,72,84,90].map(leg=>['通过'+leg,rs.filter(r=>r.max>=leg).length]))});
 }
 fs.mkdirSync(dir,{recursive:true});
 for(const [file,rs] of [['crosswind',rows],['crosswind-pairs',data]])fs.writeFileSync(path.join(dir,file+'.csv'),[Object.keys(rs[0]),...rs.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n');
}
if(require.main===module){
 if(isMainThread){
  const n=100,dir=path.join(__dirname,'economy'),all=[];let count=0;
  for(let i=0;i<5;i++)new Worker(__filename,{workerData:i}).on('message',([j,rows])=>{
   all[j]=rows;if(++count%25===0)console.log(count,n);
   if(count===n)save(dir,all.flat());
  });
 }else for(let j=workerData;j<100;j+=5)parentPort.postMessage([j,sample('KEEL'+j)]);
}
module.exports={play,wind,engines};
