'use strict';
// Paired voyages through the live browser engine and ordinary shop.
const F=require('../rules/fleet'),{run,plans}=require('../tests/routes.cjs');
const engine=process.argv[4]==='legacy'?require('../lab/conditions').engine(F,'A'):F;
const n=Number(process.argv[2]||200),prefix=process.argv[3]||'SEA';
if(!Number.isInteger(n)||n<1||!/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)))throw Error('Invalid sample or prefix');
const quantile=(xs,q)=>xs.sort((a,b)=>a-b)[Math.ceil(xs.length*q)-1]?.toFixed(2)??'-';
const pair=['对子',1,'pearl rope chart anchor lantern helm chain compass flare'];
console.log('路线,不买,局数,通关,通关且后12段至少6次目标牌型收尾,达成连续4段至少3次目标牌型收尾的局数,首次达成段P50,后12段首手数,首手达标数,首手分与目标比P50,P90,首手十倍数,末关达标手倍数P50');
for(const [plan,key] of [[pair,'pearl'],[plans[5],'coral'],[plans[4],'harpoon']]){
 const [name,h,order]=plan;
 for(const omit of ['',key]){
  const first=[],formed=[],final=[];
  let wins=0,focus=0;
  const policy=[name,h,order.split(' ').filter(k=>k!==omit).join(' ')];
  for(let i=0;i<n;i++){
   const g=run(policy,prefix+i,(game,p)=>{
    if(game.leg>=12&&game.round===1)first.push(p.points/game.goal);
   },{engine});
   const hits=g.history.map(x=>x.h===h);
   const at=hits.findIndex((_,j)=>j>=3&&hits.slice(j-3,j+1).filter(Boolean).length>=3);
   if(at>=0)formed.push(at+1);
   if(g.status==='victory'){
    wins++;final.push(g.history.at(-1).points/g.goal);
    if(hits.slice(-12).filter(Boolean).length>=6)focus++;
   }
  }
  console.log([F.hands[h][0],omit?F.relics[omit][0]:'无',n,wins,focus,formed.length,quantile(formed,.5),first.length,
   first.filter(x=>x>=1).length,quantile(first,.5),quantile(first,.9),first.filter(x=>x>=10).length,quantile(final,.5)].join(','));
 }
}
