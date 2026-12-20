'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const width of [320,390,1280]){
   const page=await browser.newPage({viewport:{width,height:900},offline:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(path.resolve(__dirname,'../sim/design/index.html')).href);
   await page.screenshot({path:path.resolve(__dirname,'../output/playwright/review/design-'+width+'.png')});
   assert.equal(await page.evaluate(()=>document.body.scrollWidth),width);
   for(const plan of ['同花','对子','留牌','顺子']){
    await page.selectOption('#plan',plan);
    for(const m of [6,7,8,9,10,11,12,13,15,16]){
     await page.selectOption('#metric',String(m));
     assert.equal(await page.locator('#chart circle').count(),plan==='顺子'?1:3);
     assert.doesNotMatch(await page.locator('#chart').innerHTML(),/NaN|undefined/);
    }
   }
   await page.selectOption('#plan','同花');await page.selectOption('#metric','6');await page.locator('#leg').press('End');
   assert.match(await page.locator('#detail').textContent(),/91.61%.*84.61%.*75.86%/);
   for(const stop of ['3','9','15','21']){
    await page.selectOption('#stop',stop);assert.equal(await page.locator('#purchase tbody tr').count(),3);
   }
   for(const phase of ['2～6','9～14','19～24']){
    await page.selectOption('#phase',phase);
    for(const [kind,count] of [['单件',120],['整套',32],['逐件移除',160]]){
     await page.selectOption('#kind',kind);assert.equal(await page.locator('#gearTable tbody tr').count(),count);
    }
   }
   await page.fill('#find','镜像复制');assert.equal(await page.locator('#gearTable tbody tr').count(),5);
   assert.deepEqual(errors,[]);await page.close();console.log('Verified dashboard',width);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
