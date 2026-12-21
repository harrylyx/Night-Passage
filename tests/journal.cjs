'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../rules/fleet'),createJournal=require('../rules/journal');

test('only committed hands count, including those below target, ties keep their origin',()=>{
 const g=F.start('LUNA10'),prefs={best:0},j=createJournal(null,prefs,g);
 j.update(g);
 const ids=[g.hand[0]];
 F.preview(g,ids);j.update(g);
 assert.deepEqual(j.log.records.hands,{});
 const p=F.play(g,ids);
 assert.equal(g.status,'play');
 j.update(g,p);const r=j.log.records;
 assert.equal(r.hand.value,p.points);
 assert.equal(r.hand.a,p.a);assert.equal(r.mult,p.b);assert.equal(r.stage,undefined);
 const next=F.start('SECOND',0,2);
 assert.equal(j.update(next,p).previous,null);assert.equal(r.hand.seed,g.seed);
 assert.equal(r.modes[2].best,p.points);
 const higher={...p,points:100000000,crest:true};
 const earned=j.update(next,higher,true);
 assert.equal(earned.previous,p.points);
 assert.deepEqual(earned.unlocked,['万分浪潮','百万巨浪','翻江倒海','乘风破浪']);
 assert.deepEqual(j.update(next,higher,true).unlocked,[]);
 assert.equal(r.hands[0].seed,'SECOND');
 assert.equal(prefs.best,higher.points);
});

test('legacy migration preserves badges, scores and ship unlocks without guessing missing hand types',()=>{
 const g=F.start('LUNA10'),prefs={best:7000000};
 const p=F.play(g,g.hand.filter(id=>[5,13].includes(g.deck[id].r)));
 const old={badges:['造船大师'],furthest:28,daily:{D20261219:5},
  runs:[{seed:'PAST',mode:2,ship:1,legs:24,best:99999}]};
 const j=createJournal(old,prefs,g);j.update(g);
 assert.equal(j.log.furthest,28);assert.equal(j.log.records.stage,300);
 assert.deepEqual(j.log.records.hand,{value:7000000});
 assert.equal(j.log.records.hands[6].value,p.points);
 assert.equal(j.log.records.modes[1].legs,5);
 assert.equal(j.log.records.modes[2].best,99999);
 for(const name of ['造船大师','深海王者','百万巨浪'])assert.ok(j.log.badges.includes(name));
 const copy=JSON.parse(JSON.stringify(j.log));
 const loaded=createJournal(copy,prefs,g);
 assert.deepEqual(loaded.update(g).unlocked,[]);assert.deepEqual(loaded.log,copy);
});

test('endless continuation replaces the victory entry and records outlive the 20-run list',()=>{
 const g=F.start('STORM',0,2),prefs={best:0},j=createJournal(null,prefs,g);
 Object.assign(g,{status:'victory',score:800000,record:700000,maxLeg:24,leg:23,route:'risk'});
 j.update(g);j.update(g);
 assert.equal(j.log.runs.length,1);
 F.store(g);F.next(g);j.update(g);
 Object.assign(g,{status:'won',maxLeg:30,leg:29});
 j.update(g);j.update(g,null,false,true);
 assert.equal(j.log.runs.length,1);assert.equal(j.log.runs[0].legs,30);
 for(let i=0;i<21;i++){
  const fresh=F.start('TEST'+i);fresh.round=1;fresh.status='lost';
  j.update(fresh);j.update(fresh,null,false,true);
 }
 assert.equal(j.log.runs.length,20);assert.equal(j.log.runs.at(-1).seed,'TEST1');
 assert.equal(j.log.records.hand.value,700000);assert.equal(j.log.records.stage,800000);
 assert.equal(j.log.records.modes[2].legs,30);
 for(const name of ['无尽远征','暗礁猎人','日出之约'])assert.ok(j.log.badges.includes(name));
});

test('one-voyage goals use maxima, hand types and unique equipment accumulate across voyages',()=>{
 const g=F.start('A'),j=createJournal(null,{best:0},g);
 for(let i=0;i<12;i++){
  const ship=F.start('SHIP'+i);
  ship.edits=5;ship.items=Object.keys(F.relics).slice(i*10,i*10+10);
  j.update(ship,{h:i,points:500+i,b:5});
 }
 assert.ok(!j.log.badges.includes('造船大师'));
 assert.equal(j.log.records.edits,5);
 Object.assign(g,{edits:6,coins:50,maxChain:5,rig:3});
 j.update(g);
 for(const name of ['造船大师','顺流而下','五重奏','十二星座','满载而归','收藏家','海上博物馆','全副武装'])assert.ok(j.log.badges.includes(name),name);
 assert.equal(j.log.seen.length,120);
 assert.equal(new Set(j.log.badges).size,j.log.badges.length);
});
