'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({headless:true,...(!fs.existsSync(chromium.executablePath())?{channel:'chrome'}:{})});
 try{
 for(const [width,height] of [[320,568],[390,844],[1280,800],[844,390]]){
  const c=await b.newContext({viewport:{width,height},isMobile:width<1000,hasTouch:true,reducedMotion:'reduce'});
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3500);
  await p.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
  const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')));
  const tap=async(a,i)=>{
    const where=await p.locator('dialog[open]').count()?'dialog ':'main ';
    const button=p.locator(where+'button[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).filter({visible:true}).first();
    await button.scrollIntoViewIfNeeded();
    await button.tap();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&(!document.querySelector('dialog').open||document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1)),a);
  };
  const shot=n=>p.screenshot({path:path.join(__dirname,'captures',n+'-'+width+'.png')});
  await tap('surf');await shot('surf');await tap('close');await tap('settings');await shot('settings');await tap('estimate');await tap('bgm');await tap('close');
  await tap('hint');assert.match(await p.locator('#readout').innerText(),/基础/);
  await tap('breakdown');await tap('close');await tap('play');await tap('store');await shot('harbor');
  await tap('yard');await shot('yard');await tap('job','rank');await tap('work',12);await tap('value',7);await tap('apply');
  await tap('job','copy');await tap('work',12);await tap('apply');await p.reload();
  let g=(await state()).g;assert.equal(g.deck.length,53);assert.equal(g.deck[52].r,7);assert.equal(g.coins,3);
  await tap('chart');await shot('branch');await tap('event',0);await tap('sailout','skip');g=(await state()).g;
  assert.equal(g.leg,2);assert.equal(g.throws,0);assert.equal(g.stack.length,45);await shot('storm');
  await tap('settings');await tap('fleet');await shot('fleet');await tap('vessel',1);await tap('difficulty',1);await tap('random');await tap('reset');
  g=(await state()).g;assert.equal(g.ship,1);assert.equal(g.mode,1);assert.equal(g.coins,11);
  await tap('settings');await tap('daily');await tap('reset');assert.equal((await state()).g.daily,true);
  await tap('settings');await tap('tutorial');await tap('reset');await tap('hint');await tap('play');await tap('store');
  await tap('market');await shot('market');await tap('crate');await tap('crate-all');await tap('cache',0);await tap('lesson',2);await tap('close');await tap('chart');await tap('sailout','risk');
  g=(await state()).g;assert.equal(g.goal,630);assert.equal(g.items.length,1);assert.equal(g.levels[2],2);
  await tap('settings');await tap('atlas');await shot('atlas');assert.equal(await p.locator('.engraving path[d=undefined]').count(),0);
  await tap('settings');await tap('archive');await shot('archive');assert.equal((await state()).log.seen.length,1);
  await tap('close');
  await tap('settings');await tap('tutorial');await tap('reset');await tap('hint');await tap('play');await tap('store');
  await tap('yard');await tap('job','enchant');await tap('work',12);await shot('enchant');await tap('value',6);await tap('apply');
  assert.equal((await state()).g.deck[12].foil,6);
  await tap('job','rescue');await tap('salvage',0);await tap('apply');await tap('close');await tap('next');
  assert.equal((await state()).g.deck.length,53);
  assert.deepEqual(errors,[]);await c.close();console.log('PASS harbor',width,height);
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
