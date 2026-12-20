/* Shared by the offline playtest and the simulation. No changes to Fleet. */
'use strict';
const PassageLab=(()=>{
 const arms={
  A:{name:'原价',detail:'每次染色 2 金币'},
  B:{name:'加价',detail:'首次染色 2 金币，之后每次 6 金币'},
  C:{name:'限次',detail:'每港限染一次，花费 2 金币'}
 };
 function engine(F,arm){
  if(!Object.hasOwn(arms,arm))throw Error('Unknown trial arm');
  // C is the shipped engine. Only historical A/B trials can repeat a dye.
  if(arm==='C')return F;
  function yardCost(g,op){
   return op==='dye'&&g.dyes?(arm==='B'?6:F.costs.dye):F.yardCost(g,op);
  }
  function yard(g,op,id,value){
   if(op!=='dye'||!g.dyes)return F.yard(g,op,id,value);
   const price=yardCost(g,op);
   if(g.coins<price)return false;
   // Apply the surcharge before Fleet.spend checks whether the purse emptied.
   const draft={...g,dyes:0,coins:g.coins-(price-F.costs.dye)};
   if(!F.yard(draft,op,id,value))return false;
   Object.assign(g,draft,{dyes:g.dyes+1});
   return true;
  }
  return {...F,yardCost,yard};
 }
 return {arms,engine};
})();
if(typeof module!=='undefined')module.exports=PassageLab;
