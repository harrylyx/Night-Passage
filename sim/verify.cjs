// Independent reference: use the shipped engine and its existing JS pilot.
const F=require('../rules/fleet'),{run,plans}=require('../tests/routes.cjs');
const keys=Object.keys(F.relics);
const snapshot=g=>[g.leg,g.score,g.goal,g.coins,g.tide,g.record,g.rng,g.deck.length,g.wave,g.rig,
 g.plays,g.throws,g.items.map(x=>keys.indexOf(x)),g.levels.slice(),g.hand.slice(),g.stack.slice(),
 g.deck.map(c=>[c.r,c.s,c.foil,c.spark||0])];
const log=record=>process.stdout.write(JSON.stringify(record)+'\n');
const store=F.store;
let legs;
F.store=g=>{legs.push(snapshot(g));return store(g)};
for(let h=0;h<8;h++)for(let i=0;i<20;i++){
 legs=[];
 const seed='SEA'+i,g=run(plans[h],seed);
 legs.push(snapshot(g));log({h,seed,legs});
}
// Independent fixed-seed stress cases include unusual modifier/gear combinations.
let state=192140;
function rand(n){state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state*n/4294967296)}
for(let i=0;i<4000;i++){
 const ship=i%6,mode=Math.floor(i/6)%4,seed='T'+i;
 const g=F.start(seed,ship,mode),hz=i%19;
 g.hazard=hz?F.storms[hz-1][0]:'';
 g.items=[keys[i%60]];
 while(g.items.length<5){let k=keys[rand(60)];if(!g.items.includes(k))g.items.push(k)}
 g.leg=rand(24);g.wave=rand(4);g.rig=rand(4);g.round=rand(4);g.plays=4-g.round;
 g.history=[{h:4},{h:1}];g.last=2;g.tide=4;g.coins=28;g.removed=3;g.edits=7;
 g.broke=1;g.trips=3;g.used=5;g.discards=2;g.dumped=g.stack.splice(-5);
 g.levels=g.levels.map(()=>1+rand(12));
 for(const id of g.hand.concat(g.dumped[0])){
  const c=g.deck[id];c.foil=rand(7);c.spark=rand(6);
  if(i%5===0)c.r=rand(3)+2;
  if(i%7===0)c.s=g.breeze;
 }
 const mask=1+rand(255),ids=g.hand.filter((_,j)=>mask&(1<<j)).slice(0,5);
 const boost=g.hazard!=='silence'&&!!rand(2);
 if(g.hazard==='headwind'&&i%3)g.leg+=24;
 const p=F.preview(g,ids,boost);
 log({seed,ship,mode,hz,leg:g.leg,round:g.round,wave:g.wave,rig:g.rig,ids,boost,items:g.items.map(k=>keys.indexOf(k)),levels:g.levels,
 cards:g.hand.concat(g.dumped[0]).map(id=>{const c=g.deck[id];return [c.r,c.s,c.foil,c.spark]}),
 h:p.h,points:p.points,valid:!p.err,gain:p.gain});
}
