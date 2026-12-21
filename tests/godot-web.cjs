'use strict'

// Test the existing Godot Web export, not the original HTML implementation.
// Requires Playwright and Chrome (same setup as tests/browser.cjs).
// Run: node tests/godot-web.cjs [export directory]
// Each viewport gets a new browser context on an ephemeral localhost origin.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { chromium } = require('playwright')
const directory = path.resolve(process.argv[2] || path.join(__dirname, '../build/godot/web'))
const developer = path.resolve(process.argv[3] || path.join(path.dirname(directory),'web-developer'))
const roots = [directory,developer].map(dir=>{
  const files = new Set(fs.readdirSync(dir, {withFileTypes:true}).filter(e => e.isFile()).map(e => e.name))
  assert.ok(files.has('index.html') && files.has('index.wasm') && files.has('index.pck'),
    'Build both Web exports first (see tools/godot/README.md).')
  return {dir,files}
})

const types = {'.html':'text/html', '.js':'application/javascript', '.wasm':'application/wasm',
  '.pck':'application/octet-stream', '.png':'image/png', '.txt':'text/plain'}
const server = http.createServer((req, res) => {
  const requestPath = new URL(req.url, 'http://127.0.0.1').pathname
  const devRoute=requestPath.startsWith('/developer/')
  const {dir,files}=roots[devRoute?1:0]
  const name=(devRoute?requestPath.slice('/developer/'.length):requestPath.slice(1))||'index.html'
  if (!files.has(name)) { res.writeHead(404).end(); return }
  res.setHeader('Content-Type', types[path.extname(name)] || 'application/octet-stream')
  fs.createReadStream(path.join(dir, name)).on('error', error => res.destroy(error)).pipe(res)
})

const wait = (page, predicate, arg) => page.waitForFunction(predicate, arg, {timeout:15000})
async function check(browser, origin, width, height, dpr) {
  const ctx = await browser.newContext({
    viewport:{width,height}, deviceScaleFactor:dpr, isMobile:true, hasTouch:true,
  })
  try {
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico'))
      errors.push(`${r.status()} ${r.url()}`) })
    // Observe only the existing bridge calls; all game commands below are canvas taps.
    await page.addInitScript(() => {
      window.__npQa = []
      Object.defineProperty(window,'nightSession',{configurable:true,set(fn){
        Object.defineProperty(window,'nightSession',{configurable:true,writable:true,value(line){
          const response = fn(line)
          window.__npQa.push({request:JSON.parse(line),response:JSON.parse(response)})
          return response
        }})
      }})
    })
    await page.goto(origin)
    await wait(page, () => window.__npQa.some(e => e.request.op === 'init'))
    const start = await page.evaluate(() => ({
      state:window.__npQa[0].response,
      bounds:document.querySelector('canvas').getBoundingClientRect().toJSON(),
    }))
    assert.equal(start.state.g.seed, 'LUNA10')
    assert.equal(start.state.g.status, 'play')
    assert.equal(start.state.developer,false)
    const denied=await page.evaluate(()=>JSON.parse(window.nightSession(JSON.stringify({op:'tryGear',args:['hook',true]}))))
    assert.ok(denied.error)
    const {bounds} = start
    assert.equal(bounds.width,width)
    assert.equal(bounds.height,height)
    // canvas_items/keep centers the logical 540 × 960 viewport in the canvas.
    const scale = Math.min(bounds.width/540,bounds.height/960)
    const x0 = bounds.x + (bounds.width-540*scale)/2
    const y0 = bounds.y + (bounds.height-960*scale)/2
    const tap = (x,y) => page.touchscreen.tap(Math.round(x0+x*scale),Math.round(y0+y*scale))
    const capture = name => process.env.CAPTURE_OUT && page.screenshot({path:path.join(process.env.CAPTURE_OUT,width+"-"+name+".png")})
    const cards = [3,16,29,11,24]
    const hand = [...start.state.g.hand].sort((i,j) => {
      const a=start.state.g.deck[i], b=start.state.g.deck[j]
      return b.r-a.r || a.s-b.s
    })
    const cols = Math.max(4,Math.ceil(hand.length/2)), step = 518/cols
    for (const id of cards) {
      const i = hand.indexOf(id)
      assert.ok(i>=0)
      await tap(11+step*(i%cols+.5), 673+142*Math.floor(i/cols))
    }
    const selection = await page.evaluate(() => window.__npQa.filter(e=>e.request.op==='peek').at(-1).request.args[0])
    assert.deepEqual(selection,cards)
    await tap(408,917)
    await wait(page, () => window.__npQa.some(e => e.request.op === 'play'))
    const played = await page.evaluate(() => window.__npQa.find(e=>e.request.op==='play').response)
    assert.equal(played.g.status,'won')
    assert.equal(played.last.total,'300')
    assert.equal(played.g.coins,10)
    await tap(110,917) // skip the scoring animation
    await page.waitForTimeout(350) // settlement panel enters with a tween
    await tap(154,769) // first settlement footer button, "进入港口"
    await wait(page, () => window.__npQa.some(e => e.request.op === 'store'))
    let saved = await page.evaluate(() => window.__npQa.find(e=>e.request.op==='store').response)
    assert.equal(saved.g.status,'store')
    assert.equal(saved.g.coins,played.g.coins)
    const gearSlot=saved.shop.stockGroups.relic[0], lessonSlot=saved.shop.stockGroups.lesson[0]
    const gear=saved.g.stock[gearSlot], lesson=saved.g.stock[lessonSlot]
    // Enter straight onto the shelf. Inspecting merchandise only changes the UI.
    await page.waitForTimeout(350)
    await capture("supplies")
    const callsBeforeInspect = await page.evaluate(()=>window.__npQa.length)
    await tap(106,366)
    await page.waitForTimeout(350)
    await capture("item")
    assert.equal(await page.evaluate(()=>window.__npQa.length),callsBeforeInspect)
    await tap(149,667)
    await page.waitForTimeout(350)
    await tap(419,373)
    await wait(page, () => window.__npQa.filter(e=>e.request.op==='buy').length===1)
    const purchase=await page.evaluate(()=>window.__npQa.find(e=>e.request.op==='buy'))
    assert.deepEqual(purchase.request.args,[gearSlot])
    assert.ok(purchase.response.g.items.includes(gear.k))
    assert.equal(purchase.response.g.coins,saved.g.coins-gear.price)
    await page.waitForTimeout(350)
    await tap(385,222)
    await page.waitForTimeout(350)
    await capture("upgrades")
    await tap(250,650)
    await wait(page, () => window.__npQa.filter(e=>e.request.op==='buy').length===2)
    const second=await page.evaluate(()=>window.__npQa.filter(e=>e.request.op==='buy').at(-1))
    assert.deepEqual(second.request.args,[lessonSlot])
    assert.equal(second.response.g.levels[lesson.k],saved.g.levels[lesson.k]+1)
    assert.equal(second.response.g.coins,purchase.response.g.coins-lesson.price)
    saved=second.response
    // Godot's Web file backing store syncs asynchronously to IndexedDB.
    await page.waitForTimeout(6500)
    await page.reload()
    await wait(page, () => window.__npQa.some(e => e.request.op === 'init'))
    const restored = await page.evaluate(() => window.__npQa[0].response)
    assert.equal(restored.g.status,'store')
    assert.equal(restored.g.coins,saved.g.coins)
    assert.equal(restored.last.total,'300')
    assert.deepEqual(restored.g.items,saved.g.items)
    assert.deepEqual(restored.g.levels,saved.g.levels)

    // Both URLs deliberately use the same origin to catch save namespace collisions.
    await page.goto(origin+'developer/')
    await wait(page, () => window.__npQa.some(e => e.request.op === 'init'))
    const devStart=await page.evaluate(()=>window.__npQa[0].response)
    assert.equal(devStart.developer,true)
    assert.equal(devStart.g.status,'play')
    assert.equal(devStart.g.coins,4)
    assert.deepEqual(devStart.g.items,[])
    const one=hand.indexOf(16)
    await tap(11+step*(one%cols+.5),673+142*Math.floor(one/cols))
    await tap(408,917)
    await wait(page, () => window.__npQa.some(e => e.request.op === 'play'))
    let devPlay=await page.evaluate(()=>window.__npQa.find(e=>e.request.op==='play').response)
    assert.equal(devPlay.last.total,'10')
    assert.equal(devPlay.g.status,'play')
    await tap(110,917)
    await page.waitForTimeout(6500)
    await page.reload()
    await wait(page, () => window.__npQa.some(e => e.request.op === 'init'))
    devPlay=await page.evaluate(()=>window.__npQa[0].response)
    assert.equal(devPlay.last.total,'10')
    await page.goto(origin)
    await wait(page, () => window.__npQa.some(e => e.request.op === 'init'))
    const formalAgain=await page.evaluate(()=>window.__npQa[0].response)
    assert.equal(formalAgain.developer,false)
    assert.deepEqual(formalAgain.g,saved.g)
    await page.waitForTimeout(350)
    await tap(193,850)
    await page.waitForTimeout(350)
    await capture("routes")
    await tap(249,263)
    await wait(page, () => window.__npQa.some(e => e.request.op === 'next'))
    const departed=await page.evaluate(()=>window.__npQa.find(e=>e.request.op==='next'))
    assert.deepEqual(departed.request.args,["safe"])
    assert.equal(departed.response.g.leg,saved.g.leg+1)
    assert.deepEqual(errors,[])
    console.log(`PASS ${width}×${height} @${dpr}x: touch, 300-point hand, settlement, inspect without charging, buy, upgrade, depart, formal/dev same-origin save isolation`)
  } finally { await ctx.close() }
}

;(async()=>{
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  const origin = `http://127.0.0.1:${server.address().port}/`
  let browser
  try {
    browser = await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
    for (const size of [[390,844,3],[320,568,2]]) await check(browser,origin,...size)
  } finally {
    await browser?.close()
    server.close()
  }
})().catch(error => {console.error(error);process.exitCode=1})
