'use strict';
const F=require('../rules/fleet');
function combinations(a,k){
  if(k===0)return [[]];
  if(k>a.length)return [];
  return combinations(a.slice(1),k-1).map(c=>[a[0],...c]).concat(combinations(a.slice(1),k));
}
function travel(seed){
  const g=F.start(seed),actions=[];
  let counter=0;
  while(++counter<250){
    if(g.status==='play'){
      let best=null, max=-1;
      const boost=g.tide>=3;
      for(let k=1;k<=5;k++){
        for (const ids of combinations(g.hand,k)){
          const p=F.preview(g,ids,boost);
          if(!p||p.err)continue;
          const value=p.points+p.gain*15;
          if(max<value){max=value;best=ids;}
        }
      }
      if(!best)break;
      const p=F.preview(g,best,boost);
      if(g.throws&&p.points<(g.goal-g.score)/g.plays&&p.h<2){
        const ids=g.hand.filter(i=>!best.includes(i)).slice(0,g.hazard==='frost'?2:5);
        if(F.discard(g,ids)){actions.push(['discard',ids]);continue;}
      }
      if(!F.play(g,best,boost))break;
      actions.push(['play',best,boost]);
    }else if(g.status==='won'){
      F.store(g);actions.push(['store']);
    }else if(g.status==='store'){
      const priority=['compass','pearl','chart','anchor','helm','flare','rope','coin','bell','jar','wind','ink','light'];
      for(const k of priority){
        let idx=g.stock.findIndex(it=>it?.type==='relic'&&it.k===k);
        if(idx<0||g.stock[idx].price>g.coins)continue;
        if(g.items.length>=5){
          const worst=g.items.map(x=>priority.indexOf(x));
          const i=worst.indexOf(Math.max(...worst));
          if(worst[i]<=priority.indexOf(k))continue;
          F.sell(g,i);actions.push(['sell',i]);
        }
        if(F.buy(g,idx))actions.push(['buy',idx]);
      }
      for(const k of [1,0,2,5,4]){
        let idx=g.stock.findIndex(it=>it?.type==='lesson'&&it.k===k);
        if(idx>=0&&F.buy(g,idx))actions.push(['buy',idx]);
      }
      for(let j=0;j<5;j++)for(let i=0;i<g.items.length-1;i++){
        if(['pearl','helm','compass','flare'].includes(g.items[i])&&!['pearl','helm','compass','flare'].includes(g.items[i+1])){
          F.shift(g,i,1);actions.push(['shift',i,1]);
        }
      }
      if(g.coins>=(F.rigging[g.rig]?.[1]??Infinity)+8&&F.refitShip(g))actions.push(['refitShip']);
      F.next(g);actions.push(['next']);
    }else break;
  }
  return {g,actions};
}
module.exports=travel;
if(require.main===module){
  let top=0;
  for(let i=0;i<100;i++){
    const {g,actions}=travel('LUNA'+i);
    if(g.maxLeg>top){console.log({seed:g.seed,max:g.maxLeg,items:g.items,levels:g.levels,length:actions.length});top=g.maxLeg;}
    if(g.maxLeg>=24)break;
  }
}
