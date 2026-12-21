'use strict';
// Play only through the public moves. Compare strategies on the same seed list.
const fleet=require('../rules/fleet'),assert=require('node:assert/strict');
const plans=[
 ['弃牌',0,'drum net pearl chart phantom seal lantern chain compass helm'],
 ['留牌',1,'siren ice pearl lantern chart chain compass helm anchor'],
 ['双对',2,'rope spindle prism chart compass anchor chain helm'],
 ['熔炉',3,'furnace shark flag sharkfin chart compass chain helm'],
 ['顺子',4,'sextant harpoon school chart compass chain helm'],
 ['潮汐',5,'coral foam surge heart flare geyser school chart compass'],
 ['葫芦',6,'astrolabe shark sharkfin rope chart compass chain helm'],
 ['四条',7,'astrolabe shark sharkfin moon chart compass chain helm']
];
const factors=new Set('siren ice pearl duet chain compass helm prism shark sextant coral surge flare geyser astrolabe moon'.split(' '));
// Preserve the original subset order for eight cards. Portholes add two more.
const subsets=n=>Array.from({length:(1<<n)-1},(_,m)=>Array.from({length:n},(_,i)=>i).filter(i=>(1<<i)&(m+1))).filter(ids=>ids.length<=5);
const masks=subsets(8),extended=subsets(10);
function buyGear(F,g,priority){
   const offers=F.gifts(g);
   for(const k of priority){
    if(g.items.includes(k))continue;
    const slot=g.stock.findIndex(it=>it?.type==='relic'&&it.k===k);
    const pack=!g.crate&&offers.includes(k)&&slot<0;
    if(!pack&&slot<0||g.coins<(pack?6:g.stock[slot].price))continue;
    if(g.items.length>=F.capacity(g)){
     const ranks=g.items.map(x=>priority.indexOf(x)),worst=Math.max(...ranks);
     if(worst<=priority.indexOf(k))continue;
     F.sell(g,ranks.indexOf(worst));
    }
    if(pack)F.supply(g,'cache',F.gifts(g).indexOf(k));else F.buy(g,slot);
   }
   for(let j=0;j<g.items.length;j++)for(let i=0;i<g.items.length-1;i++)if(factors.has(g.items[i])&&!factors.has(g.items[i+1]))F.shift(g,i,1);
}
function improve(F,g,h,maxDyes){
   const lesson=g.stock.findIndex(it=>it?.type==='lesson'&&it.k===h);
   if(lesson>=0)F.buy(g,lesson);else F.supply(g,'lesson',h);
   if(h===5||h===1){
    for(const c of g.deck.filter(c=>c.s!==1).slice(0,maxDyes))F.yard(g,'dye',c.id,1);
   }else if(h===3||h===4){
    for(let j=0;j<2;j++){
     const low=g.deck.reduce((a,c)=>a.r<=c.r?a:c);
     F.yard(g,'remove',low.id);
    }
   }else if([7,6,2].includes(h)){
    for(const c of g.deck.filter(c=>c.r<11).slice(0,2))F.yard(g,'rank',c.id,h===7?14:14-c.id%3);
   }else if(h===0){
    const c=g.deck.find(c=>!c.foil);if(c)F.yard(g,'enchant',c.id,2);
   }
   if(g.coins>=(F.rigging[g.rig]?.[1]??Infinity)+8)F.refitShip(g);
}
function run(plan,seed,onPlay,{maxDyes=2,engine:F=fleet,initial,beforeLesson,onDepart,onDecision,shop,through=24}={}){
 const [style,h,order]=plan,g=initial??F.start(seed);
 const priority=order.split(' ');
 for(let turn=0;turn<300;turn++){
  if(g.maxLeg>=through)return g;
  if(g.status==='won'||g.status==='victory')F.store(g);
  if(g.status==='store'){
   if(F.eventId(g)===1&&g.leg>2)F.encounter(g);
   if(F.eventId(g)===2&&[1,5].includes(h))F.encounter(g,1);
   buyGear(F,g,priority);
   beforeLesson?.(g);
   if(!shop)improve(F,g,h,maxDyes);
   else shop(g);
   onDepart?.(g);
   assert.ok(F.next(g));continue;
  }
  if(g.status!=='play')return g;
  onDecision?.(g);
  const boost=g.tide>=3&&g.hazard!=='silence';
  let max=-1,best,p;
  for(const mask of g.hand.length>8?extended:masks){
   if(mask.at(-1)>=g.hand.length)continue;
   const ids=mask.map(i=>g.hand[i]),trial=F.preview(g,ids,boost);
   if(trial.err)continue;
   const value=trial.points+trial.gain*10;
   if(value>max){best=ids;p=trial;max=value;}
  }
  // Fog can block every hand without blocking a discard.
  if(!p){
   if(!g.stack.length)return g;
   if(!g.throws&&g.tide>=2)F.navigate(g);
   if(F.discard(g,g.hand.slice(0,5)))continue;
   return g;
  }
  const charge=h===0&&g.items.some(x=>['drum','net','phantom'].includes(x))&&p.points<g.goal-g.score;
  if(g.throws&&(charge||p.h!==h&&p.points<(g.goal-g.score)/g.plays)){
   const cards=g.hand.map(i=>g.deck[i]),count=r=>cards.filter(c=>c.r===r).length;
   const seq=Array.from({length:10},(_,i)=>Array.from({length:5},(_,j)=>cards.find(c=>c.r===((i+j+12)%13)+2)?.id).filter(x=>x!=null)).sort((a,b)=>b.length-a.length)[0];
   const drop=cards.filter(c=>h===4?!seq.includes(c.id):h===5?c.s!==1:[7,6,3,2].includes(h)?count(c.r)<2:!best.includes(c.id));
   if(F.discard(g,drop.slice(0,g.hazard==='frost'?2:5).map(c=>c.id)))continue;
  }
  assert.ok(F.play(g,best,boost));
  onPlay?.(g,p);
 }
 throw Error('Exceeded turn limit');
}
if(require.main===module){
 const n=Number(process.argv[2]||20);
 for(const plan of plans){
  const runs=Array.from({length:n},(_,i)=>run(plan,'SEA'+i));
  const wins=runs.filter(g=>g.status==='victory');
  const focus=wins.filter(g=>g.history.slice(-12).filter(x=>x.h===plan[1]).length>=6);
  console.log(plan[0],{played:n,won:wins.length,focused:focus.length,example:focus[0]?.seed,gear:focus[0]?.items});
 }
}
module.exports={run,plans,buyGear,improve};
