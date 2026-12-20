'use strict';
// node sim/economy-order.cjs 100 KEEL
// Independent shop-policy check for the two routes with low 72-leg survival.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const F=require('./economy-base.cjs').fleet,{run}=require('./economy-base.cjs'),{plans}=require('./economy.cjs');
const {shop}=require('./economy-coating.cjs'),{invest}=require('./economy-treasury.cjs');
const {checkpoint}=require('./economy-steel.cjs'),{interval}=require('./economy-report.cjs');
const arms={
 '即时投资留8':{},
 '即时投资留25':{reserve:25},
 '先副桅远望台留8':{wait:true},
 '先副桅远望台留25':{wait:true,reserve:25},
 '先副桅远望台再精简留8':{wait:true,trim:true},
 '先副桅远望台再精简留25':{wait:true,trim:true,reserve:25}
};
function purchases(s,arm){
 const reserve=arm.reserve??8;
 invest(s,{rig:true,reserve});
 if(arm.wait&&(!s.licenses.includes(0)||!s.licenses.includes(6)||s.scrolls.length<2))return;
 invest(s,{yard:true,reserve});
 if(arm.trim){
  while(s.deck.length>24&&s.repairs<F.repairs(s)&&s.coins>=reserve+F.costs.remove){
   const card=s.deck.reduce((a,c)=>a.r<c.r?a:c);
   assert.ok(F.yard(s,'remove',card.id));
  }
  if(s.deck.length>24)return;
 }
 if(!arm.noSteel)invest(s,{steel:true,mark:true,reserve});
}
function play(plan,base,name){
 let mast='',tower='',full='',deck60='',steel60='',red60='';
 const end=run(plan,base.seed,null,{initial:structuredClone(base),through:90,shop(s){
  shop(F,s,plan,'银转极光');purchases(s,arms[name]);
  if(!mast&&s.licenses.includes(0))mast=s.leg+1;
  if(!tower&&s.licenses.includes(6))tower=s.leg+1;
  if(!full&&mast&&tower&&s.scrolls.length===2)full=s.leg+1;
  if(s.leg===58){
   deck60=s.deck.length;steel60=s.deck.filter(c=>c.temper===1).length;red60=s.deck.filter(c=>c.mark===1).length;
  }
 }});
 assert.ok(end.status==='lost'||end.maxLeg===90);
 return {种子:base.seed,路线:plan[0],方案:name,已通过:end.maxLeg,副桅购入段:mast,远望台购入段:tower,双证两航令段:full,第60段牌库:deck60,淬钢数:steel60,赤印数:red60,失败风暴:end.status==='lost'?end.hazard||'非风暴':'到达上限'};
}
const used=plans.filter(x=>['同花','对子'].includes(x[0]));
function batch(seed,plan){
 const base=checkpoint(plan,seed);if(base.maxLeg<36)return [];
 return Object.keys(arms).map(name=>play(plan,base,name));
}
function save(data,dir){
 const rows=[];
 for(const [plan] of used){
  const all=data.filter(r=>r.路线===plan);
  if(!all.length)continue;
  const ref=new Map(all.filter(r=>r.方案===Object.keys(arms)[0]).map(r=>[r.种子,r.已通过]));
  for(const name of Object.keys(arms)){
   const sample=all.filter(r=>r.方案===name);
   assert.equal(sample.length,ref.size);
   const out={路线:plan,方案:name,过36样本:sample.length,到48前双证两航令:sample.filter(r=>r.双证两航令段&&r.双证两航令段<48).length};
   for(const n of [48,60,72,84,90]){
    const delta=r=>Number(r.已通过>=n)-Number(ref.get(r.种子)>=n);
    const up=sample.filter(r=>delta(r)>0).length,down=sample.filter(r=>delta(r)<0).length;
    const v=[sample.filter(r=>r.已通过>=n).length,up,down,+(100*(up-down)/sample.length).toFixed(2),...interval(sample.map(r=>({...r,seed:r.种子})),delta)];
    ['通过','增胜','减胜','差值百分点','下界','上界'].forEach((k,i)=>out[k+n]=v[i]);
   }
   rows.push(out);
  }
 }
 fs.mkdirSync(dir,{recursive:true});
 for(const [file,rs] of [['order',rows],['order-pairs',data]])fs.writeFileSync(path.join(dir,file+'.csv'),[Object.keys(rs[0]),...rs.map(Object.values)].map(row=>row.join(',')).join('\n')+'\n');
}
if(require.main===module){
 if(isMainThread){
  const n=Number(process.argv[2]||100),prefix=process.argv[3]||'KEEL',dir=process.argv[4]||path.join(__dirname,'economy');
  assert.ok(Number.isSafeInteger(n)&&n>0&&/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)));
  const step=Math.min(5,n),data=[];let received=0;
  for(let start=0;start<step;start++){
   const w=new Worker(__filename,{workerData:{start,step,n,prefix}});
   w.on('message',([i,rows])=>{
    data[i]=rows;
    if(++received%25===0)console.log(received,'/',n);
    if(received===n){console.log(data.flat().length,'continuations');save(data.flat(),dir);}
   });
  }
 }else{
  const {start,step,n,prefix}=workerData;
  for(let i=start;i<n;i+=step)parentPort.postMessage([i,used.flatMap(plan=>batch(prefix+i,plan))]);
 }
}
module.exports={play,arms,purchases};
