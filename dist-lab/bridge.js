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

/* Night Passage • presentation only */
'use strict';
(() => {
const $ = id=>document.getElementById(id), query=new URLSearchParams(location.search);
const arm=Object.hasOwn(PassageLab.arms,query.get('arm'))?query.get('arm'):'A';
const F=logVoyage(PassageLab.engine(Fleet,arm));
$('arm').textContent='试玩 '+arm+' · '+PassageLab.arms[arm].name+' ›';
const seed0=/^[A-Z0-9]{1,12}$/.test(query.get('seed')||'')?query.get('seed'):'LUNA10';
const index0=(k,rows)=>rows[+query.get(k)]?+query.get(k):0;
const fmt=PassageFX.scoreHTML;
const {suits,suitsCN,hands,rank,relics,foils,ports,hazards}=F;
const key='night-passage:lab:1:'+arm;
const read=()=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
const saved=read(), valid=saved?.g?.v===1 && /^[A-Z0-9]{1,12}$/.test(saved.g.seed);
let g=valid?F.upgrade(saved.g):F.start(seed0,index0('ship',F.ships),index0('mode',F.modes),query.get('daily')==='1'), sel=[], boost=false, locked=false, toastTimer;
let prefs={sound:true,shake:1,fast:false,bgm:true,estimate:false,sort:'rank',best:0,...(saved?.prefs||{})};
const {log,groups,badges,update}=createJournal(saved?.log,prefs,g);
let ready=false;
let lastHand=valid&&saved.lastHand?.steps?.length?saved.lastHand:null;
let launchShip=g.ship,launchMode=g.mode,nextShip,nextMode,nextDaily;
const daySeed=()=>{const d=new Date();return 'D'+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')};
const runName=()=>F.ships[g.ship][0]+' · '+F.modes[g.mode][0]+(g.daily?' · 每日':'');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const fx=PassageFX;fx.mute(!prefs.sound);
let pane='', arg='', detail=-1, pending, reveal=null;
function save(hand){
 const changes=update(g,hand,boost);
 // Purchases and refits rebuild the dialog synchronously after saving.
 if(ready&&!hand&&changes.unlocked.length)queueMicrotask(()=>{
   if($('sheet').open)$('sheet').querySelector('.sheet-head').insertAdjacentHTML('afterend',notice(changes));
   else toast('解锁成就 · '+changes.unlocked.join('、'));
 });
 try{localStorage.setItem(key,JSON.stringify({g,prefs,log,lastHand}));}catch{toast('浏览器未开放本地存档，本局请勿刷新');}
 return changes;
}
const music=(note=0,len=.13,gain=.045,delay=0)=>fx.chink(note,len,gain*1.7,delay);
const paths={
 sound:'M3 9h4l6-5v16l-6-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
 note:'M8 17V5l12-3v12M8 9l12-3M8 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 fast:'M3 5l8 7-8 7ZM13 5l8 7-8 7Z',
 map:'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3ZM8 2v17m8-14v17',
 cup:'M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 7 6 7M18 5h4q0 7-6 7M12 14v5M7 21h10l-2-2H9Z',
 discard:'M5 5h13l-4-4m4 4-4 4M3 9l3 12 6-1M10 12l9-2 2 10-9 2Z',
close:'M5 5l14 14M19 5L5 19',
 deck:'M7 2h12v17H7zM3 6v16h12M13 6l3 4-3 4-3-4Z',
 arrow:'M3 12h17M13 5l7 7-7 7',sort:'M6 20V4L2 8M18 4v16l4-4M10 8h4m-4 4h4m-4 4h4',
 star:'M12 1l2.5 8 8.5 3-8.5 2.4-2.5 8.6-2.5-8.6L1 12l8.5-3zM5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',
 compass:'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0ZM17 7l-3 7-7 3 3-7zM10 10l4 4',
 helm:'M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0M12 1v22M1 12h22M4 4l16 16M4 20L20 4M10 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
 sail:'M10 3L3 16h7ZM13 2q7 6 7 13h-7ZM2 19h20l-4 3H6z',
 anchor:'M12 8a3 3 0 1 1 .1 0M12 9v13M7 12h10M2 15l1 4 3-3m-3 3q9 6 18 0m-3-3 3 3 1-4',
 moon:'M20 15A9.5 9.5 0 0 1 9 3a9.5 9.5 0 1 0 11 12ZM18 3l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z',
 light:'M5 22h14M7 21l2-12h6l2 12M9 9V5h6v4M7 5l5-4 5 4M18 6l4-2M6 6 2 4M9 15l6-3m-7 7 8-3',
 hook:'M13 5a2 2 0 1 1 4 0 2 2 0 1 1-4 0ZM15 7v9a6 6 0 1 1-12 0v-4l4 5',
 knot:'M4 5q-4 4 8 7t8 7q-4 4-8-7T4 5ZM4 19q-4-4 8-7t8-7q-4-4-8 7T4 19Z',
 shell:'M10 20 2 10Q4 2 12 3q8-1 10 7l-8 10ZM7 6l4 13m1-14v14m5-13-4 13',
 bottle:'M10 2h4v6l4 4v9H6v-9l4-4ZM7 14q3-2 5 0t5 0M9 5h6',
 coral:'M11 22V8l4-4m-4 9L6 9V4m5 14 7-4V8M2 9l1 5 7 2M15 16l6-1v-3M15 21l3-2',
 bell:'M3 18h18l-3-5V9a6 6 0 0 0-12 0v4zM11 21h2M10 2h4',
 crown:'M4 18 2 5l6 5 4-7 4 7 6-5-2 13ZM5 21h14M6 15h12',
 wave:'M2 7q2-3 5 0t5 0 5 0 5 0M2 12q2-3 5 0t5 0 5 0 5 0M2 17q2-3 5 0t5 0 5 0 5 0',
};
const icon=(name,size=20)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
$('menu').innerHTML=icon('helm',23);
$('sign').innerHTML=icon('compass',34);
for(const [action,glyph] of Object.entries({archive:'cup',rules:'deck',route:'map'})){
 document.querySelector('nav [data-a="'+action+'"]').insertAdjacentHTML('afterbegin',icon(glyph,18));
}
const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
$('stars').innerHTML=times(42,i=>`<use href="#star" x="${88+i*141%315}" y="${i*i*7%77}" width="${i%6+1}" height="${i%6+1}" style="color:#fff5c9;animation-delay:-${i*.29}s"/>`);
$('waves').innerHTML=times(72,i=>`<path d="M${190+i*83%209} ${126+i*13%53}h${2+i*19%35}" stroke="${i*83%209>84&&i*83%209<133?'#ffe496':'#63acbb'}" opacity="${.16+.12*(i%4)}" stroke-width="${.5+.4*(i%3)}"/>`);
const btn=(a,t,c='',v='',off=false,label='')=>`<button data-a="${a}" data-i="${v}" class="${c}" ${off?'disabled':''} ${label?'aria-label="'+label+'"':''}>${t}</button>`;
const hazard=()=>F.stormRule(g.hazard,g.leg);
const portName=p=>ports[p]||'无尽海 '+(p-7);
const first=()=>!g.ship&&!g.mode&&g.seed==='LUNA10'&&g.leg===0&&g.round===0&&g.throws===3;
const cash=n=>`<span class="cash"><i>¢</i>${n}</span>`;
const mood=s=>`<span class="s${s}">${suits[s]}︎</span>`;
const stamp=k=>Almanac.stamp(k,paths[relics[k][3]]);
const qt=k=>F.quality[k];
const qname=k=>F.qualities[qt(k)][0];
const qbadge=k=>'<span class="quality-tag quality q'+qt(k)+'">'+qname(k)+'</span>';
const qclass=k=>'quality q'+qt(k);
function buildHint(k){
 const own=(...ids)=>ids.filter(x=>g.items.includes(x)).map(x=>relics[x][0]);
 const count=f=>g.deck.filter(f).length;
 const handOf=ids=>ids.reduce((a,b)=>g.levels[b]>g.levels[a]?b:a,ids[0]);
 const handHint=(ids,action)=>{
   const h=handOf(ids),lv=g.levels[h];
   return lv>1?hands[h][0]+'已升至 '+lv+' 级，可尝试'+action:'对应牌型尚未升级，'+action+'时才有加成';
 };
 const foil=count(c=>c.foil), reds=count(c=>c.s%2===1);
 const roles={
  light:()=> '无需特定牌型，每手可加倍率',
  hook:()=> '牌库有 '+count(c=>c.r<=6)+' 张 2～6 点牌；打出并计分才有效',
  rope:()=> handHint([1,2,3,6,7,9],'同点数组计分'),
  helm:()=> '需连续打出同牌型；看重容易重复组成的牌型',
  anchor:()=> '需保留弃牌次数，和大量弃牌的打法有取舍',
  shells:()=> '牌库有 '+reds+' 张红色牌；红牌计分才有效',
  owl:()=> '牌库有 '+(g.deck.length-reds)+' 张黑色牌；黑牌计分才有效',
  sextant:()=>handHint([4,8],'顺子计分'),
  moon:()=> '牌库有 '+count(c=>c.r===14)+' 张 A；最多两张触发',
  jar:()=> g.used?'本局已花 '+g.used+' 潮能；现阶段已有 +'+g.used*5+' 点潜力':'本局尚未消耗潮能；用潮后才有加成',
  flare:()=> g.tide>=3?'现有 '+g.tide+' 潮能，后续可尝试乘风；受航段限制':'现有 '+g.tide+' 潮能，需攒到 3 格才能乘风',
  sail:()=> '需顺风花色的牌计分；下一段可能换顺风',
  chart:()=>{const h=handOf(hands.map((_,i)=>i));return '最高牌型 '+hands[h][0]+' Lv.'+g.levels[h]+'；五张计分还能追加点数'},
  coral:()=>handHint([5,8],'同花计分'),
  compass:()=> '已通过 '+Math.floor((g.maxLeg||0)/3)+' 个海域；五张计分额外增强',
  pearl:()=>handHint([0,1],'只计一两张'),
  bell:()=> '仅每段首手生效；适合把得分集中在开场',
  crown:()=> '牌库有 '+count(c=>c.r>=11&&c.r<=13)+' 张 J、Q、K；计分才有效',
  shark:()=>handHint([3,6,7,9],'三张及以上同点数计分'),
  albatross:()=> '本段已出的手数越多越强；首手没有加成',
  ink:()=> '当前 '+g.coins+' 金币；结算出牌前余额决定倍率',
  coin:()=> '过关时多赚金币，不会提高本手分数',
  wind:()=> '需顺风牌计分；补充潮能，不直接抬分',
  echo:()=> foil?'牌库有 '+foil+' 张镀层牌；计分镀层生效时才可再触发':'牌库还没有镀层牌，暂时没有可重触发的镀层',
  phantom:()=> '每段要先弃牌；可以挑适合计分的首张弃牌',
  furnace:()=> g.removed?'本局已移除 '+g.removed+' 张牌；现阶段已有 +'+g.removed*6+' 倍率潜力':'本局还没移除过牌；需去船坞抛货',
  siren:()=> '牌库有 '+count(c=>c.s===1)+' 张红桃；要留手，不是打出',
  dice:()=> '每手倍率可能变高或变低，换选牌不会改本手结果',
  wreck:()=> '本局已花光金币 '+g.broke+' 次；要继续成长需再次花光',
  mirage:()=> g.items.length?'可借用已装备的有效计分船具，具体效果逐手变化':'当前未装备船具，没有可借用的效果',
  heart:()=> '当前 '+g.tide+' 潮能；提高上限，未花掉的潮能提供倍率',
  drum:()=> '需本段先弃牌；上段弃牌次数不继承',
  net:()=> '按本段弃掉的张数加点；和弃牌玩法互补',
  bottle:()=> '需一次弃掉至少 3 张同花色；加潮能，不直接抬分',
  lantern:()=> '牌库有 '+count(c=>c.r===12||c.r===13)+' 张 K/Q；留手才能加点',
  ice:()=> foil?'牌库有 '+foil+' 张镀层牌；要留手，遇锈雨不触发':'牌库没有镀层牌；可先去船坞附魔',
  seal:()=> '会重触发最后一张计分牌；出牌顺序可调',
  twins:()=> '牌库有 '+count(c=>c.r<=6)+' 张 2～6 点牌；计分时可重触发',
  surge:()=> '需同一手获得至少 2 潮能；偏好顺风与产潮船具',
  geyser:()=> '本手结算后潮能达到上限才有倍率加成；要留意起手潮能和本手产潮',
  foam:()=> '每张顺风计分牌多产潮；搭配用潮船具更有用',
  spindle:()=> '看参与计分的花色种数，不看没计分的杂牌',
  prism:()=> new Set(g.deck.map(c=>c.s)).size===4?'牌库四种花色齐全；仍需同一手四种花色都计分':'牌库缺少某种花色，当前无法凑齐四种',
  school:()=> '至少三张相同花色都需计分；不必一定是同花',
  reefstone:()=> '牌库有 '+count(c=>c.r>=7&&c.r<=9)+' 张 7～9 点牌；计分才有效',
  maps:()=> '本局已用 '+new Set(g.history.map(x=>x.h)).size+' 种牌型过关；靠不同过关牌型成长',
  knot:()=> '相邻两手需用不同牌型；不适合一味重复同一种',
  quill:()=> '当前 '+g.levels.filter(n=>n===1).length+' 种牌型仍为 1 级；要用它作本段首手',
  sharkfin:()=> '本局已打过 '+g.trips+' 手符合条件的牌；下次出牌按累计加倍率',
  shoal:()=> '牌库有 '+count(c=>c.r<=6)+' 张小牌；所有计分牌都得是小牌',
  chest:()=> '当前 '+g.coins+' 金币；保留金币才有倍率收益',
  coinflip:()=> '当前 '+g.coins+' 金币；出牌时余额须低于或等于 4',
  barrel:()=> '只在本段最后一次出牌加成；得预留压线风险',
  flag:()=> g.deck.length<52?'牌库 '+g.deck.length+' 张，当前已低于 52 张':'牌库 '+g.deck.length+' 张；得先精简到少于 52 张',
  glass:()=> foil?'牌库有 '+foil+' 张镀层牌；参与计分才可叠倍率':'牌库还没有镀层牌；可先去船坞附魔',
  rudder:()=> '需要打满五张且有不计分牌；填牌不一定浪费',
  dock:()=> '当前已改造 '+g.edits+' 次；改造会继续增加倍率',
  harpoon:()=> '四张连续即可成顺；若常走顺子，可缩短凑牌要求',
  astrolabe:()=>handHint([6,7,8,9],'葫芦或更高牌型'),
  chain:()=> g.items.length?'当前装备 '+g.items.length+' 件；要在同一手先触发其他船具，锁链放靠后':'当前没有已装备的船具，需要与其他计分件搭配'
 };
 const pairing={flare:own('geyser','heart','foam','wind','bottle'),surge:own('foam','wind','bottle'),jar:own('geyser','foam','wind'),coral:own('school'),sextant:own('harpoon'),glass:own('twins','seal'),flag:own('furnace'),furnace:own('flag'),sharkfin:own('shark','astrolabe'),harpoon:own('sextant'),heart:own('geyser','foam','wind'),dice:[]};
 const text=roles[k]?.()||'搭配路线 · '+F.builds.filter(b=>b.keys.includes(k)).map(b=>b.name).join('、');
 return '<p class="build-hint"><b>构筑提示</b> '+text+(pairing[k]?.length?' · 可尝试搭配 '+pairing[k].join('、'):'')+'</p>';
}
const info=(t,m)=>`<div class="row"><span>${t}</span><strong>${m}</strong></div>`;
function toast(msg){
 $('toast').textContent=msg;$('toast').className='show';clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').className='',1750);
}
function gearRow(table=false){
 const sortable=g.items.length>1;
 if(!table&&!sortable)return '';
 const label=table?'<button data-a="relics" class="hold-name">船具 <em>'+g.items.length+'/'+F.capacity(g)+'</em></button>':'';
 const slots=times(F.capacity(g),i=>{
   const k=g.items[i];
   if(!k)return table?btn('relics','<span class="void">'+icon('star',19)+'</span>','slot',i,false,'空船具位，查看说明'):'<span class="slot void">'+icon('star',19)+'</span>';
   const token=g.finish[k]?'<small class="finish-token">'+foils[g.finish[k]][0][0]+'</small>':'';
   return btn(table?'item':'inspect',stamp(k)+token,'slot',i,false,relics[k][0]+' · '+qname(k)+(sortable?'，按住拖动排序':''));
 });
 return '<div class="hold'+(sortable?' sortable':'')+'">'+label+slots+'</div>';
}
const examples={
 reef:'两张 8 带一张 3，凑足三张，仍算对子。',
 tempest:'两张 8 带 3 和 K，凑足四张，仍算对子。若带两张 K 就变成两对。',
 chains:'想凑同花时，可一次弃掉多张杂色牌，保留同花色的牌。',
 headwind:'两对只需四张。五张的葫芦无法打出。',
 fog:'刚打了对子，下一手可改打高牌，再出对子。',
 eclipse:'一对 K 仍算对子，两张 K 都不加牌面点数。',
 whale:'首手结算到 8 倍时会降到 4 倍，第二手恢复正常。',
 shallow:'一对 5 仍算对子，两张 5 都不加牌面点数。',
 current:'首手打完，通常只剩两次出牌。',
 rain:'即使两张顺风牌都计分，也不能补充潮能。',
 frost:'想换掉四张牌，需要分两次弃牌。',
 toll:'弃一张和一次弃五张都花 1 金币。',
 deep:'还有弃牌机会时，10 倍降到 7 倍。先用完弃牌可保住倍率。',
 mirage:'打两对时，先选两张 3 再选两张 K，可保住两张 K 的点数。',
 silence:'有 3 格潮能时，可花 2 格换一次弃牌，余下 1 格。',
 rust:'海盐牌留在手中，本段也没有 ×1.25 加成。',
 lock:'若上段用对子过关，本段第三手起才能再出对子。',
 tax:'持有 20 金币时，10 倍会降到 8 倍。'
};
function stormExample(){
 return g.hazard==='headwind'&&g.leg>=24?'四张内照常。五张须乘风，乘风后 100 倍降至 5 倍，最低 1 倍。':examples[g.hazard];
}
function score(){
 const p=F.port(g),hz=hazard();
 Almanac.scenery(p,!!hz,g.ship);
 $('score').classList.toggle('large',g.goal>=10000||g.score>=10000);
 $('score').innerHTML=`<button class="surf-badge ${g.wave>=3?'primed':''}" data-a="surf" aria-label="破浪进度 ${g.wave}/3，查看规则">${icon('wave',16)}${g.wave>=3?'破浪 ×'+(g.rig?3:2):'蓄浪'}<span>${times(3,i=>'<i class="'+(g.wave>i?'filled':'')+'"></i>')}</span></button><button data-a="route" class="position">${portName(p)} · ${['近岸','远洋','风暴'][g.leg%3]} <span>›</span></button>
 <div class="position-number">${g.route==='risk'?'海盗湾 · ':g.route==='skip'?'捷径 · ':''}海域 ${p+1}${p<8?' / 8':''} <i>◆</i> 航段 ${g.leg%3+1}/3</div>
 <div class="digits"><b id="digits">${fmt(g.score)}</b><span> / ${fmt(g.goal)}</span></div>
 <div class="track"><div style="width:${Math.min(100,100*g.score/g.goal)}%"></div></div>
 <div class="ledger"><span>出牌 <b>${g.plays}</b></span><span>弃牌 <b>${g.throws}</b></span>${cash(g.coins)}${btn('deck',icon('deck',16)+' '+g.stack.length,'deck','','','查看剩余 '+g.stack.length+' 张牌')}</div>`;
 $('perks').innerHTML=`${gearRow(true)}
 <div class="tide"><button data-a="tide" aria-label="潮能规则与兑换"><span class="breeze">${mood(g.breeze)} 顺风</span><span class="meter">${times(F.cap(g),i=>'<i class="'+(i<g.tide?'on':'')+'"></i>')}</span>${g.tide}/${F.cap(g)}</button>
 ${btn('boost',icon('sail',16)+(boost?'已乘风 ×2':'乘风 ×2'),boost?'charged lit':g.tide>=3?'charged':'dim','',false,boost?'取消乘风':'乘风，消耗 3 潮能使得分翻倍')}</div>
 ${hz?btn('route',hz[1]+' · '+hz[2]+' ›','warning'):''}`;
}
const reviewLink=()=>lastHand?btn('review','上手复盘 ›','explain'):'';
function readout(p){
 if(prefs.estimate&&p&&!p.err){
   const [a,b]=F.base(g,p.h);
   const hits=new Set(p.triggered);
   $('readout').innerHTML=`<div class="pairs"><span>${hands[p.h][0]} · 基础</span><strong>${fmt(a)} × ${fmt(b)}</strong></div><div class="small">${hits.size} 件船具触发 · 出牌揭晓 ${btn('breakdown','预览 ›','explain')}</div>`;return;
 }
 if(!p){
   const hint=first()?'点三张 5 和两张 K，刚好够 300 分。':
    g.last!==null?'上手 '+hands[g.last][0]+' · 还差 '+fmt(Math.max(0,g.goal-g.score))+' 分':
    hazard()?stormExample():'顺风花色计分可攒潮能，满 3 格可翻倍。';
   $('readout').innerHTML=`<div class="pairs"><span>${first()?'首航 · 试试葫芦':'选 1～5 张牌'}</span>${first()?btn('hint',icon('star',15)+'帮我选','explain'):reviewLink()||btn('rules',icon('deck',15)+'牌型表','explain')}</div>
   <div class="small">${hint}</div>`;
   return;
 }
 const label=hands[p.h][0]+' <em>Lv.'+g.levels[p.h]+'</em>';
 if(p.err){
   $('readout').innerHTML=`<div class="pairs"><span>${label}</span><strong>不可出牌</strong></div><div class="small">${btn('route','示例 ›','explain')}${p.err}</div>`;
   return;
 }
 const base=p.steps[0],gain=gainFor(p);
 const warning=g.hazard==='headwind'&&g.leg>=24?(sel.length===5?'逆风 ×0.05 · ':''):hazard()?hazard()[1]+'已计入 · ':'';
 const status=p.crest?'破浪':p.chain>=5?'齐鸣':'';
 const remaining=g.goal-g.score-p.points;
 $('readout').innerHTML=`<div class="pairs"><span>${label}${status?'<small class="crest-label">'+status+'</small>':''}</span><div class="expected">预计 <strong>+${fmt(p.points)}</strong></div></div>
 <div class="forecast"><div><span class="base">基础 ${fmt(base.a)} × ${fmt(base.b)} → </span><span class="a">${fmt(p.a)} 点</span> × <span class="b">${fmt(p.b)} 倍</span>${gain?' · 潮能 +'+gain:''}</div>${btn('breakdown','明细 ›','explain')}</div>
 <div class="outlook">${warning}${p.scoring.length} 张计分${sel.length>p.scoring.length?' · '+(sel.length-p.scoring.length)+' 张不计分':''} · ${remaining>0?'还差 '+fmt(remaining)+' 分':'本手达标'}</div>`;
}
function hand(){
 const p=F.preview(g,sel,boost);
 const gauge=document.querySelector('.surf-badge');
 gauge.querySelectorAll('i').forEach((dot,i)=>dot.classList.toggle('pending',!!p?.buildWave&&!p.err&&i===g.wave));
 readout(p);
 $('tools').innerHTML=`<div>手牌 <em>${sel.length}/5</em>${sel.length?btn('clear','清空'):''}</div>${g.scrolls.length||g.pact?btn('scrolls',g.pact?'风契 ×3':'航令 '+g.scrolls.length,'bag'):''}${btn('sort',icon('sort',16)+(prefs.sort==='rank'?'按花色排':'按点数排'))}`;
 const sorted=g.hand.map(i=>g.deck[i]).sort((a,b)=>prefs.sort==='rank'?b.r-a.r||a.s-b.s:a.s-b.s||b.r-a.r);
 const previous=Array.from($('hand').children);
 const frag=document.createDocumentFragment();
 for(const [index,c] of sorted.entries()){
   let el=previous.find(e=>Number(e.dataset.i)===c.id);
   if(!el||el.dataset.face!==cardName(c)){

     el=document.createElement('button');el.dataset.face=cardName(c);el.dataset.a='pick';el.dataset.i=c.id;
     el.setAttribute('aria-label',cardName(c));
     el.style.setProperty('--delay',index*35+'ms');
     el.style.setProperty('--phase',((c.id%7)*-.55).toFixed(2)+'s');
     el.style.setProperty('--rest-tilt',(((c.id%5)-2)*.55).toFixed(2)+'deg');
     el.style.setProperty('--pick-tilt',(((c.id%5)-2)*1.1).toFixed(2)+'deg');
     el.innerHTML=`<span class="num">${rank(c.r)}</span><span class="corner">${mood(c.s)}</span><span class="pip">${mood(c.s)}</span>
     ${c.r>10&&c.r!==14?'<span class="regal">'+icon('crown',21)+'</span>':''}
     ${c.foil?'<span class="foil">'+(c.foil===6?'火 +'+4*((c.spark||0)+1):c.foil===5?'弃 +1':c.foil===4?'留 ×1.25':foils[c.foil][1].split(' ')[0])+'</span>':''}
     ${c.temper?'<span class="temper">'+F.tempers[c.temper][0]+'</span>':''}
     ${c.mark?'<span class="mark mark'+c.mark+'">'+F.marks[c.mark][0][0]+'</span>':''}
     <span class="check"></span>`;
     el.animate?.(motion.matches||prefs.fast?[]:[
       {transform:'translate(72px,-38px) rotate(16deg) scale(.78)',opacity:.15},
       {transform:'translate(-4px,2px) rotate(-2deg) scale(1.03)',opacity:1,offset:.72},
       {transform:'none',opacity:1}
     ],{duration:280,delay:index*32,easing:'cubic-bezier(.22,1.35,.36,1)',fill:'backwards'});
   }
   const on=sel.includes(c.id);
   el.className=`card s${c.s} f${c.foil} ${on?'picked':''} ${on&&!p?.scoring.includes(c.id)?'spare':''}`;
   el.setAttribute('aria-pressed',on?'true':'false');
   el.setAttribute('aria-label',cardName(c)+(on?(p.scoring.includes(c.id)?'，计分':'，不计分'):''));
   el.querySelector('.check').textContent=on?(p?.scoring.includes(c.id)?'✓':'−'):'';
   frag.append(el);
 }
 $('hand').classList.toggle('extended',g.hand.length>8);
 $('hand').replaceChildren(frag);
 const err=F.discardError(g,sel);
 $('buttons').innerHTML=btn('discard',icon('discard',20)+`弃牌 <small>${g.throws}</small>`,'discard','',!!err)+btn('play',icon('sail',23)+`${boost?'乘风出牌':'出牌'} <small>${g.plays}</small>`,'primary','',!p||!!p.err);
 if(err&&sel.length&&g.throws)$('buttons').firstElementChild.textContent=err;
}
function render(){score();hand();save();}
let replayTimer;
function stopReplay(){clearInterval(replayTimer);replayTimer=null;}
function close(){
 stopReplay();
 if($('sheet').open)$('sheet').close();
 pane='';arg='';
}
function open(name,content,title,eyebrow='',noClose=false){
 if(pane==='crate'&&name!=='crate'&&reveal)reveal.pending=null;
 stopReplay();
 pane=name;
 if(['store','settings','finish'].includes(name))content=labLink()+content;
 const d=$('sheet');
 d.innerHTML=`<div class="sheet-head"><div><small>${eyebrow||'NIGHT PASSAGE'}</small><h2 id="sheet-title">${title}</h2></div>${noClose?'':btn('close',icon('close'),'x','',false,'关闭')}</div>${content}`;
 d.setAttribute('aria-labelledby','sheet-title');
 if(!d.open)d.showModal();
 $('sheet-title').tabIndex=-1;$('sheet-title').focus({preventScroll:true});
 d.scrollTop=0;
}
const foot=(children)=>`<div class="foot">${children}</div>`;
function rigOffer(){
 const upgrade=F.rigging[g.rig];
 if(g.leg<2||!upgrade)return '';
 const [name,cost,desc]=upgrade;
 return `<div class="rig-offer">${icon('sail',23)}<span>船体改装 · ${name}<small>${desc}，本局永久生效</small></span>${btn('refitShip',cash(cost),'price','',g.coins<cost,'改装'+name+'，花费'+cost+'金币')}</div>`;
}
const charterLink=(compact=false)=>btn('builds',icon('compass',19)+'流派指南 '+F.builds.length+(compact?'':' 条路线 ›'),'strip charter-link');
function builds(){
 const sections=[[0,'留手与重触发'],[7,'改牌与强化'],[12,'花色与牌型'],[18,'成长与弃牌'],[22,'经济与航令'],[28,'夜航组合']];
 open('builds','<p>路线仅供搭配参考。进港时可从随机货架购买船具，换货会更新商品。初始可装五件，副桅可扩至六件。</p>'+
 sections.map(([start,title],i)=>'<h3>'+title+'</h3><div class="route-grid">'+F.builds.slice(start,sections[i+1]?.[0]).map(({name,keys},j)=>
 btn('build',stamp(keys[0])+'<span>'+name+'<small>'+relics[keys[0]][0]+' · '+keys.filter(k=>g.items.includes(k)).length+'/5</small></span>','route-pick',start+j)).join('')+'</div>').join('')+
 back('close',g.status==='store'?'返回商店':'返回牌桌'),'流派指南','航海手册 · '+F.builds.length+' 条路线');
}
function build(i){
 const {name,tip,keys}=F.builds[i];
 const shop=g.status==='store';
 open('build','<div class="captain">'+stamp(keys[0])+'<p>'+tip+'</p></div>'+
 '<p>按建议入手顺序排列，仅供参考。船具可在港口商店购买。</p>'+
 keys.map(k=>{
   const [title,,desc]=relics[k];
   const status=g.items.includes(k)?'已装':shop&&g.stock.some(it=>it?.type==='relic'&&it.k===k)?'在售':'';
   return '<div class="goods '+qclass(k)+'">'+stamp(k)+'<div><b>'+title+'</b>'+qbadge(k)+'<p>'+desc+'</p></div>'+
   (status?'<em>'+status+'</em>':'')+'</div>';
 }).join('')+
 '<p>船坞的镀层、强化和印记各占一栏，可叠加。复制船具只借用计分和重触发效果，可在船具详情查看目标。</p>'+
 foot(btn('builds','全部路线','soft')+btn(shop?'close':'relics',shop?'返回商店':'我的船具','primary')),name,'流派指南 · '+(i+1)+' / '+F.builds.length);
}
function permits(){
 open('licenses','<p>现有 '+g.coins+' 金币。许可持续整局，可同时持有多项。点「整理船具」中的单件船具，还可为它镀银、鎏金或加极光。</p>'+
 F.licenses.map(([title,n,desc],i)=>btn('license','<span>'+title+'<small>'+desc+'</small></span>'+(g.licenses.includes(i)?'<em>已开通</em>':cash(n)),'pickrow',i,g.licenses.includes(i)||g.coins<n)).join('')+back('close','返回商店'),'港口许可');
}
function scrollBag(){
 const shop=g.status==='store';
 const rows=(shop?F.scrolls.map((_,i)=>i):g.scrolls).map((type,index)=>{
   const [title,desc]=F.scrolls[type];
   return btn(shop?'getScroll':'useScroll','<span>'+title+'<small>'+desc+'</small></span>'+(shop?cash(3):'<em>使用</em>'),'pickrow',index,
    shop?g.coins<3||g.scrollBought||g.scrolls.length>=2:!F.canUse(g,index,sel));
 }).join('');
 open('scrolls','<p>已携带 '+g.scrolls.length+'/2 · '+(g.scrolls.map(i=>F.scrolls[i][0]).join('、')||'空')+'</p>'+
 (shop?'<p>每港可买一份，出牌前使用。余额 '+g.coins+' 金币。'+(g.scrollBought?'本港已购买。':'')+'</p>':'<p>选牌类航令需先在牌桌选牌，满足条件才能使用。'+(g.pact?'风契将在下手生效。':'')+'</p>')+
 (rows||'<p>进港购买航令，或弃掉紫印牌获得随机航令。</p>')+back('close',shop?'返回商店':'返回牌桌'),'随身航令');
}
function receipt(){
 const r=g.receipt;
 return [r.gold+r.held?'金币 +'+(r.gold+r.held):'',r.blue?'蓝印升级 +'+r.blue:'',r.broken?'碎裂 '+r.broken+' 张':''].filter(Boolean).join(' · ');
}
// Freeze the card labels before play can break a card and renumber the deck.
function describeHand(p,cards,wind,bonus,win){
 const e=p.extras;
 const loot=[e.gold?'赚 '+e.gold+' 金币':'',win&&e.goldHeld?'留牌赚 '+e.goldHeld+' 金币':'',win&&e.blue?'蓝印升级 +'+e.blue:'',e.broken.length?'晶玻碎裂 '+e.broken.length+' 张':'',e.absorb.length?'吸收强化 '+e.absorb.length+' 张':''];
 const names=scored=>cards.filter(c=>p.scoring.includes(c.id)===scored).map(c=>c.temper===5?'礁岩':suits[c.s]+rank(c.r)).join(' ');
 return {leg:g.leg,h:p.h,points:p.points,steps:p.steps,hazard:g.hazard,scored:names(true),spare:names(false),
   wind,bonus,loot:loot.filter(Boolean).join(' · '),tools:p.triggered};
}
const gainFor=p=>Math.min(p.gain,F.cap(g)-g.tide+(boost?3:0));
const plain=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;');
function breakdown(r,played){
 const hz=F.stormRule(r.hazard,r.leg);
 const detail=r.steps.map((s,i)=>{
   const prev=r.steps[i-1];
   const side=!i?'基础':s.source==='scale'?'点数与倍率':prev.a!==s.a?'点数':'倍率';
   return info(plain(s.name)+' '+plain(s.add||'')+'<small>'+side+'</small>',fmt(s.a)+' × '+fmt(s.b));
 }).join('');
 const tools=r.tools.map(k=>relics[k][0]).join('、');
 const total=Number(r.points).toLocaleString('en-US');
 open(played?'review':'breakdown',`
 <div class="recap-total">${info(played?'已入账':'预计得分',total)}</div>
 <p><b class="a">✓ 计分</b>　${plain(r.scored)}${r.spare?'<br>− 不计分　'+plain(r.spare):''}</p>
 ${hz?'<p class="storm">'+hz[1]+' · '+hz[2]+'</p>':''}
 <p>顺风 ${mood(r.wind)} · 本手积攒 ${Number(r.bonus)} 格潮能${r.loot?' · '+plain(r.loot):''}</p>
 ${tools?'<p>触发船具 · '+tools+'</p>':''}
 <div class="calculation">${detail}</div>
 <p>每行显示该步结束后的点数与倍率。显示值最多保留两位小数，得分用完整精度相乘后向下取整。</p>
 ${foot((played?btn('replay','逐步回放','soft'):'')+btn('close','返回','primary'))}`,hands[r.h][0]+(played?' · 上手复盘':' · 计分明细'),'第 '+(r.leg+1)+' 段 · '+r.steps.length+' 步');
}
function playSteps(){
 const rows=[...$('sheet').querySelectorAll('.calculation .row')];
 const toggle=$('sheet').querySelector('[data-a="replay"]');
 if(replayTimer){
   stopReplay();toggle.textContent='继续回放';return;
 }
 let i=rows.findIndex(row=>row.classList.contains('current'))+1;
 function advance(){
   const row=rows[i];
   rows[(i+rows.length-1)%rows.length].classList.remove('current');
   row.classList.add('current');
   row.scrollIntoView({block:'center'});
   toggle.textContent='暂停 '+(++i)+'/'+rows.length;
   if(i===rows.length){
     stopReplay();toggle.textContent='重新回放';
   }
 }
 if(i===rows.length)i=0;
 replayTimer=setInterval(advance,650);
 advance();
}
function store(){
 let panes='';
 for(const i of [0,6,1,7,2,8,3,4,5].filter(i=>i<g.stock.length)){
   const it=g.stock[i];
   if(!it){panes+='<div class="sold">已售出</div>';continue;}
   const {k,type,price}=it,gear=type==='relic',skill=type==='lesson',full=gear&&g.items.length>=F.capacity(g);
   const [a,b]=skill?F.base(g,k):[0,0];
   const text=gear?relics[k][2]:skill?`${a}×${b} → ${F.base(g,k,1).join('×')}${k>=4&&k<=7&&g.levels[k]===F.support(g)+1&&g.levels[k]<5?' · 领航 ↑':''}`:'选一张素面牌，计分时 '+foils[k][1];
   panes+=`<div class="goods ${gear?qclass(k):''}" ${gear?'data-tool="'+k+'"':''}>${gear?stamp(k):'<span class="seal t'+(skill?3:4)+'">'+icon(skill?'star':'wave',24)+'</span>'}
    <div><b>${gear?relics[k][0]:skill?hands[k][0]+' Lv.'+g.levels[k]+' ↑':foils[k][0]+'镀层'}</b>${gear?qbadge(k):''}<p>${text}</p>${gear?buildHint(k):''}</div>
    ${btn(full?'compare':'buy',full?'换装 '+cash(price):cash(price),'price',i,!full&&price>g.coins,(gear?relics[k][0]:skill?hands[k][0]:foils[k][0])+(full?'，比较换装 ':'，购买 ')+price+' 金币')}</div>`;
 }

 const nextHz=(g.leg+1)%3===2?stormAt(g.leg+1):null;
 open('store',`<div class="stock-top">${cash(g.coins)}${g.items.length>1?'<small>按住拖动排序</small>':''}${btn('relics','整理船具 '+g.items.length+'/'+F.capacity(g)+' ›','soft')}</div>
 ${gearRow()}
 <div class="port-tabs">${btn('yard',icon('anchor',17)+'船坞')}${btn('market',icon('deck',17)+'补给'+(g.ship===2&&g.leg%3===2&&!g.bonus?' · 礼':''))}${btn('chart',icon('compass',17)+'岔路')}</div>
 <div class="charters">${charterLink(true)}${btn('scrolls',icon('deck',17)+'航令 '+g.scrolls.length+'/2','strip')}</div>
 ${btn('chart',icon('star',16)+F.events[F.eventId(g)][0]+(g.eventDone?' · 已接受':' · 查看奇遇')+' ›','dock-event')}
 ${btn('permits',icon('sail',16)+'港口许可 · 扩容与补给 ›','strip permits')}
 ${rigOffer()}
 ${panes}
 ${nextHz&&!g.items.includes('harbor')?'<p class="storm">下段风暴 · '+nextHz[1]+'：'+nextHz[2]+'</p>':''}
 ${foot(btn('reroll','换货 '+cash(F.refreshCost(g)),'soft','',F.refreshCost(g)>g.coins)+btn('next','安全航道 '+icon('arrow',17),'primary'))}`,'港口商店','补给 · 购买后永久作用于本局',true);
}
// Preview a sale and a purchase using the same engine calls as the shop.
function exchange(i,j){
 const draft=structuredClone(g),offer=draft.stock[i];
 if(offer?.type!=='relic'||!F.sell(draft,j)||!F.buy(draft,i))return null;
 return draft;
}
function compare(i){
 const {k,price}=g.stock[i];
 const rows=g.items.map((old,j)=>{
   const value=F.resale(g,old),after=g.coins+value-price,draft=exchange(i,j);
   const changes=[g.finish[old]?'失去'+foils[g.finish[old]][0]+'镀层':'',draft&&draft.tide<g.tide?'潮能降至 '+draft.tide:''].filter(Boolean);
   return `<div class="goods">${stamp(old)}<div><b>${relics[old][0]} · 售回 ${value}</b><p>${relics[old][2]}</p>${changes.length?'<p class="loss">'+changes.join(' · ')+'</p>':''}</div>
   ${btn('exchange',after<0?'差 '+(-after)+' 金币':'确认换装<small>余 '+after+' 金币</small>','soft',j,!draft)}</div>`;
 }).join('');
 detail=i;
 open('compare',`<div class="gear-desc">${stamp(k)}<div><b>${relics[k][0]} · ${price} 金币</b><p>${relics[k][2]}</p></div></div>
 <p>船具已满 · 现有 ${g.coins} 金币。确认后卖出所选船具，新船具放在末位。出售计入次数。</p>${rows}${back('close','返回商店')}`,'换装比较');
}
function finish(firstMark,changes){
 const lost=g.status==='lost',victory=g.status==='victory';
 const title=lost?'航程中止':victory?'穿越日出海':'航段通过';
 const w=g.win,hit=lost?null:g.history.at(-1);
 const ratio=hit?.points/g.goal;
 const honor=hit&&fx.honor(hit.points,ratio);
 const banner=!lost&&(honor||ratio>=2);
 const highlights=hit?[hit.chain>=5?'五件齐鸣 ×2':'',hit.crest?'破浪 ×'+(g.rig?3:2):'',ratio>=2?'单手达标 '+fmt(ratio)+' 倍':'',g.wave===3?'下手破浪':''].filter(Boolean):[];
 const display=fmt(g.score);
 const exact=g.score>=1e11?'<div class="exact">航段总分 '+g.score.toLocaleString('en-US')+'</div>':'';
 const summary=banner?`<div class="triumph ${prefs.fast||motion.matches?'still':''} ${ratio>=100?'ice':''}">
   <div class="horizon">
     <div class="honor">${firstMark?'首次突破 · '+firstMark.label:honor||'破浪高分'}</div>
     <div class="summary" style="--chars:${F.fmt(g.score).length}">${display}</div>
     ${times(16,i=>'<i aria-hidden="true" style="left:'+(4+i*23%93)+'%;animation-delay:-'+(i*.38)+'s"></i>')}
   </div>
   <div class="result-goal">目标 ${fmt(g.goal)}${hit.points!==g.score?'　·　末手 '+fmt(hit.points):''}</div>
   ${exact}
 </div>`:`<div class="summary plain"><small>航段得分</small>${display} <small>目标 ${fmt(g.goal)}</small></div>${exact}`;
 const sRow=(t,m,idx)=>`<div class="row${!prefs.fast&&!motion.matches?' settlement-row':''}" style="--i:${idx}">${`<span>${t}</span><strong>${m}</strong>`}</div>`;
 const rows=!lost?[
   ['航段奖励',cash(w.pay)],['剩余出牌奖励',cash(w.spare)],['存款利息',cash(w.interest)],
   w.extra?['船具奖励',cash(w.extra)]:null,w.bounty?['海盗湾奖励',cash(w.bounty)]:null,
   ['奖励合计 +'+w.sum+' 金币','余额 '+cash(g.coins)]
 ].filter(Boolean):[];
 if(changes&&!lost&&!prefs.fast&&!motion.matches)rows.forEach((_,idx)=>fx.coinSound(idx*.09));
 open('finish',`${summary}
 ${lastHand&&lastHand.leg===g.leg?btn('review','末手 · '+hands[lastHand.h][0]+' · 查看复盘 ›','strip recap'):''}
 ${changes?notice(changes):''}
 ${g.receipt&&(g.receipt.gold||g.receipt.held||g.receipt.blue||g.receipt.broken)?'<p>末手已结算 · '+receipt()+'</p>':''}
 ${highlights.length?'<div class="highlights">'+highlights.map(x=>'<span>'+x+'</span>').join('')+'</div>':''}
 ${!lost&&g.maxLeg&&F.ships.some(s=>s[2]===g.maxLeg&&g.maxLeg===log.furthest)?'<p>船厂可用 · '+F.ships.find(s=>s[2]===g.maxLeg)[0]+'</p>':''}
 ${lost?info('还差',fmt(g.goal-g.score)+' 分')+info('已通过',g.maxLeg+' 航段')+info('本局最高单手',fmt(g.record))+'<p>'+(g.plays?'手牌已耗尽或没有合法组合。精简牌库后，请给风暴留出足够的牌。':'试试在船坞改造点数或花色，再用自选课程强化常用牌型。')+'</p>':
 rows.map(([t,m],idx)=>sRow(t,m,idx)).join('')}
 ${!lost&&g.leg===2?'<p>船体改装已开放。进港后可强化破浪和风暴首手。</p>':''}
 ${victory?'<p>主线已通关，战绩已保存。继续将保留牌库、等级、船具和金币。无尽海首段目标 '+fmt(F.target(g,g.leg+1))+' 分，每个海域的同类航段目标约为上一海域的 1.65 倍。</p><p>查看战绩后可返回。想在此结束，可在航行设置确认新开局，原战绩保留。</p>':''}
 ${foot(lost?btn('retry','重试本局','soft')+btn('random','新航线','primary'):btn('store',victory?'补给，挑战无尽海':'进港补给 '+icon('arrow'),'primary'))}
 <div class="log-links">${btn('archive','航海战绩','minor')}${btn('settings','航行设置','minor')}</div>`,title,portName(F.port(g))+' · 第 '+(g.leg+1)+' 段',true);
}
function resume(firstMark,changes){
 if(g.status==='play')close();
 else if(g.status==='store')store();else finish(firstMark,changes);
}
function gearList(){
 open('relics',`${gearRow()}
 <p>${g.items.length>1?'按住图标左右拖动排序，轻点查看详情。':''}船具从左到右触发，通常先加倍率再翻倍。</p>
 ${charterLink()}
 ${g.items.length?g.items.map((k,i)=>btn('item',stamp(k)+`<span>${relics[k][0]} ${qbadge(k)}<small>${relics[k][2]}</small></span> ›`,'gear-item '+qclass(k),i)).join(''):'<p class="sold">还没有船具，过关后进商店补给。</p>'}
 ${foot(btn('close','返回','primary'))}`,'船具 · '+g.items.length+'/'+F.capacity(g));
}
function progress(k){
 const stat={furnace:['抛货',g.removed+' 张'],wreck:['花光金币',g.broke+' 次'],sharkfin:['累计三张同点及以上',g.trips+' 手'],jar:['耗费潮能',g.used+' 格'],dock:['本局改造',g.edits+' 次'],drum:['本段弃牌',g.discards+' 次'],net:['本段弃掉',g.dumped.length+' 张'],flag:['当前牌库',g.deck.length+' 张'],maps:['过关牌型',new Set(g.history.map(x=>x.h)).size+' 种'],phantom:['首张弃牌',g.dumped.length?cardName(g.deck[g.dumped[0]]):'尚未弃牌']};
 const t=g.stats;
 const counters={hull:['新增牌',t.added],fracture:['碎裂',t.broken],siphon:['已吸收',t.absorbed],shrine:['移除人头牌',t.faces],cat:['中奖',t.lucky],stride:['累计顺子',t.straights],twinpair:['累计两对',t.hands[2]],tower:['连续避开',t.tower],humble:['连续无人头',t.humble],steady:['已加倍率',F.steadyBonus(g)],mail:['本段目标',rank(F.mailRank(g))],cadence:['距离下次触发',4-t.turn%4+' 手'],trade:['已出售',t.sold],reroute:['已换货',t.rerolls],shortcut:['已走捷径',t.skips],ledger:['已使用航令',t.used],ration:['下手加倍率',Math.max(0,24-4*t.ration)]};
 if(['relay','beacon'].includes(k))return info('当前复制',relics[F.resolve(g,g.items.indexOf(k))]?.[0]||'无有效目标');
 if(k==='tower'||k==='habit')return (k==='tower'?info(...counters[k]):'')+hands.map(([name],i)=>info(name,t.hands[i]+' 手')).join('');
 if(counters[k])return info(...counters[k]);
 return stat[k]?info(...stat[k]):'';
}
function gear(i){
 detail=i;const k=g.items[i],[name,cost,what]=relics[k];
 open('item',`<div class="gear-desc ${qclass(k)}">${stamp(k)}<div>${qbadge(k)}<p>${what}</p></div></div>
 ${info('触发顺序',i+1+' / '+g.items.length)}
 ${progress(k)}
 ${g.finish[k]?info('船具镀层',foils[g.finish[k]].join(' ')):''}
 ${g.status==='store'?'<h3>船具镀层 · '+g.coins+' 金币</h3><p>在本件船具的位置生效，仅保留一种，出售或交换时消失。</p><div class="choices polish">'+[1,2,3].map(f=>btn('polish',foils[f][0]+'<small>'+foils[f][1]+'</small>'+cash(f*4),'soft',f,g.coins<f*4||g.finish[k]===f)).join('')+'</div>':''}
 <div class="moves">${btn('shift','← 左移','soft',-1,!i)}${btn('shift','右移 →','soft',1,i===g.items.length-1)}</div>
 ${foot((g.status==='store'?btn('sell','出售 '+cash(F.resale(g,k)),'soft',i):'')+btn('relics','全部船具','primary'))}`,name,'船具详情 · '+qname(k));
}
const traits=c=>[c.foil?foils[c.foil][0]:'',c.temper?F.tempers[c.temper][0]:'',c.mark?F.marks[c.mark][0]:'',c.bonus?'+'+c.bonus:''].filter(Boolean);
const cardName=c=>suitsCN[c.s]+rank(c.r)+(traits(c).length?' · '+traits(c).join(' · '):'')+(c.foil===6?' +'+4*((c.spark||0)+1):'');
const jobs={remove:'抛货',copy:'复刻',dye:'染色',rank:'锻造',enchant:'附魔',rescue:'打捞',temper:'强化',mark:'盖印'};
const dyeRule=PassageLab.arms[arm].detail;
const jobText=['永久移除一张牌','复制一张牌及其镀层','改变一张牌的花色。'+dyeRule,'改变一张牌的点数','选择镀层，或刻上海盐、潮印、星火','三选一，加入一张镀层牌','淬钢、晶玻、福贝、万彩、礁岩、金砂、铅芯、赤铜','赤印重触发、金印赚钱、蓝印升级、紫印得航令'];
let job='',cardID=-1;
const back=(a,t='返回')=>foot(btn(a,t,'soft'));
function yard(){
 open('yard',`<p>牌库 ${g.deck.length} 张 · 可保留 24～80 张。本港已改造 ${g.repairs}/${F.repairs(g)} 次，镀层、强化、印记可叠加。本局生效。</p>`+
 Object.keys(jobs).map((k,i)=>{
   const fee=F.yardCost(g,k),used=fee===null;
   const disabled=used||g.coins<fee||g.repairs>=F.repairs(g)||k==='remove'&&g.deck.length<=24||['copy','rescue'].includes(k)&&g.deck.length>=80;
   const note=used?'本港已染色，下次进港可再染':jobText[i];
   const price=used?'<em>已用</em>':cash(fee);
   return btn('job',icon(['anchor','deck','wave','hook','star','shell','crown','bell'][i])+`<span>${jobs[k]}<small>${note}</small></span>`+price,'pickrow',k,disabled);
 }).join('')+back('close','返回商店'),'船坞改造 · '+g.coins+' 金币');
}
function showDeck(purchase=-1,work=false){
 const buying=purchase>=0;detail=purchase;
 open('deck',`<p>${work?'选择要'+jobs[job]+'的牌 · '+jobText[Object.keys(jobs).indexOf(job)]:buying?'点选一张素面牌，确认后扣款，镀层本局永久生效。':'亮色为待摸牌，暗色为已抽牌。海盐留手加倍率，潮印弃掉攒潮能，星火每手计分后成长。'}</p>
 ${suits.map((_,s)=>{
   const cards=g.deck.filter(c=>c.s===s).sort((a,b)=>b.r-a.r);
   return '<div class="suit-grid">'+cards.map(c=>{
    const remain=buying||work||g.stack.includes(c.id);
    return btn(work?'work':buying?'foil':'noop',mood(s)+rank(c.r)+(traits(c).length?'<small>'+traits(c).join(' ')+'</small>':''),'mini s'+s+(traits(c).length?' modified':'')+(remain?'':' absent'),c.id,!work&&(!buying||!!c.foil),cardName(c));
   }).join('')+'</div>';
 }).join('')}${back(work?'yard':'close')}`,work?jobs[job]+' · 选择目标':buying?'选择镀层目标':'牌堆 · '+g.stack.length+' / '+g.deck.length);
}
function selectJob(k){
 job=k;
 if(k==='rescue'){
  open('rescue',F.rescue(g).map((c,i)=>btn('salvage',cardName(c)+'　'+foils[c.foil][1],'pickrow',i)).join('')+back('yard'),'打捞 · 选择一张');return;
 }
 showDeck(-1,true);
}
function work(id){
 cardID=id;
 const c=g.deck[id];
 if(['remove','copy'].includes(job))return verifyJob();
 if(job==='temper'||job==='mark'){
   const opts=job==='mark'?F.marks:F.tempers;
   open('work','<p>'+cardName(c)+' · 只替换当前栏，保留其他改造。</p>'+opts.map(([n,d],i)=>btn('value','<span>'+n+'<small>'+d+'</small></span>','pickrow',i,i===(c[job]||0))).join('')+back('yard'),jobs[job]);
   return;
 }
 const choices=job==='rank'?Array.from({length:13},(_,i)=>[i+2,rank(i+2)]):job==='dye'?suitsCN.map((s,i)=>[i,s]):foils.slice(1).map(([n,e],i)=>[i+1,'<b>'+n+'</b> '+e]);
 const old={rank:c.r,dye:c.s,enchant:c.foil}[job];
 open('work','<p>'+cardName(c)+' · 选择新'+({rank:'点数',dye:'花色',enchant:'镀层'})[job]+'</p><div class="choices '+job+'">'+choices.map(([i,label])=>btn('value',label,'soft',i,i===old)).join('')+'</div>'+back('yard'),jobs[job]);
}
function verifyJob(value){
 arg=value;
 const c=job==='rescue'?F.rescue(g)[cardID]:g.deck[cardID];
 const out={...c};
 if(job==='rank')out.r=value;
 if(job==='dye')out.s=value;
 if(job==='enchant')out.foil=value;
 if(job==='temper'||job==='mark')out[job]=value;
 const fee=F.yardCost(g,job);
 if(fee===null)return yard();
 const suitsChanged=job==='dye'?[c.s,value].map(s=>{
   const count=g.deck.filter(card=>card.s===s).length;
   return info('牌库'+suitsCN[s],count+' → '+(count+(s===value?1:-1))+' 张');
 }).join(''):'';
 open('verify',info(jobs[job],cardName(c))+(value==null?'':info('改为',cardName(out)))+
 suitsChanged+info('确认后余额',(g.coins-fee)+' 金币')+
 '<p>'+(job==='dye'?dyeRule+'。':'')+'改造将在本局永久生效。</p>'+foot(btn('job','重选','soft',job)+btn('apply','确认 '+cash(fee),'primary')),'确认改造');
}
function market(){
 const bonus=g.ship===2&&g.leg%3===2&&!g.bonus;
 const full=g.items.length>=F.capacity(g);
 open('market',`<p>远洋箱和自选课程每港各限购一次，换货不会重置。现有 ${g.coins} 金币 · 船具 ${g.items.length}/${F.capacity(g)}。</p>
 ${bonus?btn('gift','海盗号 · 领取风暴船具','strip','',full):''}
 <h3>远洋箱 · 6 金币</h3><p>三选一，至少一件为稀有或以上。查看免费，选定一件才扣金币。</p>
 ${g.crate?'<p>已领取，本港不能重复选购。</p>':btn('crate',icon('deck',20)+'查看远洋箱 ›','strip')}${full&&!g.crate?'<p>船具已满，可以先看，再回商店出售。</p>':''}
 <h3>自选课程 · 4 金币</h3><p>基础点数 × 倍率，左侧为当前值，右侧为下一级。</p>
 ${g.pack?'<p>已研习</p>':'<div class="choices lessons">'+hands.map(([name],i)=>btn('lesson',name+' Lv.'+g.levels[i]+'<small>'+F.base(g,i).join('×')+' → '+F.base(g,i,1).join('×')+'</small>','soft',i,g.coins<4)).join('')+'</div>'}
 ${back('close','返回商店')}`,'远洋补给');
}
function crate(){
 if(g.status!=='store'||g.crate)return market();
 const items=F.gifts(g),id=[g.seed,g.leg,...items].join(':');
 if(!reveal||reveal.id!==id)reveal={id,items,n:prefs.fast?items.length:0,pending:null};
 open('crate','<p>打开不花金币。揭晓全部三件后，选一件带走，价格为 6 金币。</p>'+
   '<div id="crate-body"></div><p id="crate-live" class="sr-only" aria-live="polite"></p>',
   '远洋箱','远洋补给 · 三选一');
 drawBox();
}
function drawBox(fresh=-1,from=''){
 const box=$('crate-body');
 if(!box||pane!=='crate'||!reveal)return;
 const n=reveal.n,complete=n===3,full=g.items.length>=F.capacity(g);
 const held=reveal.pending!==null,quick=motion.matches||prefs.fast;
 box.innerHTML=`<div class="crate-status"><strong>已揭晓 ${n}/3</strong><span>${cash(g.coins)}</span></div>
   ${reveal.items.map((k,i)=>{
     if(i>=n)return '<div class="crate-sealed '+(i===reveal.pending?'cracking':'')+'" data-slot="'+i+'">'+icon('compass',24)+'<span>船具 '+(i+1)+'</span><small>'+(i===reveal.pending?'正在揭晓…':'未揭晓')+'</small></div>';
     return `<div class="crate-row quality q${qt(k)}${fresh===i&&!quick?' just-open':''}" data-tool="${k}">
       ${stamp(k)} <div class="crate-name"><b>${relics[k][0]}</b> ${qbadge(k)}<p>${relics[k][2]}</p></div>
       ${complete?btn('cache',cash(6),'price',i,g.coins<6||full,'选择'+relics[k][0]+' · '+qname(k)+'，花费 6 金币'):''}</div>`;
   }).join('')}
   ${complete&&(full||g.coins<6)?'<p class="crate-block">'+(full?'船具已满，先回商店出售。':'需要 6 金币才能带走一件。')+'</p>':''}
   ${foot(complete?btn('market','返回补给','soft'):btn('crate-all','全部揭晓','soft')+btn('crate-next',held?'揭晓中…':'揭晓第 '+(n+1)+' 件','primary','',held))}`;
 if(from){
   const live=$('crate-live');
   live.textContent=fresh<0?'全部揭晓，可以选择一件。':qname(reveal.items[fresh])+'：'+relics[reveal.items[fresh]][0]+'。';
   (box.querySelector(complete?'[data-a="cache"]:not(:disabled)':'[data-a="crate-next"]:not(:disabled)')||box.querySelector('[data-a="market"],[data-a="crate-all"]'))?.focus({preventScroll:true});
 }
}
function openCrateNext(all=false){
 if(pane!=='crate'||!reveal||g.crate||g.status!=='store')return;
 const rack=reveal;
 if(all){rack.pending=null;rack.n=rack.items.length;drawBox(-1,'all');return;}
 const i=rack.n;
 if(rack.pending!==null||i>=rack.items.length)return;
 const q=qt(rack.items[i]),quick=motion.matches||prefs.fast;
 const show=()=>{
   if(pane!=='crate'||reveal!==rack||rack.pending!==i||rack.n!==i)return;
   rack.pending=null;rack.n++;
   drawBox(i,'single');fx.crateTone(q,quick);
 };
 rack.pending=i;
 if(q===3&&!quick){
   drawBox();fx.chink(-10,.1,.065);
   setTimeout(show,255);
 }else show();
}
const stormAt=leg=>F.stormRule(g.weather[Math.floor(leg/3)%g.weather.length],leg);
function chart(){
 const [title,desc]=F.events[F.eventId(g)],id=F.eventId(g);
 const event=id===0?(g.items.length?g.items.map((k,i)=>btn('event',relics[k][0],'soft',i)).join(''):'<p>需要先获得船具</p>'):id===2?suitsCN.map((s,i)=>btn('event',s,'soft',i)).join(''):btn('event','接受奇遇','soft',0,id===3&&(g.coins<2||g.tide>=F.cap(g)));
 const preview=(route,n=1)=>fmt(F.target(g,g.leg+n,route))+' 分';
 const storm=stormAt(g.leg+(g.leg%3===0?2:1));
 open('chart',`<div class="event"><em>港口奇遇 · 可跳过</em><h3>${title}</h3><p>${desc}</p>
 ${g.eventDone?'<strong>已接受 · '+(id===0?relics[g.prize]?.[0]||'已交换':id===2?suitsCN[g.pinned]+' 顺风':'已生效')+'</strong>':'<div class="choices">'+event+'</div>'}</div>
 <h3>选择航道</h3><p>前方风暴 · ${storm[1]}，${g.items.includes('harbor')?'避风港已免疫':storm[2]}</p>
 ${btn('sailout',icon('wave')+'<span>安全航道<small>正常奖励</small></span><em>'+preview('safe')+'</em>','pickrow','safe')}
 ${btn('sailout',icon('crown')+'<span>海盗湾<small>目标 +40%，过关多赚 7 金币</small></span><em>'+preview('risk')+'</em>','pickrow','risk')}
 ${g.leg%3===0?btn('sailout',icon('star')+'<span>危险捷径<small>跳过远洋，直达风暴，获得 4 金币与 4 潮能'+(g.licenses.includes(4)?'，信鸽加送航令与升级':'')+'</small></span><em>'+preview('skip',2)+'</em>','pickrow','skip'):''}
 ${back('close','返回商店')}`,'航线与奇遇',portName(F.port(g))+' · '+g.coins+' 金币');
}
function rules(){
 open('rules',`<p>每次打 1～5 张，累计得分达到目标就进港。蓝色点数 × 橙色倍率，最后向下取整。</p>
 <p><b>金色 ✓ 计分牌</b> 加入计算。<b>蓝色 − 非计分牌</b> 只随手打出，算出牌张数。例如 8、8、3、K 通常只计两张 8。</p>
 <p><b>顺风</b> 是本段指定的花色 ${mood(g.breeze)}。通常每张计分的顺风牌积 1 格<b>潮能</b>。花 3 格乘风使倍率 ×2，或点潮能条花 2 格换一次弃牌。</p>
 ${hazard()?'<p class="storm">'+hazard()[1]+' · '+stormExample()+'</p>':''}
 ${charterLink()}
 <details><summary>强化与印记 · 可叠加镀层</summary>${[...F.tempers.slice(1),...F.marks.slice(1)].map(([n,d])=>'<p><b>'+n+'</b>　'+d+'</p>').join('')}</details>
 <p>A 算 11，J/Q/K 算 10。下表列出牌型基础值与升级后的数值。</p>
 ${hands.map(([name,a,b,c,d,desc],i)=>`<div class="rule"><span>${name} <em>Lv.${g.levels[i]}</em><small>${desc}</small></span><strong>${F.base(g,i).join(' × ')}<small>下级 ${F.base(g,i,1).join(' × ')}</small></strong></div>`).reverse().join('')}
 <p>对子和两对从第 9 级起，点数成长减半。顺子、同花、葫芦和四条中最高的等级每超过 1 级，给对子、两对和三条加 12 点数和 1 倍率，最多四次。</p>
 ${info('领航加成','+'+12*F.support(g)+' 点 · +'+F.support(g)+' 倍率')}
 ${btn('surf','蓄浪与船体改装 ›','strip')}
 <p>先算牌型与单牌，再算留牌和从左到右的船具。齐鸣、破浪与乘风之后才结算天平和风暴。点「明细」预览每一步。</p>
 <p>船坞附魔可替换原镀层。海盐留在手中使倍率 ×1.25。潮印弃掉时积 1 潮能。星火首次计分 +4 倍率，此后每计分一手永久再加 4。重复触发按本手的数值计算。</p>
 <p>顺风牌积攒潮能，点潮能条可换弃牌。船坞每港可改造两次，工坊增加一次。${dyeRule}，换货不会重置。补给可选课程和船具。走岔路可接受奇遇或挑战更高目标。</p><p>每关基础奖励 3 / 4 / 5 金币，每剩一次出牌赚 1，结算前每持有 5 金币赚 1 利息，上限 5。只在本局使用，无真实货币。</p>
 ${foot(btn('close','回牌桌','primary'))}`,'牌型与计分','点数 × 倍率');
}
function route(){
 open('route',`${hazard()?'<div class="event"><b>'+hazard()[1]+' · '+hazard()[2]+'</b><p>例 · '+stormExample()+'</p></div>':''}<p>${runName()} · ${F.ships[g.ship][1]}</p><p>每个海域通过近岸、远洋、风暴三段。越过第 8 个海域即通关，之后可选无尽航程。</p>
 ${times(Math.max(8,F.port(g)+1),i=>{
 const hz=stormAt(i*3+2);
 return `<div class="route ${F.port(g)===i?'now':''}"><strong>${i+1} · ${portName(i)}</strong><span>${i<F.port(g)?'已通过':hz[1]}</span><small>${F.targets[i]?'目标 '+[0,1,2].map(x=>fmt(F.target(g,i*3+x))).join(' / '):'无尽航线'} · ${hz[2]}</small></div>`;
 })}${foot(btn('settings','自选种子','soft')+btn('close','继续','primary'))}`,'航线 · '+g.seed,g.seed==='LUNA10'?'首航教学':'种子航线');
}
function atlas(){
 open('atlas',charterLink()+`<p>按品质展开查看。品质表示用途与触发机制，不是强度排名。获得过的船具会永久点亮。</p>`+
 F.qualities.map(([name,desc],q)=>{
   const keys=Object.keys(relics).filter(k=>qt(k)===q);
   return `<details name="tool-quality" class="quality atlas-group q${q}"><summary>${name} · ${keys.filter(k=>log.seen.includes(k)).length}/${keys.length}</summary><p>${desc}</p>`+
     keys.map(k=>`<div class="gear-item quality q${q} ${log.seen.includes(k)?'':'unknown'}" data-tool="${k}">${stamp(k)}<span>${relics[k][0]} ${qbadge(k)} <em>${log.seen.includes(k)?'已收集':'未获得'}</em><small>${relics[k][2]}</small></span></div>`).join('')+'</details>';
 }).join('')+foot(btn('settings','航行设置','soft')+btn('close','返回','primary')),'船具图鉴 · '+log.seen.length+'/'+Object.keys(relics).length);
}
const origin=r=>[F.ships[r.ship]?.[0],F.modes[r.mode]?.[0],r.daily?'每日':'',
 /^[A-Z0-9]{1,12}$/.test(r.seed)?r.seed:''].filter(Boolean).join(' · ');
const badgeCount=()=>badges.filter(([name])=>log.badges.includes(name)).length+'/'+badges.length;
function notice({unlocked,previous}){
 const lines=[];
 if(previous)lines.push('单手新纪录　'+fmt(previous)+' → '+fmt(prefs.best));
 if(unlocked.length)lines.push('解锁成就 · '+unlocked.join('、'));
 return lines.length?btn('archive',icon('crown',21)+'<span>'+lines.join('<br>')+'</span> ›',
   'log-notice'+(prefs.fast||motion.matches?'':' shimmer'),unlocked.length?'latest':'best'):'';
}
function bests(){
 const r=log.records,top=r.hand;
 const context=top?[hands[top.h]?.[0],top.leg?'第 '+top.leg+' 段':'',origin(top)].filter(Boolean).join(' · '):'';
 const gear=top?.triggered?.map(k=>relics[k]?.[0]).filter(Boolean).join('、');
 const stat=(label,value)=>'<div><small>'+label+'</small><b>'+value+'</b></div>';
 return '<div class="log-hero">'+icon('crown',32)+'<span>历史最高单手</span><strong>'+
    (top?fmt(top.value):'—')+'</strong><small>'+(top?context||'来自旧存档':'打出第一手，留下你的纪录')+'</small>'+
    (top?.a!=null?'<small>'+fmt(top.a)+' 点 × '+fmt(top.b)+' 倍</small>':'')+
    (gear?'<small>触发船具 · '+gear+'</small>':'')+
    (top?.value>=1e11?'<small>'+top.value.toLocaleString('en-US')+'</small>':'')+'</div>'+
   '<div class="log-stats">'+stat('最远通过',log.furthest+' 段')+stat('单段过关最高分',r.stage?fmt(r.stage):'—')+
   stat('单手最高倍率',r.mult?'×'+fmt(r.mult):'—')+stat('单手最多触发船具',r.chain+' 件')+
   stat('最多持有金币',fmt(r.coins))+stat('单局最多改造',r.edits+' 次')+'</div>'+
   '<details><summary>各牌型最高分 · '+Object.keys(r.hands).length+'/'+hands.length+'</summary>'+
   hands.map(([title],i)=>{
    const hit=r.hands[i];
    return '<div class="rule"><span>'+title+(hit?'<small>第 '+hit.leg+' 段 · '+origin(hit)+'</small>':'')+
      '</span><strong>'+(hit?fmt(hit.value):'—')+'</strong></div>';
   }).join('')+'</details>'+
   '<details><summary>各难度最佳战绩</summary>'+
   [0,3,1,2].map(i=>{
     const mode=r.modes[i];
     return '<div class="rule"><span>'+F.modes[i][0]+'<small>最远通过 '+(mode?.legs||0)+' 段</small></span><strong>'+
       (mode?.best?fmt(mode.best):'—')+'<small>最高单手</small></strong></div>';
   }).join('')+'</details>';
}
function achievements(){
 return groups.map(([title,symbol,list])=>'<h3 class="log-group">'+icon(symbol)+title+'</h3>'+
   list.map(([name,desc,goal,progress])=>{
    const earned=log.badges.includes(name),value=Number(progress()||0);
    const count=goal===1?'待解锁':fmt(value)+' / '+fmt(goal);
    return '<div class="medal'+(earned?' earned':'')+'"><div><b>'+name+'</b><small>'+desc+'</small></div>'+
      '<span>'+(earned?icon('star',16)+' 已达成':count)+'</span>'+
      (earned||goal===1?'':'<i aria-hidden="true" style="--progress:'+Math.min(100,100*value/goal)+'%"></i>')+'</div>';
   }).join('')).join('');
}
function recent(){
 return '<h3>最近 20 次航程</h3>'+ (log.runs.map(r=>'<div class="rule"><span>'+r.legs+' 段'+
   (r.won?' · 通关':'')+'<small>'+origin(r)+'</small></span><strong>'+fmt(r.best)+
   '<small>最高单手</small></strong></div>').join('')||'<p>结束航程后，这里将记录你的战绩。</p>');
}
function archive(tab){
 const latest=tab==='latest';
 if(latest)tab='badges';
 const pages={best:['历史最佳',bests],badges:['成就',achievements],runs:['最近航程',recent]};
 if(!Object.hasOwn(pages,tab))tab='best';
 const tabs=Object.entries(pages).map(([id,[name]])=>
   '<button data-a="archive" data-i="'+id+'" aria-pressed="'+(id===tab)+'">'+name+'</button>').join('');
 open('archive','<div class="port-tabs log-tabs">'+tabs+'</div>'+pages[tab][1]()+
   foot(btn('settings','航行设置','soft')+btn('close',g.status==='play'?'回牌桌':g.status==='store'?'回港口':'回结算','primary')),
   '航海战绩','已达成 '+badgeCount()+' 项成就');
 if(latest){
   const i=badges.findIndex(([name])=>name===log.badges.at(-1));
   const row=$('sheet').querySelectorAll('.medal')[i];
   row?.classList.add('fresh');
   row?.scrollIntoView({block:'center'});
 }
}
const shakeLabel=()=>'计分跳动 · '+(motion.matches||!prefs.shake?'关':prefs.shake===1?'强':'轻');
const setting=(action,glyph,label,active,disabled=false)=>
 btn(action,icon(glyph,16)+label,active?'soft active':'soft','',disabled);
function settings(){
 const day=daySeed();
 open('settings',`
 <div class="captain">${icon('helm',32)}<div><b>${runName()}</b><p>${g.seed} · 最高单手 ${fmt(prefs.best)}</p></div></div>
 <h3>新航程 · 选择船只与难度</h3><div class="moves">${btn('fleet',F.ships[launchShip][0]+' · '+F.modes[launchMode][0]+' ›','soft')}${btn('random','随机航线','primary')}</div>
 ${btn('daily',icon('star')+' 今日挑战 · '+day.slice(1)+'　'+(log.daily[day]||0)+' 段','strip')}
 <p>每日固定为探索号 · 险海。按本机日期更新，可重复挑战。</p>
 <div class="moves">${btn('atlas','图鉴 '+log.seen.length+'/'+Object.keys(relics).length,'soft')}${btn('archive','成就 '+badgeCount(),'soft','badges')}</div>
 <details open><summary>教学与自选种子</summary>
 <label>航线种子（1～12 位字母或数字）<input id="seed" maxlength="12" autocapitalize="characters" autocomplete="off" value="${g.seed}"></label>
 <div class="moves">${btn('custom','用此种子开局','soft')}${btn('tutorial','首航教学','soft')}</div></details>
 <div class="options">${setting('sound','sound','声音 · '+(prefs.sound?'开':'关'),prefs.sound)}${setting('bgm','note','配乐 · '+(prefs.bgm?'开':'关'),prefs.bgm,!prefs.sound)}
 ${setting('fast','fast','快速计分 · '+(prefs.fast?'开':'关'),prefs.fast)}${setting('estimate','deck',prefs.estimate?'预览 · 仅基础':'预览 · 完整',!prefs.estimate)}
 ${setting('shake','wave',shakeLabel(),prefs.shake&&!motion.matches,motion.matches)}</div>
 <p>${motion.matches?'系统已开启减少动态效果，计分跳动已暂停。':prefs.fast?'快速计分会跳过船具和手牌的跳动。':''}计分中可点「跳过计分」，之后可随时复盘上手。仅基础模式隐藏最终分数，可预览触发的船具。当前进度自动保存在此浏览器。</p>
 ${foot(btn('close','返回','primary'))}`,'航行设置','夜航牌局 · 3.3 逆风航路');
}
function fleet(){
 open('fleet',F.ships.map(([name,desc,need],i)=>{
  const off=log.furthest<need;
  return btn('vessel',icon(['sail','shell','crown','moon','wave','star'][i],23)+`<span>${name}<small>${desc}</small></span><em>${off?need+' 段解锁':launchShip===i?'已选':'选择'}</em>`,'pickrow '+(launchShip===i?'chosen':''),i,off);
 }).join('')+'<h3>海况</h3>'+[0,3,1,2].map(i=>{const [name,,desc]=F.modes[i];return btn('difficulty',`<span>${name}<small>${desc}</small></span><em>${launchMode===i?'已选':'选择'}</em>`,'pickrow '+(launchMode===i?'chosen':''),i)}).join('')+
 foot(btn('settings','返回','soft')+btn('random','随机出航','primary')),'选择船只','最远抵达 · '+log.furthest+' 段');
}
function restart(seed,ship=launchShip,mode=launchMode,daily=false){
 if(!/^[A-Z0-9]{1,12}$/.test(seed)){const el=$('seed');if(el){el.setCustomValidity('请输入 1～12 位英文字母或数字');el.reportValidity();el.oninput=()=>el.setCustomValidity('');}return;}
 pending=seed;nextShip=ship;nextMode=mode;nextDaily=daily;
 if(g.status==='lost'){reset();return;}
 open('reset',`<p>${F.ships[ship][0]} · ${F.modes[mode][0]} · ${seed}</p><p>新航程会替换当前进度，已获得的成就和图鉴将保留。</p>${foot(btn('close','取消','soft')+btn('reset','确认开局','primary'))}`,'重新启航？');
}
function reset(){
 update(g,null,false,true);launchShip=nextShip;launchMode=nextMode;
 lastHand=null;g=F.start(pending,nextShip,nextMode,nextDaily);reveal=null;sel=[];boost=false;close();render();music(5);
}
function surf(){
 open('surf',`${info('蓄浪进度',g.wave+' / 3')}
 <p>每手满足任一条件就蓄 1 格，跨段保留。打出顺子或更高牌型、触发至少 3 件不同计分船具，或同手产生至少 2 格潮能。</p>
 <p>蓄满后下一手自动破浪，倍率 ×${g.rig?3:2}，可以叠加乘风。破浪当手不再蓄浪。至少五件船具参与计分时，再触发「五件齐鸣」×2。</p>
 <h3>船体改装 · ${g.rig}/3</h3><p>第一次通过风暴后在港口依次购买，本局有效，不占船具位。</p>
 ${F.rigging.map(([name,cost,desc],i)=>'<div class="rule"><span>'+name+'<small>'+desc+'</small></span><strong>'+(i<g.rig?'已安装':cost+' 金币')+'</strong></div>').join('')}
 ${foot(btn('close','回牌桌','primary'))}`,'蓄浪与破浪','NIGHT PASSAGE · SURF');
}
function tide(){
 open('tide',`<p>这段航程的顺风花色是 ${mood(g.breeze)} ${suitsCN[g.breeze]}。每张参与计分的顺风牌充 1 格，最多存 ${F.cap(g)} 格，跨关保留。</p><p>花 3 格发动「乘风」，本手得分翻倍。出牌前再点一次即可取消。也可花 2 格换一次弃牌。</p>
 ${info('目前潮能',g.tide+' / '+F.cap(g))+foot(btn('navigate','换 1 次弃牌','soft','',g.tide<2)+btn('close','知道了','primary'))}`,'顺风与潮能');
}
async function cast(){
 const best=prefs.best,cards=sel.map(id=>({...g.deck[id]})),prior=g.tide;
 const p=F.play(g,sel,boost);if(!p)return;
 lastHand=describeHand(p,cards,g.breeze,g.tide-prior+(boost?3:0),g.score>=g.goal);
 const firstMark=fx.milestone(p.points,best);
 const cleared=g.status==='won'||g.status==='victory',tier=fx.now(p,g,cleared);
 locked=true;const changes=save(p);
 $('app').classList.add('busy');
 try{
   if(!prefs.fast&&!motion.matches){
     $('buttons').firstElementChild.outerHTML=btn('skipScore',icon('fast',19)+'跳过计分','discard');
     $('buttons').lastElementChild.disabled=true;
     await fx.run(p,g,cleared,firstMark,prefs.shake);
   }
   else fx.quick(tier);
 }finally{
   fx.finish();locked=false;sel=[];boost=false;$('app').classList.remove('busy');render();resume(firstMark,changes);
   if(g.status==='play'){
     const messages=[changes.previous?'单手新纪录':'',changes.unlocked.length?'解锁成就 · '+changes.unlocked.join('、'):'',receipt()].filter(Boolean);
     if(messages.length)toast(messages.join(' · '));
     $('readout').innerHTML='<div class="pairs"><span>本手入账 · '+hands[p.h][0]+'</span><strong>+'+fmt(p.points)+'</strong></div><div class="small">'+reviewLink()+'还差 '+fmt(Math.max(0,g.goal-g.score))+' 分'+(g.wave===3?' · 下手破浪 ×'+(g.rig?3:2):p.buildWave?' · 蓄浪 +1':'')+'</div>';
   }
 }
}
const labCheckpoint={"licenses":[],"finish":{},"scrolls":[],"scrollBought":false,"pact":false,"ship":0,"mode":0,"daily":false,"wave":1,"rig":0,"removed":0,"edits":16,"broke":5,"trips":1,"pinned":1,"discards":0,"dumped":[],"route":"safe","eventDone":false,"repairs":0,"pack":false,"crate":false,"bonus":false,"visits":[{"leg":3,"id":2},{"leg":5,"id":2},{"leg":8,"id":1}],"maxChain":4,"v":1,"seed":"WAKE24","rng":1095189105,"leg":14,"coins":13,"tide":2,"used":42,"record":165600,"levels":[1,1,1,1,1,11,1,1,1,1,1,1],"deck":[{"id":0,"r":2,"s":1,"foil":0},{"id":1,"r":3,"s":1,"foil":0},{"id":2,"r":4,"s":1,"foil":0},{"id":3,"r":5,"s":1,"foil":0},{"id":4,"r":6,"s":1,"foil":0},{"id":5,"r":7,"s":1,"foil":0},{"id":6,"r":8,"s":1,"foil":0},{"id":7,"r":9,"s":1,"foil":0},{"id":8,"r":10,"s":1,"foil":0},{"id":9,"r":11,"s":1,"foil":0},{"id":10,"r":12,"s":1,"foil":0},{"id":11,"r":13,"s":1,"foil":0},{"id":12,"r":14,"s":1,"foil":0},{"id":13,"r":2,"s":1,"foil":0},{"id":14,"r":3,"s":1,"foil":0},{"id":15,"r":4,"s":1,"foil":0},{"id":16,"r":5,"s":1,"foil":0},{"id":17,"r":6,"s":1,"foil":0},{"id":18,"r":7,"s":1,"foil":0},{"id":19,"r":8,"s":1,"foil":0},{"id":20,"r":9,"s":1,"foil":0},{"id":21,"r":10,"s":1,"foil":0},{"id":22,"r":11,"s":1,"foil":0},{"id":23,"r":12,"s":1,"foil":0},{"id":24,"r":13,"s":1,"foil":0},{"id":25,"r":14,"s":1,"foil":0},{"id":26,"r":2,"s":1,"foil":0},{"id":27,"r":3,"s":1,"foil":0},{"id":28,"r":4,"s":1,"foil":0},{"id":29,"r":5,"s":2,"foil":0},{"id":30,"r":6,"s":2,"foil":0},{"id":31,"r":7,"s":2,"foil":0},{"id":32,"r":8,"s":2,"foil":0},{"id":33,"r":9,"s":2,"foil":0},{"id":34,"r":10,"s":2,"foil":0},{"id":35,"r":11,"s":2,"foil":0},{"id":36,"r":12,"s":2,"foil":0},{"id":37,"r":13,"s":2,"foil":0},{"id":38,"r":14,"s":2,"foil":0},{"id":39,"r":2,"s":3,"foil":0},{"id":40,"r":3,"s":3,"foil":0},{"id":41,"r":4,"s":3,"foil":0},{"id":42,"r":5,"s":3,"foil":0},{"id":43,"r":6,"s":3,"foil":0},{"id":44,"r":7,"s":3,"foil":0},{"id":45,"r":8,"s":3,"foil":0},{"id":46,"r":9,"s":3,"foil":0},{"id":47,"r":10,"s":3,"foil":0},{"id":48,"r":11,"s":3,"foil":0},{"id":49,"r":12,"s":3,"foil":0},{"id":50,"r":13,"s":3,"foil":0},{"id":51,"r":14,"s":3,"foil":0}],"items":["heart","foam","flare","geyser","surge"],"history":[{"h":3,"score":353,"leg":0,"route":"safe","points":117,"chain":0,"crest":false},{"h":5,"score":536,"leg":1,"route":"safe","points":536,"chain":0,"crest":false},{"h":1,"score":1020,"leg":2,"route":"safe","points":924,"chain":1,"crest":true},{"h":2,"score":1176,"leg":3,"route":"safe","points":1176,"chain":2,"crest":false},{"h":2,"score":1672,"leg":4,"route":"safe","points":792,"chain":1,"crest":false},{"h":2,"score":16473,"leg":5,"route":"safe","points":16473,"chain":3,"crest":true},{"h":1,"score":6912,"leg":6,"route":"safe","points":6912,"chain":3,"crest":false},{"h":2,"score":5712,"leg":7,"route":"safe","points":5712,"chain":2,"crest":false},{"h":2,"score":9328,"leg":8,"route":"safe","points":9328,"chain":2,"crest":false},{"h":5,"score":165600,"leg":9,"route":"safe","points":165600,"chain":4,"crest":true},{"h":1,"score":10416,"leg":10,"route":"safe","points":10416,"chain":2,"crest":false},{"h":2,"score":31160,"leg":11,"route":"safe","points":31160,"chain":3,"crest":false},{"h":5,"score":35904,"leg":12,"route":"safe","points":35904,"chain":2,"crest":false},{"h":2,"score":45760,"leg":13,"route":"safe","points":45760,"chain":3,"crest":true},{"h":5,"score":23072,"leg":14,"route":"safe","points":6720,"chain":1,"crest":false}],"maxLeg":15,"stats":{"hands":[0,4,11,1,1,4,0,0,0,0,0,0],"turn":21,"steady":8,"humble":3,"tower":1,"straights":1,"added":0,"broken":0,"absorbed":0,"faces":0,"lucky":0,"age":0,"ration":0,"sold":2,"rerolls":0,"skips":0,"used":0},"weather":["toll","chains","fog","frost","rain","mirage","headwind","current","whale","shallow","reef","deep","tempest","eclipse"],"status":"won","hazard":"rain","goal":22000,"breeze":1,"throws":3,"plays":1,"penalty":"","hand":[0,41,39,36,1,40,27,42],"stack":[11,23,33,31,8,16,21,48,45,49,2,22,14,15,18,6,12,20,26,50,32,44,5,29,37,4,38,24,9,10,35],"receipt":{"gold":0,"held":0,"blue":0,"broken":0},"score":23072,"round":3,"last":5,"win":{"pay":5,"interest":1,"spare":1,"extra":0,"bounty":0,"sum":7},"stock":[],"refresh":5};
// Included inside the playtest bridge only.
function labLink(){
 return btn('lab','试玩 '+arm+' · '+PassageLab.arms[arm].name+'　切换或导出 ›','strip lab-link');
}
function labPanel(){
 const log=g.labLog||[],plays=log.filter(x=>x.op==='play'),late=plays.filter(x=>x.leg>=13&&x.leg<=24&&x.round===1);
 const direct=late.filter(x=>!x.discards&&x.clear).length;
 open('lab','<p>仅改变染色。每组独立保存，新组沿用当前种子，已有进度的组会继续原航程。</p>'+
  Object.entries(PassageLab.arms).map(([code,rule])=>btn('condition',
   '<span><b>'+code+' · '+rule.name+'</b><small>'+rule.detail+'</small></span><em>'+(arm===code?'当前':'进入 ›')+'</em>',
   'pickrow'+(arm===code?' chosen':''),code)).join('')+
  btn('sample','从第 15 段过关后试打 ›','strip lab-link')+
  '<h3>'+g.seed+' · 第 '+(g.leg+1)+' 段</h3>'+
  info(g.labStart?'样例开始后染色':'已染色',log.filter(x=>x.op==='yard'&&x.args[0]==='dye').length+' 张')+
  info(g.labStart?'样例第 16～24 段直接达标':'第 13～24 段不弃牌首手达标',direct+' / '+late.length)+
  '<p>记录留在本机。导出含种子、货架、买卖、手牌和出牌结果。重开前请先导出。</p>'+
  foot(btn('downloadLab','导出本局','soft')+btn('close','继续 '+arm+' 组','primary')),
  '染色对照试玩','夜航牌局 · 仅供测试');
}
function labAction(a,v){
 if(a==='lab'){labPanel();return true;}
 if(a==='sample'){
  open('sample','<p>WAKE24 · 常规探索号，原价自动航行至第 15 段。三组使用相同牌库和货架。</p>'+
   info('可用金币','13')+info('同花等级','11')+info('牌库红桃','29 / 52')+
   '<p>确认将替换 '+arm+' 组当前进度及本局操作记录。其他组不受影响。样例记录从本次进港开始。</p>'+
   foot(btn('lab','取消','soft')+btn('loadSample','确认进入港口','primary')),'试打后半程');
  return true;
 }
 if(a==='loadSample'&&pane==='sample'){
  update(g,null,false,true);
  g=structuredClone(labCheckpoint);g.labStart=16;
  launchShip=g.ship;launchMode=g.mode;sel=[];boost=false;lastHand=null;reveal=null;
  F.store(g);render();store();return true;
 }
 if(a==='condition'&&Object.hasOwn(PassageLab.arms,v)){
  if(v===arm){resume();return true;}
  const url=new URL(location.href);
  url.search=new URLSearchParams({arm:v,seed:g.seed,ship:g.ship,mode:g.mode,daily:+g.daily});
  location.assign(url);
  return true;
 }
 if(a==='downloadLab'){
  const {seed,ship,mode,daily,status,leg,coins,maxLeg,labLog=[]}=g;
  const data={version:1,fromLeg:g.labStart||1,arm,rule:PassageLab.arms[arm].detail,seed,ship,mode,daily,status,leg:leg+1,coins,maxLeg,events:labLog};
  const link=document.createElement('a');
  link.download='night-passage-'+arm+'-'+seed+'.json';
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  return true;
 }
 return false;
}

function action(a,v){
 if(labAction(a,v))return;
 const i=+v;
 switch(a){
   case 'surf':surf();break;
   case 'refitShip':if(F.refitShip(g)){render();store();music(4);music(11,.2,.07,.1);music(16,.25,.08,.2);}break;
   case 'builds':builds();break;
   case 'build':build(i);break;
   case 'permits':permits();break;
   case 'license':if(F.license(g,i)){render();permits();music(8);}break;
   case 'polish':if(F.polish(g,g.items[detail],i)){render();gear(detail);music(8);}break;
   case 'scrolls':scrollBag();break;
   case 'getScroll':if(F.supply(g,'scroll',i)){render();scrollBag();music(9);}break;
   case 'useScroll':if(F.useScroll(g,i,sel)){render();resume();music(10);}break;
   case 'yard':yard();break;
   case 'job':selectJob(v);break;
   case 'work':work(i);break;
   case 'salvage':cardID=i;verifyJob();break;
   case 'value':verifyJob(i);break;
   case 'apply':if(F.yard(g,job,cardID,arg)){
     const target=job==='rescue'?g.deck.at(-1):g.deck[cardID];
     render();yard();
     if(!prefs.fast&&!motion.matches&&target)fx.morphBanner(jobs[job],cardName(target));
     else music(12);
   }break;
   case 'chart':chart();break;
   case 'event':if(F.encounter(g,i)){render();chart();music(7);}break;
   case 'market':market();break;
   case 'crate':crate();break;
   case 'crate-next':openCrateNext();break;
   case 'crate-all':openCrateNext(true);break;
   case 'cache':
    if(pane==='crate'&&reveal?.n===3&&reveal.items[i]===F.gifts(g)[i]&&F.supply(g,a,i)){reveal=null;render();market();fx.coinSound();}break;
   case 'gift':case 'lesson':{
    const oldBase=a==='lesson'?F.base(g,i):null;
    if(F.supply(g,a==='gift'?'bonus':a,i)){
      render();market();
      if(a==='lesson'&&!prefs.fast&&!motion.matches){
        const [na,nb]=F.base(g,i);
        fx.levelUp(hands[i][0]+' Lv.'+g.levels[i],oldBase[0],oldBase[1],na,nb);
      }else fx.coinSound();
    }break;}
   case 'atlas':atlas();break;
   case 'archive':archive(v);break;
   case 'fleet':fleet();break;
   case 'vessel':launchShip=i;fleet();break;
   case 'difficulty':launchMode=i;fleet();break;
   case 'daily':restart(daySeed(),0,1,true);break;
   case 'estimate':prefs.estimate=!prefs.estimate;render();settings();break;
   case 'bgm':prefs.bgm=!prefs.bgm;save();settings();break;
   case 'pick':
    if(sel.includes(i)){sel=sel.filter(x=>x!==i);fx.cardFlick(Math.max(0,sel.length-1));}
    else if(sel.length<5){sel.push(i);fx.cardFlick(sel.length);}
    else return toast('一次最多选 5 张');
    hand();break;
   case 'hint':sel=g.hand.filter(id=>[5,13].includes(g.deck[id].r));hand();music(8);break;
   case 'clear':sel=[];hand();break;
   case 'sort':prefs.sort=prefs.sort==='rank'?'suit':'rank';hand();save();music(4);break;
   case 'play':cast();break;
   case 'discard':
    const beforeCoins=g.coins,beforeBag=g.scrolls.length,level=g.items.includes('ashes')&&!g.discards&&sel.length?F.pattern(sel.map(id=>g.deck[id]),g.items).h:null;
    if(F.discard(g,sel)){
      const report=[level!==null?hands[level][0]+'升至 '+g.levels[level]+' 级':'',g.coins>beforeCoins?'金币 +'+(g.coins-beforeCoins):'',g.scrolls.length>beforeBag?'航令 +'+(g.scrolls.length-beforeBag):''].filter(Boolean);
      if(report.length)toast(report.join(' · '));
      if(!motion.matches&&!prefs.fast)fx.toss(sel);
      sel=[];render();resume();fx.cardSweep();
    }break;
   case 'close':resume();break;
   case 'deck':showDeck();break;
   case 'tide':tide();break;
   case 'navigate':if(F.navigate(g)){boost=false;render();resume();toast('弃牌次数 +1');}break;
   case 'boost':if(g.tide<3)return tide();boost=!boost;hand();score();music(boost?12:-4);break;
   case 'rules':rules();break;
   case 'route':route();break;
   case 'breakdown':{
    const p=F.preview(g,sel,boost);
    if(p&&prefs.estimate){
     const active=p.triggered;
     open('preview','<p>参与计分的船具</p>'+(active.map(k=>info(relics[k][0],'触发')).join('')||'<p>本手没有船具加分。</p>')+back('close'),'基础预览');break;
    }
    if(p&&!p.err)breakdown(describeHand(p,sel.map(id=>g.deck[id]),g.breeze,gainFor(p),p.points+g.score>=g.goal),false);
    break;
   }
   case 'review':if(lastHand)breakdown(lastHand,true);break;
   case 'replay':playSteps();break;
   case 'relics':gearList();break;
   case 'inspect':case 'item':gear(i);break;
   case 'shift':if(F.shift(g,detail,i)){detail+=i;render();gear(detail);}break;
   case 'sell':if(F.sell(g,i)){render();store();music(8);}break;
   case 'store':if(F.store(g)){save();store();}break;
   case 'compare':compare(i);break;
   case 'exchange':{
     const draft=exchange(detail,i);
     if(draft){g=draft;render();store();fx.coinSound();}
     break;
   }
   case 'buy':
    if(g.stock[i]?.type==='foil')showDeck(i);
    else{
      const item=g.stock[i],oldBase=item?.type==='lesson'?F.base(g,item.k):null;
      if(F.buy(g,i)){
        render();store();
        if(item?.type==='lesson'&&!prefs.fast&&!motion.matches){
          const [na,nb]=F.base(g,item.k);
          fx.levelUp(hands[item.k][0]+' Lv.'+g.levels[item.k],oldBase[0],oldBase[1],na,nb);
        }else fx.coinSound();
      }
    }break;
   case 'foil':
    arg=i;
    open('foil',`<p>为 ${suitsCN[g.deck[i].s]} ${rank(g.deck[i].r)} 添加${foils[g.stock[detail].k][0]}镀层，之后每次参与计分都会生效。</p>${foot(btn('buy','重选','soft',detail)+btn('confirm','确认 '+cash(g.stock[detail].price),'primary'))}`,'确认镀层');
    break;
   case 'confirm':if(F.buy(g,detail,arg)){render();store();music(15);}break;
   case 'reroll':if(F.reroll(g)){save();store();music(6);}break;
   case 'sailout':case 'next':if(F.next(g,v||'safe')){sel=[];boost=false;render();close();music(10);}break;
   case 'settings':settings();break;
   case 'retry':restart(g.seed,g.ship,g.mode,g.daily);break;
   case 'sound':prefs.sound=!prefs.sound;fx.mute(!prefs.sound);save();settings();music(4);break;
   case 'shake':{
     prefs.shake=prefs.shake===1 ? .4 : prefs.shake ? 0 : 1;
     const toggle=$('sheet').querySelector('[data-a="shake"]');
     toggle.lastChild.textContent=shakeLabel();
     toggle.classList.toggle('active',!!prefs.shake);
     save();break;
   }
   case 'fast':prefs.fast=!prefs.fast;save();settings();break;
   case 'custom':restart($('seed').value.trim().toUpperCase());break;
   case 'tutorial':restart('LUNA10',0,0);break;
   case 'random':restart(Math.random().toString(36).slice(2,10).toUpperCase()||'SEA');break;
   case 'reset':reset();break;
 }
}
// Preview by translating the slots. Only a completed drop changes the saved order.
let drag=null,skipDropClick=false;
function preventGearScroll(e){
 if(drag?.active&&e.cancelable)e.preventDefault();
}
const gearSelector='.sortable .slot[data-a="item"],.sortable .slot[data-a="inspect"]';
function liftGear(){
 const d=drag;
 if(!d||d.active)return;
 clearTimeout(d.timer);
 d.active=true;
 d.row.classList.add('sorting');
 d.el.classList.add('lifted');
 d.gap=document.createElement('span');
 d.gap.className='gear-gap';
 d.tip=document.createElement('span');
 d.tip.className='gear-tip';
 d.row.append(d.gap,d.tip);
 previewGear(d.x,d.y);
}
function previewGear(x,y){
 const d=drag,first=d.boxes[0],last=d.boxes.at(-1);
 const dx=x-d.x,start=d.boxes[d.from];
 const left=Math.max(first.left,Math.min(last.left,start.left+dx));
 const to=d.boxes.reduce((best,b,i)=>Math.abs(b.left-left)<Math.abs(d.boxes[best].left-left)?i:best,0);
 const cancel=y<first.top-62||y>first.bottom+62||x<first.left-48||x>d.bounds.right+48;
 d.el.style.translate=(left-start.left)+'px -10px';
 if(d.to===to&&d.cancel===cancel)return;
 d.to=to;d.cancel=cancel;
 d.row.classList.toggle('cancel-drop',cancel);
 d.slots.forEach((slot,i)=>{
   if(i===d.from)return;
   const dest=i>d.from&&i<=to?i-1:i<d.from&&i>=to?i+1:i;
   slot.style.translate=(d.boxes[dest].left-d.boxes[i].left)+'px';
 });
 const target=d.boxes[to],offset=target.left-d.bounds.left;
 Object.assign(d.gap.style,{left:offset+'px',width:target.width+'px'});
 d.tip.textContent=cancel?'松开取消':relics[d.key][0]+' · 第 '+(to+1)+' 位';
 d.tip.style.left=Math.max(0,Math.min(d.bounds.width-d.tip.offsetWidth,offset+(target.width-d.tip.offsetWidth)/2))+'px';
}
function endGear(commit=false){
 const d=drag;
 if(!d)return;
 drag=null;
 clearTimeout(d.timer);
 d.row.removeEventListener('touchmove',preventGearScroll);
 if(d.el.hasPointerCapture(d.id))d.el.releasePointerCapture(d.id);
 if(!d.active)return;
 skipDropClick=true;
 d.gap.remove();d.tip.remove();
 d.row.classList.remove('sorting','cancel-drop');
 d.el.classList.remove('lifted');
 for(const slot of d.slots)slot.style.removeProperty('translate');
 if(!commit||d.cancel||d.from===d.to||locked||!d.el.isConnected||g.items[d.from]!==d.key)return;
 const step=Math.sign(d.to-d.from);
 for(let i=d.from;i!==d.to;i+=step)if(!F.shift(g,i,step))return;
 render();
 if(pane==='store'||pane==='relics'){
   const scroll=$('sheet').scrollTop;
   if(pane==='store')store();else gearList();
   $('sheet').scrollTop=scroll;
 }
 const row=($('sheet').open?$('sheet'):$('perks')).querySelector('.sortable');
 const landed=row.querySelectorAll('.slot')[d.to];
 if(!motion.matches&&!prefs.fast)landed.animate([{scale:'1.09',translate:'0 -8px'},{scale:'.96',offset:.7},{scale:'1',translate:'0 0'}],{duration:165,easing:'ease-out'});
 music(6,.09);
}
const cancelGear=()=>endGear(false);
document.addEventListener('pointerdown',e=>{
 skipDropClick=false;
 if(drag){cancelGear();skipDropClick=true;return}
 const el=e.target.closest(gearSelector);
 if(!el||locked||!e.isPrimary||e.button!==0)return;
 const row=el.closest('.sortable'),slots=[...row.querySelectorAll(gearSelector)];
 const from=slots.indexOf(el);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,row,slots,el,from,key:g.items[from],
       bounds:row.getBoundingClientRect(),boxes:slots.map(slot=>slot.getBoundingClientRect())};
 el.setPointerCapture(e.pointerId);
 if(e.pointerType==='touch')row.addEventListener('touchmove',preventGearScroll,{passive:false});
 drag.timer=setTimeout(liftGear,220);
});
document.addEventListener('pointermove',e=>{
 const d=drag;
 if(!d||d.id!==e.pointerId)return;
 if(!d.active){
   const x=Math.abs(e.clientX-d.x),y=Math.abs(e.clientY-d.y);
   if(y>8&&y>x){cancelGear();skipDropClick=true;return}
   if(x<(e.pointerType==='mouse'?5:12))return;
   liftGear();
 }
 previewGear(e.clientX,e.clientY);
});
document.addEventListener('pointerup',e=>{
 if(drag?.id!==e.pointerId)return;
 if(drag.active)previewGear(e.clientX,e.clientY);
 endGear(true);
});
for(const event of ['pointercancel','lostpointercapture']){
 document.addEventListener(event,e=>{if(e.pointerId===drag?.id)cancelGear()});
}
document.addEventListener('contextmenu',e=>{if(e.target.closest(gearSelector))e.preventDefault()});
document.addEventListener('keydown',e=>{
 if(!drag)return;
 if(e.key==='Escape'){e.preventDefault();cancelGear()}
 else if(e.key==='Enter'||e.key===' ')e.preventDefault();
});
window.addEventListener('blur',cancelGear);
window.addEventListener('resize',cancelGear);
document.addEventListener('visibilitychange',cancelGear);
document.addEventListener('click',e=>{
 if(drag||skipDropClick&&e.detail){e.preventDefault();return}
 const el=e.target.closest('button');
 if(locked){
   if(el?.dataset.a==='skipScore')fx.skip();
   return;
 }
 if(el?.disabled)return;
 if(el){action(el.dataset.a,el.dataset.i);fx.ambience(g,prefs);}
 else if(e.target===$('sheet')){
   const r=$('sheet').getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)resume();
 }
});
$('sheet').addEventListener('cancel',e=>{e.preventDefault();resume();});
if(matchMedia('(hover: hover)').matches){
 let tiltCard=null;
 $('hand').addEventListener('pointermove',e=>{
  if(motion.matches||locked){if(tiltCard){tiltCard.style.removeProperty('--rx');tiltCard.style.removeProperty('--ry');tiltCard=null;}return;}
  const c=e.target.closest('.card');
  if(tiltCard&&tiltCard!==c){tiltCard.style.removeProperty('--rx');tiltCard.style.removeProperty('--ry');}
  tiltCard=c;
  if(!c)return;
  const r=c.getBoundingClientRect();
  const px=(e.clientX-r.left)/r.width-.5, py=(e.clientY-r.top)/r.height-.5;
  c.style.setProperty('--rx',(-py*12).toFixed(1)+'deg');
  c.style.setProperty('--ry',(px*14).toFixed(1)+'deg');
 });
 $('hand').addEventListener('pointerleave',()=>{
  if(tiltCard){tiltCard.style.removeProperty('--rx');tiltCard.style.removeProperty('--ry');tiltCard=null;}
 });
}
render();resume();ready=true;if(!valid&&!query.has("arm"))labPanel();
})();
