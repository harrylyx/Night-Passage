// dist/ is the playable release. Only the separate developer copy receives the panel.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const files=['index.html','theme.css','bridge.js','journal.js','fleet.js','art.js','fx.js','crest.svg','dawn.svg','chart.svg','filigree.svg','swell.svg',
 ...fs.readdirSync(path.join(root,'dist/fonts')).filter(n=>/\.(woff2|txt)$/.test(n)).map(n=>'fonts/'+n)];
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
function replace(source,anchor,value){
 if(source.split(anchor).length!==2)throw Error('Expected one build anchor: '+anchor);
 return source.replace(anchor,()=>value);
}
function developer(file,source){
 switch(file){
  case 'index.html':
   source=replace(source,'<title>','<title>开发者版 · ');
   source=replace(source,'<small>NIGHT PASSAGE</small>','<small>开发者版 · DEV</small>');
   return replace(source,'<nav>','<nav><button class="trial-launch" data-a="trials" data-i="">试装</button>');
  case 'theme.css':return source+read('dev-panel.css');
  case 'bridge.js':
   source=replace(source,"'night-passage:1'","'night-passage:dev:1'");
   source=replace(source,'pane=name;','pane=name;content=trialLink(name,title)+content;');
   return replace(source,'function action(a,v){',read('dev-panel.js')+'\nfunction action(a,v){\n if(trialAction(a,v))return;');
  case 'fleet.js':
   return replace(source,'return {steadyBonus,',`function tryGear(g,k,add){
    if(!['play','store'].includes(g.status)||typeof k!=='string'||!Object.hasOwn(relics,k))return false;
    const i=g.items.indexOf(k);
    if(add){
      if(i>=0||g.items.length>=capacity(g))return false;
      g.items.push(k);reconcile(g);
    }else{
      if(i<0)return false;
      unequip(g,i);
    }
    return true;
  }
  return {tryGear,steadyBonus,`);
 }
}
const dev=path.join(root,'dist-dev');
fs.mkdirSync(path.join(dev,'fonts'),{recursive:true});
for(const file of files){
 const src=path.join(root,'dist',file),out=path.join(dev,file);
 if(['index.html','theme.css','bridge.js','fleet.js'].includes(file)){
  const release=fs.readFileSync(src,'utf8');
  if(/trialAction|tryGear|night-passage:dev|trial-launch|dev-panel/.test(release))throw Error('Developer code in release '+file);
  fs.writeFileSync(out,developer(file,release));
 }else fs.copyFileSync(src,out);
}
for(const [dir,edition] of [['dist','Release'],['dist-dev','Developer']]){
 const name='Night-Passage-'+edition+'.zip';
 // Create a new archive each time so stale entries cannot survive a rebuild.
 const archive=execFileSync('zip',['-qX','-',...files],{cwd:path.join(root,dir),maxBuffer:16*1024*1024});
 fs.writeFileSync(path.join(root,name),archive);
 console.log(name);
}
