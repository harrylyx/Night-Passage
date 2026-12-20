'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),F=require('../dist/fleet');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [width,height] of [[320,568],[390,844],[1280,800],[844,390]]){
  const page=await browser.newPage({viewport:{width,height},offline:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4000);
  const key='night-passage:1';
  const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const load=async(g,prefs={})=>{
   await page.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key,{g,prefs:{sound:false,...prefs}}]);
   await page.reload();await page.evaluate(()=>document.fonts.ready);
  };
  const tap=async(a,i)=>{
   const root=await page.locator('dialog[open]').count()?'dialog':'main';
   await page.locator(root+' button[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).first().click();
  };
  const shot=async name=>{
   const bad=await page.evaluate(()=>[...document.querySelectorAll('dialog[open],.calculation,.forecast,.pairs,#tools,.goods,.lessons button')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className));
   assert.deepEqual(bad,[],name+width+' '+bad);
   await page.screenshot({path:path.resolve(__dirname,'../output/playwright/review/'+name+'-'+width+'.png')});
  };
  await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
  await tap('hint');await shot('first');await tap('play');await shot('reward');
  assert.match(await page.locator('dialog').innerText(),/航段得分.*目标.*奖励合计.*余额/s);
  const g=F.start('LUNA10'),ids=[3,16,...g.hand.filter(id=>![5,13].includes(g.deck[id].r)).slice(0,1),11];
  Object.assign(g,{leg:23,goal:F.target(g,23),hazard:'tempest',items:['rope','pearl','helm','chart','compass'],wave:3,tide:6});
  g.levels[1]=18;
  await load(g);await shot('storm');
  for(const id of ids.slice(0,2))await tap('pick',id);
  assert.ok(await page.locator('[data-a=play]').isDisabled());
  await tap('route');assert.match(await page.locator('dialog').innerText(),/仍算对子/);await tap('close');
  for(const id of ids.slice(2))await tap('pick',id);
  await tap('boost');const p=F.preview(g,ids,true);
  assert.equal(p.h,1);assert.equal(await page.locator('.spare').count(),2);
  assert.equal(await page.locator('#readout strong').textContent(),'+'+F.fmt(p.points));
  await shot('preview');
  const bottom=await page.locator('#buttons').evaluate(el=>el.getBoundingClientRect().bottom);
  assert.ok(bottom<=height+1,'actions clipped '+width+' '+bottom);
  await tap('breakdown');await shot('detail');await tap('close');await tap('play');
  const committed=await state();assert.equal(committed.g.status,'victory');
  assert.match(await page.locator('dialog').innerText(),/99,000.*1.65/s);
  await shot('victory');await page.reload();await tap('review');
  assert.deepEqual((await state()).lastHand.steps,JSON.parse(JSON.stringify(p.steps)));
  assert.equal(await page.locator('.calculation .row').count(),p.steps.length);
  await tap('replay');await page.waitForSelector('.calculation .current');await tap('replay');await shot('replay');
  await tap('close');assert.deepEqual(await state(),committed);
  await tap('store');await tap('market');await shot('courses');await tap('close');
  const store=(await state()).g;
  store.coins=20;store.finish.rope=2;
  await load(store);const index=store.stock.findIndex(it=>it?.type==='relic');
  await tap('compare',index);await shot('compare');await tap('close');assert.deepEqual((await state()).g,store);
  await tap('compare',index);await tap('exchange',0);
  assert.ok(F.sell(store,0)&&F.buy(store,index));assert.deepEqual((await state()).g,store);
  await tap('next');assert.equal((await state()).g.leg,24);
  if(width===390){
   await page.emulateMedia({reducedMotion:'no-preference'});
   const fresh=F.start('LUNA10');await load(fresh);
   await tap('hint');await tap('play');await tap('skipScore');
   await page.waitForSelector('dialog[open]',{timeout:900});
   assert.equal((await state()).g.score,300);assert.equal((await state()).g.round,1);
   assert.equal(await page.locator('.busy,.score-dial,[data-hit]').count(),0);
   await load(fresh,{fast:true,estimate:true});await tap('pick',3);
   await tap('breakdown');assert.match(await page.locator('dialog').innerText(),/基础预览/);await tap('close');
   await tap('play');await tap('review');assert.equal((await state()).g.score,10);
  }
  assert.deepEqual(errors,[]);await page.close();console.log('PASS review',width,height);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
