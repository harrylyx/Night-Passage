/* 夜航牌局 • Deterministic, dependency-free rules. No DOM or wall-clock access. */
'use strict';
const Fleet = (() => {
  const suits = ['♠','♥','♣','♦'], suitsCN = ['黑桃','红桃','梅花','方块'];
  const rank = r => ({11:'J',12:'Q',13:'K',14:'A'})[r] || String(r);
  const pip = c => c.r === 14 ? 11 : Math.min(10,c.r);
  const fmt = n => n>=1e7 ? n.toExponential(2).replace('+','') : Number(n.toFixed(2)).toLocaleString('en-US');
  const hands = [
    ['高牌',5,1,10,1,'最高的单张'], ['对子',10,2,15,1,'两张相同点数'],
    ['两对',20,2,20,1,'两组对子'], ['三条',30,3,20,2,'三张相同点数'],
    ['顺子',30,4,30,3,'五张连续点数，A 可接 2 或 K'], ['同花',35,4,15,2,'五张同花色'],
    ['葫芦',40,4,25,2,'三条加一对'], ['四条',60,7,30,3,'四张相同点数'],
    ['同花顺',100,8,40,4,'五张同花色的顺子']
  ];
  const targets = [300,800,2000,5000,11000,20000,38000,60000];
  const ports = ['星屿','白沙港','月牙湾','琥珀礁','银浪海峡','失落之都','极光航道','日出海'];
  const hazards = [
    ['reef','暗礁','每手至少打出 3 张，非计分牌也算'],
    ['chains','沉锚','只能弃牌 1 次'],
    ['headwind','逆风','每手最多打出 4 张'],
    ['fog','夜雾','不能连续打出相同牌型'],
    ['eclipse','月食','牌面 A、J、Q、K 不加点数'],
    ['whale','白鲸','首手的总倍率减半，最低 1'],
    ['shallow','浅滩','点数 2～6 的牌不加点数'],
    ['current','离岸流','出牌机会减 1'],
    ['rain','暴雨','本关不积攒潮能，仍可消耗'],
    ['frost','寒潮','每次弃牌最多选 2 张'],
    ['toll','封港','每次弃牌需支付 1 金币'],
    ['tempest','飓风','每手至少打出 4 张，非计分牌也算'],
    ['deep','深渊','出牌时若还有弃牌机会，总倍率 ×0.7'],
    ['mirage','蜃景','每手第一张计分牌不加点数']
  ];
  const relics = {
    light:['灯塔',4,'每手倍率 +5','light'], hook:['渔钩',4,'每张计分的 2～6 点牌，倍率 +5','hook'],
    rope:['缆绳',5,'每组相同点数的计分牌，倍率 +8','knot'],
    helm:['船舵',5,'打出牌型与上次一致，倍率 ×2','helm'],
    anchor:['铁锚',4,'每剩 1 次弃牌，点数 +30','anchor'],
    shells:['扇贝',4,'每张计分的红色牌，倍率 +4','shell'],
    owl:['夜枭',4,'每张计分的黑色牌，点数 +30','moon'],
    sextant:['六分仪',6,'顺子、同花顺的倍率 ×3','star'],
    moon:['新月',5,'每张计分的 A，倍率 ×1.6，最多两张','moon'],
    jar:['琉璃瓶',6,'每花过 1 格潮能，永久增加 5 点数','bottle'],
    flare:['焰火',6,'发动乘风时，额外倍率 ×2','star'],
    sail:['三角帆',5,'每张顺风花色计分牌，倍率 +7','sail'],
    chart:['星图',6,'每级牌型 +12 点，最多 9 级。五张计分再加 50 点','star'],
    coral:['珊瑚',5,'同花、同花顺的倍率 ×2.5','coral'],
    compass:['罗盘',7,'每过一海域倍率系数 +0.3，最多四次。五张计分再加 0.8，起始 ×1','compass'],
    pearl:['珍珠',6,'只计 1 或 2 张牌时，倍率 ×2','shell'],
    bell:['铜钟',4,'本关第一次出牌，倍率 +15','bell'],
    crown:['海王冠',5,'每张计分的 J、Q、K，倍率 +6','crown'],
    shark:['鲨齿',6,'有三张或更多同点数牌计分时，倍率 ×3','hook'],
    albatross:['信天翁',6,'本关之前每出过一手，倍率 +12','sail'],
    ink:['墨鱼',6,'每剩 5 金币，倍率 +3（最多 +30）','bottle'],
    coin:['金币',5,'每次过关多赚 3 金币','helm'],
    wind:['风铃',7,'顺风花色计分时，额外积攒 1 潮能','bell'],
    echo:['回声螺',8,'计分牌镀层效果再触发一次','shell']
  };
  hands.push(['五条',120,10,45,4,'五张相同点数，需改造牌库']);
  // The first 24 instruments retain the original market sequence for saved voyages.
  const arsenal = {
    phantom:['幽灵船',7,'本段首张弃牌每手追加计分，镀层与顺风有效'],
    furnace:['深海熔炉',7,'本局每抛掉 1 张牌，倍率永久 +6'],
    siren:['海妖之歌',6,'每留 1 张红桃在手，倍率 ×1.65'],
    dice:['赌徒罗盘',7,'每手各半机会倍率 ×4 或 ×0.5，选牌不改变结果'],
    wreck:['沉船宝藏',6,'每次花光金币，本局倍率系数 +0.6，起始 ×1'],
    mirage:['海市蜃楼',8,'随机借用一件已装备的计分船具，逐手更换'],
    heart:['潮汐之心',8,'潮能上限 12，每格未花潮能使倍率 +4'],
    drum:['战鼓',7,'本段每使用一次弃牌，倍率 +9'],
    net:['拖网',5,'本段每弃一张牌，点数 +12'],
    bottle:['漂流瓶',5,'每次弃掉至少 3 张同花色牌，积 2 格潮能'],
    lantern:['引魂灯',6,'每留 1 张 K 或 Q 在手，点数 +55'],
    ice:['冰舱',6,'留在手中的每张镀层牌，倍率 ×1.6'],
    seal:['海豹',6,'最后一张计分牌再加点并触发镀层一次'],
    twins:['双生鱼',8,'每张计分的 2～6 点牌再加点并触发镀层一次'],
    surge:['浪涌',6,'本手获得至少 2 潮能，倍率 ×2.5'],
    geyser:['海底泉',6,'本手结算后潮能蓄满，倍率 ×3'],
    foam:['浪花',4,'每张顺风计分牌额外积 1 格潮能'],
    spindle:['纺锤',5,'每手计分的花色每有一种，倍率 +6'],
    prism:['棱镜',7,'计分牌含全部四种花色，倍率 ×5'],
    school:['鱼群',6,'只要有 3 张同花色牌计分，倍率 +24'],
    reefstone:['礁石',6,'每张计分的 7、8、9，倍率 ×1.65'],
    maps:['藏宝图',6,'本局每用一种新牌型过关，之后每手点数 +40'],
    knot:['连环结',6,'连续打出不同牌型时倍率 ×2.8'],
    quill:['羽笔',6,'本段首手打出尚未升级的牌型，结算后升 1 级'],
    sharkfin:['背鳍',7,'本局每打出一次三条及以上同点数组，下手起倍率 +6，最多 +60'],
    shoal:['浅海鱼',5,'计分牌全为 2～6 时，倍率 ×3'],
    chest:['金库',7,'每有 10 金币，倍率系数 +0.45，最高 ×4.6'],
    coinflip:['破釜',5,'金币不超过 4，倍率 ×3'],
    barrel:['火药桶',5,'本段最后一次出牌，倍率 ×4'],
    flag:['黑帆',6,'每少于 52 张牌 1 张，点数 +12'],
    glass:['彩窗',6,'每张参与计分的镀层牌，倍率 ×1.6'],
    rudder:['尾舵',5,'本手打出 5 张时，非计分牌每张倍率 +10'],
    dock:['干船坞',5,'本局每完成一次船坞改造，倍率 +3'],
    harpoon:['捕鲸叉',7,'四张连续点数也算顺子，顺子及同花顺每张 +32 点'],
    astrolabe:['天球仪',8,'葫芦、四条、五条和同花顺的倍率 ×4'],
    chain:['锁链',7,'每件此前已触发的不同船具，使倍率系数 +0.55']
  };
  const legacy=Object.keys(relics);
  Object.assign(relics,arsenal);
  // Quality describes how a tool changes the build, not its price or power.
  const qualities=Object.freeze([
    Object.freeze(['普通','入门、单向加成与补给，搭得好一样能撑起整局']),
    Object.freeze(['稀有','需要明确牌型、资源或节奏的构筑伙伴']),
    Object.freeze(['史诗','需要投入或特定时机，可显著改变单手得分']),
    Object.freeze(['传说','改变计分条件、触发计分方式或资源上限的核心'])
  ]);
  const qualityGroups=[
    'light hook rope anchor shells owl sail bell crown albatross coin net bottle lantern foam spindle school shoal coinflip barrel flag rudder dock maps',
    'helm sextant moon jar chart coral pearl wind wreck drum seal surge reefstone knot quill sharkfin ink glass',
    'flare compass shark echo furnace siren dice ice geyser prism chest astrolabe',
    'phantom mirage heart twins harpoon chain'
  ];
  const quality=Object.freeze(Object.fromEntries(qualityGroups.flatMap((ids,q)=>ids.split(' ').map(id=>[id,q]))));
  // Unchanged 2.2 guaranteed-slot membership and order. Gifts/swaps use this
  // curated, unowned subset of Rare or better; not every rare tool is here.
  const curated=Object.freeze('phantom furnace dice mirage heart drum twins prism sharkfin chest harpoon astrolabe chain'.split(' '));
  const ships=[
    ['探索号','标准牌库与补给',0],
    ['商人号','初始 11 金币，每段少 1 次弃牌',0],
    ['海盗号','每场风暴后可免费领一件随机船具',3],
    ['幽灵号','移除所有 2、3、4，目标 +12%，少一次弃牌',6],
    ['风暴号','顺风潮能翻倍，目标提高 25%',12],
    ['黄金号','没有利息，船具、镀层与换货便宜 1 金币',18]
  ];
  // Keep the old numeric IDs so existing voyages and records retain their difficulty.
  const modes=[['常规',1,'标准航程'],['险海',1.45,'前三海域目标 +21% / 29% / 37%，之后 +45%，特殊风暴'],['深渊',1.85,'前三海域目标 +40% / 55% / 70%，之后 +85%，特殊风暴，少一次弃牌'],['劲风',1.18,'目标 +18%，常规风暴']];
  const rigging=[
    ['破浪龙骨',16,'破浪时倍率从 ×2 升至 ×3'],
    ['蓄浪帆',24,'每次出牌都能蓄浪，破浪当手除外'],
    ['雷鸣炮',32,'每场风暴首手倍率 ×2，可与破浪叠加']
  ];
  const extraStorms=[
    ['silence','静海','本段不能乘风，仍可换弃牌'],
    ['rust','锈雨','本段所有镀层失效'],
    ['lock','涡旋','前两手不能打出上段过关牌型'],
    ['tax','海关','每次出牌前按持有金币扣倍率，最多减半']
  ];
  const storms=hazards.concat(extraStorms);
  const events=[
    ['幽灵商船','交出一件船具，换一件未知的稀有或以上船具'],
    ['沉船遗迹','立刻获得 8 金币，下段少 1 次出牌'],
    ['神秘灯塔','指定一种花色，此后永久顺风，直到再次更改'],
    ['海盗拦路','交 2 金币换 3 潮能，或走险道迎战海盗'],
    ['鲸歌湾','本段过关牌型升一级，下段初始弃牌次数为 0']
  ];
  const costs={remove:2,copy:4,dye:2,rank:3,enchant:5,rescue:4};
  const cap=g=>g.items.includes('heart')?12:6;
  const charge=(g,n)=>{g.tide=Math.min(cap(g),g.tide+n);};
  const price=(g,n)=>Math.max(1,n-Number(g.ship===5));
  // Side offers and chance effects cannot consume the deal stream during a preview.
  const draw=(g,label)=>rnd({rng:hash([g.seed,g.leg,label].join('-'))});
  const choose=(g,label,list)=>list[Math.floor(draw(g,label)*list.length)];
  const eventId=g=>Math.floor(draw(g,'event')*events.length);
  function upgrade(g){
    if(g.levels.length===9)g.levels.push(1);
    return Object.assign({ship:0,mode:0,daily:false,wave:0,rig:0,removed:0,edits:0,broke:0,trips:0,pinned:null,discards:0,
      dumped:[],route:'safe',eventDone:false,repairs:0,pack:false,crate:false,bonus:false,visits:[],maxChain:0},g);
  }
  function spend(g,n){
    g.coins-=n;
    if(n&&g.coins===0)g.broke++;
  }
  const foils = [['素面',''],['镀银','+50 点数'],['鎏金','+10 倍率'],['极光','×1.5 倍率']];
  // An inscription occupies the same single slot as a metallic finish.
  foils.push(['海盐','留在手中 ×1.25'],['潮印','弃掉时 +1 潮能'],['星火','计分时每次 +4 倍率，逐手成长']);
  const hash = seed => Array.from(seed).reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
  function rnd(g) {
    g.rng = (g.rng+0x6d2b79f5)>>>0;
    let t = Math.imul(g.rng^(g.rng>>>15),1|g.rng);
    t ^= t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  function shuffle(g,a) {
    a=a.slice();
    for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd(g)*(i+1)); [a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  function start(seed,ship=0,mode=0,daily=false) {
    const g = upgrade({ship,mode,daily,v:1,seed,rng:hash(seed),leg:0,coins:ship===1?11:4,tide:0,used:0,record:0,levels:hands.map(()=>1),
      deck:Array.from({length:52},(_,id)=>({id,r:id%13+2,s:Math.floor(id/13),foil:0})),items:[],history:[],maxLeg:0});
    if(ship===3)g.deck=g.deck.filter(c=>c.r>4).map((c,id)=>({...c,id}));
    g.weather = shuffle(g,hazards.map(x=>x[0]));
    if(mode===1||mode===2){
      // Keep introductory deals stable while rotating the extra storms.
      for(let i=1;i<8;i+=2)g.weather[i]=extraStorms[((i-1)/2+hash(seed))%4][0];
    }
    return deal(g);
  }
  function port(g){return Math.floor(g.leg/3);}
  function target(g,leg,route='safe'){
    const p=Math.floor(leg/3);
    const difficulty=g.mode===1?1.21+.08*Math.min(p,3):g.mode===2?1.4+.15*Math.min(p,3):modes[g.mode][1];
    const scale=(g.ship===4?125:g.ship===3?112:100)*difficulty*(route==='risk'?1.4:1);
    return Math.ceil((targets[p]||targets[7]*1.65**(p-7))*[1,1.5,2][leg%3]*scale/100-1e-8);
  }
  function deal(g) {
    const p=port(g), phase=g.leg%3;
    g.status='play';
    g.hazard=phase===2 ? g.weather[p%hazards.length] : '';
    g.goal=target(g,g.leg,g.route);
    const breeze=Math.floor(rnd(g)*4);
    g.breeze=g.pinned??breeze;
    g.throws=g.penalty==='throws'?0:Math.max(0,(g.hazard==='chains'?1:3)-Number(g.ship===1||g.ship===3)-Number(g.mode===2));
    g.plays=(g.hazard==='current'?3:4)-Number(g.penalty==='plays');
    g.penalty='';g.discards=0;g.dumped=[];g.eventDone=false;g.repairs=0;g.pack=false;g.crate=false;g.bonus=false;
    g.hand=[]; g.stack=shuffle(g,g.deck.map(c=>c.id));
    g.score=0;g.round=0;g.last=null;g.win=null;g.stock=[];g.refresh=5;
    refill(g);
    return g;
  }
  function refill(g){while(g.hand.length<8&&g.stack.length)g.hand.push(g.stack.pop());}
  function base(g,h,add=0){
    const [,a,b,c,d]=hands[h],lv=g.levels[h]+add-1;
    const slow=h===1||h===2?Math.max(0,lv-7):0;
    return [a+c*lv-Math.floor(slow*c/2),b+d*lv];
  }
  function support(g){
    return Math.min(4,Math.max(...g.levels.slice(4,8))-1);
  }
  function pattern(cards){
    if(!cards.length||cards.length>5)return null;
    const grouped={};
    for(const c of cards)(grouped[c.r]??=[]).push(c);
    const groups=Object.values(grouped).sort((a,b)=>b.length-a.length||b[0].r-a[0].r);
    const rs=groups.map(x=>x[0].r);
    const straight=groups.length===5 && (rs[0]-rs[4]===4 || rs.join(',')==='14,5,4,3,2');
    const flush=cards.length===5&&cards.every(c=>c.s===cards[0].s);
    const n=groups[0].length,m=groups[1]?.length;
    const h=n===5?9:straight&&flush?8:n===4?7:n===3&&m===2?6:flush?5:straight?4:n===3?3:n===2&&m===2?2:n===2?1:0;
    const scoring=[0,1,3,7].includes(h)?groups[0]:h===2?groups[0].concat(groups[1]):cards;
    return {h,scoring:cards.filter(c=>scoring.includes(c)),pairs:groups.filter(a=>a.length>=2).length,n};
  }
  function canSelect(g,ids){return g.status==='play'&&ids.length>=1&&ids.length<=5&&new Set(ids).size===ids.length&&ids.every(i=>g.hand.includes(i));}
  function discardError(g,ids){
    if(!canSelect(g,ids))return '请选 1～5 张牌';
    if(!g.throws)return '弃牌已用完';
    if(g.hazard==='frost'&&ids.length>2)return '寒潮：最多弃 2 张';
    if(g.hazard==='toll'&&g.coins<1)return '封港：弃牌需 1 金币';
    return '';
  }
  function preview(g,ids,boost=false){
    if(!canSelect(g,ids))return null;
    const played=ids.map(i=>g.deck[i]),hz=g.hazard;
    let {h,scoring,pairs,n}=pattern(played);
    if(h===0&&played.length===4&&g.items.includes('harpoon')){
      const ranks=played.map(c=>c.r).sort((a,b)=>a-b);
      if(ranks[3]-ranks[0]===3||ranks.join(',')==='2,3,4,14'){h=4;scoring=played;}
    }
    const err=(hz==='reef'&&ids.length<3)?'暗礁：至少打 3 张':
      (hz==='tempest'&&ids.length<4)?'飓风：至少打 4 张':
      (hz==='headwind'&&ids.length>4)?'逆风：最多打 4 张':
      (hz==='fog'&&h===g.last)?'夜雾：请换牌型':(hz==='lock'&&g.round<2&&h===g.history.at(-1)?.h)?'涡旋：请换牌型':
      (boost&&hz==='silence')?'静海：无法乘风':(boost&&g.tide<3)?'潮能不足':'';
    let [a,b]=base(g,h);
    const steps=[{name:hands[h][0],a,b}];
    const step=(name,da=0,db=0,x=1,id=null,source=null)=>{
      if(!da&&!db&&x===1)return;
      a+=da; b=Math.max(1,b*x+db);
      steps.push({name,a,b,id,source,add:da?'+'+da:db?'+'+db:'×'+fmt(x)});
    };
    const assist=support(g);
    if(h>=1&&h<=3&&assist){
      step('领航',12*assist);
      step('领航',0,assist);
    }
    const has=k=>g.items.includes(k);
    const held=g.hand.filter(id=>!ids.includes(id)).map(id=>g.deck[id]);
    const ghost=has('phantom')&&g.dumped.length?g.deck[g.dumped[0]]:null;
    const active=ghost?[...scoring,ghost]:scoring;
    const wind=active.filter(c=>c.s===g.breeze).length;
    const count=f=>active.filter(f).length;
    const gain=hz==='rain'?0:(wind*(has('foam')?2:1)+Number(wind>0&&has('wind')))*(g.ship===4?2:1);
    const stored=g.tide-(boost?3:0);
    for(const [i,c] of active.entries()){
      const dead=hz==='eclipse'&&c.r>10||hz==='shallow'&&c.r<=6||hz==='mirage'&&i===0;
      const sources=[c===ghost?'phantom':null];
      if(has('seal')&&c===scoring.at(-1))sources.push('seal');
      if(has('twins')&&c.r<=6)sources.push('twins');
      for(const src of sources){
        if(!dead)step((src?relics[src][0]+' · ':'')+suits[c.s]+rank(c.r),pip(c),0,1,c.id,src);
        if(!c.foil||hz==='rust')continue;
        for(let j=0;j<1+Number(has('echo'));j++){
          if(c.foil===4||c.foil===5)continue;
          if(c.foil===6){
            step((j?'回声 · ':'')+'星火',0,4*((c.spark||0)+1),1,c.id,j?'echo':src);continue;
          }
          step((j?'回声 · ':'')+foils[c.foil][0],c.foil===1?50:0,c.foil===2?10:0,c.foil===3?1.5:1,c.id,j?'echo':src);
        }
      }
    }
    if(hz!=='rust')for(const c of held)if(c.foil===4)step('留牌 · 海盐',0,0,1.25,c.id);
    const passive=['echo','phantom','seal','twins','coin','wind','foam','bottle','quill','mirage','harpoon'];
    for(const slot of g.items){
      const k=slot==='mirage'?choose(g,'mirror'+g.round,g.items.filter(x=>!passive.includes(x))):slot;
      if(!k)continue;
      const effect=(da,db,x)=>step((slot===k?'':'蜃楼 · ')+relics[k][0],da,db,x,null,slot);
      const times=x=>effect(0,0,x);
      switch(k) {
        case 'furnace':effect(0,g.removed*6);break;
        case 'siren':times(1.65**held.filter(c=>c.s===1).length);break;
        case 'dice':times(draw(g,'dice'+g.round)<.5?.5:4);break;
        case 'wreck':times(1+.6*g.broke);break;
        case 'heart':effect(0,stored*4);break;
        case 'drum':effect(0,g.discards*9);break;
        case 'net':effect(g.dumped.length*12);break;
        case 'lantern':effect(55*held.filter(c=>c.r===12||c.r===13).length);break;
        case 'ice':if(hz!=='rust')times(1.6**held.filter(c=>c.foil).length);break;
        case 'surge':if(gain>=2)times(2.5);break;
        case 'geyser':if(stored+gain>=cap(g))times(3);break;
        case 'spindle':effect(0,6*new Set(active.map(c=>c.s)).size);break;
        case 'prism':if(new Set(active.map(c=>c.s)).size===4)times(5);break;
        case 'school':if(suits.some((_,s)=>count(c=>c.s===s)>=3))effect(0,24);break;
        case 'reefstone':times(1.65**count(c=>c.r>=7&&c.r<=9));break;
        case 'maps':effect(40*new Set(g.history.map(r=>r.h)).size);break;
        case 'knot':if(g.last!==null&&g.last!==h)times(2.8);break;
        case 'sharkfin':effect(0,Math.min(10,g.trips)*6);break;
        case 'shoal':if(active.every(c=>c.r<=6))times(3);break;
        case 'chest':times(1+Math.min(8,Math.floor(g.coins/10))*.45);break;
        case 'coinflip':if(g.coins<=4)times(3);break;
        case 'barrel':if(g.plays===1)times(4);break;
        case 'flag':effect(Math.max(0,52-g.deck.length)*12);break;
        case 'glass':if(hz!=='rust')times(1.6**count(c=>c.foil));break;
        case 'rudder':if(ids.length===5)effect(0,10*(5-scoring.length));break;
        case 'dock':effect(0,3*g.edits);break;
        case 'harpoon':if(h===4||h===8)effect(32*scoring.length);break;
        case 'astrolabe':if(h>=6)times(4);break;
        case 'chain':times(1+.55*new Set(steps.map(s=>s.source).filter(Boolean)).size);break;
        case 'light':effect(0,5);break;
        case 'hook':effect(0,5*count(c=>c.r<=6));break;
        case 'rope':effect(0,pairs*8);break;
        case 'helm':if(g.last===h)effect(0,0,2);break;
        case 'anchor':effect(30*g.throws);break;
        case 'shells':effect(0,4*count(c=>c.s%2));break;
        case 'owl':effect(30*count(c=>!(c.s%2)));break;
        case 'sextant':if(h===8||h===4)effect(0,0,3);break;
        case 'moon':effect(0,0,1.6**Math.min(2,count(c=>c.r===14)));break;
        case 'jar':effect((g.used+(boost?3:0))*5);break;
        case 'flare':if(boost)effect(0,0,2);break;
        case 'sail':effect(0,7*wind);break;
        case 'chart':effect(12*Math.min(9,g.levels[h])+(scoring.length===5?50:0));break;
        case 'coral':if(h===5||h===8)effect(0,0,2.5);break;
        case 'compass':effect(0,0,1+Math.min(4,port(g))*.3+(scoring.length===5?.8:0));break;
        case 'pearl':if(scoring.length<3)effect(0,0,2);break;
        case 'bell':if(g.round===0)effect(0,15);break;
        case 'crown':effect(0,6*count(c=>c.r>10&&c.r<14));break;
        case 'shark':if(n>=3)effect(0,0,3);break;
        case 'albatross':effect(0,12*g.round);break;
        case 'ink':effect(0,3*Math.min(10,Math.floor(g.coins/5)));break;
      }
    }
    const chain=new Set(steps.map(s=>s.source).filter(Boolean)).size;
    const crest=g.wave>=3;
    const buildWave=!crest&&(chain>=3||h>=4||gain>=2||g.rig>=2);
    if(chain===5)step('五件齐鸣',0,0,2);
    if(crest)step('破浪',0,0,g.rig>=1?3:2);
    if(g.rig>=3&&hz&&!g.round)step('雷鸣炮',0,0,2);
    if(boost)step('乘风',0,0,2);
    if(hz==='whale'&&g.round===0)step('白鲸',0,0,.5);
    if(hz==='deep'&&g.throws)step('深渊',0,0,.7);
    if(hz==='tax')step('海关',0,0,1-Math.min(.5,g.coins/100));
    return {h,err,steps,n,chain,crest,buildWave,sparks:hz==='rust'?[]:active.filter(c=>c.foil===6).map(c=>c.id),a,b,points:Math.floor(a*b+1e-8),gain,scoring:scoring.map(c=>c.id)};
  }
  function earnings(g){
    const pay=[3,4,5][g.leg%3],interest=g.ship===5?0:Math.min(5,Math.floor(g.coins/5)),spare=g.plays,extra=g.items.includes('coin')?3:0;
    const bounty=g.route==='risk'?7:0;
    return {pay,interest,spare,extra,bounty,sum:pay+interest+spare+extra+bounty};
  }
  function take(g,ids){
    g.hand=g.hand.filter(i=>!ids.includes(i));
    refill(g);
  }
  // Very small decks can run out before the final play. Check storm
  // restrictions as well, so a stranded hand always ends the voyage.
  function stranded(g){
    if(!g.hand.length)return true;
    if(g.hazard==='reef')return g.hand.length<3;
    if(g.hazard==='tempest')return g.hand.length<4;
    const blocked=g.hazard==='fog'?g.last:g.hazard==='lock'&&g.round<2?g.history.at(-1)?.h:null;
    if(blocked!==0||g.stack.length&&(g.throws||g.tide>=2))return false;
    const cards=g.hand.map(id=>g.deck[id]);
    if(new Set(cards.map(c=>c.r)).size<cards.length)return false;
    if(suits.some((_,s)=>cards.filter(c=>c.s===s).length>=5))return false;
    const ranks=cards.map(c=>c.r);
    if(ranks.includes(14))ranks.push(1);
    return !ranks.some(r=>Array.from({length:g.items.includes('harpoon')?4:5},(_,i)=>r+i).every(x=>ranks.includes(x)));
  }
  function discard(g,ids){
    if(discardError(g,ids))return false;
    if(g.hazard==='toll')spend(g,1);
    g.discards++;g.dumped.push(...ids);
    if(!['rain','rust'].includes(g.hazard))charge(g,ids.filter(i=>g.deck[i].foil===5).length);
    if(g.hazard!=='rain'&&g.items.includes('bottle')&&suits.some((_,s)=>ids.filter(id=>g.deck[id].s===s).length>=3))charge(g,2);
    g.throws--;take(g,ids);if(stranded(g))g.status='lost';return true;
  }
  function play(g,ids,boost=false){
    const p=preview(g,ids,boost);
    if(!p||p.err)return false;
    g.score+=p.points;g.record=Math.max(p.points,g.record);
    if(g.items.includes('quill')&&!g.round&&g.levels[p.h]===1)g.levels[p.h]++;
    if(p.n>=3)g.trips++;
    for(const id of p.sparks)g.deck[id].spark=(g.deck[id].spark||0)+1;
    g.maxChain=Math.max(g.maxChain,p.chain);
    g.wave=p.crest?0:g.wave+Number(p.buildWave);
    g.plays--;g.round++;g.last=p.h;
    if(boost){g.tide-=3;g.used+=3;}
    charge(g,p.gain);
    take(g,ids);
    if(g.score>=g.goal){
      g.win=earnings(g);g.coins+=g.win.sum;
      g.history.push({h:p.h,score:g.score,leg:g.leg,route:g.route,points:p.points,chain:p.chain,crest:p.crest});
      g.maxLeg=g.leg+1;
      g.status=g.leg===23?'victory':'won';
    }else if(!g.plays||stranded(g))g.status='lost';
    return p;
  }
  function stock(g){
    const ks=shuffle(g,legacy.filter(k=>!g.items.includes(k)));
    g.stock=ks.slice(0,3).map(k=>({type:'relic',k,price:relics[k][1]}));
    const h=shuffle(g,hands.slice(0,9).map((_,i)=>i).filter(i=>i!==g.last))[0];
    for(const k of [g.last,h])g.stock.push({type:'lesson',k,price:3});
    let f=1+Math.floor(rnd(g)*3);
    if(g.deck.some(c=>!c.foil))g.stock.push({type:'foil',k:f,price:f+2});
    const pool=Object.keys(arsenal).filter(k=>!g.items.includes(k));
    const picks=[];
    const slots=g.leg<2?2:g.leg<5?3:4;
    for(let i=0;i<slots;i++){
      const k=choose(g,'gear'+g.refresh+'-'+i,pool.filter(x=>!picks.includes(x)));
      picks.push(k);
      const item={type:'relic',k,price:relics[k][1]};
      if(i<2)g.stock.push(item);else g.stock[4-i]=item;
    }
    for(const item of g.stock)if(item.type!=='lesson')item.price=price(g,item.price);
  }
  function store(g){
    if(!['won','victory'].includes(g.status))return false;
    g.status='store';stock(g);return true;
  }
  function reroll(g){
    if(g.status!=='store'||g.coins<price(g,g.refresh))return false;
    spend(g,price(g,g.refresh++));stock(g);return true;
  }
  function buy(g,i,cardID){
    const it=g.stock[i];
    if(g.status!=='store'||!it||it.price>g.coins)return false;
    const {k,type}=it;
    if(type==='relic'){
      if(g.items.length>=5||g.items.includes(k))return false;
      g.items.push(k);
    }else if(type==='lesson')g.levels[k]++;
    else if(type==='foil'){
      const c=g.deck[cardID];
      if(!c||c.foil)return false;
      c.foil=k;
    }else return false;
    spend(g,it.price);g.stock[i]=null;return true;
  }
  function sell(g,i){
    if(g.status!=='store'||!g.items[i])return false;
    g.coins+=Math.floor(relics[g.items[i]][1]/2);g.items.splice(i,1);charge(g,0);return true;
  }
  function shift(g,i,d){
    if(!['play','store'].includes(g.status)||!g.items[i]||!g.items[i+d])return false;
    [g.items[i],g.items[i+d]]=[g.items[i+d],g.items[i]];return true;
  }
  function rescue(g){
    return Array.from({length:3},(_,i)=>{
      const value=Math.floor(draw(g,'salvage'+i)*52);
      return {r:value%13+2,s:Math.floor(value/13),foil:i+1};
    });
  }
  function yard(g,op,id,value){
    if(g.status!=='store'||!Object.hasOwn(costs,op)||g.repairs>=2||g.coins<costs[op])return false;
    const c=g.deck[id],size=g.deck.length;
    if(!Number.isInteger(id)||!c)return false;
    const range=(lo,hi)=>Number.isInteger(value)&&value>=lo&&value<=hi;
    switch(op){
      case 'remove':
        if(size<=24)return false;
        g.deck.splice(id,1);g.removed++;
        g.deck.forEach((card,i)=>card.id=i);
        for(const key of ['hand','stack','dumped'])g[key]=g[key].filter(i=>i!==id).map(i=>i>id?i-1:i);
        break;
      case 'copy':
        if(size>=80)return false;
        g.deck.push({...c,id:size});break;
      case 'rank':
        if(!range(2,14)||c.r===value)return false;
        c.r=value;break;
      case 'dye':
        if(!range(0,3)||c.s===value)return false;
        c.s=value;break;
      case 'enchant':
        if(!range(1,foils.length-1)||c.foil===value)return false;
        delete c.spark;c.foil=value;break;
      case 'rescue':
        if(size>=80||id>2)return false;
        g.deck.push({...rescue(g)[id],id:size});break;
    }
    g.repairs++;g.edits++;reconcile(g);spend(g,costs[op]);return true;
  }
  function rare(g,label){
    return choose(g,label,curated.filter(k=>!g.items.includes(k)));
  }
  function gifts(g){
    const remaining=Object.keys(arsenal).filter(k=>!g.items.includes(k));
    const picks=[rare(g,'cache')];
    for(let i=1;i<3;i++)picks.push(choose(g,'cache'+i,remaining.filter(k=>!picks.includes(k))));
    return picks;
  }
  function reconcile(g){
    g.stock=g.stock.map(it=>it?.type==='relic'&&g.items.includes(it.k)?null:it);
    if(!g.deck.some(c=>!c.foil))g.stock=g.stock.map(it=>it?.type==='foil'?null:it);
  }
  function refitShip(g){
    const upgrade=rigging[g.rig];
    if(g.status!=='store'||g.leg<2||!upgrade||g.coins<upgrade[1])return false;
    spend(g,upgrade[1]);g.rig++;return true;
  }
  function supply(g,type,index){
    if(g.status!=='store'||!Number.isInteger(index)||index<0)return false;
    if(type==='lesson'){
      if(!hands[index]||g.pack||g.coins<4)return false;
      g.levels[index]++;g.pack=true;spend(g,4);return true;
    }
    if(g.items.length>=5)return false;
    if(type==='cache'&&!g.crate&&g.coins>=6&&index<3){
      g.items.push(gifts(g)[index]);g.crate=true;reconcile(g);spend(g,6);return true;
    }
    if(type==='bonus'&&!index&&!g.bonus&&g.ship===2&&g.leg%3===2){
      g.items.push(rare(g,'pirate'));g.bonus=true;reconcile(g);return true;
    }
    return false;
  }
  function encounter(g,value){
    if(g.status!=='store'||g.eventDone)return false;
    const id=eventId(g);
    if(id===0){
      if(!Number.isInteger(value)||!g.items[value])return false;
      g.items[value]=rare(g,'ghost');g.prize=g.items[value];charge(g,0);
    }else if(id===1){g.coins+=8;g.penalty='plays';}
    else if(id===2){
      if(!Number.isInteger(value)||!suits[value])return false;
      g.pinned=value;
    }else if(id===3){
      if(g.coins<2||g.tide===cap(g))return false;
      spend(g,2);charge(g,3);
    }else{g.levels[g.last]++;g.penalty='throws';}
    reconcile(g);g.eventDone=true;g.visits.push({leg:g.leg,id});return true;
  }
  function next(g,route='safe'){
    if(g.status!=='store'||!['safe','risk','skip'].includes(route))return false;
    if(route==='skip'){
      if(g.leg%3!==0)return false;
      g.leg++;charge(g,4);g.coins+=4;
    }
    g.route=route;g.leg++;deal(g);return true;
  }
  function navigate(g){
    if(g.status!=='play'||g.tide<2)return false;
    g.tide-=2;g.used+=2;g.throws++;return true;
  }
  return {qualities,quality,curated,support,rigging,refitShip,arsenal,ships,modes,storms,events,eventId,encounter,costs,cap,price,gifts,supply,target,upgrade,rescue,yard,suits,suitsCN,rank,fmt,hands,targets,ports,hazards,relics,foils,start,port,base,pattern,preview,earnings,play,discard,discardError,store,reroll,buy,sell,shift,next,navigate};
})();
if(typeof module!=='undefined')module.exports=Fleet;
