'use strict';
// Replay the real four-card SEA9 storm in both narrow and split layouts.
const assert=require("node:assert/strict"),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright'),F=require('../dist/fleet.js'),pilot=require('./pilot.cjs');
(async()=>{
const g=F.start('SEA9');
let ids;
for(const [name,...args] of pilot(g.seed).actions){
 if(name==='play'&&F.preview(g,...args).points===335616){ids=args[0];break}
 assert.ok(F[name](g,...args));
}
assert.equal(g.leg,11);assert.equal(F.preview(g,ids,true).steps.length,15);
const b=await chromium.launch({headless:true,...(fs.existsSync(chromium.executablePath())?{}:{channel:'chrome'})});
try{
 for(const [width,height] of [[430,932],[320,568],[844,390],[1280,800]]){
   const c=await b.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
   await c.addInitScript(g=>localStorage.setItem('night-passage:1',JSON.stringify({g,prefs:{sound:false,estimate:true}})),g);
   const page=await c.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
   const tap=(a,id)=>page.locator('[data-a="'+a+'"]'+(id==null?'':'[data-i="'+id+'"]')).first().tap();
   for(const id of ids)await tap('pick',id);
   await tap('boost');
   await page.evaluate(()=>{
     window.stats={overflow:{},hand:false,beats:[],total:false};
     function sample(){
       const beat=document.querySelector('.beat-l b')?.textContent||document.querySelector('.score-total small')?.textContent;
       if(beat){
         const cards=document.querySelectorAll('.card.in-play');
         stats.hand ||= cards.length===4&&!!document.querySelector('#fx canvas.wake');
         if(!stats.beats.includes(beat))stats.beats.push(beat);
         stats.total ||= document.querySelector('.score-total b')?.textContent==='+335,616';
         if(document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight+3){
           for(const el of document.querySelectorAll('#app *:not(svg *)')){
             const {left,right,bottom}=el.getBoundingClientRect();
             if(left<-.5||right>innerWidth+.5||bottom>innerHeight+3){
               stats.overflow[beat+' '+el.tagName+'.'+el.className]=[left,right,bottom].map(Math.round);
             }
           }
         }
       }
       if(!document.querySelector('dialog[open]'))requestAnimationFrame(sample);
     }sample();
   });
   await tap('play');
   await page.waitForSelector('#readout[data-stage=slam] .score-total b');
   assert.equal(await page.locator('.score-total b').textContent(),'+335,616');
   assert.ok(await page.locator('.score-total').evaluate(el=>getComputedStyle(el,'::before').backgroundImage.includes('crest.svg')));
   await page.screenshot({path:path.join(__dirname,'captures','sea9-crest-'+width+'.png')});
   await page.waitForSelector('dialog[open]',{timeout:10000});
   const stats=await page.evaluate(()=>window.stats);
   assert.deepEqual(stats.overflow,{},'score animation left the viewport at '+width+'px');
   console.log('PASS SEA9',width,height,'score and cleanup');
   assert.ok(stats.hand&&stats.total);
   assert.deepEqual(stats.beats,[...new Set(F.preview(g,ids,true).steps.map(x=>x.name)),'十倍狂潮']);
   assert.deepEqual(errors,[]);
   assert.equal(await page.locator('#fx>*').count(),0);
   assert.equal(await page.locator('.in-play').count(),0);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')).g.score),342532);
   await c.close();
 }
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
