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
   await page.waitForTimeout(350);
   const want=F.preview(g,ids,true);
   await page.evaluate(()=>{
     const q=s=>document.querySelector(s),box=e=>e.getBoundingClientRect();
     const dial=q('#readout'),bounds=box(dial);
     const hand=[...q('#hand').children],slots=[...document.querySelectorAll('#perks .slot')];
     const original=[...hand,...slots].map(el=>[el,el.offsetTop,el.offsetLeft]);
     const stats=window.stats={beats:[],issues:[],lit:false,total:'',samples:0};
     const issue=key=>{if(!stats.issues.includes(key))stats.issues.push(key)};
     function sample(){
       if(q('.score-dial')){
         stats.samples++;
         const r=box(dial);
         if(dial!==q('.right #readout')||['x','y','width','height'].some(k=>Math.abs(r[k]-bounds[k])>1))issue('dial moved');
         if(q('#fx>*,canvas:not(.score-fire),.theatre,.score-pop,.fx-flash'))issue('overlay');
         for(const fire of document.querySelectorAll('canvas.score-fire')){
           const b=box(fire);
           if(!dial.contains(fire)||b.left<r.left||b.right>r.right||b.top<r.top||b.bottom>box(q('.score-note')).top+1)issue('fire bounds '+[b.left-r.left,r.right-b.right,b.top-r.top,box(q('.score-note')).top-b.bottom].map(Math.round));
         }
         if(getComputedStyle(q('#app')).transform!=='none')issue('camera');
         if(document.documentElement.scrollWidth>innerWidth)issue('scroll');
         if(q('.score-note').scrollWidth>q('.score-note').clientWidth)issue('caption');
         if(document.querySelectorAll('[data-hit=active]').length>1)issue('multiple active sources');
         const index=q('.score-dial').dataset.step;
         if(index!=null&&stats.beats.at(-1)?.index!==+index)stats.beats.push({
           index:+index,chip:q('.chip').textContent,mult:q('.mult').textContent,label:q('.score-note span').textContent
         });
         if(q('.score-total'))stats.total=q('.score-total b').textContent;
         if(getComputedStyle(q('.beacon')).opacity>.9)stats.lit=true;
         for(const el of document.querySelectorAll('.score-dial b,.score-note span,.score-note strong,.equation i')){
           const b=box(el);
           if(b.left<r.left||b.right>r.right||b.top<r.top-1||b.bottom>r.bottom+1)issue('clipped '+el.textContent);
           if(el.matches('i')&&Math.abs((b.left+b.right-r.left-r.right)/2)>1)issue('off-center ×');
         }
         for(const [el,top,left] of original){
           if(!el.isConnected||el.offsetLeft!==left||el.offsetTop!==top)issue('grid reordered');
           if(dial.dataset.stage!=='collect'&&getComputedStyle(el).opacity<.58)issue('hidden card');
           const b=box(el);
           if(b.left< -1||b.right>innerWidth+1||b.bottom>innerHeight+1||b.top< -1)issue('source out of view');
         }
       }
       requestAnimationFrame(sample);
     }
     requestAnimationFrame(sample);
   });
   await tap('play');
   await page.waitForFunction(()=>document.querySelector('[data-stage="total"]'));
   assert.equal(await page.locator('.score-total b').textContent(),'335,616');
   assert.equal(await page.locator('.score-note').textContent(),'本手得分 · 十倍狂潮');
   await page.waitForTimeout(510);
   await page.screenshot({path:path.join(__dirname,'captures','sea9-crest-'+width+'.png')});
   await page.waitForSelector('dialog[open]',{timeout:10000});
   const stats=await page.evaluate(()=>window.stats);
   assert.deepEqual(stats.issues,[],width+'px');
   assert.ok(stats.lit&&stats.samples>30);
   assert.deepEqual(stats.beats,want.steps.map((s,index)=>({index,chip:F.fmt(s.a),mult:F.fmt(s.b),label:s.name})));
   assert.equal(stats.total,'335,616');
   assert.deepEqual(errors,[]);
   assert.equal(await page.locator('#fx>*,.score-dial,[data-hit],.collected,.landfall').count(),0);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')).g.score),342532);
   console.log('PASS SEA9',width,height,stats.samples,'frames, anchored geometry and cleanup');
   await c.close();
 }
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
