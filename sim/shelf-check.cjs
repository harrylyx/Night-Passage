'use strict';
// A different seed batch with the shipping engine. Extra gear must actually
// appear in the sixth slot, be affordable and compete for one of five spaces.
const F=require('../rules/fleet'),{run,plans}=require('../tests/routes.cjs');
const lab=require('../lab/conditions');
const n=Number(process.argv[2]||500),prefix=process.argv[3]||'FOG';
if(!Number.isInteger(n)||n<1||!/^[A-Z0-9]{1,12}$/.test(prefix+(n-1)))throw Error('Invalid sample or prefix');
const pct=(x,d)=>d?(100*x/d).toFixed(2):'-';
console.log('前缀,路线,购物清单,每港染色上限,局数,至少一次带特殊船具出牌,通关,后半程出牌段数,首手达标%,不弃牌首手达标%,首手十倍%,后半连续六段不弃牌首手达标局数,末段首手达标局数,末段首手至少16倍局数');
for(const [base,extra] of [
 [['对子',1,'pearl rope chart anchor lantern helm chain compass flare'],'pearl duet rope habit chart anchor lantern helm chain compass flare'],
 [plans[5],'dyehouse coral foam surge heart flare geyser school chart compass'],
 [plans[4],'gap sextant harpoon stride school chart compass chain helm']
]){
 const [,h,order]=base;
 for(const [list,maxDyes] of [[order,2],[extra,2],...(h===4?[]:[[extra,1]])]){
  let won=0,special=0,late=0,one=0,direct=0,ten=0,six=0,final=0,sixteen=0;
  for(let i=0;i<n;i++){
   let bought=false,length=0,longest=0;
   const g=run([base[0],h,list],prefix+i,(state,play)=>{
    bought ||= state.items.some(k=>Object.hasOwn(F.specials,k));
    if(state.round!==1||state.leg<12)return;
    const ratio=play.points/state.goal,clear=ratio>=1,instant=clear&&!state.discards;
    late++;one+=clear;direct+=instant;ten+=ratio>=10;
    length=instant?length+1:0;longest=Math.max(longest,length);
    if(state.leg===23){final+=clear;sixteen+=ratio>=16;}
   },{engine:lab.engine(F,maxDyes===1?'C':'A')});
   won+=g.status==='victory';special+=bought;six+=longest>=6;
  }
  console.log([prefix,F.hands[h][0],list===order?'常规':'含特殊',maxDyes,n,special,won,late,pct(one,late),pct(direct,late),pct(ten,late),six,final,sixteen].join(','));
 }
}
