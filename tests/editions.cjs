'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const F=require('../rules/fleet');
const release=fs.readFileSync(path.resolve(__dirname,'../godot/rules.txt'),'utf8');
const developer=fs.readFileSync(path.resolve(__dirname,'../godot/rules-dev.txt'),'utf8');
const D=new Function(developer+'\nreturn Fleet')();
test('only the developer rule bundle offers trials',()=>{
 assert.doesNotMatch(release,/function tryGear|const NIGHT_DEVELOPER = true/);
 assert.equal(F.tryGear,undefined);
 assert.equal(typeof D.tryGear,'function');
});
test('all 120 developer items equip and unequip without money or sale events',()=>{
 const g=D.start('DEV');g.coins=0;
 for(const key of Object.keys(D.relics)){
  assert.ok(D.tryGear(g,key,true),key);
  assert.equal(D.tryGear(g,key,true),false);
  assert.deepEqual(g.items,[key]);
  assert.ok(Number.isFinite(D.preview(g,[g.hand[0]]).points));
  assert.ok(D.tryGear(g,key,false));
  assert.equal(D.tryGear(g,key,false),false);
  assert.equal(g.coins,0);assert.equal(g.stats.sold,0);assert.equal(g.broke,0);
 }
 assert.deepEqual(g.items,[]);
 for(const key of ['toString','__proto__','',null])assert.equal(D.tryGear(g,key,true),false);
});
test('trials respect capacity, clean up removed gear, and apply departure effects on next leg',()=>{
 const g=D.start('DEV');g.items=['heart','cask','raider','chorus','relay'];
 g.finish.heart=3;g.tide=12;g.stats.age=4;
 assert.equal(D.tryGear(g,'light',true),false);
 assert.ok(D.tryGear(g,'heart',false));assert.equal(g.tide,6);assert.equal(g.finish.heart,undefined);
 assert.ok(D.tryGear(g,'cask',false));assert.equal(g.stats.age,0);
 g.status='won';assert.equal(D.tryGear(g,'light',true),false);
 assert.ok(D.store(g));assert.ok(D.next(g));assert.equal(g.throws,0);assert.equal(g.plays,7);
});
