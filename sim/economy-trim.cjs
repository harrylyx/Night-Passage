'use strict';
// 3.3: 2x2 test after 36. Keep permits and reserve identical within each plan.
// The straight pilot already removes two cards per visit, so exclude that plan.
const {isMainThread,Worker,parentPort,workerData}=require('node:worker_threads');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {plans}=require('./economy.cjs'),{run}=require('../tests/routes.cjs'),F=require('../rules/fleet');
const {interval}=require('./economy-report.cjs'),{shop}=require('./economy-coating.cjs'),{purchases}=require('./economy-order.cjs');
const arms=[['不精简不淬钢',false,false],['只精简',true,false],['只淬钢加赤印',false,true],['精简后淬钢加赤印',true,true]];
const routes=plans.filter(p=>p[0]!=='顺子');
function trial(plan,seed){
 const reserve=plan[0]==='金库'?60:25;
 const store=s=>shop(F,s,plan,s.leg<11?'常规':'银转极光');
 const base=run(plan,seed,null,{through:36,shop:store});
 if(base.maxLeg!==36)return [];
 return arms.map(([name,trim,steel])=>{
  let deck='',red='',steelCount='',holds='',sum=0,hands=0;
  const end=run(plan,seed,(s,p)=>{
   if(s.leg>=54&&s.leg<60&&s.round===1){
    hands++;
    sum+=p.steps.filter(t=>t.name.endsWith('淬钢')).length;
   }
  },{through:90,initial:structuredClone(base),shop(s){
   store(s);purchases(s,{wait:true,reserve,trim,noSteel:!steel});
   if(s.leg===58){
    deck=s.deck.length;red=s.deck.filter(c=>c.mark===1).length;steelCount=s.deck.filter(c=>c.temper===1).length;
   }
  }});
  assert.ok(end.status==='lost'||end.maxLeg===90);
  if(hands===6)holds=sum/6;
  return {seed,路线:plan[0],方案:name,保留:reserve,通过:end.maxLeg,第60段牌库:deck,淬钢:steelCount,赤印:red,第55至60段首手平均淬钢触发:holds};
 });
}
function save(data,dir){
 const results=[],effects=[];
 for(const [name] of routes){
  const group=data.filter(r=>r.路线===name);
  if(!group.length)continue;
  const sets=arms.map(([k])=>group.filter(r=>r.方案===k));
  const same=sets[0].map((r,i)=>i).filter(i=>sets.every(rs=>rs[i].第55至60段首手平均淬钢触发!==''));
  const legs=[48,60,72,84,90];
  for(const rows of sets){
   const avg=k=>same.length?+(same.reduce((n,i)=>n+rows[i][k],0)/same.length).toFixed(3):'';
   results.push({路线:name,方案:rows[0].方案,保留:rows[0].保留,通过36:rows.length,...Object.fromEntries(legs.map(l=>['通过'+l,rows.filter(r=>r.通过>=l).length])),
    四组均出牌至60:same.length,同批平均牌库:avg('第60段牌库'),同批平均淬钢:avg('淬钢'),同批平均赤印:avg('赤印'),同批首手平均淬钢触发:avg('第55至60段首手平均淬钢触发')});
  }
  for(const leg of legs){
   const pairs=sets[0].map(({seed},i)=>{
    assert.ok(sets.every(rows=>rows[i].seed===seed));
    const [a,b,c,d]=sets.map(rows=>Number(rows[i].通过>=leg));
    return {seed,无淬钢时精简:b-a,有淬钢时精简:d-c,大牌库加淬钢:c-a,精简后加淬钢:d-b,交互差值:d-c-b+a};
   });
   for(const k of Object.keys(pairs[0]).slice(1)){
    const [lo,hi]=interval(pairs,r=>r[k]);
    effects.push({路线:name,航段:leg,项目:k,样本:pairs.length,差值百分点:+(pairs.reduce((n,r)=>n+r[k],0)*100/pairs.length).toFixed(2),下界:lo,上界:hi});
   }
  }
 }
 fs.mkdirSync(dir,{recursive:true});
 for(const [file,rows] of [['trim',results],['trim-effects',effects],['trim-pairs',data]])fs.writeFileSync(path.join(dir,file+'.csv'),[Object.keys(rows[0]),...rows.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n');
}
if(require.main===module){
 if(isMainThread){
  const dir=process.argv[2]||path.join(__dirname,'economy'),all=[];let count=0;
  for(let i=0;i<5;i++)new Worker(__filename,{workerData:i}).on('message',([j,rows])=>{
   all[j]=rows;if(++count%20===0)console.log(count,80);
   if(count===80)save(all.flat(),dir);
  });
 }else for(let j=workerData;j<80;j+=5)parentPort.postMessage([j,routes.flatMap(plan=>trial(plan,'TRIM'+j))]);
}
module.exports={trial,arms};
