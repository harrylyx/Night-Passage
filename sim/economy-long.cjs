// Independent seeds, longer horizon. From the same checkpoint, keep all
// equipment decisions enabled and vary discretionary spending only.
'use strict';
const {plans,follow}=require('./economy.cjs'),{run}=require('./economy-base.cjs');
const {isMainThread,Worker,parentPort,workerData}=require('node:worker_threads');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {interval}=require('./economy-report.cjs');
const policies=['常规','留25','镀银8','鎏金8','极光8','极光25','风契','极光风契'];
function check(seed,plan){
 const g=run(plan,seed,null,{through:12});
 if(g.maxLeg<12)return null;
 let checkpoint;
 run(plan,seed,null,{initial:g,through:13,beforeLesson(s){checkpoint=structuredClone(s)}});
 const max=policies.map(p=>follow(checkpoint,plan,p,null,48).max);
 return {seed,plan:plan[0],max};
}
function summarize(rows,dir){
 const summary=[['路线','策略','样本','种子数','通过24','通过30','通过36','通过39','通过42','通过45','通过48','平均通过上限48','相对常规增胜36','相对常规减胜36','36差值百分点','36下界','36上界','48差值百分点','48下界','48上界']];
 for(const plan of ['合计',...plans.map(x=>x[0])]){
  const rs=rows.filter(r=>plan==='合计'||r.plan===plan);
  if(!rs.length)continue;
  for(const [i,p] of policies.entries()){
   const delta=leg=>r=>Number(r.max[i]>=leg)-Number(r.max[0]>=leg);
   const avg=f=>+(rs.reduce((a,b)=>a+f(b),0)/rs.length).toFixed(3);
   summary.push([plan,p,rs.length,new Set(rs.map(r=>r.seed)).size,...[24,30,36,39,42,45,48].map(l=>rs.filter(r=>r.max[i]>=l).length),avg(r=>r.max[i]),rs.filter(r=>delta(36)(r)>0).length,rs.filter(r=>delta(36)(r)<0).length,
    ...[36,48].flatMap(l=>[avg(r=>delta(l)(r)*100),...interval(rs,delta(l))])]);
  }
 }
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'long.csv'),summary.map(r=>r.join(',')).join('\n')+'\n');
 fs.writeFileSync(path.join(dir,'long-pairs.csv'),[['种子','路线',...policies],...rows.map(r=>[r.seed,r.plan,...r.max])].map(r=>r.join(',')).join('\n')+'\n');
}
if(isMainThread){
 const n=Number(process.argv[2]||150),prefix=process.argv[3]||'DEEP',dir=process.argv[4]||path.join(__dirname,'economy');
 assert.ok(Number.isSafeInteger(n)&&n>0&&/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)));
 const step=Math.min(n,4),all=[];let received=0;
 for(let start=0;start<step;start++){
  const w=new Worker(__filename,{workerData:{n,prefix,start,step}});
  w.on('message',([i,rs])=>{
   all[i]=rs;
   if(++received===n){const data=all.flat();summarize(data,dir);console.log(n,prefix,data.length,'checkpoints',data.length*policies.length,'continuations');}
  });
 }
}else{
 const {start,step,n,prefix}=workerData;
 for(let i=start;i<n;i+=step)parentPort.postMessage([i,plans.map(p=>check(prefix+i,p)).filter(Boolean)]);
}
