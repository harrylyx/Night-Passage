'use strict';
// Exercise the published ZIP, including real save/reload through file://.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'passage-release-'));
 const launch=async()=>{
  execFileSync('unzip',['-q',path.resolve(__dirname,'../Night-Passage-Release.zip'),'-d',dir]);
  const browser=await chromium.launch({channel:'chrome'});
  try{
   for(const [width,height] of [[320,568],[390,844],[1280,800]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,offline:true,reducedMotion:'reduce'});
    page.setDefaultTimeout(4000);
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')).g);
    const button=(a,i)=>page.locator('dialog[open] button[data-a="'+a+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
    const tap=async(a,i)=>{
     if(await page.locator('dialog[open]').count())await button(a,i).first().tap();
     else await page.locator('main button[data-a="'+a+'"]').first().tap();
    };
    const shot=async name=>{
     const clipped=await page.evaluate(()=>[...document.querySelectorAll('dialog[open],.pickrow,.row,.foot')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className));
     assert.deepEqual(clipped,[]);
     await page.screenshot({path:path.resolve(__dirname,'../output/playwright/release/'+name+'-'+width+'.png')});
    };
    await page.goto(pathToFileURL(path.join(dir,'index.html')).href);
    await tap('settings');assert.match(await page.locator('dialog').innerText(),/3\.3\.1 逆风航路/);await tap('close');
    await tap('hint');await tap('play');await tap('store');await tap('yard');
    assert.match(await button('job','dye').innerText(),/每港限染一次/);
    await tap('job','dye');await tap('work',0);await tap('value',1);await shot('confirm');
    assert.match(await page.locator('dialog').innerText(),/13 → 12 张.*13 → 14 张.*8 金币/s);
    assert.equal(await button('apply').locator('.cash').evaluate(el=>getComputedStyle(el).color),'rgb(64, 32, 15)');
    assert.equal((await state()).coins,10);
    await tap('apply');await shot('used');
    const g=await state();
    assert.equal(g.coins,8);assert.equal(g.repairs,1);assert.equal(g.dyes,1);assert.equal(g.labLog,undefined);
    await tap('close');await tap('reroll');await page.reload();await tap('yard');
    assert.ok(await button('job','dye').isDisabled());
    assert.match(await button('job','dye').innerText(),/本港已染色/);
    await tap('job','rank');await tap('work',0);await tap('value',14);await tap('apply');
    assert.equal((await state()).coins,0);assert.equal((await state()).repairs,2);
    await tap('close');await tap('next');
    const next=await state();assert.equal(next.dyes,undefined);assert.equal(next.deck[0].s,1);
    assert.equal(next.deck[0].r,14);assert.deepEqual(errors,[]);
    await page.close();console.log('PASS offline release',width);
   }
  }finally{await browser.close()}
 };
 try{await launch()}finally{fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
