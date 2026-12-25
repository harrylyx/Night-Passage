'use strict'

// Test both Godot Web exports.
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
async function check(browser, origin, width, height, dpr, crateOnly=false) {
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
    const px = x => Math.round(x0+x*scale)
    const py = y => Math.round(y0+y*scale)
    const tap = (x,y) => page.touchscreen.tap(px(x),py(y))
    const cdp = await ctx.newCDPSession(page)
    const contact = (type,x=0,y=0) => cdp.send('Input.dispatchTouchEvent',{type,
      touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x:px(x),y:py(y),id:0}]})
    const drag = async (x,from,to) => {
      await contact('touchStart',x,from)
      for(let step=1;step<=10;step++){
        await contact('touchMove',x,from+(to-from)*step/10)
        await page.waitForTimeout(18)
      }
      await page.waitForTimeout(110)
      await contact('touchEnd')
      await page.waitForTimeout(320)
    }
    const resetScroll = async () => {
      await page.mouse.move(px(288),py(580))
      await page.mouse.wheel(0,-6000)
      await page.waitForTimeout(260)
    }
    const scrollBottom = async () => {
      await page.mouse.move(px(270),py(500))
      await page.mouse.wheel(0,6000)
      await page.waitForTimeout(260)
    }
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
    if(process.env.YARD_ONLY){
      const state=()=>page.evaluate(()=>window.__npQa.at(-1).response)
      const calls=()=>page.evaluate(()=>window.__npQa.length)
      const before=await calls()
      await page.waitForTimeout(350)
      await tap(251,192) // Shipyard tab.
      await tap(453,290) // Edit cards.
      await page.waitForTimeout(350)
      await drag(82,514,290) // Starts on a visual card.
      assert.equal(await calls(),before,'card swipe must not mutate or open a confirmation')
      await tap(82,514)
      await page.waitForTimeout(250)
      await scrollBottom()
      await tap(386,765)
      await wait(page,()=>window.__npQa.some(e=>e.request.op==='yardPreview'))
      assert.notEqual((await state()).yard.before.id,12,'touch drag moved the first spade ace off that location')
      await tap(270,849)
      await tap(270,849)
      await resetScroll()
      const afterScrollCheck=await calls()
      await contact('touchStart',82,514)
      await contact('touchCancel')
      await page.waitForTimeout(200)
      assert.equal(await calls(),afterScrollCheck)
      await tap(82,514) // The first visible spade, ace.
      assert.equal(await calls(),afterScrollCheck,'selecting a card must not charge')
      await page.waitForTimeout(250)
      await scrollBottom()
      await tap(386,765) // Remove preview.
      await wait(page, () => window.__npQa.filter(e=>e.request.op==='yardPreview').length===2)
      const removeId=await page.evaluate(()=>window.__npQa.at(-1).request.args[1])
      assert.equal(saved.g.deck[removeId].s,0)
      assert.equal(saved.g.deck[removeId].r,14)
      assert.equal((await state()).yard.fee,2)
      assert.equal((await state()).yard.after,null)
      await tap(270,849) // Cancel.
      assert.equal(await page.evaluate(()=>window.__npQa.some(e=>e.request.op==='yard')),false)
      await page.waitForTimeout(250)
      await scrollBottom()
      await tap(386,765)
      await wait(page, () => window.__npQa.filter(e=>e.request.op==='yardPreview').length===3)
      await tap(270,465) // Confirm with a distinct tap.
      await wait(page, () => window.__npQa.filter(e=>e.request.op==='yard').length===1)
      const removed=await state()
      assert.equal(removed.g.deck.length,saved.g.deck.length-1)
      assert.equal(removed.g.coins,saved.g.coins-2)
      assert.equal(removed.g.deck.some(card=>card.r===14&&card.s===0),false)
      await page.waitForTimeout(350)
      await tap(82,514) // King is now the first spade.
      await page.waitForTimeout(250)
      await tap(151,755) // Change rank.
      await tap(82,415) // Ace preview.
      await wait(page, () => window.__npQa.filter(e=>e.request.op==='yardPreview').length===4)
      const preview=await state()
      assert.equal(preview.yard.before.r,13)
      assert.equal(preview.yard.after.r,14)
      assert.equal(preview.yard.fee,3)
      await tap(270,465)
      await wait(page, () => window.__npQa.filter(e=>e.request.op==='yard').length===2)
      const repaired=await state()
      assert.equal(repaired.g.coins,saved.g.coins-5)
      assert.equal(repaired.g.deck.length,saved.g.deck.length-1)
      assert.equal(repaired.g.deck.some(card=>card.r===14&&card.s===0),true)
      // The rotating single-card offer remains available after both standard repairs.
      assert.equal(repaired.g.repairs,repaired.shop.repairs)
      const offerSlot=repaired.shop.stockGroups.foil[0]
      const offer=repaired.g.stock[offerSlot]
      await page.waitForTimeout(350)
      await tap(82,514)
      await page.waitForTimeout(250)
      await tap(427,408)
      const beforeOffer=await calls()
      await contact('touchStart',437,256)
      await contact('touchCancel')
      await page.waitForTimeout(220)
      assert.equal(await calls(),beforeOffer)
      await tap(437,256)
      await wait(page,()=>window.__npQa.at(-1).request.args[0]==='offer')
      const {yard}=await state()
      assert.equal(yard.after.foil,offer.k)
      assert.equal(yard.before.foil,0)
      assert.equal(yard.remaining,0)
      await tap(270,849) // Cancel the new effect.
      assert.equal(await page.evaluate(()=>window.__npQa.some(e=>e.request.op==='buy')),false)
      await tap(437,256)
      await wait(page,()=>window.__npQa.filter(e=>e.request.args[0]==='offer').length===2)
      await tap(270,538)
      await wait(page,()=>window.__npQa.at(-1).request.op==='buy')
      const enhanced=await state()
      assert.equal(enhanced.g.coins,repaired.g.coins-offer.price)
      assert.equal(enhanced.g.repairs,repaired.g.repairs)
      assert.deepEqual(enhanced.g.deck[yard.before.id],yard.after)
      assert.equal(enhanced.g.stock[offerSlot],null)
      await page.waitForTimeout(6500)
      await page.reload()
      await wait(page, () => window.__npQa.some(e => e.request.op === 'init'))
      const restored=await page.evaluate(()=>window.__npQa[0].response)
      assert.deepEqual(restored.g,enhanced.g)
      assert.deepEqual(errors,[])
      console.log(`PASS yard ${width}×${height}: card swipe/cancel, remove, rank, preview/cancel and apply single-card offer at repair limit, reload`)
      return
    }
    if(crateOnly){
      await page.waitForTimeout(360)
      const before=await page.evaluate(()=>window.__npQa.length)
      // Start on a purchase button. The sealed crate is initially below the fold.
      await drag(450,694,491)
      await tap(270,669)
      await page.waitForTimeout(350)
      assert.equal(await page.evaluate(()=>window.__npQa.length),before)
      await tap(247,500)
      await page.waitForTimeout(350)
      assert.equal(await page.evaluate(()=>window.__npQa.length),before)
      await tap(247,595)
      await page.waitForTimeout(350)
      assert.equal(await page.evaluate(()=>window.__npQa.length),before)
      await tap(423,288)
      await wait(page, () => window.__npQa.some(e => e.request.op==='supply'))
      const claim=await page.evaluate(()=>window.__npQa.find(e=>e.request.op==='supply'))
      assert.deepEqual(claim.request.args,["cache",0])
      assert.equal(claim.response.g.coins,saved.g.coins-6)
      assert.equal(claim.response.g.crate,true)
      assert.deepEqual(claim.response.g.items,[saved.shop.gifts[0]])
      const twice=await page.evaluate(()=>JSON.parse(window.nightSession(JSON.stringify({op:'supply',args:['cache',1]}))))
      assert.ok(twice.error)
      await page.waitForTimeout(300)
      assert.deepEqual(errors,[])
      console.log("PASS blind crate: sealed, individual and bulk reveal are free; first item costs exactly 6, second claim rejected")
      return
    }
    const gearSlot=saved.shop.stockGroups.relic[0], lessonSlot=saved.shop.stockGroups.lesson[0]
    const gear=saved.g.stock[gearSlot], lesson=saved.g.stock[lessonSlot]
    // Enter straight onto the shelf. Inspecting merchandise only changes the UI.
    await page.waitForTimeout(350)
    const beforeGestures=await page.evaluate(()=>window.__npQa.length)
    await contact('touchStart',450,365)
    await page.waitForTimeout(180)
    assert.equal(await page.evaluate(()=>window.__npQa.length),beforeGestures)
    await contact('touchCancel')
    await page.waitForTimeout(340)
    assert.equal(await page.evaluate(()=>window.__npQa.length),beforeGestures)
    await drag(450,365,287) // Starts inside the first price / purchase pill.
    assert.equal(await page.evaluate(()=>window.__npQa.length),beforeGestures,'price-pill swipe must not buy')
    await resetScroll()
    await drag(105,366,280) // Starts on item art: drag, not inspect.
    assert.equal(await page.evaluate(()=>window.__npQa.length),beforeGestures)
    await resetScroll()
    await contact('touchStart',349,365)
    await contact('touchCancel')
    await page.waitForTimeout(180)
    await drag(349,475,320)
    await resetScroll()
    assert.equal(await page.evaluate(()=>window.__npQa.length),beforeGestures,'lock swipe and cancel do not reserve')
    await tap(349,365)
    await wait(page,()=>window.__npQa.at(-1).response.shop?.locked===1)
    const held=await page.evaluate(()=>window.__npQa.at(-1))
    assert.deepEqual(held.request.args,[gearSlot,gear.k,true])
    assert.equal(held.response.g.coins,saved.g.coins)
    await tap(450,197) // Gear management tab, then the illustrated guide.
    await page.waitForTimeout(220)
    await tap(441,273)
    await page.waitForTimeout(400)
    await tap(90,270) // First recommended item on this seed.
    await page.waitForTimeout(260)
    await tap(270,676) // Reserve from the item's detail view.
    await wait(page,()=>window.__npQa.at(-1).response.shop?.locked===2)
    const other=await page.evaluate(()=>window.__npQa.at(-1))
    assert.equal(other.request.op,'lockGear')
    assert.equal(other.response.g.coins,saved.g.coins)
    const keptSlot=other.request.args[0]
    assert.equal(other.response.g.stock[keptSlot].locked,true)
    await tap(144,676)
    await page.waitForTimeout(370)
    await tap(270,849)
    await page.waitForTimeout(200)
    await tap(90,197) // Back to the store shelf tab.
    await page.waitForTimeout(230)
    const callsBeforeInspect = await page.evaluate(()=>window.__npQa.length)
    await tap(106,366)
    await page.waitForTimeout(350)
    assert.equal(await page.evaluate(()=>window.__npQa.length),callsBeforeInspect)
    await tap(145,675)
    await page.waitForTimeout(350)
    await tap(450,365)
    await wait(page, () => window.__npQa.filter(e=>e.request.op==='buy').length===1)
    const purchase=await page.evaluate(()=>window.__npQa.find(e=>e.request.op==='buy'))
    assert.deepEqual(purchase.request.args,[gearSlot])
    assert.ok(purchase.response.g.items.includes(gear.k))
    assert.equal(purchase.response.g.coins,saved.g.coins-gear.price)
    assert.equal(purchase.response.shop.locked,1)
    assert.equal(purchase.response.g.stock[gearSlot],null)
    await page.waitForTimeout(350)
    await tap(251,192)
    await page.waitForTimeout(350)
    const beforeWorkshop=await page.evaluate(()=>window.__npQa.length)
    await drag(450,457,361)
    assert.equal(await page.evaluate(()=>window.__npQa.length),beforeWorkshop)
    await resetScroll()
    await tap(450,457)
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
    await tap(391,905)
    await page.waitForTimeout(350)
    await tap(170,360)
    await wait(page, () => window.__npQa.some(e => e.request.op === 'next'))
    const departed=await page.evaluate(()=>window.__npQa.find(e=>e.request.op==='next'))
    assert.deepEqual(departed.request.args,["safe"])
    assert.equal(departed.response.g.leg,saved.g.leg+1)
    assert.deepEqual(departed.response.g.stock[keptSlot],other.response.g.stock[keptSlot])
    assert.deepEqual(errors,[])
    console.log(`PASS ${width}×${height} @${dpr}x: 300-point hand, settlement, cancel and swipe, shelf and guide locks, free inspection, buy, upgrade, depart with lock, formal/dev save isolation`)
  } finally { await ctx.close() }
}

;(async()=>{
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  const origin = `http://127.0.0.1:${server.address().port}/`
  let browser
  try {
    browser = await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
    for (const size of [[390,844,3],[320,568,2]]) await check(browser,origin,...size,!!process.env.CRATE_ONLY)
  } finally {
    await browser?.close()
    server.close()
  }
})().catch(error => {console.error(error);process.exitCode=1})
