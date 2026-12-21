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
  return {tryGear,steadyBonus,`)
}
module.exports = withTrials
