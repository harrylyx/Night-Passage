// Attach records to the particular game being changed. Previews on discarded
// copies of a run (e.g. the exchange dialog) cannot leak into the real log.
'use strict';
function logVoyage(engine){
 const F={...engine};
 for(const op of ['store','reroll','buy','sell','supply','yard','license','polish','refitShip','encounter','next','navigate','useScroll','discard','play','shift']){
  F[op]=(g,...args)=>{
   const entry={leg:g.leg+1,op,args:structuredClone(args),before:g.coins};
   if(op==='play'||op==='discard'){
    Object.assign(entry,{round:g.round+1,hand:g.hand.map(i=>({...g.deck[i]})),gear:g.items.slice(),tide:g.tide,goal:g.goal,hazard:g.hazard,discards:g.discards,score:g.score});
   }
   if(op==='buy')entry.offer=g.stock[args[0]];
   if(op==='sell')entry.gear=g.items[args[0]];
   if(op==='supply'&&args[0]==='cache')entry.options=engine.gifts(g);
   if(op==='yard')entry.card={...(args[0]==='rescue'?engine.rescue(g):g.deck)[args[1]]};
   const result=engine[op](g,...args);
   if(!result)return result;
   if(op==='store'||op==='reroll')Object.assign(entry,{stock:g.stock.slice(),gear:g.items.slice(),slots:engine.capacity(g)});
   if(op==='play')Object.assign(entry,{points:result.points,h:result.h,triggered:result.triggered,clear:g.score>=g.goal,earnings:g.win});
   if(op==='next')Object.assign(entry,{destination:g.leg+1,levels:g.levels.slice(),gear:g.items.slice(),suits:engine.suits.map((_,s)=>g.deck.filter(c=>c.s===s).length)});
   entry.after=g.coins;
   (g.labLog??=[]).push(entry);
   return result;
  };
 }
 return F;
}
if(typeof module!=='undefined')module.exports=logVoyage;
