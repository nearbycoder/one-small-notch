// Opens the site and every sheet in the game, in one browser at one size,
// checks each with axe, and reports page errors, sideways scroll, small
// targets and small text.   node tests/pages.mjs [chromium|firefox|webkit] [WxH] [SHOTS_DIR]
import * as pw from 'playwright'
import {readFileSync, mkdirSync} from 'node:fs'
import {serve} from '../tools/serve.mjs'
const [,, engine = 'chromium', size = '1280x720', out] = process.argv, [W, H] = size.split('x').map(Number), phone = Math.min(W, H) < 500
if (out) mkdirSync(out, {recursive: true})
const {server, addr} = await serve(0), b = await pw[engine].launch(engine === 'chromium' ? {channel: 'chromium', args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-features=Vulkan']} : engine === 'webkit' && process.env.WEBKIT ? {executablePath: process.env.WEBKIT} : {})
const ctx = await b.newContext({viewport: {width: W, height: H}, hasTouch: phone, ...(engine === 'firefox' ? {} : {isMobile: phone})}), pg = await ctx.newPage(), axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a) }
pg.on('pageerror', e => fail('page error', e.message)); pg.on('console', m => { if (m.type() === 'error') fail('console', m.text().slice(0, 200), m.location().url) })
async function check(name) {
  await pg.waitForTimeout(500); await pg.evaluate(axe)
  const r = await pg.evaluate(async () => (await axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']})).violations.map(v => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`))
  const m = await pg.evaluate(() => {
    const seen = e => e.checkVisibility({opacityProperty: true, visibilityProperty: true}) && e.getBoundingClientRect().width, o = []
    if (document.documentElement.scrollWidth > innerWidth + 1) o.push('scrolls sideways: ' + document.documentElement.scrollWidth)
    for (const e of document.querySelectorAll('button,select,input,a.btn')) { const r = e.getBoundingClientRect(); if (seen(e) && !e.closest('.plane') && (r.width < 43.5 || r.height < 43.5) && !(e.type === 'checkbox' && e.closest('label')?.getBoundingClientRect().height >= 43.5)) o.push(`small target ${e.id || e.className || e.textContent.slice(0, 20)} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`) }
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement; if (w.currentNode.data.trim() && !['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(e.tagName) && !e.closest('svg') && seen(e) && parseFloat(getComputedStyle(e).fontSize) < 12) o.push(`small text "${w.currentNode.data.trim().slice(0, 20)}"`) }
    return o
  })
  for (const q of [...r, ...m]) fail(name, q); if (!r.length && !m.length) console.log('ok  ', name)
  if (out) await pg.screenshot({path: `${out}/${engine}-${size}-${name}.png`})
}
// The Linux build of WebKit that Playwright ships has no video support to speak of and crashes on the trailer, so it is left out there.
if (engine === 'webkit') await pg.route(u => u.pathname.endsWith('/one-small-notch/'), async r => { const f = await r.fetch(); await r.fulfill({response: f, body: (await f.text()).replace(/<video[\s\S]*<\/video>/, "")}) })
await pg.goto(addr); await pg.waitForFunction(() => globalThis.dam, null, {timeout: 60000}).catch(() => fail('the dam never appeared')); await check('site')
await pg.click('#cut'); await pg.waitForTimeout(6000); await check('site-wet')
const v = await pg.evaluate(async () => { const f = document.getElementById('film'); f.preload = 'metadata'; f.load(); await new Promise((r, x) => { f.onloadedmetadata = r; f.onerror = x; setTimeout(r, 8000) }); return [f.duration, f.videoWidth, f.textTracks[0]?.cues?.length ?? f.textTracks.length] }).catch(e => e.message); console.log('     trailer', String(v))
await pg.goto(addr + 'play/'); await pg.waitForFunction(() => globalThis.notch?.frame, null, {timeout: 60000}); if (engine === 'webkit') await pg.evaluate(() => { notch.setTier('low'); notch.view.render = () => {} }); await pg.waitForTimeout(1500); await check('title')
await pg.click('#titlebtns button'); await pg.waitForTimeout(1500); await check('play')
await pg.evaluate(async () => { const {constants: C, upgrades: U} = await import(new URL('js/layout.js', location.href)); const w = notch.sim.w, k = w.book; k.told.fill(0xffffffff); notch.queue.length = 0; k.opened = 4; k.won = 1; k.marks = 5e6; k.life_marks = 1e9; k.memory = 40; k.memory_total = 60; for (const n of ['WHEEL', 'GATE', 'BUCKET', 'SLOT', 'DITCH', 'BARROW', 'LOOSE', 'NOD', 'ROOTS']) k.rank[C[n] ?? U.findIndex(u => u.key === n)] = 1; notch.sim.wake() })
for (const [name, f] of [['map', 'map.open()'], ['menu', 'menu()'], ['settings', 'settings()'], ['help', 'help()'], ['record', 'record()'], ['saves', 'saves()'], ['dry', 'dry()'], ['valleys', 'valleys()'], ['credits', 'credits()']]) {
  await pg.evaluate(f => eval('notch.ui.' + f), f); await check(name); await pg.evaluate(() => { for (let i = 0; i < 6 && notch.ui.busy; i++) notch.ui.map.isOpen ? notch.ui.map.close?.() : notch.ui.close(); if (notch.ui.busy) notch.ui.close() })
}
// On a slow phone the map can move before the browser's click arrives. No glide at all is the worst case: what was under the finger must stay chosen.
if (phone && engine !== 'firefox') {
  await pg.evaluate(() => { const s = document.createElement('style'); s.id = 'noglide'; s.textContent = '#mapplane { transition: none !important }'; document.head.append(s); notch.ui.map.open() }); await pg.waitForTimeout(500); let n = 0, wrong = 0
  for (let k = 0; k < 160 && n < 24; k++) {
    await pg.evaluate(k => { const m = notch.ui.map, v = m.nodes.map((q, i) => i).filter(i => !m.nodes[i].hidden && !m.nodes[i].disabled); m.choose(v[k * 5 % v.length], true) }, k); await pg.waitForTimeout(60)
    const s = await pg.evaluate(k => { const m = notch.ui.map, w = m.wrap.getBoundingClientRect(), v = m.nodes.map((q, i) => { const r = q.getBoundingClientRect(); return [i, r.left + r.width / 2, r.top + 34, q] }).filter(([i, x, y, q]) => i !== m.pick && !q.hidden && !q.disabled && (x < w.left + 75 || x > w.right - 75) && document.elementFromPoint(x, y)?.closest('.node') === q); return v.length ? v[k % v.length].slice(0, 3) : null }, k)
    if (!s) continue
    await pg.touchscreen.tap(s[1], s[2]); await pg.waitForTimeout(80); n++; if (await pg.evaluate(() => notch.ui.map.pick) !== s[0]) wrong++
  }
  if (wrong || !n) fail('map taps', `${wrong} of ${n} chose something else`); else console.log(`ok   ${n} taps at the edge of the map`)
  await pg.evaluate(() => { document.getElementById('noglide').remove(); while (notch.ui.busy) notch.ui.close() })
}
// A machine really goes down when you press a ring and then a choice, with a finger or a mouse.
{ const press = (x, y) => phone && engine !== 'firefox' ? pg.touchscreen.tap(x, y) : pg.mouse.click(x, y), count = () => pg.evaluate(() => notch.sim.w.rigs.filter(r => r.kind).length)
  await pg.click('.tool[data-t="3"]'); await pg.waitForTimeout(700); const was = await count()
  const at = await pg.evaluate(() => { const w = notch.sim.w, o = []; for (let i = 0; i < w.land.lip_count; i++) { const l = w.land.lips[i], [x, y] = notch.view.project(l.x, l.y, l.level + .35); if (!w.rigs[i].kind && x > 60 && x < innerWidth - 60 && y > 150 && y < innerHeight - 150 && document.elementFromPoint(x, y)?.id === 'view') o.push([x, y]) } return o[0] })
  if (!at) fail('no ring on screen'); else { await press(...at); await pg.waitForTimeout(600); await check('build'); await pg.click('#rigmenu .pick', {timeout: 20000}).catch(e => fail('build menu', e.message.slice(0, 900))); await pg.waitForTimeout(300); if (await count() !== was + 1) fail('the machine was not placed'); else console.log('ok   a machine placed by hand') } }
const f = await pg.evaluate(() => new Promise(r => { const a = []; let t = performance.now(); const g = () => { const n = performance.now(); a.push(n - t); t = n; a.length < 240 ? requestAnimationFrame(g) : r(a.slice(20).sort((p, q) => p - q)) }; requestAnimationFrame(g) }))
console.log(`     frames: median ${f[110].toFixed(1)} ms, 95th ${f[209].toFixed(1)} ms, tier ${await pg.evaluate(() => notch.view.tier ?? notch.tier ?? '?')}`)
await b.close(); server.close(); console.log(`pages ${engine} ${size}: ${bad ? bad + ' problems' : 'all well'}`); process.exitCode = bad ? 1 : 0
