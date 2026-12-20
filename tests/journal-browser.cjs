'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),F=require('../dist/fleet');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[844,390],[1280,800]]){
  const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3200);
  const key='night-passage:1';
  const state=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const shot=name=>p.screenshot({path:path.resolve(__dirname,'../output/playwright/journal/'+name+'-'+width+'.png')});
  const load=async dir=>{
   await p.goto(pathToFileURL(path.resolve(__dirname,'../'+dir+'/index.html')).href);
   await p.evaluate(()=>document.fonts.ready);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('nav button,.brand')].every(b=>b.scrollHeight<=b.clientHeight+1&&b.getBoundingClientRect().right<=innerWidth)));
  };
  const tap=async(a,i)=>{
   const scope=await p.locator('dialog[open]').count()?'dialog ':'main ';
   await p.locator(scope+'button[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).first().tap();
   const overflow=await p.evaluate(()=>[...document.querySelectorAll('dialog[open],.log-stats div,.medal,.log-notice,.rule')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.className));
   assert.deepEqual(overflow,[],a+' '+width+' '+overflow);
  };
  await load('dist');await shot('table');
  await tap('archive');assert.match(await p.locator('.log-hero').innerText(),/打出第一手/);
  await tap('archive','badges');assert.equal(await p.locator('.medal').count(),18);
  await tap('archive','runs');assert.match(await p.locator('dialog').innerText(),/结束航程后/);await tap('close');
  await tap('hint');await tap('play');await shot('unlock');
  assert.match(await p.locator('.log-notice').innerText(),/扬帆起航/);
  await tap('archive','latest');await shot('badges');
  assert.equal(await p.locator('.earned').count(),1);
  await tap('archive','best');await shot('best');
  assert.match(await p.locator('.log-hero').innerText(),/300.*葫芦.*LUNA10/s);
  await p.locator('.log-tabs ~ details summary').first().tap();
  assert.match(await p.locator('details').first().innerText(),/葫芦.*300/s);
  await tap('close');assert.equal(await p.locator('.log-notice').count(),0);
  await p.reload();assert.deepEqual((await state()).log.badges,['扬帆起航']);
  await tap('settings');await tap('tutorial');await tap('reset');
  await tap('hint');await tap('play');assert.equal(await p.locator('.log-notice').count(),0);
  await tap('archive');await tap('archive','runs');assert.match(await p.locator('.rule').first().innerText(),/LUNA10.*300/s);
  const g=F.start('LUNA10');g.levels[6]=50;
  await p.evaluate(([k,g])=>{const s=JSON.parse(localStorage.getItem(k));s.g=g;localStorage.setItem(k,JSON.stringify(s))},[key,g]);
  await p.reload();await tap('hint');await tap('play');
  assert.match(await p.locator('.log-notice').innerText(),/新纪录.*300.*万分浪潮/s);await shot('new-record');
  await tap('archive','latest');assert.match(await p.locator('.medal.fresh').innerText(),/万分浪潮/);
  await tap('archive','best');assert.match(await p.locator('.log-hero').innerText(),/132,600.*点 × .*倍/s);
  if(width===390){
   await tap('close');await tap('store');
   const port=await state();Object.assign(port.g,{leg:2,rig:2,coins:40});
   await p.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key,port]);
   await p.reload();await tap('refitShip');
   assert.match(await p.locator('.log-notice').innerText(),/全副武装/);
   await tap('archive','latest');assert.match(await p.locator('.fresh').innerText(),/全副武装/);
   await tap('close');assert.equal((await state()).g.coins,8);
   await p.reload();assert.equal(await p.locator('.log-notice').count(),0);
  }
  const release=await state();await load('dist-dev');await shot('dev-table');await tap('archive');
  assert.match(await p.locator('.log-hero').innerText(),/打出第一手/);
  assert.deepEqual(await state(),release);assert.deepEqual(errors,[]);await p.close();console.log('PASS journal',width,height);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
