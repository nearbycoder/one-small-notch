// Saves: everything survives a round trip, nothing in a bad one gets through.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bench, C, suite, game} from './lib.mjs'
import {abi, tasks} from '../docs/play/js/layout.js'
globalThis.matchMedia = () => ({matches: false})
const {pack, unpack, toText, fromText} = await import('../docs/play/js/save.js')
const EACH = tasks.length / 4
const book = o => Buffer.from(new Uint8Array(o.g.buffer, o.w.book.$.base, abi.Book.size).slice())
const used = async () => { const o = await bench({own: {DITCH: 1, NOD: 1, WHEEL: 1, SLOT: 3, FLOW: 4, CREST: 2, TORRENT: 1, GATE: 1}, machines: [[2, 1], [5, 2]]}); o.cut().run(20); o.b.marks = 12345; o.b.memory = 7; o.b.stars[3] = 2; o.g.call('travel', 1); o.run(3); return o }
const refuses = async (bytes, why) => { const o = await game(3); await assert.rejects(() => unpack(o, bytes), why) }
await suite('saves', {
  async 'a save comes back whole'() {
    const o = await used(), bytes = await pack(o.g, 1000), b = book(o), g = await game(99)
    assert.equal(await unpack(g, bytes), 1000)
    const q = {g, w: g.w}; assert.equal(g.w.book.marks, 12345); assert.equal(g.w.book.rank[C.FLOW], 4); assert.equal(g.w.book.reach, 1); assert.equal(g.w.book.stars[3], 2)
    const diff = [...book(q)].filter((v, i) => v !== b[i]).length; assert.ok(diff < 40, diff + ' bytes of the book changed')
    for (const k of ['ground', 'green']) { let worst = 0; for (let i = 0; i < 26624; i++) worst = Math.max(worst, Math.abs(g.w.land[k][i] - o.w.land[k][i])); assert.ok(worst < .02, k + ' moved ' + worst) }
    return (bytes.length / 1024 | 0) + ' KB'
  },
  async 'a save survives as text, with line breaks'() {
    const o = await used(), bytes = await pack(o.g), t = toText(bytes).replace(/(.{76})/g, '$1\n'), g = await game(1)
    await unpack(g, fromText(t)); assert.equal(g.w.book.marks, 12345)
  },
  async 'play goes on after loading'() {
    const o = await used(), g = await game(1); await unpack(g, await pack(o.g)); const f = g.w.book.floods
    for (let i = 0; i < 60 * 30 && g.w.springs[0].state !== 1; i++) g.step(0, false, 64, 60)
    const y = g.call('crest', 0, 64); for (let p = 0; p < 2; p++) for (let i = 0; i <= 12; i++) g.step(0, true, 64, y - 8 + i * 1.3)
    for (let i = 0; i < 600; i++) g.step(0, false, 64, 60)
    assert.ok(g.w.book.floods > f, 'no flood after loading')
  },
  async 'a save from the first release, stuck saving for Siphons, opens and moves on'() {
    const g = await game(1), b = g.w.book; await unpack(g, readFileSync(new URL('./old/cistern-city-0e7e193.bin', import.meta.url)).slice())
    assert.equal(Array.from(b.task).join(), '9,9,2,0'); assert.equal(b.reach, 2); assert.equal(b.year, 5); assert.equal(b.rank[C.SIPHON], 0); assert.ok(b.marks > 12e6)
    assert.equal(g.call('wanted'), C.SIPHON); assert.ok(g.call('price', C.SIPHON) < b.marks, 'Siphons still out of reach'); assert.equal(g.call('buy', C.SIPHON), 1)
    b.marks = b.year_marks = 1e9; assert.equal(g.call('dry', 0), 1); assert.equal(b.rank[C.SIPHON], 1, 'the pipes washed away'); assert.equal(b.rank[C.PIPE], 0); assert.equal(b.rank[C.EDGE] > 1, false); assert.equal(b.marks, 1e7)
    const f = b.floods; for (let i = 0; i < 60 * 40 && g.w.springs[0].state !== 1; i++) g.step(0, false, 64, 60)
    const x = g.w.land.pools[g.w.springs[0].pool].x, y = g.call('crest', 0, x); for (let p = 0; p < 2; p++) for (let i = 0; i <= 12; i++) g.step(0, true, x, y - 8 + i * 1.3)
    for (let i = 0; i < 600; i++) g.step(0, false, 64, 60); assert.ok(b.floods > f, 'no flood after loading')
  },
  async 'junk, cut-off and altered saves are refused'() {
    const bytes = await pack((await used()).g)
    await refuses(new Uint8Array(100), /isn't a One Small Notch save/); await refuses(new Uint8Array(3), /isn't/)
    await refuses(bytes.slice(0, bytes.length - 50), /damaged/)
    for (const at of [9, 200, bytes.length - 1]) { const bad = bytes.slice(); bad[at] ^= 16; await refuses(bad, /damaged/) }
    assert.throws(() => fromText('not a save, é!'), /isn't/)
  },
  async 'a save edited to nonsense is brought back in range'() {
    const o = await used(); o.g.call('stow'); const b = o.b
    b.marks = NaN; b.memory = -5; b.life_marks = Infinity; b.rank.fill(99); b.opened = 77; b.reach = 9; b.weather = 60; b.barrow = NaN; b.stars.fill(9); b.task.fill(50); b.rigs.fill(200); o.b.plants[0].x = 9e9; o.b.plants[0].kind = 1
    o.w.stow_ground[500] = NaN
    // Packing stows again, so write the book straight into a fresh world.
    const g = await game(2); new Uint8Array(g.buffer, g.w.book.$.base, abi.Book.size).set(book(o)); g.wake(); const q = g.w.book
    assert.equal(q.marks, 0); assert.equal(q.memory, 0); assert.ok(q.opened <= 4 && q.reach < 4 && q.weather <= 5); assert.ok(Number.isFinite(q.barrow))
    assert.ok(!(q.rank[C.TORRENT] && q.rank[C.PATIENCE]), 'both oaths'); assert.ok(Math.max(...q.rigs) <= 4 && Math.max(...q.stars) <= 3 && Math.max(...q.task) <= EACH)
    for (let i = 0; i < 1200; i++) g.step(0, i % 100 < 20, 64, 40); assert.ok(Number.isFinite(q.marks))
  },
  async 'time away pays once, by the hour, and stops at the cap'() {
    const o = await used(); o.b.pace.fill(10); const at = s => o.g.call('away', s)
    if (typeof o.g.e.game_away !== 'function') { const v = []; for (const s of [3600, 4 * 3600, 400 * 3600, -50, NaN]) { const m = o.b.marks; o.g.call('return', s); v.push(o.b.marks - m) } assert.ok(v[0] > 0 && v[1] > v[0] * 3.5); assert.equal(v[2], v[1]); assert.equal(v[3], 0); assert.equal(v[4], 0); return v.slice(0, 3).map(x => x.toFixed(0)).join(' ') }
    assert.ok(at(3600) > 0)
  },
  async 'more hours count with the Night Shift'() {
    const f = async own => { const o = await bench({own: {NOD: 1, ...own}}); o.b.pace.fill(10); const m = o.b.marks; o.g.call('return', 1e6); return o.b.marks - m }
    assert.ok(await f({NIGHT: 1}) > 2.9 * await f({}))
  },
})
