// A controlled equipment swap on identical real decks, before the next deal.
// This measures immediate effects only, independent of availability and cost.
'use strict';
const {isMainThread,Worker,parentPort,workerData}=require('node:worker_threads');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const F=require('../rules/fleet'),{run}=require('../tests/routes.cjs'),{strategies}=require('./design.cjs');
const original=require('../lab/conditions').engine(F,'A');
const masks=Array.from({length:255},(_,i)=>Array.from({length:8},(_,j)=>j).filter(j=>(i+1)&(1<<j))).filter(a=>a.length<=5);
function opening(source,items){
 const g=structuredClone(source);
 g.items=items;g.finish={};g.tide=Math.min(g.tide,F.cap(g));
 assert.ok(F.next(g));
 const boost=g.tide>=3&&g.hazard!=='silence';
 let best,ids;
 for(const m of masks){
  const pick=m.map(i=>g.hand[i]),p=F.preview(g,pick,boost);
  if(!p.err&&(!best||p.points>best.points)){best=p;ids=pick;}
 }
 assert.ok(best&&F.play(g,ids,boost));
 return {score:best.points,clear:+(best.points>=g.goal),coins:g.coins-source.coins,tide:g.tide,plays:g.plays,throws:g.throws,scrolls:g.scrolls.length};
}
function positions(n,prefix){
 const out=[[],[],[]];
 for(let i=0;i<n;i++)for(const plan of strategies){
  const legs=[2+i%5,9+i%6,19+i%6];
  run(plan,prefix+i,null,{engine:original,onDepart(g){
   const phase=legs.indexOf(g.leg+2);
   if(phase>=0)out[phase].push(structuredClone(g));
  }});
 }
 return out;
}
function compare(rows,ref){
 const n=rows.length;
 if(!n)return Array(9).fill('');
 const ratios=rows.map((r,i)=>r.score/ref[i].score).sort((a,b)=>a-b);
 const delta=k=>+(rows.reduce((s,r,i)=>s+r[k]-ref[i][k],0)/n).toFixed(3);
 return [ratios[Math.floor(.5*(n-1))].toFixed(3),ratios[Math.floor(.9*(n-1))].toFixed(3),
 rows.filter((r,i)=>r.clear&&!ref[i].clear).length,rows.filter((r,i)=>!r.clear&&ref[i].clear).length,...['coins','tide','plays','throws','scrolls'].map(delta)];
}
function measure(sources,phase){
 const sim=items=>sources.map(g=>opening(g,items));
 const n=sources.length,empty=sim([]),out=[];
 const write=(kind,name,slot,items,rows,base)=>out.push([phase,kind,name,slot?F.relics[slot][0]:'',items.map(k=>F.relics[k][0]).join(' → '),items.reduce((a,k)=>a+F.relics[k][1],0),n,rows.filter(r=>r.clear).length,base.filter(r=>r.clear).length,...compare(rows,base)]);
 for(const k of Object.keys(F.relics))write('单件',F.relics[k][0],null,[k],sim([k]),empty);
 for(const {name,keys} of F.builds){
  const items=keys.slice();
  // Mirror the actual guide's placement advice for copy effects.
  const target=items.find(x=>['sovereign','salute','light'].includes(x));
  if(target&&items.includes('relay')){
   items.splice(items.indexOf('relay'),1);items.splice(items.indexOf(target),0,'relay');
  }
  const full=sim(items);
  write('整套',name,null,items,full,empty);
  for(const k of items)write('逐件移除',name,k,items,full,sim(items.filter(x=>x!==k)));
 }
 return out;
}
if(require.main===module){
 if(!isMainThread)parentPort.postMessage(measure(workerData.rows,workerData.phase));
 else{
  const n=Number(process.argv[2]||30),prefix=process.argv[3]||'RIG',dir=process.argv[4]||path.join(__dirname,'design');
  assert.ok(Number.isSafeInteger(n)&&n>0&&/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)));
  const rows=positions(n,prefix);
  const head=['阶段','对照','名称','移除项','完整顺序','完整原价合计','样本数','完整直接达标','对照直接达标','得分比P50','得分比P90','新增达标','失去达标','本手金币差','剩余潮能差','剩余出牌差','剩余弃牌差','航令数差'];
  Promise.all(rows.map((batch,i)=>new Promise((resolve,reject)=>{
   const worker=new Worker(__filename,{workerData:{rows:batch,phase:['2～6','9～14','19～24'][i]}});
   worker.on('message',resolve);worker.on('error',reject);
  }))).then(results=>{
   fs.mkdirSync(dir,{recursive:true});
   fs.writeFileSync(path.join(dir,'gear.csv'),[head,...results.flat()].map(r=>r.join(',')).join('\n')+'\n');
   console.log('positions',rows.map(a=>a.length),'rows',results.flat().length);
  });
 }
}
module.exports={opening,positions,measure};
