// Start extra purchases only after clearing stage 36 in the silver-to-aurora arm.
'use strict';
const {run,buyGear}=require('./economy-base.cjs'),F=require('./economy-base.cjs').fleet;
const {shop}=require('./economy-coating.cjs'),{plans}=require('./economy.cjs');
const {interval}=require('./economy-report.cjs');
const {isMainThread,Worker,parentPort,workerData}=require('node:worker_threads');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const options=['继续原策略','每港风契','副桅','远望台','换货','副桅加远望台'];
function tail(source,plan,option){
 const initial=structuredClone(source);
 let spend=0,purse=null,casts=0,rolls=0,extra=0,observatory=0;
 const end=run(plan,source.seed,null,{initial,through:48,
  shop(s){
   shop(F,s,plan,'银转极光');
   const before=s.coins;
   if(option.includes('副桅')&&s.items.length===5&&!s.licenses.includes(0)&&s.coins>=30)assert.ok(F.license(s,0));
   if(option.includes('远望台')){
    if(!s.licenses.includes(6)&&s.coins>=26)assert.ok(F.license(s,6));
    if(s.licenses.includes(6)&&s.scrolls.length<2&&s.coins>=11)assert.ok(F.supply(s,'scroll',0));
   }
   if(option==='每港风契'&&s.coins>=13)assert.ok(F.supply(s,'scroll',6));
   if(option==='换货'&&s.coins>=13){
    assert.ok(F.reroll(s));rolls++;
    buyGear(F,s,plan[2].split(' '));
   }
   if(s.items.length===6)extra=1;
   if(s.scrolls.length===2)observatory=1;
   spend+=before-s.coins;
   if(s.leg===46)purse=s.coins;
  },
  onDecision(s){if(s.scrolls[0]===6){assert.ok(F.useScroll(s,0));spend+=2;casts++;}}
 });
 return {max:end.maxLeg,purse,spend,casts,rolls,extra,observatory};
}
function check(seed,plan){
 const source=run(plan,seed,null,{through:36,shop(s){shop(F,s,plan,s.leg<11?'常规':'银转极光')}});
 if(source.maxLeg<36)return null;
 const arms=Object.fromEntries(options.map(v=>[v,tail(source,plan,v)]));
 return {seed,plan:plan[0],arms};
}
function summarize(rows,dir){
 const original=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,'.cache','coating.json.gz'))));
 const matched=original.filter(r=>r.arms['银转极光'].max>=36);
 assert.equal(matched.length,rows.length);
 rows.forEach((r,i)=>{
  const init=matched[i],a=init.arms['银转极光'],b=r.arms[options[0]];
  assert.deepEqual([r.seed,r.plan,b.max,b.purse],[init.seed,init.plan,a.max,a.wallets[47]??null]);
 });
 const head=['路线','购买','样本','通过48','相对常规增胜','相对常规减胜','差值百分点','下界','上界','平均追加净支出','平均施放风契','平均换货','装过六件','满两份航令','各组均到47段','同批47段余额中位数','同批平均追加净支出'];
 const results=[head];
 for(const p of ['合计',...plans.map(x=>x[0])]){
  const group=rows.filter(r=>p==='合计'||r.plan===p);
  if(!group.length)continue;
  const same=group.filter(r=>options.every(k=>r.arms[k].purse!=null));
  for(const k of options){
   const diff=r=>Number(r.arms[k].max>=48)-Number(r.arms[options[0]].max>=48);
   const sum=(a,f)=>a.reduce((n,r)=>n+f(r),0);
   const avg=(attr,a=group)=>a.length?(sum(a,r=>r.arms[k][attr])/a.length).toFixed(2):'';
   const balances=same.map(r=>r.arms[k].purse).sort((a,b)=>a-b);
   results.push([p,k,group.length,group.filter(r=>r.arms[k].max>=48).length,group.filter(r=>diff(r)>0).length,group.filter(r=>diff(r)<0).length,(100*sum(group,diff)/group.length).toFixed(2),...interval(group,diff),avg('spend'),avg('casts'),avg('rolls'),sum(group,r=>r.arms[k].extra),sum(group,r=>r.arms[k].observatory),same.length,balances[Math.floor((same.length-1)/2)],avg('spend',same)]);
  }
 }
 fs.writeFileSync(path.join(dir,'endless.csv'),results.map(r=>r.join(',')).join('\n')+'\n');
 fs.writeFileSync(path.join(dir,'.cache','endless.json.gz'),zlib.gzipSync(JSON.stringify(rows)));
}
if(isMainThread){
 const n=Number(process.argv[2]||100),prefix=process.argv[3]||'MINT',dir=process.argv[4]||path.join(__dirname,'economy');
 assert.ok(Number.isSafeInteger(n)&&n>0&&/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)));
 const step=Math.min(5,n),all=[];let received=0;
 for(let start=0;start<step;start++){
  const w=new Worker(__filename,{workerData:{n,prefix,start,step}});
  w.on('message',([i,rs])=>{
   all[i]=rs;
   if(++received===n){const data=all.flat();summarize(data,dir);console.log(n,prefix,data.length,'checkpoints',data.length*options.length,'continuations');}
  });
 }
}else{
 const {start,step,n,prefix}=workerData;
 for(let i=start;i<n;i+=step)parentPort.postMessage([i,plans.map(p=>check(prefix+i,p)).filter(Boolean)]);
}
