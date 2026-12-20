'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const F=require('../dist/fleet'),key='night-passage:1';
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const [width,height] of [[320,568],[390,844],[1280,800],[844,390]]){
   const page=await browser.newPage({viewport:{width,height},offline:true,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4000);
   await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
   const load=async g=>{
    await page.evaluate(([k,g])=>localStorage.setItem(k,JSON.stringify({g,prefs:{sound:false,fast:true}})),[key,g]);
    await page.reload();await page.evaluate(()=>document.fonts.ready);
   };
   const tap=async(a,i)=>{
    const root=await page.locator('dialog[open]').count()?'dialog':'main';
    await page.locator(root+' button[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).first().click();
   };
   const g=F.start('WIND33');g.weather[8]='headwind';
   Object.assign(g,{leg:26,maxLeg:26,goal:F.target(g,26),hazard:'headwind',tide:3,hand:[0,2,5,8,11,27,38,44]});
   g.stack=g.deck.map(c=>c.id).filter(id=>!g.hand.includes(id));g.breeze=1;g.levels[5]=22;
   const ids=g.hand.slice(0,5),p=F.preview(g,ids,true);
   await load(g);
   assert.match(await page.locator('.warning').innerText(),/五张须乘风/);
   await tap('route');assert.match(await page.locator('dialog').innerText(),/100 倍降至 5 倍/);await tap('close');
   for(const id of ids)await tap('pick',id);
   const play=page.locator('[data-a=play]');
   assert.ok(await play.isDisabled());
   assert.match(await page.locator('#readout').innerText(),/点乘风/);
   await tap('boost');
   assert.ok(await play.isEnabled());assert.equal(await page.locator('#readout strong').textContent(),'+'+F.fmt(p.points));
   assert.match(await page.locator('.outlook').innerText(),/逆风 ×0.05/);
   const bad=await page.evaluate(()=>[...document.querySelectorAll('.warning,.outlook,.forecast,.pairs,#buttons button')].filter(e=>(e.tagName!=='BUTTON'&&e.scrollWidth>e.clientWidth+1)||e.getBoundingClientRect().bottom>innerHeight+1||e.getBoundingClientRect().right>innerWidth||e.getBoundingClientRect().left<0).map(e=>[e.id,e.className,e.clientWidth,e.scrollWidth,e.getBoundingClientRect().bottom]));

   await page.screenshot({path:path.resolve(__dirname,'../output/playwright/crosswind/game-'+width+'.png')});
   assert.deepEqual(bad,[],width+' layout: '+bad);
   await tap('breakdown');assert.match(await page.locator('.calculation').innerText(),/逆风.*×0.05/s);await tap('close');
   await tap('play');await page.reload();
   const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
   assert.equal(saved.g.tide,0);assert.equal(saved.g.used,3);assert.equal(saved.g.score,p.points);
   await tap('review');assert.match(await page.locator('.calculation').innerText(),/逆风.*×0.05/s);
   assert.deepEqual(errors,[]);await page.close();console.log('PASS',width);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
