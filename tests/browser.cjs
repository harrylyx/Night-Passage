'use strict';
const {chromium,webkit}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict'),travel=require('./pilot.cjs');
const url=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
const shots=path.resolve(__dirname,'captures');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
for(const engine of [chromium,webkit]){
 if(engine===webkit&&!fs.existsSync(engine.executablePath())){console.log(engine.name(),'unavailable');continue;}
 const b=await engine.launch({headless:true,...(engine===chromium&&!fs.existsSync(engine.executablePath())?{channel:'chrome'}:{})});
 try{
 for(const [w,h] of [[390,844],[320,568],[375,667],[430,932],[1280,800],[844,390]]){
 const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<1000,hasTouch:w<1000,reducedMotion:w===390?'no-preference':'reduce'});
 const p=await c.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(4500);
 const tap=async(a,i)=>{const l=p.locator('[data-a="'+a+'"]'+(i==null?'':'[data-i="'+i+'"]')).first();await l.click();};
 const shot=async n=>p.screenshot({path:path.join(shots,engine.name()+'-'+w+'-'+n+'.png'),animations:'disabled'});
 await p.goto(url);await p.waitForSelector('.card');await p.waitForTimeout(480);
 const dims=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,Math.round(document.getElementById('buttons').getBoundingClientRect().bottom)]);
 console.log(engine.name(),w,h,dims);
 assert(dims[0]<=w);
 await shot('start');await tap('hint');await shot('hand');
 assert.match(await p.locator('#readout').innerText(),/300/);
 await tap('play');await p.waitForSelector('dialog[open]');await tap('store');await shot('store');
 assert.equal(await p.locator('dialog h2').innerText(),'港口商店');
 await p.reload();assert.equal(await p.locator('dialog h2').innerText(),'港口商店');
 await tap('buy',3);await tap('next');
 assert.equal(await p.locator('.card').count(),8);
 assert.deepEqual(errors,[]);
 await c.close();
 }
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1;});
