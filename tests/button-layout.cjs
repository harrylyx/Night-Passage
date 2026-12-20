'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),F=require('../dist/fleet');

// Keep actual button geometry under test, including the last row of a partial grid.
async function check(page,selector,count,columns){
 const buttons=page.locator(selector);
 const rects=await buttons.evaluateAll(els=>els.map(el=>{
   const {x,y,width,height}=el.getBoundingClientRect();
   return {x,y,width,height,overflow:el.scrollWidth-el.clientWidth};
 }));
 const label=selector+' at '+page.viewportSize().width;
 assert.equal(rects.length,count,label);
 const near=(a,b)=>assert.ok(Math.abs(a-b)<.1,label+' expected '+a+' ≈ '+b);
 for(const [i,r] of rects.entries()){
   assert.ok(r.width>0&&r.height>0&&r.overflow<=1,label);
   near(r.width,rects[0].width);
   near(r.height,rects[0].height);
   near(r.x,rects[i%columns].x);
   near(r.y,rects[i-i%columns].y);
   if(i%columns)assert.ok(r.x>=rects[i-1].x+rects[i-1].width,label);
 }
 return rects.map(r=>r.x);
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const [width,height,dir] of [[320,568,'dist'],[390,844,'dist-dev'],[430,932,'dist'],[844,390,'dist-dev'],[1280,800,'dist']]){
   const page=await browser.newPage({viewport:{width,height},offline:true,reducedMotion:'reduce'});
   page.setDefaultTimeout(3000);
   const key=dir==='dist'?'night-passage:1':'night-passage:dev:1';
   await page.goto(pathToFileURL(path.resolve(__dirname,'..',dir,'index.html')).href);
   const load=async g=>{
     await page.evaluate(([key,g])=>localStorage.setItem(key,JSON.stringify({g,prefs:{sound:false}})),[key,g]);
     await page.reload();await page.evaluate(()=>document.fonts.ready);
   };
   const tap=async(a,i)=>{
     const scope=await page.locator('dialog[open]').count()?'dialog':'main';
     await page.locator(scope+' button[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).first().click();
   };
   const columns=selector=>check(page,selector,2,2);
   const footer=()=>columns('dialog .foot button');
   const game=F.start('LUNA10');game.tide=6;await load(game);
   await tap('hint');await tap('boost');await columns('#buttons button');
   await tap('settings');
   const settings=await check(page,'.moves button',6,2);
   assert.deepEqual(settings.slice(0,4),await check(page,'.options button:not([data-a=shake])',4,2));
   await tap('close');await tap('route');await footer();await tap('close');
   F.play(game,game.hand.filter(i=>[5,13].includes(game.deck[i].r)));
   assert.ok(F.store(game));game.coins=90;game.items=['heart','portrait'];await load(game);
   assert.deepEqual(await columns('.charters button'),await footer());
   await check(page,'.goods .price',game.stock.length,1);
   await tap('inspect',0);
   await check(page,'.polish button',3,3);
   assert.deepEqual(await columns('.moves button'),await footer());
   await tap('close');await tap('market');
   await check(page,'.lessons button',F.hands.length,width>=430?3:2);
   await tap('close');
   for(const [job,count,n] of [['rank',13,width>=430?7:5],['dye',4,4],['enchant',6,1]]){
     await tap('yard');await tap('job',job);await tap('work',24);
     await check(page,'.choices button',count,n);await tap('close');
   }
   await page.close();console.log('PASS button alignment',width,height,dir);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
