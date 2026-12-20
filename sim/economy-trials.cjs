'use strict';
// Matched continuations from the same completed leg. Only the volley trial
// uses experimental scoring. The treasury trial uses public 3.2 moves.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {isMainThread,Worker,parentPort,workerData}=require('node:worker_threads');
const F=require('./economy-base.cjs').fleet,{run}=require('./economy-base.cjs');
const {plans}=require('./economy.cjs'),{interval}=require('./economy-report.cjs');
const {shop,alternate,diagnosticEngine}=require('./economy-coating.cjs');
const rules={'正式版':F,'至少三件本体':diagnosticEngine(3),'至少四件本体':diagnosticEngine(4),'仅本体':alternate,'镀层补足乘1.5':diagnosticEngine(5,1.5)};
const premium=diagnosticEngine(5,1.5,true);
const upgrades={
 '正式版银转极光':[F,'银转极光'],
 '补足乘1.5银转极光':[rules['镀层补足乘1.5'],'银转极光'],
 '极光计入银转极光':[premium,'银转极光'],
 '极光计入直买极光':[premium,'极光'],
 '极光计入只镀银':[premium,'镀银']
};
function volley(plan,base,engine,style='银转极光'){
 const stats={hands:0,hits:0,direct:0,ten:0,legs:0};
 const end=run(plan,base.seed,(s,p)=>{
  if(s.leg>=18&&s.leg<24){
   stats.hands++;
   stats.hits+=Number(p.steps.some(t=>t.name==='五件齐鸣'));
   if(s.round===1){
    stats.legs++;
    stats.direct+=Number(!s.discards&&p.points>=s.goal);
    stats.ten+=Number(p.points>=10*s.goal);
   }
  }
 },{initial:structuredClone(base),engine,through:48,shop:s=>shop(engine,s,plan,style)});
 assert.ok(end.status==='lost'||end.maxLeg===48);
 return {max:end.maxLeg,...stats};
}
function trial(kind,seed,plan){
 const start=kind==='treasury'?36:12;
 const base=run(plan,seed,null,{through:start,shop:s=>shop(F,s,plan,s.leg<11?'常规':'银转极光')});
 if(base.maxLeg<start)return null;
 if(kind==='upgrade')return Object.entries(upgrades).map(([name,args])=>({seed,plan:plan[0],name,...volley(plan,base,...args)}));
 const options=kind==='volley'?rules:treasury.options;
 const play=kind==='volley'?volley:treasury.play;
 return Object.entries(options).map(([name,opt])=>({seed,plan:plan[0],name,...play(plan,base,opt)}));
}
const pct=(x,n)=>n?+(100*x/n).toFixed(2):'';
const count=(rows,f)=>rows.filter(f).length;
function paired(rows,ref,leg){
 const diff=r=>Number(r.max>=leg)-Number(ref.get(r.seed+'-'+r.plan).max>=leg);
 const up=count(rows,r=>diff(r)>0),down=count(rows,r=>diff(r)<0);
 return [count(rows,r=>r.max>=leg),up,down,pct(up-down,rows.length),...interval(rows,diff)];
}
function save(dir,name,rows){
 const keys=Object.keys(rows[0]);
 assert.ok(rows.every(row=>keys.every(k=>row[k]!=null&&!String(row[k]).includes(','))));
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,name+'.csv'),[keys,...rows.map(row=>keys.map(k=>row[k]))].map(r=>r.join(',')).join('\n')+'\n');
}
function report(kind,data,dir){
 const isVolley=kind!=='treasury',options=kind==='upgrade'?upgrades:isVolley?rules:treasury.options;
 const names=Object.keys(options),legs=isVolley?[24,36,48]:treasury.legs;
 const summary=[];
 const identity=r=>r.seed+'-'+r.plan;
 for(const plan of ['合计',...new Set(data.map(r=>r.plan))]){
  if(!isVolley&&plan==='合计')continue;
  const all=data.filter(r=>plan==='合计'||r.plan===plan);
  const ref=new Map(all.filter(r=>r.name===names[0]).map(r=>[identity(r),r]));
  const common=new Set(ref.keys());
  for(const r of all)if(isVolley?r.legs!==6:r.wallet==='')common.delete(identity(r));
  for(const name of names){
   const rows=all.filter(r=>r.name===name),same=rows.filter(r=>common.has(identity(r)));
   assert.equal(rows.length,ref.size);assert.equal(same.length,common.size);
   const out={路线:plan,方案:name,样本:rows.length,种子:new Set(rows.map(r=>r.seed)).size};
   for(const leg of legs){
    const vals=paired(rows,ref,leg);
    ['通过','增胜','减胜','差值百分点','下界','上界'].forEach((k,i)=>out[k+leg]=vals[i]);
   }
   const sum=k=>same.reduce((t,r)=>t+r[k],0);
   if(isVolley)Object.assign(out,{各组均出牌至24:same.length,第19至24段出牌:sum('hands'),齐鸣占比:pct(sum('hits'),sum('hands')),不弃牌首手达标率:pct(sum('direct'),sum('legs')),首手十倍目标率:pct(sum('ten'),sum('legs'))});
   else Object.assign(out,treasury.extra(same));
   summary.push(out);
  }
 }
 save(dir,kind,summary);
 save(dir,kind+'-pairs',data);
}
function main(){
 if(isMainThread){
  const [kind='volley',nArg,prefix={volley:'BELL',upgrade:'GLOW',treasury:'VAULT'}[kind],dir=path.join(__dirname,'economy')]=process.argv.slice(2);
  const n=Number(nArg||{volley:150,upgrade:100,treasury:300}[kind]);
  assert.ok(['volley','upgrade','treasury'].includes(kind)&&Number.isSafeInteger(n)&&n>0&&/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)));
  const step=Math.min(n,5),all=[];let received=0;
  for(let start=0;start<step;start++){
   const worker=new Worker(__filename,{workerData:{start,step,n,prefix,kind}});
   worker.on('message',([i,rs])=>{
    all[i]=rs;
    if(++received%25===0)console.log(kind,received,'/',n);
    if(received===n){const data=all.flat();assert.ok(data.length);report(kind,data,dir);console.log(data.length,'continuations');}
   });
  }
 }else{
  const {start,step,n,prefix,kind}=workerData;
  const used=plans.filter(p=>kind!=='treasury'||p[0]==='金库');
  for(let i=start;i<n;i+=step)parentPort.postMessage([i,used.flatMap(p=>trial(kind,prefix+i,p)||[])]);
 }
}
const treasury=require('./economy-treasury.cjs');
if(require.main===module)main();
module.exports={volley,rules,trial,premium};
