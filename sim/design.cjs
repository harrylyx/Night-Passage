// Matched voyages and counterfactual shopping decisions, using the playable engine.
'use strict';
const {isMainThread,Worker,parentPort,workerData}=require('node:worker_threads');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {run,plans}=require('../tests/routes.cjs'),fleet=require('../rules/fleet'),lab=require('../lab/conditions');
const flush=['同花',5,'dyehouse coral foam surge heart flare geyser school chart compass'];
const pair=['对子',1,'pearl duet rope habit chart anchor lantern helm chain compass flare'];
const straight=['顺子',4,'gap sextant harpoon stride school chart compass chain helm'];
const arms=Object.keys(lab.arms);
const strategies=[flush,pair,plans[1],straight];
const decisions=['自选同花','染两张','存钱'];
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
const mean=(rows,k)=>rows.length?+(sum(rows,k)/rows.length).toFixed(3):'';
const pct=(rows,k)=>rows.length?+(100*sum(rows,k)/rows.length).toFixed(2):'';
function voyage(plan,arm,seed,{initial,checkpoints}={}){
 const F=lab.engine(fleet,arm),stages=[];
 let row,streak=0,longest=0;
 const g=run(plan,seed,(g,p)=>{
  row.plays++;
  if(g.round===1){
   row.direct=+(!g.discards&&p.points>=g.goal);
   row.ratio=p.points/g.goal;
   row.ten=+(row.ratio>=10);
   if(g.leg>=12){streak=row.direct?streak+1:0;longest=Math.max(streak,longest);}
  }
  row.discards=g.discards;
  row.clear=+(g.score>=g.goal);
  row.spare=row.clear?g.plays:0;
  row.interest=g.win?.interest||0;
  row.coins=g.coins;
  row.focus=+(row.clear&&p.h===plan[1]);
 },{
  engine:F,initial,
  onDecision(g){
   if(row?.leg===g.leg)return;
   row={leg:g.leg,plays:0,goal:g.goal,hearts:g.deck.filter(c=>c.s===1).length,level:g.levels[plan[1]],start:g.coins};
   stages.push(row);
  },
  beforeLesson(g){
   if(checkpoints&&[2,8,14,20].includes(g.leg)&&g.coins>=4&&g.deck.filter(c=>c.s!==1).length>=2){
    checkpoints.push(structuredClone(g));
   }
   row.budget=g.coins;
  },
  onDepart(g){row.dyes=g.dyes||0;row.leave=g.coins;}
 });
 assert.ok(['lost','victory'].includes(g.status),seed);
 const late=stages.filter(s=>s.leg>=12);
 return {stages,won:+(g.status==='victory'),six:+(longest>=6),focus:+(g.status==='victory'&&sum(late,'focus')>=6)};
}
function branches(g){
 const original=lab.engine(fleet,'A');
 // Buy one fixed bundle or keep the money. No further purchases at this stop.
 return decisions.map((_,i)=>{
  const draft=structuredClone(g);
  if(i===0)assert.ok(fleet.supply(draft,'lesson',5));
  if(i===1)for(const c of draft.deck.filter(c=>c.s!==1).slice(0,2))assert.ok(original.yard(draft,'dye',c.id,1));
  assert.equal(draft.coins,g.coins-(i===2?0:4));
  assert.ok(fleet.next(draft));
  const result=voyage(flush,'A',g.seed,{initial:draft});
  return {...result.stages[0],won:result.won};
 });
}
function simulate(seed){
 const points=[],runs=[];
 for(const plan of strategies)for(const arm of plan===straight?['A']:arms){
  const result=voyage(plan,arm,seed,{checkpoints:plan===flush&&arm==='A'?points:null});
  runs.push({...result,plan:plan[0],arm});
 }
 return {runs,forks:points.map(g=>({leg:g.leg,rows:branches(g)}))};
}
function write(results,dir){
 const save=(name,rows)=>fs.writeFileSync(path.join(dir,name+'.csv'),rows.map(a=>a.join(',')).join('\n')+'\n');
 const totals=[['路线','条件','局数','通关','相对原价败转胜','相对原价胜转败','通关且后半至少六段目标牌型收尾','后半连续六段直接过关局数','后半到达','直接过关%','首手十倍%','平均出牌','平均弃牌','平均开段金币','平均目标牌型等级','平均红桃数','末战到达','末战首手十倍%']];
 const stages=[['路线','条件','航段','目标','到达','通过','直接过关%','首手十倍%','首手倍数P10','P50','P90','平均出牌','平均弃牌','平均开段金币','平均利息含失败','平均目标牌型等级','平均红桃数','购物后离港次数','平均离港金币','平均本港染色数']];
 for(const [i,{plan,arm}] of results[0].runs.entries()){
  const runs=results.map(r=>r.runs[i]);
  const base=results.map(r=>r.runs.find(t=>t.plan===plan&&t.arm==='A'));
  const all=runs.flatMap(r=>r.stages),late=all.filter(s=>s.leg>=12),final=all.filter(s=>s.leg===23);
  totals.push([plan,arm,runs.length,sum(runs,'won'),runs.filter((r,j)=>r.won&&!base[j].won).length,runs.filter((r,j)=>!r.won&&base[j].won).length,sum(runs,'focus'),sum(runs,'six'),late.length,pct(late,'direct'),pct(late,'ten'),...['plays','discards','start','level','hearts'].map(k=>mean(late,k)),final.length,pct(final,'ten')]);
  for(let leg=0;leg<24;leg++){
   const rows=all.filter(s=>s.leg===leg).sort((a,b)=>a.ratio-b.ratio),left=rows.filter(s=>s.leave!==undefined);
   stages.push([plan,arm,leg+1,rows[0]?.goal,rows.length,sum(rows,'clear'),pct(rows,'direct'),pct(rows,'ten'),...[.1,.5,.9].map(q=>rows[Math.floor((rows.length-1)*q)]?.ratio.toFixed(3)),...['plays','discards','start','interest','level','hearts'].map(k=>mean(rows,k)),left.length,mean(left,'leave'),mean(left,'dyes')]);
  }
 }
 const purchases=[['通过航段后','选择','相同港口数','下段通过','下段直接过关%','下段平均出牌','下段平均弃牌','下段平均利息含失败','下段过关平均余额','本局通关','相对升级败转胜','相对升级胜转败']];
 for(const leg of [2,8,14,20]){
  const data=results.flatMap(r=>r.forks.filter(f=>f.leg===leg));
  for(const [i,name] of decisions.entries()){
   const rows=data.map(f=>f.rows[i]);
   purchases.push([leg+1,name,rows.length,sum(rows,'clear'),pct(rows,'direct'),mean(rows,'plays'),mean(rows,'discards'),mean(rows,'interest'),mean(rows.filter(r=>r.clear),'coins'),sum(rows,'won'),data.filter(f=>f.rows[i].won&&!f.rows[0].won).length,data.filter(f=>!f.rows[i].won&&f.rows[0].won).length]);
  }
 }
 fs.mkdirSync(dir,{recursive:true});
 save('voyages',totals);save('stages',stages);save('purchases',purchases);
 console.log(results.length,'seeds',results.length*results[0].runs.length,'voyages',results.reduce((n,r)=>n+r.forks.length*3,0),'continuations');
}
if(!isMainThread&&require.main===module){
 const {start,step,n,prefix}=workerData;
 for(let i=start;i<n;i+=step)parentPort.postMessage([i,simulate(prefix+i)]);
}else if(require.main===module){
 const n=Number(process.argv[2]||500),prefix=process.argv[3]||'WAKE',dir=process.argv[4]||path.join(__dirname,'design');
 assert.ok(Number.isSafeInteger(n)&&n>0&&/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)));
 const step=Math.min(n,5),results=[];
 let received=0;
 for(let start=0;start<step;start++){
  const worker=new Worker(__filename,{workerData:{start,step,n,prefix}});
  worker.on('message',([i,row])=>{
   results[i]=row;
   if(++received===n)write(results,dir);
  });
 }
}
module.exports={voyage,branches,strategies};
