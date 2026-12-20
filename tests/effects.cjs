'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict'),pilot=require('./pilot.cjs');
const url=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
const captures=path.resolve(__dirname,'captures');
const actions=pilot('LUNA10').actions, Fleet=require('../dist/fleet.js');
fs.mkdirSync(captures,{recursive:true});
(async()=>{
const b=await chromium.launch({headless:true,...(fs.existsSync(chromium.executablePath())?{}:{channel:'chrome'})});
try{
 const mobile=async(w,h,motion='no-preference',prefs={})=>{
   const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true,reducedMotion:motion});
   await c.addInitScript(({prefs})=>{
     if(Object.keys(prefs).length&&!localStorage.getItem('night-passage:1'))localStorage.setItem('night-passage:1',JSON.stringify({prefs}));
     const obs=window.fxObserver={contexts:0,events:0,triangle:0,peaks:[],errors:[],transfer:false,punches:[],samples:[],numbers:[]};
     const animate=Element.prototype.animate;
     Element.prototype.animate=function(...args){
       const a=animate.apply(this,args);
       if(this.matches('.card[data-hit]')){
         const frames=a.effect.getKeyframes();
         obs.punches.push({id:Number(this.dataset.i),duration:a.effect.getTiming().duration,frames});
       }
       return a;
     };
     const sample=()=>{
       const cards=[...document.querySelectorAll('.card[data-hit]')];const v=visualViewport;
       if(cards.length)obs.samples.push([document.documentElement.scrollWidth,innerWidth,Math.min(...cards.map(c=>c.getBoundingClientRect().left)),Math.max(...cards.map(c=>c.getBoundingClientRect().right)),v.width]);
       if(document.querySelector('.busy')){
         const p=document.querySelector('.equation .chip'),q=document.querySelector('.equation .mult');
         const score=document.querySelector('#digits'),track=document.querySelector('.track>div');
         obs.numbers.push([p?.textContent,q?.textContent,score?.textContent,track?.style.width]);
       }
       requestAnimationFrame(sample);
     };
     requestAnimationFrame(sample);
     const R=AudioContext;
     class TestAudio extends R {
       constructor(){
         super();
         obs.contexts++;obs.context=this;
       }
       createOscillator(){
         const o=super.createOscillator(),start=o.start.bind(o);
         o.start=(...args)=>{
           obs.events++;obs.triangle+=Number(o.type==='triangle');return start(...args);
         };
         return o;
       }
       createDynamicsCompressor(){
         const d=super.createDynamicsCompressor(),x=this.createMediaStreamDestination();
         d.connect(x);
         obs.stream=x.stream;
         return d;
       }
     }
     window.AudioContext=TestAudio;
     addEventListener('DOMContentLoaded',()=>{
       const el=document.getElementById('fx');
       new MutationObserver(()=>{obs.peaks.push(el.children.length);obs.transfer ||= !!el.querySelector(".fx-transfer");}).observe(el,{childList:true});
     });
   },{prefs});
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);await p.goto(url);
   return {c,p,errors};
 };
 const tap=async(p,a,id)=>{
   const sel='button[data-a="'+a+'"]'+(id==null?'':'[data-i="'+id+'"]');
   await p.locator(sel).first().tap();
 };
 const score=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')).g.score);
 const obs=p=>p.evaluate(()=>{const o=fxObserver;return {state:o.context?.state||null,contexts:o.contexts,events:o.events,triangle:o.triangle,peak:Math.max(0,...o.peaks)};});
 const punches=p=>p.evaluate(()=>fxObserver.punches);
 const countups=p=>p.evaluate(()=>fxObserver.numbers);
 const vals=(a,i)=>a.map(x=>+(x[i]??'').replace(/,/g,''));
 const changes=(ns,lo,hi)=>ns.includes(lo)&&ns.includes(hi);
 const assertFrames=async(p,ids)=>{
   const record=await punches(p);
   assert.deepEqual([...new Set(record.map(r=>r.id))].sort(),ids.slice().sort());
   for(const {duration,frames} of record){
     assert.ok(duration<=230&&duration>=117);
     assert.ok(frames.every(f=>!f.rotate&&!f.transform&&!f.scale));
     const shifts=frames.map(f=>f.translate.split(' ').map(parseFloat));
     assert.ok(shifts.some(([x])=>x>=4)&&shifts.some(([x])=>x<=-4));
     assert.ok(shifts.some(([,y])=>y===-6)&&shifts.some(([,y])=>y>2));
     assert.equal(frames.at(-1).translate,frames[0].translate);
   }
   const samples=await p.evaluate(()=>fxObserver.samples);
   assert.ok(samples.length>3);
   for(const [scroll,inner,left,right,v] of samples){
      assert.equal(scroll,v);assert.equal(inner,v);
      assert.ok(left>=-1&&right<=v+1);
   }
 };
 const shot=async(p,n)=>{
   const {width}=p.viewportSize();
   const visible=await p.evaluate(()=>{
     const v=visualViewport;
     const buttons=[...document.querySelectorAll('#buttons button')].map(el=>el.getBoundingClientRect());
     return [document.documentElement.scrollWidth,innerWidth,buttons.every(r=>r.left>=v.offsetLeft-1&&r.right<=v.offsetLeft+v.width+1&&r.top>=v.offsetTop-1&&r.bottom<=v.offsetTop+v.height+1)];
   });
   assert.deepEqual(visible,[width,width,true]);
   await p.screenshot({path:path.join(captures,n+'.png'),animations:'allow'});
 };
 const isTier=(p,tier)=>p.waitForSelector('#readout[data-stage="total"][data-tier="'+tier+'"]');
 const after=p=>p.waitForSelector('#app:not(.busy)');
 {
  const {c,p,errors}=await mobile(320,568);
  assert.equal((await obs(p)).contexts,0);
  await tap(p,'pick',16);
  assert.equal((await obs(p)).state,'running');
  await p.evaluate(()=>{const o=fxObserver;o.chunks=[];o.record=new MediaRecorder(o.stream);o.record.ondataavailable=e=>o.chunks.push(e.data);o.record.start();});
  await tap(p,'play');
  await p.waitForFunction(()=>document.querySelector('.score-note strong')?.textContent.includes('+5'));
  assert.match(await p.locator('.score-note strong').innerText(),/\+5/);
  await shot(p,'fx-320-per-card');
  await isTier(p,'normal');
  await p.waitForTimeout(175);await shot(p,'fx-320-normal');
  assert.equal(await score(p),10);
  await after(p);
  assert.match(await p.locator('#readout').innerText(),/本手入账.*高牌/);
  await assertFrames(p,[16]);
  const numbers=await countups(p);
  assert.ok(changes(vals(numbers,0),5,10),'blue counter updates');
  assert.ok(changes(vals(numbers,2),0,10),'balance updates');
  const data=await p.evaluate(async()=>{
    const o=fxObserver;
    await new Promise(r=>{o.record.onstop=r;o.record.stop();});
    const blob=new Blob(o.chunks,{type:o.record.mimeType});
    return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(blob);});
  });
  fs.writeFileSync(path.join(captures,'fx-coin-audio.webm'),Buffer.from(data,'base64'));
  const a=await obs(p);assert.ok(a.events>10&&a.peak<=12);
  await tap(p,'settings');await tap(p,'sound');
  // Background music can advance while opening settings. Start measuring at mute.
  const muted=await obs(p);
  await tap(p,'close');await tap(p,'pick',3);await p.waitForTimeout(620);
  assert.equal((await obs(p)).events,muted.events);
  console.log('normal, mute switch after unlock / 320',a);assert.deepEqual(errors,[]);await c.close();
 }
 {
  const {c,p,errors}=await mobile(390,844);
  await tap(p,'hint');await tap(p,'play');
  await isTier(p,'clear');await p.waitForTimeout(123);await shot(p,'fx-390-clear');
  assert.equal(await score(p),300);assert.match(await p.locator('.score-dial').innerText(),/冲破目标/);
  await p.waitForFunction(()=>document.querySelector('.collected'));
  assert.equal(await p.evaluate(()=>fxObserver.transfer),false);
  await shot(p,'fx-390-collect');
  await after(p);
  await assertFrames(p,Fleet.start('LUNA10').hand.filter(id=>[5,13].includes(Fleet.start('LUNA10').deck[id].r)));
  const tutorial=await countups(p);
  assert.ok(changes(vals(tutorial,0),40,75),'all cards counted');
  assert.ok(changes(vals(tutorial,2),0,300),'balance 0→300');
  assert.ok(tutorial.some(r=>r[2]==='300'&&r[3]==='100%'),'progress arrives together');
  await tap(p,'store');
  for(const [a,k,s] of actions.slice(2)){
    if(a==='store')break;
    if(a==='play'||a==='discard'){
      if(s)await tap(p,'boost');
      for(const id of k)await tap(p,'pick',id);
      await tap(p,a);
      if(a==='play'){
        const won=await p.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')).g.status)==='won';
        if(won){await isTier(p,'clear');await p.waitForTimeout(125);await shot(p,'fx-390-clear');break;}
        await after(p);
      }
    } else await tap(p,a,k);
  }
  const a=await obs(p);
  assert.ok(a.triangle>0&&a.peak<=40);console.log('two cross-line hands / 390',a);
  assert.equal(await score(p),588);
  await p.reload();assert.equal(await score(p),588);assert.equal(await p.locator('dialog h2').innerText(),'航段通过');
  await p.reload();assert.equal(await score(p),588);
  assert.equal((await obs(p)).contexts,0);assert.deepEqual(errors,[]);await c.close();
 }
 {
  // Restore a genuine vintage-format save immediately before the first hand
  // worth more than 150% of its goal. Fixture provenance: unchanged engine.
  const {c,p,errors}=await mobile(390,844);
  const g=Fleet.start('LUNA10');let combo=null;
  for(const [a,...args] of actions){
    if(a==='play'&&Fleet.preview(g,...args).points>=g.goal*1.5){combo=args;break;}
    Fleet[a](g,...args);
  }
  assert.equal(g.leg,4);assert.equal(g.score,732);
  await p.evaluate(g=>localStorage.setItem('night-passage:1',JSON.stringify({g,prefs:{sound:true,fast:false,sort:'rank',best:g.record}})),g);
  await p.reload();assert.equal(await score(p),732);assert.equal((await obs(p)).contexts,0);
  await tap(p,'boost');
  await p.evaluate(()=>{const o=fxObserver;o.chunks=[];o.record=new MediaRecorder(o.stream);o.record.ondataavailable=e=>o.chunks.push(e.data);o.record.start();});
  for(const id of combo[0])await tap(p,'pick',id);
  await tap(p,'play');
  await p.waitForFunction(()=>document.querySelector('.card[data-hit]'));await shot(p,'fx-390-grid');
  await p.waitForFunction(()=>document.querySelector('.score-note[data-side=mult]'));await shot(p,'fx-390-factor');
  await isTier(p,'jackpot');await p.waitForTimeout(165);await shot(p,'fx-390-jackpot');
  await p.waitForFunction(()=>document.querySelector('.score-total b')?.textContent==='5,560');
  assert.match(await p.locator('.score-dial').innerText(),/5,560.*烈焰狂潮/s);
  assert.equal(await score(p),6292);
  const expected=Fleet.preview(g,combo[0],combo[1]).scoring;
  await assertFrames(p,expected);
  console.log('real jackpot lifts scoring cards only:',expected,'from',combo[0]);
  const jury=Fleet.preview(g,combo[0],combo[1]);const mult=jury.steps.findIndex(x=>x.add?.startsWith('×'));
  assert.ok(mult>0);
  const from=jury.steps[mult-1].b,to=jury.steps[mult].b;

  await after(p);assert.equal(await p.locator('dialog h2').innerText(),'航段通过');
  const rolls=await countups(p);
  assert.ok(changes(vals(rolls,1),from,to),'multiplier reaches engine value');
  assert.ok(changes(vals(rolls,2),732,6292),'large score updates once');

  const data=await p.evaluate(async()=>{
    const o=fxObserver;
    await new Promise(r=>{o.record.onstop=r;o.record.stop();});
    const blob=new Blob(o.chunks,{type:o.record.mimeType});
    return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(blob);});
  });
  fs.writeFileSync(path.join(captures,'fx-jackpot-audio.webm'),Buffer.from(data,'base64'));
  const a=await obs(p);console.log('legacy save + jackpot / 390',a);assert.ok(a.triangle>0&&a.peak===0);
  assert.deepEqual(errors,[]);await c.close();
 }
 {
  const {c,p,errors}=await mobile(320,568);
  const g=Fleet.start('LUNA10');
  const hint=g.hand.filter(id=>[5,13].includes(g.deck[id].r));
  Fleet.play(g,hint);Fleet.store(g);
  const next=JSON.parse(JSON.stringify(g));Fleet.next(next);
  const cards=next.hand.map(id=>next.deck[id]).sort((a,b)=>b.r-a.r);
  const target=cards[0],kicker=cards[cards.length-1];
  assert.notEqual(target.r,kicker.r);
  assert.equal(g.stock[5].k,3);
  assert.ok(Fleet.buy(g,5,target.id));Fleet.next(g);
  await p.evaluate(g=>localStorage.setItem('night-passage:1',JSON.stringify({g,prefs:{sound:false,fast:false,sort:'rank',best:g.record}})),g);
  await p.reload();await tap(p,'pick',target.id);await tap(p,'pick',kicker.id);await tap(p,'play');await after(p);
  const logged=await punches(p);
  assert.deepEqual([...new Set(logged.map(x=>x.id))],[target.id],'kicker is selected but never shakes');
  assert.ok(changes(vals(await countups(p),1),1,1.5),'foil multiplier 1→1.5');
  assert.equal(await score(p),Fleet.preview(g,[target.id,kicker.id],false).points);
  assert.deepEqual(errors,[]);console.log('foil test: 1→1.5 via decimals; unscored kicker stays still');
  await c.close();
 }
 {
  const {c,p,errors}=await mobile(320,568);
  const g=Object.assign(Fleet.start('LUNA10'),{leg:11,goal:10000,hazard:'frost',wave:3,rig:3,tide:3,items:['light','bell','anchor','pearl','chart']});
  await p.evaluate(g=>localStorage.setItem('night-passage:1',JSON.stringify({g})),g);
  await p.reload();
  assert.match(await p.locator('.surf-badge.primed').innerText(),/破浪 ×3/);
  await tap(p,'pick',3);await tap(p,'boost');
  assert.match(await p.locator('#readout').innerText(),/112,896/);
  await tap(p,'play');await isTier(p,'jackpot');
  await p.waitForFunction(()=>document.querySelector('.score-total b')?.textContent==='112,896');
  assert.match(await p.locator('.score-dial').innerText(),/十倍狂潮/);
  await shot(p,'fx-320-surge');await after(p);
  assert.match(await p.locator('.highlights').innerText(),/五件齐鸣 ×2.*破浪 ×3/s);
  await p.reload();assert.equal(await score(p),112896);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('night-passage:1')).g.wave),0);
  assert.deepEqual(errors,[]);console.log('stacked wave, volley, cannon and tide: 112896, persisted once');await c.close();
 }
 {
  const {c,p,errors}=await mobile(390,844,'reduce',{sound:false});
  await tap(p,'hint');await tap(p,'play');
  assert.equal(await p.locator('dialog h2').innerText(),'航段通过');assert.equal(await p.locator('#fx>*').count(),0);
  assert.deepEqual(await obs(p),{state:null,contexts:0,events:0,triangle:0,peak:0});
  assert.equal(await score(p),300);assert.deepEqual(await punches(p),[]);assert.deepEqual(errors,[]);console.log('reduced motion + muted: passed');await c.close();
 }
 {
  const {c,p,errors}=await mobile(320,568,'no-preference',{fast:true,sound:false});
  await tap(p,'hint');await tap(p,'play');
  assert.equal(await p.locator('dialog h2').innerText(),'航段通过');assert.equal(await p.locator('#fx>*').count(),0);
  assert.equal((await obs(p)).events,0);
  assert.equal(await score(p),300);assert.deepEqual(await punches(p),[]);assert.deepEqual(errors,[]);console.log('fast + muted: passed');await c.close();
 }
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
