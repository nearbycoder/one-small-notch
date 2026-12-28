// The parts of the story that rules decide: the way in to the last flood, the
// flood itself, what stays after it, and the valleys that open afterwards.
import assert from 'node:assert/strict'
import {bench, C, suite, notch, game} from './lib.mjs'
import {tasks} from '../docs/play/js/layout.js'
import {trials} from '../docs/play/js/trials.js'
globalThis.matchMedia = () => ({matches: false})
const {pack, unpack} = await import('../docs/play/js/save.js')
const EACH = tasks.length / 4
const ready = async (own = {}) => { const o = await bench({own}); o.b.task.fill(EACH); return o }
const last = async own => { const o = await ready(own); assert.equal(o.g.call('last'), 1); let k = 0; for (let i = 0; i <= 200; i++) o.g.step(0, true, 64, 8 + 20 * (i % 25) / 24); while (o.w.mode === 1 && k++ < 600) o.run(1); return Object.assign(o, {took: k}) }
await suite('story', {
  async 'the last flood waits for the last task'() { const o = await bench(); assert.equal(o.g.call('last'), 0); o.b.task.fill(EACH); o.b.task[3] = EACH - 1; assert.equal(o.g.call('last'), 0) },
  async 'a bare spade can finish it'() { const o = await last(); assert.equal(o.w.mode, 2); assert.equal(o.b.won, 1); return o.took + ' s' },
  async 'so can both oaths'() { const t = []; for (const k of ['TORRENT', 'PATIENCE']) { const o = await last({[k]: 1, CREST: 4, FLOW: 6}); assert.equal(o.w.mode, 2, k); t.push(o.took) } return t.join(' s, ') + ' s' },
  async 'every reach is left wet and green'() { const o = await last(); o.g.call('after'); for (let r = 0; r < 4; r++) { if (r) o.g.call('travel', r); let n = 0, g = 0; for (let i = 0; i < 26624; i++) if (o.w.land.kind[i] === C.CLAY) { if (o.w.land.green[i] > .5) g++; n++ } assert.ok(g / n > .9, `reach ${r} is ${(g / n * 100).toFixed(0)}% green`) } },
  async 'the valley can be played and saved after the credits'() {
    const o = await last(); o.g.call('after'); assert.equal(o.w.mode, 0); const g = await game(1); await unpack(g, await pack(o.g)); assert.equal(g.w.book.won, 1); assert.equal(g.call('last'), 0)
    for (let r = 0; r < 4; r++) if (r !== g.w.book.reach) assert.equal(g.call('travel', r), 1); for (let i = 0; i < 600; i++) g.step(0, false, 64, 60)
  },
  async 'valleys stay shut until it is won'() { const o = await bench(); assert.equal(o.g.call('valley', 4100, 0, 5), 0) },
  async 'a trial lends the same tools to everybody'() {
    const run = async own => { const o = await bench({own}); o.b.won = 1; o.b.barrow = 77; o.g.call('valley', trials[0].seed, 0, trials[0].par); assert.equal(o.b.barrow, 0); notch(o.g, 0, o.w.land.pools[0].x, 1); o.run(40); const n = [o.w.last.basins, o.w.flood.basins, o.w.stats.rate]; o.g.call('leave_valley'); assert.equal(o.b.barrow, 77); assert.equal(o.w.mode, 0); return n }
    assert.deepEqual(await run({}), await run({FLOW: 6, CREST: 4, TORRENT: 1, EDGE: 5, LOOSE: 4}))
  },
  async 'stars only go up'() {
    const o = await bench(); o.b.won = 1; o.g.call('valley', trials[0].seed, 0, 4)
    for (const [n, s, kept] of [[1, 0, 0], [4, 2, 2], [2, 1, 2], [5, 3, 3]]) { o.w.last.basins = n; assert.equal(o.g.call('judge'), s); assert.equal(o.b.stars[0], kept) }
  },
  async 'a task that needs an upgrade points to it'() {
    let n = 0
    for (let k = 0; k < tasks.length; k++) {
      const o = await bench(), r = Math.floor(k / EACH); o.b.life_marks = 1e12; o.b.opened = r + 1; if (r) o.g.call('travel', r); o.b.task[r] = k % EACH; const want = o.g.call('wanted'); if (want === 255) continue
      n++; let steps = 0; while (o.g.call('wanted') < 255) { const next = o.g.call('next'); assert.ok(next < 255 && o.g.call('gate', next) === 0, `task ${k} leads nowhere`); o.b.rank[next]++; assert.ok(++steps < 8, `task ${k} goes round in circles`) }
      assert.ok(o.b.rank[want] > 0)
    }
    assert.equal(n, 9); return n + ' of them'
  },
  async 'rich silt is enough to lay silt down'() {
    const o = await bench({own: {RICH: 1, LOOSE: 1}}); o.b.opened = 2; o.g.call('travel', 1); o.b.task[1] = 6; let f = 0
    while (o.b.task[1] === 6 && f < 12) { notch(o.g, 0, o.w.land.pools[0].x, 1); o.run(120); f++ }
    assert.equal(o.b.task[1], 7); return f + ' floods'
  },
})
