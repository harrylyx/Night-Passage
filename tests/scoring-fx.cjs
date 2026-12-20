'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),F=require('../dist/fleet'),pilot=require('./pilot.cjs');
const url=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
const cap=path.join(__dirname,'captures'),clips=path.resolve(__dirname,'../previews');
fs.mkdirSync(cap,{recursive:true});
if(process.argv.includes('--clip'))fs.mkdirSync(clips,{recursive:true});
function sea9(){
 const g=F.start('SEA9');
 for(const [a,...args] of pilot(g.seed).actions){
   if(a==='play'&&F.preview(g,...args).points===335616)return {g,ids:args[0]};
   assert.ok(F[a](g,...args),a);
 }
 throw new Error('cannot find test hand');
}
async function capture(page,out,play){
 const {execFileSync}=require('node:child_process'),os=require('node:os');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'night-passage-preview-')),frames=[];
 const cdp=await page.context().newCDPSession(page);
 const {width,height}=page.viewportSize();
 await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,screenWidth:width,screenHeight:height,deviceScaleFactor:1,mobile:true});
 await cdp.send('Emulation.setVisibleSize',{width,height});
 cdp.on('Page.screencastFrame',ev=>{
   frames.push({t:ev.metadata.timestamp,jpg:ev.data});
   cdp.send('Page.screencastFrameAck',{sessionId:ev.sessionId}).catch(()=>{});
 });
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:95,maxWidth:430,maxHeight:932,everyNthFrame:1});
 await page.waitForTimeout(480);
 const when=await page.evaluate(()=>{
   // MediaRecorder taps the compressor before the device's output queue.
   const ctx=hits.ctx,stamp=ctx.getOutputTimestamp();
   const lag=stamp.contextTime>0?stamp.performanceTime+1000*(ctx.currentTime-stamp.contextTime)-performance.now():0;
   const t=Date.now()/1000+lag/1000;
   const r=window.hits.record=new MediaRecorder(hits.stream);hits.chunks=[];
   r.ondataavailable=e=>hits.chunks.push(e.data);r.start();return t;
 });
 await play();await page.waitForTimeout(900);
 await cdp.send('Page.stopScreencast');await cdp.detach();
 const audio=await page.evaluate(async()=>{
   const {record,chunks}=hits;
   await new Promise(r=>{record.onstop=r;record.stop()});
   return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(new Blob(chunks,{type:record.mimeType}));});
 });
 const n=frames.length;
 assert.ok(n>=50,'captured fewer frames than expected');
 const list=['ffconcat version 1.0'];
 for(const [i,f] of frames.entries()){
   fs.writeFileSync(path.join(dir,i+'.jpg'),Buffer.from(f.jpg,'base64'));
   // Preserve CDP timestamps, including short frames during a burst.
   list.push('file '+i+'.jpg','option framerate 1000');
   list.push('duration '+(frames[i+1]?Math.max(0,frames[i+1].t-f.t).toFixed(6):'0.20000'));
 }
 list.push('file '+(n-1)+'.jpg','option framerate 1000');fs.writeFileSync(path.join(dir,'frames.ffconcat'),list.join('\n')+'\n');
 fs.writeFileSync(path.join(dir,'mix.webm'),Buffer.from(audio,'base64'));
 const delay=Math.max(0,when-frames[0].t);
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i','frames.ffconcat','-itsoffset',delay.toFixed(3),'-i','mix.webm','-vf','fps=60,pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p','-c:v','libx264','-c:a','aac','-b:a','96k','-crf','19','-movflags','+faststart',out],{cwd:dir});
 console.log('recorded SEC',+(frames[n-1].t-frames[0].t).toFixed(3),'frames',n,'audio offset',+delay.toFixed(3));
}
(async()=>{
 const b=await chromium.launch({headless:true,args:['--window-size=1280,1100'],...(!fs.existsSync(chromium.executablePath())?{channel:'chrome'}:{})});
 try{
  const setup=async(width,height,options={})=>{
    const c=await b.newContext({viewport:{width,height},screen:{width,height},isMobile:true,hasTouch:true,reducedMotion:options.motion||'no-preference'});
    await c.addInitScript(({g,prefs})=>{
      if(!localStorage.getItem('night-passage:1'))localStorage.setItem('night-passage:1',JSON.stringify({g,prefs}));
      const x=window.hits={frames:[],sounds:[],samples:[],stream:null};
      const raw=Element.prototype.animate;
      Element.prototype.animate=function(...args){
        if(!this.matches('.card[data-hit],.slot[data-hit],.score-dial b'))return raw.apply(this,args);
        const start=this.getBoundingClientRect();
        const hit={index:this.closest('#app').querySelector('.score-dial').dataset.step,
          id:this.dataset.i,kind:this.classList[0]||'total',frames:args[0],left:0,right:0,up:0,down:0,resize:0};
        x.frames.push(hit);
        const animation=raw.apply(this,args);
        const measure=()=>{
          if(!this.isConnected||animation.playState==='finished')return;
          const r=this.getBoundingClientRect();
          hit.left=Math.max(hit.left,start.x-r.x);hit.right=Math.max(hit.right,r.x-start.x);
          hit.up=Math.max(hit.up,start.y-r.y);hit.down=Math.max(hit.down,r.y-start.y);
          hit.resize=Math.max(hit.resize,Math.abs(r.width-start.width),Math.abs(r.height-start.height));
          requestAnimationFrame(measure);
        };
        requestAnimationFrame(measure);
        return animation;
      };
      const create=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){
        const o=create.call(this),start=o.start.bind(o);
        o.start=(t)=>{x.sounds.push([performance.now(),Math.round(1000*(t-this.currentTime)),o.type,t]);start(t);};
        return o;
      };
      const compressor=AudioContext.prototype.createDynamicsCompressor;AudioContext.prototype.createDynamicsCompressor=function(){
        const d=compressor.call(this),record=this.createMediaStreamDestination();d.connect(record);
        x.ctx=this;x.stream=record.stream;return d;
      };
      let rest;
      const sample=()=>{
        const q=s=>document.querySelector(s),dial=q('.score-dial');
        if(dial){
          const stage=q('#readout').dataset.stage,index=Number(dial.dataset.step);
          if(x.samples.at(-1)?.stage!==stage||x.samples.at(-1)?.index!==index){
            const stamp=x.ctx?.getOutputTimestamp();
            const at=performance.now(),note=q('.score-note');
            const delta=stamp?.contextTime?Math.min(...x.sounds.map(s=>Math.abs(stamp.performanceTime+1000*(s[3]-stamp.contextTime)-at))):null;
            const digits=[...dial.querySelectorAll('b')].map(e=>e.textContent);
            x.samples.push({stage,index,at,delta,digits,heat:+dial.dataset.heat||0,peaks:[],note:note.textContent,clipped:note.scrollWidth>note.clientWidth+1,
              target:q('[data-hit=active]')?.dataset.i,linked:q('[data-hit=linked]')?.dataset.i,
              score:q('#digits').textContent,landfall:q('#app').classList.contains('landfall'),
              clutter:!!q('.theatre,.score-pop,canvas:not(.score-fire),#fx>*')||getComputedStyle(q('#app')).transform!=='none',
              cards:q('#hand').children.length,removed:q('#hand .collected')!=null});
          }
          // Use rendered alpha, not just the presence of a canvas, to
          // verify the number lands before the flame becomes visible.
          if(stage==='total'){
            const fire=q('.score-total .score-fire'),t=x.samples.at(-1);
            const elapsed=performance.now()-t.at;
            if(fire&&elapsed>=(t.reads||0)*80){
              const pixels=fire.getContext('2d').getImageData(0,0,fire.width,fire.height).data;
              let weight=0;
              for(let i=3;i<pixels.length;i+=4)weight+=pixels[i];
              t.reads=(t.reads||0)+1;
              if(weight>2000){
                t.firstBurn??=elapsed;
                (t.fireFrames??=[]).push(weight);
              }
            }
          }
          // Measure the visible emblems, including linked and merged hits.
          // A border or an animation request alone doesn't prove movement.
          const centers=Array.from(document.querySelectorAll('#perks .slot .seal'),el=>{
            const r=el.getBoundingClientRect();
            return r.top+r.height/2;
          });
          rest??=centers;
          const peaks=x.samples.at(-1).peaks;
          centers.forEach((y,i)=>peaks[i]=Math.max(peaks[i]||0,rest[i]-y));
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    },{g:options.g,prefs:{sound:true,fast:false,bgm:false,...options.prefs}});
    const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(18000);
    await p.goto(url);await p.locator('.card').first().waitFor();
    await p.evaluate(()=>document.fonts.ready);
    const cdp=await c.newCDPSession(p);
    await cdp.send('DOM.enable');await cdp.send('CSS.enable');
    const {root}=await cdp.send('DOM.getDocument');
    for(const [selector,font] of [['.card .num','Fraunces'],['#digits','Fraunces'],['.brand>div','Night Passage Song'],['#buttons .primary','Night Passage Song']]){
      const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector});
      const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
      assert.ok(fonts.some(f=>f.isCustomFont&&f.familyName===font),selector+' '+JSON.stringify(fonts));
    }
    await cdp.detach();
    // Wait for the staggered deal before aiming at a card in the second row.
    await p.evaluate(()=>Promise.all(document.getAnimations().filter(a=>
      a.effect.target?.matches('.card')&&a.effect.getTiming().iterations===1).map(a=>a.finished)));
    const tap=(a,i)=>p.locator('[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).first().tap();
    const done=()=>p.locator('#app:not(.busy)').waitFor();
    const out=()=>p.evaluate(()=>({frames:hits.frames,sounds:hits.sounds,samples:hits.samples,points:JSON.parse(localStorage.getItem('night-passage:1')).g.score}));
    return {c,p,errors,tap,done,out};
  };
  const ids=[3,16,29,11,24];
  function big(){
    const g=F.start('LUNA10');
    Object.assign(g,{leg:45,goal:F.target(g,45),maxLeg:45,rig:3,wave:3,trips:9,
      items:['twins','glass','coinflip','sharkfin','owl'],coins:0,tide:6,breeze:1});
    g.levels[6]=6;
    for(const id of ids)g.deck[id].foil=id===24?2:3;
    assert.equal(F.preview(g,ids).points,14444652);
    return g;
  }
  function long(){
    const g=F.start('LUNA10');
    g.items=['sovereign','chorus','siren','ice','lantern','relay'];
    g.licenses=[0,1];g.finish.sovereign=3;g.hand=[0,1,2,3,4,5,6,7,8,9];g.stack=g.deck.map(c=>c.id).slice(10);
    for(const id of g.hand.slice(1))Object.assign(g.deck[id],{r:13,s:1,temper:1,mark:1,foil:4});
    assert.equal(F.preview(g,[0]).steps.length,166);
    return g;
  }
  async function verify(g,playIds,clip,{width=390,height=844,boost=false,...prefs}={}){
    const want=F.preview(g,playIds,boost);
    const {p,c,tap,done,out,errors}=await setup(width,height,{g,prefs});
    for(const id of playIds)await tap('pick',id);
    assert.equal(await p.locator('.card.picked').count(),playIds.length);
    if(boost)await tap('boost');
    const play=async()=>{await tap('play');await done()};
    if(clip&&process.argv.includes('--clip'))await capture(p,path.join(clips,'score-'+clip+'.mp4'),play);
    else await play();
    const v=await out(),beats=v.samples.filter(t=>t.stage==='beat');
    const total=v.samples.find(t=>t.stage==='total'),collect=v.samples.find(t=>t.stage==='collect');
    assert.deepEqual(errors,[]);
    assert.ok(total&&collect);
    assert.equal(v.points,g.score+want.points);
    assert.deepEqual(total.digits,[F.fmt(want.points)]);
    assert.equal(total.landfall,v.points>=g.goal);
    const heat=n=>n>=100*g.goal?4:n>=10*g.goal?3:n>=4*g.goal?2:n>=g.goal?1:0;
    assert.equal(total.heat,heat(want.points));
    if(total.heat){
      assert.ok(total.firstBurn>=200&&total.firstBurn<450,JSON.stringify(total));
      assert.ok(new Set(total.fireFrames).size>=6,'the fire should be moving');
      assert.ok(collect.at-total.at>=990);
    }else assert.equal(total.reads,undefined);
    console.log('heat level',total.heat,'visible at ms',Math.round(total.firstBurn||0));
    assert.equal(total.score,F.fmt(g.score));
    assert.equal(collect.score,F.fmt(v.points));
    assert.ok(collect.removed&&collect.at-total.at>=740);
    assert.ok(v.samples.every(t=>!t.clutter&&!t.clipped&&t.cards===g.hand.length));
    assert.ok(beats.every(t=>!t.removed&&t.score===F.fmt(g.score)));
    assert.equal(await p.locator('.score-dial,[data-hit],#readout[aria-busy],.collected,.landfall').count(),0);
    if(want.steps.length<50)assert.equal(beats.length,want.steps.length);
    assert.equal(beats.at(-1).index,want.steps.length-1);
    let start=0;
    const measured=[];
    for(const t of beats){
      const step=want.steps[t.index];
      const live=heat(Math.floor(step.a*step.b+1e-8));
      if(t!==beats.at(-1))assert.equal(t.heat,live);
      if(!live)assert.equal(t.heat,0,'no early fire');
      const sources=new Set(want.steps.slice(start,t.index+1).map(s=>s.source).filter(Boolean));
      start=t.index+1;
      for(const [i,key] of g.items.entries()){
        const actual=t.peaks[i],expected=sources.has(key)?9*(prefs.shake??1):0;
        assert.ok(Math.abs(actual-expected)<1,`${t.index} ${key} moved ${actual}px, expected ${expected}px`);
        if(expected)measured.push(actual);
      }
      assert.deepEqual(t.digits,[F.fmt(step.a),F.fmt(step.b)]);
      if(step.id!=null)assert.equal(+t.target,step.id);
      if(step.source&&want.steps.length<50)assert.equal(+(step.id==null?t.target:t.linked),g.items.indexOf(step.source));
      if(t.index&&prefs.shake!==0&&want.steps.length<50){
        const before=want.steps[t.index-1];
        const motions=v.frames.filter(f=>+f.index===t.index);
        for(const [kind,key] of [['chip','a'],['mult','b']])
          assert.equal(motions.some(f=>f.kind===kind),step[key]!==before[key]);
        assert.equal(motions.filter(f=>f.kind==='slot').length,sources.size);
        assert.equal(motions.filter(f=>f.kind==='card').length,Number(step.id!=null));
      }
    }
    for(const hit of v.frames){
      assert.ok(hit.frames.every(f=>!f.scale&&!f.transform&&!f.rotate),hit.kind);
      assert.equal(hit.frames.at(-1).translate,'0px 0px');
      assert.ok(hit.resize<.1,JSON.stringify(hit));
      assert.ok(Math.min(hit.left,hit.right,hit.up,hit.down)>.1,JSON.stringify(hit));
    }
    if(measured.length){
      const reach=v.frames.filter(f=>f.kind==='slot').map(f=>f.left+f.right);
      assert.ok(Math.min(...reach)>8*(prefs.shake??1));
      console.log('gear shakes',measured.length,'horizontal travel px',Math.min(...reach).toFixed(1),Math.max(...reach).toFixed(1));
    }
    if(prefs.sound===false)assert.equal(v.sounds.length,0);
    if(prefs.shake===0)assert.equal(v.frames.length,0);
    const duration=total.at-beats[0].at;
    if(clip){
      const sync=beats.slice(1).map(t=>t.delta);
      assert.ok(sync.every(d=>d!=null&&d<95),JSON.stringify(sync));
      console.log('sound vs paint max ms',Math.round(Math.max(...sync)));
    }
    if(clip==='chain'){
      assert.ok(duration>=5800&&duration<6550);
      assert.match(beats[3].note,/双生鱼 · ♠5 再计\+5 点/);
      assert.match(beats[17].note,/彩窗×10.49/);
      assert.match(total.note,/首次突破千万/);
      assert.equal(await p.locator('.summary').innerText(),'14,444,652');
      assert.match(await p.locator('.honor').innerText(),/首次突破/);
      await p.reload();assert.equal(await p.locator('.summary').innerText(),'14,444,652');
      assert.doesNotMatch(await p.locator('.honor').innerText(),/首次突破/);
      await tap('store');await tap('next');assert.equal(await p.locator('#digits').innerText(),'0');
    }else if(clip==='long'){
      assert.ok(duration>9000&&duration<12000);
      assert.ok(beats.length<60&&beats.some(t=>t.note.includes('3次')));
    }else if(clip==='single'){
      assert.equal(v.points,10);assert.match(beats[1].note,/\+5 点/);
      assert.ok(duration>=540&&duration<750);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,want.steps.length,'steps',beats.length,'beats',Math.round(duration),'ms',v.points);
    await c.close();
  }
  await verify(F.start('LUNA10'),[16],'single');
  await verify(F.start('LUNA10'),ids,'goal');
  await verify(big(),ids,'chain');
  await verify(long(),[0],'long');
  if(process.argv.includes('--clips-only'))return;
  await verify(big(),ids,null,{width:320,height:568,shake:0,sound:false});
  await verify(big(),ids,null,{width:320,height:568,shake:.4,sound:false});
  const sea=sea9();
  await verify(sea.g,sea.ids,null,{width:430,height:932,estimate:true,boost:true,bgm:true});
  const foil=F.start('LUNA10');foil.items=['twins'];
  for(const id of ids)foil.deck[id].foil=1;
  await verify(foil,ids,null,{sound:false});
  {
    const g=F.start('LUNA10');
    g.leg=45;g.goal=F.target(g,45);g.levels[6]=3000;
    const {c,p,tap,errors,done}=await setup(320,568,{g,prefs:{sound:false}});
    await tap('settings');
    const toggle=p.locator('[data-a="shake"]');
    for(const label of ['轻','关','强']){
      await tap('shake');assert.equal(await toggle.innerText(),'计分跳动 · '+label);
      assert.equal(await toggle.locator('svg').count(),1);
    }
    await tap('close');
    const want=F.preview(g,ids);
    assert.ok(want.points>=100*g.goal);
    for(const id of ids)await tap('pick',id);
    await tap('play');await done();
    assert.equal(await p.locator('.summary').innerText(),F.fmt(want.points));
    if(want.points>=1e11)assert.ok((await p.locator('.exact').innerText()).includes(want.points.toLocaleString('en-US')));
    assert.ok(await p.locator('#sheet').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    assert.deepEqual(errors,[]);await c.close();
  }
  for(const [motion,fast] of [['reduce',false],['no-preference',true]]){
    const {c,p,tap,out,errors}=await setup(320,568,{motion,prefs:{fast,sound:false}});
    await tap('hint');await tap('play');
    assert.ok(await p.locator('dialog[open]').count());
    const v=await out();
    assert.equal(v.points,300);assert.deepEqual(v.frames,[]);assert.deepEqual(v.sounds,[]);assert.deepEqual(v.samples,[]);
    assert.deepEqual(errors,[]);await c.close();
  }
  console.log('PASS milestone, settings, fast and reduced motion');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
