/* Night Passage • presentation only */
'use strict';
(() => {
const $ = id=>document.getElementById(id), F=Fleet;
const {fmt,suits,suitsCN,hands,rank,relics,foils,ports,hazards}=F;
const key='night-passage:1';
const read=()=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
const saved=read(), valid=saved?.g?.v===1 && /^[A-Z0-9]{1,12}$/.test(saved.g.seed);
let g=valid?F.upgrade(saved.g):F.start('LUNA10'), sel=[], boost=false, locked=false, toastTimer;
let prefs={sound:true,fast:false,bgm:true,estimate:false,sort:'rank',best:0,...(saved?.prefs||{})};
const log={furthest:0,seen:[],badges:[],runs:[],daily:{},...saved?.log};
const badges=[
 ['初见风暴','越过第一场风暴',()=>g.maxLeg>=3],
 ['造船大师','一局完成 6 次船坞改造',()=>g.edits>=6],
 ['五重奏','单手触发 5 件不同计分船具',()=>g.maxChain>=5],
 ['万分浪潮','单手达到 10,000 分',()=>prefs.best>=10000],
 ['暗礁猎人','通过一次险道',()=>g.history.some(r=>r.route==='risk')],
 ['收藏家','获得 30 件不同船具',()=>log.seen.length>=30],
 ['日出之约','穿越日出海',()=>g.maxLeg>=24],
 ['深海王者','在深渊难度穿越日出海',()=>g.mode===2&&g.maxLeg>=24]
];
let launchShip=g.ship,launchMode=g.mode,nextShip,nextMode,nextDaily;
const daySeed=()=>{const d=new Date();return 'D'+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')};
const runName=()=>F.ships[g.ship][0]+' · '+F.modes[g.mode][0]+(g.daily?' · 每日':'');
function journal(leave=false){
 log.furthest=Math.max(g.maxLeg,log.furthest);
 for(const k of g.items)if(!log.seen.includes(k))log.seen.push(k);
 for(const [title,,earned] of badges)if(!log.badges.includes(title)&&earned())log.badges.push(title);
 if(g.daily)log.daily[g.seed]=Math.max(g.maxLeg,log.daily[g.seed]||0);
 if(leave||['lost','victory'].includes(g.status)){
   const last=log.runs[0];
   if(last&&log.active)log.runs.shift();
   if(g.maxLeg||g.round||g.discards)log.runs.unshift({seed:g.seed,ship:g.ship,mode:g.mode,legs:g.maxLeg,best:g.record,daily:g.daily,won:g.maxLeg>=24});
   log.runs.length=Math.min(20,log.runs.length);log.active=!leave;
 }
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const fx=PassageFX;fx.mute(!prefs.sound);
let pane='', arg='', detail=-1, pending, reveal=null;
function save(){
  prefs.best=Math.max(prefs.best,g.record);
  journal();
 try{localStorage.setItem(key,JSON.stringify({g,prefs,log}));}catch{toast('浏览器未开放本地存档，本局请勿刷新');}
}
const music=(note=0,len=.13,gain=.045,delay=0)=>fx.chink(note,len,gain*1.7,delay);
const paths={
 menu:'M4 6h16M4 12h16M4 18h16',close:'M5 5l14 14M19 5L5 19',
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
$('menu').innerHTML=icon('menu',22);$('sign').innerHTML=icon('compass',34);
const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
$('stars').innerHTML=times(42,i=>`<use href="#star" x="${88+i*141%315}" y="${i*i*7%77}" width="${i%6+1}" height="${i%6+1}" style="color:#fff5c9;animation-delay:-${i*.29}s"/>`);
$('waves').innerHTML=times(72,i=>`<path d="M${190+i*83%209} ${126+i*13%53}h${2+i*19%35}" stroke="${i*83%209>84&&i*83%209<133?'#ffe496':'#63acbb'}" opacity="${.16+.12*(i%4)}" stroke-width="${.5+.4*(i%3)}"/>`);
const btn=(a,t,c='',v='',off=false,label='')=>`<button data-a="${a}" data-i="${v}" class="${c}" ${off?'disabled':''} ${label?'aria-label="'+label+'"':''}>${t}</button>`;
const hazard=()=>F.storms.find(([k])=>k===g.hazard);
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
 const text=roles[k]?.()||'需要满足效果条件';
 return '<p class="build-hint"><b>构筑提示</b> '+text+(pairing[k]?.length?' · 可尝试搭配 '+pairing[k].join('、'):'')+'</p>';
}
const info=(t,m)=>`<div class="row"><span>${t}</span><strong>${m}</strong></div>`;
function toast(msg){
 $('toast').textContent=msg;$('toast').className='show';clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').className='',1750);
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
 $('perks').innerHTML=`<div class="hold"><button data-a="relics" class="hold-name">船具 <em>${g.items.length}/5</em></button>
 ${times(5,i=>{const k=g.items[i];return btn(k?'item':'relics',k?stamp(k):'<span class="void">✧</span>','slot',i,false,k?relics[k][0]+' · '+qname(k):'空船具位，查看说明')})}
 </div>
 <div class="tide"><button data-a="tide" aria-label="潮能规则与兑换"><span class="breeze">${mood(g.breeze)} 顺风</span><span class="meter">${times(F.cap(g),i=>'<i class="'+(i<g.tide?'on':'')+'"></i>')}</span>${g.tide}/${F.cap(g)}</button>
 ${btn('boost',boost?'已乘风 ×2':'乘风 ×2',boost?'charged lit':g.tide>=3?'charged':'dim','',false,boost?'取消乘风':'乘风，消耗 3 潮能使得分翻倍')}</div>
 ${hz?btn('route',hz[1]+' · '+hz[2],'warning'):''}`;
}
function readout(p){
 if(prefs.estimate&&p&&!p.err){
   const [a,b]=F.base(g,p.h);
   const hits=new Set(p.steps.map(s=>s.source).filter(Boolean));
   $('readout').innerHTML=`<div class="pairs"><span>${hands[p.h][0]} · 基础</span><strong>${a} × ${b}</strong></div><div class="small">${hits.size} 件船具触发 · 出牌揭晓 ${btn('breakdown','预览 ›','explain')}</div>`;return;
 }
 $('readout').innerHTML=p?`<div class="pairs"><span>${hands[p.h][0]} <em>Lv.${g.levels[p.h]}</em>${!p.err&&p.crest?'<small class="crest-label">破浪</small>':!p.err&&p.chain===5?'<small class="crest-label">齐鸣</small>':''}</span><strong>${p.err?'不可出牌':'+'+fmt(p.points)}</strong></div>
 <div class="small">${p.err||`<span class="a">${fmt(p.a)} 点</span> × <span class="b">${fmt(p.b)} 倍</span> ${p.gain?' · 潮能 +'+Math.min(p.gain,F.cap(g)-g.tide+(boost?3:0)):''}`}
 ${btn('breakdown','明细 ›','explain')}</div>`:
 `<div class="pairs"><span>${first()?'首航 · 试试葫芦':'选 1～5 张牌'}</span>${btn(first()?'hint':'rules',first()?'帮我选 ›':'牌型表 ›','explain')}</div>
 <div class="small">${first()?'点三张 5 和两张 K，刚好够 300 分。':g.last!==null?'上手：'+hands[g.last][0]+' · 还差 '+fmt(Math.max(0,g.goal-g.score))+' 分':g.hazard==='rain'?'暴雨期间无法积攒潮能，可消耗已有储备。':g.hazard==='silence'?'静海期间可用 2 格潮能换 1 次弃牌。':'顺风花色计分可攒潮能，满 3 格可翻倍。'}</div>`;
}
function hand(){
 const p=F.preview(g,sel,boost);
 const gauge=document.querySelector('.surf-badge');
 gauge.querySelectorAll('i').forEach((dot,i)=>dot.classList.toggle('pending',!!p?.buildWave&&!p.err&&i===g.wave));
 readout(p);
 $('tools').innerHTML=`<div>手牌 <em>${sel.length}/5</em>${sel.length?btn('clear','清空'):''}</div>${btn('sort',icon('sort',16)+(prefs.sort==='rank'?'按花色排':'按点数排'))}`;
 const sorted=g.hand.map(i=>g.deck[i]).sort((a,b)=>prefs.sort==='rank'?b.r-a.r||a.s-b.s:a.s-b.s||b.r-a.r);
 const previous=Array.from($('hand').children);
 const frag=document.createDocumentFragment();
 for(const [index,c] of sorted.entries()){
   let el=previous.find(e=>Number(e.dataset.i)===c.id);
   if(!el||el.dataset.face!==cardName(c)){

     el=document.createElement('button');el.dataset.face=cardName(c);el.dataset.a='pick';el.dataset.i=c.id;
     el.setAttribute('aria-label',suitsCN[c.s]+rank(c.r)+(c.foil?' '+foils[c.foil][0]:''));
     el.style.setProperty('--delay',index*35+'ms');
     el.innerHTML=`<span class="num">${rank(c.r)}</span><span class="corner">${mood(c.s)}</span><span class="pip">${mood(c.s)}</span>
     ${c.r>10&&c.r!==14?'<span class="regal">'+icon('crown',21)+'</span>':''}
     ${c.foil?'<span class="foil">'+(c.foil===6?'火 +'+4*((c.spark||0)+1):c.foil===5?'弃 +1':c.foil===4?'留 ×1.25':foils[c.foil][1].split(' ')[0])+'</span>':''}
     <span class="check"></span>`;
     el.animate?.(motion.matches||prefs.fast?[]:[{transform:'translate(10px,-12px) rotateY(78deg)',opacity:.1},{transform:'none',opacity:1}],{duration:240,delay:index*27,fill:'backwards'});
   }
   const on=sel.includes(c.id);
   el.className=`card s${c.s} f${c.foil} ${on?'picked':''} ${on&&!p?.scoring.includes(c.id)?'spare':''}`;
   el.setAttribute('aria-pressed',on?'true':'false');
   el.querySelector('.check').textContent=on?(p?.scoring.includes(c.id)?'✓':'−'):'';
   frag.append(el);
 }
 $('hand').replaceChildren(frag);
 const err=F.discardError(g,sel);
 $('buttons').innerHTML=btn('discard',`弃牌 <small>${g.throws}</small>`,'discard','',!!err)+btn('play',`${boost?'乘风出牌':'出牌'} <small>${g.plays}</small>${icon('arrow',19)}`,'primary','',!p||!!p.err);
 if(err&&sel.length&&g.throws)$('buttons').firstElementChild.textContent=err;
}
function render(){score();hand();save();}
function close(){
 if($('sheet').open)$('sheet').close();
 pane='';arg='';
}
function open(name,content,title,eyebrow='',noClose=false){
 if(pane==='crate'&&name!=='crate'&&reveal)reveal.pending=null;
 pane=name;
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
function store(){
 let panes='';
 for(const i of [0,6,1,7,2,3,4,5].filter(i=>i<g.stock.length)){
   const it=g.stock[i];
   if(!it){panes+='<div class="sold">已售出</div>';continue;}
   const {k,type,price}=it,gear=type==='relic',skill=type==='lesson',full=gear&&g.items.length>=5;
   const [a,b]=skill?F.base(g,k):[0,0];
   const text=gear?relics[k][2]:skill?`${a}×${b} → ${F.base(g,k,1).join('×')}${k>=4&&k<=7&&g.levels[k]===F.support(g)+1&&g.levels[k]<5?' · 领航 ↑':''}`:'选一张素面牌，计分时 '+foils[k][1];
   panes+=`<div class="goods ${gear?qclass(k):''}" ${gear?'data-tool="'+k+'"':''}>${gear?stamp(k):'<span class="seal t'+(skill?3:4)+'">'+icon(skill?'star':'wave',24)+'</span>'}
    <div><b>${gear?relics[k][0]:skill?hands[k][0]+' Lv.'+g.levels[k]+' ↑':foils[k][0]+'镀层'}</b>${gear?qbadge(k):''}<p>${text}</p>${gear?buildHint(k):''}</div>
    ${btn('buy',full?'已满':cash(price),'price',i,full||price>g.coins,(gear?relics[k][0]:skill?hands[k][0]:foils[k][0])+'，购买 '+price+' 金币')}</div>`;
 }

 const nextHz=(g.leg+1)%3===2?stormAt(g.leg+1):null;
 open('store',`<div class="stock-top">${cash(g.coins)}${btn('relics','整理船具 '+g.items.length+'/5 ›','soft')}</div>
 <div class="port-tabs">${btn('yard',icon('anchor',17)+'船坞')}${btn('market',icon('deck',17)+'补给'+(g.ship===2&&g.leg%3===2&&!g.bonus?' · 礼':''))}${btn('chart',icon('compass',17)+'岔路')}</div>
 ${btn('chart',icon('star',16)+F.events[F.eventId(g)][0]+(g.eventDone?' · 已接受':' · 查看奇遇')+' ›','dock-event')}
 ${rigOffer()}
 ${panes}
 ${nextHz?'<p class="storm">下段风暴 · '+nextHz[1]+'：'+nextHz[2]+'</p>':''}
 ${foot(btn('reroll','换货 '+cash(F.price(g,g.refresh)),'soft','',F.price(g,g.refresh)>g.coins)+btn('next','安全航道 '+icon('arrow',17),'primary'))}`,'港口商店','补给 · 购买后永久作用于本局',true);
}
function finish(){
 const lost=g.status==='lost',victory=g.status==='victory';
 const title=lost?'航程中止':victory?'穿越日出海':'航段通过';
 const w=g.win,hit=lost?null:g.history.at(-1);
 const highlights=hit?[hit.crest?'破浪 ×'+(g.rig?3:2):'',hit.chain===5?'五件齐鸣':'',hit.points>=g.goal*2?'单手达标 '+fmt(hit.points/g.goal)+' 倍':'',g.wave===3?'下手破浪':''].filter(Boolean):[];
 open('finish',`<div class="summary">${fmt(g.score)} <small> / ${fmt(g.goal)}</small></div>
 ${highlights.length?'<div class="highlights">'+highlights.map(x=>'<span>'+x+'</span>').join('')+'</div>':''}
 ${!lost&&g.maxLeg&&F.ships.some(s=>s[2]===g.maxLeg&&g.maxLeg===log.furthest)?'<p>船厂可用 · '+F.ships.find(s=>s[2]===g.maxLeg)[0]+'</p>':''}
 ${lost?info('还差',fmt(g.goal-g.score)+' 分')+info('已通过',g.maxLeg+' 航段')+info('本局最高单手',fmt(g.record))+'<p>'+(g.plays?'手牌已耗尽或没有合法组合。精简牌库后，请给风暴留出足够的牌。':'试试在船坞改造点数或花色，再用自选课程强化常用牌型。')+'</p>':
 info('航段奖励',cash(w.pay))+info('剩余出牌奖励',cash(w.spare))+info('存款利息',cash(w.interest))+(w.extra?info('船具奖励',cash(w.extra)):'')+(w.bounty?info('海盗湾奖励',cash(w.bounty)):'')+info('合计 +'+w.sum+' 金币',cash(g.coins))}
 ${!lost&&g.leg===2?'<p>船体改装已开放。进港后可强化破浪和风暴首手。</p>':''}
 ${victory?'<p>八座港口，二十四段海路。天亮了，你还可以继续驶向无尽海。</p>':''}
 ${foot(lost?btn('retry','重试本局','soft')+btn('random','新航线','primary'):btn('store',victory?'补给，挑战无尽海':'进港补给 '+icon('arrow'),'primary'))}
 ${btn('settings','航行设置与记录','minor')}`,title,portName(F.port(g))+' · 第 '+(g.leg+1)+' 段',true);
}
function resume(){
 if(g.status==='play')close();
 else if(g.status==='store')store();else finish();
}
function gearList(){
 open('relics',`<p>商店里买到的船具从左到右触发。先加倍率再翻倍通常更划算。点船具可换位置，靠港时也能卖掉。</p>
 ${g.items.length?g.items.map((k,i)=>btn('item',stamp(k)+`<span>${relics[k][0]} ${qbadge(k)}<small>${relics[k][2]}</small></span> ›`,'gear-item '+qclass(k),i)).join(''):'<p class="sold">还没有船具，过关后进商店补给。</p>'}
 ${foot(btn('close','返回','primary'))}`,'船具 · '+g.items.length+'/5');
}
function progress(k){
 const stat={furnace:['抛货',g.removed+' 张'],wreck:['花光金币',g.broke+' 次'],sharkfin:['累计三张同点及以上',g.trips+' 手'],jar:['耗费潮能',g.used+' 格'],dock:['本局改造',g.edits+' 次'],drum:['本段弃牌',g.discards+' 次'],net:['本段弃掉',g.dumped.length+' 张'],flag:['当前牌库',g.deck.length+' 张'],maps:['过关牌型',new Set(g.history.map(x=>x.h)).size+' 种'],phantom:['首张弃牌',g.dumped.length?cardName(g.deck[g.dumped[0]]):'尚未弃牌']};
 return stat[k]?info(...stat[k]):'';
}
function gear(i){
 detail=i;const k=g.items[i],[name,cost,what]=relics[k];
 open('item',`<div class="gear-desc ${qclass(k)}">${stamp(k)}<div>${qbadge(k)}<p>${what}</p></div></div>
 ${info('触发顺序',i+1+' / '+g.items.length)}
 ${progress(k)}
 <div class="moves">${btn('shift','← 左移','soft',-1,!i)}${btn('shift','右移 →','soft',1,i===g.items.length-1)}</div>
 ${foot((g.status==='store'?btn('sell','出售 '+cash(Math.floor(cost/2)),'soft',i):'')+btn('relics','全部船具','primary'))}`,name,'船具详情 · '+qname(k));
}
const cardName=c=>suitsCN[c.s]+rank(c.r)+(c.foil?' · '+foils[c.foil][0]:'')+(c.foil===6?' +'+4*((c.spark||0)+1):'');
const jobs={remove:'抛货',copy:'复刻',dye:'染色',rank:'锻造',enchant:'附魔',rescue:'打捞'};
const jobText=['永久移除一张牌','复制一张牌及其镀层','改变一张牌的花色','改变一张牌的点数','选择镀层，或刻上海盐、潮印、星火','三选一，加入一张强化牌'];
let job='',cardID=-1;
const back=(a,t='返回')=>foot(btn(a,t,'soft'));
function yard(){
 open('yard',`<p>牌库 ${g.deck.length} 张 · 可保留 24～80 张。每次进港可改造两次，已用 ${g.repairs}/2。本局生效。</p>`+
 Object.keys(jobs).map((k,i)=>btn('job',icon(['anchor','deck','wave','hook','star','shell'][i])+`<span>${jobs[k]}<small>${jobText[i]}</small></span>`+cash(F.costs[k]),'pickrow',k,g.coins<F.costs[k]||g.repairs>=2||k==='remove'&&g.deck.length<=24||['copy','rescue'].includes(k)&&g.deck.length>=80)).join('')+back('close','返回商店'),'船坞改造 · '+g.coins+' 金币');
}
function showDeck(purchase=-1,work=false){
 const buying=purchase>=0;detail=purchase;
 open('deck',`<p>${work?'选择要'+jobs[job]+'的牌 · '+jobText[Object.keys(jobs).indexOf(job)]:buying?'点选一张素面牌，确认后扣款，镀层本局永久生效。':'亮色为待摸牌，暗色为已抽牌。海盐留手加倍率，潮印弃掉攒潮能，星火每手计分后成长。'}</p>
 ${suits.map((_,s)=>{
   const cards=g.deck.filter(c=>c.s===s).sort((a,b)=>b.r-a.r);
   return '<div class="suit-grid">'+cards.map(c=>{
    const remain=buying||work||g.stack.includes(c.id);
    return btn(work?'work':buying?'foil':'noop',mood(s)+rank(c.r)+(c.foil?'<small>'+foils[c.foil][0]+'</small>':''),'mini s'+s+(remain?'':' absent'),c.id,!work&&(!buying||!!c.foil),cardName(c));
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
 const choices=job==='rank'?Array.from({length:13},(_,i)=>[i+2,rank(i+2)]):job==='dye'?suitsCN.map((s,i)=>[i,s]):foils.slice(1).map(([n,e],i)=>[i+1,n+' '+e]);
 const old={rank:c.r,dye:c.s,enchant:c.foil}[job];
 open('work','<p>'+cardName(c)+' · 选择新'+({rank:'点数',dye:'花色',enchant:'镀层'})[job]+'</p><div class="choices">'+choices.map(([i,label])=>btn('value',label,'soft',i,i===old)).join('')+'</div>'+back('yard'),jobs[job]);
}
function verifyJob(value){
 arg=value;
 const c=job==='rescue'?F.rescue(g)[cardID]:g.deck[cardID];
 const out={...c};
 if(job==='rank')out.r=value;
 if(job==='dye')out.s=value;
 if(job==='enchant')out.foil=value;
 open('verify',info(jobs[job],cardName(c))+(value==null?'':info('改为',cardName(out)))+
 '<p>改造将在本局永久生效。</p>'+foot(btn('job','重选','soft',job)+btn('apply','确认 '+cash(F.costs[job]),'primary')),'确认改造');
}
function market(){
 const bonus=g.ship===2&&g.leg%3===2&&!g.bonus;
 const full=g.items.length>=5;
 open('market',`<p>补给每港限购一次，换货不会重置。现有 ${g.coins} 金币。</p>
 ${bonus?btn('gift','海盗号 · 领取风暴船具','strip','',full):''}
 <h3>远洋箱 · 6 金币</h3><p>三选一，至少一件为稀有或以上。查看免费，选定一件才扣金币。</p>
 ${g.crate?'<p>已领取，本港不能重复选购。</p>':btn('crate',icon('deck',20)+'查看远洋箱 ›','strip')}${full&&!g.crate?'<p>船具已满，可以先看，再回商店出售。</p>':''}
 <h3>自选课程 · 4 金币</h3>
 ${g.pack?'<p>已研习</p>':'<div class="choices">'+hands.map(([name],i)=>btn('lesson',name+' '+g.levels[i]+' ↑','soft',i,g.coins<4)).join('')+'</div>'}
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
 const n=reveal.n,complete=n===3,full=g.items.length>=5;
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
const stormAt=leg=>F.storms.find(h=>h[0]===g.weather[Math.floor(leg/3)%g.weather.length]);
function chart(){
 const [title,desc]=F.events[F.eventId(g)],id=F.eventId(g);
 const event=id===0?(g.items.length?g.items.map((k,i)=>btn('event',relics[k][0],'soft',i)).join(''):'<p>需要先获得船具</p>'):id===2?suitsCN.map((s,i)=>btn('event',s,'soft',i)).join(''):btn('event','接受奇遇','soft',0,id===3&&(g.coins<2||g.tide>=F.cap(g)));
 const preview=(route,n=1)=>fmt(F.target(g,g.leg+n,route))+' 分';
 const storm=stormAt(g.leg+(g.leg%3===0?2:1));
 open('chart',`<div class="event"><em>港口奇遇 · 可跳过</em><h3>${title}</h3><p>${desc}</p>
 ${g.eventDone?'<strong>已接受 · '+(id===0?relics[g.prize]?.[0]||'已交换':id===2?suitsCN[g.pinned]+' 顺风':'已生效')+'</strong>':'<div class="choices">'+event+'</div>'}</div>
 <h3>选择航道</h3><p>前方风暴 · ${storm[1]}，${storm[2]}</p>
 ${btn('sailout',icon('wave')+'<span>安全航道<small>正常奖励</small></span><em>'+preview('safe')+'</em>','pickrow','safe')}
 ${btn('sailout',icon('crown')+'<span>海盗湾<small>目标 +40%，过关多赚 7 金币</small></span><em>'+preview('risk')+'</em>','pickrow','risk')}
 ${g.leg%3===0?btn('sailout',icon('star')+'<span>危险捷径<small>跳过远洋，直达风暴，获得 4 金币与 4 潮能</small></span><em>'+preview('skip',2)+'</em>','pickrow','skip'):''}
 ${back('close','返回商店')}`,'航线与奇遇',portName(F.port(g))+' · '+g.coins+' 金币');
}
function rules(){
 open('rules',`<p>每次打 1～5 张，累计得分达到目标就进港。蓝色点数 × 红色倍率，最后向下取整。</p>
 <p>A 算 11，J/Q/K 算 10。只有组成牌型的牌加点数，带「−」的杂牌随手打出但不计分。</p>
 ${hands.map(([name,a,b,c,d,desc],i)=>`<div class="rule"><span>${name} <em>Lv.${g.levels[i]}</em><small>${desc}</small></span><strong>${F.base(g,i).join(' × ')}<small>下级 ${F.base(g,i,1).join(' × ')}</small></strong></div>`).reverse().join('')}
 <p>对子和两对从第 9 级起，点数成长减半。顺子、同花、葫芦和四条中最高的等级每超过 1 级，给对子、两对和三条加 12 点数和 1 倍率，最多四次。</p>
 ${info('领航加成','+'+12*F.support(g)+' 点 · +'+F.support(g)+' 倍率')}
 ${btn('surf','蓄浪与船体改装 ›','strip')}
 <p>先算牌型与单牌（包括镀层、幽灵船与重触发），再从左到右计算船具、乘风和风暴。点「明细」预览每一步。</p>
 <p>船坞附魔可替换原镀层。海盐留在手中使倍率 ×1.25。潮印弃掉时积 1 潮能。星火首次计分 +4 倍率，此后每计分一手永久再加 4。重复触发按本手的数值计算。</p>
 <p>顺风牌积攒潮能，点潮能条可换弃牌。进港后去船坞改造牌库，补给可选课程和船具。走岔路可接受奇遇或挑战更高目标。</p><p>每关基础奖励 3 / 4 / 5 金币，每剩一次出牌赚 1，结算前每持有 5 金币赚 1 利息，上限 5。只在本局使用，无真实货币。</p>
 ${foot(btn('close','回牌桌','primary'))}`,'牌型与计分','点数 × 倍率');
}
function route(){
 open('route',`<p>${runName()} · ${F.ships[g.ship][1]}</p><p>每个海域通过近岸、远洋、风暴三段。越过第 8 个海域即通关，之后可选无尽航程。</p>
 ${times(Math.max(8,F.port(g)+1),i=>{
 const hz=F.storms.find(h=>h[0]===g.weather[i%hazards.length]);
 return `<div class="route ${F.port(g)===i?'now':''}"><strong>${i+1} · ${portName(i)}</strong><span>${i<F.port(g)?'已通过':hz[1]}</span><small>${F.targets[i]?'目标 '+[0,1,2].map(x=>fmt(F.target(g,i*3+x))).join(' / '):'无尽航线'} · ${hz[2]}</small></div>`;
 })}${foot(btn('settings','自选种子','soft')+btn('close','继续','primary'))}`,'航线 · '+g.seed,g.seed==='LUNA10'?'首航教学':'种子航线');
}
function atlas(){
 open('atlas',`<p>按品质展开查看。品质表示用途与触发机制，不是强度排名。获得过的船具会永久点亮。</p>`+
 F.qualities.map(([name,desc],q)=>{
   const keys=Object.keys(relics).filter(k=>qt(k)===q);
   return `<details name="tool-quality" class="quality atlas-group q${q}"><summary>${name} · ${keys.filter(k=>log.seen.includes(k)).length}/${keys.length}</summary><p>${desc}</p>`+
     keys.map(k=>`<div class="gear-item quality q${q} ${log.seen.includes(k)?'':'unknown'}" data-tool="${k}">${stamp(k)}<span>${relics[k][0]} ${qbadge(k)} <em>${log.seen.includes(k)?'已收集':'未获得'}</em><small>${relics[k][2]}</small></span></div>`).join('')+'</details>';
 }).join('')+foot(btn('settings','航行设置','soft')+btn('close','返回','primary')),'船具图鉴 · '+log.seen.length+'/60');
}
function archive(){
 open('archive',badges.map(([title,desc])=>`<div class="rule"><span>${title}<small>${desc}</small></span><strong>${log.badges.includes(title)?'已达成':'待解锁'}</strong></div>`).join('')+
 '<h3>最近 20 次航程</h3>'+ (log.runs.map(r=>`<div class="rule"><span>${r.seed} · ${r.won?'通关':r.legs+' 段'}<small>${F.ships[r.ship][0]} · ${F.modes[r.mode][0]}${r.daily?' · 每日':''}</small></span><strong>${fmt(r.best)}<small>最高单手</small></strong></div>`).join('')||'<p>结束航程后，这里将记录你的战绩。</p>')+
 foot(btn('settings','航行设置','soft')+btn('close','返回','primary')),'成就 · '+log.badges.length+'/'+badges.length);
}
function settings(){
 const day=daySeed();
 open('settings',`
 <div class="captain">${icon('helm',32)}<div><b>${runName()}</b><p>${g.seed} · 历史最高 ${fmt(prefs.best)}</p></div></div>
 <h3>新航程 · 选择船只与难度</h3><div class="moves">${btn('fleet',F.ships[launchShip][0]+' · '+F.modes[launchMode][0]+' ›','soft')}${btn('random','随机航线','primary')}</div>
 ${btn('daily',icon('star')+' 今日挑战 · '+day.slice(1)+'　'+(log.daily[day]||0)+' 段','strip')}
 <p>每日固定为探索号 · 险海。按本机日期更新，可重复挑战。</p>
 <div class="moves">${btn('atlas','图鉴 '+log.seen.length+'/60','soft')}${btn('archive','成就与记录','soft')}</div>
 <details open><summary>教学与自选种子</summary>
 <label>航线种子（1～12 位字母或数字）<input id="seed" maxlength="12" autocapitalize="characters" autocomplete="off" value="${g.seed}"></label>
 <div class="moves">${btn('custom','用此种子开局','soft')}${btn('tutorial','首航教学','soft')}</div></details>
 <div class="options">${btn('sound','声音 · '+(prefs.sound?'开':'关'),'soft')}${btn('bgm','配乐 · '+(prefs.bgm?'开':'关'),'soft','',!prefs.sound)}
 ${btn('fast','快速计分 · '+(prefs.fast?'开':'关'),'soft')}${btn('estimate',prefs.estimate?'预览 · 仅基础':'预览 · 完整','soft')}</div>
 <p>仅基础模式隐藏最终分数，可预览触发的船具。当前进度自动保存在此浏览器。</p>
 ${foot(btn('close','返回','primary'))}`,'航行设置','夜航牌局 · 2.5.1');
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
 journal(true);launchShip=nextShip;launchMode=nextMode;
 g=F.start(pending,nextShip,nextMode,nextDaily);reveal=null;sel=[];boost=false;close();render();music(5);
}
function surf(){
 open('surf',`${info('蓄浪进度',g.wave+' / 3')}
 <p>每手满足任一条件就蓄 1 格，跨段保留。打出顺子或更高牌型、触发至少 3 件不同计分船具，或同手产生至少 2 格潮能。</p>
 <p>蓄满后下一手自动破浪，倍率 ×${g.rig?3:2}，可以叠加乘风。破浪当手不再蓄浪。五件船具都参与计分时，再触发「五件齐鸣」×2。</p>
 <h3>船体改装 · ${g.rig}/3</h3><p>第一次通过风暴后在港口依次购买，本局有效，不占船具位。</p>
 ${F.rigging.map(([name,cost,desc],i)=>'<div class="rule"><span>'+name+'<small>'+desc+'</small></span><strong>'+(i<g.rig?'已安装':cost+' 金币')+'</strong></div>').join('')}
 ${foot(btn('close','回牌桌','primary'))}`,'蓄浪与破浪','NIGHT PASSAGE · SURF');
}
function tide(){
 open('tide',`<p>这段航程的顺风花色是 ${mood(g.breeze)} ${suitsCN[g.breeze]}。每张参与计分的顺风牌充 1 格，最多存 ${F.cap(g)} 格，跨关保留。</p><p>花 3 格发动「乘风」，本手得分翻倍。出牌前再点一次即可取消。也可花 2 格换一次弃牌。</p>
 ${info('目前潮能',g.tide+' / '+F.cap(g))+foot(btn('navigate','换 1 次弃牌','soft','',g.tide<2)+btn('close','知道了','primary'))}`,'顺风与潮能');
}
async function cast(){
 const p=F.play(g,sel,boost);if(!p)return;
 const cleared=g.status==='won'||g.status==='victory',tier=fx.now(p,g,cleared);
 locked=true;save();
 $('app').classList.add('busy');
 try{
   if(!prefs.fast&&!motion.matches)await fx.run(p,g,cleared);
   else fx.quick(tier);
 }finally{
   fx.finish();locked=false;sel=[];boost=false;$('app').classList.remove('busy');render();resume();
   if(g.status==='play'){
     readout(null);
     $('readout').innerHTML='<div class="pairs"><span>本手入账 · '+hands[p.h][0]+'</span><strong>+'+fmt(p.points)+'</strong></div><div class="small">还差 '+fmt(Math.max(0,g.goal-g.score))+' 分'+(g.wave===3?' · 下手破浪 ×'+(g.rig?3:2):p.buildWave?' · 蓄浪 +1':'')+'</div>';
   }
 }
}
function action(a,v){
 const i=+v;
 switch(a){
   case 'surf':surf();break;
   case 'refitShip':if(F.refitShip(g)){render();store();music(4);music(11,.2,.07,.1);music(16,.25,.08,.2);}break;
   case 'yard':yard();break;
   case 'job':selectJob(v);break;
   case 'work':work(i);break;
   case 'salvage':cardID=i;verifyJob();break;
   case 'value':verifyJob(i);break;
   case 'apply':if(F.yard(g,job,cardID,arg)){render();yard();music(12);}break;
   case 'chart':chart();break;
   case 'event':if(F.encounter(g,i)){render();chart();music(7);}break;
   case 'market':market();break;
   case 'crate':crate();break;
   case 'crate-next':openCrateNext();break;
   case 'crate-all':openCrateNext(true);break;
   case 'cache':
    if(pane==='crate'&&reveal?.n===3&&reveal.items[i]===F.gifts(g)[i]&&F.supply(g,a,i)){reveal=null;render();market();music(9);}break;
   case 'gift':case 'lesson':
    if(F.supply(g,a==='gift'?'bonus':a,i)){render();market();music(9);}break;
   case 'atlas':atlas();break;
   case 'archive':archive();break;
   case 'fleet':fleet();break;
   case 'vessel':launchShip=i;fleet();break;
   case 'difficulty':launchMode=i;fleet();break;
   case 'daily':restart(daySeed(),0,1,true);break;
   case 'estimate':prefs.estimate=!prefs.estimate;render();settings();break;
   case 'bgm':prefs.bgm=!prefs.bgm;save();settings();break;
   case 'pick':
    if(sel.includes(i)){sel=sel.filter(x=>x!==i);music(-4);}
    else if(sel.length<5){sel.push(i);music(sel.length*2);}
    else return toast('一次最多选 5 张');
    hand();break;
   case 'hint':sel=g.hand.filter(id=>[5,13].includes(g.deck[id].r));hand();music(8);break;
   case 'clear':sel=[];hand();break;
   case 'sort':prefs.sort=prefs.sort==='rank'?'suit':'rank';hand();save();music(4);break;
   case 'play':cast();break;
   case 'discard':
    if(F.discard(g,sel)){if(!motion.matches&&!prefs.fast)fx.toss(sel);sel=[];render();resume();music(-9,.22);music(-14,.12,.04,.06);}break;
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
     const active=[...new Set(p.steps.map(s=>s.source).filter(Boolean))];
     open('preview','<p>参与计分的船具</p>'+(active.map(k=>info(relics[k][0],'触发')).join('')||'<p>本手没有船具加分。</p>')+back('close'),'基础预览');break;
    }
    if(p)open('breakdown',p.steps.map(s=>info(s.name+' '+(s.add||''),fmt(s.a)+' × '+fmt(s.b))).join('')+info('本手得分',fmt(p.points))+'<p>倍率显示至两位小数，实际计算使用完整精度。</p>'+foot(btn('close','返回','primary')),'计分明细');break;
   }
   case 'relics':gearList();break;
   case 'item':gear(i);break;
   case 'shift':if(F.shift(g,detail,i)){detail+=i;render();gear(detail);}break;
   case 'sell':if(F.sell(g,i)){render();store();music(8);}break;
   case 'store':if(F.store(g)){save();store();}break;
   case 'buy':
    if(g.stock[i]?.type==='foil')showDeck(i);
    else if(F.buy(g,i)){render();store();music(8);music(15,.2,.05,.08);}break;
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
   case 'fast':prefs.fast=!prefs.fast;save();settings();break;
   case 'custom':restart($('seed').value.trim().toUpperCase());break;
   case 'tutorial':restart('LUNA10',0,0);break;
   case 'random':restart(Math.random().toString(36).slice(2,10).toUpperCase()||'SEA');break;
   case 'reset':reset();break;
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button');
 if(locked||el?.disabled)return;
 if(el){action(el.dataset.a,el.dataset.i);fx.ambience(g,prefs);}
 else if(e.target===$('sheet')){
   const r=$('sheet').getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)resume();
 }
});
$('sheet').addEventListener('cancel',e=>{e.preventDefault();resume();});
render();resume();
})();
