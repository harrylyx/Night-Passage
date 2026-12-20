'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const F=require('../dist/fleet'),{engine}=require('../lab/conditions'),record=require('../lab/log');
const {run}=require('./routes.cjs'),{strategies,branches,voyage}=require('../sim/design.cjs'),{opening}=require('../sim/gear-study.cjs');
function port(){
 const g=F.start('LUNA10');g.status='won';g.last=6;g.coins=26;
 assert.ok(F.store(g));assert.ok(F.license(g,2));return g;
}
test('price and cap follow successful dyes, including workshop, save and reset',()=>{
 for(const [arm,costs] of [['A',[2,2,2]],['B',[2,6,6]],['C',[2,null,null]]]){
  let g=port();const lab=record(engine(F,arm));
  for(const [i,price] of costs.entries()){
   assert.equal(lab.yardCost(g,'dye'),price);
   const snap=structuredClone(g);
   assert.equal(lab.yard(g,'dye',i,0),false);assert.deepEqual(g,snap);
   assert.equal(lab.yard(g,'dye',i,1),price!==null);
   if(price===null){assert.deepEqual(g,snap);assert.ok(lab.yard(g,'rank',i,14));}
   else assert.equal(g.coins,snap.coins-price);
   g=lab.upgrade(JSON.parse(JSON.stringify(g)));
  }
  assert.equal(g.labLog.length,3);assert.equal(g.repairs,3);assert.equal(g.broke,+(arm==='B'));
  assert.equal(lab.next(g,'bad'),false);assert.equal(g.dyes,arm==='C'?1:3);
  assert.equal(lab.next(g),true);assert.equal(lab.yardCost(g,'dye'),2);
 }
 assert.throws(()=>engine(F,'__proto__'));
});
test('an unaffordable second dye never changes the game, and another yard job does not trigger a surcharge',()=>{
 const lab=engine(F,'B'),g=port();g.coins=10;
 assert.ok(lab.yard(g,'rank',0,9));assert.equal(lab.yardCost(g,'dye'),2);
 assert.ok(lab.yard(g,'dye',0,1));assert.equal(g.coins,5);
 const before=structuredClone(g);assert.equal(lab.yard(g,'dye',1,1),false);assert.deepEqual(g,before);
});
test('C matches release and the one-dye policy on A, including random draws',()=>{
 const plan=strategies[0],seed='WAKE24';
 const actual=run(plan,seed,null,{engine:record(engine(F,'C'))});
 const expected=run(plan,seed,null,{engine:engine(F,'A'),maxDyes:1});
 delete actual.labLog;assert.deepEqual(actual,expected);
 assert.deepEqual(actual,run(plan,seed));
 assert.equal(voyage(plan,'C',seed).won,+(expected.status==='victory'));
 const old=run(plan,seed,null,{engine:engine(F,'A')});
 assert.ok(old.edits>actual.edits);
});
test('port branches and equipment swaps preserve the source and produce finite scores',()=>{
 const g=port(),before=structuredClone(g);
 const rows=branches(g);
 assert.deepEqual(rows.map(r=>r.start),[10,10,14]);
 assert.deepEqual(rows.map(r=>r.hearts),[13,15,13]);
 assert.deepEqual(rows.map(r=>r.level),[2,1,1]);
 for(const k of Object.keys(F.relics))assert.ok(Number.isFinite(opening(g,[k]).score));
 assert.deepEqual(g,before);
});
test('paired win changes, per-stage totals, marginal gains and package contents reconcile',()=>{
 const read=name=>fs.readFileSync(path.resolve(__dirname,'../sim/design/'+name+'.csv'),'utf8').trim().split('\n').slice(1).map(r=>r.split(','));
 const v=read('voyages'),s=read('stages'),gear=read('gear');
 assert.equal(gear.length,936);assert.equal(s.length,v.length*24);
 for(const r of v){
  const rows=s.filter(a=>a[0]===r[0]&&a[1]===r[1]);
  const base=v.find(a=>a[0]===r[0]&&a[1]==='A');
  assert.equal(+r[3]-base[3],+r[4]-r[5]);
  assert.equal(rows.at(-1)[5],r[3]);assert.equal(rows[0][4],r[2]);
  assert.equal(rows.slice(12).reduce((n,a)=>n+Number(a[4]),0),+r[8]);
  for(let i=1;i<24;i++)assert.equal(rows[i-1][5],rows[i][4]);
 }
 for(const row of gear)assert.equal(+row[7]-row[8],+row[11]-row[12]);
 const zip=path.resolve(__dirname,'../Night-Passage-Playtest.zip');
 for(const file of execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n')){
  assert.deepEqual(execFileSync('unzip',['-p',zip,file]),fs.readFileSync(path.resolve(__dirname,'../dist-lab',file)));
 }
});
