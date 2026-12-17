'use strict';
// Replay an entire tide-and-flush voyage. The browser has no injected cards, money or progress.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const F=require('../dist/fleet'),{run,plans}=require('./routes.cjs');
const actions=[];
for(const name of ['store','next','buy','sell','shift','play','discard','supply','encounter','yard','refitShip']){
 const fn=F[name];F[name]=(g,...args)=>{
  const r=fn(g,...args);if(r)actions.push([name,...args]);return r;
 };
}
const game=run(plans[5],'SEA3');
(async()=>{
 const b=await chromium.launch({headless:true,...(fs.existsSync(chromium.executablePath())?{}:{channel:'chrome'})});
 try{
 const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(1500);await p.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
 const go=async(a,i)=>p.evaluate(([a,i])=>{
  const root=document.querySelector('dialog[open]')||document.querySelector('main');
  const button=root.querySelector('[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]'));
  if(!button||button.disabled)throw Error(a+' '+i+' '+root.innerText);button.click();
 },[a,i]);
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')));
 await go('settings');await p.fill('#seed',game.seed);await go('custom');await go('reset');
 for(const [a,k,x,y] of actions){
  switch(a){
   case 'discard':case 'play':
    if(x)await go('boost');
    for(const id of k)await go('pick',id);
    await go(a);break;
   case 'supply':await go('market');await go(k,x);await go('close');break;
   case 'encounter':await go('chart');await go('event',k??0);await go('close');break;
   case 'yard':
    await go('yard');await go('job',k);await go('work',x);
    if(y!=null)await go('value',y);
    await go('apply');await go('close');break;
   case 'sell':case 'shift':
    await go('relics');await go('item',k);
    if(a==='shift'){await go('shift',x);await go('close');}else await go('sell',k);
    break;
   default:await go(a,k);
  }
 }
 await p.reload();
 const {g,log}=await state();
 assert.deepEqual(g,game);assert.equal(g.status,'victory');assert.equal(log.furthest,24);assert.equal(log.runs.length,1);
 await go('settings');await go('fleet');assert.equal(await p.locator('[data-a=vessel]:disabled').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS',g.seed,actions.length,'moves',g.edits,'refits',g.items,g.score,'points',log.badges);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
