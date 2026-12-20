'use strict';
const assert=require('node:assert/strict'),F=require('./economy-base.cjs').fleet;
const {run}=require('./economy-base.cjs'),{shop}=require('./economy-coating.cjs');
const options={
 '只延续银转极光':{},
 '副桅远望留8':{rig:true,reserve:8},
 '淬钢留80':{steel:true,reserve:80},
 '淬钢赤印留80':{steel:true,mark:true,reserve:80},
 '工坊淬钢赤印留80':{yard:true,steel:true,mark:true,reserve:80},
 ...Object.fromEntries([8,25,50,60,80].map(reserve=>['副桅远望工坊淬钢赤印留'+reserve,{rig:true,yard:true,steel:true,mark:true,reserve}]))
};
const legs=[48,54,60,66,72];
// Spend only the discretionary budget after ordinary course, dye, hull and
// coating decisions. No borrowed funds, free cards or assumed offers.
function invest(g,opt){
 const floor=opt.reserve??0,can=cost=>g.coins>=floor+cost;
 const buy=id=>{
  if(!g.licenses.includes(id)&&can(F.licenses[id][1]))assert.ok(F.license(g,id));
 };
 const start=g.coins;
 if(opt.rig){
  if(g.items.length===5)buy(0);
  buy(6);
  if(g.licenses.includes(6)&&g.scrolls.length<2&&can(3))assert.ok(F.supply(g,'scroll',0));
 }
 if(opt.yard)buy(2);
 if(opt.steel)while(g.repairs<F.repairs(g)){
  // Pair red seals with existing steel before starting another card.
  const plain=g.deck.find(c=>!c.temper);
  const red=opt.mark&&(!opt.steelFirst||!plain)&&g.deck.find(c=>c.temper===1&&!c.mark);
  const card=red||plain;
  const op=red?'mark':'temper';
  if(!card||!can(F.costs[op]))break;
  assert.ok(F.yard(g,op,card.id,1));
 }
 assert.ok(g.coins>=Math.min(floor,start));
 return start-g.coins;
}
function play(plan,source,opt){
 let wallet='',spent47='',steel47='',red47='',spent=0,net47='',extra47='';
 const end=run(plan,source.seed,null,{
  initial:structuredClone(source),through:72,
  shop(s){
   shop(F,s,plan,'银转极光');
   spent+=invest(s,opt);
   if(s.leg===46){
    wallet=s.coins;spent47=spent;steel47=s.deck.filter(c=>c.temper===1).length;
    red47=s.deck.filter(c=>c.mark===1).length;net47=s.coins-source.coins;
    extra47=Number(s.items.length===6);
   }
  }
 });
 assert.ok(end.status==='lost'||end.maxLeg===72);
 assert.equal(wallet!=='',end.maxLeg>=47);
 return {max:end.maxLeg,chest36:Number(source.items.includes('chest')),broker36:Number(source.items.includes('broker')),cash36:source.coins,wallet,spent47,steel47,red47,net47,extra47};
}
function extra(rows){
 const median=key=>rows.length?rows.map(r=>r[key]).sort((a,b)=>a-b)[Math.floor((rows.length-1)/2)]:'';
 const mean=f=>rows.length?+(rows.reduce((t,r)=>t+f(r),0)/rows.length).toFixed(2):'';
 return {各组均过47:rows.length,同批36结算余额中位数:median('cash36'),同批47离港余额中位数:median('wallet'),同批47余额变化中位数:median('net47'),同批47平均追加开支:mean(r=>r.spent47),同批47平均淬钢:mean(r=>r.steel47),同批47平均赤印:mean(r=>r.red47),同批47装六件数:rows.filter(r=>r.extra47).length};
}
module.exports={options,legs,play,extra,invest};
