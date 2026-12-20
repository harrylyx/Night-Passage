'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const [width,height] of [[390,844],[320,568],[1280,800]]){
   const page=await browser.newPage({viewport:{width,height},offline:true,reducedMotion:'reduce'});
   page.setDefaultTimeout(4500);
   const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   const state=arm=>page.evaluate(a=>JSON.parse(localStorage.getItem('night-passage:lab:1:'+a)).g,arm);
   const tap=async(a,i)=>{
    const root=await page.locator('dialog[open]').count()?'dialog':'main';
    await page.locator(root+' button[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).first().click();
   };
   async function shot(name){
    await page.evaluate(()=>document.fonts.ready);
    const bad=await page.evaluate(()=>[...document.querySelectorAll('dialog[open],.pickrow,.sheet-head,header,.stock-top,.foot')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className));
    assert.deepEqual(bad,[],name+width);
    await page.screenshot({path:path.resolve(__dirname,'../output/playwright/review/lab-'+name+'-'+width+'.png')});
   }
   async function change(arm){
    await Promise.all([page.waitForURL('**/*arm='+arm+'&*'),tap('condition',arm)]);
    await page.locator('#arm').filter({hasText:'试玩 '+arm}).waitFor();
   }
   async function dye(id,price){
    await tap('job','dye');await tap('work',id);await tap('value',1);
    assert.match(await page.locator('[data-a=apply]').innerText(),new RegExp(String(price)));await tap('apply');
   }
   await page.goto(pathToFileURL(path.resolve(__dirname,'../dist-lab/index.html')).href);
   await shot('panel');
   for(const code of ['A','B','C']){
    if(code==='A')await tap('close');else await change(code);
    await tap('hint');await tap('play');await tap('store');await tap('yard');
    await dye(0,2);await page.reload();await tap('yard');await shot('yard'+code);
    const second=page.locator('[data-a=job][data-i=dye]');
    assert.equal(await second.isDisabled(),code==='C');
    if(code==='C'){
     await tap('job','remove');await tap('work',1);await tap('apply');
    }else await dye(1,code==='B'?6:2);
    const g=await state(code);
    assert.equal(g.coins,code==='B'?2:6);
    assert.equal(g.dyes,code==='C'?1:2);
    assert.deepEqual(g.labLog.map(x=>x.op),['play','store','yard','yard']);
    await tap('close');await tap('lab');
    const [download]=await Promise.all([page.waitForEvent('download'),tap('downloadLab')]);
    const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
    assert.equal(data.arm,code);assert.deepEqual(data.events,g.labLog);
   }
   await change('B');await page.locator('[data-a=next]').waitFor();assert.equal((await state('B')).coins,2);
   await tap('next');assert.equal((await state('B')).dyes,undefined);
   await tap('lab');await change('A');assert.equal((await state('A')).coins,6);
   await tap('lab');await tap('sample');await tap('lab');assert.equal((await state('A')).coins,6);
   await tap('sample');await tap('loadSample');await shot('sample');
   const sample=await state('A');
   assert.equal(sample.coins,13);assert.equal(sample.leg,14);assert.equal(sample.levels[5],11);
   assert.equal(sample.deck.filter(c=>c.s===1).length,29);assert.equal(sample.labLog.length,1);
   await tap('lab');await change('C');await tap('lab');await tap('sample');await tap('loadSample');
   assert.deepEqual(await state('C'),sample);await tap('next');assert.equal((await state('C')).leg,15);
   assert.equal(await page.evaluate(()=>localStorage.getItem('night-passage:1')),null);
   assert.deepEqual(errors,[]);await page.close();console.log('Verified playtest',width);
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
