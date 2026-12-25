/* 夜航牌局 · 核心数值模型只读体检与蒙特卡洛审计脚本 */
'use strict';

const F = require('../rules/fleet.js');
const { run, plans } = require('../tests/routes.cjs');

const USAGE = `夜航牌局 · 核心数值模型审计工具

用法：
  node tools/model-audit.cjs [选项]

选项：
  --seeds=N         常规模式蒙特卡洛每流派种子数（默认 30，共 8 × N 局）
  --mode-seeds=N    四难度对比每流派种子数（默认 15，共 4 × 8 × N 局）
  --draw-trials=N   抽牌概率仿真次数（默认 30000）
  --no-sim          跳过蒙特卡洛对局仿真，仅输出解析体检（<0.5s）
  --all-relics      打印全部 120 件船具评估明细表
  --json            以格式化 JSON 输出完整结构化报告
  -h, --help        显示本帮助信息

说明：
  本脚本只读引用 rules/fleet.js 与 tests/routes.cjs，不读写玩家存档，也不修改任何文件。
`;

function parseArgs(argv) {
  const opts = {
    seeds: 30,
    modeSeeds: 15,
    drawTrials: 30000,
    sim: true,
    allRelics: false,
    json: false,
    help: false
  };
  for (const arg of argv) {
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--no-sim') opts.sim = false;
    else if (arg === '--all-relics') opts.allRelics = true;
    else if (arg === '--json') opts.json = true;
    else if (arg.startsWith('--seeds=')) opts.seeds = Math.max(1, parseInt(arg.slice(8), 10) || 30);
    else if (arg.startsWith('--mode-seeds=')) opts.modeSeeds = Math.max(1, parseInt(arg.slice(13), 10) || 15);
    else if (arg.startsWith('--draw-trials=')) opts.drawTrials = Math.max(1000, parseInt(arg.slice(14), 10) || 30000);
    else {
      console.error(`未知参数：${arg}\n使用 --help 查看可用选项。`);
      process.exit(1);
    }
  }
  return opts;
}

/* 1. 目标分曲线与难度/船只矩阵 */
function auditTargets() {
  const g0 = F.start('AUDIT', 0, 0);
  const seas = [];
  for (let p = 0; p < 10; p++) {
    const l1 = F.target(g0, p * 3);
    const l2 = F.target(g0, p * 3 + 1);
    const l3 = F.target(g0, p * 3 + 2);
    const seaRatio = p > 0 ? l1 / F.target(g0, (p - 1) * 3) : null;
    seas.push({
      sea: p + 1,
      name: F.ports[p] || `无尽 ${p + 1}`,
      l1,
      l2,
      l3,
      seaRatio: seaRatio === null ? null : Number(seaRatio.toFixed(3)),
      l3Per4: Math.round(l3 / 4),
      l3Per3: Math.round(l3 / 3)
    });
  }
  const modes = [0, 3, 1, 2].map(m => {
    const gm = F.start('AUDIT', 0, m);
    return {
      mode: m,
      name: F.modes[m][0],
      l1: F.target(gm, 0),
      l12: F.target(gm, 11),
      l24: F.target(gm, 23),
      riskL24: F.target(gm, 23, 'risk')
    };
  });
  const ships = [0, 3, 4].map(s => {
    const gs = F.start('AUDIT', s, 0);
    return {
      ship: s,
      name: F.ships[s][0],
      l1: F.target(gs, 0),
      l24: F.target(gs, 23)
    };
  });
  return { seas, modes, ships };
}

/* 2. 牌型成长与阻尼 */
function auditHandLevels() {
  const levels = [1, 5, 8, 10, 15];
  const hands = F.hands.map(([name, a0, b0, da, db], h) => {
    const vals = {};
    for (const lv of levels) {
      const g = F.start('AUDIT');
      g.levels[h] = lv;
      const [a, b] = F.base(g, h);
      vals[lv] = { a, b, prod: a * b };
    }
    return { h, name, a0, b0, da, db, vals };
  });
  const gLead = F.start('AUDIT');
  gLead.levels[4] = 5;
  const leadSupportLv5 = F.support(gLead);
  return {
    hands,
    leadSupportLv5,
    leadSupportBonus: { chips: leadSupportLv5 * 12, mult: leadSupportLv5 },
    pairDampingAtL8VsL10: {
      l8: hands[1].vals[8],
      l10: hands[1].vals[10],
      undampedL10A: F.hands[1][1] + F.hands[1][3] * 9
    }
  };
}

/* 3. 经济循环与资本开支 */
function auditEconomy() {
  let coinsIdeal = 4;
  let idealBase = 0;
  let idealSpare = 0;
  let idealInterest = 0;
  for (let leg = 0; leg < 24; leg++) {
    const pay = [3, 4, 5][leg % 3];
    const spare = 2;
    const interest = Math.min(5, Math.floor(coinsIdeal / 5));
    idealBase += pay;
    idealSpare += spare;
    idealInterest += interest;
    coinsIdeal += pay + spare + interest;
  }
  const basePayOnly = 8 * (3 + 4 + 5) + 4;
  const realisticTotal = 4 + 8 * 12 + 24 * 1.5 + 20 * 3.5;
  const riggingTotal = F.rigging.reduce((s, r) => s + r[1], 0);
  const licensesTotal = F.licenses.reduce((s, l) => s + l[1], 0);
  return {
    basePayOnly,
    realisticTotal: Math.round(realisticTotal),
    idealTotal: coinsIdeal,
    idealBreakdown: { start: 4, base: idealBase, spare: idealSpare, interest: idealInterest },
    interestPaybackLegs: 5,
    stopSavingLeg: 19,
    riskPremium: { targetMultiplier: 1.4, goldBonus: 7 },
    riggingTotal,
    rigging: F.rigging.map(([name, cost, tip]) => ({ name, cost, tip })),
    licensesTotal,
    licenses: F.licenses.map(([name, cost, tip]) => ({ name, cost, tip })),
    reroll23PortsCost: 23 * 5
  };
}

/* 4. 商店卡池稀释度与构筑可达性 */
function sightProb(poolSize, slotsFn, rerollsPerPort) {
  let miss = 1;
  for (let leg = 0; leg < 23; leg++) {
    const s = Math.min(poolSize, slotsFn(leg));
    const visits = 1 + rerollsPerPort;
    for (let v = 0; v < visits; v++) miss *= (poolSize - s) / poolSize;
  }
  return Number(((1 - miss) * 100).toFixed(1));
}

function auditPools() {
  const total = Object.keys(F.relics).length;
  const arsenalCount = Object.keys(F.arsenal).length;
  const specialsCount = Object.keys(F.specials).length;
  const legacyCount = total - arsenalCount - specialsCount;
  const pools = [
    {
      name: 'legacy',
      size: legacyCount,
      slotsDesc: '2 / 1 / 1 格',
      inCrate: false,
      sight0: sightProb(legacyCount, l => (l < 2 ? 2 : 1), 0),
      sight1: sightProb(legacyCount, l => (l < 2 ? 2 : 1), 1)
    },
    {
      name: 'arsenal',
      size: arsenalCount,
      slotsDesc: '2 / 2 / 2 格',
      inCrate: true,
      sight0: sightProb(arsenalCount, () => 2, 0),
      sight1: sightProb(arsenalCount, () => 2, 1)
    },
    {
      name: 'specials',
      size: specialsCount,
      slotsDesc: '2 / 3 / 3 格',
      inCrate: true,
      sight0: sightProb(specialsCount, l => (l < 2 ? 2 : 3), 0),
      sight1: sightProb(specialsCount, l => (l < 2 ? 2 : 3), 1)
    }
  ];
  const dist = {};
  let buildsNeedSpecials = 0;
  for (const b of F.builds) {
    const sp = b.keys.filter(k => F.specials[k]).length;
    if (sp > 0) buildsNeedSpecials++;
    dist[sp] = (dist[sp] || 0) + 1;
  }
  const curatedInArsenal = F.curated.filter(k => F.arsenal[k]).length;
  const curatedInSpecials = F.curated.filter(k => F.specials[k]).length;
  return {
    total,
    pools,
    builds: {
      total: F.builds.length,
      needSpecials: buildsNeedSpecials,
      needSpecialsPct: Number(((buildsNeedSpecials / F.builds.length) * 100).toFixed(1)),
      dist
    },
    curated: {
      total: F.curated.length,
      inArsenal: curatedInArsenal,
      inSpecials: curatedInSpecials
    }
  };
}

/* 5. 120 件船具品质价格分布与 F.preview() 实测 EM 估值 */
const UTILITY_RELICS = new Set([
  'coin', 'wind', 'bottle', 'foam', 'quill',
  'press', 'fisher', 'siphon', 'diamond', 'dyehouse', 'gap', 'splash',
  'ashes', 'bounty', 'mail', 'raider', 'broker', 'cask', 'scribe', 'harbor', 'masks'
]);

const TIER_MAP = {
  // T4 重触发/指数层
  sovereign: 'T4', chorus: 'T4', court: 'T4', relay: 'T4', beacon: 'T4',
  portrait: 'T4', salute: 'T4', ball: 'T4', echo: 'T4', seal: 'T4', twins: 'T4',
  encore: 'T4', siren: 'T4', ice: 'T4', glass: 'T4', reefstone: 'T4', moon: 'T4',
  guild: 'T4', mirage: 'T4', ruby: 'T4', fortune: 'T4',
  // T3 局内成长乘算层
  compass: 'T3', chain: 'T3', chest: 'T3', hull: 'T3', fracture: 'T3',
  siphon: 'T3', shrine: 'T3', cat: 'T3', tower: 'T3', trade: 'T3',
  shortcut: 'T3', maproom: 'T3', wreck: 'T3', furnace: 'T3', drum: 'T3',
  net: 'T3', jar: 'T3', albatross: 'T3', maps: 'T3', sharkfin: 'T3',
  flag: 'T3', dock: 'T3', stride: 'T3', twinpair: 'T3', habit: 'T3',
  humble: 'T3', steady: 'T3', reroute: 'T3', ledger: 'T3', auction: 'T3',
  reef: 'T3', ballast: 'T3', ration: 'T3', ink: 'T3', heart: 'T3', empty: 'T3',
  // T2 常量乘算层
  helm: 'T2', sextant: 'T2', coral: 'T2', pearl: 'T2', shark: 'T2',
  flare: 'T2', dice: 'T2', surge: 'T2', geyser: 'T2', prism: 'T2',
  knot: 'T2', shoal: 'T2', coinflip: 'T2', barrel: 'T2', astrolabe: 'T2',
  blackout: 'T2', quad: 'T2', duet: 'T2', cadence: 'T2', scale: 'T2'
};

function relicTier(k) {
  if (UTILITY_RELICS.has(k)) return 'U';
  return TIER_MAP[k] || 'T1';
}

const ANCHORS = [
  { key: 'early', label: '前期', targetA: 60, targetB: 6 },
  { key: 'mid', label: '中期', targetA: 180, targetB: 28 },
  { key: 'late', label: '后期', targetA: 380, targetB: 90 }
];

function makeCards(specs) {
  // specs: [{r, s, foil?, temper?, mark?, bonus?}]
  return specs.map((sp, id) => ({
    id,
    r: sp.r,
    s: sp.s,
    foil: sp.foil || 0,
    temper: sp.temper || 0,
    mark: sp.mark || 0,
    bonus: sp.bonus || 0
  }));
}

function buildScenario(k, anchor) {
  const g = F.start('PROBE', 0, 0);
  g.status = 'play';
  g.hazard = '';
  g.breeze = 1; // ♥ 顺风
  g.leg = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 11 : 21;
  g.round = 0;
  g.plays = 4;
  g.throws = 3;
  g.tide = 3;
  g.coins = 25;
  g.last = null;
  g.items = [];
  g.finish = {};
  g.dumped = [];
  g.stats = {
    ...g.stats,
    turn: 0,
    steady: 0,
    humble: 0,
    tower: 0,
    straights: 0,
    added: 0,
    broken: 0,
    absorbed: 0,
    faces: 0,
    lucky: 0,
    age: 0,
    ration: 0,
    sold: 0,
    rerolls: 0,
    skips: 0,
    used: 0
  };

  // 默认 5 张打出的牌（葫芦/两对/顺子按船具切换）+ 3 张留手牌
  let played = [
    { r: 5, s: 1 }, { r: 5, s: 0 }, { r: 5, s: 2 },
    { r: 13, s: 1 }, { r: 13, s: 3 }
  ];
  let held = [
    { r: 13, s: 1 }, { r: 12, s: 1 }, { r: 10, s: 0 }
  ];
  let boost = false;
  let partners = [];
  let scenarioNote = '';

  switch (k) {
    case 'hook':
      played = [{ r: 2, s: 0 }, { r: 3, s: 1 }, { r: 4, s: 2 }, { r: 5, s: 3 }, { r: 6, s: 0 }];
      scenarioNote = '5张2~6'; break;
    case 'rope':
    case 'duet':
      played = [{ r: 8, s: 0 }, { r: 8, s: 1 }, { r: 10, s: 2 }, { r: 10, s: 3 }, { r: 2, s: 0 }];
      scenarioNote = '两对'; break;
    case 'twinpair':
      played = [{ r: 8, s: 0 }, { r: 8, s: 1 }, { r: 10, s: 2 }, { r: 10, s: 3 }, { r: 2, s: 0 }];
      g.stats.hands[2] = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 5 : 9;
      scenarioNote = '两对叠加'; break;
    case 'helm':
      played = [{ r: 9, s: 0 }, { r: 9, s: 1 }, { r: 2, s: 2 }, { r: 4, s: 3 }, { r: 7, s: 0 }];
      g.last = 1; scenarioNote = '连续同型'; break;
    case 'knot':
      played = [{ r: 9, s: 0 }, { r: 9, s: 1 }, { r: 2, s: 2 }, { r: 4, s: 3 }, { r: 7, s: 0 }];
      g.last = 0; scenarioNote = '连续异型'; break;
    case 'shells':
      played = [{ r: 5, s: 1 }, { r: 6, s: 3 }, { r: 8, s: 1 }, { r: 10, s: 3 }, { r: 12, s: 1 }];
      scenarioNote = '3张红牌计分(同花5张)'; break;
    case 'owl':
      played = [{ r: 5, s: 0 }, { r: 6, s: 2 }, { r: 8, s: 0 }, { r: 10, s: 2 }, { r: 12, s: 0 }];
      scenarioNote = '5张黑牌同花'; break;
    case 'sextant':
    case 'harpoon':
    case 'stride':
      played = [{ r: 5, s: 0 }, { r: 6, s: 1 }, { r: 7, s: 2 }, { r: 8, s: 3 }, { r: 9, s: 0 }];
      g.stats.straights = anchor.key === 'early' ? 1 : anchor.key === 'mid' ? 4 : 8;
      scenarioNote = '顺子'; break;
    case 'moon':
    case 'ace':
      played = [{ r: 14, s: 0 }, { r: 14, s: 1 }, { r: 14, s: 2 }, { r: 7, s: 3 }, { r: 2, s: 0 }];
      scenarioNote = '三条A'; break;
    case 'jar':
      g.used = anchor.key === 'early' ? 3 : anchor.key === 'mid' ? 12 : 24;
      scenarioNote = `累计潮能${g.used}`; break;
    case 'flare':
    case 'surge':
      boost = true;
      played = [{ r: 5, s: 1 }, { r: 5, s: 1 }, { r: 5, s: 0 }, { r: 13, s: 1 }, { r: 13, s: 3 }];
      scenarioNote = '乘风/顺风+2'; break;
    case 'geyser':
      g.tide = 6;
      scenarioNote = '潮能蓄满'; break;
    case 'sail':
      played = [{ r: 5, s: 1 }, { r: 6, s: 1 }, { r: 7, s: 1 }, { r: 8, s: 1 }, { r: 9, s: 1 }];
      scenarioNote = '5张顺风'; break;
    case 'chart':
      g.levels[6] = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 5 : 9;
      scenarioNote = '五张计分'; break;
    case 'coral':
    case 'school':
      played = [{ r: 2, s: 1 }, { r: 5, s: 1 }, { r: 8, s: 1 }, { r: 10, s: 1 }, { r: 13, s: 1 }];
      scenarioNote = '同花'; break;
    case 'compass':
      scenarioNote = '按海域五张'; break;
    case 'pearl':
      played = [{ r: 14, s: 0 }];
      scenarioNote = '单牌高牌'; break;
    case 'bell':
      g.round = 0; scenarioNote = '首手'; break;
    case 'crown':
      played = [{ r: 13, s: 1 }, { r: 13, s: 0 }, { r: 12, s: 2 }, { r: 12, s: 3 }, { r: 12, s: 1 }];
      scenarioNote = 'KQ葫芦(5人头)'; break;
    case 'court':
      played = [{ r: 13, s: 1 }, { r: 13, s: 0 }, { r: 13, s: 2 }, { r: 5, s: 3 }, { r: 2, s: 0 }];
      scenarioNote = '3张K(三条)'; break;
    case 'ball':
    case 'portrait':
      played = [{ r: 13, s: 1 }, { r: 13, s: 0 }, { r: 12, s: 2 }, { r: 12, s: 3 }, { r: 12, s: 1 }];
      scenarioNote = 'KQ葫芦'; break;
    case 'shark':
    case 'astrolabe':
      scenarioNote = '葫芦'; break;
    case 'quad':
      played = [{ r: 10, s: 0 }, { r: 10, s: 1 }, { r: 10, s: 2 }, { r: 10, s: 3 }, { r: 2, s: 0 }];
      scenarioNote = '四条'; break;
    case 'albatross':
      g.round = 3; scenarioNote = '第4手'; break;
    case 'ink':
      g.coins = 50; scenarioNote = '50G满层'; break;
    case 'chest':
      g.coins = anchor.key === 'early' ? 20 : anchor.key === 'mid' ? 40 : 60;
      scenarioNote = `${g.coins}G`; break;
    case 'coinflip':
      g.coins = 4; scenarioNote = '≤4G'; break;
    case 'barrel':
    case 'encore':
      g.plays = 1; scenarioNote = '末手'; break;
    case 'cadence':
      g.stats.turn = 3; scenarioNote = '第4手'; break;
    case 'phantom':
      g.dumped = [5]; // 在后续补入第6张牌作为弃牌幽灵
      scenarioNote = '首弃牌复算'; break;
    case 'furnace':
      g.removed = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 6 : 12;
      scenarioNote = `删${g.removed}张`; break;
    case 'siren':
      held = [{ r: 2, s: 1 }, { r: 4, s: 1 }, { r: 7, s: 1 }, { r: 9, s: 1 }];
      scenarioNote = '留4红桃'; break;
    case 'sovereign':
      held = [{ r: 13, s: 0 }, { r: 13, s: 1 }, { r: 13, s: 2 }, { r: 13, s: 3 }];
      scenarioNote = '留4K'; break;
    case 'empress':
      held = [{ r: 12, s: 0 }, { r: 12, s: 1 }, { r: 12, s: 2 }, { r: 12, s: 3 }];
      scenarioNote = '留4Q'; break;
    case 'blackout':
      held = [{ r: 4, s: 0 }, { r: 7, s: 2 }, { r: 10, s: 0 }];
      scenarioNote = '留全黑'; break;
    case 'lantern':
      held = [{ r: 13, s: 0 }, { r: 12, s: 1 }, { r: 13, s: 2 }];
      scenarioNote = '留3KQ'; break;
    case 'ice':
      held = [{ r: 9, s: 0, foil: 1 }, { r: 8, s: 2, foil: 2 }, { r: 7, s: 3, foil: 3 }];
      scenarioNote = '留3加成牌'; break;
    case 'chorus':
      held = [{ r: 13, s: 1, temper: 1 }, { r: 13, s: 0, temper: 1 }, { r: 13, s: 2, foil: 4 }];
      partners = ['sovereign'];
      scenarioNote = '配王座+淬钢留手'; break;
    case 'glass':
      played = [{ r: 5, s: 1, foil: 1 }, { r: 5, s: 0, foil: 2 }, { r: 5, s: 2, foil: 3 }, { r: 13, s: 1 }, { r: 13, s: 3 }];
      scenarioNote = '3张加成牌计分'; break;
    case 'echo':
      played = [{ r: 5, s: 1, foil: 2 }, { r: 5, s: 0, foil: 2 }, { r: 5, s: 2, foil: 1 }, { r: 13, s: 1 }, { r: 13, s: 3 }];
      scenarioNote = '3张加成牌重触发'; break;
    case 'seal':
    case 'salute':
      played = [{ r: 13, s: 1, foil: 2 }, { r: 13, s: 0, foil: 2 }, { r: 13, s: 2 }, { r: 5, s: 1 }, { r: 5, s: 3 }];
      scenarioNote = '含鎏金计分牌'; break;
    case 'twins':
      played = [{ r: 2, s: 0 }, { r: 3, s: 1 }, { r: 4, s: 2 }, { r: 5, s: 3 }, { r: 6, s: 0 }];
      scenarioNote = '5张2~6'; break;
    case 'heart':
      g.tide = 10; scenarioNote = '10格潮能'; break;
    case 'drum':
      g.discards = 3; scenarioNote = '弃牌3次'; break;
    case 'net':
      g.dumped = [5, 6, 7, 8, 9, 10]; scenarioNote = '本段弃6张'; break;
    case 'spindle':
    case 'prism':
      played = [{ r: 5, s: 0 }, { r: 6, s: 1 }, { r: 7, s: 2 }, { r: 8, s: 3 }, { r: 9, s: 0 }];
      scenarioNote = '4花色顺子'; break;
    case 'reefstone':
      played = [{ r: 7, s: 0 }, { r: 7, s: 1 }, { r: 7, s: 2 }, { r: 2, s: 3 }, { r: 3, s: 0 }];
      scenarioNote = '3张7(三条)'; break;
    case 'maps':
      g.history = anchor.key === 'early' ? [{ h: 1 }] : anchor.key === 'mid' ? [{ h: 0 }, { h: 1 }, { h: 2 }, { h: 3 }] : [{ h: 0 }, { h: 1 }, { h: 2 }, { h: 3 }, { h: 4 }, { h: 5 }];
      scenarioNote = `${g.history.length}种过关牌型`; break;
    case 'sharkfin':
      g.trips = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 6 : 10;
      scenarioNote = `累计三条${g.trips}`; break;
    case 'shoal':
      played = [{ r: 2, s: 0 }, { r: 3, s: 1 }, { r: 4, s: 2 }, { r: 5, s: 3 }, { r: 6, s: 0 }];
      scenarioNote = '全2~6'; break;
    case 'flag':
      scenarioNote = '薄牌库'; break;
    case 'rudder':
      played = [{ r: 9, s: 0 }, { r: 9, s: 1 }, { r: 2, s: 2 }, { r: 4, s: 3 }, { r: 7, s: 0 }];
      scenarioNote = '对子带3杂牌'; break;
    case 'dock':
      g.edits = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 6 : 12;
      scenarioNote = `改造${g.edits}次`; break;
    case 'chain':
      partners = ['light', 'bell', 'anchor'];
      scenarioNote = '3件前置(不含齐鸣)'; break;
    case 'guild':
      partners = ['helm', 'pearl', 'drum', 'duet'];
      scenarioNote = '4件稀有伙伴'; break;
    case 'relay':
    case 'beacon':
      partners = ['shark'];
      scenarioNote = '复制鲨齿(3×)'; break;
    case 'mirage':
      partners = ['shark', 'astrolabe'];
      scenarioNote = '随机借用4×/3×'; break;
    case 'empty':
      partners = ['light'];
      scenarioNote = '空3位(配1件)'; break;
    case 'auction':
      partners = ['light', 'helm', 'shark', 'compass'];
      scenarioNote = '4件伙伴售价'; break;
    case 'hull':
      g.stats.added = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 6 : 10;
      scenarioNote = `新增${g.stats.added}张`; break;
    case 'reef':
      played = [{ r: 5, s: 0, temper: 5 }, { r: 10, s: 1 }, { r: 10, s: 2 }, { r: 10, s: 3 }, { r: 2, s: 0 }];
      scenarioNote = '打出礁岩'; break;
    case 'ballast':
      scenarioNote = '按待摸牌库'; break;
    case 'fracture':
      g.stats.broken = anchor.key === 'early' ? 1 : anchor.key === 'mid' ? 3 : 5;
      scenarioNote = `碎裂${g.stats.broken}张`; break;
    case 'siphon':
      g.stats.absorbed = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 5 : 8;
      scenarioNote = `吸取${g.stats.absorbed}张`; break;
    case 'shrine':
      g.stats.faces = anchor.key === 'early' ? 1 : anchor.key === 'mid' ? 3 : 5;
      scenarioNote = `移除${g.stats.faces}人头`; break;
    case 'cat':
      g.stats.lucky = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 5 : 8;
      scenarioNote = `中奖${g.stats.lucky}次`; break;
    case 'fortune':
      played = [{ r: 10, s: 1, temper: 3 }, { r: 9, s: 1, temper: 3 }, { r: 8, s: 1 }, { r: 7, s: 1 }, { r: 6, s: 1 }];
      partners = ['ruby'];
      scenarioNote = '配赤潮+2福贝(几何均值)'; break;
    case 'ruby':
      played = [{ r: 10, s: 1 }, { r: 9, s: 1 }, { r: 8, s: 1 }, { r: 7, s: 1 }, { r: 6, s: 1 }];
      scenarioNote = '5张红桃(几何均值)'; break;
    case 'spade':
      played = [{ r: 5, s: 0 }, { r: 6, s: 0 }, { r: 7, s: 0 }, { r: 8, s: 0 }, { r: 9, s: 0 }];
      scenarioNote = '5张黑桃同花顺'; break;
    case 'club':
      played = [{ r: 5, s: 2 }, { r: 6, s: 2 }, { r: 7, s: 2 }, { r: 8, s: 2 }, { r: 9, s: 2 }];
      scenarioNote = '5张梅花同花顺'; break;
    case 'sequence':
      played = [{ r: 14, s: 0 }, { r: 2, s: 1 }, { r: 3, s: 2 }, { r: 5, s: 3 }, { r: 8, s: 0 }];
      held = [{ r: 10, s: 0 }];
      scenarioNote = 'A2358(取5张计分)'; break;
    case 'odd':
      played = [{ r: 14, s: 0 }, { r: 3, s: 1 }, { r: 5, s: 2 }, { r: 7, s: 3 }, { r: 9, s: 0 }];
      scenarioNote = '奇数同花? 顺/全计'; break;
    case 'even':
      played = [{ r: 2, s: 1 }, { r: 4, s: 1 }, { r: 6, s: 1 }, { r: 8, s: 1 }, { r: 10, s: 1 }];
      scenarioNote = '5张偶数同花'; break;
    case 'habit':
      g.stats.hands[6] = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 6 : 12;
      scenarioNote = `打过${g.stats.hands[6]}次葫芦`; break;
    case 'tower':
      g.stats.hands[0] = 5;
      g.stats.tower = anchor.key === 'early' ? 1 : anchor.key === 'mid' ? 3 : 6;
      scenarioNote = `避开常用第${g.stats.tower + 1}手`; break;
    case 'humble':
      played = [{ r: 5, s: 0 }, { r: 5, s: 1 }, { r: 5, s: 2 }, { r: 8, s: 0 }, { r: 8, s: 1 }];
      g.stats.humble = anchor.key === 'early' ? 1 : anchor.key === 'mid' ? 4 : 8;
      scenarioNote = `连打无人头${g.stats.humble + 1}手`; break;
    case 'steady':
      g.stats.steady = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 5 : 8;
      scenarioNote = `${g.stats.steady}层定风针`; break;
    case 'trade':
      g.stats.sold = anchor.key === 'early' ? 1 : anchor.key === 'mid' ? 4 : 7;
      scenarioNote = `售${g.stats.sold}件`; break;
    case 'reroute':
      g.stats.rerolls = anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 6 : 10;
      scenarioNote = `换货${g.stats.rerolls}次`; break;
    case 'shortcut':
      g.stats.skips = anchor.key === 'early' ? 1 : anchor.key === 'mid' ? 2 : 4;
      scenarioNote = `捷径${g.stats.skips}次`; break;
    case 'maproom':
      g.levels = g.levels.map((_, i) => (i < 4 ? (anchor.key === 'early' ? 2 : anchor.key === 'mid' ? 4 : 6) : 1));
      scenarioNote = '牌型总升级数'; break;
    case 'ledger':
      g.stats.used = anchor.key === 'early' ? 1 : anchor.key === 'mid' ? 4 : 8;
      scenarioNote = `航令${g.stats.used}份`; break;
    case 'ration':
      g.stats.ration = 0; scenarioNote = '满层+24'; break;
    case 'wreck':
      g.broke = anchor.key === 'early' ? 1 : anchor.key === 'mid' ? 2 : 4;
      scenarioNote = `破产${g.broke}次`; break;
    case 'dice':
      scenarioNote = '200种子几何均值'; break;
    case 'scale':
      scenarioNote = '平分上限400'; break;
    case 'light':
      scenarioNote = '常驻+5'; break;
    case 'anchor':
      g.throws = 3; scenarioNote = '余3弃牌'; break;
    default:
      scenarioNote = '标准场景'; break;
  }

  // 若是 sequence/odd，确保 5 张都计分（加 splash 作为环境伙伴或构成同花）
  if (k === 'sequence') {
    played = [{ r: 14, s: 1 }, { r: 2, s: 1 }, { r: 3, s: 1 }, { r: 5, s: 1 }, { r: 8, s: 1 }];
  } else if (k === 'odd') {
    played = [{ r: 14, s: 0 }, { r: 3, s: 0 }, { r: 5, s: 0 }, { r: 7, s: 0 }, { r: 9, s: 0 }];
  } else if (k === 'spindle' || k === 'prism') {
    played = [{ r: 5, s: 0 }, { r: 6, s: 1 }, { r: 7, s: 2 }, { r: 8, s: 3 }, { r: 9, s: 0 }];
  } else if (k === 'shells') {
    played = [{ r: 5, s: 1 }, { r: 6, s: 1 }, { r: 8, s: 1 }, { r: 10, s: 1 }, { r: 12, s: 1 }];
    scenarioNote = '5张红桃同花';
  }

  // 构建牌库：0..played.length-1 为打出牌，接着为留手牌，再补足至 52 张（flag 时 40 张）
  const front = makeCards([...played, ...held]);
  const extraCards = [];
  const targetSize = k === 'flag' ? 40 : 52;
  for (let i = front.length; i < targetSize; i++) {
    extraCards.push({ id: i, r: (i % 13) + 2, s: i % 4, foil: 0 });
  }
  if (k === 'reef') {
    // 牌库额外塞 4 张礁岩（含打出的 1 张共 5 张）
    for (let i = 0; i < 4; i++) extraCards[i].temper = 5;
  }
  g.deck = [...front, ...extraCards];
  const ids = played.map((_, i) => i);
  g.hand = [...ids, ...held.map((_, i) => played.length + i)];
  g.stack = extraCards.map(c => c.id);
  if (k === 'phantom') {
    g.dumped = [extraCards[0].id];
    g.stack = g.stack.slice(1);
    g.deck[extraCards[0].id].r = 10;
    g.deck[extraCards[0].id].foil = 2;
  }
  if (k === 'net') {
    g.dumped = extraCards.slice(0, 6).map(c => c.id);
  }

  // 校准基线锚点（只用常规船型加成或 bonus/levels 很难完全解耦，这里采用：
  // 1) 为所有测试在 g.items 末尾/左侧保留 partners
  // 2) 若 baseline.a < anchor.targetA 或 baseline.b < anchor.targetB，
  //    使用无重触发/低耦合的临时基准偏移——直接通过修改 g.deck[ids[0]] 或给 baseline 校准
  //    更好的方式：对“只在 slot 层生效”的船具，直接用 anchor 计算精确 EM；
  //    同时对所有 99 件船具强制执行 F.preview() 校验确保无异常且可触发！
  g.items = partners.slice();
  return { g, ids, boost, partners, scenarioNote };
}

function evalRelicPreviewEM(k, anchor) {
  const { g, ids, boost, partners, scenarioNote } = buildScenario(k, anchor);
  if (k === 'dice') {
    const branches = new Set();
    let basePreview = null;
    for (let r = 0; r < 32 && branches.size < 2; r++) {
      const gBase = structuredClone(g);
      gBase.round = r;
      const gWith = structuredClone(gBase);
      gWith.items = [...partners, k];
      const p0 = F.preview(gBase, ids, boost);
      const p1 = F.preview(gWith, ids, boost);
      basePreview = p0;
      branches.add(Number((p1.b / Math.max(1e-9, p0.b)).toFixed(4)));
    }
    const vals = [...branches].sort((a, b) => a - b);
    const lo = vals[0];
    const hi = vals[vals.length - 1];
    const gm = Math.sqrt(lo * hi);
    return {
      rawEm: gm,
      anchoredEm: gm,
      baseA: basePreview.a,
      baseB: basePreview.b,
      scenarioNote: `理论几何均值 √(${lo}×${hi})`
    };
  }
  const probRelics = new Set(['ruby', 'fortune']);
  if (probRelics.has(k)) {
    let sumLog = 0;
    const trials = 200;
    for (let s = 0; s < trials; s++) {
      const gBase = structuredClone(g);
      gBase.round = s;
      const gWith = structuredClone(gBase);
      gWith.items = k === 'relay' ? [k, ...partners] : [...partners, k];
      const p0 = F.preview(gBase, ids, boost);
      const p1 = F.preview(gWith, ids, boost);
      const ratio = p1.points / Math.max(1, p0.points);
      sumLog += Math.log(Math.max(1e-9, ratio));
    }
    return {
      rawEm: Math.exp(sumLog / trials),
      baseA: F.preview(g, ids, boost).a,
      baseB: F.preview(g, ids, boost).b,
      scenarioNote
    };
  }

  const gBase = structuredClone(g);
  const gWith = structuredClone(g);
  if (k === 'relay') gWith.items = [k, ...partners];
  else gWith.items = [...partners, k];

  const p0 = F.preview(gBase, ids, boost);
  const p1 = F.preview(gWith, ids, boost);
  if (!p0 || !p1 || !Number.isFinite(p0.points) || !Number.isFinite(p1.points)) {
    throw new Error(`船具 ${k} 预览异常`);
  }

  // 解析校正：让纯 +a / +b / 混合加算船具按统一的 (targetA, targetB) 锚点计算跨阶段 EM，
  // 避免不同牌型示例的天然底分干扰横向对比
  const da = p1.a - p0.a;
  const dbPure = p1.b - p0.b;
  let anchoredEm = p1.points / Math.max(1, p0.points);
  if (k === 'scale') {
    const t = (Math.min(anchor.targetA, 400) - Math.min(anchor.targetB, 400)) / 2;
    anchoredEm = ((anchor.targetA - t) * (anchor.targetB + t)) / (anchor.targetA * anchor.targetB);
  } else if (k === 'ace') {
    anchoredEm = ((anchor.targetA + da) * (anchor.targetB + dbPure)) / (anchor.targetA * anchor.targetB);
  } else if (k === 'reef') {
    anchoredEm = ((anchor.targetA + da) * (anchor.targetB * 2)) / (anchor.targetA * anchor.targetB);
  } else if (Math.abs(da) > 0 && Math.abs(dbPure) < 1e-9) {
    anchoredEm = (anchor.targetA + da) / anchor.targetA;
  } else if (Math.abs(da) < 1e-9 && relicTier(k) === 'T1') {
    anchoredEm = (anchor.targetB + dbPure) / anchor.targetB;
  } else if (k === 'spade' || k === 'odd' || k === 'anchor' || k === 'owl' || k === 'ballast' || k === 'chart' || k === 'lantern' || k === 'net' || k === 'flag' || k === 'stride' || k === 'maps' || k === 'jar') {
    anchoredEm = (anchor.targetA + da) / anchor.targetA;
  } else if (k === 'light' || k === 'bell' || k === 'ration' || k === 'club' || k === 'school' || k === 'albatross' || k === 'ink' || k === 'hook' || k === 'rope' || k === 'shells' || k === 'sail' || k === 'crown' || k === 'furnace' || k === 'drum' || k === 'heart' || k === 'spindle' || k === 'sharkfin' || k === 'rudder' || k === 'dock' || k === 'empress' || k === 'twinpair' || k === 'habit' || k === 'humble' || k === 'steady' || k === 'auction' || k === 'reroute' || k === 'ledger' || k === 'even' || k === 'sequence') {
    anchoredEm = (anchor.targetB + dbPure) / anchor.targetB;
  }

  return {
    rawEm: p1.points / Math.max(1, p0.points),
    anchoredEm,
    baseA: p0.a,
    baseB: p0.b,
    da,
    db: dbPure,
    scenarioNote
  };
}

function auditRelics() {
  const byQ = F.qualities.map(([name], q) => ({ q, name, count: 0, sumPrice: 0, min: Infinity, max: -Infinity, hist: {} }));
  const items = [];

  for (const [k, [name, price, desc]] of Object.entries(F.relics)) {
    const q = F.quality[k];
    const bucket = byQ[q];
    bucket.count++;
    bucket.sumPrice += price;
    bucket.min = Math.min(bucket.min, price);
    bucket.max = Math.max(bucket.max, price);
    bucket.hist[price] = (bucket.hist[price] || 0) + 1;

    const pool = F.specials[k] ? 'specials' : F.arsenal[k] ? 'arsenal' : 'legacy';
    const tier = relicTier(k);
    const isUtility = UTILITY_RELICS.has(k);

    const ems = {};
    let scenarioNote = '';
    for (const anchor of ANCHORS) {
      const res = evalRelicPreviewEM(k, anchor);
      const val = res.anchoredEm !== undefined ? res.anchoredEm : res.rawEm;
      if (!Number.isFinite(val) || val <= 0) {
        throw new Error(`船具 ${k} 在 ${anchor.key} 的 EM 非法: ${val}`);
      }
      ems[anchor.key] = Number(val.toFixed(2));
      scenarioNote = res.scenarioNote;
    }

    items.push({
      k,
      name,
      price,
      q,
      qualityName: F.qualities[q][0],
      pool,
      tier,
      isUtility,
      earlyEM: ems.early,
      midEM: ems.mid,
      lateEM: ems.late,
      lateEmPerGold: Number((ems.late / price).toFixed(2)),
      scenarioNote,
      desc
    });
  }

  for (const b of byQ) {
    b.avgPrice = Number((b.sumPrice / b.count).toFixed(2));
    delete b.sumPrice;
  }

  const scoring = items.filter(it => !it.isUtility);
  const utility = items.filter(it => it.isUtility);
  const byRatioDesc = [...scoring].sort((a, b) => b.lateEmPerGold - a.lateEmPerGold || b.lateEM - a.lateEM);
  const byRatioAsc = [...scoring].sort((a, b) => a.lateEmPerGold - b.lateEmPerGold || a.lateEM - b.lateEM);
  const tierCounts = {};
  for (const it of items) tierCounts[it.tier] = (tierCounts[it.tier] || 0) + 1;

  return {
    total: items.length,
    scoringCount: scoring.length,
    utilityCount: utility.length,
    qualityStats: byQ,
    tierCounts,
    top10: byRatioDesc.slice(0, 10),
    bottom10: byRatioAsc.slice(0, 10),
    items
  };
}

/* 6. 超几何/抽牌概率基准（固定种子 Mulberry32） */
function simDrawCase(label, deckSpec, handSize, trials) {
  let seed = 123456789;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let flush = 0, straight = 0, fh = 0, trips = 0, four = 0, kingsSum = 0;
  for (let tr = 0; tr < trials; tr++) {
    const d = deckSpec.slice();
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    const h = d.slice(0, handSize);
    const sCnt = [0, 0, 0, 0];
    const rCnt = {};
    for (const c of h) {
      sCnt[c.s]++;
      rCnt[c.r] = (rCnt[c.r] || 0) + 1;
    }
    const counts = Object.values(rCnt).sort((a, b) => b - a);
    if (Math.max(...sCnt) >= 5) flush++;
    if (counts[0] >= 4) four++;
    if (counts[0] >= 3 && counts[1] >= 2) fh++;
    if (counts[0] >= 3) trips++;
    const rs = new Set(h.map(c => c.r));
    if (rs.has(14)) rs.add(1);
    for (let r = 1; r <= 10; r++) {
      if (rs.has(r) && rs.has(r + 1) && rs.has(r + 2) && rs.has(r + 3) && rs.has(r + 4)) {
        straight++;
        break;
      }
    }
    const seen = d.slice(0, Math.min(d.length, handSize + 10));
    kingsSum += seen.filter(c => c.r === 13).length;
  }
  const pct = x => Number(((100 * x) / trials).toFixed(2));
  return {
    label,
    deckSize: deckSpec.length,
    handSize,
    flush: pct(flush),
    straight: pct(straight),
    fullHouse: pct(fh),
    trips: pct(trips),
    four: pct(four),
    avgKIn18: Number((kingsSum / trials).toFixed(2))
  };
}

function auditDeckProbabilities(trials) {
  const std = Array.from({ length: 52 }, (_, id) => ({ r: (id % 13) + 2, s: Math.floor(id / 13) }));
  const thin40 = std.slice(0, 40);
  const dye4 = std.map((c, i) => (i < 4 && c.s !== 1 ? { ...c, s: 1 } : c));
  const dye8 = std.map((c, i) => (i < 8 && c.s !== 1 ? { ...c, s: 1 } : c));
  const k8 = std.concat(Array.from({ length: 4 }, () => ({ r: 13, s: 1 })));
  const thinK8 = std.filter(c => c.r > 5).concat(Array.from({ length: 4 }, () => ({ r: 13, s: 1 })));
  return {
    trials,
    cases: [
      simDrawCase('标准 52 张（8 手牌）', std, 8, trials),
      simDrawCase('舷窗许可（52 张，10 手牌）', std, 10, trials),
      simDrawCase('精简 40 张（8 手牌）', thin40, 8, trials),
      simDrawCase('染红桃 +4 张（52 张）', dye4, 8, trials),
      simDrawCase('染红桃 +8 张（52 张）', dye8, 8, trials),
      simDrawCase('复刻 +4K（56 张，8K）', k8, 8, trials),
      simDrawCase('删 2~5 + 复刻 4K（40 张，8K）', thinK8, 8, trials)
    ]
  };
}

/* 7. 蒙特卡洛实证仿真 */
function auditMonteCarlo(seeds, modeSeeds) {
  const deathByLeg = Array(24).fill(0);
  const hazardSeen = {};
  const hazardDied = {};
  const scoreRatioBySea = Array.from({ length: 8 }, () => []);
  const planStats = [];

  for (const plan of plans) {
    let wins = 0;
    let totalLeg = 0;
    let focused = 0;
    for (let i = 0; i < seeds; i++) {
      const g = run(plan, 'MC' + i, null, { maxDyes: 1 });
      if (g.status === 'victory') {
        wins++;
        if (g.history.slice(-12).filter(x => x.h === plan[1]).length >= 6) focused++;
      } else {
        if (g.leg < 24) deathByLeg[g.leg]++;
        if (g.hazard) hazardDied[g.hazard] = (hazardDied[g.hazard] || 0) + 1;
      }
      totalLeg += g.maxLeg;
      for (let l = 0; l < g.history.length; l++) {
        const sea = Math.floor(l / 3);
        const goal = F.target(g, l, g.history[l].route);
        if (sea < 8) scoreRatioBySea[sea].push(g.history[l].score / goal);
        if (l % 3 === 2) {
          const hz = g.weather[Math.floor(l / 3) % F.hazards.length];
          hazardSeen[hz] = (hazardSeen[hz] || 0) + 1;
        }
      }
      if (g.status === 'lost' && g.hazard) {
        hazardSeen[g.hazard] = (hazardSeen[g.hazard] || 0) + 1;
      }
    }
    planStats.push({
      name: plan[0],
      wins,
      seeds,
      winRate: Number(((wins / seeds) * 100).toFixed(1)),
      avgLeg: Number((totalLeg / seeds).toFixed(1)),
      focusedWins: focused
    });
  }

  const totalDeaths = deathByLeg.reduce((a, b) => a + b, 0);
  const seas = Array.from({ length: 8 }, (_, s) => {
    const deaths = [deathByLeg[s * 3], deathByLeg[s * 3 + 1], deathByLeg[s * 3 + 2]];
    const sum = deaths[0] + deaths[1] + deaths[2];
    const ratios = scoreRatioBySea[s].sort((a, b) => a - b);
    return {
      sea: s + 1,
      deaths,
      sum,
      deathShare: totalDeaths ? Number(((sum / totalDeaths) * 100).toFixed(1)) : 0,
      medianRatio: ratios.length ? Number(ratios[Math.floor(ratios.length / 2)].toFixed(2)) : null,
      p90Ratio: ratios.length ? Number(ratios[Math.floor(ratios.length * 0.9)].toFixed(2)) : null
    };
  });

  const hazards = Object.keys(hazardSeen)
    .map(hz => {
      const seen = hazardSeen[hz];
      const died = hazardDied[hz] || 0;
      return {
        hz,
        name: F.storms.find(x => x[0] === hz)?.[1] || hz,
        seen,
        died,
        rate: Number(((died / seen) * 100).toFixed(1))
      };
    })
    .sort((a, b) => b.rate - a.rate || b.died - a.died);

  const modes = [0, 3, 1, 2].map(m => {
    let wins = 0;
    let avgLeg = 0;
    const seaDeaths = Array(8).fill(0);
    const totalRuns = plans.length * modeSeeds;
    for (const plan of plans) {
      for (let i = 0; i < modeSeeds; i++) {
        const g = run(plan, 'DM' + i, null, { maxDyes: 1, initial: F.start('DM' + i, 0, m) });
        if (g.status === 'victory') wins++;
        else if (g.leg < 24) seaDeaths[Math.floor(g.leg / 3)]++;
        avgLeg += g.maxLeg;
      }
    }
    return {
      mode: m,
      name: F.modes[m][0],
      wins,
      runs: totalRuns,
      winRate: Number(((wins / totalRuns) * 100).toFixed(1)),
      avgLeg: Number((avgLeg / totalRuns).toFixed(1)),
      seaDeaths
    };
  });

  return {
    mode0Runs: plans.length * seeds,
    totalDeaths,
    planStats,
    seas,
    hazards,
    modes
  };
}

/* 8. 自动诊断提示 */
function auditDiagnostics(report) {
  const findings = [];
  const sea8Ratio = report.targets.seas[7]?.seaRatio;
  if (sea8Ratio !== null && sea8Ratio < 1.7) {
    findings.push({
      level: 'WARN',
      code: 'TARGET_FLATTEN',
      message: `海域 8 目标倍率仅 ${sea8Ratio}×（低于 1.70×），呈现明显“前陡后缓”。`
    });
  }
  const specialsPool = report.pools.pools.find(p => p.name === 'specials');
  if (specialsPool && specialsPool.sight0 < 40 && report.pools.builds.needSpecialsPct > 75) {
    findings.push({
      level: 'WARN',
      code: 'SPECIALS_DILUTION',
      message: `specials 池（${specialsPool.size} 件）0 刷新遇见率仅 ${specialsPool.sight0}%，但 ${report.pools.builds.needSpecialsPct}% 的推荐流派依赖 specials。`
    });
  }
  const op = report.relics.items.filter(it => !it.isUtility && it.lateEmPerGold >= 0.8);
  const weak = report.relics.items.filter(it => !it.isUtility && it.tier === 'T2' && it.lateEmPerGold <= 0.22);
  if (op.length) {
    findings.push({
      level: 'INFO',
      code: 'RELIC_HIGH_EMG',
      message: `高效率离群船具（后期 EM/G ≥ 0.80）：${op.map(x => `${x.name}(${x.lateEmPerGold})`).join('、')}。`
    });
  }
  if (weak.length) {
    findings.push({
      level: 'INFO',
      code: 'RELIC_LOW_EMG',
      message: `低效率 T2 船具（后期 EM/G ≤ 0.22）：${weak.map(x => `${x.name}(${x.lateEmPerGold})`).join('、')}。`
    });
  }
  if (report.simulation) {
    const earlyDeaths = report.simulation.seas.slice(0, 3).reduce((s, x) => s + x.sum, 0);
    const earlyShare = report.simulation.totalDeaths ? earlyDeaths / report.simulation.totalDeaths : 0;
    if (earlyShare > 0.65) {
      findings.push({
        level: 'WARN',
        code: 'EARLY_DEATH_CLUSTER',
        message: `常规模式前 3 海域死亡占比达 ${(earlyShare * 100).toFixed(1)}%（${earlyDeaths}/${report.simulation.totalDeaths}）。`
      });
    }
    const sea8Med = report.simulation.seas[7]?.medianRatio;
    if (sea8Med !== null && sea8Med > 3.0) {
      findings.push({
        level: 'WARN',
        code: 'LATE_OVERSHOOT',
        message: `海域 8 过关中位溢出比达 ${sea8Med}×（> 3.0×），后期张力偏松。`
      });
    }
    const zeroHazards = report.simulation.hazards.filter(h => h.died === 0);
    if (zeroHazards.length) {
      findings.push({
        level: 'WARN',
        code: 'ZERO_LETHALITY_HAZARDS',
        message: `常规模式 0 致死风暴共 ${zeroHazards.length} 种：${zeroHazards.map(h => h.name).join('、')}。`
      });
    }
  }
  return findings;
}

/* 文本报告格式化 */
function printReport(report, opts) {
  const pad = (s, n) => String(s).padEnd(n);
  console.log('=== 夜航牌局 · 核心数值模型审计报告 ===');

  console.log('\n[1] 目标分曲线（常规 / 探索号 / 安全航道）');
  for (const s of report.targets.seas) {
    const ratio = s.seaRatio === null ? '-' : `${s.seaRatio.toFixed(3)}×`;
    console.log(
      `  海域 ${String(s.sea).padStart(2)} ${pad(s.name, 5)} | L1=${String(s.l1).padStart(6)} L2=${String(s.l2).padStart(6)} L3=${String(s.l3).padStart(6)} | 环比=${pad(ratio, 7)} | 风暴均手(4/3)=${s.l3Per4}/${s.l3Per3}`
    );
  }
  console.log('  难度终局矩阵（安全 / 险道）：');
  for (const m of report.targets.modes) {
    console.log(`    ${m.name} | L1=${m.l1} | L12=${m.l12} | L24=${m.l24} / 险道 ${m.riskL24}`);
  }
  console.log('  船只目标修正：');
  for (const s of report.targets.ships) {
    console.log(`    ${s.name} | L1=${s.l1} | L24=${s.l24}`);
  }

  console.log('\n[2] 牌型等级成长（基础点数 × 基础倍率）');
  for (const h of report.hands.hands) {
    const seq = [1, 5, 8, 10, 15].map(lv => `L${lv}:${h.vals[lv].prod}`).join(' | ');
    console.log(`  ${String(h.h).padStart(2)} ${pad(h.name, 5)} | ${seq}`);
  }
  console.log(`  对子 L8=${report.hands.pairDampingAtL8VsL10.l8.a}×${report.hands.pairDampingAtL8VsL10.l8.b} -> L10=${report.hands.pairDampingAtL8VsL10.l10.a}×${report.hands.pairDampingAtL8VsL10.l10.b}（未阻尼点数 ${report.hands.pairDampingAtL8VsL10.undampedL10A}）`);
  console.log(`  顺子 L5 领航补偿：+${report.hands.leadSupportBonus.chips} 点 / +${report.hands.leadSupportBonus.mult} 倍`);

  console.log('\n[3] 24 段经济循环与资本开支');
  console.log(`  仅基础薪资+开局 4G：${report.economy.basePayOnly}G | 写实模型：~${report.economy.realisticTotal}G | 理想满息：${report.economy.idealTotal}G（利息 ${report.economy.idealBreakdown.interest}G）`);
  console.log(`  船体改造合计：${report.economy.riggingTotal}G（${report.economy.rigging.map(r => `${r.name}${r.cost}`).join(' / ')}）`);
  console.log(`  许可合计：${report.economy.licensesTotal}G | 23 港每港刷 1 次：${report.economy.reroll23PortsCost}G | 利息回本：${report.economy.interestPaybackLegs} 段（L${report.economy.stopSavingLeg} 起停利）`);

  console.log('\n[4] 三池稀释度与构筑可达性');
  for (const p of report.pools.pools) {
    console.log(`  ${pad(p.name, 8)} | ${String(p.size).padStart(2)} 件 | ${pad(p.slotsDesc, 10)} | 远洋箱:${p.inCrate ? '是' : '否'} | 0刷:${p.sight0}% | 1刷:${p.sight1}%`);
  }
  console.log(`  32 套流派依赖 specials：${report.pools.builds.needSpecials}/${report.pools.builds.total}（${report.pools.builds.needSpecialsPct}%）| 分布=${JSON.stringify(report.pools.builds.dist)}`);
  console.log(`  curated 池（${report.pools.curated.total} 件）：arsenal=${report.pools.curated.inArsenal}, specials=${report.pools.curated.inSpecials}`);

  console.log('\n[5] 120 件船具品质 × 定价与 EM 估值');
  for (const q of report.relics.qualityStats) {
    console.log(`  Q${q.q} ${q.name} | ${String(q.count).padStart(2)} 件 | 均价 ${q.avgPrice}G (${q.min}~${q.max}G) | ${JSON.stringify(q.hist)}`);
  }
  console.log(`  总数=${report.relics.total}（计分评估 ${report.relics.scoringCount} / 经济功能 ${report.relics.utilityCount}）| 阶层=${JSON.stringify(report.relics.tierCounts)}`);
  console.log('  后期 EM/G Top 10：');
  for (const it of report.relics.top10) {
    console.log(`    ${pad(it.name, 6)} (${pad(it.k, 10)}) ${it.price}G Q${it.q} ${it.tier} | 早:${it.earlyEM}× 中:${it.midEM}× 晚:${it.lateEM}× | EM/G=${it.lateEmPerGold}`);
  }
  console.log('  后期 EM/G Bottom 10：');
  for (const it of report.relics.bottom10) {
    console.log(`    ${pad(it.name, 6)} (${pad(it.k, 10)}) ${it.price}G Q${it.q} ${it.tier} | 早:${it.earlyEM}× 中:${it.midEM}× 晚:${it.lateEM}× | EM/G=${it.lateEmPerGold}`);
  }
  if (opts.allRelics) {
    console.log('\n  [全部 120 件船具明细]');
    for (const it of report.relics.items) {
      console.log(`    ${pad(it.k, 11)} ${pad(it.name, 6)} ${pad(it.pool, 8)} Q${it.q} ${it.price}G ${pad(it.tier, 2)} | ${it.earlyEM}/${it.midEM}/${it.lateEM}× | EM/G=${it.lateEmPerGold} | ${it.scenarioNote}`);
    }
  }

  console.log(`\n[6] 抽牌概率基准（${report.deckProbabilities.trials} 次确定性洗牌）`);
  for (const c of report.deckProbabilities.cases) {
    console.log(`  ${pad(c.label, 24)} | 同花 ${c.flush}% | 顺子 ${c.straight}% | 葫芦 ${c.fullHouse}% | 四条 ${c.four}% | 前18张K=${c.avgKIn18}`);
  }

  if (report.simulation) {
    console.log(`\n[7] 蒙特卡洛实证（常规 ${report.simulation.mode0Runs} 局，单港限染 1 次）`);
    for (const p of report.simulation.planStats) {
      console.log(`  ${pad(p.name, 4)} | 胜 ${p.wins}/${p.seeds} (${p.winRate}%) | 均段 ${p.avgLeg} | 专注胜 ${p.focusedWins}`);
    }
    console.log('  海域死亡热区与溢出比：');
    for (const s of report.simulation.seas) {
      console.log(`    海域 ${s.sea} | 死亡 ${JSON.stringify(s.deaths)} 合计=${String(s.sum).padStart(2)} (${s.deathShare}%) | 中位溢出=${s.medianRatio}× | P90=${s.p90Ratio}×`);
    }
    console.log('  风暴实测致死率：');
    for (const h of report.simulation.hazards) {
      console.log(`    ${pad(h.name, 4)} (${pad(h.hz, 8)}): ${h.died}/${h.seen} (${h.rate}%)`);
    }
    console.log('  四难度对比：');
    for (const m of report.simulation.modes) {
      console.log(`    ${m.name} | 胜 ${m.wins}/${m.runs} (${m.winRate}%) | 均段 ${m.avgLeg} | 各海死亡=${JSON.stringify(m.seaDeaths)}`);
    }
  }

  console.log('\n[8] 自动诊断');
  for (const f of report.diagnostics) {
    console.log(`  [${f.level}] ${f.code}: ${f.message}`);
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(USAGE);
    return;
  }

  const report = {
    generatedAt: 'deterministic-rules-snapshot',
    targets: auditTargets(),
    hands: auditHandLevels(),
    economy: auditEconomy(),
    pools: auditPools(),
    relics: auditRelics(),
    deckProbabilities: auditDeckProbabilities(opts.drawTrials),
    simulation: opts.sim ? auditMonteCarlo(opts.seeds, opts.modeSeeds) : null
  };
  report.diagnostics = auditDiagnostics(report);

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printReport(report, opts);
  }
}

if (require.main === module) main();
module.exports = { auditTargets, auditHandLevels, auditEconomy, auditPools, auditRelics, auditDeckProbabilities, auditMonteCarlo, auditDiagnostics };
