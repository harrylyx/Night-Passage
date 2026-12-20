'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),F=require('../dist/fleet');
const game=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
const g=F.start('LUNA10');
g.items=['sovereign','chorus','siren','ice','lantern','relay'];
g.licenses=[0,1];g.finish.sovereign=3;g.hand=[0,1,2,3,4,5,6,7,8,9];g.stack=g.deck.map(c=>c.id).slice(10);
for(const id of g.hand.slice(1))Object.assign(g.deck[id],{r:13,s:1,temper:1,mark:1,foil:4});
const score=F.preview(g,[0]).points;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 for(const [width,height] of [[320,568],[390,844],[1280,800]]){
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:2,reducedMotion:width===390?'no-preference':'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
  await p.addInitScript(g=>localStorage.setItem('night-passage:1',JSON.stringify({g,prefs:{sound:false}})),g);
  await p.goto(game);await p.evaluate(()=>document.fonts.ready);
  const shot=label=>p.screenshot({path:path.resolve(__dirname,'../output/playwright/score-'+label+'-'+width+'.png')});
  const check=async selector=>{
    const el=p.locator(selector).first();await el.waitFor();
    const result=await el.evaluate(badge=>{
      const parent=badge.parentElement,style=getComputedStyle(badge),main=getComputedStyle(parent);
      const r=badge.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(parent.firstChild);
      const text=range.getBoundingClientRect();
      return {text:badge.textContent,font:style.fontSize,main:main.fontSize,aligned:Math.abs(text.bottom-r.bottom)<r.height*.35,visible:text.left>=0&&r.right<=innerWidth,bg:style.backgroundImage};
    });
    assert.match(result.text,/^e\d+$/);assert.equal(result.font,result.main);
    assert.ok(result.aligned&&result.visible&&result.bg.includes('gradient'),selector+JSON.stringify(result));
  };
  await p.locator('[data-a=pick][data-i="0"]').click();
  await check('#readout strong .score-exp');await shot('preview');
  await p.locator('[data-a=breakdown]').click();await check('dialog strong .score-exp');
  await p.locator('dialog [data-a=close]').first().click();
  await p.locator('[data-a=play]').click();
  if(width===390){
    await check('#readout .mult .score-exp');
    await check('[data-stage=total] .score-total b .score-exp');await shot('roll');
  }
  await check('dialog .summary .score-exp');
  assert.equal(await p.locator('dialog .summary').textContent(),F.fmt(score));
  await check('#digits .score-exp');
  await shot('finish');assert.deepEqual(errors,[]);await p.close();
  console.log('PASS',width,score,F.fmt(score));
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
