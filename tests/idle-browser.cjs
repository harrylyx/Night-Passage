'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url'),F=require('../dist/fleet');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,
    isMobile:true,hasTouch:true,offline:true,reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  const tap=a=>page.locator('[data-a="'+a+'"]').first().tap();
  const running=()=>page.evaluate(()=>document.getAnimations()
    .filter(a=>a.playState==='running').map(a=>a.animationName||'transition'));
  const still=async ms=>{
    await page.waitForTimeout(ms);
    assert.deepEqual(await running(),[]);
  };
  const g=F.start('LUNA10');
  g.items=['heart','twins'];
  g.deck[g.hand[0]].foil=1;
  await page.addInitScript(g=>localStorage.setItem('night-passage:1',JSON.stringify({g,prefs:{sound:false}})),g);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
  assert.ok((await running()).includes('glint'));
  await still(2850);
  await tap('pick');
  assert.equal(await page.locator('#hand .picked').count(),1);
  assert.ok((await running()).includes('glint'));
  await tap('settings');
  await still(650);
  await tap('close');
  assert.ok((await running()).includes('glint'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await still(350);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await tap('clear');await tap('hint');await tap('play');
  await page.waitForSelector('.score-dial');
  await tap('skipScore');await page.waitForSelector('dialog[open]');
  await tap('store');
  await still(750);
  assert.equal(await page.locator('dialog h2').innerText(),'港口商店');
  assert.deepEqual(errors,[]);
  console.log('PASS idle, selection, dialog, reduced motion, skip and store');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
