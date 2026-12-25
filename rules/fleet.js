/* 夜航牌局 • Deterministic, dependency-free rules. No DOM or wall-clock access. */
'use strict';
const Fleet = (() => {
  const suits = ['♠','♥','♣','♦'], suitsCN = ['黑桃','红桃','梅花','方块'];
  const rank = r => ({11:'J',12:'Q',13:'K',14:'A'})[r] || String(r);
  const pip = c => c.r === 14 ? 11 : Math.min(10,c.r);
  const grouped=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
  function fmt(n){
    if(n>=1e11&&Number.isFinite(n))return n.toExponential(3).replace('e+','e');
    return grouped.format(Number(n.toFixed(2)));
  }
  const hands = [
    ['高牌',5,1,10,1,'最高的单张'], ['对子',10,2,15,1,'两张相同点数'],
    ['两对',20,2,20,1,'两组对子'], ['三条',30,3,20,2,'三张相同点数'],
    ['顺子',30,4,30,3,'五张连续点数，A 可接 2 或 K'], ['同花',35,4,15,2,'五张同花色'],
    ['葫芦',40,4,25,2,'三条加一对'], ['四条',60,7,30,3,'四张相同点数'],
    ['同花顺',100,8,40,4,'五张同花色的顺子']
  ];
  const targets = [300,800,2000,5000,11500,23000,45000,80000];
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
    echo:['回声螺',8,'计分时，单牌加成再触发一次','shell']
  };
  hands.push(['五条',120,10,45,4,'五张相同点数，需改造牌库']);
  hands.push(['同花葫芦',145,13,45,4,'同花色的三条加一对'],['同花五条',175,16,55,5,'同花色的五条']);
  // The first 24 instruments retain the original market sequence for saved voyages.
  const arsenal = {
    phantom:['幽灵船',7,'本段首张弃牌每手追加计分，单牌加成与顺风有效'],
    furnace:['深海熔炉',7,'本局每抛掉 1 张牌，倍率永久 +6'],
    siren:['海妖之歌',6,'每留 1 张红桃在手，倍率 ×1.45'],
    dice:['赌徒罗盘',7,'每手各半机会倍率 ×4 或 ×0.75，选牌不改变结果'],
    wreck:['沉船宝藏',6,'每次花光金币，本局倍率系数 +0.6，起始 ×1'],
    mirage:['海市蜃楼',8,'随机借用一件已装备的计分船具，逐手更换'],
    heart:['潮汐之心',8,'潮能上限 12，每格未花潮能使倍率 +4'],
    drum:['战鼓',7,'本段每使用一次弃牌，倍率 +9'],
    net:['拖网',5,'本段每弃一张牌，点数 +12'],
    bottle:['漂流瓶',5,'每次弃掉至少 3 张同花色牌，积 2 格潮能'],
    lantern:['引魂灯',6,'每留 1 张 K 或 Q 在手，点数 +55'],
    ice:['冰舱',6,'每留一张有单牌加成的牌，倍率 ×1.6'],
    seal:['海豹',6,'最后一张计分牌再加点并触发一次单牌加成'],
    twins:['双生鱼',8,'每张计分的 2～6 点牌再加点并触发一次单牌加成'],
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
    barrel:['火药桶',6,'本段最后一次出牌，倍率 ×4'],
    flag:['黑帆',6,'每少于 52 张牌 1 张，点数 +12'],
    glass:['彩窗',6,'每张带单牌加成的牌计分时，倍率 ×1.6'],
    rudder:['尾舵',5,'本手打出 5 张时，非计分牌每张倍率 +10'],
    dock:['干船坞',5,'本局每完成一次船坞改造，倍率 +3'],
    harpoon:['捕鲸叉',7,'四张连续点数也算顺子，顺子及同花顺每张 +32 点'],
    astrolabe:['天球仪',8,'葫芦、四条、五条和同花顺的倍率 ×4'],
    chain:['锁链',7,'每件此前已触发的不同船具，使倍率系数 +0.55']
  };
  const legacy=Object.keys(relics);
  Object.assign(relics,arsenal);
  // A separate rotating slot keeps the original shelves and caches deterministic.
  // Each listing has a price, rules text, emblem and rarity.
  const steadyCap=8, steadyStep=2, scaleLimit=400;
  const steadyBonus=g=>Math.min(steadyCap,g.stats.steady)*steadyStep;
  const specials={
    sovereign:['铁潮王座',9,'每张留手 K，倍率 ×1.5','crown',3],
    chorus:['无声合唱',9,'留牌计分与过关留牌奖励再触发一轮','bell',3],
    empress:['月后',6,'每张留手 Q，倍率 +13','moon',1],
    blackout:['熄灯令',6,'至少留一张牌且全是黑色时，倍率 ×3','moon',1],
    portrait:['船长肖像',7,'首张计分人头牌首次倍率 ×2，之后每次重触发 ×1.5','crown',2],
    salute:['礼炮',8,'第一张计分牌额外计分两次','star',3],
    ball:['假面舞会',7,'每张计分人头牌再计分一次','helm',2],
    masks:['面具铺',6,'所有非礁岩牌都视为人头牌，点数不变','moon',1],
    court:['双王旗',9,'计分的 K 和 Q 每次倍率 ×1.8','crown',3],
    relay:['接舷索',9,'复制右邻的计分或重触发效果，循环无效','knot',3],
    beacon:['领航镜',9,'复制最左船具的计分或重触发效果，循环无效','compass',3],
    press:['拓印机',7,'首手只打一张，永久复制并优先补入手牌，牌库上限 80','deck',2],
    hull:['浮船坞',6,'本局每新增一张牌，倍率系数 +0.3，起始 ×1','sail',1],
    reef:['石堤',5,'牌库每张礁岩使每手点数 +32。打出礁岩时，倍率 ×2，每手一次','anchor',0],
    ballast:['压舱石',5,'待摸牌每张 +2 点数','anchor',0],
    fisher:['拾贝人',6,'计分牌每手永久增加 6 点，复刻保留','shell',1],
    fracture:['碎晶灯',7,'每张碎裂的晶玻使之后倍率系数 +0.8，起始 ×1','star',2],
    siphon:['虹吸管',8,'计分后吸走强化，每吸一张之后倍率系数 +0.35，起始 ×1','hook',2],
    shrine:['潮祭坛',7,'每移除一张人头牌，之后倍率系数 +0.7，起始 ×1','crown',2],
    fortune:['福潮',7,'福贝和赤潮的成功率翻倍，最高 100%','shell',2],
    cat:['招财鲸',6,'福贝每次中奖，之后倍率系数 +0.25，起始 ×1','shell',1],
    ruby:['赤潮',6,'红桃每次计分有一半机会使倍率 ×1.7','wave',1],
    spade:['黑铁矛',5,'黑桃每次计分 +45 点数','hook',0],
    club:['三叶帆',5,'梅花每次计分 +8 倍率','sail',0],
    diamond:['钻井',5,'方块每次计分赚 1 金币','star',0],
    dyehouse:['染帆坊',7,'判定同花时红黑各算一种花色','wave',2],
    gap:['跳岛图',7,'顺子每步可跳过一个点数，兼容捕鲸叉','compass',2],
    stride:['远行靴',5,'本局每次打出顺子或同花顺，之后点数 +24','anchor',0],
    splash:['满帆',6,'打出的杂牌也参与计分','sail',1],
    sequence:['螺旋星',5,'A、2、3、5、8 每次计分倍率 +7','star',0],
    odd:['单桨',4,'奇数与 A 每次计分 +28 点数','hook',0],
    even:['双桨',4,'偶数 2～10 每次计分 +6 倍率','hook',0],
    ace:['北辰',5,'每张 A 每次计分 +25 点数、+5 倍率','star',0],
    twinpair:['双港',6,'本局每打一次两对，之后每手倍率 +5','helm',1],
    quad:['四海令',7,'四张或更多同点数计分时倍率 ×4','compass',2],
    duet:['双星',5,'计分中有对子或更多同点数牌，倍率 ×2','star',1],
    habit:['航海日记',5,'本局此前每打过一次当前牌型，倍率 +2','deck',0],
    tower:['瞭望台',7,'避开此前最常用牌型，每手连乘系数累加 0.4，命中任一并列第一时重置','light',2],
    humble:['平民舱',5,'每连续一手无人头牌计分，倍率 +4，遇人头重置','sail',0],
    steady:['定风针',5,`每次出牌后倍率 +${steadyStep}，每次弃牌 −${steadyStep}，最低 0，最高 +${steadyCap*steadyStep}`,'compass',0],
    ashes:['灰烬书',7,'每段首次弃牌，弃掉的牌型升一级','deck',2],
    bounty:['通缉令',5,'一次弃掉至少三张人头牌，赚 5 金币','crown',0],
    mail:['船邮',5,'每弃一张本段指定点数的牌赚 3 金币','deck',0],
    raider:['突袭艇',7,'每段开始时弃牌次数换为 0，出牌次数 +3','sail',2],
    encore:['返场号',7,'最后一手所有计分牌再计分一次','bell',2],
    cadence:['潮钟',6,'本局每第 4 手倍率 ×5','bell',1],
    broker:['港务官',6,'利息上限升至 12，黄金号仍无利息','helm',1],
    auction:['拍卖槌',5,'其他船具的总售价加到倍率上','anchor',0],
    cask:['陈酿桶',4,'每带着它过一段，售价 +3 金币，出售后清零','shell',0],
    trade:['商会旗',6,'本局每出售一件船具，倍率系数 +0.3，起始 ×1','sail',1],
    reroute:['信风图',5,'本局每次换货，倍率 +4','compass',0],
    shortcut:['飞剪船',6,'每走一次捷径，之后倍率系数 +0.7，起始 ×1','sail',1],
    empty:['空仓',7,'倍率 ×（1 + 空船具位数）','deck',2],
    guild:['蓝港公会',7,'每件稀有品质的船具使倍率 ×1.5','helm',2],
    maproom:['观星台',7,'全牌型每升一级，倍率系数 +0.18，起始 ×1','star',2],
    ledger:['航海账簿',6,'本局每用一份航令，之后倍率 +5','deck',1],
    scribe:['抄写员',6,'每段开始时获得一份随机航令，最多存两份','deck',1],
    harbor:['避风港',9,'驶入风暴时免疫本段限制','anchor',3],
    scale:['天平',9,`点数和倍率各取最多 ${scaleLimit} 平分，超出部分留在原处`,'helm',3],
    ration:['应急粮',4,'倍率 +24，每次带着它出牌后减 4，最低 0，卖掉重置','shell',0]
  };
  const builds=[
    ['钢 K 留手','先买王座，再用海妖之歌过渡。给红桃 K 加淬钢和赤印，复刻后留手。接舷索移到王座左侧，领航镜放队尾。','sovereign siren chorus relay beacon'],
    ['月后留手','保留多张 Q，先加倍率再乘算。给 Q 加海盐，再配淬钢。','empress chorus lantern ice pearl'],
    ['黑夜高牌','把红牌打掉或弃掉，只留黑牌。高牌和对子都能吃到珍珠。','blackout pearl habit helm anchor'],
    ['肖像连拍','接舷索移到礼炮左侧。先点带晶玻和赤印的人头牌，让它连续计分。','portrait salute ball relay crown'],
    ['王室巡游','用海王冠和双星打人头对子。复刻同花色的 K、Q，冲同花五条。','crown duet court ball astrolabe'],
    ['全员假面','用双生鱼重复触发 2、3、5 的螺旋星。戴上面具后再叠加人头牌效果。','sequence twins masks portrait ball'],
    ['镜像复制','先买灯塔。接舷索移到灯塔左侧，让领航镜也复制灯塔。锁链放最后。','light mirage relay beacon chain'],
    ['拓印扩牌','压舱石过渡。首手单出带单牌加成的牌，拓印后再打，配合珍珠。','ballast press hull glass pearl'],
    ['礁岩高牌','把杂牌强化为礁岩，每手带一张礁岩触发石堤翻倍。','light reef ballast fisher flag'],
    ['碎晶爆发','先选晶玻牌，让礼炮重触发。满帆让杂牌也能触发晶玻。碎裂后碎晶灯成长。','light salute seal fracture splash'],
    ['吞噬献祭','先用熔炉，进港抛掉人头牌。后期用虹吸管吸收强化。','furnace dock shrine flag siphon'],
    ['福贝抽奖','给红桃加福贝和赤印，多次计分提高中奖次数。','ruby fortune salute cat dice'],
    ['四色收益','黑桃加点，梅花加倍率，方块赚钱。用满帆带上红桃杂牌，凑齐四色触发棱镜。','spade club diamond splash prism'],
    ['同花染帆','用同色或万彩凑同花。复制相同花色的对子和三条可做同花葫芦。','dyehouse school coral spindle astrolabe'],
    ['跳点顺子','先凑四张顺子，拿跳岛图后可隔点相连。升级顺子还能领航。','gap harpoon stride sextant chart'],
    ['奇偶数列','打 2、3、5、8 和 A，杂牌靠满帆加入计分。','sequence twins odd even splash'],
    ['北辰四条','复刻 A，用双星打对子过渡，再做四条或五条。','ace duet moon shark quad'],
    ['对子与两对','先拿双星保底。升对子，或连续打两对叠双港。','duet twinpair rope habit pearl'],
    ['换型登塔','先多打高牌垫底，再轮换其他牌型，避开使用次数最多的牌型。','tower knot maps chart compass'],
    ['平民成长','少弃牌，多打无人头牌的小牌型，累积加成。','humble steady shoal twins hook'],
    ['弃牌研习','把想升级的牌型留给首次弃牌。其余弃牌找人头或船邮目标。','drum net ashes mail bounty'],
    ['末手突袭','多出牌积累倍率，最后一手让单牌加成再触发。','albatross raider barrel cadence encore'],
    ['存款利息','留足本金，方块赚金币。金币多时用金库乘算。','diamond ink coin chest broker'],
    ['出售与换货','养陈酿桶提高售价，再卖出换船具。换货也能成长。','cask auction trade reroute wreck'],
    ['空仓速航','主装空仓和飞剪船，走捷径成长。其余三件按需过渡，不必装满。','empty shortcut ration coinflip barrel'],
    ['蓝港齐鸣','围绕稀有品质组队，先加后乘，争取五件齐鸣。','pearl drum guild glass helm'],
    ['航令观星','使用航令、研习和蓝印升级牌型。留空位接收新航令。','scribe ledger maproom quill chart'],
    ['天平避风','先堆点数，靠天平补倍率。进风暴前装避风港。','scale harbor owl net lantern'],
    ['潮能破浪','乘风消耗潮能，靠琉璃瓶加点。快满时打顺风牌，乘风后补满触发海底泉。','heart surge jar wind geyser'],
    ['顺风红帆','先打红色牌加倍率，利用顺风和浪花多积潮能。后期可把铜钟换成琉璃瓶补点。','shells sail bell foam flare'],
    ['中段三条','复刻 7、8、9 做三条，带两张杂牌一起打，给尾舵加倍率。','reefstone sharkfin rudder shark rope'],
    ['弃牌幽灵','先弃一张有单牌加成的牌，用战鼓加倍率。再弃同花色牌积潮能，乘风养琉璃瓶。','drum phantom echo jar bottle']
  ].map(([name,tip,keys])=>({name,tip,keys:keys.split(' ')}));
  Object.assign(relics,specials);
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
  for(const [k,r] of Object.entries(specials))qualityGroups[r[4]]+=" "+k;
  const quality=Object.freeze(Object.fromEntries(qualityGroups.flatMap((ids,q)=>ids.split(' ').map(id=>[id,q]))));
  // Guaranteed-slot Rare+ pool for gifts/swaps, covering core unowned items from arsenal and specials.
  const curated=Object.freeze('phantom furnace dice mirage heart drum twins prism sharkfin chest harpoon astrolabe chain sovereign chorus portrait salute court relay beacon fracture shrine quad guild maproom'.split(' '));
  const ships=[
    ['探索号','标准牌库与补给',0],
    ['商人号','初始 11 金币，每段少 1 次弃牌',0],
    ['海盗号','每场风暴后可免费领一件随机船具',3],
    ['幽灵号','移除所有 2、3、4，目标 +12%，少一次弃牌',6],
    ['风暴号','顺风潮能翻倍，目标提高 25%',12],
    ['黄金号','没有利息，船具、随机单牌加成与换货便宜 1 金币',18]
  ];
  // Keep the old numeric IDs so existing voyages and records retain their difficulty.
  const modes=[['常规',1,'标准航程'],['险海',1.45,'前三海域目标 +21% / 29% / 37%，之后 +45%，特殊风暴'],['深渊',1.85,'前三海域目标 +25% / 45% / 65%，之后 +85%，特殊风暴，少一次弃牌'],['劲风',1.18,'目标 +18%，常规风暴']];
  const rigging=[
    ['破浪龙骨',16,'破浪时倍率从 ×2 升至 ×3'],
    ['蓄浪帆',24,'每次出牌都能蓄浪，破浪当手除外'],
    ['雷鸣炮',26,'每段首手倍率 ×1.5，风暴首手 ×2，可与破浪叠加']
  ];
  const extraStorms=[
    ['silence','静海','本段不能乘风，仍可换弃牌'],
    ['rust','锈雨','本段单牌加成失效'],
    ['lock','涡旋','前两手不能打出上段过关牌型'],
    ['tax','海关','每次出牌前按持有金币扣倍率，最多减半']
  ];
  const storms=hazards.concat(extraStorms);
  const endlessWind=['headwind','逆风','五张须乘风，乘风后倍率 ×0.05'];
  const stormRule=(key,leg)=>key==='headwind'&&leg>=24?endlessWind:storms.find(row=>row[0]===key);
  const events=[
    ['幽灵商船','交出一件船具，换一件未知的稀有或以上船具'],
    ['沉船遗迹','立刻获得 8 金币，下段少 1 次出牌'],
    ['神秘灯塔','指定一种花色，此后永久顺风，直到再次更改'],
    ['海盗拦路','交 2 金币换 3 潮能，或走险道迎战海盗'],
    ['鲸歌湾','本段过关牌型升一级，下段初始弃牌次数为 0']
  ];
  const costs={remove:2,copy:4,dye:2,rank:3,enchant:5,rescue:4,temper:4,mark:5};
  const licenses=[
    ['副桅',22,'多一个船具位，五件齐鸣仍只需触发五件'],
    ['舷窗',16,'每手补到 10 张牌，每段少一次出牌'],
    ['工坊',12,'每港多一次船坞改造'],
    ['夜市',12,'每港首次换货免费'],
    ['信鸽',10,'每次走捷径，额外获得一份随机航令并让本段过关牌型升一级'],
    ['印刷所',14,'每段过关时复制最早存入的航令，最多存两份'],
    ['远望台',18,'每份尚未使用的航令在每手结算时使倍率 ×1.5']
  ];
  const hasLicense=(g,i)=>!!g.licenses?.includes(i);
  const capacity=g=>5+Number(hasLicense(g,0));
  const repairs=g=>2+Number(hasLicense(g,2));
  const refreshCost=g=>hasLicense(g,3)&&g.refresh===5?0:price(g,g.refresh);
  function license(g,i){
    if(g.status!=='store'||!Number.isInteger(i)||!licenses[i]||hasLicense(g,i)||g.coins<licenses[i][1])return false;
    spend(g,licenses[i][1]);g.licenses.push(i);return true;
  }
  function polish(g,k,f){
    if(g.status!=='store'||!g.items.includes(k)||![1,2,3].includes(f)||g.finish[k]===f||g.coins<4*f)return false;
    spend(g,4*f);g.finish[k]=f;return true;
  }
  const cap=g=>g.items.includes('heart')?12:6;
  const charge=(g,n)=>{g.tide=Math.min(cap(g),g.tide+n);};
  const price=(g,n)=>Math.max(1,n-Number(g.ship===5));
  // Side offers and chance effects cannot consume the deal stream during a preview.
  const draw=(g,label)=>rnd({rng:hash([g.seed,g.leg,label].join('-'))});
  const choose=(g,label,list)=>list[Math.floor(draw(g,label)*list.length)];
  const eventId=g=>Math.floor(draw(g,'event')*events.length);
  function upgrade(g){
    delete g.ordered; // Retired guide orders from older saves.
    while(g.levels.length<hands.length)g.levels.push(1);
    g.stats={hands:hands.map(()=>0),turn:0,steady:0,humble:0,tower:0,straights:0,added:0,broken:0,absorbed:0,faces:0,lucky:0,age:0,ration:0,sold:0,rerolls:0,skips:0,used:0,...g.stats};
    g.stats.steady=Math.min(steadyCap,g.stats.steady);
    return Object.assign({licenses:[],finish:{},scrolls:[],scrollBought:false,pact:false,ship:0,mode:0,daily:false,wave:0,rig:0,removed:0,edits:0,broke:0,trips:0,pinned:null,discards:0,
      dumped:[],route:'safe',eventDone:false,repairs:0,pack:false,crate:false,bonus:false,visits:[],maxChain:0},g);
  }
  function spend(g,n){
    g.coins-=n;
    if(n&&g.coins===0)g.broke++;
  }
  const foils = [['素面',''],['镀银','点数 +50'],['鎏金','倍率 +10'],['极光','倍率 ×1.5']];
  // An inscription occupies the same single slot as a metallic finish.
  foils.push(['海盐','留在手中时，倍率 ×1.25'],['潮印','弃掉这张牌时，潮能 +1'],['星火','计分时倍率 +4，每计分一手再多加 4']);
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
    const difficulty=g.mode===1?1.21+.08*Math.min(p,3):g.mode===2?1.25+.2*Math.min(p,3):modes[g.mode][1];
    const scale=(g.ship===4?125:g.ship===3?112:100)*difficulty*(route==='risk'?1.4:1);
    return Math.ceil((targets[p]||targets[7]*1.65**(p-7))*[1,1.5,2][leg%3]*scale/100-1e-8);
  }
  function deal(g) {
    const p=port(g), phase=g.leg%3;
    g.status='play';
    g.hazard=phase===2 ? g.weather[p%hazards.length] : '';
    if(g.items.includes('harbor'))g.hazard='';
    g.scrollBought=false;g.pact=false;
    if(g.items.includes('scribe'))receive(g,'scribe');
    g.goal=target(g,g.leg,g.route);
    const breeze=Math.floor(rnd(g)*4);
    g.breeze=g.pinned??breeze;
    g.throws=g.penalty==='throws'?0:Math.max(0,(g.hazard==='chains'?1:3)-Number(g.ship===1||g.ship===3)-Number(g.mode===2));
    g.plays=(g.hazard==='current'?3:4)-Number(g.penalty==='plays');
    if(hasLicense(g,1))g.plays=Math.max(1,g.plays-1);
    if(g.items.includes('raider')){g.throws=0;g.plays+=3;}
    g.penalty='';g.discards=0;g.dumped=[];g.eventDone=false;g.repairs=0;delete g.dyes;g.pack=false;g.crate=false;g.bonus=false;
    g.hand=[]; g.stack=shuffle(g,g.deck.map(c=>c.id));
    g.receipt=null;g.score=0;g.round=0;g.last=null;g.win=null;g.refresh=5;
    // Keep the positions of reserved offers through the voyage, including empty slots.
    g.stock=g.stock?.some(it=>it?.locked)?g.stock.map(it=>it?.locked?it:null):[];
    refill(g);
    return g;
  }
  function refill(g){while(g.hand.length<(hasLicense(g,1)?10:8)&&g.stack.length)g.hand.push(g.stack.pop());}
  function base(g,h,add=0){
    const [,a,b,c,d]=hands[h],lv=g.levels[h]+add-1;
    const slow=h===1||h===2?Math.max(0,lv-7):0;
    return [a+c*lv-Math.floor(slow*c/2),b+d*lv];
  }
  function support(g){
    return Math.min(4,Math.max(...g.levels.slice(4,8))-1);
  }
  const tempers=[['清除强化','恢复原牌'],['淬钢','留手 ×1.5'],['晶玻','计分 ×2，每手有 1/4 概率碎裂，24 张保底'],['福贝','每次计分独立抽取 1/5 加 20 倍率和 1/12 赚 8 金币'],['万彩','可配合任意花色组成同花'],['礁岩','不参与牌型、花色和点数判定，打出总计分 +60 点'],['金砂','过关时留手赚 3 金币'],['铅芯','每次计分 +35 点数'],['赤铜','每次计分 +5 倍率']];
  const marks=[['清除印记','保留强化'],['赤印','出牌计分或留手再触发一次'],['金印','每次出牌计分赚 2 金币'],['蓝印','过关留手时过关牌型升一级'],['紫印','弃掉时获得随机航令，最多存两份']];
  const scrolls=[['引潮','立刻获得 3 格潮能'],['增援','本段出牌次数 +1'],['整备','本段弃牌次数 +2'],['星课','选牌后使用，选中牌型永久升一级'],['点金','给一张牌换上鎏金，计分时倍率 +10'],['幻影','选一张牌，永久复刻到牌库，下段可摸到'],['风契','消耗 2 金币，使下次出牌倍率 ×3']];
  const stone=c=>c.temper===5;
  const face=(g,c)=>!stone(c)&&(g.items.includes('masks')||c.r>=11&&c.r<=13);
  const mailRank=g=>2+Math.floor(draw(g,'mail')*13);
  const resale=(g,k)=>Math.floor(relics[k][1]/2)+(k==='cask'?3*g.stats.age:0);
  function receive(g,label){
    if(g.scrolls.length<2)g.scrolls.push(Math.floor(draw(g,label)*scrolls.length));
  }
  function useScroll(g,index,ids=[]){
    if(g.status!=='play'||!Number.isInteger(index)||!scrolls[g.scrolls[index]])return false;
    const type=g.scrolls[index],c=g.deck[ids[0]];
    if(type>=3&&type<=5&&!canSelect(g,ids))return false;
    if(type===0){if(g.tide>=cap(g))return false;charge(g,3);}
    if(type===1)g.plays++;
    if(type===2)g.throws+=2;
    if(type===3)g.levels[pattern(ids.map(id=>g.deck[id]),g.items).h]++;
    if(type===4){if(ids.length!==1||c.foil===2)return false;delete c.spark;c.foil=2;}
    if(type===5){if(ids.length!==1||g.deck.length>=80)return false;duplicate(g,c);}
    if(type===6){if(g.coins<2||g.pact)return false;spend(g,2);g.pact=true;}
    g.scrolls.splice(index,1);g.stats.used++;return true;
  }
  function canUse(g,index,ids){
    const draft={...g,deck:g.deck.map(c=>({...c})),levels:g.levels.slice(),scrolls:g.scrolls.slice(),stats:{...g.stats}};
    return useScroll(draft,index,ids);
  }
  function duplicate(g,c){
    g.deck.push({...c,id:g.deck.length});g.stats.added++;
  }
  function removeCard(g,id){
    if(face(g,g.deck[id]))g.stats.faces++;
    g.deck.splice(id,1);g.removed++;
    g.deck.forEach((card,i)=>card.id=i);
    for(const key of ['hand','stack','dumped'])g[key]=g[key].filter(i=>i!==id).map(i=>i>id?i-1:i);
  }
  function pattern(cards,items=[]){
    if(!cards.length||cards.length>5)return null;
    const live=cards.filter(c=>!stone(c));
    if(!live.length)return {h:0,scoring:cards,pairs:0,n:0};
    const grouped={};
    for(const c of live)(grouped[c.r]??=[]).push(c);
    const groups=Object.values(grouped).sort((a,b)=>b.length-a.length||b[0].r-a[0].r);
    const rs=groups.map(x=>x[0].r),gap=items.includes('gap')?2:1;
    const run=xs=>xs.every((r,i)=>!i||xs[i-1]-r<=gap);
    const straight=rs.length===live.length&&(rs.length===5||rs.length===4&&items.includes('harpoon'))&&
      (run(rs)||rs[0]===14&&run(rs.slice(1).concat(1)));
    const flush=live.length===5&&new Set(live.filter(c=>c.temper!==4).map(c=>items.includes('dyehouse')?c.s%2:c.s)).size<=1;
    const n=groups[0].length,m=groups[1]?.length,house=n===3&&m===2;
    const h=n===5?(flush?11:9):house?(flush?10:6):straight&&flush?8:n===4?7:flush?5:straight?4:n===3?3:n===2&&m===2?2:n===2?1:0;
    const scoring=[0,1,3,7].includes(h)?groups[0]:h===2?groups[0].concat(groups[1]):live;
    return {h,scoring:cards.filter(c=>stone(c)||scoring.includes(c)||items.includes('splash')),pairs:groups.filter(a=>a.length>=2).length,n};
  }
  // Copy only scoring effects. Resolve once per preview, without changing equipment.
  const passive=new Set('echo phantom seal twins coin wind foam bottle quill mirage harpoon relay beacon masks press fisher siphon fortune diamond dyehouse gap splash ashes bounty mail raider broker cask scribe harbor scale'.split(' '));
  function resolve(g,i,seen=new Set()){
    const k=g.items[i];
    if(!k||seen.has(i))return null;
    seen.add(i);
    if(k==='relay'||k==='beacon')return resolve(g,k==='relay'?i+1:0,seen);
    if(k==='mirage')return choose(g,'mirror'+g.round,g.items.filter(x=>!passive.has(x)));
    return seen.size>1&&passive.has(k)&&!['echo','seal','twins'].includes(k)?null:k;
  }
  const hits=(g,h)=>g.stats.hands[h]||0;
  const tower=(g,h)=>hits(g,h)<Math.max(0,...g.stats.hands)?g.stats.tower+1:0;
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
    const {h,scoring,pairs,n}=pattern(played,g.items);
    const againstWind=hz==='headwind'&&ids.length===5;
    const err=(hz==='reef'&&ids.length<3)?'暗礁：至少打 3 张':
      (hz==='tempest'&&ids.length<4)?'飓风：至少打 4 张':
      (againstWind&&g.leg<24)?'逆风：最多打 4 张':
      (againstWind&&g.tide<3)?'五张需 3 格潮能，可改出四张':
      (againstWind&&!boost)?'点乘风出五张，倍率再 ×0.05':
      (hz==='fog'&&h===g.last)?'夜雾：请换牌型':(hz==='lock'&&g.round<2&&h===g.history.at(-1)?.h)?'涡旋：请换牌型':
      (boost&&hz==='silence')?'静海：无法乘风':(boost&&g.tide<3)?'潮能不足':'';
    let [a,b]=base(g,h);
    const steps=[{name:hands[h][0],a,b}];
    const step=(name,da=0,db=0,x=1,id=null,source=null,retrigger=false)=>{
      if(!da&&!db&&x===1)return;
      a+=da; b=Math.max(1,b*x+db);
      const add=da?'+'+da:db?'+'+db:'×'+fmt(x);
      steps.push(retrigger?{name,a,b,id,source,add,retrigger:true}:{name,a,b,id,source,add});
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
    const wind=active.filter(c=>!stone(c)&&c.s===g.breeze).length;
    const count=f=>active.filter(c=>!stone(c)&&f(c)).length;
    const gain=hz==='rain'?0:(wind*(has('foam')?2:1)+Number(wind>0&&has('wind')))*(g.ship===4?2:1);
    const stored=g.tide-(boost?3:0);
    const slots=g.items.map((slot,i)=>({slot,k:resolve(g,i)}));
    const copies=key=>slots.filter(e=>e.k===key).map(e=>e.slot);
    const label=(slot,k)=>slot===k?relics[k][0]:(slot==='mirage'?'蜃楼':relics[slot][0])+' · '+relics[k][0];
    const st=g.stats,extras={gold:0,blue:0,lucky:0,broken:[],absorb:[],train:[],goldHits:[]};
    const normal=active.filter(c=>!stone(c));
    const common=normal.find(c=>face(g,c));
    const humble=common?0:st.humble+1;
    const luck=has('fortune')?2:1;
    const echoes=[null,...copies('echo')];
    for(const [i,c] of active.entries()){
      const dead=hz==='eclipse'&&c.r>10||hz==='shallow'&&c.r<=6||hz==='mirage'&&i===0;
      const sources=[c===ghost?'phantom':null];
      if(c===scoring.at(-1))sources.push(...copies('seal'));
      if(!stone(c)&&c.r<=6)sources.push(...copies('twins'));
      if(c.mark===1)sources.push('red');
      for(const {slot,k} of slots){
        if(k==='salute'&&i===0)sources.push(slot,slot);
        if(k==='ball'&&face(g,c)||k==='encore'&&g.plays===1)sources.push(slot);
      }
      if(has('fisher'))extras.train.push(c.id);
      if(has('siphon')&&c.temper)extras.absorb.push(c.id);
      if(c.temper===2&&g.deck.length-extras.broken.length>24&&draw(g,'break'+g.round+'-'+c.id)<.25)extras.broken.push(c.id);
      for(const [j,key] of sources.entries()){
        const src=key==='red'?null:key;
        const prefix=key==='red'?'赤印 · ':src?relics[src][0]+' · ':'';
        const roll=(tag)=>draw(g,[tag,g.round,c.id,j].join('-'));
        const re=j>0;
        step(prefix+(stone(c)?'礁岩':suits[c.s]+rank(c.r)),(stone(c)?60:dead?0:pip(c))+(c.bonus||0),0,1,c.id,src,re);
        if(c.mark===2){extras.gold+=2;extras.goldHits.push({id:c.id,amount:2});}
        if(c.temper===7)step('铅芯',35,0,1,c.id,src,re);
        if(c.temper===8)step('赤铜',0,5,1,c.id,src,re);
        if(c.temper===2)step('晶玻',0,0,2,c.id,src,re);
        if(c.temper===3){
          if(roll('shell')<luck/5){step('福贝',0,20,1,c.id,src,re);extras.lucky++;}
          if(roll('money')<luck/12){extras.gold+=8;extras.goldHits.push({id:c.id,amount:8});extras.lucky++;}
        }
        if(c.foil&&hz!=='rust'&&![4,5].includes(c.foil))for(const echo of echoes){
          step((echo?'回声 · ':'')+foils[c.foil][0],c.foil===1?50:0,c.foil===2?10:c.foil===6?4*((c.spark||0)+1):0,c.foil===3?1.5:1,c.id,echo||src,re||!!echo);
        }
        if(stone(c))continue;
        if(c.s===3&&has('diamond')){extras.gold++;extras.goldHits.push({id:c.id,amount:1});}
        for(const {slot,k} of slots){
          const fire=(a,b,x)=>step(label(slot,k),a,b,x,c.id,slot,re);
          switch(k){
            case 'portrait':if(c===common)fire(0,0,re?1.5:2);break;
            case 'court':if([12,13].includes(c.r))fire(0,0,1.8);break;
            case 'ruby':if(c.s===1&&roll('ruby'+slot)<luck/2)fire(0,0,1.7);break;
            case 'spade':if(c.s===0)fire(45);break;
            case 'club':if(c.s===2)fire(0,8);break;
            case 'sequence':if([14,2,3,5,8].includes(c.r))fire(0,7);break;
            case 'even':if(c.r<=10&&!(c.r%2))fire(0,6);break;
            case 'odd':if(c.r===14||c.r<=9&&c.r%2)fire(28);break;
            case 'ace':if(c.r===14){fire(25);fire(0,5);}break;
          }
        }
      }
    }
    // Extra rounds are additive. Each round repeats the card and all held effects.
    const choir=copies('chorus');
    const rounds=c=>1+choir.length+Number(c.mark===1);
    for(const c of held){
      for(let j=0;j<rounds(c);j++){
        const source=j?choir[j-1]||null:null;
        const prefix=!j?'留牌 · ':source?relics[source][0]+' · ':'赤印 · ';
        if(hz!=='rust'&&c.foil===4)step(prefix+'海盐',0,0,1.25,c.id,source,j>0);
        if(c.temper===1)step(prefix+'淬钢',0,0,1.5,c.id,source,j>0);
        if(c.temper===6)extras.goldHeld=(extras.goldHeld||0)+3;
        if(c.mark===3)extras.blue++;
      }
    }
    let repeatedHeld=false;
    const heldCount=fn=>held.reduce((n,c)=>n+(fn(c)?rounds(c):0),0);
    for(const {slot,k} of slots){
      const f=g.finish[slot];
      if(f)step(relics[slot][0]+' · '+foils[f][0],f===1?50:0,f===2?10:0,f===3?1.5:1,null,slot);
      if(!k)continue;
      const effect=(da,db,x)=>{
        if(choir.length&&['sovereign','empress','ice','siren','lantern'].includes(k)&&(da||db||x>1))repeatedHeld=true;
        step(label(slot,k),da,db,x,null,slot);
      };
      const times=x=>effect(0,0,x);
      const heldSteps=(fn,da,db,x)=>{
        for(const c of held){
          if(!fn(c))continue;
          const nRounds=rounds(c);
          for(let j=0;j<nRounds;j++){
            if(choir.length)repeatedHeld=true;
            step(label(slot,k),da,db,x,c.id,slot,j>0);
          }
        }
      };
      switch(k) {
        case 'sovereign':heldSteps(c=>!stone(c)&&c.r===13,0,0,1.5);break;
        case 'empress':heldSteps(c=>!stone(c)&&c.r===12,0,13,1);break;
        case 'blackout':if(held.length&&held.every(c=>!stone(c)&&!(c.s%2)))times(3);break;
        case 'hull':times(1+.3*st.added);break;
        case 'reef':
          effect(32*g.deck.filter(stone).length);
          if(scoring.some(stone))times(2);
          break;
        case 'ballast':effect(2*g.stack.length);break;
        case 'fracture':times(1+.8*st.broken);break;
        case 'siphon':times(1+.35*st.absorbed);break;
        case 'shrine':times(1+.7*st.faces);break;
        case 'cat':times(1+.25*st.lucky);break;
        case 'stride':effect(24*st.straights);break;
        case 'twinpair':effect(0,5*hits(g,2));break;
        case 'quad':if(n>=4)times(4);break;
        case 'duet':if(n>=2)times(2);break;
        case 'habit':effect(0,2*hits(g,h));break;
        case 'tower':times(1+.4*tower(g,h));break;
        case 'humble':effect(0,4*humble);break;
        case 'steady':effect(0,steadyBonus(g));break;
        case 'cadence':if((st.turn+1)%4===0)times(5);break;
        case 'auction':effect(0,g.items.reduce((n,x)=>n+(x===slot?0:resale(g,x)),0));break;
        case 'trade':times(1+.3*st.sold);break;
        case 'reroute':effect(0,4*st.rerolls);break;
        case 'shortcut':times(1+.7*st.skips);break;
        case 'empty':times(1+capacity(g)-g.items.length);break;
        case 'guild':times(1.5**g.items.filter(x=>quality[x]===1).length);break;
        case 'maproom':times(1+.18*g.levels.reduce((a,b)=>a+b-1,0));break;
        case 'ledger':effect(0,5*st.used);break;
        case 'ration':effect(0,Math.max(0,24-st.ration*4));break;
        case 'furnace':effect(0,g.removed*6);break;
        case 'siren':heldSteps(c=>!stone(c)&&c.s===1,0,0,1.45);break;
        case 'dice':times(draw(g,'dice'+g.round)<.5?.75:4);break;
        case 'wreck':times(1+.6*g.broke);break;
        case 'heart':effect(0,stored*4);break;
        case 'drum':effect(0,g.discards*9);break;
        case 'net':effect(g.dumped.length*12);break;
        case 'lantern':heldSteps(c=>!stone(c)&&(c.r===12||c.r===13),55,0,1);break;
        case 'ice':if(hz!=='rust')heldSteps(c=>!!c.foil,0,0,1.6);break;
        case 'surge':if(gain>=2)times(2.5);break;
        case 'geyser':if(stored+gain>=cap(g))times(3);break;
        case 'spindle':effect(0,6*new Set(normal.map(c=>c.s)).size);break;
        case 'prism':if(new Set(normal.map(c=>c.s)).size===4)times(5);break;
        case 'school':if(suits.some((_,s)=>count(c=>c.s===s)>=3))effect(0,24);break;
        case 'reefstone':times(1.65**count(c=>c.r>=7&&c.r<=9));break;
        case 'maps':effect(40*new Set(g.history.map(r=>r.h)).size);break;
        case 'knot':if(g.last!==null&&g.last!==h)times(2.8);break;
        case 'sharkfin':effect(0,Math.min(10,g.trips)*6);break;
        case 'shoal':if(normal.length&&normal.every(c=>c.r<=6))times(3);break;
        case 'chest':times(1+Math.min(8,Math.floor(g.coins/10))*.45);break;
        case 'coinflip':if(g.coins<=4)times(3);break;
        case 'barrel':if(g.plays===1)times(4);break;
        case 'flag':effect(Math.max(0,52-g.deck.length)*12);break;
        case 'glass':if(hz!=='rust')times(1.6**active.filter(c=>c.foil).length);break;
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
        case 'coral':if([5,8,10,11].includes(h))effect(0,0,2.5);break;
        case 'compass':effect(0,0,1+Math.min(4,port(g))*.3+(scoring.length===5?.8:0));break;
        case 'pearl':if(scoring.length<3)effect(0,0,2);break;
        case 'bell':if(g.round===0)effect(0,15);break;
        case 'crown':effect(0,6*count(c=>face(g,c)));break;
        case 'shark':if(n>=3)effect(0,0,3);break;
        case 'albatross':effect(0,12*g.round);break;
        case 'ink':effect(0,3*Math.min(10,Math.floor(g.coins/5)));break;
      }
    }
    const triggered=new Set(steps.map(s=>s.source).filter(Boolean));
    if(repeatedHeld)for(const slot of choir)triggered.add(slot);
    if(has('scale'))triggered.add('scale');
    const chain=triggered.size;
    const crest=g.wave>=3;
    const buildWave=!crest&&(chain>=3||h>=4||gain>=2||g.rig>=2);
    if(chain>=5)step('五件齐鸣',0,0,2);
    if(crest)step('破浪',0,0,g.rig>=1?3:2);
    if(g.rig>=3&&!g.round)step('雷鸣炮',0,0,(hz||g.leg%3===2&&has('harbor'))?2:1.5);
    if(boost)step('乘风',0,0,2);
    if(hasLicense(g,6)&&g.scrolls.length)step('远望台',0,0,1.5**g.scrolls.length);
    if(g.pact)step('风契',0,0,3);
    if(has('scale')){
      // Keep excess on its original side so highly stacked multipliers do not get squared.
      const transfer=(Math.min(a,scaleLimit)-Math.min(b,scaleLimit))/2;
      a-=transfer;b+=transfer;
      steps.push({name:'天平',a,b,source:'scale',add:'平分'});
    }
    if(againstWind&&g.leg>=24&&boost)step('逆风',0,0,.05);
    if(hz==='whale'&&g.round===0)step('白鲸',0,0,.5);
    if(hz==='deep'&&g.throws)step('深渊',0,0,.7);
    if(hz==='tax')step('海关',0,0,1-Math.min(.5,g.coins/100));
    return {h,err,steps,n,triggered:[...triggered],extras,humble,chain,crest,buildWave,sparks:hz==='rust'?[]:active.filter(c=>c.foil===6).map(c=>c.id),a,b,points:Math.floor(a*b+1e-8),gain,scoring:scoring.map(c=>c.id)};
  }
  function earnings(g){
    const pay=[3,4,5][g.leg%3],interest=g.ship===5?0:Math.min(g.items.includes('broker')?12:5,Math.floor(g.coins/5)),spare=g.plays,extra=g.items.includes('coin')?3:0;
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
    // Check the same hand rules used in play, including rocks, wilds and shortcuts.
    for(let mask=1;mask<(1<<g.hand.length);mask++){
      const ids=g.hand.filter((_,i)=>mask&(1<<i));
      if(ids.length<=5&&pattern(ids.map(id=>g.deck[id]),g.items).h!==0)return false;
    }
    return true;
  }
  function discard(g,ids){
    if(discardError(g,ids))return false;
    if(g.hazard==='toll')spend(g,1);
    const cards=ids.map(id=>g.deck[id]);
    if(!g.discards&&g.items.includes('ashes'))g.levels[pattern(cards,g.items).h]++;
    if(g.items.includes('bounty')&&cards.filter(c=>face(g,c)).length>=3)g.coins+=5;
    if(g.items.includes('mail'))g.coins+=3*cards.filter(c=>!stone(c)&&c.r===mailRank(g)).length;
    for(const c of cards)if(c.mark===4)receive(g,'discard'+g.discards+'-'+c.id);
    g.stats.steady=Math.max(0,g.stats.steady-1);
    g.discards++;g.dumped.push(...ids);
    if(!['rain','rust'].includes(g.hazard))charge(g,ids.filter(i=>g.deck[i].foil===5).length);
    if(g.hazard!=='rain'&&g.items.includes('bottle')&&suits.some((_,s)=>ids.filter(id=>!stone(g.deck[id])&&g.deck[id].s===s).length>=3))charge(g,2);
    g.throws--;take(g,ids);if(stranded(g))g.status='lost';return true;
  }
  function play(g,ids,boost=false){
    const p=preview(g,ids,boost);
    if(!p||p.err)return false;
    g.receipt={gold:p.extras.gold,held:0,blue:0,broken:p.extras.broken.length};
    g.score+=p.points;g.record=Math.max(p.points,g.record);
    if(g.items.includes('quill')&&!g.round&&g.levels[p.h]===1)g.levels[p.h]++;
    if(p.n>=3)g.trips++;
    for(const id of p.sparks)g.deck[id].spark=(g.deck[id].spark||0)+1;
    const st=g.stats,e=p.extras;
    st.turn++;st.steady=Math.min(steadyCap,st.steady+1);st.humble=p.humble;st.tower=tower(g,p.h);st.hands[p.h]++;
    if([4,8].includes(p.h))st.straights++;
    if(g.items.includes('ration'))st.ration++;
    st.lucky+=e.lucky;st.broken+=e.broken.length;st.absorbed+=e.absorb.length;
    g.coins+=e.gold;g.pact=false;
    for(const i of e.train)g.deck[i].bonus=(g.deck[i].bonus||0)+6;
    if(!g.round&&ids.length===1&&g.items.includes('press')&&g.deck.length<80){
      duplicate(g,g.deck[ids[0]]);g.stack.push(g.deck.length-1);
    }
    for(const i of e.absorb)if(!e.broken.includes(i))delete g.deck[i].temper;
    g.maxChain=Math.max(g.maxChain,p.chain);
    g.wave=p.crest?0:g.wave+Number(p.buildWave);
    g.plays--;g.round++;g.last=p.h;
    if(boost){g.tide-=3;g.used+=3;}
    charge(g,p.gain);
    take(g,ids);
    for(const i of [...e.broken].sort((a,b)=>b-a))removeCard(g,i);
    if(g.score>=g.goal){
      if(hasLicense(g,5)&&g.scrolls.length===1)g.scrolls.push(g.scrolls[0]);
      if(g.items.includes('cask'))st.age++;
      g.receipt.held=e.goldHeld||0;g.receipt.blue=e.blue;
      g.levels[p.h]+=e.blue;g.coins+=e.goldHeld||0;
      g.win=earnings(g);g.coins+=g.win.sum;
      g.history.push({h:p.h,score:g.score,leg:g.leg,route:g.route,points:p.points,chain:p.chain,crest:p.crest});
      g.maxLeg=g.leg+1;
      g.status=g.leg===23?'victory':'won';
    }else if(!g.plays||stranded(g))g.status='lost';
    return p;
  }
  function lockGear(g,i,key,locked){
    const it=g.stock[i];
    if(g.status!=='store'||!Number.isInteger(i)||it?.type!=='relic'||it.k!==key||
      typeof locked!=='boolean'||!!it.locked===locked||g.items.includes(key))return false;
    if(locked)it.locked=true;
    else delete it.locked;
    return true;
  }
  function stock(g){
    // Three positions on either side of lessons and the optional card offer.
    // Preserve the shuffle's RNG consumption even if a legacy item is locked.
    const reserved=new Map();
    const taken=new Set(g.items);
    g.stock.forEach((it,i)=>{
      if(it?.type!=='relic'||!it.locked||taken.has(it.k))return;
      reserved.set(i<3?i:i-g.stock.length,it);
      taken.add(it.k);
    });
    const ks=shuffle(g,legacy.filter(k=>!g.items.includes(k))).filter(k=>!taken.has(k));
    g.stock=ks.slice(0,3).map(k=>({type:'relic',k,price:relics[k][1]}));
    const h=shuffle(g,hands.slice(0,9).map((_,i)=>i).filter(i=>i!==g.last))[0];
    for(const k of [g.last,h])g.stock.push({type:'lesson',k,price:3});
    let f=1+Math.floor(rnd(g)*3);
    if(g.deck.some(c=>!c.foil))g.stock.push({type:'foil',k:f,price:f+2});
    const pool=Object.keys(arsenal).filter(k=>!taken.has(k));
    const picks=[];
    for(let i=0;i<2;i++){
      const k=choose(g,'gear'+g.refresh+'-'+i,pool.filter(x=>!picks.includes(x)));
      picks.push(k);
      g.stock.push({type:'relic',k,price:relics[k][1]});
    }
    const spPool=Object.keys(specials).filter(k=>!taken.has(k));
    const spPicks=[];
    const spSlots=g.leg<2?2:3;
    for(let i=0;i<spSlots;i++){
      const k=choose(g,i?'special'+g.refresh+'-'+i:'special'+g.refresh,spPool.filter(x=>!spPicks.includes(x)));
      spPicks.push(k);
      const item={type:'relic',k,price:relics[k][1]};
      if(!i)g.stock.push(item);else g.stock[3-i]=item;
    }
    for(const item of g.stock)if(item.type!=='lesson')item.price=price(g,item.price);
    for(const [i,it] of reserved)g.stock[i<0?g.stock.length+i:i]=it;
  }
  function store(g){
    if(!['won','victory'].includes(g.status))return false;
    g.status='store';stock(g);return true;
  }
  function reroll(g){
    if(g.status!=='store'||g.coins<refreshCost(g)||g.stock.filter(it=>it?.locked).length===6)return false;
    spend(g,refreshCost(g));g.refresh++;g.stats.rerolls=(g.stats.rerolls||0)+1;stock(g);return true;
  }
  function buy(g,i,cardID){
    const it=g.stock[i];
    if(g.status!=='store'||!it||it.price>g.coins)return false;
    const {k,type}=it;
    if(type==='relic'){
      if(g.items.length>=capacity(g)||g.items.includes(k))return false;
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
    g.coins+=resale(g,g.items[i]);g.stats.sold++;
    unequip(g,i);return true;
  }
  function unequip(g,i){
    delete g.finish[g.items[i]];
    if(g.items[i]==='cask')g.stats.age=0;
    if(g.items[i]==='ration')g.stats.ration=0;
    g.items.splice(i,1);charge(g,0);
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
  // Older saves have only the total repairs. Start tracking dyes at the first successful dye.
  function yardCost(g,op){
    if(!Object.hasOwn(costs,op)||(op==='dye'&&g.dyes))return null;
    return costs[op];
  }
  function yard(g,op,id,value){
    const fee=yardCost(g,op);
    if(g.status!=='store'||fee===null||g.repairs>=repairs(g)||g.coins<fee)return false;
    const c=g.deck[id],size=g.deck.length;
    if(!Number.isInteger(id)||!c)return false;
    const range=(lo,hi)=>Number.isInteger(value)&&value>=lo&&value<=hi;
    switch(op){
      case 'remove':
        if(size<=24)return false;
        removeCard(g,id);
        break;
      case 'copy':
        if(size>=80)return false;
        duplicate(g,c);break;
      case 'rank':
        if(!range(2,14)||c.r===value)return false;
        c.r=value;break;
      case 'dye':
        if(!range(0,3)||c.s===value)return false;
        c.s=value;g.dyes=1;break;
      case 'enchant':
        if(!range(1,foils.length-1)||c.foil===value)return false;
        delete c.spark;c.foil=value;break;
      case 'mark':
      case 'temper':
        if(!range(0,(op==='mark'?marks:tempers).length-1)||(c[op]||0)===value)return false;
        c[op]=value;break;
      case 'rescue':
        if(size>=80||id>2)return false;
        duplicate(g,rescue(g)[id]);break;
    }
    g.repairs++;g.edits++;reconcile(g);spend(g,fee);return true;
  }
  function rare(g,label){
    return choose(g,label,curated.filter(k=>!g.items.includes(k)));
  }
  function gifts(g){
    const picks=[rare(g,'cache')];
    const aPool=Object.keys(arsenal).filter(k=>!g.items.includes(k)&&!picks.includes(k));
    picks.push(choose(g,'cache1',aPool));
    const sPool=Object.keys(specials).filter(k=>!g.items.includes(k)&&!picks.includes(k));
    picks.push(choose(g,'cache2',sPool));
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
    if(type==='scroll'){
      if(g.scrollBought||g.scrolls.length>=2||g.coins<3||!scrolls[index])return false;
      g.scrolls.push(index);g.scrollBought=true;spend(g,3);return true;
    }
    if(type==='lesson'){
      if(!hands[index]||g.pack||g.coins<4)return false;
      g.levels[index]++;g.pack=true;spend(g,4);return true;
    }
    if(g.items.length>=capacity(g))return false;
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
      if(g.items[value]==='cask')g.stats.age=0;
      if(g.items[value]==='ration')g.stats.ration=0;
      if(g.finish)delete g.finish[g.items[value]];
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
      if(hasLicense(g,4)){g.levels[g.last]++;receive(g,'skip');}
      g.leg++;g.stats.skips++;charge(g,4);g.coins+=4;
    }
    g.route=route;g.leg++;deal(g);return true;
  }
  function navigate(g){
    if(g.status!=='play'||g.tide<2)return false;
    g.tide-=2;g.used+=2;g.throws++;return true;
  }
  return {steadyBonus,licenses,license,capacity,repairs,refreshCost,lockGear,polish,builds,specials,canUse,scrolls,useScroll,marks,tempers,mailRank,resale,resolve,qualities,quality,curated,support,rigging,refitShip,arsenal,ships,modes,storms,stormRule,events,eventId,encounter,costs,cap,price,gifts,supply,target,upgrade,rescue,yardCost,yard,suits,suitsCN,rank,fmt,hands,targets,ports,hazards,relics,foils,start,port,base,pattern,preview,earnings,play,discard,discardError,store,reroll,buy,sell,shift,next,navigate};
})();
if(typeof module!=='undefined')module.exports=Fleet;
