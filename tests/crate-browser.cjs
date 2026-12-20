'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),F=require('../dist/fleet'),pilot=require('./pilot.cjs');
const url=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
const screenshots=path.join(__dirname,'captures');
fs.mkdirSync(screenshots,{recursive:true});
const clean=()=>{
 const g=F.start('CRATE3');
 for(const [a,...args] of pilot('CRATE3').actions){F[a](g,...args);if(a==='store')return g;}
 throw new Error('Expected first clean game store fixture');
};
(async()=>{
 const b=await chromium.launch({headless:true,...(!fs.existsSync(chromium.executablePath())?{channel:'chrome'}:{})});
 try{
 const begin=async(width,height,mode='no-preference',opts=null)=>{
  const c=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:mode});
  await c.addInitScript(({opts})=>{
   window.audioTaps=0;const original=AudioContext.prototype.createOscillator;
   AudioContext.prototype.createOscillator=function(){window.audioTaps++;return original.call(this)};
   if(opts&&!localStorage.getItem('night-passage:1'))localStorage.setItem('night-passage:1',JSON.stringify(opts));
  },{opts});
  const p=await c.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4500);
  await p.goto(url);
  const tap=async(a,i)=>p.locator((await p.locator('dialog[open]').count()?'dialog ':'main ')+'button[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).filter({visible:true}).first().tap();
  const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')).g);
  const fit=()=>p.evaluate(()=>{const d=document.getElementById('sheet');return document.documentElement.scrollWidth===innerWidth&&(!d.open||d.scrollWidth<=d.clientWidth+1);});
  const shot=n=>p.screenshot({path:path.join(screenshots,'quality-'+n+'-'+width+'.png')});
  return {c,p,errors,tap,state,fit,shot};
 };
 for(const [w,h] of [[320,568],[390,844]]){
  const {c,p,tap,state,errors,fit,shot}=await begin(w,h);
  await tap('hint');await tap('play');await p.locator('dialog[open] button[data-a=store]').waitFor();await tap('store');
  const before=await state();assert.equal(before.score,300);assert.equal(before.coins,10);
  assert.ok(await fit());
  const gear=before.stock.filter(item=>item?.type==='relic');
  assert.equal(gear.length,6); // Five standard offers and the extra random slot.
  assert.equal(await p.locator('.goods[data-tool] .build-hint').count(),gear.length);
  for(const x of await p.locator('.goods[data-tool]').all()){
    const id=await x.getAttribute('data-tool');
    assert.equal(await x.locator('.quality-tag').innerText(),F.qualities[F.quality[id]][0]);
  }
  await shot('shop');
  await tap('market');await tap('crate');
  assert.equal(await p.locator('.crate-sealed').count(),3);
  assert.equal(await p.locator('button[data-a="cache"]').count(),0);
  assert.deepEqual(await state(),before);
  await tap('crate-next');
  await p.locator('.crate-sealed.cracking').waitFor();
  await p.locator('.crate-row.q3').waitFor();
  assert.equal(await p.locator('.crate-row').count(),1);
  assert.equal(await p.locator('.crate-row .quality-tag').innerText(),'传说');
  assert.deepEqual(await state(),before);
  await tap('crate-all');
  assert.equal(await p.locator('.crate-row').count(),3);assert.ok(await fit());
  await shot('crate');
  await tap('cache',0);
  const after=await state();
  assert.equal(after.coins,before.coins-6);assert.equal(after.crate,true);assert.deepEqual(after.items,[F.gifts(before)[0]]);
  await p.reload();await tap('market');assert.equal(await p.locator('button[data-a="crate"]').count(),0);
  await tap('close');await tap('relics');assert.equal(await p.locator('.gear-item .quality-tag').innerText(),'传说');
  await tap('item',0);assert.equal(await p.locator('.gear-desc .quality-tag').innerText(),'传说');assert.ok(await fit());
  await tap('close');await tap('next');await tap('settings');await tap('atlas');
  assert.equal(await p.locator('details.atlas-group').count(),4);
  assert.deepEqual(await p.locator('details.atlas-group').evaluateAll(es=>es.map(x=>x.querySelectorAll('[data-tool]').length)),[43,34,29,14]);
  assert.equal(await p.locator('.atlas-group [data-tool="heart"] .quality-tag').textContent(),'传说');
  await p.locator('summary').last().tap();assert.ok(await fit());await shot('atlas');
  assert.deepEqual(errors,[]);await c.close();
  console.log('PASS 2.3 normal shop, hints, step/crate skip, claim once, bag, atlas, no overflow:',w);
 }
 {
  const g=clean();assert.deepEqual(F.gifts(g),['chain','maps','geyser']);
  const {c,p,tap,state,fit,shot,errors}=await begin(390,844,'no-preference',{g,prefs:{bgm:false,sound:true}});
  await tap('market');await tap('crate');await tap('crate-next');await p.locator('.crate-row.q3').waitFor();
  await tap('crate-next');
  const n=await p.evaluate(()=>audioTaps);
  await tap('crate-next');await p.locator('.crate-row.q2').waitFor();
  assert.equal(await p.locator('.crate-row.q2').evaluate(e=>getComputedStyle(e).animationName),'crate-epic');
  assert.ok((await p.evaluate(()=>audioTaps))-n>=10,'two synthesized epic tones');
  assert.ok(await fit());await shot('all-tiers');assert.deepEqual(await state(),g);
  assert.deepEqual(errors,[]);await c.close();
 }
 for(const [mode,fast] of [['reduce',false],['no-preference',true]]){
  const g=clean();
  const {c,p,tap,state,fit,errors}=await begin(320,568,mode,{g,prefs:{sound:false,bgm:false,fast}});
  await tap('market');await tap('crate');
  if(!fast)await tap('crate-next');
  assert.ok(await p.locator('.crate-row.q3').count());
  assert.equal(await p.locator('.crate-row.q3').evaluate(e=>getComputedStyle(e).animationName),'none');
  assert.equal(await p.evaluate(()=>audioTaps),0);
  assert.deepEqual(await state(),g);assert.ok(await fit());assert.deepEqual(errors,[]);await c.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
