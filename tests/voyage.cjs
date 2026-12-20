'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const pilot=require('./pilot.cjs');
const F=require('../dist/fleet.js');
(async()=>{
 const b=await chromium.launch({headless:true,...(!fs.existsSync(chromium.executablePath())?{channel:'chrome'}:{})});
 try{
 const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const page=await c.newPage(), errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
 const snap=async label=>page.screenshot({path:path.resolve(__dirname,'captures','voyage-'+label+'.png')});
 const go=async(a,i)=>{
   const selector='button[data-a="'+a+'"]'+(i===undefined?'':'[data-i="'+i+'"]');
   const target=page.locator(selector).first();
   assert.ok(await target.isEnabled(),selector);
   await target.evaluate(el=>el.click());
 };
 page.setDefaultTimeout(1600);
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')).g);
 const {actions,g}=pilot('LUNA10');let j=0,storms=0;
 for (const [a,k,s] of actions){
   if(a==='play'||a==='discard'){
     if(s)await go('boost');
     for(const id of k)await go('pick',id);
     await go(a);
   }else if(a==='shift'||a==='sell'){
     await go('relics');
     await page.locator('dialog [data-a="item"][data-i="'+k+'"]').evaluate(el=>el.click());
     if(a==='shift'){await go('shift',s);await go('close');}
     else await go('sell',k);
   }else await go(a,k);
   const current=await state();
   if(a==='next'){
     if(current.hazard)storms++;
     if(current.leg===11||current.leg===23){await snap(current.leg);await page.reload();assert.deepEqual(await state(),current);}
   }
   j++;
 }
 assert.deepEqual(await state(),g);assert.equal(g.status,'victory');assert.equal(storms,8);
 await snap('victory');
 await page.locator('dialog .log-links [data-a=archive]').click();
 const log=await page.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')).log);
 assert.equal(log.records.hand.value,g.record);
 assert.equal(log.records.stage,Math.max(...g.history.map(hit=>hit.score)));
 assert.ok(log.badges.includes('日出之约'));
 const top=await page.locator('.log-hero').innerText();
 assert.ok(top.includes(F.fmt(g.record))&&top.includes('触发船具'));
 await snap('best');await page.locator('dialog [data-i=badges]').click();await snap('badges');
 await go('close');
 await go('store');await go('next');assert.equal((await state()).leg,24);
 await go('settings');await go('tutorial');await go('reset');
 await go('pick',16);await go('discard');assert.equal((await state()).throws,2);
 for(let i=0;i<4;i++){await go('pick',(await state()).hand[0]);await go('play');}
 assert.equal((await state()).status,'lost');await go('retry');assert.deepEqual(await state(),F.start('LUNA10'));
 await go('hint');await go('play');await go('store');await go('buy',5);await go('foil',12);await go('confirm');
 assert.equal((await state()).deck[12].foil,3);
 await go('reroll');assert.equal((await state()).coins,0);
 await go('next');await go('settings');
 await page.fill('#seed','new1');await go('custom');await go('reset');assert.deepEqual(await state(),F.start('NEW1'));
 assert.deepEqual(errors,[]);
 console.log('PASS', {j,storms,maxLeg:g.maxLeg,final:g.score,record:g.record,items:g.items,coins:g.coins,extra:'resume, endless, fail, retry, foil, reroll, custom seed'});
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
