'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const F=require('../rules/fleet');
const release=fs.readFileSync(path.resolve(__dirname,'../godot/rules.txt'),'utf8');
const developer=fs.readFileSync(path.resolve(__dirname,'../godot/rules-dev.txt'),'utf8');
const D=new Function(developer+'\nreturn Fleet')();
test('only the developer rule bundle offers trials',()=>{
 assert.doesNotMatch(release,/function tryGear|function devDeck|const NIGHT_DEVELOPER = true/);
 assert.equal(F.tryGear,undefined);
 assert.equal(F.devDeck,undefined);
 assert.equal(typeof D.tryGear,'function');
 assert.equal(typeof D.devDeck,'function');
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
test('developer deck editor alters cards freely without coins, repair caps or stat side effects',()=>{
 const g=D.start('DEV');g.coins=0;
 assert.ok(D.devDeck(g,'rank',0,14));assert.equal(g.deck[0].r,14);
 assert.ok(D.devDeck(g,'suit',0,1));assert.equal(g.deck[0].s,1);
 assert.ok(D.devDeck(g,'suit',0,2));assert.equal(g.deck[0].s,2);
 assert.ok(D.devDeck(g,'foil',0,4));assert.equal(g.deck[0].foil,4);
 assert.ok(D.devDeck(g,'temper',0,1));assert.equal(g.deck[0].temper,1);
 assert.ok(D.devDeck(g,'mark',0,1));assert.equal(g.deck[0].mark,1);
 assert.ok(D.devDeck(g,'copy',0));assert.equal(g.deck.length,53);
 assert.ok(D.devDeck(g,'batch_copy',0,4));assert.equal(g.deck.length,57);
 assert.ok(D.devDeck(g,'add',13,1));assert.equal(g.deck.length,58);
 assert.equal(g.deck.at(-1).r,13);assert.equal(g.deck.at(-1).s,1);
 assert.ok(D.devDeck(g,'hand',57));assert.ok(g.hand.includes(57));
 assert.ok(D.devDeck(g,'temper',0,0));assert.equal(g.deck[0].temper,undefined);
 assert.ok(D.devDeck(g,'mark',0,0));assert.equal(g.deck[0].mark,undefined);
 while(g.deck.length>5)assert.ok(D.devDeck(g,'remove',0));
 assert.equal(D.devDeck(g,'remove',0),false);
 assert.equal(g.coins,0);assert.equal(g.edits,0);assert.equal(g.removed,0);assert.equal(g.repairs,0);
});
