'use strict';
// Reproduce the old balance benchmark outside the playable builds. Simulate
// one guaranteed offer per port, charging the engine's normal shop price.
module.exports=function guideOffer(F){
 const visits=new WeakMap();
 return (g,k)=>{
  if(g.status!=='store'||visits.get(g)===g.leg||!Object.hasOwn(F.relics,k))return false;
  let i=g.stock.findIndex(it=>it?.type==='relic'&&it.k===k);
  const extra=i<0;
  if(extra)i=g.stock.push({type:'relic',k,price:F.price(g,F.relics[k][1])})-1;
  const bought=F.buy(g,i);
  if(extra)g.stock.pop();
  if(bought)visits.set(g,g.leg);
  return bought;
 };
};
