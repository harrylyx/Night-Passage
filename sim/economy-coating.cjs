// Third, independent seed batch. Change only the source count for the five-item bonus.
'use strict';
const F=require('./economy-base.cjs').fleet,{run,improve}=require('./economy-base.cjs');
const {plans}=require('./economy.cjs'),{interval}=require('./economy-report.cjs');
const {isMainThread,Worker,parentPort,workerData}=require('node:worker_threads');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function diagnosticEngine(minimum=5,assisted=1,countAurora=false){
 assert.ok(Number.isInteger(minimum)&&minimum>=0&&minimum<=5);
 assert.ok(Number.isFinite(assisted)&&assisted>=1&&assisted<=2);
 let source=require('./economy-base.cjs').source;
 const replace=(anchor,replacement)=>{
  assert.equal(source.split(anchor).length,2,'Review rule change: '+anchor);
  source=source.replace(anchor,()=>replacement);
 };
 // Keep the original step, trigger list, chain gear, wave and raw coating stats intact.
 replace('if(!k)continue;\n      const effect=', 'if(f)steps.at(-1).coating=true;\n      if(!k)continue;\n      const effect=');
 replace("if(chain>=5)step('五件齐鸣',0,0,2);",`const natural=new Set(steps.filter(s=>!s.coating&&s.source).map(s=>s.source));
    if(repeatedHeld)for(const slot of choir)natural.add(slot);
    if(has('scale'))natural.add('scale');
    ${countAurora?"for(const s of steps)if(s.coating&&g.finish[s.source]===3)natural.add(s.source);":""}
    if(chain>=5)step('五件齐鸣',0,0,natural.size>=${minimum}?2:${assisted});`);
 // Only the checked-in local module is evaluated. No experiment code enters the game.
 const sandbox={exports:{}};
 new Function('module',source)(sandbox);
 return sandbox.exports;
}
const alternate=diagnosticEngine();
const variants=['常规','镀银','极光','银转极光'];
const checkpoints=[23,35,47];
function shop(engine,s,plan,variant){
 improve(engine,s,plan[1],1);
 const grade=variant==='常规'?0:variant==='镀银'||variant==='银转极光'&&s.leg<23?1:3;
 if(grade&&s.coins>=4*grade+8){
  const key=s.items.find(k=>!s.finish[k])??s.items.find(k=>s.finish[k]!==grade);
  if(key){assert.ok(engine.polish(s,key,grade));return grade;}
 }
 return 0;
}
function voyage(source,plan,variant,engine){
 const wallets={},g=structuredClone(source);
 let silver=0,aurora=0,full=0,hits=0,dependent=0,plays=0;
 const end=run(plan,g.seed,null,{
  initial:g,through:48,
  engine:{...engine,play(s,ids,boost){
   const p=engine.preview(s,ids,boost);
   plays++;
   if(p.steps.some(x=>x.name==='五件齐鸣')){
    hits++;
    if(engine===F&&F.preview({...s,finish:{}},ids,boost).chain<5)dependent++;
   }
   return engine.play(s,ids,boost);
  }},
  shop(s){
   const grade=shop(engine,s,plan,variant);
   if(grade===1)silver++;
   if(grade===3)aurora++;
   const leg=s.leg+1;
   if(checkpoints.includes(leg))wallets[leg]=s.coins;
   if(leg===35)full=+(s.items.length===5&&s.items.every(k=>s.finish[k]));
  }
 });
 assert.ok(end.status==='lost'||end.maxLeg===48);
 return {max:end.maxLeg,wallets,full,plays,hits,dependent,silver,aurora};
}
function sample(seed,plan){
 const base=run(plan,seed,null,{through:12});
 if(base.maxLeg<12)return null;
 const arms={};
 for(const v of variants){
  arms[v]=voyage(base,plan,v,F);
  if(v!=='常规')arms[v+'对照']=voyage(base,plan,v,alternate);
 }
 return {seed,plan:plan[0],arms};
}
function summarize(data,dir){
 const lines=[['路线','策略','样本','通过24','通过36','通过48','23段离港中位数','35段离港中位数','47段离港中位数','到35段港口','35段满五镀层','出牌','五件齐鸣','其中依靠镀层凑齐','平均镀银次数','平均极光次数','对照组通过24','对照组通过36','对照组通过48','齐鸣口径对48段影响百分点','下界','上界']];
 const sum=(a,k)=>a.reduce((n,r)=>n+r[k],0);
 for(const plan of ['合计',...plans.map(p=>p[0])]){
  const rows=data.filter(r=>plan==='合计'||r.plan===plan);
  if(!rows.length)continue;
  for(const v of variants){
   const arms=rows.map(r=>r.arms[v]),controls=rows.map(r=>r.arms[v+'对照']);
   const median=leg=>{const vals=arms.map(a=>a.wallets[leg]).filter(x=>x!=null).sort((a,b)=>a-b);return vals[Math.floor((vals.length-1)/2)]};
   const wins=a=>[24,36,48].map(l=>a.filter(r=>r.max>=l).length);
   const diff=r=>Number(r.arms[v].max>=48)-Number(r.arms[v+'对照'].max>=48);
   lines.push([plan,v,rows.length,...wins(arms),...checkpoints.map(median),arms.filter(a=>a.wallets[35]!=null).length,sum(arms,'full'),sum(arms,'plays'),sum(arms,'hits'),sum(arms,'dependent'),
    (sum(arms,'silver')/rows.length).toFixed(2),(sum(arms,'aurora')/rows.length).toFixed(2),
    ...(v==='常规'?Array(6).fill(''):[...wins(controls),(100*(wins(arms)[2]-wins(controls)[2])/rows.length).toFixed(2),...interval(rows,diff)])]);
  }
 }
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'coating.csv'),lines.map(r=>r.join(',')).join('\n')+'\n');
 fs.mkdirSync(path.join(dir,'.cache'),{recursive:true});
 fs.writeFileSync(path.join(dir,'.cache','coating.json.gz'),require('node:zlib').gzipSync(JSON.stringify(data)));
}
if(require.main===module){
 if(isMainThread){
  const n=Number(process.argv[2]||100),prefix=process.argv[3]||'MINT',dir=process.argv[4]||path.join(__dirname,'economy');
  assert.ok(Number.isSafeInteger(n)&&n>0&&/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)));
  const step=Math.min(n,5),all=[];let received=0;
  for(let start=0;start<step;start++){
   const w=new Worker(__filename,{workerData:{n,prefix,start,step}});
   w.on('message',([i,rs])=>{
    all[i]=rs;
    if(++received===n){const data=all.flat();summarize(data,dir);console.log(n,prefix,data.length,'checkpoints',data.length*7,'continuations');}
   });
  }
 }else{
  const {start,step,n,prefix}=workerData;
  for(let i=start;i<n;i+=step)parentPort.postMessage([i,plans.map(p=>sample(prefix+i,p)).filter(Boolean)]);
 }
}
module.exports={alternate,variants,sample,shop,diagnosticEngine};
