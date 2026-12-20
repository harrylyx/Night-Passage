'use strict';
// node sim/economy-steel.cjs 80 IRON
// All trials begin at the same post-36 checkpoint for each seed and plan.
// Rule variants operate on the local engine in memory, never the release files.
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const F=require('./economy-base.cjs').fleet,{run}=require('./economy-base.cjs'),{plans}=require('./economy.cjs');
const {shop}=require('./economy-coating.cjs'),{invest}=require('./economy-treasury.cjs');
const {interval}=require('./economy-report.cjs');
const end=90;
function model({repeat=1.5,rate=1.65}={}){
 assert.ok([1,1.25,1.5].includes(repeat)&&[1.65,1.72,1.8].includes(rate));
 if(repeat===1.5&&rate===1.65)return F;
 let code=require('./economy-base.cjs').source;
 function patch(from,to){
  assert.equal(code.split(from).length,2,from);
  code=code.replace(from,()=>to);
 }
 // A red seal supplies the last held-card round, after the chorus rounds.
 if(repeat!==1.5)patch("step(prefix+'淬钢',0,0,1.5,c.id,source,j>0)",
  "step(prefix+'淬钢',0,0,j>choir.length?"+repeat+":1.5,c.id,source,j>0)");
 // Preserve every goal through port 16. Compound once per port, not per leg.
 if(rate!==1.65)patch('1.65**(p-7)','1.65**Math.min(8,p-7)*'+rate+'**Math.max(0,p-15)');
 const mod={exports:{}};
 new Function('module',code)(mod);
 return mod.exports;
}
const variants={
 '先淬钢再立即赤印':{},
 '仅副桅远望台':{steel:false,yard:false,mark:false},
 '只淬钢':{mark:false},
 '全船淬钢后再赤印':{steelFirst:true},
 '赤印重触淬钢乘1.25':{repeat:1.25},
 '赤印不重触淬钢':{repeat:1},
 '第49段起每港乘1.72':{rate:1.72},
 '第49段起每港乘1.80':{rate:1.8}
};
const engines=Object.fromEntries(Object.entries(variants).map(([name,cfg])=>[name,model(cfg)]));
function checkpoint(plan,seed){
 return run(plan,seed,null,{through:36,shop:s=>shop(F,s,plan,s.leg<11?'常规':'银转极光')});
}
function voyage(plan,base,name){
 const options={rig:true,yard:true,steel:true,mark:true,reserve:plan[0]==='金库'?60:8,...variants[name]};
 const engine=engines[name];
 const stages=[];
 let spent=0;
 const g=run(plan,base.seed,(s,p)=>{
  if(s.round!==1)return;
  const ratio=p.points/s.goal;
  const steel=p.steps.filter(t=>t.name.endsWith('淬钢'));
  stages.push({leg:s.leg+1,ratio,direct:Number(!s.discards&&ratio>=1),ten:Number(ratio>=10),
   hits:steel.length,redHits:steel.filter(t=>t.name==='赤印 · 淬钢').length,
   plated:s.deck.filter(c=>c.temper===1).length,red:s.deck.filter(c=>c.mark===1).length,spent});
 },{initial:structuredClone(base),through:end,engine,shop(s){
  shop(engine,s,plan,'银转极光');
  spent+=invest(s,options);
 }});
 assert.ok(g.status==='lost'||g.maxLeg===end);
 return {seed:base.seed,plan:plan[0],name,max:g.maxLeg,stages};
}
function sample(plan,seed){
 const base=checkpoint(plan,seed);
 if(base.maxLeg<36)return [];
 return Object.keys(variants).map(name=>voyage(plan,base,name));
}
function write(dir,file,rows){
 const header=Object.keys(rows[0]);
 const lines=rows.map(r=>header.map(k=>{
  assert.ok(r[k]!=null&&!/[,\n]|NaN|Infinity/.test(String(r[k])));
  return r[k];
 }).join(','));
 fs.writeFileSync(path.join(dir,file+'.csv'),[header.join(','),...lines].join('\n')+'\n');
}
const pct=(n,d)=>d?+(100*n/d).toFixed(2):'';
const median=ns=>ns.length?+ns.sort((a,b)=>a-b)[Math.floor((ns.length-1)/2)].toFixed(3):'';
const avg=(rs,k)=>rs.length?+(rs.reduce((sum,r)=>sum+r[k],0)/rs.length).toFixed(3):'';
const id=r=>r.seed+'-'+r.plan;
const names=Object.keys(variants);
const legs=[48,60,66,72,78,84,90];
function summarize(data,dir){
 const out=[],speed=[],pairs=[];
 for(const r of data){
  const row={种子:r.seed,路线:r.plan,方案:r.name,已通过:r.max};
  for(const leg of legs){
   const t=r.stages.find(t=>t.leg===leg);
   for(const key of ['plated','red','hits','redHits','spent','ratio'])row[key+leg]=t?+t[key].toFixed(4):'';
  }
  pairs.push(row);
 }
 for(const plan of ['合计',...plans.map(p=>p[0])]){
  const all=data.filter(r=>plan==='合计'||r.plan===plan);
  if(!all.length)continue;
  const control=new Map(all.filter(r=>r.name===names[0]).map(r=>[id(r),r]));
  const last=new Map();
  for(const r of all)last.set(id(r),Math.min(last.get(id(r))??end,r.stages.at(-1)?.leg??36));
  for(const name of names){
   const rows=all.filter(r=>r.name===name);
   assert.equal(rows.length,control.size);
   const summary={路线:plan,方案:name,过36样本:rows.length,种子:new Set(rows.map(r=>r.seed)).size,平均通过上限90:avg(rows,'max')};
   for(const leg of legs){
    const delta=r=>Number(r.max>=leg)-Number(control.get(id(r)).max>=leg);
    const up=rows.filter(r=>delta(r)>0).length,down=rows.filter(r=>delta(r)<0).length;
    const vals=[rows.filter(r=>r.max>=leg).length,up,down,pct(up-down,rows.length),...interval(rows,delta)];
    ['通过','增胜','减胜','差值百分点','下界','上界'].forEach((k,i)=>summary[k+leg]=vals[i]);
   }
   out.push(summary);
   for(let leg=42;leg<=end;leg+=6){
    const first=rows.flatMap(r=>r.stages.filter(t=>t.leg<=leg&&t.leg>leg-6));
    const same=rows.filter(r=>last.get(id(r))>=leg).flatMap(r=>r.stages.filter(t=>t.leg<=leg&&t.leg>leg-6));
    speed.push({路线:plan,方案:name,开始段:leg-5,结束段:leg,区间出过首手的航段:first.length,过末段:rows.filter(r=>r.max>=leg).length,
     首手中位倍数:median(first.map(t=>t.ratio)),首手十倍率:pct(first.filter(t=>t.ten).length,first.length),不弃牌首手达标率:pct(first.filter(t=>t.direct).length,first.length),
     平均淬钢牌:avg(first,'plated'),平均赤印牌:avg(first,'red'),首手平均淬钢触发:avg(first,'hits'),其中赤印重触:avg(first,'redHits'),
     各组共同样本:same.length/6,同批首手中位倍数:median(same.map(t=>t.ratio)),同批首手十倍率:pct(same.filter(t=>t.ten).length,same.length),同批不弃牌首手达标率:pct(same.filter(t=>t.direct).length,same.length)});
   }
  }
 }
 fs.mkdirSync(dir,{recursive:true});
 write(dir,'steel',out);write(dir,'steel-stages',speed);write(dir,'steel-pairs',pairs);
}
if(require.main===module){
 if(isMainThread){
  const n=Number(process.argv[2]||80),prefix=process.argv[3]||'IRON',dir=process.argv[4]||path.join(__dirname,'economy');
  assert.ok(Number.isSafeInteger(n)&&n>0&&/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)));
  const step=Math.min(5,n),data=[];let received=0;
  for(let start=0;start<step;start++){
   const w=new Worker(__filename,{workerData:{start,step,n,prefix}});
   w.on('message',([i,rows])=>{
    data[i]=rows;
    if(++received%10===0)console.log(received,'/',n);
    if(received===n){console.log(data.flat().length,'continuations');summarize(data.flat(),dir);}
   });
  }
 }else{
  const {start,step,n,prefix}=workerData;
  for(let i=start;i<n;i+=step)parentPort.postMessage([i,plans.flatMap(p=>sample(p,prefix+i))]);
 }
}
module.exports={model,checkpoint,voyage,variants,legs};
