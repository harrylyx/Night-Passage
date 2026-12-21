'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),path=require('node:path');
const F=require('../rules/fleet.js');
const fs=require('node:fs'),archive=process.env.BASELINE_22_ZIP||path.resolve(__dirname,'../Night-Passage-2.2.zip');
const source=fs.existsSync(archive)?execFileSync('unzip',['-p',archive,'fleet.js'],{encoding:'utf8'}):null;
const B=source?new Function('module',source+'\nreturn module.exports;')({}):null;
const copy=g=>JSON.parse(JSON.stringify(g));
test('explicit quality covers 120 instruments, price spans overlap, curated list matches 2.2 order',()=>{
 assert.deepEqual(F.qualities.map(x=>x[0]),['普通','稀有','史诗','传说']);
 assert.equal(Object.keys(F.quality).length,120);
 assert.deepEqual(F.qualities.map((_,i)=>Object.values(F.quality).filter(x=>x===i).length),[43,34,29,14]);
 if(B)for(const [k,r] of Object.entries(B.relics))assert.deepEqual(F.relics[k],r);
 assert.equal(F.relics.drum[1],F.relics.chain[1]);
 assert.notEqual(F.quality.drum,F.quality.chain);
 assert.equal(F.relics.siren[1],F.relics.coin[1]+1);
 assert.ok(F.relics.drum[1]>F.relics.siren[1]&&F.quality.drum<F.quality.siren);
 if(B)assert.deepEqual(F.curated,Object.keys(B.arsenal).filter(k=>B.relics[k][1]>=7));
 assert.ok(F.curated.every(k=>F.quality[k]>=1));
});
test('3,840 fixture states preserve 2.2 shop/caches/gift/ghost options and outcome; no owned dupes',{skip:B?false:'Optional historical Night-Passage-2.2.zip not supplied'},()=>{
 const list=Object.keys(B.relics);
 let swapped=0;
 for(let seed=0;seed<160;seed++)for(let leg=0;leg<24;leg++){
   const g=B.start('QA'+seed,2);
   g.leg=leg;g.last=1;g.coins=91;g.status='won';
   g.items=Array.from({length:4},(_,i)=>list[(seed*3+leg*7+i*11)%list.length]);
   const next=copy(g),prev=copy(g);
   assert.ok(B.store(prev));assert.ok(F.store(next));
   const special=next.stock.pop();
   assert.ok(F.specials[special.k]);assert.equal(special.type,'relic');
   assert.deepEqual(next,prev);
   const gifts=F.gifts(next);
   assert.deepEqual(gifts,B.gifts(prev));
   assert.equal(new Set(gifts).size,3);
   assert.ok(gifts.every(k=>!g.items.includes(k)));
   assert.ok(F.quality[gifts[0]]>=1);
   assert.ok(next.stock.filter(x=>x?.type==='relic').every(x=>!g.items.includes(x.k)));
   const chosen=seed%3;
   let n=copy(next),p=copy(prev);
   assert.ok(B.supply(p,'cache',chosen));assert.ok(F.supply(n,'cache',chosen));
   assert.deepEqual(n,p);assert.equal(n.coins,next.coins-6);
   assert.equal(F.supply(n,'cache',chosen),false);
   n=copy(next);p=copy(prev);
   assert.equal(F.supply(n,'bonus',0),B.supply(p,'bonus',0));
   assert.deepEqual(n,p);
   if(B.eventId(next)===0){
      swapped++;n=copy(next);p=copy(prev);
      assert.ok(B.encounter(p,0));assert.ok(F.encounter(n,0));
      assert.deepEqual(n,p);assert.equal(new Set(n.items).size,n.items.length);
      assert.ok(F.quality[n.items[0]]>=1);
   }
 }
 assert.ok(swapped>600);
});
