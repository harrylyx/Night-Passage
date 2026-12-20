'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),F=require('../dist/fleet');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [width,height,dir] of [[390,844,'dist'],[320,568,'dist'],[844,390,'dist-dev'],[1280,800,'dist']]){
  const mobile=width<1000;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,offline:true,reducedMotion:width===390?'no-preference':'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(3000);
  const key=dir==='dist'?'night-passage:1':'night-passage:dev:1';
  const session=await page.context().newCDPSession(page);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../'+dir+'/index.html')).href);
  const fixture=async g=>{
   await page.evaluate(([k,g])=>localStorage.setItem(k,JSON.stringify({g,prefs:{sound:false}})),[key,g]);
   await page.reload();await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(300);
  };
  const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).g,key);
  const snap=name=>page.screenshot({path:path.resolve(__dirname,'../output/playwright/drag/'+name+'-'+width+'.png')});
  const tap=async selector=>page.locator(selector).first()[mobile?'tap':'click']();
  const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const start=async p=>{if(mobile)await touch('touchStart',[p]);else{await page.mouse.move(p.x,p.y);await page.mouse.down()}};
  const move=async p=>mobile?touch('touchMove',[p]):page.mouse.move(p.x,p.y,{steps:4});
  const up=async()=>mobile?touch('touchEnd',[]):page.mouse.up();
  const slotPoints=async()=>{
   const scope=await page.locator('dialog[open]').count()?'dialog':'main';
   return page.locator(scope+' .hold button.slot').evaluateAll(list=>list.map(el=>{
    const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
   }));
  };
  const hold=async p=>{await start(p);await page.waitForSelector('.lifted')};
  const clean=async()=>assert.equal(await page.locator('.gear-tip,.sorting,.gear-gap,.lifted').count(),0);
  const g=F.start('LUNA10');g.items=['light','pearl','anchor','coin','chart','relay'];g.finish.light=1;g.licenses=[0];
  await fixture(g);
  await tap('[data-a=pick][data-i="16"]');await tap('[data-a=pick][data-i="3"]');
  const score=async()=>page.locator('#readout .pairs strong').innerText();
  assert.equal(await score(),'+'+F.fmt(F.preview(g,[16,3]).points));
  const pos=await slotPoints();
  await hold(pos[0]);await move(pos[2]);await move(pos[5]);await page.waitForTimeout(190);
  assert.match(await page.locator('.gear-tip').innerText(),/灯塔.*第 6 位/);
  assert.deepEqual((await state()).items,g.items);await snap('lift');
  await up();await page.waitForTimeout(210);await clean();
  assert.equal(await page.locator('dialog[open]').count(),0);
  g.items.push(g.items.shift());
  assert.deepEqual(await state(),g);
  assert.equal(await score(),'+'+F.fmt(F.preview(g,[16,3]).points));
  assert.equal(await page.locator('main .slot[data-i="5"] .finish-token').count(),1);
  await page.reload();assert.deepEqual(await state(),g);await page.waitForTimeout(300);
  await hold(pos[2]);await up();await clean();
  assert.equal(await page.locator('dialog[open]').count(),0);
  await hold(pos[1]);await move(pos[4]);await move({...pos[4],y:pos[4].y+105});await up();await clean();
  assert.deepEqual(await state(),g);
  await hold(pos[2]);await move(pos[4]);
  if(mobile)await touch('touchCancel',[]);else{await page.keyboard.press('Escape');await up()}
  await clean();assert.deepEqual(await state(),g);
  await start(pos[5]);await move(pos[1]);await up();await clean();
  g.items.splice(1,0,g.items.pop());
  assert.deepEqual(await state(),g);
  await tap('main .slot[data-i="1"]');assert.equal(await page.locator('#sheet-title').innerText(),'灯塔');
  await tap('dialog [data-a=shift][data-i="-1"]');F.shift(g,1,-1);assert.deepEqual(await state(),g);
  await tap('dialog .x');
  F.play(g,[16,3]);assert.ok(F.store(g));await fixture(g);await snap('shop');
  const port=await slotPoints();
  if(mobile){
   await start(port[2]);await move({...port[2],y:port[2].y-30});await move({...port[2],y:port[2].y-98});await up();
   await page.waitForTimeout(180);await clean();assert.deepEqual(await state(),g);
   assert.ok(await page.locator('dialog').evaluate(el=>el.scrollTop>0),'vertical swipe scrolls the shop');
   await page.reload();await page.waitForTimeout(300);
  }
  await hold(port[0]);await move(port[3]);await up();await clean();
  g.items.splice(3,0,g.items.shift());assert.deepEqual(await state(),g);
  assert.equal(await page.locator('#sheet-title').innerText(),'港口商店');
  await tap('dialog [data-a=relics]');await snap('list');
  assert.ok(await page.evaluate(()=>document.querySelector('dialog .sortable').getBoundingClientRect().bottom<=document.querySelector('dialog .foot').getBoundingClientRect().top),'gear strip above sticky bar');
  const list=await slotPoints();
  await hold(list[3]);await move(list[1]);await up();await clean();
  g.items.splice(1,0,g.items.splice(3,1)[0]);assert.deepEqual(await state(),g);
  assert.match(await page.locator('dialog .gear-item').nth(1).innerText(),/灯塔/);
  await tap('dialog .slot[data-i="1"]');assert.equal(await page.locator('#sheet-title').innerText(),'灯塔');
  await tap('dialog .x');await tap('dialog [data-a=next]');F.next(g);assert.deepEqual(await state(),g);
  g.items=['light','pearl'];await fixture(g);
  const two=await slotPoints();await hold(two[0]);await move(two[4]);await up();await clean();
  assert.deepEqual((await state()).items,['pearl','light']);
  assert.deepEqual(errors,[]);await page.close();console.log('PASS gear drag',width,dir);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
