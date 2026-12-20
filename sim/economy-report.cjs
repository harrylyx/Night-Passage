'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {policies,stops}=require('./economy.cjs');
const sum=(rows,f)=>rows.reduce((s,r)=>s+Number(f(r)),0);
const avg=(rows,f,m=1)=>rows.length?+(m*sum(rows,f)/rows.length).toFixed(3):null;
const count=(rows,f)=>rows.filter(f).length;
const quantile=(rows,p)=>rows.length?rows.map(r=>r.left).sort((a,b)=>a-b)[Math.ceil(rows.length*p)-1]:null;
// Paired uncertainty by seed. Keep all strategies from the same seed together.
function interval(rows,delta){
 const values=new Map(),mean=sum(rows,delta)/rows.length;
 for(const r of rows)values.set(r.seed,(values.get(r.seed)||0)+delta(r)-mean);
 if(values.size<2)return [null,null];
 const se=Math.sqrt(values.size/(values.size-1)*sum([...values.values()],v=>v*v))/rows.length;
 return [-1,1].map(sign=>+((mean+sign*1.96*se)*100).toFixed(2));
}
function paired(rows,step){
 const diff=r=>Number(r.alt.max>=step)-Number(r.ref.max>=step);
 const [lo,hi]=interval(rows,diff);
 return {['通过'+step]:count(rows,r=>r.alt.max>=step),['对照通过'+step]:count(rows,r=>r.ref.max>=step),
  ['增胜'+step]:count(rows,r=>diff(r)>0),['减胜'+step]:count(rows,r=>diff(r)<0),
  ['差值'+step]:avg(rows,diff,100),['下界'+step]:lo,['上界'+step]:hi};
}
function summarize(data){
 const plans=['合计',...new Set(data.map(r=>r.plan))],out={ledger:[],policy:[],choice:[]};
 for(const plan of plans){
  const runs=data.filter(r=>plan==='合计'||r.plan===plan);
  const flow=runs.flatMap(r=>r.flow);
  for(let leg=1;leg<36;leg++){
   const rows=flow.filter(r=>r.leg===leg);
   const row={路线:plan,航段:leg,开局:runs.length,访问:rows.length};
   for(const [i,k] of ['开段','基础','剩余出牌','利息','船具奖励','其他牌局收入','奇遇','出售','弃牌费','船具','课程','船坞','船体','收入','支出','进港','离港'].entries()){
    const key=['start','pay','spare','interest','extra','other','event','sale','toll','gear','lesson','yard','hull','income','spent','arrival','left'][i];
    row[k]=avg(rows,r=>r[key]);
   }
   out.ledger.push({...row,余额中位数:quantile(rows,.5),余额P90:quantile(rows,.9),满息本金占比:avg(rows,r=>r.left>=r.ceiling,100),改装全部完成:avg(rows,r=>r.rig===3,100)});
  }
  for(const p of policies){
   const rows=runs.filter(r=>r.variants[p]).map(r=>({seed:r.seed,alt:r.variants[p],ref:r.variants['常规']}));
   if(!rows.length)continue;
   out.policy.push({路线:plan,策略:p,开局:runs.length,样本:rows.length,种子数:new Set(rows.map(r=>r.seed)).size,
    ...paired(rows,24),...paired(rows,30),...paired(rows,36),
    平均通过:avg(rows,r=>r.alt.max),直接过关率:+(100*sum(rows,r=>r.alt.instant)/sum(rows,r=>r.alt.late)).toFixed(2),
    通关结算余额:avg(rows.filter(r=>r.alt.through24!==null),r=>r.alt.through24),平均极光:avg(rows,r=>r.alt.coatings),平均风契:avg(rows,r=>r.alt.spells),
    平均累计利息:avg(rows,r=>r.alt.interest)});
  }
  for(const stop of stops){
   const sources=runs.flatMap(r=>r.forks.filter(f=>f.stop===stop).map(f=>({...f,seed:r.seed})));
   const comparisons=[['分项可买',sources,null],['同一批',sources.filter(r=>r.choices['舷窗']&&r.choices['极光']),['课程','镀银','鎏金','极光','换货','舷窗','风契']]];
   if(stop===21)comparisons.push(['可重铸',sources.filter(r=>r.choices['重铸20']),['换货','极光','重铸12','重铸20']]);
   for(const [mode,group,keys] of comparisons){
    for(const k of keys||new Set(sources.flatMap(f=>Object.keys(f.choices)))){
     if(k==='存钱')continue;
     const rows=group.filter(r=>r.choices[k]).map(r=>({seed:r.seed,ref:r.choices['存钱'],alt:r.choices[k]}));
     if(!rows.length)continue;
     const d=r=>r.alt.first.direct-r.ref.first.direct;
     const [lo,hi]=interval(rows,d);
     out.choice.push({路线:plan,通过航段:stop,口径:mode,购买:k,到港:sources.length,样本:rows.length,种子数:new Set(rows.map(r=>r.seed)).size,
      平均净价:avg(rows,r=>r.alt.cost),获得新船具:sum(rows,r=>r.alt.changed),
      下段过关:sum(rows,r=>r.alt.first.clear),存钱下段过关:sum(rows,r=>r.ref.first.clear),
      直接过关:avg(rows,r=>r.alt.first.direct,100),存钱直接过关:avg(rows,r=>r.ref.first.direct,100),直接过关差值:avg(rows,d,100),直接下界:lo,直接上界:hi,
      下段出牌差:avg(rows,r=>r.alt.first.plays-r.ref.first.plays),下段利息差:avg(rows,r=>r.alt.first.interest-r.ref.first.interest),
      ...paired(rows,24),...paired(rows,30),...paired(rows,36),平均多过段数:avg(rows,r=>r.alt.max-r.ref.max)});
    }
   }
  }
 }
 out.meta={starts:data.length,seeds:new Set(data.map(r=>r.seed)).size,variants:sum(data,r=>Object.keys(r.variants).length),
  forks:sum(data,r=>sum(r.forks,f=>Object.keys(f.choices).length)),visits:sum(data,r=>r.flow.length),first:data[0].seed,last:data.at(-1).seed};
 return out;
}
function report(dir){
 const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,'.cache','samples.json.gz'))));
 const out=summarize(data);
 for(const key of ['ledger','policy','choice']){
  const rows=out[key];
  if(!rows.length)continue;
  fs.writeFileSync(path.join(dir,key+'.csv'),[Object.keys(rows[0]),...rows.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n');
 }
 console.log(out.meta);
}
if(require.main===module)report(process.argv[2]||path.join(__dirname,'economy'));
module.exports={summarize,interval};
