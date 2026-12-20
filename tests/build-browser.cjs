'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const F=require('../dist/fleet');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [width,height] of [[320,568],[390,844],[1280,800]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:true,offline:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3500);
  await p.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
  let key='night-passage:1';
  const state=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)).g,key);
  const fixture=async g=>{
    await p.evaluate(([key,g])=>localStorage.setItem(key,JSON.stringify({g,prefs:{sound:false}})),[key,g]);
    await p.reload();
  };
  const tap=async(a,i)=>{
    const scope=await p.locator('dialog[open]').count()?'dialog ':'main ';
    await p.locator(scope+'button[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).first().click();
    const overflow=await p.evaluate(()=>[...document.querySelectorAll('dialog[open],.route-pick,.charters,#tools')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(e=>e.className+' '+e.scrollWidth+' > '+e.clientWidth));
    assert.deepEqual(overflow,[],a+' '+width+' '+overflow);
  };
  const shot=name=>p.screenshot({animations:'disabled',path:path.resolve(__dirname,'../output/playwright/editions/'+name+'-'+width+'.png')});
  await tap('hint');await tap('play');await tap('store');await tap('builds');
  assert.equal(await p.locator('.route-pick').count(),F.builds.length);await shot('routes');
  const before=await state(),special=before.stock.at(-1);
  await tap('build',0);await shot('king');
  const readOnly=async()=>{
    assert.equal(await p.locator('dialog .goods').count(),5);
    assert.equal(await p.locator('dialog .goods button, dialog .price, [data-a="order"], [data-a="trials"]').count(),0);
    assert.doesNotMatch(await p.locator('dialog').innerText(),/订购|试装/);
  };
  await readOnly();await tap('builds');await tap('build',F.builds.findIndex(b=>b.keys.includes(special.k)));
  await readOnly();assert.match(await p.locator('dialog').innerText(),/在售/);
  await tap('close');assert.deepEqual(await state(),before);
  await tap('buy',before.stock.length-1);await p.reload();
  assert.deepEqual((await state()).items,[special.k]);assert.equal((await state()).coins,10-special.price);
  await tap('next');await tap('relics');await tap('builds');await tap('build',0);await readOnly();
  const legacy=F.start('LUNA10');
  legacy.stats.steady=40;legacy.items=['steady','portrait','salute','scale'];
  await fixture(legacy);await tap('relics');await tap('item',0);
  assert.match(await p.locator('dialog').innerText(),/已加倍率\s*16/);
  const king=legacy.hand.find(id=>legacy.deck[id].r===13);
  await tap('close');await tap('pick',king);
  await tap('breakdown');
  const text=await p.locator('dialog').innerText();
  assert.match(text,/船长肖像 ×1\.5/);assert.match(text,/天平 平分/);
  await tap('close');await tap('play');
  assert.equal((await state()).stats.steady,8);
  assert.equal((await state()).score,F.preview(legacy,[king]).points);
  const g=F.start('LUNA10');F.play(g,g.hand.filter(i=>[5,13].includes(g.deck[i].r)));F.store(g);g.coins=60;
  await fixture(g);await tap('builds');await tap('build',6);
  assert.match(await p.locator('dialog').innerText(),/先买灯塔/);
  await shot('mirror');await readOnly();assert.deepEqual((await state()).items,[]);
  await fixture(g);await tap('yard');
  for(const job of ['temper','mark']){
    await tap('job',job);await tap('work',24);await tap('value',1);await tap('apply');
  }
  await tap('close');await tap('scrolls');await tap('getScroll',3);await tap('close');await tap('next');
  let saved=await state();assert.equal(saved.deck[24].temper,1);assert.equal(saved.deck[24].mark,1);
  await tap('pick',saved.hand[0]);await tap('scrolls');await tap('useScroll',0);
  assert.equal((await state()).levels[0],2);
  saved=await state();saved.hand=[0,24,11,37,50,23,10,12];saved.stack=saved.deck.map(c=>c.id).filter(i=>!saved.hand.includes(i));
  saved.deck[24].foil=4;saved.items=['relay','sovereign','chorus','ice','siren'];
  await fixture(saved);await tap('pick',0);await shot('steel');await tap('breakdown');
  assert.match(await p.locator('dialog').innerText(),/赤印 · 淬钢/);
  await tap('close');await tap('play');assert.equal((await state()).score,F.preview(saved,[0]).points);
  g.coins=150;g.items=['sovereign','chorus','siren','ice','lantern'];await fixture(g);
  await tap('permits');await tap('license',0);await tap('license',1);await tap('close');
  await tap('relics');await tap('item',0);await tap('polish',3);await tap('close');
  await tap('builds');await tap('build',0);await readOnly();await tap('close');await tap('buy',0);await tap('next');
  saved=await state();assert.equal(saved.hand.length,10);assert.equal(saved.items.length,6);assert.equal(saved.finish.sovereign,3);
  await tap('pick',saved.hand[0]);await shot('extended');
  assert.equal(await p.locator('#hand .card').count(),10);
  if(width===390){
    await p.emulateMedia({reducedMotion:'no-preference'});
    saved.hand=[0,1,2,3,4,5,6,7,8,9];saved.stack=saved.deck.map(c=>c.id).slice(10);
    for(const id of saved.hand.slice(1))Object.assign(saved.deck[id],{r:13,s:1,temper:1,mark:1,foil:4});
    await fixture(saved);await tap('pick',0);await tap('play');
    await p.locator('[data-a="store"]').waitFor({timeout:22000});
    assert.equal((await state()).score,F.preview(saved,[0]).points);
    await shot('jackpot');
  }
  const official=await p.evaluate(()=>localStorage.getItem('night-passage:1'));
  key='night-passage:dev:1';
  await p.goto(pathToFileURL(path.resolve(__dirname,'../dist-dev/index.html')).href);
  assert.deepEqual((await state()).items,[]);
  const dev=F.start('LUNA10');dev.coins=0;await fixture(dev);
  await shot('dev-table');await tap('trials');await shot('dev-panel');
  assert.equal(await p.locator('#trial-list .goods').count(),120);
  const search=p.locator('#trial-search');
  await search.fill('铁潮王座');await tap('fit','sovereign');
  assert.deepEqual((await state()).items,['sovereign']);assert.equal((await state()).coins,0);
  await tap('close');await p.reload();const equipped=await state();
  const card=equipped.hand.find(id=>equipped.deck[id].r!==13);
  assert.ok(F.preview(equipped,[card]).points>F.preview(dev,[card]).points);
  await tap('pick',card);await tap('play');
  assert.equal((await state()).score,F.preview(equipped,[card]).points);
  await tap('relics');await tap('builds');await tap('build',0);await tap('trials');await shot('dev-route');
  assert.equal(await p.locator('#trial-list .goods').count(),5);
  for(const k of F.builds[0].keys.slice(1))await tap('fit',k);
  await search.fill('灯塔');assert.ok(await p.locator('[data-a="fit"][data-i="light"]').isDisabled());
  await shot('dev-full');await tap('unfit','chorus');await tap('fit','light');
  assert.equal((await state()).items.length,5);assert.equal((await state()).coins,0);
  assert.equal((await state()).stats.sold,0);
  g.coins=0;g.licenses=[0];await fixture(g);await tap('trials');
  await search.fill('渔钩');await tap('fit','hook');
  await tap('close');assert.equal((await state()).items.length,6);
  assert.equal((await state()).stock[0],null);assert.equal((await state()).coins,0);
  assert.equal(await p.evaluate(()=>localStorage.getItem('night-passage:1')),official);
  await p.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href+'?dev=1');
  if(JSON.parse(official).g.status==='won')await tap('store');
  await tap('relics');await tap('builds');await tap('build',0);await readOnly();
  assert.deepEqual(errors,[]);await p.close();console.log('PASS builds',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
