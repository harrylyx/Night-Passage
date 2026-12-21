// Regenerate the rules snapshot and separate the original illustration into Godot layers.
const fs = require('node:fs')
process.chdir(__dirname+'/../..')
const read = name => fs.readFileSync(name,'utf8')
const out = (name, data) => fs.writeFileSync('godot/'+name,data)
const F = require('../../dist/fleet.js')
const A = new Function('Fleet',read('dist/art.js')+'\nreturn Almanac')(F)
const paths = new Function('return '+read('dist/bridge.js').match(/const paths=(\{[^]*?\n\});/)[1])()
const gears = {}
for (const [id,r] of Object.entries(F.relics)) {
  const color = ['#a6ced2','#69c5fc','#ddb5ff','#ffcb72'][F.quality[id]]
  gears[id] = A.stamp(id,paths[r[3]]).match(/<svg[^]*?<\/svg>/)[0].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="152" ').replaceAll('currentColor',color)
  if (gears[id].includes('undefined')) throw Error(id)
}
out('assets/engravings.json',JSON.stringify({gears,paths}))
const html=read('dist/index.html')
const defs=html.match(/<defs>[^]*?<\/defs>/)[0].replace(/<symbol.*?<\/symbol>/,'')
let scene=html.match(/<svg class="seascape"[^>]*>([^]*?)<\/svg>/)[1]
const ship=scene.match(/<g class="sway">[^]*?<\/g><\/g>\s*<path fill="#07243e"/)[0].split('<path fill="#07243e"')[0]
const svg=s=>'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="546" viewBox="0 0 400 182">'+defs+s+'</svg>'
out('assets/ship.svg',svg(ship))
const still=svg(scene.split('<path fill="#07243e"')[0].replace(ship.trim(),'').replace(/<g id="(aurora|squall)">?[^]*?<\/g>/g,''))
const {skies,shores}=new Function('Fleet',read('dist/art.js').replace('return {stamp,scenery}', 'return {skies,shores}')+'\nreturn Almanac')(F)
const waters=skies.map((palette,i)=>{
  let image=still.replace('<path id="coast" fill="#111e3a"/>',i?'<path fill="#111e3a" d="'+shores[i]+'"/>':'')
  skies[0].forEach((c,j)=>{image=image.replaceAll(c,palette[j])})
  return image
})
const sails=['#ca6c3d','#279b97','#612349','#8491c9','#2f6daa','#efb325'].map(c=>svg(ship).replace('#ca6c3d',c))
out('assets/sky.svg',waters[0])
out('assets/regions.json',JSON.stringify({waters,sails}))
out('assets/shade.svg',svg('<path fill="url(#shade)" d="M0 0H400V182H0Z"/>'))
out('rules.txt',['dist/fleet.js','dist/journal.js','tools/godot/session.js'].map(read).join('\n'))
out('rules-dev.txt',"const NIGHT_DEVELOPER = true;\n"+['dist-dev/fleet.js','dist/journal.js','tools/godot/session.js'].map(read).join('\n'))
