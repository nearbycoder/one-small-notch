// Nothing on the screen may lie over anything else. Opens everything at once
// (five tools, four reaches, the longest texts, a two-digit badge) at every size
// people have, in normal and larger text, and looks at what's really on top.
//   node tests/layout.mjs [chromium|firefox|webkit] [WxH,WxH…] [SHOTS_DIR]
import * as pw from 'playwright'
import {readFileSync, mkdirSync} from 'node:fs'
import {serve} from '../tools/serve.mjs'
const SPARE = 8 // px between things. Text is a little wider on some machines.
const [,, engine = 'chromium', only, out] = process.argv, sizes = (only && only !== 'all' ? only : '320x568,360x640,375x667,390x844,414x896,480x800,521x900,600x960,640x900,700x900,768x1024,861x900,900x700,1024x768,1280x720,1920x1080,568x320,667x375,740x360,844x390,932x430').split(',')
if (out) mkdirSync(out, {recursive: true})
const HINTS = [...readFileSync(new URL('../docs/play/js/main.js', import.meta.url), 'utf8').matchAll(/this\.ui\.hint\((.*)\)/g)].flatMap(m => [...m[1].matchAll(/'((?:[^'\\]|\\.){12,})'/g)].map(q => q[1].replace(/\\/g, '')))
if (HINTS.length < 8) throw Error('the hints were not found')
const {server, addr} = await serve(0), b = await pw[engine].launch(engine === 'chromium' ? {channel: 'chromium', args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-features=Vulkan']} : engine === 'webkit' && process.env.WEBKIT ? {executablePath: process.env.WEBKIT} : {})
const pg = await (await b.newContext({viewport: {width: 1280, height: 720}})).newPage(); let bad = 0; pg.on('pageerror', e => { bad++; console.log('FAIL page error', e.message) })
await pg.goto((process.env.URL || addr) + 'play/'); await pg.waitForFunction(() => globalThis.notch?.frame, null, {timeout: 60000}); if (engine === 'webkit') await pg.evaluate(() => { notch.setTier('low'); notch.view.render = () => {} }); await pg.click('#titlebtns button'); await pg.waitForTimeout(900)
await pg.evaluate(async hints => {
  const {upgrades: U, constants: C} = await import(new URL('js/layout.js', location.href)), S = await import(new URL('js/story.js', location.href)), a = notch, w = a.sim.w, k = w.book
  w.mode = 0; k.told.fill(0xffffffff); a.queue.length = 0; k.opened = 4; k.won = 1; k.marks = 5e6; k.life_marks = 1e9; k.year = 2; k.memory = 40; k.memory_total = 60; for (const i of [0, 9, 19, C.WHEEL ?? U.findIndex(u => u.key === 'WHEEL'), C.BARROW ?? U.findIndex(u => u.key === 'BARROW')]) k.rank[i] = 1; a.sim.wake(); a.ui.slow = 0; a.ui.update(1)
  // From here the page is a still picture that only this test changes.
  a.view.render = () => {}; a.ui.update = () => {}; a.ui.hint = () => {}; const say = a.ui.caption.bind(a.ui); a.ui.caption = () => {}
  const css = document.createElement('style'); css.textContent = '*{animation:none!important;transition:none!important}body *{pointer-events:auto!important}#hud,#foot,#deck,#stair,#tools,#corner,#pops,#title,#title *,#flood,#receipt,#fade,#loading{pointer-events:none!important}'; document.head.append(css)
  const talk = []; const dig = x => { if (Array.isArray(x)) x.length === 2 && typeof x[0] === 'string' && x[0].length === 1 && typeof x[1] === 'string' ? talk.push(x) : x.forEach(dig); else if (x && typeof x === 'object') Object.values(x).forEach(dig) }; dig(Object.values(S)); talk.sort((p, q) => q[1].length - p[1].length)
  const names = U.map(u => u.name).sort((p, q) => q.length - p.length), $ = i => document.getElementById(i), box = n => { const r = n.getBoundingClientRect(); return {l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height} }
  const first = /until the water finds the notch/ // only said in the opening, before there are any buttons
  if (hints.filter(t => first.test(t)).length < 3) throw Error('the opening hints have changed')
  const tallest = (n, list, put) => { let best = list[0], h = 0; for (const x of list) { put(x); const q = n.offsetHeight; if (q > h || q === h && String(x).length > String(best).length) h = q, best = x } put(best) }
  globalThis.sheet = {
    /** Dress the screen and list what's wrong. `early` is what a new player sees: no reaches, no tools, no map. */
    look(big, early, spare) {
      document.documentElement.style.setProperty('--s', big ? 1.18 : 1); const o = [], hint = $('hint'), cap = $('caption')
      $('stair').hidden = $('mapbtn').hidden = $('tools').hidden = early; $('badge').hidden = false; $('badge').textContent = '88'; $('next').hidden = false; $('next').children[1].textContent = names[0]; $('next').children[2].textContent = '888.88M to go'
      tallest(hint, hints.filter(t => early || !first.test(t)), t => hint.textContent = t); hint.classList.add('on'); tallest($('task'), early ? S.TASKS.slice(0, 1) : S.TASKS, ([n, how]) => { $('taskname').textContent = n; $('taskhow').textContent = how }); tallest(cap, early ? talk : talk.slice(0, 12), ([who, t]) => say(who, t))
      const waits = !hint.checkVisibility(); if (waits) { cap.hidden = true; if (early || innerWidth > 359 && innerHeight > 340 || !hint.checkVisibility()) o.push('the hint is not shown'); cap.hidden = false }
      const btns = [...document.querySelectorAll('#hud button')].filter(n => n.checkVisibility()), name = n => n === hint ? 'hint' : n === cap ? 'caption' : n.id || n.className.split(' ')[0] === 'tool' && n.innerText.trim() || (n.parentNode.id === 'stair' ? 'reach ' + n.innerText : n.id)
      if (!early && btns.length !== 13) o.push(`${btns.length} buttons on screen, not 13`)
      for (const n of btns) {
        const r = box(n), over = {}; let mine = 0, all = 0, centre
        for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { const x = r.l + r.w * (i + .5) / 11, y = r.t + r.h * (j + .5) / 11, q = document.elementFromPoint(x, y); if (n.contains(q)) mine++, all++; else if (q && q.id !== 'view' && !q.contains(n)) { all++; const k = q.closest('button,#hint,#caption,#purse') || q; over[name(k)] = 1; if (i === 5 && j === 5) centre = name(k) } }
        if (centre) o.push(`the centre of ${name(n)} is under ${centre}`); if (mine < all * .6) o.push(`${name(n)} is ${100 - mine / all * 100 | 0}% under ${Object.keys(over)}`)
      }
      for (const n of [hint, cap, $('task')]) { const q = document.createRange(), r = box(n); q.selectNodeContents(n); const t = q.getBoundingClientRect(); if (n.checkVisibility() && (t.top < r.t - 1 || t.bottom > r.b + 1 || t.left < r.l - 1 || t.right > r.r + 1)) o.push(`the words run out of the ${n.id}`) }
      // Room to spare between everything that isn't meant to touch.
      const face = box(cap), up = Math.max(0, parseFloat(getComputedStyle(cap, '::before').height) / 2 - face.h / 2), parts = [...btns.map(n => [n.parentNode.id === 'deck' ? 'map' : n.parentNode.id, name(n), box(n)]), ...(waits ? [] : [['hint', 'hint', box(hint)]]), ['caption', 'caption', {...face, l: face.l - 10, t: face.t - up, b: face.b + up}], ['purse', 'purse', box($('purse'))]]
      for (const [g, n, r] of parts) { if (r.l < 0 || r.t < 0 || r.r > innerWidth || r.b > innerHeight) o.push(`${n} runs off the screen`)
        for (const [G, N, R] of parts) if (g < G) { const gap = Math.max(R.l - r.r, r.l - R.r, R.t - r.b, r.t - R.b); if (gap < spare) o.push(gap < 0 ? `${n} and ${N} overlap by ${-gap.toFixed(1)}` : `only ${gap.toFixed(1)} px between ${n} and ${N}`) } }
      // The banner takes the hint's place for a moment, and keeps off everything else. On phones it may touch the task.
      const top = $('receipt'); top.classList.add('on'); tallest(top, [...S.REACH.map(q => `<b>${q.name}</b>${q.sub}`), '<b>+888.88M</b>128 in a row, 12 basins <em>Best yet</em>'], t => top.innerHTML = t)
      const R = box(top); if (getComputedStyle(hint).opacity > 0) o.push('the hint shows under the banner'); if (R.l < 0 || R.r > innerWidth) o.push('the banner runs off the screen')
      for (const [g, n, r] of parts) { if (g === 'hint' || g === 'purse' && (innerWidth <= 520 || getComputedStyle($('task')).opacity === '0')) continue; const gap = Math.max(R.l - r.r, r.l - R.r, R.t - r.b, r.t - R.b); if (gap < 0) o.push(`the banner is over ${n} by ${-gap.toFixed(1)}`) } top.classList.remove('on')
      return o
    },
    open() { a.ui.map.open() }, shut() { while (a.ui.busy) a.ui.close() },
    /** Every card of the map: Buy stays whole, on the screen, and off the words. */
    cards(big, spare) {
      document.documentElement.style.setProperty('--s', big ? 1.18 : 1); const m = a.ui.map, o = [], card = $('mapcard'); let least = 1, worst, seen = 0
      U.forEach((u, i) => {
        if (m.nodes[i].hidden) return; m.choose(i, true); seen++
        const btn = $('buybtn'), t = card.querySelector('.about') || card, what = card.querySelector('.what'), c = box(card), T = box(t), W = box(what)
        if (btn) { const B = box(btn); if (B.b > c.b + .5 || B.b > innerHeight || B.t < c.t) o.push(`${u.name}: Buy is cut off`); for (const [x, y] of [[.5, .5], [.1, .2], [.9, .8]]) if (document.elementFromPoint(B.l + B.w * x, B.t + B.h * y) !== btn) o.push(`${u.name}: something is over Buy`); for (const p of t.children) { const r = box(p), low = t === card ? r.b : Math.min(r.b, T.b); if (p !== btn && r.t < B.t && low > B.t + .5) o.push(`${u.name}: Buy lies over "${p.textContent.slice(0, 24)}"`) } }
        const part = (Math.min(W.b, T.b) - W.t) / W.h; if (part < least) least = part, worst = u.name
      })
      if (seen < 20) o.push(`only ${seen} cards seen`); if (least < .99) o.push(`${worst}: only ${least * 100 | 0}% of its description shows`); return o
    }}
}, HINTS)
for (const size of sizes) { const [width, height] = size.split('x').map(Number); await pg.setViewportSize({width, height}); await pg.waitForTimeout(120)
  for (const big of [false, true]) { const o = []
    for (const early of [true, false]) { o.push(...(await pg.evaluate(([b, e, s]) => sheet.look(b, e, s), [big, early, SPARE])).map(t => (early ? 'first hint: ' : 'all open: ') + t)); if (out) await pg.screenshot({path: `${out}/${engine}-${size}${big ? '-big' : ''}-${early ? 'early' : 'full'}.png`}) }
    await pg.evaluate(() => sheet.open()); await pg.waitForTimeout(80); o.push(...(await pg.evaluate(([b, s]) => sheet.cards(b, s), [big, SPARE])).map(t => 'map: ' + t)); if (out) { await pg.evaluate(() => notch.ui.map.choose(notch.ui.map.nodes.findIndex((n, i) => n.querySelector('.tag').textContent.startsWith('Light Hand')), true)); await pg.screenshot({path: `${out}/${engine}-${size}${big ? '-big' : ''}-map.png`}) } await pg.evaluate(() => sheet.shut())
    console.log(o.length ? 'FAIL' : 'ok  ', size.padEnd(9), big ? 'larger text' : 'normal text'); for (const t of o.slice(0, 12)) console.log('       ' + t); if (o.length) bad++ } }
await b.close(); server.close(); console.log(`layout ${engine}: ${bad ? bad + ' problems' : `all clear at ${sizes.length} sizes`}`); process.exitCode = bad ? 1 : 0
