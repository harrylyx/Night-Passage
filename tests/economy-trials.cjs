'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),F=require('../rules/fleet');
const {rules,premium,trial}=require('../sim/economy-trials.cjs');
const {plans}=require('../sim/economy.cjs');
const {invest,options}=require('../sim/economy-treasury.cjs');
function read(name){
 const [head,...rows]=fs.readFileSync(path.join(__dirname,'../sim/economy',name+'.csv'),'utf8').trim().split('\n').map(r=>r.split(','));
 return rows.map(row=>{
  assert.equal(row.length,head.length);
  return Object.fromEntries(row.map((v,i)=>[head[i],v]));
 });
}
test('five item bonus depends on distinct sources and respects the aurora exception',()=>{
 const s=F.start('BELL0');
 s.items=['light','bell','anchor','coin','broker'];s.finish={coin:1,broker:2};
 const score=e=>e.preview(s,s.hand.slice(0,1));
 const raw=score(rules['仅本体']);
 assert.equal(raw.chain,5);
 for(const [i,engine] of [...Object.values(rules),premium].entries()){
  const p=score(engine);
  assert.equal(p.b,raw.b*[2,2,1,1,1.5,1.5][i]);
  assert.equal(p.a,raw.a);assert.equal(p.buildWave,raw.buildWave);
 }
 s.finish.coin=3;
 assert.equal(score(premium).b,score(F).b*.75);
 s.finish.broker=3;
 assert.equal(score(premium).b,score(F).b);
 s.items.pop();
 assert.equal(score(premium).b,score(F).b);
 assert.equal(score(premium).chain,4);
});
test('extra purchases obey reserve, shop limits and real card costs',()=>{
 const s=F.start('VAULT1');s.status='store';s.coins=100;
 const opt=options['工坊淬钢赤印留80'];
 assert.equal(invest(s,opt),16);
 assert.equal(s.coins,84);assert.equal(s.deck[0].temper,1);assert.ok(!s.deck[0].mark);
 s.coins=200;
 assert.equal(invest(s,opt),9);assert.equal(s.repairs,3);assert.equal(s.deck[0].mark,1);
 assert.equal(invest(s,opt),0);
 s.coins=25;s.repairs=0;assert.equal(invest(s,opt),0);
});
for(const kind of ['volley','treasury','upgrade'])test(kind+' paired results and replay',()=>{
 const rows=read(kind+'-pairs'),summary=read(kind);
 const {seed,plan}=rows[0],focus=plans.find(p=>p[0]===plan);
 const rerun=trial(kind,seed,focus);
 assert.deepEqual(rerun.map(r=>Object.values(r).map(String)),rows.filter(r=>r.seed===seed&&r.plan===plan).map(Object.values));
 const control=new Map(rows.filter(r=>r.name===rows[0].name).map(r=>[r.seed+'-'+r.plan,r]));
 for(const s of summary){
  const block=rows.filter(r=>r.name===s.方案&&(s.路线==='合计'||s.路线===r.plan));
  assert.equal(block.length,+s.样本);
  for(const leg of kind==='treasury'?[48,54,60,66,72]:[24,36,48]){
   assert.equal(block.filter(r=>+r.max>=leg).length,+s['通过'+leg]);
   const other=block.filter(r=>+control.get(r.seed+'-'+r.plan).max>=leg).length;
   assert.equal(+s['通过'+leg]-other,s['增胜'+leg]-s['减胜'+leg]);
  }
 }
});
