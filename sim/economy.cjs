// 3.2: matched economic decisions. Only the explicitly labelled reforge is hypothetical.
'use strict';
const F=require('./economy-base.cjs').fleet,{strategies}=require('./design.cjs');
const {run,buyGear,improve}=require('./economy-base.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const plans=[...strategies,['金库',1,'chest coin broker ink diamond pearl rope chart anchor lantern helm chain compass']];
const policies=['常规','停购','留25','极光8','极光25','风契','极光风契'];
const stops=[15,21,23,24];
const options=['存钱','课程','染色','镀银','鎏金','极光','换货','舷窗','改装','风契','重铸12','重铸20'];
const cap=36;
function finish(g,grade){
 const k=g.items.find(k=>!g.finish[k]);
 return k!==undefined&&F.polish(g,k,grade);
}
function decide(g,plan,option){
 const [,h,list]=plan,order=list.split(' ');
 switch(option){
  case '存钱':return true;
  case '课程':{
   const i=g.stock.findIndex(x=>x?.type==='lesson'&&x.k===h);
   return i<0?F.supply(g,'lesson',h):F.buy(g,i);
  }
  case '染色':return h!==4&&F.yard(g,'dye',g.deck.find(c=>c.s!==1)?.id,1);
  case '镀银':case '鎏金':case '极光':return finish(g,['','镀银','鎏金','极光'].indexOf(option));
  case '换货':if(!F.reroll(g))return false;buyGear(F,g,order);return true;
  case '舷窗':return F.license(g,1);
  case '改装':return F.refitShip(g);
  case '风契':return g.coins>=5&&F.supply(g,'scroll',6);
  case '重铸12':case '重铸20':{
   // Model one direct exchange only. No sale, refund, RNG draw or new slot.
   const cost=Number(option.slice(2));
   if(g.coins<cost||g.items.length<F.capacity(g))return false;
   const ranks=g.items.map(k=>order.indexOf(k)),worst=Math.max(...ranks);
   const key=order.slice(0,worst).find(k=>!g.items.includes(k));
   if(!key)return false;
   const i=ranks.indexOf(worst);
   delete g.finish[g.items[i]];g.items[i]=key;g.tide=Math.min(g.tide,F.cap(g));
   g.coins-=cost;if(!g.coins)g.broke++;
   return true;
  }
  default:throw Error(option);
 }
}
function spend(g,h,policy){
 if(policy==='停购')return;
 // The protected balance applies only to courses, yard and hull after ordinary equipment.
 const reserve=policy==='留25'?25:0;
 const E=reserve?{
  buy:(g,i)=>g.coins>=reserve+g.stock[i].price&&F.buy(g,i),
  supply:(g,t,k)=>g.coins>=reserve+4&&F.supply(g,t,k),
  yard:(g,op,i,v)=>g.coins>=reserve+F.costs[op]&&F.yard(g,op,i,v),
  rigging:F.rigging,refitShip:g=>g.coins>=reserve+F.rigging[g.rig][1]&&F.refitShip(g)
 }:F;
 improve(E,g,h,1);
 if(policy.includes('风契')&&(g.leg+2)%3===0&&g.coins>=5)assert.ok(F.supply(g,'scroll',6));
 const grade=policy==='镀银8'?1:policy==='鎏金8'?2:policy.includes('极光')?3:0;
 if(grade&&g.coins>=4*grade+(policy==='极光25'?25:8))finish(g,grade);
}
function follow(source,plan,policy,choice,limit=cap){
 const g=structuredClone(source),start=g.leg+2,coins=g.coins;
 if(choice){
  if(!decide(g,plan,choice))return null;
 }else spend(g,plan[1],policy);
 const cost=coins-g.coins+(choice==='风契'?2:0);
 const changed=+g.items.some(k=>!source.items.includes(k));
 assert.ok(F.next(g));
 let spells=0,coatings=0,late=0,instant=0,interest=0,through24=null,first;
 const afterShopping=g=>{const f=Object.keys(g.finish).length;spend(g,plan[1],policy);coatings+=Object.keys(g.finish).length-f};
 coatings=Object.keys(g.finish).length;
 const end=run(plan,g.seed,(s,p)=>{
  if(s.round===1&&s.leg<24){late++;instant+=!s.discards&&p.points>=s.goal;}
  if(s.win)interest+=s.win.interest;
  if(s.status!=='play'){
   if(!first)first={clear:+!!s.win,direct:+(s.round===1&&!s.discards&&!!s.win),plays:s.round,interest:s.win?.interest||0};
   if(s.leg===23&&s.win)through24=s.coins;
  }
 },{
  through:limit,initial:g,shop:afterShopping,
  onDecision(s){
   if(s.scrolls[0]===6){assert.ok(F.useScroll(s,0));spells++;}
  }
 });
 assert.ok(first&&first.clear===+(end.maxLeg>=start));
 assert.ok(end.status==='lost'||end.maxLeg===limit);
 return {first,cost,changed,spells,coatings,late,instant,interest,through24,max:end.maxLeg};
}
function sample(seed,plan){
 const checkpoints={},flow=[];
 let row;
 // Classify actual successful transactions, including trade-ins and storm tolls.
 const engine={...F};
 for(const op of ['buy','supply','yard','sell','refitShip','encounter','discard','play']){
  engine[op]=(g,...args)=>{
   const before=g.coins,kind=op==='buy'?g.stock[args[0]]?.type:args[0];
   const result=F[op](g,...args);if(!result)return result;
   const d=g.coins-before;
   if(op==='play'){
    const w=g.win;row.other+=d-(w?.sum||0);
    if(w)Object.assign(row,{pay:w.pay,spare:w.spare,interest:w.interest,extra:w.extra,arrival:g.coins});
   }else if(op==='discard')row.toll-=d;
   else if(op==='sell')row.sale+=d;
   else if(op==='encounter')row.event+=d;
   else if(op==='yard')row.yard-=d;
   else if(op==='refitShip')row.hull-=d;
   else if(kind==='lesson')row.lesson-=d;
   else row.gear-=d;
   return result;
  };
 }
 const g=run(plan,seed,null,{
  engine,through:cap,
  onDecision(s){
   if(row?.leg===s.leg+1)return;
   row={leg:s.leg+1,start:s.coins,pay:0,spare:0,interest:0,extra:0,other:0,event:0,sale:0,toll:0,gear:0,lesson:0,yard:0,hull:0};
  },
  beforeLesson(s){
   if([12,...stops].includes(s.leg+1))checkpoints[s.leg+1]=structuredClone(s);
  },
  onDepart(s){
   const r=row;
   r.income=r.pay+r.spare+r.interest+r.extra+r.other+r.event+r.sale;
   r.spent=r.toll+r.gear+r.lesson+r.yard+r.hull;
   r.left=s.coins;r.rig=s.rig;r.ceiling=s.items.includes('broker')?60:25;
   assert.equal(r.start+r.income-r.spent,r.left);
   assert.equal(r.start+r.pay+r.spare+r.interest+r.extra+r.other-r.toll,r.arrival);
   flow.push(r);
  }
 });
 assert.ok(g.status==='lost'||g.maxLeg===cap);
 const variants={},forks=[];
 if(checkpoints[12]){
  for(const policy of policies)variants[policy]=follow(checkpoints[12],plan,policy);
  assert.equal(variants['常规'].max,g.maxLeg);
 }
 for(const stop of stops){
  const s=checkpoints[stop];if(!s)continue;
  const choices={};
  for(const option of options){
   if(option.startsWith('重铸')&&stop!==21)continue;
   const record=follow(s,plan,'常规',option);
   if(record)choices[option==='改装'?F.rigging[s.rig][0]:option]=record;
  }
  forks.push({stop,budget:s.coins,choices});
 }
 return {seed,plan:plan[0],max:g.maxLeg,flow,variants,forks};
}
function generate(n,prefix,dir){
 assert.ok(Number.isSafeInteger(n)&&n>0&&/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)));
 fs.mkdirSync(path.join(dir,'.cache'),{recursive:true});
 const step=Math.min(5,n),data=[];
 let received=0;
 for(let start=0;start<step;start++){
  const worker=new Worker(__filename,{workerData:{start,step,n,prefix}});
  worker.on('message',([i,rows])=>{
   data[i]=rows;
   if(++received%25===0)console.log(received,'/',n);
   if(received===n){
    const bytes=require('node:zlib').gzipSync(JSON.stringify(data.flat()));
    fs.writeFileSync(path.join(dir,'.cache','samples.json.gz'),bytes);
    console.log('done',prefix,n,dir);
   }
  });
 }
}
if(require.main===module){
 if(isMainThread)generate(Number(process.argv[2]||200),process.argv[3]||'GOLD',process.argv[4]||path.join(__dirname,'economy'));
 else{
  const {start,step,n,prefix}=workerData;
  for(let i=start;i<n;i+=step)parentPort.postMessage([i,plans.map(plan=>sample(prefix+i,plan))]);
 }
}
module.exports={plans,policies,stops,sample,follow,decide,cap};
