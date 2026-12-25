'use strict'

// The developer-only operation needs access to the fleet's private helpers.
// Insert it inside the rule closure, leaving the release source untouched.
const entry = 'return {steadyBonus,'
function withTrials(source) {
  if (source.split(entry).length !== 2 || source.includes('tryGear')) {
    throw Error('Expected exactly one standard fleet API')
  }
  return source.replace(entry, `function tryGear(g,k,add){
    if(!['play','store'].includes(g.status)||typeof k!=='string'||!Object.hasOwn(relics,k))return false;
    const i=g.items.indexOf(k);
    if(add){
      if(i>=0||g.items.length>=capacity(g))return false;
      g.items.push(k);reconcile(g);
    }else{
      if(i<0)return false;
      unequip(g,i);
    }
    return true;
  }
  function devDeck(g,op,id,value){
    if(!['play','store'].includes(g.status)||typeof op!=='string')return false;
    const range=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
    if(op==='add'){
      if(!range(id,2,14)||!range(value,0,3)||g.deck.length>=160)return false;
      const nid=g.deck.length;
      g.deck.push({id:nid,r:id,s:value,foil:0});
      if(g.status==='play')g.stack.push(nid);
      if(g.status==='store')reconcile(g);
      return true;
    }
    if(!Number.isInteger(id)||!g.deck[id])return false;
    const c=g.deck[id];
    switch(op){
      case 'rank':
        if(!range(value,2,14))return false;
        c.r=value;break;
      case 'suit':
        if(!range(value,0,3))return false;
        c.s=value;break;
      case 'foil':
        if(!range(value,0,foils.length-1))return false;
        delete c.spark;c.foil=value;break;
      case 'temper':
        if(!range(value,0,tempers.length-1))return false;
        if(value)c.temper=value;else delete c.temper;break;
      case 'mark':
        if(!range(value,0,marks.length-1))return false;
        if(value)c.mark=value;else delete c.mark;break;
      case 'copy':{
        if(g.deck.length>=160)return false;
        const nid=g.deck.length;
        g.deck.push({...c,id:nid});
        if(g.status==='play')g.stack.push(nid);
        break;
      }
      case 'batch_copy':{
        if(!range(value,1,10)||g.deck.length+value>160)return false;
        for(let i=0;i<value;i++){
          const nid=g.deck.length;
          g.deck.push({...c,id:nid});
          if(g.status==='play')g.stack.push(nid);
        }
        break;
      }
      case 'remove':
        if(g.deck.length<=5)return false;
        g.deck.splice(id,1);
        g.deck.forEach((card,i)=>card.id=i);
        for(const key of ['hand','stack','dumped'])g[key]=g[key].filter(i=>i!==id).map(i=>i>id?i-1:i);
        if(g.status==='play')refill(g);
        break;
      case 'hand':{
        if(g.status!=='play')return false;
        const hi=g.hand.indexOf(id);
        if(hi>=0){
          if(g.hand.length<=1||!g.stack.length)return false;
          g.hand.splice(hi,1);
          g.stack.unshift(id);
          refill(g);
        }else{
          g.stack=g.stack.filter(x=>x!==id);
          g.dumped=g.dumped.filter(x=>x!==id);
          if(g.hand.length>=(hasLicense(g,1)?10:8))g.stack.push(g.hand.pop());
          g.hand.push(id);
        }
        break;
      }
      default:return false;
    }
    if(g.status==='store')reconcile(g);
    return true;
  }
  return {tryGear,devDeck,steadyBonus,`)
}
module.exports = withTrials
