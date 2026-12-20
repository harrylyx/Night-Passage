// Rebuild only the self-contained playtest. Neither shipping package loads lab code.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),src=path.join(root,'dist'),out=path.join(root,'dist-lab');
const read=(dir,name)=>fs.readFileSync(path.join(root,dir,name),'utf8');
function insert(s,anchor,value){
 if(s.split(anchor).length!==2)throw Error('Bad playtest build anchor '+anchor);
 return s.replace(anchor,()=>value);
}
fs.mkdirSync(path.join(out,'fonts'),{recursive:true});
const files=fs.readdirSync(src,{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
 .map(f=>path.relative(src,path.join(f.parentPath,f.name)));
for(const f of files)fs.copyFileSync(path.join(src,f),path.join(out,f));
let html=insert(read('dist','index.html'),'<title>','<title>对照试玩 · ');
html=insert(html,'<div class="brand">','<button class="brand" data-a="lab" aria-label="切换试玩方案">');
html=insert(html,'<small>NIGHT PASSAGE</small></div></div>','<small id="arm"></small></div></button>');
fs.writeFileSync(path.join(out,'index.html'),html);
fs.appendFileSync(path.join(out,'theme.css'),`
button.brand{padding:0;background:none;border:0;text-align:left}
.brand #arm{font:700 11px/1.3 var(--type);letter-spacing:.05em;color:var(--sea)}
.lab-link{margin:6px 0}
`);
// Capture a real run just after scoring, before any shop action, with no cheats.
const {run}=require('../tests/routes.cjs'),{strategies}=require('../sim/design.cjs');
let checkpoint;
run(strategies[0],'WAKE24',g=>{
 if(g.leg===14&&g.status==='won')checkpoint=structuredClone(g);
},{engine:require('../lab/conditions').engine(require('../dist/fleet'),'A')});
if(checkpoint?.coins!==13||checkpoint.deck.filter(c=>c.s===1).length!==29)throw Error('Recheck the midgame sample');
let s=read('dist','bridge.js');
s=insert(s,' F=Fleet;',` query=new URLSearchParams(location.search);
const arm=Object.hasOwn(PassageLab.arms,query.get('arm'))?query.get('arm'):'A';
const F=logVoyage(PassageLab.engine(Fleet,arm));
$('arm').textContent='试玩 '+arm+' · '+PassageLab.arms[arm].name+' ›';
const seed0=/^[A-Z0-9]{1,12}$/.test(query.get('seed')||'')?query.get('seed'):'LUNA10';
const index0=(k,rows)=>rows[+query.get(k)]?+query.get(k):0;`);
s=insert(s,"'night-passage:1'","'night-passage:lab:1:'+arm");
s=insert(s,"F.start('LUNA10')","F.start(seed0,index0('ship',F.ships),index0('mode',F.modes),query.get('daily')==='1')");
s=insert(s,'pane=name;',`pane=name;
 if(['store','settings','finish'].includes(name))content=labLink()+content;`);
s=insert(s,'function action(a,v){','const labCheckpoint='+JSON.stringify(checkpoint)+';\n'+read('lab','panel.js')+'\nfunction action(a,v){\n if(labAction(a,v))return;');
s=insert(s,"const dyeRule='每港限染一次，花费 2 金币';",'const dyeRule=PassageLab.arms[arm].detail;');
s=insert(s,'render();resume();ready=true;','render();resume();ready=true;if(!valid&&!query.has("arm"))labPanel();');
fs.writeFileSync(path.join(out,'bridge.js'),[read('lab','conditions.js'),read('lab','log.js'),s].join('\n'));
const archive=execFileSync('zip',['-qX','-',...files],{cwd:out,maxBuffer:16*1024*1024});
fs.writeFileSync(path.join(root,'Night-Passage-Playtest.zip'),archive);
