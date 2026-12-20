'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const F=require('../dist/fleet'),D=require('../dist-dev/fleet');
test('offline packages match playable files and only developer includes trials',()=>{
 const root=path.resolve(__dirname,'..');
 for(const [edition,dir] of [['Release','dist'],['Developer','dist-dev']]){
  const zip=path.join(root,'Night-Passage-'+edition+'.zip');
  const entries=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n');
  const expected=fs.readdirSync(path.join(root,'dist'),{recursive:true,withFileTypes:true})
    .filter(f=>f.isFile()).map(f=>path.relative(path.join(root,'dist'),path.join(f.parentPath,f.name)));
  assert.deepEqual(entries.sort(),expected.sort());
  for(const file of entries){
   const bytes=execFileSync('unzip',['-p',zip,file]);
   assert.ok(bytes.equals(fs.readFileSync(path.join(root,dir,file))),file);
   if(!/\.(js|html|css)$/.test(file))continue;
   const src=bytes.toString();
   assert.doesNotMatch(src,/PassageLab|labLog|night-passage:lab|loadSample|downloadLab/);
   assert.doesNotMatch(src,/commission\(|case 'order'|订购/);
   if(dir==='dist')assert.doesNotMatch(src,/tryGear|trial-launch|night-passage:dev|试装/);
  }
 }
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
