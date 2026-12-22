'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../rules/fleet.js');

test('explicit quality covers 120 instruments, price spans overlap, curated list is non-trivial',()=>{
 assert.deepEqual(F.qualities.map(x=>x[0]),['普通','稀有','史诗','传说']);
 assert.equal(Object.keys(F.quality).length,120);
 assert.deepEqual(F.qualities.map((_,i)=>Object.values(F.quality).filter(x=>x===i).length),[43,34,29,14]);
 assert.equal(F.relics.drum[1],F.relics.chain[1]);
 assert.notEqual(F.quality.drum,F.quality.chain);
 assert.equal(F.relics.siren[1],F.relics.coin[1]+1);
 assert.ok(F.relics.drum[1]>F.relics.siren[1]&&F.quality.drum<F.quality.siren);
 assert.ok(F.curated.every(k=>F.quality[k]>=1));
});
