// A player made of rules of thumb. It only uses calls the page itself makes,
// it waits like a person waits, and it plays the shipping wasm at 60 steps a
// second from the first notch to the last flood.
import {game, C, abi} from './host.mjs'
import {upgrades as U, tasks as NEED} from '../docs/play/js/layout.js'
import {News} from './news.mjs'
export {U}
const rng = seed => () => { seed = seed * 1664525 + 1013904223 >>> 0; return seed / 2 ** 32 }
const TASKS = NEED.length / 4
// What each task counts, by its place in the list: see src/tasks.blood.
const GOAL = [1, 2, 3, 5, 20, 7, 4, 21, 6, 11, 14, 8, 22, 15, 12, 16, 7, 6, 3, 10, 23, 15, 8, 24, 10, 9, 6, 11, 13, 25, 15, 26, 8, 7, 9, 27]
export const STYLES = {
  torrent: {love: [0, 1, 2, 4], oath: 'TORRENT', react: 1.5, think: 4, dryAt: 9},
  patience: {love: [3, 1, 5, 6], oath: 'PATIENCE', react: 5, think: 5, dryAt: 9},
  tinker: {love: [4, 5, 1, 7], oath: 'TORRENT', react: 2.5, think: 5, dryAt: 14},
  thrifty: {love: [], oath: null, react: 3, think: 3, dryAt: 60},
  clumsy: {love: [], oath: 'PATIENCE', react: 9, think: 9, dryAt: 24, clumsy: true},
}
export class Bot {
  constructor(sim, style, seed = 5) {
    this.g = sim; this.s = STYLES[style]; this.name = style; this.r = rng(seed); this.t = 0; this.idle = 0
    this.log = []; this.news = new News(U.map(u => u.name)); this.arms = {}; this.owned = []; this.spots = {}; this.menu = 0; this.lastTask = -1; this.flowed = new Float32Array(160)
  }
  get w() { return this.g.w }
  get b() { return this.g.w.book }
  note(what, x = '') { const l = {t: this.t, what, x, marks: this.b.marks}; this.log.push(l); this.news.look(this.t, this.b); this.tell?.(l) }
  run(sec) { for (let i = Math.round(sec * 60); i > 0; i--) { this.g.step(0, 0, 64, 60); this.t += 1 / 60; if (i % 12 === 0) this.watch() } }
  watch() {
    const w = this.w, b = this.b, r = b.reach
    for (let i = 0; i < w.land.lip_count; i++) this.flowed[r * 40 + i] += w.land.lips[i].flow
    // Gates are let go when the basin behind them is nearly full.
    if (!b.rank[C.TRIP] || this.s.clumsy) for (let i = 0; i < w.land.lip_count; i++) if (w.rigs[i].kind === 2) { const p = w.land.pools[w.land.lips[i].a]; if (w.rigs[i].shut && p.held > p.brim * .85 && this.r() < .12) this.g.call('tap', i); else if (!w.rigs[i].shut && p.held < p.brim * .4 && w.rigs[i].timer > 4 && this.r() < .06) this.g.call('tap', i) }
  }
  task() { const r = this.b.reach; return this.b.task[r] < TASKS && this.w.mode === 0 ? r * TASKS + this.b.task[r] : -1 }
  /** Pick a place on the dam: mostly what paid best before, sometimes somewhere new. */
  pick(s) {
    const key = this.b.reach + ':' + s, a = this.arms[key] ??= []
    const p = this.w.land.pools[this.w.springs[s].pool], g = GOAL[this.task()]
    const tried = a.filter(q => q.n), wide = this.s.clumsy ? .55 : .22
    if (tried.length < 4 || this.r() < wide) { const x = p.x + (this.r() - .5) * p.rx * 1.5, q = {x, n: 0, v: 0, big: this.r() < (this.s.clumsy ? .7 : .35) ? 2 : 1}; a.push(q); return q }
    if (g === 3 || g === 4 || g === 6 || g === 27) return tried.reduce((m, q) => (q.far || 0) > (m.far || 0) ? q : m)
    return tried.reduce((m, q) => q.v / q.n > m.v / m.n ? q : m)
  }
  /** One stroke across the dam, at the pace of a hand. */
  cut(s, arm) {
    const y = this.g.call('crest', s, arm.x); if (y < 0) return
    for (let p = 0; p < arm.big; p++) for (let i = 0; i <= 24; i++) { this.g.step(0, 1, arm.x + (this.s.clumsy ? (this.r() - .5) * 2 : 0), y - 8 + 16 * i / 24); this.t += 1 / 60 }
    this.g.step(0, 0, arm.x, y); this.t += 1 / 60
  }
  score(i) {
    const u = U[i], cost = this.g.call('price', i), love = this.s.love.indexOf(u.branch), t = GOAL[this.task()]
    if (this.s.clumsy) return this.r() * 3
    let v = 1 / (cost ** .8)
    if (love >= 0) v *= 5 - love * .7
    // Read the task card.
    if (this.g.call('wanted') < 255 && this.g.call('next') === i) v *= 60
    else if (t === 5 && u.key === 'WHEEL' || t === 20 && u.key === 'DITCH' || t === 21 && u.key === 'BARROW' || t === 23 && u.key === 'SIPHON' || t === 14 && (u.key === 'GATE' || u.key === 'SLOT') || t === 12 && u.key === 'BUCKET' || t === 13 && u.key === 'PODS' || t === 10 && (u.key === 'SIPHON' || u.key === 'PIPE')) v *= 60
    if (['SLOT', 'NOD', 'FLOW', 'CREST'].includes(u.key)) v *= 2
    return v
  }
  shop() {
    const g = this.g, b = this.b; let n = 0
    for (;;) {
      const open = []
      for (let i = 0; i < C.UPGRADES; i++) {
        if (g.call('gate', i) !== 0 || g.call('seen', i) !== 2) continue
        const k = U[i].key; if ((k === 'TORRENT' || k === 'PATIENCE') && k !== this.s.oath) continue
        open.push(i)
      }
      const can = open.filter(i => g.call('price', i) <= (i >= C.OLD_WAYS ? b.memory : b.marks)); if (!can.length) break
      const best = can.reduce((m, i) => this.score(i) > this.score(m) ? i : m)
      // Save up when something much better is nearly in reach.
      const want = open.filter(i => i < C.OLD_WAYS).reduce((m, i) => m < 0 || this.score(i) > this.score(m) ? i : m, -1)
      if (!this.s.clumsy && best < C.OLD_WAYS && want >= 0 && want !== best && this.score(want) > this.score(best) * 3 && g.call('price', want) < b.marks * 2.2 && g.call('price', best) > b.marks * .25) break
      if (g.call('buy', best) !== 1) throw new Error('could not buy ' + U[best].name)
      if (!this.owned.includes(best)) { this.owned.push(best); this.note('buy', U[best].name) }
      n++; this.menu += this.s.think; if (this.s.clumsy && n > 3) break
    }
    if (n) this.machines()
    return n
  }
  machines() {
    const w = this.w, b = this.b, g = this.g, r = b.reach, t = GOAL[this.task()]
    const used = () => { let n = 0; for (let i = 0; i < w.land.lip_count; i++) if (w.rigs[i].kind) n++; return n }
    const kinds = [t === 14 && b.rank[C.GATE] && 2, t === 12 && b.rank[C.BUCKET] && 3, t === 5 && b.rank[C.WHEEL] && 1].filter(Boolean)
    const lips = Array.from({length: w.land.lip_count}, (_, i) => i).sort((p, q) => this.flowed[r * 40 + q] - this.flowed[r * 40 + p])
    const mix = [1, 3, 1, 4, 3, 2, 3, 1].filter(k => b.rank[[0, C.WHEEL, C.GATE, C.BUCKET, C.BEAVER][k]])
    if (!mix.length) return
    let n = 0
    for (const i of lips) {
      if (used() >= w.stats.slots) break
      if (w.rigs[i].kind || this.s.clumsy && this.r() < .4) continue
      const k = kinds.length && n < 3 ? kinds[0] : mix[(used() + r) % mix.length]
      if (g.call('place', i, k)) { n++; this.menu += 2 }
    }
    // Nothing free but the task needs a machine: swap some.
    if (kinds.length) { let have = 0; for (const i of lips) if (w.rigs[i].kind === kinds[0]) have++; for (const i of lips) { if (have >= 2) break; if (w.rigs[i].kind && w.rigs[i].kind !== kinds[0]) { g.call('place', i, kinds[0]); have++; this.menu += 2 } } }
  }
  /** Jobs done by hand on dry clay: a channel with the spade, a bank with the barrow. */
  handwork() {
    const t = GOAL[this.task()], w = this.w, g = this.g; if (t !== 20 && t !== 21) return
    const tool = t - 20; if (!this.b.rank[tool ? C.BARROW : C.DITCH] || tool && this.b.barrow < 8) return
    const p = w.land.pools[1 + (this.r() * Math.min(8, w.land.pool_count - 1) | 0)]; if (p.shape === 3) return
    for (let i = 0; i < 100; i++) { g.step(tool, 1, p.x + (i % 50 / 50 - .5) * p.rx, p.y); this.t += 1 / 60 } g.step(0, 0, p.x, p.y)
  }
  /** Play one flood: wait for water, cut, watch, shop. */
  turn() {
    const w = this.w, b = this.b, g = this.g, s0 = this.t
    const t = this.task(); if (t !== this.lastTask) { this.lastTask = t; this.machines() }
    const springs = [0, 1, 2, 3].filter(i => w.springs[i].pool < 255)
    let wait = 0; while (w.springs[0].state !== 1 && wait < 60) { this.run(.5); wait += .5 }
    if (wait >= 60) this.leaks = (this.leaks || 0) + 1, this.note('LEAK', 'spring stuck in state ' + w.springs[0].state)
    if (GOAL[t] === 15 || this.r() < .5) while (springs.some(i => w.springs[i].state !== 1) && wait < 70) { this.run(.5); wait += .5 }
    this.run(this.s.react * (.5 + this.r())); this.handwork()
    const cuts = []
    const order = springs.length > 1 && (GOAL[t] === 11 || GOAL[t] === 15 || this.r() < .6) ? springs.slice(1).concat(0) : [0]
    for (const s of order) if (w.springs[s].state === 1) { const a = this.pick(s); cuts.push([s, a]); this.cut(s, a); this.run(.35) }
    let k = 0; while (!w.flood.on && k < 12) { this.run(.25); k++ ; if (k === 8) for (const [s, a] of cuts) if (w.springs[s].state === 1) this.cut(s, a) }
    k = 0; while (w.flood.on && k < 100) { this.run(.5); k += .5; if (k > 14 && !this.s.clumsy && b.rank[C.NOD]) break }
    const f = w.flood.on ? w.flood : w.last
    for (const [, a] of cuts) { a.n++; a.v += f.pay; a.far = Math.max(a.far || 0, f.basins + f.far * 3) }
    // Pay grows, so old results fade.
    for (const q of Object.values(this.arms).flat()) { q.v *= .93; q.n *= .97 }
    if (b.rank[C.VALVE] && w.valve <= 0) g.call('valve')
    this.shop()
  }
  /** Decide where to be. */
  roam() {
    const b = this.b, g = this.g
    if (this.task() < 0) for (let r = b.opened - 1; r >= 0; r--) if (b.task[r] < TASKS) { g.call('travel', r); this.note('travel', r); this.lastTask = -1; this.machines(); return }
    if (g.call('can_dry') && b.task[3] < TASKS) {
      const want = GOAL[this.task()] === 22 ? 0 : Math.max(this.s.dryAt, b.memory_total * .8)
      if (g.call('lesson') >= want) { const l = g.call('lesson'); g.call('dry', 0); this.note('dry', l); this.shop(); this.menu += 25; for (let r = b.opened - 1; r > 0; r--) if (b.task[r] < TASKS) { g.call('travel', r); break } this.lastTask = -1 }
    }
  }
  play(limit = 6 * 3600) {
    let was = Array.from(this.b.task).join()
    while (this.t < limit) {
      this.turn(); this.roam()
      const now = Array.from(this.b.task).join(); if (now !== was) { was = now; this.note('task', now + ' best flood ' + this.b.best_pay.toFixed(0) + ' chain ' + this.b.best_links); this.stuck = this.t }
      if (this.b.task[3] >= TASKS) break
      if (this.t - (this.stuck || 0) > 3600) { this.note('stuck', 'task ' + this.task()); break }
    }
    return this.b.task[3] >= TASKS
  }
  finale() {
    const g = this.g, w = this.w; if (this.b.reach) g.call('travel', 0); if (!g.call('last')) return false
    this.note('finale'); for (let i = 0; i <= 200; i++) { g.step(0, 1, 64, 8 + 20 * (i % 25) / 24); this.t += 1 / 60 }
    let k = 0; while (w.mode === 1 && k++ < 600) this.run(1)
    this.note(w.mode === 2 ? 'the end' : 'finale stuck at ' + w.stage); return w.mode === 2
  }
}
/** The player of hands.mjs without the browser: one stroke a flood, waits for the water to stop, buys what's cheap,
 *  sets machines down where there's room and doesn't tune anything. Most people are nearer to this than to the others. */
export class Middling extends Bot {
  constructor(sim, style, seed) { super(sim, 'thrifty', seed); this.name = style; this.oath = style === 'middling-patience' ? 'PATIENCE' : 'TORRENT' }
  stroke(x, y0, y1) { for (let i = 0; i <= 36; i++) { this.g.step(0, 1, x, y0 + (y1 - y0) * i / 36); this.t += 1 / 60 } this.g.step(0, 0, x, y1); this.t += 1 / 60 }
  goal() { return GOAL[this.task()] }
  turn() {
    const w = this.w, b = this.b, g = this.goal(), all = () => [0, 1, 2, 3].filter(i => w.springs[i].pool < 24)
    let k = 0; while (w.springs[0].state !== 1 && k++ < 80) this.run(.75)
    if (g === 15 || this.r() < .4) { k = 0; while (all().some(i => w.springs[i].state !== 1) && k++ < 60) this.run(.75) }
    this.run(1 + this.r() * 2); this.handwork(); let now = null
    for (const s of all().reverse()) {
      if (w.springs[s].state !== 1 && s) continue
      const p = w.land.pools[w.springs[s].pool], a = this.spots[b.reach + ':' + s] ??= [], best = a.length > 3 && this.r() > .25 ? a.reduce((m, q) => q.v > m.v ? q : m).x : (this.r() - .5) * 1.2, x = p.x + best * p.rx, y = this.g.call('crest', s, x); if (y < 0) continue
      this.stroke(x, y - 6.5, y + 6.5); if (w.springs[s].state === 1 && w.springs[s].dug < 3) this.stroke(x, y - 7, y + 7); if (!s) now = [a, best]
    }
    k = 0; do this.run(1); while (w.flood.on && k++ < 45)
    if (now) { now[0].push({x: now[1], v: w.last.pay}); if (now[0].length > 8) now[0].shift() }
    this.shop()
  }
  open() { const g = this.g; return Array.from({length: C.UPGRADES}, (_, i) => i).filter(i => g.call('gate', i) === 0 && g.call('seen', i) === 2 && !(/^(TORRENT|PATIENCE)$/.test(U[i].key) && U[i].key !== this.oath)) }
  take(i) { if (this.g.call('buy', i) !== 1) throw new Error('could not buy ' + U[i].name); this.menu += 4; if (!this.owned.includes(i)) { this.owned.push(i); this.note('buy', U[i].name) } }
  shop() {
    const g = this.g, b = this.b, t = this.goal(), want = g.call('wanted') < 255 ? g.call('next') : 255, cost = i => g.call('price', i)
    const score = i => (i === want || {5: 'WHEEL', 14: 'GATE', 12: 'BUCKET', 13: 'PODS', 10: 'SIPHON', 23: 'SIPHON', 20: 'DITCH', 21: 'BARROW'}[t] === U[i].key ? 40 : /SLOT|FLOW|CREST|NOD|REMEMBER/.test(U[i].key) ? 3 : 1) / cost(i) ** .8
    let n = 0; for (; n < 30; n++) { const saving = n >= 5 || want < 255 && cost(want) > b.marks && cost(want) < b.marks * 6, can = this.open().filter(i => cost(i) <= (i >= C.OLD_WAYS ? b.memory : b.marks * (saving ? .1 : 1))); if (!can.length) break; this.take(can.reduce((m, i) => score(i) > score(m) ? i : m)) }
    if (n) this.machines(); return n
  }
  machines() {
    const w = this.w, b = this.b, k0 = {14: 2, 12: 3, 5: 1}[this.goal()], have = k => b.rank[[0, C.WHEEL, C.GATE, C.BUCKET, C.BEAVER][k]], can = [1, 3, 2, 4].filter(have); if (!can.length) return
    const lips = Array.from({length: w.land.lip_count}, (_, i) => i), mine = lips.filter(i => w.rigs[i].kind).length; let free = Math.min(3, w.stats.slots - mine)
    if (free <= 0) { if (!k0 || k0 === 1 || lips.filter(i => w.rigs[i].kind === k0).length >= 2) return; free = -1 }
    for (const i of lips.filter(i => (free < 0 ? w.rigs[i].kind && w.rigs[i].kind !== k0 : !w.rigs[i].kind) && w.land.lips[i].y < 120).sort((p, q) => w.land.lips[p].y - w.land.lips[q].y).slice(0, Math.abs(free))) { this.g.call('place', i, k0 && have(k0) ? k0 : can[(i + mine) % can.length]); this.menu += 2 }
  }
  roam() {
    const b = this.b, g = this.g, go = () => { const r = Array.from(b.task).findIndex((q, i) => i < b.opened && q < TASKS); if (r >= 0 && r !== b.reach) { g.call('travel', r); this.note('travel', r); this.machines() } }
    if (this.task() < 0) return go()
    // The card says so when the goal's upgrade is more than half paid for.
    const want = g.call('wanted') < 255 ? g.call('next') : 255; if (want < 255 && b.marks > g.call('price', want) / 2) return
    if (g.call('can_dry') && (this.goal() === 22 || g.call('lesson') >= Math.max(9, b.memory_total * .8))) { const l = g.call('lesson'); g.call('dry', 0); this.note('dry', l); this.menu += 25; for (let q = 0; q < 4; q++) { const c = this.open().filter(i => i >= C.OLD_WAYS && g.call('price', i) <= b.memory); if (!c.length) break; this.take(c[0]) } go() }
  }
}
export async function campaign(style, seed = 5, limit, tell) { const b = new (style.startsWith('middling') ? Middling : Bot)(await game(seed), style, seed); b.tell = tell; const done = b.play(limit); const ended = done && b.finale(); return {bot: b, done, ended} }
