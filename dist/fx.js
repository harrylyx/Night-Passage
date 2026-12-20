/* Night Passage: original Foley synthesis and decorative scoring. Never writes game state. */
'use strict';
const PassageFX=(()=>{
 const $=id=>document.getElementById(id);
 // Only numeric strings from Fleet.fmt enter the score markup.
 const scoreHTML=n=>Fleet.fmt(n).replace(/(e[0-9]+)$/, '<span class="score-exp">$1</span>');
 function writeScore(el,n,prefix=''){
   const value=Fleet.fmt(n),i=value.indexOf('e');
   if(i<0){el.textContent=prefix+value;return;}
   let badge=el.lastElementChild;
   if(!badge?.classList.contains('score-exp')){
     badge=document.createElement('span');badge.className='score-exp';
     el.replaceChildren(document.createTextNode(''),badge);
   }
   el.firstChild.data=prefix+value.slice(0,i);
   badge.textContent=value.slice(i);
 }
 const html=(text,className)=>{const e=document.createElement('div');e.className=className;e.textContent=text;return e};
 // Only the presentation waits. The hand has already been saved.
 let skipWait;
 const wait=ms=>new Promise(resolve=>{
   const timer=setTimeout(()=>resolve(true),ms);
   skipWait=()=>{clearTimeout(timer);resolve(false);};
 });
 const skip=()=>skipWait?.();
 let audio=null, master=null, punchBus=null, noise=null, silent=false;
 function init(){
   const C=window.AudioContext||window.webkitAudioContext;
   if(!C||silent)return false;
   if(!audio){
     audio=new C();
     master=audio.createGain();master.gain.value=.48;
     const limiter=audio.createDynamicsCompressor();
     limiter.threshold.value=-14;limiter.attack.value=.003;limiter.release.value=.12;
     master.connect(limiter).connect(audio.destination);
     punchBus=audio.createWaveShaper();
     const curve=new Float32Array(512);
     for(let i=0;i<512;i++){const x=i*2/511-1;curve[i]=Math.tanh(x*.94);}
     punchBus.curve=curve;punchBus.oversample='2x';
     punchBus.connect(master);
     noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.28),audio.sampleRate);
     const out=noise.getChannelData(0);
     let s=918023;
     for(let i=0;i<out.length;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;out[i]=(s/2147483648)-1;}
   }
   if(audio.state!=='running')audio.resume().catch(()=>{});
   return true;
 }
 function mute(value){
   silent=value;
   if(audio && master){
     const t=audio.currentTime;master.gain.cancelScheduledValues(t);
     master.gain.setTargetAtTime(value?0:.48,t,.007);
   }
 }
 function impact(t,amount=1,metal=false,dest=master){
   const s=audio.createBufferSource(),filter=audio.createBiquadFilter(),v=audio.createGain();
   s.buffer=noise;filter.type='bandpass';filter.frequency.value=metal?3800:870;filter.Q.value=metal?.9:1.18;
   v.gain.setValueAtTime(.34*amount,t);v.gain.exponentialRampToValueAtTime(.0001,t+(metal?.027:.095));
   s.connect(filter).connect(v).connect(dest);
   s.start(t);s.stop(t+.15);
 }
 function chink(semitone=0,sustain=.22,volume=.12,delay=0,big=false,hit=0){
   try{
    if(!init())return;
    const t=audio.currentTime+delay+.004;
    const base=460*2**(Math.max(-18,Math.min(22,semitone))/12);
    /* A coin does not ring at harmonic multiples: damp its upper modes quickly. */
    for(const [ratio,decay,gain] of [[1,1,.45],[2.15,.61,.95],[3.87,.35,.52],[4.94,.23,.35],[6.79,.14,.15]]){
      const f=base*ratio;
      if(f>audio.sampleRate*.44)continue;
      const o=audio.createOscillator(),a=audio.createGain();
      o.type='sine';o.frequency.setValueAtTime(f*1.013,t);o.frequency.exponentialRampToValueAtTime(f,t+.023);
      a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain*volume,t+.0018);
      a.gain.exponentialRampToValueAtTime(.0001,t+sustain*decay);
      o.connect(a).connect(master);o.start(t);o.stop(t+sustain*decay+.012);
    }
    impact(t,volume*(big?1.4:.75),true);
    if(hit||big){
      const punch=hit||(big?1.4:0);
      impact(t,volume*(1.8+punch));
      for(const [f,level,tail] of [[316,.30,.065],[192,.18,.105]]){
        const knock=audio.createOscillator(),v=audio.createGain();
        knock.type='triangle';knock.frequency.setValueAtTime(f*1.12,t);
        knock.frequency.exponentialRampToValueAtTime(f,t+.021);
        v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(volume*level*punch,t+.004);
        v.gain.exponentialRampToValueAtTime(.0001,t+tail);
        knock.connect(v).connect(master);knock.start(t);knock.stop(t+tail+.008);
      }
    }
    if(big){
      const o=audio.createOscillator(),a=audio.createGain();
      o.type='triangle';o.frequency.setValueAtTime(145,t);o.frequency.exponentialRampToValueAtTime(53,t+.19);
      a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(volume*.48,t+.013);
      a.gain.exponentialRampToValueAtTime(.0001,t+.27);o.connect(a).connect(master);o.start(t);o.stop(t+.285);
    }
   }catch{ /* Playback is optional when locked down by browser settings. */ }
 }
 function cardSlap(delay=0){
   try{
    if(!init())return;
    const t=audio.currentTime+delay+.002;
    const o=audio.createOscillator(),a=audio.createGain();
    o.type='triangle';o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(78,t+.055);
    a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(.16,t+.004);
    a.gain.exponentialRampToValueAtTime(.0001,t+.065);
    o.connect(a).connect(master);o.start(t);o.stop(t+.075);
    const s=audio.createBufferSource(),bp=audio.createBiquadFilter(),ba=audio.createGain();
    s.buffer=noise;bp.type='bandpass';bp.frequency.value=1400;bp.Q.value=1.2;
    ba.gain.setValueAtTime(.18,t);ba.gain.exponentialRampToValueAtTime(.0001,t+.036);
    s.connect(bp).connect(ba).connect(master);s.start(t);s.stop(t+.045);
   }catch{}
 }
 function cardFlick(idx=0){
   try{
    if(!init())return;
    const t=audio.currentTime+.002;
    const f=Math.min(audio.sampleRate*.38,520*Math.pow(1.06,Math.min(Math.max(0,idx),12)));
    const o=audio.createOscillator(),a=audio.createGain();
    o.type='sine';o.frequency.setValueAtTime(f*.9,t);o.frequency.exponentialRampToValueAtTime(f*1.12,t+.026);
    a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(.095,t+.003);
    a.gain.exponentialRampToValueAtTime(.0001,t+.045);
    o.connect(a).connect(master);o.start(t);o.stop(t+.055);
    impact(t,.18,true);
   }catch{}
 }
 function cardSweep(){
   try{
    if(!init())return;
    const t=audio.currentTime+.002;
    const s=audio.createBufferSource(),bp=audio.createBiquadFilter(),a=audio.createGain();
    s.buffer=noise;bp.type='bandpass';bp.Q.value=1.4;
    bp.frequency.setValueAtTime(1600,t);bp.frequency.exponentialRampToValueAtTime(550,t+.14);
    a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(.2,t+.02);
    a.gain.exponentialRampToValueAtTime(.0001,t+.145);
    s.connect(bp).connect(a).connect(master);s.start(t);s.stop(t+.16);
   }catch{}
 }
 // Time at the speakers, expressed on the same clock as Animation.startTime.
 function outputTime(){
   const stamp=audio.getOutputTimestamp?.();
   const lag=stamp?.contextTime>0
     ?stamp.performanceTime+1000*(audio.currentTime-stamp.contextTime)-performance.now()
     :1000*((audio.baseLatency||0)+(audio.outputLatency||0));
   return performance.now()+Math.max(0,Math.min(lag,160));
 }
 function chipPop(stepIdx=0,at){
   try{
    if(!init())return;
    const t=at??audio.currentTime+.003;
    const f=Math.min(audio.sampleRate*.36,340*Math.pow(1.052,Math.min(stepIdx,36)));
    const o=audio.createOscillator(),a=audio.createGain();
    o.type='sine';
    o.frequency.setValueAtTime(f*.85,t);
    o.frequency.exponentialRampToValueAtTime(f*1.20,t+.016);
    o.frequency.exponentialRampToValueAtTime(f,t+.095);
    a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(.19,t+.004);
    a.gain.exponentialRampToValueAtTime(.0001,t+.11);
    o.connect(a).connect(master);o.start(t);o.stop(t+.12);
    if(f*2<audio.sampleRate*.42){
      const h=audio.createOscillator(),ha=audio.createGain();
      h.type='sine';h.frequency.setValueAtTime(f*2,t);
      ha.gain.setValueAtTime(.0001,t);ha.gain.exponentialRampToValueAtTime(.06,t+.004);
      ha.gain.exponentialRampToValueAtTime(.0001,t+.07);
      h.connect(ha).connect(master);h.start(t);h.stop(t+.08);
    }
    impact(t,.22,false);
    const k=audio.createOscillator(),ka=audio.createGain();
    k.type='triangle';k.frequency.setValueAtTime(310,t);k.frequency.exponentialRampToValueAtTime(150,t+.048);
    ka.gain.setValueAtTime(.001,t);ka.gain.exponentialRampToValueAtTime(.085,t+.003);
    ka.gain.exponentialRampToValueAtTime(.0001,t+.052);
    k.connect(ka).connect(master);k.start(t);k.stop(t+.06);
   }catch{}
 }
 function multHit(multIdx=0,at){
   try{
    if(!init())return;
    const t=at??audio.currentTime+.003;
    const f=Math.min(audio.sampleRate*.32,250*Math.pow(1.06,Math.min(multIdx,32)));
    const lp=audio.createBiquadFilter();lp.type='lowpass';
    lp.frequency.setValueAtTime(2600,t);lp.frequency.exponentialRampToValueAtTime(720,t+.15);
    lp.connect(master);
    for(const [ratio,gain] of [[1,.15],[1.498,.115]]){
      if(f*ratio>audio.sampleRate*.44)continue;
      const o=audio.createOscillator(),a=audio.createGain();
      o.type='triangle';o.frequency.setValueAtTime(f*ratio*1.05,t);o.frequency.exponentialRampToValueAtTime(f*ratio,t+.02);
      a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain,t+.003);
      a.gain.exponentialRampToValueAtTime(.0001,t+.16);
      o.connect(a).connect(lp);o.start(t);o.stop(t+.17);
    }
    const p=audio.createOscillator(),pa=audio.createGain();
    p.type='triangle';p.frequency.setValueAtTime(165,t);p.frequency.exponentialRampToValueAtTime(66,t+.08);
    pa.gain.setValueAtTime(.001,t);pa.gain.exponentialRampToValueAtTime(.14,t+.003);
    pa.gain.exponentialRampToValueAtTime(.0001,t+.085);
    p.connect(pa).connect(master);p.start(t);p.stop(t+.095);
    impact(t,.26,false);
   }catch{}
 }
 function xMultBlast(xIdx=0,peak=false,at){
   try{
    if(!init())return;
    const t=at??audio.currentTime+.003;
    const f=Math.min(audio.sampleRate*.3,410*Math.pow(1.075,Math.min(xIdx,28)));
    const sub=audio.createOscillator(),sa=audio.createGain();
    sub.type='triangle';sub.frequency.setValueAtTime(145,t);sub.frequency.exponentialRampToValueAtTime(42,t+.175);
    sa.gain.setValueAtTime(.001,t);sa.gain.exponentialRampToValueAtTime(peak?.23:.18,t+.006);
    sa.gain.exponentialRampToValueAtTime(.0001,t+.20);
    sub.connect(sa).connect(punchBus);sub.start(t);sub.stop(t+.215);
    const tones=[[1,'triangle',.14],[1.498,'sine',.115],[2,'sine',.09]];
    if(xIdx>=2||peak)tones.push([3,'sine',.06]);
    for(const [ratio,type,gain] of tones){
      const freq=f*ratio;if(freq>audio.sampleRate*.44)continue;
      const o=audio.createOscillator(),a=audio.createGain();
      o.type=type;o.frequency.setValueAtTime(freq*1.04,t);o.frequency.exponentialRampToValueAtTime(freq,t+.018);
      a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain*(peak?1.2:1),t+.002);
      a.gain.exponentialRampToValueAtTime(.0001,t+.22);
      o.connect(a).connect(punchBus);o.start(t);o.stop(t+.235);
    }
    const s=audio.createBufferSource(),bp=audio.createBiquadFilter(),ba=audio.createGain();
    s.buffer=noise;bp.type='bandpass';bp.frequency.value=3400;bp.Q.value=1.05;
    ba.gain.setValueAtTime(peak?.095:.07,t);ba.gain.exponentialRampToValueAtTime(.0001,t+.075);
    s.connect(bp).connect(ba).connect(punchBus);s.start(t);s.stop(t+.09);
   }catch{}
 }
 function coinSound(delay=0){
   try{
    if(!init())return;
    const t=audio.currentTime+delay+.003;
    for(const [dt,freq,dur] of [[0,1318,.12],[.055,1975,.18]]){
      const o=audio.createOscillator(),a=audio.createGain();
      o.type='sine';o.frequency.setValueAtTime(freq,t+dt);
      a.gain.setValueAtTime(.0001,t+dt);a.gain.exponentialRampToValueAtTime(.11,t+dt+.003);
      a.gain.exponentialRampToValueAtTime(.0001,t+dt+dur);
      o.connect(a).connect(master);o.start(t+dt);o.stop(t+dt+dur+.01);
    }
   }catch{}
 }
 function levelSound(){
   try{
    if(!init())return;
    const t=audio.currentTime+.003;
    for(const [i,freq] of [523.25,659.25,783.99,1046.5].entries()){
      const dt=i*.05,o=audio.createOscillator(),a=audio.createGain();
      o.type='triangle';o.frequency.setValueAtTime(freq,t+dt);
      a.gain.setValueAtTime(.0001,t+dt);a.gain.exponentialRampToValueAtTime(.095,t+dt+.005);
      a.gain.exponentialRampToValueAtTime(.0001,t+dt+.19);
      o.connect(a).connect(master);o.start(t+dt);o.stop(t+dt+.20);
    }
   }catch{}
 }
 function morphSound(){
   try{
    if(!init())return;
    const t=audio.currentTime+.003;
    for(const [i,freq] of [587.3,880,1174.6].entries()){
      const dt=i*.035,o=audio.createOscillator(),a=audio.createGain();
      o.type='sine';o.frequency.setValueAtTime(freq*.96,t+dt);o.frequency.exponentialRampToValueAtTime(freq,t+dt+.08);
      a.gain.setValueAtTime(.0001,t+dt);a.gain.exponentialRampToValueAtTime(.085,t+dt+.008);
      a.gain.exponentialRampToValueAtTime(.0001,t+dt+.22);
      o.connect(a).connect(master);o.start(t+dt);o.stop(t+dt+.24);
    }
   }catch{}
 }
 function crateTone(q,quick){
   if(quick||q<2){chink(q*4+2,.14,.115);return;}
   if(q===2){
     chink(4,.18,.17,0,false,.72);chink(11,.16,.105,.075);
     return;
   }
   chink(-3,.27,.22,0,true,1.45);
   chink(7,.18,.128,.10);
   chink(15,.20,.11,.19);
 }
 let timer,beat=0,track='',mix,theme;
 function ambience(g,prefs){
   const enabled=prefs.bgm&&prefs.sound;
   const storm=g.status==='play'&&!!g.hazard,urgent=g.status==='play'&&g.plays===1;
   const region=Fleet.port(g)%8;
   const name=[enabled,region,storm,urgent].join('-');
   if(name===track)return;
   clearInterval(timer);track=name;
   if(mix){mix.gain.cancelScheduledValues(audio.currentTime);mix.gain.setTargetAtTime(0,audio.currentTime,.04);mix=null;}
   if(!enabled)return;
   try{
     if(!init())return;
     mix=audio.createGain();mix.gain.value=.28;mix.connect(master);
     const key=[0,5,3,-2,2,7,5,0][region];
     theme={key,storm,urgent};beat=0;
     playBar();timer=setInterval(playBar,urgent?320:storm?415:590);
   }catch{track='';}
 }
 function playBar(){
   if(document.hidden||silent||!audio||audio.state!=='running')return;
   const {key,storm,urgent}=theme;
   const tone=(note,dur,gain,kind='sine')=>{
     const t=audio.currentTime,o=audio.createOscillator(),a=audio.createGain();
     o.type=kind;o.frequency.value=110*2**((key+note)/12);
     a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain,t+.065);
     a.gain.exponentialRampToValueAtTime(.0001,t+dur);
     o.connect(a).connect(mix);o.start(t);o.stop(t+dur+.02);
   };
   const root=(storm?[0,-2,-5,-1]:[0,-4,-7,-2])[Math.floor(beat/4)%4];
   if(beat%4===0){tone(root,3,.26);tone(root+7,2.6,.12);}
   const melody=(storm?[12,15,19,20,19,15,12,10]:[12,19,24,27,26,19,22,19])[beat%8];
   if(beat%8!==7||urgent)tone(root+melody,1.6,.115,'triangle');
   if(urgent&&beat%2===0)tone(-12,.38,.34);
   beat++;
 }
 function toss(ids){
   // Discards are visual copies. The replacement hand is playable immediately.
   for(const [i,id] of ids.entries()){
     const card=$('hand').querySelector('[data-i="'+id+'"]');
     if(!card)continue;
     const o=rect(card),copy=card.cloneNode(true);
     copy.removeAttribute('data-a');copy.removeAttribute('data-i');copy.tabIndex=-1;copy.disabled=true;
     copy.className=copy.className.replace('picked','');
     copy.style.cssText='position:absolute;width:'+card.offsetWidth+'px;height:'+card.offsetHeight+'px';
     spawn(copy,o.x,o.y);
     fly(copy,[{transform:'translate(-50%,-50%)',opacity:1},
       {transform:'translate(-50%,-50%) translate(22px,-16px) rotate(12deg) scale(.92)',opacity:.95,offset:.26},
       {transform:'translate(-50%,-50%) translate(-150px,105px) rotate(-42deg) scale(.34)',opacity:0}],
       {duration:250,delay:i*16,easing:'ease-in'});
   }
 }
 function now(p,g,cleared){
   const ratio=p.points/g.goal;
   return ratio>=1.5||ratio>=1&&p.points>=10000?'jackpot':
     cleared||ratio>=.45?'clear':'normal';
 }
 function rect(el){
   const r=el.getBoundingClientRect();
   return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};
 }
 function fly(el,frames,options){
   if(!el.animate){el.remove();return;}
   el.animate(frames,options).finished.catch(()=>{}).finally(()=>el.remove());
 }
 function spawn(element,x,y){
   element.style.left=x+'px';element.style.top=y+'px';$('fx').append(element);return element;
 }
 function quick(tier){
   if(tier==='jackpot'){chink(-5,.42,.24,0,true,1.9);chink(7,.32,.105,.09);}
   else if(tier==='clear'){chink(0,.30,.18,0,true);chink(7,.22,.095,.09);}
   else chink(1,.16,.12);
 }
 // A record is measured against the profile before this hand was saved.
 const marks=[
   {value:1e12,label:'万亿'},{value:1e8,label:'一亿'},
   {value:1e7,label:'千万'},{value:1e6,label:'百万'}
 ];
 const milestone=(points,best=0)=>marks.find(m=>points>=m.value&&best<m.value);
 function honor(points,ratio){
   if(ratio>=100)return '百倍极光';
   if(ratio>=10)return '十倍狂潮';
   const mark=milestone(points);
   return mark?mark.label+'破浪':ratio>=4?'烈焰狂潮':'';
 }
 // A beat points to an actual engine snapshot. Never reconstruct a score
 // from the rounded strings shown on the dial.
 const pipName=/(?:[♠♥♣♦](?:10|[2-9JQKA])|礁岩)$/;
 const heldName=/ · (海盐|淬钢)$/;
 function timeline(steps){
   const beats=[];
   for(let i=0;i<steps.length;i++){
     const start=i,prev=steps[i-1];
     let s=steps[i],name=s.name;
     const held=heldName.test(name);
     // In long runs, collect successive rounds of the same held card
     // (including alternating salt and steel), or identical gear hits.
     if(steps.length>=50&&s.id!=null){
       while(i+1<steps.length){
         const n=steps[i+1];
         if(n.id!==s.id)break;
         if(held?!heldName.test(n.name):!n.retrigger||n.name!==s.name||n.source!==s.source||n.add!==s.add)break;
         s=n;i++;
       }
     }
     const a=prev&&prev.a!==s.a,b=prev&&prev.b!==s.b;
     const count=i-start+1;
     const factor=s.add?.startsWith('×'),ratio=factor?s.b/prev.b:1;
     // A merged held-card beat can end on a red seal after a gear replay.
     // Keep the gear from every contributing round, once per visible beat.
     const sources=[...new Set(steps.slice(start,i+1).map(t=>t.source).filter(Boolean))];
     let add=s.add||'起手';
     if(count>1){
       if(held){
         const kinds=new Set(steps.slice(start,i+1).map(t=>t.name.split(' · ').pop()));
         name='留牌 · '+[...kinds].join('、');
       }
       name+=' · 共'+count+'次';
       add=factor?'×'+Fleet.fmt(ratio):'+'+Fleet.fmt(a?s.a-prev.a:s.b-prev.b);
     }else{
       if(s.source&&!name.startsWith(Fleet.relics[s.source][0])&&!name.includes(' · '))name=Fleet.relics[s.source][0]+' · '+name;
       if(s.retrigger&&pipName.test(name))name+=' 再计';
     }
     if(add.startsWith('+'))add+=a?' 点':' 倍率';
     const duration=!prev?320:name==='破浪'?440:name==='五件齐鸣'?380:
       count>1?220:ratio>=5?360:s.retrigger?200:s.id!=null?(pipName.test(name)?260:220):factor?320:260;
     beats.push({s,index:i,name,add,a,b,sources,duration,factor});
   }
   // Bound only the middle passage. Leave the opening, large single
   // multipliers and the last four beats room to breathe.
   const middle=beats.slice(3,-4).filter(t=>t.duration<360);
   const sum=list=>list.reduce((ms,t)=>ms+t.duration,0);
   const excess=sum(beats)-10200;
   if(excess>0&&middle.length){
     const speed=1-excess/sum(middle);
     for(const t of middle)t.duration=Math.max(135,Math.round(t.duration*speed));
   }
   return beats;
 }
 // Offset the two axes in time so the recoil follows a short arc.
 // Independent translation preserves the picked card's resting transform.
 const recoil=[
   [0,0,0],[.11,1,-.78],[.19,.52,-1],[.34,-.9,.38],
   [.48,.55,.24],[.63,-.33,-.32],[.79,.18,.12],[1,0,0]
 ];
 function shake(node,x,y,duration,amount){
   if(!amount||!node?.animate)return;
   node.animate(recoil.map(([offset,dx,dy])=>({
     offset,translate:(x*dx*amount)+'px '+(y*dy*amount)+'px',
     easing:offset===0?'ease-out':'ease-in-out'
   })),{duration:Math.min(duration-18,230)});
 }
 function number(node,value){
   writeScore(node,value);
   // Group separators and decimal points use about half a numeral's width.
   const len=node.textContent.replace(/[.,]/g,'').length;
   node.style.setProperty('--len',(len+node.textContent.length)/2+(node.lastElementChild?1:0));
 }
 // A tile of smooth noise shared by all active score fires.
 let turbulence;
 function noiseField(){
   const field=new Float32Array(256*256);
   const fade=x=>x*x*(3-2*x);
   let seed=4329;
   for(const size of [16,8,4]){
     const n=256/size,grid=new Float32Array(n*n);
     for(let k=0;k<grid.length;k++){
       seed=(1664525*seed+1013904223)>>>0;
       grid[k]=(seed/2147483648-1)*size/16;
     }
     for(let y=0;y<256;y++){
       const row=Math.floor(y/size)*n,next=(row+n)%grid.length,v=fade(y%size/size);
       for(let x=0;x<256;x++){
         const i=Math.floor(x/size),j=(i+1)%n,u=fade(x%size/size);
         field[y*256+x]+=(grid[row+i]*(1-u)+grid[row+j]*u)*(1-v)+(grid[next+i]*(1-u)+grid[next+j]*u)*v;
       }
     }
   }
   return field;
 }
 function sampleFlow(x,y){
   const i=x&255,j=(i+1)&255,k=(y&255)*256,l=(k+256)&65535;
   const u=x-Math.floor(x),v=y-Math.floor(y);
   return (turbulence[k+i]*(1-u)+turbulence[k+j]*u)*(1-v)+
     (turbulence[l+i]*(1-u)+turbulence[l+j]*u)*v;
 }
 const unit=x=>Math.min(1,Math.max(0,x));
 // The two plumes curl away from the number. A second, faster flow
 // erodes the outer silhouette and breaks the tips into small embers.
 function lightScore(node,delay){
   const host=node.parentElement,dial=node.closest('.score-dial');
   const total=host.parentElement.classList.contains('score-total');
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   if(!ctx)return;
   canvas.className='score-fire';canvas.setAttribute('aria-hidden','true');
   host.prepend(canvas);
   turbulence??=noiseField();
   const start=performance.now()+delay;
   // Touch screens use one sample per CSS pixel, keeping the same flame footprint.
   const scale=matchMedia('(pointer: coarse)').matches?1:1.5;
   let last=-Infinity,image,w,h;
   function draw(now){
     // Fade the last frame during collection instead of computing new pixels.
     if(!canvas.isConnected||dial.parentElement.dataset.stage==='collect')return;
     requestAnimationFrame(draw);
     if(now<start||now-last<30)return;
     last=now;
     const width=canvas.clientWidth,height=canvas.clientHeight;
     if(!width||!height)return;
     if(width!==w||height!==h){
       w=width;h=height;
       canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
       image=ctx.createImageData(canvas.width,canvas.height);
     }
     const time=(now-start)*.001,heat=Number(dial.dataset.heat);
     const rise=unit(time*5.6),power=[0,.72,.88,1,1][heat]*rise;
     const blue=heat===4||node.className==='chip';
     const pixels=image.data,W=image.width,H=image.height;
     const half=host.clientWidth/(2*h),edge=Math.max(.12,w/h*.5-half);
     const drift=total?0:blue?61:129;
     let p=0;
     for(let j=0;j<H;j++){
       const y=1-(j+.5)/H,flow=y*43-time*65+drift;
       const taper=unit((1-y)*10)*unit(y*8);
       for(let i=0;i<W;i++){
         const x=(i-W*.5)/H,d=Math.abs(x)-half;
         const side=x<0?-1:1;
         const warp=sampleFlow(x*34+86,flow+97);
         const u=x+(.06+.18*y)*warp;
         const swirl=sampleFlow(u*65,flow*1.14+31);
         const grit=sampleFlow(u*118+160,y*83-time*129);
         const column=d/edge-.18-.39*y+side*warp*(.14+.29*y)+.13*swirl;
         const cut=unit(1-Math.abs(column)*1.68);
         const fuel=.17+.65*cut+.21*swirl+.085*grit;
         const flame=power*fuel-y+.15;
         const base=unit((y-.055-.19*unit(d/edge)**2+swirl*.075)*8);
         const tail=unit((.99-d/edge+.07*warp)*3.15);
         const glow=unit(1-Math.abs(d/edge-.20)*1.1)*unit(1-Math.abs(y-.36)*1.65);
         const alpha=unit(flame*12+.24)*base*unit(1.1-Math.max(0,-d)*1.35);
         const mid=unit(flame*7-.33),core=unit(flame*6-1.47);
         const hot=unit(flame*7-3.1);
         pixels[p++]=blue?32+mid*6+core*109+hot*106:211+mid*44;
         pixels[p++]=blue?85+mid*102+core*68:42+mid*67+core*98+hot*48;
         pixels[p++]=blue?250:10+mid*5+core*25+hot*152;
         pixels[p++]=255*taper*tail*rise*unit((total ? .97 : .8)*alpha+.49*glow*glow+.1*glow);
       }
     }
     ctx.putImageData(image,0,0);
   }
   requestAnimationFrame(draw);
 }
 function heatScore(dial,ratio,delay){
   const heat=ratio>=100?4:ratio>=10?3:ratio>=4?2:ratio>=1?1:0;
   if(!heat){
     if(!dial.dataset.heat)return;
     delete dial.dataset.heat;
     for(const fire of dial.querySelectorAll('.score-fire'))fire.remove();
     return;
   }
   dial.dataset.heat=heat;
   for(const node of dial.querySelectorAll('b')){
     if(!node.parentElement.querySelector('.score-fire'))lightScore(node,delay);
   }
 }
 function clearHit(){
   for(const node of document.querySelectorAll('#hand [data-hit],#perks [data-hit]'))delete node.dataset.hit;
 }
 async function run(p,g,cleared,firstMark,amount=1){
   const app=$('app'),slot=$('readout'),beats=timeline(p.steps);
   const cards=new Map([...$('hand').children].map(c=>[Number(c.dataset.i),c]));
   const picked=[...cards.values()].filter(c=>c.classList.contains('picked'));
   const gear=new Map(g.items.map((key,i)=>[key,$('perks').querySelector('.slot[data-i="'+i+'"]')]));
   const tier=now(p,g,cleared);
   // The preview still sizes the grid, even if the phone rotates mid-hand.
   slot.setAttribute('aria-busy','true');
   app.dataset.fx='score';slot.dataset.tier=tier;
   for(const card of cards.values())for(const anim of card.getAnimations())if(anim.playState==='running')anim.cancel();
   for(const id of p.scoring)cards.get(id)?.classList.add('scored');
   const dial=html('','score-dial');
   dial.innerHTML='<div class="equation"><div>点数<span class="score-value cool"><b class="chip"></b></span></div><i>×</i><div>倍率<span class="score-value"><b class="mult"></b></span></div></div>'+
     '<div class="score-note"><span></span><strong></strong></div>';
   slot.append(dial);
   const chip=dial.querySelector('.chip'),mult=dial.querySelector('.mult');
   const note=dial.lastElementChild;
   let target=performance.now();
   cardSlap();
   for(const [i,t] of beats.entries()){
     const {s,name,add,sources,a,b,duration,factor}=t;
     if(i){
       // Give the audio clock time to start on the first hand. Keep only
       // a short lookahead so skipping does not queue a long tail of sounds.
       const lead=target-performance.now()-165;
       if(lead>12&&!await wait(lead))return;
       const at=audio?.state==='running'?audio.currentTime+Math.max(.003,(target-outputTime())/1000):undefined;
       const pitch=Math.min(16,i*Math.min(1,19/beats.length));
       if(factor&&duration>=300)xMultBlast(pitch*.65,duration>=360,at);
       else if(b)multHit(pitch,at);
       else chipPop(pitch,at);
       if(!await wait(Math.max(0,target-performance.now())))return;
       if(performance.now()-target>32)target=performance.now();
     }
     clearHit();
     slot.dataset.stage='beat';
     dial.dataset.step=t.index;
     if(!i||a)number(chip,s.a);
     if(!i||b)number(mult,s.b);
     note.firstChild.textContent=name;
     note.lastChild.textContent=add;
     note.dataset.side=a&&!b?'chip':b&&!a?'mult':'both';
     const card=cards.get(s.id),direction=i%2?1:-1;
     if(card){
       card.dataset.hit='active';
       shake(card,4.5*direction,6,duration,amount);
     }
     for(const source of sources){
       const tool=gear.get(source);
       if(!tool)continue;
       tool.dataset.hit=card?'linked':'active';
       shake(tool,6*direction,9,duration,amount);
     }
     const ratio=Math.floor(s.a*s.b+1e-8)/g.goal;
     const charged=ratio>=.5,baseHit=!i&&charged;
     const kick=charged?4:3;
     if(a||baseHit)shake(chip,-direction*kick,kick,duration,amount);
     if(b||baseHit)shake(mult,-direction*(factor?kick+1:kick),kick,duration,amount);
     // A last-beat crossing lights the total, avoiding a brief flash
     // on the equation just before it disappears.
     if(dial.dataset.heat||i<beats.length-1)heatScore(dial,ratio,Math.min(230,duration-18));
     if(cleared&&i===Math.max(1,beats.length-3))app.classList.add('landfall');
     if(i===beats.length-1&&tier!=='normal')dial.classList.add('gilded');
     target+=duration;
   }
   if(!await wait(Math.max(0,target-performance.now())))return;
   clearHit();
   if(cleared)app.classList.add('landfall');
   slot.dataset.stage='total';
   dial.innerHTML='<div class="score-total"><span class="score-value"><b></b></span></div><div class="score-note"></div>';
   const total=dial.querySelector('b');
   number(total,p.points);
   dial.lastChild.textContent='本手得分 · '+(firstMark?'首次突破'+firstMark.label:
     honor(p.points,p.points/g.goal)||(cleared?'冲破目标':p.steps[0].name));
   const ratio=p.points/g.goal;
   shake(total,ratio>=1?6:4,ratio>=.5?4:3,320,amount);
   heatScore(dial,ratio,230);
   quick(tier);
   if(!await wait(ratio>=1?1050:800))return;
   slot.dataset.stage='collect';
   $('score').classList.toggle('large',g.goal>=10000||g.score>=10000);
   writeScore($('digits'),g.score);
   $('score').querySelector('.track div').style.width=Math.min(100,100*g.score/g.goal)+'%';
   for(const c of picked)c.classList.add('collected');
   await wait(260);
 }
 function finish(){
   skipWait=null;
   const slot=$('readout');
   clearHit();
   for(const c of $('hand').children)c.classList.remove('scored','collected');
   slot.querySelector('.score-dial')?.remove();
   slot.removeAttribute('aria-busy');delete slot.dataset.stage;delete slot.dataset.tier;
   $('app').classList.remove('landfall');delete $('app').dataset.fx;
 }
 function levelUp(name,fromA,fromB,toA,toB){
   const b=spawn(html('','fx-banner level'),innerWidth/2,Math.min(140,innerHeight*.22));
   b.innerHTML=`<small>牌型升级</small><strong>${name}</strong><span><em>${Fleet.fmt(fromA)}×${Fleet.fmt(fromB)}</em> → <b>${Fleet.fmt(toA)}×${Fleet.fmt(toB)}</b></span>`;
   fly(b,[
     {transform:'translate(-50%,-50%) scale(.75)',opacity:0},
     {transform:'translate(-50%,-50%) scale(1.06)',opacity:1,offset:.18},
     {transform:'translate(-50%,-50%) scale(1)',opacity:1,offset:.78},
     {transform:'translate(-50%,-62%) scale(.95)',opacity:0}
   ],{duration:1150,easing:'cubic-bezier(.22,1.3,.36,1)'});
   levelSound();
 }
 function morphBanner(label,sub){
   const b=spawn(html('','fx-banner morph'),innerWidth/2,Math.min(150,innerHeight*.24));
   b.innerHTML=`<small>${label}</small><strong>${sub}</strong>`;
   fly(b,[
     {transform:'translate(-50%,-50%) rotateY(65deg) scale(.8)',opacity:0},
     {transform:'translate(-50%,-50%) rotateY(0deg) scale(1.05)',opacity:1,offset:.22},
     {transform:'translate(-50%,-50%) scale(1)',opacity:1,offset:.76},
     {transform:'translate(-50%,-60%) scale(.94)',opacity:0}
   ],{duration:950,easing:'cubic-bezier(.22,1.3,.36,1)'});
   morphSound();
 }
 return {scoreHTML,milestone,honor,chink,crateTone,ambience,mute,now,quick,run,skip,finish,toss,levelUp,morphBanner,coinSound,levelSound,morphSound,cardFlick,cardSweep,cardSlap};
})();
