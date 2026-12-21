'use strict';
const assert=require('node:assert/strict');
const F=require('../rules/fleet.js');
const guideOffer=require('../sim/guide-offer.cjs')(F);
function* combos(a,k,start=0){
 if(!k){yield [];return;}
 for(let i=start;i<=a.length-k;i++)for(const tail of combos(a,k-1,i+1))yield [a[i],...tail];
}
function voyage(seed){
 const g=F.start(seed);
 let maxK=0;
 while(g.status!=='lost'&&g.status!=='victory'){
  if(g.status==='play'){
   const boost=g.tide>=3&&g.hazard!=='silence';
   let best,top=-1;
   for(let k=1;k<=5;k++)for(const ids of combos(g.hand,k)){
    const p=F.preview(g,ids,boost);
    if(!p.err&&p.points>top){best=ids;top=p.points;}
   }
   if(g.throws&&top<(g.goal-g.score)/g.plays){
    const ids=g.hand.filter(i=>g.deck[i].r!==13&&(!best?.includes(i)||g.items.length>=3)).slice(0,g.hazard==='frost'?2:5);
    if(ids.length&&F.discard(g,ids))continue;
   }
   if(!best)break;
   const held=g.hand.filter(i=>g.deck[i].r===13&&g.deck[i].temper===1&&!best.includes(i)).length;
   maxK=Math.max(maxK,held);
   F.play(g,best,boost);

  }else{
   F.store(g);
   const next=['sovereign','chorus','relay','beacon','siren'].find(x=>!g.items.includes(x));
   if(next){
    if(!guideOffer(g,next)&&g.leg>0){F.next(g);continue;}
    const i=g.items.indexOf('relay');if(i>0)F.shift(g,i,-1);
   }
   const king=g.deck.find(c=>c.s===1&&c.r===13);
   if(!king.temper)F.yard(g,'temper',king.id,1);
   if(king.temper&&!king.mark)F.yard(g,'mark',king.id,1);
   for(let j=0;j<2;j++)if(king.mark&&!F.yard(g,'copy',king.id))break;
   if(g.items.length===5&&g.coins>=16)F.license(g,1);
   if(g.items.length===5&&g.coins>=4)F.supply(g,'lesson',0);
   F.next(g);
  }
 }
 return {g,maxK};
}

require('node:test')('LUNA10 steel kings finish 24 legs with simulated guaranteed offers',()=>{
 const {g,maxK}=voyage('LUNA10');
 assert.equal(g.status,'victory');
 assert.equal(g.history.length,24);assert.ok(maxK>=5);
 assert.deepEqual(g.items,['relay','sovereign','chorus','beacon','siren']);
 assert.ok(g.record>1e15);
});
