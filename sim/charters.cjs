'use strict';
// Compare deterministic, simulated guaranteed offers at regular shop prices.
// Run with node sim/charters.cjs [sample size] [seed prefix] [mode] [engine path].
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const path=require('node:path');
const F=require(path.resolve(process.argv[5]||path.join(__dirname,'../rules/fleet.js')));
const guideOffer=require('../sim/guide-offer.cjs')(F);
const plans=[...F.builds,
  {name:'只堆点数',keys:['ballast','scale','anchor','owl','lantern'],bare:true},
  {name:'肖像复制',keys:['portrait','salute','relay','beacon','masks'],bare:true},
  {name:'定风针混搭',keys:['steady','anchor','pearl','compass','chain'],bare:true},
  {name:'肖像天平',keys:['portrait','salute','scale','relay','beacon'],bare:true},
  {name:'红帆换装',keys:['shells','sail','bell','foam','flare'],swap:true}
];
// At most one yard action per visit, using visible cards only.
function improve(g,name){
  const edit=(op,find,value)=>{
    const card=g.deck.find(find);
    return card&&F.yard(g,op,card.id,value);
  };
  const copy=(r,temper)=>{
    const match=c=>c.r===r&&c.s===1;
    if(temper&&!g.deck.find(match)?.temper)return edit('temper',match,temper);
    if(temper&&!g.deck.find(match)?.mark)return edit('mark',match,1);
    return edit('copy',match);
  };
  switch(name){
    case '钢 K 留手':return copy(13,1);
    case '月后留手':return copy(12,1);
    case '王室巡游':return copy(13);
    case '北辰四条':return copy(14);
    case '中段三条':return copy(8);
    case '拓印扩牌':case '蓝港齐鸣':case '弃牌幽灵':return edit('enchant',c=>!c.foil,2);
    case '礁岩高牌':return edit('temper',c=>c.r<8&&!c.temper,5);
    case '碎晶爆发':return edit('temper',c=>!c.temper,2);
    case '吞噬献祭':return edit('remove',c=>c.r>=11&&c.r<=13);
    case '福贝抽奖':return edit('temper',c=>!c.temper&&c.s===1,3);
    case '同花染帆':return edit('dye',c=>c.s!==1,1);
  }
}
const masks=Array.from({length:255},(_,i)=>Array.from({length:8},(_,j)=>j).filter(j=>(i+1)&(1<<j)))
  .filter(a=>a.length<=5).sort((a,b)=>a.length-b.length);
function voyage(plan,seed,mode){
  const g=F.start(seed,0,mode);
  const sparse=plan.name==='空仓速航';
  const order=sparse?plan.keys.slice(0,2):plan.keys;
  let full=0,late=0,one=0,ten=0;
  while(g.status==='play'){
    if(plan.name==='航令观星'&&g.scrolls.length)F.useScroll(g,0,[g.hand[0]]);
    const boost=g.tide>=3&&g.hazard!=='silence';
    let best,top=-1;
    for(const mask of masks){
      if(mask.at(-1)>=g.hand.length)continue;
      const ids=mask.map(i=>g.hand[i]),p=F.preview(g,ids,boost);
      if(!p.err&&p.points>top){best=ids;top=p.points;}
    }
    const discardPlan=['弃牌研习','弃牌幽灵'].includes(plan.name);
    if(g.throws&&(top<(g.goal-g.score)/g.plays||discardPlan&&!g.discards&&top<g.goal-g.score)){
      const drop=g.hand.filter(i=>!best?.includes(i)).slice(0,g.hazard==='frost'?2:5);
      if(drop.length&&F.discard(g,drop))continue;
    }
    if(!best)break;
    if(!F.play(g,best,boost))throw Error(seed);
    if(g.leg>=12&&g.status!=='play'){
      late++;
      if(g.score>=g.goal&&g.round===1)one++;
      if(top>=10*g.goal)ten++;
    }
    if(g.status!=='won')continue;
    F.store(g);
    if(plan.swap&&full&&g.leg>=8&&g.items.includes('bell')&&g.coins+F.resale(g,'bell')>=F.price(g,F.relics.jar[1])){
      F.sell(g,g.items.indexOf('bell'));
      if(!guideOffer(g,'jar'))throw Error(seed);
    }
    const key=!full&&order.find(k=>!g.items.includes(k));
    if(key){
      guideOffer(g,key);
      if(g.items.length===order.length)full=g.leg+1;
      // Place copies beside their targets. Preserve all other guide positions.
      const moveBefore=(k,target)=>{
        let i=g.items.indexOf(k),j=g.items.indexOf(target);
        if(j>=0)while(i>j)F.shift(g,i--,-1);
      };
      if(g.items.includes('sovereign'))moveBefore('relay','sovereign');
      if(g.items.includes('portrait'))moveBefore('relay','salute');
      if(g.items.includes('light'))moveBefore('relay','light');
    }
    if(!plan.bare)improve(g,plan.name);
    if(!plan.bare&&full){
      F.supply(g,'lesson',sparse?1:g.last);
      if(!g.finish[order[0]])F.polish(g,order[0],2);
      if(g.coins>=F.rigging[g.rig]?.[1]+8)F.refitShip(g);
    }
    F.next(g,sparse&&g.leg%3===0?'skip':'safe');
  }
  return {legs:g.maxLeg,record:g.record,full,one,late,ten};
}
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor((xs.length-1)/2)]??'-';
function measure(i,n,prefix,mode){
  const runs=Array.from({length:n},(_,j)=>voyage(plans[i],prefix+j,mode));
  const sum=k=>runs.reduce((s,r)=>s+r[k],0);
  const wins=runs.filter(r=>r.legs===24).length;
  return [i,plans[i].name,n,wins,runs.filter(r=>r.legs<6).length,median(runs.map(r=>r.full).filter(Boolean)),
    (sum('legs')/n).toFixed(2),median(runs.map(r=>r.record)),sum('late'),sum('one'),sum('ten')].join(',');
}
if(!isMainThread){
  const {n,prefix,mode}=workerData;
  parentPort.on('message',i=>parentPort.postMessage([i,measure(i,n,prefix,mode)]));
}else{
  const n=Number(process.argv[2]||20),prefix=process.argv[3]||'SEA',mode=Number(process.argv[4]||0);
  if(!Number.isInteger(n)||n<1||!F.modes[mode]||!/^[A-Z0-9]+$/.test(prefix)||String(prefix+(n-1)).length>12)throw Error('Invalid arguments');
  const rows=[],queue=plans.map((_,i)=>i);
  let remaining=plans.length;
  console.log('编号,路线,局数,通关,未过前六段,集齐港P50,平均通过段数,最高单手P50,后半程结算段数,其中一手过关,其中末手十倍');
  for(let j=0;j<Math.min(plans.length,6,require('node:os').availableParallelism());j++){
    const worker=new Worker(__filename,{argv:process.argv.slice(2),workerData:{n,prefix,mode}});
    worker.on('message',([i,row])=>{
      rows[i]=row;
      if(queue.length)worker.postMessage(queue.shift());
      else worker.terminate();
      if(--remaining===0)console.log(rows.join('\n'));
    });
    worker.postMessage(queue.shift());
  }
}
