// Plays the real page from the title to the credits with real input events.
//   node tests/hands.mjs mouse|touch|key|pad [WxH] [minutes] [browser]
// The game clock is stepped by hand so an hour passes in minutes, but every
// cut, purchase and menu goes through the same events a person makes. Reading
// the game's memory is how it "sees"; it never calls a rule itself.
// It fails if fifteen minutes ever pass with nothing new.
// Every run prints its seed. SEED=n plays the same run again: it fixes the
// valley, the script's choices, the page's clock and its dice.
// FROM=file.bin starts from a save, UNTIL=2:4 stops at the fourth goal of reach 2.
// Gamepads are emulated: the page is given a standard pad through getGamepads.
import * as pw from 'playwright'
import {mkdirSync, writeFileSync} from 'node:fs'
import {serve} from '../tools/serve.mjs'
import {constants as C, upgrades as U, tasks as NEED} from '../docs/play/js/layout.js'
import {readFileSync} from 'node:fs'
import {News} from './news.mjs'
const [,, how = 'mouse', size = how === 'touch' ? '390x844' : '1280x720', minutes = '240', engine = 'chromium'] = process.argv
const [W, H] = size.split('x').map(Number), EACH = NEED.length / 4, out = process.env.OUT || '/tmp/hands-' + how; mkdirSync(out, {recursive: true})
const GOAL = [...readFileSync(new URL('../src/tasks.blood', import.meta.url), 'utf8').matchAll(/goal: (\d+), need/g)].map(m => +m[1])
const SEED = +(process.env.SEED || Date.now() % 100000); console.log('seed', SEED, '· again with SEED=' + SEED)
const {server, addr} = await serve(+(process.env.PORT || 0))
const browser = await pw[engine].launch(engine === 'chromium' ? {channel: 'chromium', args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-features=Vulkan']} : engine === 'webkit' && process.env.WEBKIT ? {executablePath: process.env.WEBKIT} : {})
const ctx = await browser.newContext({viewport: {width: W, height: H}, hasTouch: how === 'touch', isMobile: how === 'touch' && engine !== 'firefox'}), pg = await ctx.newPage()
const errors = []; pg.on('pageerror', e => { errors.push(e.message); console.log('ERR', e.message) }); pg.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.log('LOG', m.text().slice(0, 200)) } })
if (how === 'pad') await pg.addInitScript(() => { const p = globalThis.PAD = {connected: true, mapping: 'standard', id: 'test pad', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))}; navigator.getGamepads = () => [p, null, null, null] })
await pg.addInitScript(seed => {
  let r = seed >>> 0, now = 0; Math.random = () => (r = r * 1664525 + 1013904223 >>> 0) / 2 ** 32
  // Nothing moves until the script moves it: no frames of the page's own, and its timers wait for the same clock.
  const timers = new Map(), later = globalThis.setTimeout; let id = 1e6; globalThis.byhand = false
  globalThis.requestAnimationFrame = () => 0
  globalThis.setTimeout = (f, ms = 0, ...a) => { if (!byhand) return later(f, ms, ...a); timers.set(++id, [now + ms, f, a]); return id }
  const never = globalThis.clearTimeout; globalThis.clearTimeout = i => { if (!timers.delete(i)) never(i) }
  globalThis.passed = s => { now += s * 1000; for (const [i, [at, f, a]] of [...timers].sort((p, q) => p[1][0] - q[1][0] || p[0] - q[0])) if (at <= now && timers.delete(i)) f(...a) }; performance.now = () => now; const start = 1.8e12 + seed * 1000; Date.now = () => start + now
}, SEED)
await pg.goto(addr + 'play/'); await pg.waitForFunction(() => globalThis.notch?.frame, null, {timeout: 30000, polling: 50}); await pg.addStyleTag({content: '* { transition: none !important; animation: none !important }'})
await pg.evaluate(() => { const a = notch; a.manual = byhand = true; globalThis.step = (s, dt = 1 / 30) => { for (let i = Math.max(1, Math.round(s / dt)); i > 0; i--) { passed(dt); a.advance(dt) } a.view.render() } })
const cdp = how === 'touch' ? await ctx.newCDPSession(pg) : null
let t = 0, shots = 0, r = SEED * 7919 + 90210 >>> 0; const rnd = () => (r = r * 1664525 + 1013904223 >>> 0) / 2 ** 32
const run = async s => { t += s; await pg.evaluate(s => step(s), s) }
const real = ms => pg.waitForTimeout(ms)
const log = (...a) => console.log((t / 60).toFixed(1).padStart(6), ...a)
const shot = async n => { await pg.screenshot({path: `${out}/${String(shots++).padStart(2, '0')}-${n}.png`}) }
const look = () => pg.evaluate(() => { const a = notch, w = a.sim.w, b = w.book, s = a.sim; const gate = [], price = []; for (let i = 0; i < 96; i++) { gate.push(s.call('gate', i) === 0 && s.call('seen', i) === 2 ? 1 : 0); price.push(s.call('price', i)) }
  return {mode: w.mode, reach: b.reach, opened: b.opened, task: [...b.task], have: b.task_have[b.reach], marks: b.marks, memory: b.memory, memTotal: b.memory_total, rank: [...b.rank], year: b.year, won: b.won, barrow: b.barrow, busy: a.ui.busy, held: a.held, playing: a.playing, tool: a.hand.tool, floods: b.floods, slots: w.stats.slots, hand: [a.hand.x, a.hand.y],
    springs: w.springs.map((q, i) => q.pool < 24 ? {state: q.state, dug: q.dug, x: w.land.pools[q.pool].x, rx: w.land.pools[q.pool].rx} : null), flood: {on: w.flood.on, links: w.flood.links, age: w.flood.age}, last: {pay: w.last.pay}, best: b.best_pay, chain: b.best_links,
    lips: w.land.lips.slice(0, w.land.lip_count).map((l, i) => ({x: l.x, y: l.y, a: l.a, kind: w.rigs[i].kind, shut: w.rigs[i].shut, flow: l.flow})), pools: w.land.pools.slice(0, w.land.pool_count).map(p => ({x: p.x, y: p.y, rx: p.rx, ry: p.ry, shape: p.shape, f: p.held / Math.max(1, p.brim)})),
    dry: s.call('can_dry'), lesson: s.call('lesson'), gate, price, map: !!a.ui.map.sheet, mapbtn: !document.getElementById('mapbtn').hidden, stage: w.stage} })
const place = (x, y) => pg.evaluate(([x, y]) => notch.view.project(x, y, notch.view.ground(x, y)), [x, y])
// Where the ring or machine on a lip is drawn.
const lipAt = i => pg.evaluate(i => { const w = notch.sim.w.land, l = w.lips[i]; return notch.view.project(l.x, l.y, Math.max(l.level, w.ground[Math.round(l.y) * 128 + Math.round(l.x)]) + .35) }, i)
const crest = (s, x) => pg.evaluate(([s, x]) => notch.sim.call('crest', s, x), [s, x])
// ---- Hands ----
const inside = ([x, y], m = 60) => x > m && x < W - m && y > (H < 480 ? 70 : 130) && y < H - (W < 600 ? 260 : H < 480 ? 100 : 130)
const finger = async (type, pts) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: pts.map(([x, y], i) => ({x, y, id: i}))})
async function bring(x, y) {
  for (let k = 0; k < 14; k++) {
    const p = await place(x, y); if (inside(p)) return p
    const cx = W / 2, cy = H * .45, dx = Math.max(-W * .3, Math.min(W * .3, cx - p[0])), dy = Math.max(-H * .25, Math.min(H * .25, cy - p[1]))
    if (how === 'mouse') { await pg.mouse.move(cx - dx / 2, cy - dy / 2); await pg.mouse.down({button: 'right'}); for (let i = 1; i <= 4; i++) await pg.mouse.move(cx - dx / 2 + dx * i / 4, cy - dy / 2 + dy * i / 4); await pg.mouse.up({button: 'right'}) }
    else { const at = f => [[cx - dx / 2 + dx * f - 40, cy - dy / 2 + dy * f], [cx - dx / 2 + dx * f + 40, cy - dy / 2 + dy * f]]; await finger('touchStart', at(0).slice(0, 1)); await finger('touchStart', at(0)); for (let i = 1; i <= 4; i++) await finger('touchMove', at(i / 4)); await finger('touchEnd', []) }
    await run(.35)
  }
  return place(x, y)
}
const hold = async (axes, down) => { if (how === 'pad') await pg.evaluate(([a, d]) => { PAD.axes = [a[0], a[1], 0, 0]; if (d != null) { PAD.buttons[0].pressed = d; PAD.buttons[0].value = +d } }, [axes, down]) }
const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']; let held = new Set()
const keys = async want => { for (const k of ARROWS) { if (want.has(k) && !held.has(k)) await pg.keyboard.down(k); if (!want.has(k) && held.has(k)) await pg.keyboard.up(k) } held = new Set(want) }
/** Walk the spade to a place with the arrows or the stick, the way an eye corrects a hand. */
async function steer(x, y, near = 1.2, secs = 9) {
  for (let k = 0; k < secs * 15; k++) {
    const [hx, hy, p, q] = await pg.evaluate(([x, y]) => { const a = notch, h = a.hand; return [h.x, h.y, a.view.project(h.x, h.y, a.view.ground(h.x, h.y)), a.view.project(x, y, a.view.ground(x, y))] }, [x, y])
    if (Math.hypot(hx - x, hy - y) < near) break
    const dx = q[0] - p[0], dy = (q[1] - p[1]) * 1.6, l = Math.hypot(dx, dy) || 1
    if (how === 'pad') { const s = Math.min(1, .35 + Math.hypot(hx - x, hy - y) / 8); await hold([dx / l * s, dy / l * s]) }
    else { const w = new Set(); if (Math.abs(dx) > l * .38) w.add(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); if (Math.abs(dy) > l * .38) w.add(dy > 0 ? 'ArrowDown' : 'ArrowUp'); if (Math.hypot(hx - x, hy - y) < 6 && !held.has('ShiftLeft')) await pg.keyboard.down('ShiftLeft'); await keys(w) }
    await run(1 / 15)
  }
  if (how === 'pad') await hold([0, 0]); else { await keys(new Set()); await pg.keyboard.up('ShiftLeft') }
}
/** One stroke between two places on the ground. */
async function stroke(x0, y0, x1, y1, secs = .6) {
  if (how === 'mouse' || how === 'touch') {
    await bring((x0 + x1) / 2, (y0 + y1) / 2); const n = Math.round(secs * 15)
    for (let i = 0; i <= n; i++) { const p = await place(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); if (how === 'mouse') { await pg.mouse.move(...p); if (!i) await pg.mouse.down() } else await finger(i ? 'touchMove' : 'touchStart', [p]); await run(1 / 15) }
    if (how === 'mouse') await pg.mouse.up(); else await finger('touchEnd', [])
  } else {
    await steer(x0, y0); if (how === 'pad') await hold([0, 0], true); else await pg.keyboard.down('Space'); await run(1 / 15)
    await steer(x1, y1, 1.6, 2.5); if (how === 'pad') await hold([0, 0], false); else await pg.keyboard.up('Space'); await run(1 / 15)
  }
}
const PADKEY = {ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15, Enter: 0, Escape: 1, KeyM: 3, BracketLeft: 4, BracketRight: 5, Menu: 9, Valve: 8, Tool: 2}
async function press(k) {
  if (how === 'pad') { await pg.evaluate(i => { PAD.buttons[i].pressed = true; PAD.buttons[i].value = 1 }, PADKEY[k]); await run(1 / 30); await pg.evaluate(i => { PAD.buttons[i].pressed = false; PAD.buttons[i].value = 0 }, PADKEY[k]); await run(1 / 30) }
  else await pg.keyboard.press(k === 'Menu' ? 'Escape' : k)
}
/** Move the focus until it sits on what we want, using only directions a player has. */
async function focus(sel, tries = 60) {
  for (let k = 0; k < tries; k++) {
    const s = await pg.evaluate(sel => { const n = [...document.querySelectorAll(sel)].find(n => n.checkVisibility()), f = document.activeElement; if (!n) return null; if (n === f) return 'on'; const c = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, a = c(f), b = c(n); return [b[0] - a[0], b[1] - a[1]] }, sel)
    if (s === null) return false; if (s === 'on') return true
    const [dx, dy] = s, flat = Math.abs(dx) > Math.abs(dy) !== (rnd() < .2)
    await press(flat ? dx > 0 ? 'ArrowRight' : 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp'); await real(how === 'pad' ? 0 : 1)
  }
  return false
}
/** Press a button on the page. */
async function hit(sel) {
  if (how === 'key' || how === 'pad') { if (!await focus(sel)) return false; await press('Enter'); await run(1 / 30); return true }
  const box = await pg.evaluate(sel => { const n = [...document.querySelectorAll(sel)].find(n => n.checkVisibility()); if (!n) return null; n.scrollIntoView?.({block: 'nearest'}); const q = n.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2, q.width, q.height] }, sel); if (!box) return false
  if (Math.min(box[2], box[3]) < 43 && how === 'touch') note('small target ' + sel + ' ' + box.slice(2).map(Math.round))
  if (how === 'mouse') await pg.mouse.click(box[0], box[1]); else { await finger('touchStart', [[box[0], box[1]]]); await finger('touchEnd', []); await real(60) }
  await run(1 / 30); return true
}
const notes = new Set(), note = n => { if (!notes.has(n)) { notes.add(n); log('NOTE', n) } }
const clear = async () => { for (let k = 0; k < 6; k++) { const s = await pg.evaluate(() => notch.ui.busy ? [notch.ui.stack.at(-1).sheet.getAttribute('aria-label'), !!notch.ui.map.sheet, [...notch.ui.stack.at(-1).sheet.querySelectorAll('.btn')].map(b => b.textContent).join('|')] : null); if (!s) return; if (!s[1]) log('card:', s[0], '[' + s[2] + ']'); if (/Go down/.test(s[2])) { await hit('.card .btn.main'); await real(20); return true } if (how === 'key' || how === 'pad') await press('Escape'); else await hit('.sheet .x'); await real(20) } }
const travel = async to => { for (let k = 0; k < 6; k++) { const w = await look(); if (w.reach === to) return true; if (how === 'key' || how === 'pad') await press(to > w.reach ? 'BracketRight' : 'BracketLeft'); else await hit(`#stair button:nth-child(${to + 1})`); await real(20); await run(1.5) } return false }
const tool = async n => { for (let k = 0; k < 4; k++) { if ((await look()).tool === n) return true; if (how === 'key') await press('Digit' + (n + 1)); else if (how === 'pad') await press('Tool'); else await hit(`.tool[data-t="${n + 1}"]`); await run(1 / 30) } return false }
/** Go to an upgrade on the map and buy it. */
async function buy(i) {
  if (how === 'touch') await real(350)
  if (!(await look()).map) { if (how === 'key' || how === 'pad') await press('KeyM'); else await hit('#mapbtn'); await real(60); await run(.1) }
  if (how === 'key' || how === 'pad') { if (!await focus(`.node[data-id="${i}"]`, 90)) { note('could not walk to ' + U[i].name + ' on the map'); return false } await press('Enter') }
  else {
    for (let k = 0; k < 40; k++) {
      const s = await pg.evaluate(i => { const n = notch.ui.map.nodes[i].getBoundingClientRect(), w = notch.ui.map.wrap.getBoundingClientRect(); return [n.left + n.width / 2, n.top + 34, w.left, w.top, w.right, w.bottom] }, i)
      const [x, y, l, tp, rt, bt] = s; if (x > l + 30 && x < rt - 30 && y > tp + 30 && y < bt - 30) { if (how === 'mouse') await pg.mouse.click(x, y); else { await finger('touchStart', [[x, y]]); await finger('touchEnd', []); await real(60) } break }
      const cx = (l + rt) / 2, cy = (tp + bt) / 2, dx = Math.max(-(rt - l) * .4, Math.min((rt - l) * .4, cx - x)), dy = Math.max(-(bt - tp) * .35, Math.min((bt - tp) * .35, cy - y))
      if (how === 'mouse') { await pg.mouse.move(cx - dx / 2, cy - dy / 2); await pg.mouse.down(); await pg.mouse.move(cx, cy, {steps: 2}); await pg.mouse.move(cx + dx / 2, cy + dy / 2, {steps: 2}); await pg.mouse.up() } else { await finger('touchStart', [[cx - dx / 2, cy - dy / 2]]); await finger('touchMove', [[cx, cy]]); await finger('touchMove', [[cx + dx / 2, cy + dy / 2]]); await finger('touchEnd', []) }
      await real(how === 'touch' ? 150 : 20)
    }
    // A tap now and then goes missing when they come this fast. Tap again, as anyone would.
    const again = async sel => { const p = await pg.evaluate(sel => { const q = document.querySelector(sel)?.getBoundingClientRect(); return q && [q.left + q.width / 2, sel[0] === '#' ? q.top + q.height / 2 : q.top + 34] }, sel); if (p) { await finger('touchStart', [p]); await finger('touchEnd', []); await real(100) } }
    for (let k = 1; k < 40 && await pg.evaluate(() => notch.ui.map.pick) !== i; k++) { await real(50); if (how === 'touch' && k % 10 === 0) await again(`.node[data-id="${i}"]`) }
    const had = (await look()).rank[i]; await real(20); await hit('#buybtn:not(:disabled)')
    for (let k = 0; how === 'touch' && k < 4 && (await look()).rank[i] === had; k++) { await real(350); if ((await look()).rank[i] === had) await again('#buybtn:not(:disabled)') }
  }
  const ok = (await look()).rank[i]; return ok
}
const KINDS = {1: 'wheel', 2: 'gate', 3: 'bucket', 4: 'beaver'}, NAME = {1: 'Water wheel', 2: 'Sluice gate', 3: 'Tipping', 4: 'Beaver'}
async function build(w) {
  const mine = w.lips.filter(l => l.kind).length, can = [1, 3, 2, 4].filter(k => w.rank[[0, C.WHEEL, C.GATE, C.BUCKET, C.BEAVER][k]]), g = GOAL[w.reach * EACH + w.task[w.reach]]; let free = Math.min(3, w.slots - mine); if (!can.length || free <= 0) { if (!can.length || !{14: 2, 12: 3}[g] || w.lips.filter(l => l.kind === {14: 2, 12: 3}[g]).length >= 2) return; free = -1 }
  if (!await tool(2)) return
  const lips = w.lips.map((l, i) => ({...l, i})).filter(l => (free < 0 ? l.kind && l.kind !== {14: 2, 12: 3}[g] : !l.kind) && l.y < 120).sort((a, b) => a.y - b.y)
  for (const l of lips.slice(0, Math.abs(free))) {
    const k = {14: 2, 12: 3, 5: 1}[g] && w.rank[[0, C.WHEEL, C.GATE, C.BUCKET][{14: 2, 12: 3, 5: 1}[g]]] ? {14: 2, 12: 3, 5: 1}[g] : can[(l.i + mine) % can.length]
    if (how === 'mouse' || how === 'touch') { await bring(l.x, l.y); const p = await lipAt(l.i); if (how === 'mouse') await pg.mouse.click(p[0], p[1]); else { await finger('touchStart', [p]); await finger('touchEnd', []); await real(20) } } else { await steer(l.x, l.y, 1); await press(how === 'key' ? 'Space' : 'Enter') }
    await run(1 / 30); await real(20)
    const n = await pg.evaluate(name => { const q = [...document.querySelectorAll('#rigmenu .pick')]; const b = q.findIndex(b => b.textContent.startsWith(name) && !b.disabled); return b }, NAME[k])
    if (n < 0) { note('could not build ' + NAME[k] + ' at ' + l.i + ': ' + await pg.evaluate(() => [notch.hand.tool, notch.ui.stack.map(s => s.sheet.id || s.sheet.className).join(), [...document.querySelectorAll('#rigmenu .pick')].map(b => b.textContent + (b.disabled ? ' (off)' : '')).join('|')].join(' '))); await clear(); continue }
    await hit(`#rigmenu .pick:nth-of-type(${n + 2})`); await real(20); await clear()
  }
  await tool(0)
}
async function gates(w) { for (const l of w.lips.map((l, i) => ({...l, i}))) if (l.kind === 2 && l.shut && w.pools[l.a].f > .8 && !w.rank[C.TRIP]) { if (how === 'mouse' || how === 'touch') { await bring(l.x, l.y); const p = await lipAt(l.i); if (how === 'mouse') await pg.mouse.click(p[0], p[1]); else { await finger('touchStart', [p]); await finger('touchEnd', []); await real(20) } } else { await steer(l.x, l.y, 1, 4); await press(how === 'key' ? 'Space' : 'Enter') } await run(.1); await clear(); return } }
const seen = {}, spots = {}, news = new News(U.map(u => u.name)); let want = 255
const score = (i, g) => { const u = U[i]; let v = 1; if (i === want) return 40; if (g === 5 && u.key === 'WHEEL' || g === 14 && u.key === 'GATE' || g === 12 && u.key === 'BUCKET' || g === 13 && u.key === 'PODS' || g === 10 && u.key === 'SIPHON' || g === 23 && u.key === 'SIPHON' || g === 20 && u.key === 'DITCH' || g === 21 && u.key === 'BARROW') v = 40; if (/SLOT|FLOW|CREST|NOD|REMEMBER/.test(u.key)) v = 3; return v }
await shot('title'); if (how === 'key' || how === 'pad') { await focus('#titlebtns .btn'); await press('Enter') } else await hit('#titlebtns .btn'); await real(200); await run(2); await shot('start')
// FROM=last skips to the evening before the last flood.
if (process.env.FROM === 'last') await pg.evaluate(() => { const b = notch.sim.w.book; b.opened = 4; b.task.fill(9); b.life_marks = b.marks = 1e9; b.told.fill(0xffffffff); notch.queue.length = 0; for (const i of [0, 1, 2, 11, 12, 31, 41, 53]) b.rank[i] = 1; notch.sim.wake(); notch.travel(3) })
if (/\.bin$/.test(process.env.FROM || '')) {
  await pg.evaluate(async t => { const {fromText, unpack} = await import('./js/save.js'), a = notch; await unpack(a.sim, fromText(t)); a.queue.length = 0; a.sim.w.book.told.fill(0xffffffff); a.view.survey(a.sim); a.view.reach = -1; a.ui.closeAll() }, readFileSync(process.env.FROM).toString('base64')); await run(1)
  // What was bought in earlier years isn't new. A list beside the save remembers it.
  let had = []; try { had = JSON.parse(readFileSync(process.env.FROM.replace(/bin$/, 'json'), 'utf8')).had } catch { /* only what's owned now */ }
  had.forEach(i => { news.had.add(i); seen[i] = 1 }); news.look(0, await look()); news.log = [{t: 0, what: 'start'}]
}
const [upR, upN] = (process.env.UNTIL || '9:9').split(':').map(Number)
let was = '', stuck = 0, wall = Date.now()
while (t < minutes * 60) {
  let w = await look()
  news.look(t, w); const now = w.task.join() + w.year; if (now !== was) { was = now; stuck = t; log('tasks', w.task.join(), 'year', w.year, 'best', w.best.toExponential(1), 'chain', w.chain, 'real', ((Date.now() - wall) / 1000 | 0) + 's'); await shot('t' + w.task.join('')) }
  if (w.busy) { await clear(); w = await look() }
  if (w.task[3] >= EACH || upR < 4 && w.task[upR] >= upN) break
  if (t - stuck > 2400) { log('STUCK'); break }
  if (w.task[w.reach] >= EACH) { const to = w.task.findIndex((q, i) => i < w.opened && q < EACH); if (to >= 0 && !await travel(to)) note('could not travel'); continue }
  const g = GOAL[w.reach * EACH + w.task[w.reach]]
  // Wait for the dams, then a short think.
  let k = 0; while (w.springs[0].state !== 1 && k++ < 80) { await run(.75); w = await look() }
  if (g === 15 || rnd() < .4) { k = 0; while (w.springs.some(s => s && s.state !== 1) && k++ < 60) { await run(.75); w = await look() } }
  await run(1 + rnd() * 2)
  if ((g === 20 && w.rank[C.DITCH]) || (g === 21 && w.rank[C.BARROW] && w.barrow > 8)) { if (await tool(g - 20)) { const p = w.pools[1 + (rnd() * 5 | 0)]; if (p.shape !== 3) for (let j = 0; j < 2; j++) await stroke(p.x - p.rx * .5, p.y + j * 2, p.x + p.rx * .5, p.y + j * 2, 1.4) } }
  if (w.tool) await tool(0)
  for (const [i, s] of [...w.springs.entries()].filter(([, s]) => s).reverse()) {
    if (s.state !== 1 && i) continue
    const key = w.reach + ':' + i, a = spots[key] ??= [], best = a.length > 3 && rnd() > .25 ? a.reduce((m, q) => q.v > m.v ? q : m).x : (rnd() - .5) * 1.2, x = s.x + best * s.rx, y = await crest(i, x); if (y < 0) continue
    await stroke(x, y - 6.5, x, y + 6.5); const q = await look(); if (q.springs[i]?.state === 1 && q.springs[i].dug < 3) await stroke(x, y - 7, x, y + 7); if (!i) spots.now = [a, best]
  }
  k = 0; do { await run(1); w = await look(); if (w.rank[C.GATE] && !w.busy && g === 14) await gates(w) } while (w.flood.on && k++ < 45); if (!w.floods && t > 30) note('no flood after 30 s')
  if (spots.now) { spots.now[0].push({x: spots.now[1], v: w.last.pay}); if (spots.now[0].length > 8) spots.now[0].shift() }
  if (w.busy) { await clear(); w = await look() }
  // Spend. The goal card and the button by the map both name what the goal needs.
  want = await pg.evaluate(() => notch.sim.call('wanted') < 255 ? notch.sim.call('next') : 255)
  if (w.mapbtn && w.mode === 0) {
    // Saving for the goal's upgrade, a person still picks up anything that costs next to nothing.
    // Five things a visit, and past that only what costs next to nothing: after a dry year that's most of the map.
    let n = 0; for (; n < 30; n++) { const saving = n >= 5 || want < 255 && w.price[want] > w.marks && w.price[want] < w.marks * 6, can = w.gate.map((v, i) => i).filter(i => w.gate[i] && w.price[i] <= (i >= C.OLD_WAYS ? w.memory : w.marks * (saving ? .1 : 1)) && !(U[i].key === 'TORRENT' && how !== 'mouse' && how !== 'pad') && !(U[i].key === 'PATIENCE' && (how === 'mouse' || how === 'pad'))); if (!can.length) break; const i = can.reduce((m, i) => score(i, g) / w.price[i] ** .8 > score(m, g) / w.price[m] ** .8 ? i : m); if (!await buy(i)) { note('buy failed: ' + U[i].name); log('state', await pg.evaluate(() => [notch.ui.map.pick, notch.ui.map.moved, document.activeElement?.id, notch.sim.w.book.marks, document.getElementById('buybtn')?.textContent].join(' '))); await shot('fail'); break } if (!seen[i]) { seen[i] = 1; log('bought', U[i].name) } w = await look(); news.look(t, w) }
    if (n && Object.keys(seen).length % 12 === 0) await shot('map')
    if (w.map) { await press2(); w = await look() }
    if (n) await build(w)
  }
  // The card warns when the goal's upgrade is more than half paid for, and people listen. MISTAKE=1 doesn't.
  if (w.dry && (process.env.MISTAKE || !(want < 255 && !w.rank[want] && w.marks > w.price[want] / 2)) && (g === 22 || w.lesson >= Math.max(9, w.memTotal * .8))) { if (how === 'key' || how === 'pad') await press('Menu'); else await hit('#menu'); await real(60); const i = await pg.evaluate(() => [...document.querySelectorAll('.card .btn')].findIndex(b => b.textContent === 'Let the spring go dry')); if (i >= 0) { await hit(`.card .btn:nth-child(${i + 1})`); await real(60); await shot('dry'); await hit('.card .btn.main'); await run(4.6); await real(60); await clear(); for (let q = 0; q < 4; q++) { const z = await look(); news.look(t, z); const can = z.gate.map((v, i) => i).filter(i => i >= C.OLD_WAYS && z.gate[i] && z.price[i] <= z.memory); if (!can.length) break; if (!await buy(can[0])) break } await clear(); const z = await look(); const to = z.task.findIndex((q, i) => i < z.opened && q < EACH); if (to > 0) await travel(to) } else note('no dry button') }
}
async function press2() { if (how === 'key' || how === 'pad') await press('Escape'); else await hit('#mapsheet .x, .sheet .x'); await real(20) }
// ---- The last flood ----
let w = await look()
if (w.task[3] >= EACH) {
  await clear(); await travel(0); await run(10); await tool(0); log('finale'); await shot('before')
  for (let k = 0; k < 12; k++) { w = await look(); if (w.stage > 0) break; if (how === 'mouse' || how === 'touch') await stroke(82 + k % 3 * 2, 29, 82 + k % 3 * 2, 13, 1.2)
    // What the hint says: down, and hold the button.
    else if (how === 'pad') { await hold([0, k % 2 ? -1 : 1], true); await run(2); await hold([0, 0], false) } else { const a = k % 2 ? 'ArrowUp' : 'ArrowDown'; await pg.keyboard.down(a); await pg.keyboard.down('Space'); await run(2); await pg.keyboard.up('Space'); await pg.keyboard.up(a) }
     await run(1.5) }
  let k = 0, st = -1; while ((w = await look()).mode === 1 && k++ < 400) { if (w.stage !== st) { st = w.stage; log('stage', st); await run(6); await shot('stage' + st) } await run(1.5) }
  log('mode', w.mode, 'won', w.won); await run(10); await shot('sea'); for (let i = 0; i < 8; i++) { await run(8); await real(400) } await shot('credits')
  log(await pg.evaluate(() => document.body.innerText.slice(-300).replace(/\n+/g, ' / ')))
}
log('quiet', news.text())
log('done', JSON.stringify({seed: SEED, how, size, engine, minutes: +(t / 60).toFixed(1), won: w.won, upgrades: w.rank.filter(Boolean).length, years: w.year, errors: errors.length, notes: [...notes]}))
writeFileSync(out + '/result.json', JSON.stringify({seed: SEED, news: news.log, how, size, engine, minutes: t / 60, won: w.won, tasks: w.task, errors, notes: [...notes]}))
await browser.close(); server.close(); process.exitCode = (w.won || upR < 4 && w.task[upR] >= upN) && (process.env.FROM === 'last' || news.gaps()[0].mins <= 15) ? 0 : 1
