'use strict';
// Freeze the published 3.2 rules for the original matched CSV experiments.
const path=require('node:path'),{execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto'),assert=require('node:assert/strict');
const routes=require('../tests/routes.cjs');
const source=execFileSync('unzip',['-p',path.join(__dirname,'../Night-Passage-3.2.zip'),'fleet.js'],{encoding:'utf8'});
assert.equal(createHash('sha256').update(source).digest('hex'),'e4f942a5108f00626f263e95c26653a65ca088e2d394fdd277b3a429379b6df4');
const mod={exports:{}};
new Function('module',source)(mod);
const fleet=mod.exports;
function run(plan,seed,onPlay,opts){return routes.run(plan,seed,onPlay,{engine:fleet,...opts});}
module.exports={...routes,source,fleet,run};
