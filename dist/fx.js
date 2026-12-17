/* Night Passage: original Foley synthesis and decorative scoring. Never writes game state. */
'use strict';
const PassageFX=(()=>{
 const $=id=>document.getElementById(id);
 const format=()=>Fleet.fmt;
 const html=(text,className)=>{const e=document.createElement('div');e.className=className;e.textContent=text;return e};
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 let audio=null, master=null, noise=null, silent=false;
 const release=new Set();
 function init(){
   const C=window.AudioContext||window.webkitAudioContext;
   if(!C||silent)return false;
   if(!audio){
     audio=new C();
     master=audio.createGain();master.gain.value=.48;
     const limiter=audio.createDynamicsCompressor();
     limiter.threshold.value=-14;limiter.attack.value=.003;limiter.release.value=.12;
     master.connect(limiter).connect(audio.destination);
     noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.17),audio.sampleRate);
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
 function impact(t,amount=1,metal=false){
   const s=audio.createBufferSource(),filter=audio.createBiquadFilter(),v=audio.createGain();
   s.buffer=noise;filter.type='bandpass';filter.frequency.value=metal?3800:870;filter.Q.value=metal?.9:1.18;
   v.gain.setValueAtTime(.34*amount,t);v.gain.exponentialRampToValueAtTime(.0001,t+(metal?.027:.095));
   s.connect(filter).connect(v).connect(master);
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
   if(mix)mix.gain.setTargetAtTime(0,audio.currentTime,.04);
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
 // One bounded, temporary drawing surface. Geometry uses viewport coordinates
 // to confine local peaks to the scoring cell on phone and desktop.
 let ink=null;
 function wake(){
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   if(!ctx)return null;
   canvas.className='wake';$('fx').prepend(canvas);
   let frame=0,events=[];
   function resize(){
     const d=Math.min(devicePixelRatio||1,2,Math.sqrt(2200000/(innerWidth*innerHeight)));
     canvas.width=Math.ceil(innerWidth*d);canvas.height=Math.ceil(innerHeight*d);
     ctx.setTransform(d,0,0,d,0,0);ctx.globalCompositeOperation='lighter';
   }
   resize();window.addEventListener('resize',resize);
   function draw(now){
     ctx.clearRect(0,0,innerWidth,innerHeight);
     events=events.filter(e=>{
       const t=Math.max(0,(now-e.start)/e.ms);
       if(t>=1)return false;
       ctx.save();e.paint(t);ctx.restore();return true;
     });
     frame=events.length?requestAnimationFrame(draw):0;
   }
   function add(ms,paint){
     if(events.length>=18)events.shift();
     events.push({start:performance.now(),ms,paint});
     if(!frame)frame=requestAnimationFrame(draw);
   }
   function halo(x,y,size,color,a){
     const g=ctx.createRadialGradient(x,y,0,x,y,size);
     g.addColorStop(0,color);g.addColorStop(1,color+'00');
     ctx.globalAlpha=a;ctx.fillStyle=g;ctx.fillRect(x-size,y-size,2*size,2*size);
   }
   const pi=Math.PI;
   function burst(o,color,power=1,grand=false){
     const count=grand?68:Math.round(12*power);
     const size=grand?Math.min(320,Math.max(170,o.w*.65)):44*power;
     add(grand?750:330,t=>{
       const u=1-(1-t)**3;
       ctx.translate(o.x,o.y);
       halo(0,0,size*.85,color,(grand?.62:.46)*(1-t)**2);
       ctx.fillStyle=color;
       for(let i=1;i<=count;i++){
         const ang=i*2.39996+.4, r=size*(.44+.82*(i%11)/10);
         const x=r*Math.cos(ang),y=r*Math.sin(ang)*(grand?.8:.94);
         const orbit=grand?.29+.71*u:u;
         const dx=x*orbit,dy=y*orbit+(grand?96:27)*t*t;
         const length=r*(i%3?.23:.62)*(1-t)**2;
         const w=(grand?3:1.8)*(1-t)*(1+i%5*.27);
         ctx.globalAlpha=(1-t*t)*(i%4?.83:.42);
         ctx.fillStyle=i%4===0?'#fffbd3':i%4===1?'#ffab32':color;
         ctx.beginPath();
         if(i%5===0){
           for(let j=0;j<8;j++){
             const b=pi*j/4,rad=w*(j%2?.48:2.2);
             ctx.lineTo(dx+Math.cos(b)*rad,dy+Math.sin(b)*rad);
           }
         }else{
           ctx.moveTo(dx,dy);
           ctx.lineTo(dx-length*Math.cos(ang)-w*Math.sin(ang),dy-length*Math.sin(ang)+w*Math.cos(ang));
           ctx.lineTo(dx-length*1.5*Math.cos(ang),dy-length*1.5*Math.sin(ang));
           ctx.lineTo(dx-length*Math.cos(ang)+w*Math.sin(ang),dy-length*Math.sin(ang)-w*Math.cos(ang));
         }
         ctx.closePath();ctx.fill();
       }
     });
   }
   // Each crest curls up from the scoring cell, with a lighter core and
   // separated spray. Hold the peak while the multiplier changes.
   function jets(o,color,power){
     add(355,t=>{
       ctx.translate(o.x,o.y-o.h*.43);
       const h=Math.min(52,o.h*.8)*power;
       const pulse=Math.sin(pi*Math.sqrt(t));
       const width=o.w/8;
       const plume=(x,w,height,bend)=>{
         ctx.beginPath();ctx.moveTo(x-w,5);
         ctx.bezierCurveTo(x-w,-height*.42,x+bend-width*.2,-height*.43,x+bend,-height);
         ctx.bezierCurveTo(x+bend+w*.86,-height*.51,x+w,-height*.41,x+w,5);
         ctx.closePath();ctx.fill();
       };
       for(let i=-4;i<=4;i++){
         const u=i/4;
         const x=o.w*.428*u;
         const height=h*(.62+.31*Math.sin(5*i+6*t)+.17*Math.cos(3*i))*(.24+.82*pulse);
         const bend=height*(.26*Math.cos(i+5*t)+u*.4);
         ctx.globalAlpha=.58*(1-t);ctx.fillStyle=color;
         plume(x,width*.82,height,bend);
         ctx.globalAlpha=.83*(1-t);ctx.fillStyle='#fffad1';
         plume(x,width*.42,height*.56,bend*.54);
         ctx.globalAlpha=pulse*(1-t);ctx.fillStyle=color;
         ctx.fillRect(x+2*bend,-height*.64-h*t*.92,2+2*pulse,5*pulse);
       }
     });
   }
   function breakers(o){
     const r=Math.min(174,o.w*.45);
     add(795,t=>{
       ctx.translate(o.x,o.y);
       const rise=1-(1-t)**4;
       for(let j=0;j<2;j++){
         ctx.rotate(pi);
         for(let i=0;i<4;i++){
           const radius=r*(.45+rise*.47+i*.052);
           const head=-pi*.46+rise*3.16+i*.07;
           const sweep=Math.sin(pi*t)*1.6;
           ctx.beginPath();ctx.arc(0,0,radius,head-sweep,head);
           ctx.lineWidth=2+i*.78;ctx.lineCap='round';
           ctx.strokeStyle=i===2?'#e2fffc':'#24efda';ctx.globalAlpha=(i===2?.95:.55)*(1-t*t);ctx.stroke();
           if(i===2)halo(Math.cos(head)*radius,Math.sin(head)*radius,31,'#37ffd7',1-t);
         }
       }
     });
   }
   return {burst,jets,breakers,stop(){
     cancelAnimationFrame(frame);window.removeEventListener('resize',resize);canvas.remove();events=[];
   }};
 }
 const red='#ff593d',gold='#ffc237',surf='#47ffe4';
 const move=(el,frames,duration)=>el?.animate?.(frames,{duration,easing:'linear'});
 function recoil(force){
   for(const el of [$('hand'),document.querySelector('.stage'),$('perks')]){
     move(el,[[0,0],[-.6,1],[.48,-.65],[-.27,.34],[.16,-.12],[0,0]].map(([x,y])=>({
       translate:x*force+'px '+y*force+'px'
     })),force>4?190:122);
   }
 }
 function fan(cards){
   const hand=rect($('hand'));
   const count=cards.length;
   for(const [i,c] of cards.entries()){
     c.getAnimations().forEach(a=>a.cancel());
     const w=c.offsetWidth,h=c.offsetHeight;
     const scale=Math.min(1.13,(hand.w-28)/(w*count+6*(count-1)),hand.h*.63/h);
     const k=i-(count-1)/2;
     const x=(hand.w-w)/2+k*(w*scale+6)-c.offsetLeft;
     const y=hand.h*.48-h/2+4*k*k-c.offsetTop+6;
     c.classList.add('in-play');
     c.style.setProperty('--reach',x+'px '+y+'px');
     c.style.setProperty('--tilt',k*3.2+'deg');
     c.style.setProperty('--zoom',scale);
   }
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
       {transform:'translate(-50%,-50%) translate(16px,-12px) rotate(9deg) scale(.92)',opacity:.95,offset:.27},
       {transform:'translate(-50%,-50%) translate(-130px,95px) rotate(-36deg) scale(.36)',opacity:0}],
       {duration:250,delay:i*16,easing:'ease-in'});
   }
 }
 function now(p,g,cleared){
   const ratio=p.points/g.goal;
   return ratio>=1.5||ratio>=1&&p.points>=10000?'jackpot':
     cleared||ratio>=.45?'clear':'normal';
 }
 function stage(markup,tag){
   const slot=$('readout');slot.classList.add('casting');slot.dataset.stage=tag;
   slot.innerHTML=markup;
 }
 function rect(el){
   const r=el.getBoundingClientRect();
   return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};
 }
 function fly(el,frames,options,untilDone=true){
   if(!el.animate){if(untilDone)el.remove();return Promise.resolve();}
   const a=el.animate(frames,options);
   if(!untilDone)return a.finished.catch(()=>{});
   release.add(el);
   return a.finished.catch(()=>{}).finally(()=>{release.delete(el);el.remove()});
 }
 function spawn(element,x,y){
   element.style.left=x+'px';element.style.top=y+'px';$('fx').append(element);return element;
 }
 function pipLabel(o,amount,kind,contact){
   const x=Math.max(30,Math.min(innerWidth-30,o.x+Math.min(15,o.w*.22)));
   const y=Math.max(18,o.y-o.h*.34);
   const el=spawn(html(amount,'fx-float local-pip '+(kind==='mult'?'mult':'chip')),x,y);
   fly(el,[
     {transform:'translate(-50%,-50%) scale(.86)',opacity:0},
     {transform:'translate(-50%,-50%) translateY(-3px) scale(1.07)',opacity:1,offset:.14},
     {transform:'translate(-50%,-50%) translateY(-8px) scale(1)',opacity:1,offset:.6},
     {transform:'translate(-50%,-50%) translateY(-14px) scale(.96)',opacity:0}
   ],{duration:210,delay:contact,easing:'ease-out',fill:'backwards'});
 }
 function quick(tier){
   if(tier==='jackpot'){chink(-5,.27,.16,0,true);chink(12,.21,.11,.11);}
   else if(tier==='clear'){chink(4,.18,.14);chink(9,.17,.10,.09);}
   else chink(1,.16,.12);
 }
 const punchAnimations=new Map();
 function punch(card,intensity=1,phase='pip',order=0){
   if(!card.animate)return;
   const prior=punchAnimations.get(card);prior?.cancel();
   const {x,w}=rect(card),edge=x-w/2<22?1:x+w/2>innerWidth-22?-1:0;
   const side=edge||(Number(card.dataset.i)%2===0?1:-1);
   const round=n=>Math.round(n*10)/10;
   const frame=(dx,dy,angle,sx,sy,light,offset)=>({
     transform:'translate('+round(dx*intensity*side)+'px,'+round(-6+dy*intensity)+'px) rotate('+round(angle*intensity*side)+'deg) scale('+sx+','+sy+')',
     filter:'brightness('+light+')',offset
   });
   card.dataset.punch=phase;
   const local=phase==='pip';
   const a=card.animate(local?[
     frame(0,0,0,1,1,1,0),
     frame(0,8,0,1.055,.815,1.09,.16),
     frame(2,-5,2,.985,1.055,1.095,.40),
     frame(0,1.5,0,1.015,.967,1,.67),
     frame(0,0,0,1,1,1,1),
   ]:[
     frame(0,0,0,1,1,1,0),
     frame(3,4,2,1.03,.88,1.10,.13),
     frame(8,-7,7,.98,1.078,1.17,.32),
     frame(edge?4:-5,-1,-5,1.045,.96,1.08,.53),
     frame(3,-3,2,1,1.022,1,.72),
     frame(0,0,0,1,1,1,1)
   ],{duration:phase==='jackpot'?221:local?160:188,delay:(order%5)*5,easing:'linear'});
   punchAnimations.set(card,a);
   a.finished.catch(()=>{}).finally(()=>{
     if(punchAnimations.get(card)!==a)return;
     punchAnimations.delete(card);delete card.dataset.punch;
   });
 }
 function groupPunch(cards,intensity,phase){
   cards.forEach((card,i)=>punch(card,intensity,phase,i));
 }
 // Redraw the actual displayed numbers at paint time. The model and saved
 // result do not wait for (or depend on) these decorative interpolations.
 function roll(duration,paint){
   return new Promise(resolve=>{
     const start=performance.now();
     paint(0);
     const frame=now=>{
       const t=Math.max(0,Math.min(1,(now-start)/duration));
       paint(1-(1-t)*(1-t));
       if(t<1)requestAnimationFrame(frame);
       else resolve();
     };
     requestAnimationFrame(frame);
   });
 }
 function rollBeat(a,b,s,last,tick,fmt){
   if(!last)return;
   const moving=a&&s.a!==last.a?a:b&&s.b!==last.b?b:null;
   moving?.classList.add('rolling-number');
   return roll(Math.min(155,tick-28),t=>{
     if(!moving?.isConnected)return;
     if(a)a.textContent=fmt(t>=1?s.a:Math.floor(last.a+(s.a-last.a)*t));
     if(b)b.textContent=fmt(t>=1?s.b:last.b+(s.b-last.b)*t);
     if(t>=1)moving.classList.remove('rolling-number');
   });
 }
 async function run(p,g,cleared){
   const fmt=format(), digits=$('digits'), track=document.querySelector('.track>div'),tier=now(p,g,cleared);
   const slot=$('readout');
   slot.dataset.tier=tier;slot.setAttribute('aria-busy','true');$('app').dataset.fx=tier;
   const visualCards=Array.from(new Set(p.steps.map(s=>s.id).filter(i=>i!=null)))
     .map(id=>document.querySelector('[data-a="pick"][data-i="'+id+'"]')).filter(Boolean);
   const scored=visualCards.filter(c=>p.scoring.includes(Number(c.dataset.i)));
   const surface=()=>ink||(ink=wake());
   // Identical model steps, compressed pacing for long chains: the busy
   // state consumes one step at a time, but never compounds pauses per hit.
   const pace=p.steps.length>15?92:p.steps.length>9?126:155;
   const overdrive=p.points>=g.goal*10;
   fan(visualCards);
   let last=null;
   for(const [i,s] of p.steps.entries()){
     const kind=!i?'base':s.b!==last.b||s.add?.startsWith('×')?'mult':'chips';
     const factor=!!last&&s.add?.startsWith('×')&&s.b>last.b;
     const signature=factor&&['五件齐鸣','破浪','雷鸣炮'].includes(s.name);
     const notch=factor&&s.b/last.b>=1.95;
     const peak=signature||notch;
     const gear=s.source?document.querySelector('.slot[data-i="'+g.items.indexOf(s.source)+'"]'):null;
     const card=s.id!=null?document.querySelector('[data-a="pick"][data-i="'+s.id+'"]'):null;
     const tick=i===0?152:peak?Math.max(pace,157):pace;
     const small=n=>fmt(n).length>=10?'mini':fmt(n).length>=7?'tiny':fmt(n).length>=5?'wide':'';
     slot.classList.toggle('multiplying',factor);
     slot.style.setProperty('--heat',peak?'.56':factor?'.27':'.07');
     stage(`<div class="score-beat" data-kind="${kind}">
       <div class="beat-l"><small>${i?i+' / '+(p.steps.length-1):'起手'}</small><b>${s.name}</b>
       ${s.add?'<span class="beat-incr '+(kind==='mult'?'mult':'chip')+'">'+s.add+'</span>':''}</div>
       <span class="beat-n"><b class="chip ${small(s.a)}">${fmt(last?.a??s.a)}</b><i>×</i><b class="mult ${small(s.b)}">${fmt(last?.b??s.b)}</b></span></div>`,i?'beat':'base');
     const channel=slot.querySelector(kind==='mult'?'.beat-n .mult':kind==='chips'?'.beat-n .chip':'.beat-n');
     if(i){
       const contact=card&&!factor?26:gear&&!factor?19:0;
       if(factor){
         groupPunch(scored,signature?1.2:notch?1.03:.62,'mult');
         if(peak){
           const color=signature?surf:red;
           const center=rect(channel);
           surface()?.burst(center,color,signature?.85:.6);
           if(signature)surface()?.jets(center,color,.78);
           if(signature){
             const badge=document.querySelector('.surf-badge');
             move(badge,[{filter:'brightness(1.55)',transform:'scale(.9)'},{transform:'scale(1.07)',offset:.3},{transform:'none',filter:'none'}],172);
           }
         }
       }else if(card)punch(card,1,'pip');
       if(gear){
         move(gear,[{transform:'none'},{transform:'scale(1.045,.87)',offset:.13},
           {transform:'translateY(-4px) rotate(3deg) scale(1.10)',filter:'brightness(1.25)',offset:.37},
           {transform:'none'}],146);
       }
       if(card||gear)pipLabel(rect(card||gear),s.add,kind,contact);
       const note=[0,2,4,6,7,9,11,12,14][Math.min(i-1,8)]+(factor?3:0);
       if(factor){
         chink(note,.16,peak?.162:.12,0,false,peak?1.42:.89);
         if(peak)chink(note+7,.135,.09,.058);
       }else chink(note,.091,card?.125:.108,contact/1000,false,card?1.35:.8);
       if(contact)await wait(contact);
       move(channel,peak?[{transform:'scale(.96,.9)'},{transform:'scale(1.13,1.11)',offset:.27},{transform:'none'}]:
         [{transform:'translateY(2px) scale(.98,.966)'},{transform:'translateY(-2px) scale(1.045)',offset:.35},{transform:'none'}],peak?136:95);
       rollBeat(slot.querySelector('.beat-n .chip'),slot.querySelector('.beat-n .mult'),s,last,tick-contact,fmt);
       await wait(tick-contact);
     }else await wait(tick);
     last=s;
   }
   slot.classList.remove('multiplying');
   const big=tier==='jackpot',strong=tier!=='normal';
   // A quiet/dim breath after the chain distinguishes the result from hits.
   const rest=overdrive?134:big?113:strong?81:51;
   slot.classList.add('holding');await wait(rest);slot.classList.remove('holding');
   const title=overdrive?'十倍狂潮':p.chain===5?'五件齐鸣':p.crest?'破浪爆发':big?'宝藏爆分':cleared?'冲破目标':strong?'强力一手':'本手入账';
   stage(`<div class="score-total ${tier}" role="status"><small>${title}</small><b>+0</b><i>${fmt(p.a)} × ${fmt(p.b)}</i></div>`,'total');
   if(p.crest||overdrive)slot.classList.add('surging');
   const tally=slot.querySelector('.score-total b');
   const start=rect(slot),end=rect(digits);
   const length=Math.max(fmt(p.points).length,p.points>=1e7?9:0);
   tally.style.fontSize=Math.min(big?82:strong?70:49,start.w/(.69*(1+length)),innerHeight*.132)+'px';
   const duration=overdrive?458:big?365:strong?281:185;
   if(strong){
     chink(-5,.105,.086);
     chink(1,.113,.097,duration*.39/1000);
     if(big)chink(8,.121,.105,duration*.73/1000);
   }
   await roll(duration,u=>{if(tally.isConnected)tally.textContent='+'+fmt(u>=1?p.points:Math.floor(p.points*u))});
   const moment=rect(tally);
   if(big){
     slot.dataset.stage='slam';
     groupPunch(scored,overdrive?1.28:1.07,'jackpot');
     const draw=surface();
     draw?.burst(moment,overdrive?surf:gold,overdrive?1.45:1.14,overdrive);
     if(overdrive){draw?.breakers(moment);recoil(3.8);}
     chink(-5,.25,.211,0,true,1.24);chink(13,.205,.116,.110);
   }else if(strong){
     slot.dataset.stage='slam';
     surface()?.burst(moment,gold,.68);
     chink(-1,.18,.155,0,false,1.13);chink(8,.13,.091,.073);
   }else chink(3,.105,.124,0,false,.83);
   move(tally,[{transform:'scale(.94,.84)'},{transform:'scale(1.07,1.1)',offset:.29},{transform:'none'}],big?213:145);
   await wait(overdrive?344:big?293:strong?238:128);
   if(strong){
     const travel=spawn(html('+'+fmt(p.points),'fx-transfer'),moment.x,moment.y);
     const dx=end.x-moment.x,dy=end.y-moment.y;
     await fly(travel,[{transform:'translate(-50%,-50%) scale(.92)',opacity:.85},
       {transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(.44)',opacity:.16}],
       {duration:166,easing:'cubic-bezier(.22,.62,.29,1)'});
   }
   const old=g.score-p.points, wrap=digits.closest('.stage');
   wrap.classList.add('received');track.classList.add('tracking-number');digits.classList.add('rolling-number');
   await roll(big?324:strong?282:205,u=>{
     const n=u>=1?g.score:old+Math.floor(p.points*u);
     digits.textContent=fmt(n);
     track.style.width=Math.min(100,100*n/g.goal)+'%';
   });
   track.classList.remove('tracking-number');digits.classList.remove('rolling-number');
   chink(tier==='normal'?4:11,.099,.082);
   await wait(cleared?178:59);wrap.classList.remove('received');
 }
 function finish(){
   const slot=$('readout');
   for(const [card,a] of punchAnimations){a.cancel();delete card.dataset.punch;}
   punchAnimations.clear();
   ink?.stop();ink=null;
   for(const card of document.querySelectorAll('.in-play')){
     card.classList.remove('in-play');
     for(const k of ['--reach','--tilt','--zoom'])card.style.removeProperty(k);
   }
   slot.style.removeProperty('--heat');
   slot.removeAttribute('aria-busy');slot.classList.remove('casting','sending','surging','multiplying','holding');delete slot.dataset.stage;delete slot.dataset.tier;delete $('app').dataset.fx;
   for(const el of release)el.remove();release.clear();
 }
 return {chink,crateTone,ambience,mute,now,quick,run,finish,toss};
})();
