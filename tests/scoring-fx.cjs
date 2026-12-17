'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),F=require('../dist/fleet'),pilot=require('./pilot.cjs');
const url=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
const cap=path.join(__dirname,'captures');
fs.mkdirSync(cap,{recursive:true});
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
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:430,maxHeight:932,everyNthFrame:1});
 await page.waitForTimeout(480);
 const when=await page.evaluate(()=>{
   const t=Date.now()/1000;
   const r=window.hits.record=new MediaRecorder(hits.stream);hits.chunks=[];
   r.ondataavailable=e=>hits.chunks.push(e.data);r.start();return t;
 });
 await play();await page.waitForTimeout(390);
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
   list.push('file '+i+'.jpg');list.push('duration '+(frames[i+1]?Math.max(.012,frames[i+1].t-f.t).toFixed(5):'0.20000'));
 }
 list.push('file '+(n-1)+'.jpg');fs.writeFileSync(path.join(dir,'frames.ffconcat'),list.join('\n')+'\n');
 fs.writeFileSync(path.join(dir,'mix.webm'),Buffer.from(audio,'base64'));
 const delay=Math.max(0,when-frames[0].t);
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i','frames.ffconcat','-itsoffset',delay.toFixed(3),'-i','mix.webm','-vf','fps=30,pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p','-c:v','libx264','-c:a','aac','-b:a','96k','-crf','19','-movflags','+faststart',out],{cwd:dir});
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
      const raw=Element.prototype.animate;Element.prototype.animate=function(...args){
        if(this.matches('.card[data-punch],.slot'))
          x.frames.push({time:performance.now(),id:this.dataset.i,phase:this.dataset.punch||'gear',args:args[0]});
        return raw.call(this,...args);
      };
      const create=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){
        const o=create.call(this),start=o.start.bind(o);
        o.start=(t)=>{x.sounds.push([performance.now(),Math.round(1000*(t-this.currentTime)),o.type]);start(t);};
        return o;
      };
      const compressor=AudioContext.prototype.createDynamicsCompressor;AudioContext.prototype.createDynamicsCompressor=function(){
        const d=compressor.call(this),record=this.createMediaStreamDestination();d.connect(record);
        x.stream=record.stream;return d;
      };
      const sample=()=>{
        const el=document.querySelector('#app[data-fx]');
        if(el){
          const r=document.querySelector('#readout'),v=visualViewport;
          const keys=[...document.querySelectorAll('#buttons button')].every(e=>{const bb=e.getBoundingClientRect();return bb.left>=-1&&bb.right<=v.width+1&&bb.bottom<=v.height+1;});
          x.samples.push({tier:r.dataset.tier,stage:r.dataset.stage,total:r.querySelector('.score-total>b')?.textContent,beat:r.querySelector('.beat-l>b')?.textContent,canvas:!!document.querySelector('canvas.wake'),label:document.querySelector('.local-pip')?.textContent,digits:document.querySelector('#digits').textContent,holding:r.classList.contains('holding'),overflow:document.documentElement.scrollWidth>innerWidth||!keys});
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    },{g:options.g,prefs:{sound:true,fast:false,bgm:false,...options.prefs}});
    const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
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
    const tap=(a,i)=>p.locator('[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).first().tap();
    const done=()=>p.locator('#app:not(.busy)').waitFor();
    const out=()=>p.evaluate(()=>({frames:hits.frames,sounds:hits.sounds,samples:hits.samples,points:JSON.parse(localStorage.getItem('night-passage:1')).g.score}));
    const shot=n=>p.screenshot({path:path.join(cap,'scoring251-'+n+'-'+width+'.png')});
    return {c,p,errors,tap,done,out,shot};
  };
  for(const [width,height] of [[320,568],[390,844]]){
    const {c,p,tap,done,out,errors,shot}=await setup(width,height);
    await tap('pick',16);await tap('play');
    await p.locator('.beat-incr').waitFor();await shot('pip');
    await done();
    const v=await out(),[press]=v.frames;
    assert.equal(press.phase,'pip');assert.equal(press.id,'16');
    assert.ok(press.args.some(f=>f.transform.includes('scale(1.055,0.815)')),'local contact presses visibly');
    assert.ok(v.sounds.some(([t,delay,type])=>Math.abs(t-press.time)<15&&delay>=23&&delay<=36&&type==='triangle'),'dry table contact scheduled in phase');
    assert.ok(!v.samples.some(s=>s.overflow||s.canvas),'plain card does not use a wake canvas nor overflow');
    assert.ok(v.samples.some(s=>s.label==='+5'));
    assert.ok(v.samples.some(s=>Number(s.digits)>0&&Number(s.digits)<10));
    assert.equal(v.points,10);
    assert.deepEqual(errors,[]);await c.close();
    console.log('PASS 2.5.1 small local press, copper/wood contact clock and exact roll',width);
  }
  {
    const {g,ids}=sea9(),expected=F.preview(g,ids,true);
    const {c,p,tap,out,errors,shot}=await setup(430,932,{g,prefs:{estimate:true,bgm:true}});
    for(const id of ids)await tap('pick',id);
    await tap('boost');
    const play=async()=>{await tap('play');await p.locator('dialog[open]').waitFor({timeout:10000});};
    if(process.argv.includes('--clip'))await capture(p,path.resolve(__dirname,'../Night-Passage-2.5.1.mp4'),play);
    else await play();
    const v=await out();assert.ok(v.samples.some(s=>s.holding));
    assert.ok(v.samples.some(s=>s.stage==='slam'&&s.total==='+335,616'&&s.canvas));
    assert.ok(v.samples.some(s=>s.total?.startsWith('+')&&parseInt(s.total.replace(/[^0-9]/g,''),10)>0&&s.total!=='+335,616'));
    assert.ok(v.frames.some(f=>f.phase==='gear'));assert.ok(!v.frames.some(f=>f.phase==='mult'),'gear multipliers leave unrelated cards at rest');
    assert.deepEqual([...new Set(v.frames.filter(f=>f.phase==='jackpot').map(f=>Number(f.id)))].sort(),expected.scoring.slice().sort());
    assert.equal(v.points,342532);assert.ok(!v.samples.some(s=>s.overflow));assert.deepEqual(errors,[]);
    await shot('sea9-settle');await c.close();
    console.log('PASS SEA9 two-pair 15 steps, 10×, image and terminal balance');
  }
  for(const [motion,fast] of [['reduce',false],['no-preference',true]]){
    const {c,p,tap,out,errors}=await setup(320,568,{motion,prefs:{fast,sound:false}});
    await tap('hint');await tap('play');
    assert.ok(await p.locator('dialog[open]').count());
    const v=await out();
    assert.equal(v.points,300);assert.deepEqual(v.frames,[]);assert.deepEqual(v.sounds,[]);assert.deepEqual(v.samples,[]);
    assert.deepEqual(errors,[]);await c.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
