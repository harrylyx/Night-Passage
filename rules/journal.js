/* Permanent records are separate from the current voyage and its 20-entry history. */
'use strict';
function createJournal(previous,prefs,game){
 const log={furthest:0,seen:[],badges:[],runs:[],daily:{},...previous};
 const migrate=!log.records;
 const records=log.records??={hands:{},modes:{},played:[]};
 const groups=[
  ['航海','sail',[
   ['扬帆起航','通过第 1 段',1,()=>log.furthest],
   ['初见风暴','越过第一场风暴',3,()=>log.furthest],
   ['暗礁猎人','通过一次海盗湾险道',1,()=>records.risk],
   ['日出之约','穿越日出海',24,()=>log.furthest],
   ['深海王者','在深渊难度穿越日出海',24,()=>records.modes[2]?.legs],
   ['无尽远征','在无尽海通过第 30 段',30,()=>log.furthest]
  ]],
  ['出牌','wave',[
   ['万分浪潮','单手达到 1 万分',1e4,()=>prefs.best],
   ['百万巨浪','单手达到 100 万分',1e6,()=>prefs.best],
   ['翻江倒海','单手达到 1 亿分',1e8,()=>prefs.best],
   ['五重奏','单手触发 5 件不同计分船具',5,()=>records.chain],
   ['顺流而下','打出一次同花顺',1,()=>records.played.includes(8)],
   ['十二星座','累计打出全部 12 种牌型',12,()=>records.played.length]
  ]],
  ['船队','anchor',[
   ['造船大师','一局完成 6 次船坞改造',6,()=>records.edits],
   ['满载而归','同时持有 50 金币',50,()=>records.coins],
   ['乘风破浪','同一手发动乘风和破浪',1,()=>records.surge],
   ['全副武装','一局完成 3 次船体改装',3,()=>records.rig],
   ['收藏家','获得 30 件不同船具',30,()=>log.seen.length],
   ['海上博物馆','集齐 120 件船具',120,()=>log.seen.length]
  ]]
 ];
 const badges=groups.flatMap(([, ,list])=>list);
 function voyage({seed,ship,mode,daily}){
  return {seed,ship,mode,daily};
 }
 function recordRun(run,best,legs,detail={}){
  const mode=records.modes[run.mode]??={best:0,legs:0};
  mode.best=Math.max(mode.best,best);
  mode.legs=Math.max(mode.legs,legs);
  if(best>(records.hand?.value||0))records.hand={value:best,...voyage(run),...detail};
  log.furthest=Math.max(log.furthest,legs);
  prefs.best=Math.max(prefs.best,best);
 }
 function played(h){
  if(!records.played.includes(h))records.played.push(h);
 }
 function recordHand(g,leg,{h,points,a,b,triggered}){
  played(h);
  if(points>(records.hands[h]?.value||0))records.hands[h]={value:points,...voyage(g),leg};
  recordRun(g,points,0,{leg,h,a,b,triggered});
 }
 // Only the final hand of each cleared leg was stored in older saves.
 if(migrate){
  for(const hit of game.history){
   records.stage=Math.max(records.stage||0,hit.score||0);
   if(hit.route==='risk')records.risk=true;
   if(hit.points)recordHand(game,hit.leg+1,hit);
   else played(hit.h);
  }
  game.stats.hands.forEach((count,h)=>{if(count)played(h)});
  for(const run of log.runs)recordRun(run,run.best,run.legs);
  for(const [seed,legs] of Object.entries(log.daily))recordRun({seed,ship:0,mode:1,daily:true},0,legs);
  recordRun(game,game.record,game.maxLeg);
  if(prefs.best>(records.hand?.value||0))records.hand={value:prefs.best};
 }
 function update(g,hand,boost=false,leave=false){
  const prior=prefs.best;
  if(hand){
   recordHand(g,g.leg+1,hand);
   records.mult=Math.max(records.mult||0,hand.b);
   if(boost&&hand.crest)records.surge=true;
  }
  recordRun(g,g.record,g.maxLeg);
  if(g.status==='won'||g.status==='victory'||g.status==='store'){
   records.stage=Math.max(records.stage||0,g.score);
   if(g.route==='risk')records.risk=true;
  }
  records.chain=Math.max(records.chain||0,g.maxChain);
  records.edits=Math.max(records.edits||0,g.edits);
  records.coins=Math.max(records.coins||0,g.coins);
  records.rig=Math.max(records.rig||0,g.rig);
  for(const k of g.items)if(!log.seen.includes(k))log.seen.push(k);
  const unlocked=[];
  for(const [title,,goal,value] of badges){
   if(!log.badges.includes(title)&&value()>=goal){
    log.badges.push(title);
    unlocked.push(title);
   }
  }
  if(g.daily)log.daily[g.seed]=Math.max(g.maxLeg,log.daily[g.seed]||0);
  if(leave||log.active||g.status==='lost'||g.status==='victory'){
   // Continuing into endless waters updates the same entry, even after a reload.
   if(log.active)log.runs.shift();
   if(g.maxLeg||g.round||g.discards)log.runs.unshift({...voyage(g),legs:g.maxLeg,best:g.record,won:g.maxLeg>=24});
   log.runs.length=Math.min(20,log.runs.length);
   log.active=!leave;
  }
  return {unlocked,previous:hand&&hand.points>prior?prior:null};
 }
 return {log,groups,badges,update};
}
if(typeof module!=='undefined')module.exports=createJournal;
