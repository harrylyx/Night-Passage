'use strict';
// Reuse the exact seeds and two shopping policies in order-pairs.csv.
// Only compare post-36 play. All earlier hands use the published rules.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const F=require('./economy-base.cjs').fleet,{run}=require('./economy-base.cjs'),{plans}=require('./economy.cjs');
const {checkpoint}=require('./economy-steel.cjs'),{interval}=require('./economy-report.cjs');
const {shop}=require('./economy-coating.cjs'),{arms,purchases}=require('./economy-order.cjs');
const plan=plans.find(p=>p[0]==='同花'),policies=['即时投资留8','先副桅远望台再精简留25'];
function model(factor){
 assert.ok([.25,.5,1].includes(factor));
 let code=require('./economy-base.cjs').source;
 const limit="(hz==='headwind'&&ids.length>4)?'逆风：最多打 4 张':";
 const score="if(hz==='whale'&&g.round===0)";
 for(const a of [limit,score])assert.equal(code.split(a).length,2);
 code=code.replace(limit,"(g.leg<36&&"+limit.slice(1))
  .replace(score,"if(g.leg>=36&&hz==='headwind'&&ids.length>4)step('逆风',0,0,"+factor+");\n    "+score);
 const mod={exports:{}};new Function('module',code)(mod);
 return mod.exports;
}
const engines={'正式版':F,'优先购买避风港':F,'五张乘0.25':model(.25),'五张乘0.5':model(.5),'五张不扣分':model(1)};
function play(base,policy,name){
 const engine=engines[name],p=plan.slice();
 if(name==='优先购买避风港')p[2]='harbor '+p[2];
 let bought='',storms=0,played=0;
 const counted={...engine,play(s,ids,boost){
  if(s.hazard==='headwind'){
   if(s.round===0)storms++;
   if(ids.length===5)played++;
  }
  return engine.play(s,ids,boost);
 }};
 const end=run(p,base.seed,null,{initial:structuredClone(base),through:90,engine:counted,shop(s){
  shop(engine,s,p,'银转极光');purchases(s,arms[policy]);
  if(!bought&&s.items.includes('harbor'))bought=s.leg+1;
 }});
 assert.ok(end.maxLeg===90||end.status==='lost');
 return {seed:base.seed,策略:policy,方案:name,通过:end.maxLeg,逆风失败:Number(end.status==='lost'&&end.hazard==='headwind'),买到避风港:bought,实际逆风场次:storms,逆风五张出牌:played};
}
function write(dir,file,rs){
 fs.writeFileSync(path.join(dir,file+'.csv'),[Object.keys(rs[0]),...rs.map(Object.values)].map(row=>row.join(',')).join('\n')+'\n');
}
function summarize(dir,data,inputs){
 const summary=[];
 for(const policy of policies){
  const ref=new Map(inputs.filter(r=>r.方案===policy).map(r=>[r.种子,r]));
  for(const name of Object.keys(engines)){
   const rows=data.filter(r=>r.策略===policy&&r.方案===name);
   assert.equal(rows.length,ref.size);
   if(name==='正式版')for(const r of rows){
    assert.equal(r.通过,+ref.get(r.seed).已通过);
    assert.equal(r.逆风失败,Number(ref.get(r.seed).失败风暴==='headwind'));
   }
   const s={策略:policy,方案:name,样本:rows.length,逆风失败:rows.filter(r=>r.逆风失败).length,买到避风港:rows.filter(r=>r.买到避风港).length,实际逆风场次:rows.reduce((a,r)=>a+r.实际逆风场次,0),逆风五张出牌:rows.reduce((a,r)=>a+r.逆风五张出牌,0)};
   for(const leg of [48,60,72,84,90]){
    const delta=r=>Number(r.通过>=leg)-Number(ref.get(r.seed).已通过>=leg);
    const up=rows.filter(r=>delta(r)>0).length,down=rows.filter(r=>delta(r)<0).length;
    const vals=[rows.filter(r=>r.通过>=leg).length,up,down,+(100*(up-down)/rows.length).toFixed(2),...interval(rows,delta)];
    ['通过','增胜','减胜','差值百分点','下界','上界'].forEach((k,i)=>s[k+leg]=vals[i]);
   }
   summary.push(s);
  }
 }
 write(dir,'headwind',summary);write(dir,'headwind-pairs',data);
}
if(require.main===module){
 if(isMainThread){
  const dir=process.argv[2]||path.join(__dirname,'economy');
  const [keys,...lines]=fs.readFileSync(path.join(dir,'order-pairs.csv'),'utf8').trim().split('\n').map(r=>r.split(','));
  const inputs=lines.map(line=>Object.fromEntries(keys.map((k,i)=>[k,line[i]]))).filter(r=>r.路线==='同花'&&policies.includes(r.方案));
  const seeds=[...new Set(inputs.map(r=>r.种子))],step=Math.min(5,seeds.length),data=[];let received=0;
  assert.ok(step);
  for(let start=0;start<step;start++){
   const w=new Worker(__filename,{workerData:{start,step,seeds}});
   w.on('message',([i,rows])=>{
    data[i]=rows;
    if(++received%25===0)console.log(received,'/',seeds.length);
    if(received===seeds.length){summarize(dir,data.flat(),inputs);console.log(data.flat().length,'continuations');}
   });
  }
 }else{
  const {start,step,seeds}=workerData;
  for(let i=start;i<seeds.length;i+=step){
   const base=checkpoint(plan,seeds[i]);assert.equal(base.maxLeg,36);
   parentPort.postMessage([i,policies.flatMap(p=>Object.keys(engines).map(name=>play(base,p,name)))]);
  }
 }
}
module.exports={model,engines,policies,play};
