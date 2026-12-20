// Included inside the playtest bridge only.
function labLink(){
 return btn('lab','试玩 '+arm+' · '+PassageLab.arms[arm].name+'　切换或导出 ›','strip lab-link');
}
function labPanel(){
 const log=g.labLog||[],plays=log.filter(x=>x.op==='play'),late=plays.filter(x=>x.leg>=13&&x.leg<=24&&x.round===1);
 const direct=late.filter(x=>!x.discards&&x.clear).length;
 open('lab','<p>仅改变染色。每组独立保存，新组沿用当前种子，已有进度的组会继续原航程。</p>'+
  Object.entries(PassageLab.arms).map(([code,rule])=>btn('condition',
   '<span><b>'+code+' · '+rule.name+'</b><small>'+rule.detail+'</small></span><em>'+(arm===code?'当前':'进入 ›')+'</em>',
   'pickrow'+(arm===code?' chosen':''),code)).join('')+
  btn('sample','从第 15 段过关后试打 ›','strip lab-link')+
  '<h3>'+g.seed+' · 第 '+(g.leg+1)+' 段</h3>'+
  info(g.labStart?'样例开始后染色':'已染色',log.filter(x=>x.op==='yard'&&x.args[0]==='dye').length+' 张')+
  info(g.labStart?'样例第 16～24 段直接达标':'第 13～24 段不弃牌首手达标',direct+' / '+late.length)+
  '<p>记录留在本机。导出含种子、货架、买卖、手牌和出牌结果。重开前请先导出。</p>'+
  foot(btn('downloadLab','导出本局','soft')+btn('close','继续 '+arm+' 组','primary')),
  '染色对照试玩','夜航牌局 · 仅供测试');
}
function labAction(a,v){
 if(a==='lab'){labPanel();return true;}
 if(a==='sample'){
  open('sample','<p>WAKE24 · 常规探索号，原价自动航行至第 15 段。三组使用相同牌库和货架。</p>'+
   info('可用金币','13')+info('同花等级','11')+info('牌库红桃','29 / 52')+
   '<p>确认将替换 '+arm+' 组当前进度及本局操作记录。其他组不受影响。样例记录从本次进港开始。</p>'+
   foot(btn('lab','取消','soft')+btn('loadSample','确认进入港口','primary')),'试打后半程');
  return true;
 }
 if(a==='loadSample'&&pane==='sample'){
  update(g,null,false,true);
  g=structuredClone(labCheckpoint);g.labStart=16;
  launchShip=g.ship;launchMode=g.mode;sel=[];boost=false;lastHand=null;reveal=null;
  F.store(g);render();store();return true;
 }
 if(a==='condition'&&Object.hasOwn(PassageLab.arms,v)){
  if(v===arm){resume();return true;}
  const url=new URL(location.href);
  url.search=new URLSearchParams({arm:v,seed:g.seed,ship:g.ship,mode:g.mode,daily:+g.daily});
  location.assign(url);
  return true;
 }
 if(a==='downloadLab'){
  const {seed,ship,mode,daily,status,leg,coins,maxLeg,labLog=[]}=g;
  const data={version:1,fromLeg:g.labStart||1,arm,rule:PassageLab.arms[arm].detail,seed,ship,mode,daily,status,leg:leg+1,coins,maxLeg,events:labLog};
  const link=document.createElement('a');
  link.download='night-passage-'+arm+'-'+seed+'.json';
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  return true;
 }
 return false;
}
