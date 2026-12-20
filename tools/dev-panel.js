// Included inside the developer edition of bridge.js only.
function trialLink(name,title){
 if(!['play','store'].includes(g.status))return '';
 if(name==='build'){
   const i=F.builds.findIndex(route=>route.name===title);
   return btn('trials','0 金币试装本路线 ›','strip trial-link',i);
 }
 return ['store','relics','builds','settings','atlas'].includes(name)
   ?btn('trials','开发者 · 全船具试装 ›','strip trial-link'):'';
}
function trials(route){
 open('trials',
  '<p>免费试装，卸下时移除镀层。启航效果从下一段生效。</p>'+
  '<div class="trial-bar"><input type="search" id="trial-search" aria-label="搜索船具" placeholder="搜索名称、效果、品质或流派">'+
  '<div id="trial-slots"></div></div><div id="trial-list"></div>'+
  foot(btn('relics','整理船具','soft')+btn('close',g.status==='store'?'返回商店':'返回牌桌','primary')),
  '全船具试装','开发者版 · 独立存档');
 const input=$('trial-search');
 if(route!=='')input.value=F.builds[route]?.name||'';
 input.oninput=()=>{refreshTrials();$('sheet').scrollTop=0;};
 refreshTrials();
}
function refreshTrials(){
 const query=$('trial-search').value.trim().toLowerCase();
 const routes=F.builds.filter(b=>b.name.toLowerCase().includes(query));
 const items=Object.keys(relics);
 const keys=query?[...new Set([...routes.flatMap(b=>b.keys),
   ...items.filter(k=>[k,relics[k][0],relics[k][2],qname(k)].some(t=>t.toLowerCase().includes(query)))])]:items;
 const cap=F.capacity(g),full=g.items.length>=cap;
 $('trial-slots').innerHTML='<span>已装 '+g.items.length+'/'+cap+'</span>'+
   g.items.map(k=>btn('unfit',relics[k][0]+' ×','',k,false,'卸下'+relics[k][0])).join('');
 $('trial-list').innerHTML='<p>'+keys.length+' 件船具'+(full?' · 已满，点上方船具卸下':'')+'</p>'+
   keys.map(k=>{
     const [title,,desc]=relics[k],on=g.items.includes(k);
     return '<div class="goods '+qclass(k)+'">'+stamp(k)+'<div><b>'+title+'</b>'+qbadge(k)+'<p>'+desc+'</p></div>'+
       (on?btn('unfit','卸下','price mounted',k,false,'卸下'+title):btn('fit',full?'已满':'0 金币','price',k,full,'试装'+title+'，0 金币'))+'</div>';
   }).join('');
}
function trialAction(a,v){
 if(a==='trials'){trials(v);return true;}
 if(a!=='fit'&&a!=='unfit')return false;
 if(pane==='trials'&&F.tryGear(g,v,a==='fit')){
   reveal=null;
   render();refreshTrials();music(a==='fit'?8:3);
 }
 return true;
}
