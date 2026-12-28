// Every upgrade: can be bought through the game's own till, and then does what
// its card says. Each check runs the same valley with and without it.
//   node tests/upgrades.mjs [part/parts]
import assert from 'node:assert/strict'
import {bench, suite, C, notch} from './lib.mjs'
import {upgrades as U} from '../docs/play/js/layout.js'

const pay = o => o.b.life_marks
/** One flood, watched for a while. */
const flood = (secs = 22, dx = 0, passes = 1) => async s => { const o = await bench(s); o.cut(dx, 0, passes).run(secs); return o }
const more = (f, by = 1.05) => (a, b) => { const x = f(a), y = f(b); assert.ok(y > x * by, `${x.toFixed(3)} without, ${y.toFixed(3)} with`); return `${short(x)} -> ${short(y)}` }
const less = (f, by = .95) => (a, b) => { const x = f(a), y = f(b); assert.ok(y < x * by, `${x.toFixed(3)} without, ${y.toFixed(3)} with`); return `${short(x)} -> ${short(y)}` }
const some = f => (a, b) => { assert.ok(!f(a) && f(b) > 0, `${f(a)} without, ${f(b)} with`); return `0 -> ${short(f(b))}` }
const short = v => Math.abs(v) >= 1000 ? v.toExponential(1) : +v.toFixed(2)
const stat = k => o => o.w.stats[k], count = k => o => o.n[k] || 0
const still = s => bench(s)
const row = [[2, 1], [3, 1], [4, 1], [5, 1], [7, 1], [8, 1]], gates = row.map(([i]) => [i, 2]), tubs = row.map(([i]) => [i, 3]), T = {SLOT: 7, WHEEL: 1, GATE: 1, BUCKET: 1, BEAVER: 1}
const fill = secs => async s => { const o = await bench(s); for (let i = 0; i < 26624; i++) if (o.w.land.kind[i] === C.CLAY || o.w.land.kind[i] === C.STONE) { const p = o.w.land.pools[o.w.land.pool[i]]; o.w.land.water[i] = Math.max(0, p.level - .03 - o.w.land.ground[i]); o.w.land.moist[i] = s.dry && !o.w.land.water[i] ? 0 : 1 } o.run(secs); return o }
const refill = async s => { const o = await bench(s); o.cut().run(3); let t = 0; while (o.w.springs[0].state !== 1 && t++ < 120) o.run(.25); o.time = o.t; return o }

// key: [what else is owned, how it's played, what must differ]
const PROOF = {
  EDGE: [{}, async s => { const o = await bench(s), y = o.g.call('crest', 0, 70); o.run(.2, true, 70, y); o.moved = o.b.totals[0]; return o }, more(o => o.moved, 1.1)],
  DITCH: [{}, async s => { const o = await bench(s); o.run(1, true, 60, 82); return o }, some(o => o.b.totals[0])],
  BARROW: [{DITCH: 1}, async s => { const o = await bench(s); o.b.barrow = 60; o.run(1, true, 60, 90, 1); o.up = o.sum('kind'); return o }, more(o => o.w.land.kind.reduce((n, k) => n + (k === C.BERM), 0) + 1, 3)],
  THRIFT: [{}, flood(12), more(pay, 1.08)],
  SEAM: [{}, async s => { const o = await bench(s); notch(o.g, 0, o.w.springs[0].seam); o.run(14); return o }, more(pay, 1.15)],
  ECHO: [{}, async s => { const o = await bench(s); o.cut().run(3.2); o.low = Math.min(...Array.from({length: 26624}, (_, i) => o.w.land.dam[i] === 1 ? o.w.land.ground[i] - o.w.land.first[i] : 0)); o.vol = 0; for (let i = 0; i < 26624; i++) if (o.w.land.dam[i] === 1) o.vol += o.w.land.first[i] - o.w.land.ground[i]; return o }, more(o => o.vol, 1.03)],
  TAMP: [{BARROW: 1, DITCH: 1}, still, (a, b) => less(o => o.w.nature.berm_wear)(a, b)],
  TWIN: [{}, async s => { const o = await bench(s); o.cut(.45).run(2); const p = o.w.land.pools[0]; o.far = 0; for (let i = 0; i < 26624; i++) if (o.w.land.dam[i] === 1 && Math.abs(i % 128 - (p.x - p.rx * .45)) < 3) o.far += o.w.land.first[i] - o.w.land.ground[i]; return o }, more(o => o.far + .1, 5)],
  UNDERCUT: [{TORRENT: 1}, async s => { const o = await bench(s); o.cut().run(3); o.vol = 0; for (let i = 0; i < 26624; i++) if (o.w.land.dam[i] === 1) o.vol += o.w.land.first[i] - o.w.land.ground[i]; return o }, more(o => o.vol, 1.15)],
  MENDER: [{}, still, less(stat('mend'), .6)],
  THUMB: [{}, async s => { const o = await bench(s); let k = 0; o.cut(); while (!o.w.flood.on && k++ < 200) o.run(.05); o.first = o.w.flood.links; return o }, more(o => o.first + .1, 4)],
  FLOW: [{}, refill, less(o => o.time)],
  CREST: [{}, still, more(o => o.w.springs[0].full, 1.08)],
  COLD: [{}, flood(13), more(o => o.w.damp)],
  RUNON: [{}, flood(12), more(o => o.sum('water'))],
  JET: [{TORRENT: 1}, async s => { const o = await bench(s); o.cut(); o.top = 0; for (let i = 0; i < 40; i++) { o.run(.1); for (let j = 0; j < 26624; j++) if (o.w.land.dam[j] === 1) o.top = Math.max(o.top, o.w.land.speed[j] * Math.min(1, o.w.land.water[j] * 4)) } return o }, more(o => o.top)],
  OVER: [{PATIENCE: 1}, async s => { const o = await bench(s); o.run(20); return o }, more(o => o.w.springs[0].held, 1.1)],
  KING: [{TORRENT: 1}, async s => { const o = await bench(s); o.w.springs[0].count = 3; o.run(8); return o }, more(o => o.w.springs[0].held, 1.1)],
  RAIN: [{}, async s => { const o = await bench(s); o.run(60); return o }, some(count('RAIN'))],
  VALVE: [{}, async s => { const o = await bench(s); o.cut().run(3); let k = 0; while (o.w.springs[0].state !== 0 && k++ < 80) o.run(.25); o.g.call('valve'); o.run(2); return o }, more(o => o.w.springs[0].held, 1.2)],
  CELLAR: [{}, refill, less(o => o.time)],
  LOOSE: [{}, still, more(stat('earth'))],
  WHITE: [{}, flood(20), more(pay)],
  CARVE: [{}, still, more(o => o.w.nature.clay_wear, 2)],
  HEAD: [{...T}, s => flood(22)({...s, machines: row}), more(pay)],
  BREAK: [{TORRENT: 1, CREST: 3}, flood(18, 0, 2), some(count('BREAK'))],
  BOULDER: [{TORRENT: 1}, async s => { const o = await bench(s); o.cut().run(2); o.rocks = o.w.floats.filter(f => f.kind === C.STONEBALL).length; return o }, some(o => o.rocks)],
  TORRENT: [{...T}, s => flood(22)({...s, machines: tubs.slice(0, 3).concat(row.slice(3))}), more(stat('works'), 2)],
  FRESHET: [{TORRENT: 1, LOOSE: 3}, async s => { const o = await bench(s); o.cut(); let k = 0; while (!o.w.flood.on && k++ < 60) o.run(.1); o.run(4.15); return o }, more(o => o.w.springs[0].held, 1.1)],
  BORE: [{TORRENT: 1}, flood(7), more(o => o.w.flood.far, 1.03)],
  THUNDER: [{...T, TORRENT: 1, CREST: 2}, s => flood(25)({...s, machines: tubs.slice(0, 3).concat(row.slice(3))}), some(count('STORM'))],
  ROOTS: [{}, flood(18), more(pay)],
  RENT: [{}, async s => { const o = await bench({...s, green: .9}); o.run(6); return o }, more(o => pay(o) + .1, 2)],
  STILL: [{}, fill(12), more(o => pay(o) + .1, 1.3)],
  MULCH: [{}, async s => { const o = await bench({...s, green: .8}); o.run(12); return o }, more(o => o.sum('moist'))],
  SEEP: [{PATIENCE: 1}, flood(25), more(o => o.sum('moist'), 1.02)],
  BANKS: [{PATIENCE: 1, SEEP: 1}, async s => { const o = await bench({...s, green: .95}); const h = o.sum('ground'); o.run(5); o.rise = o.sum('ground') - h; return o }, more(o => Math.max(0, o.rise) + 1, 5)],
  PATIENCE: [{RENT: 2, STILL: 2}, flood(22), more(pay, 1.8)],
  LILY: [{PATIENCE: 1, STILL: 2}, fill(38), more(pay, 1.05)],
  MIST: [{PATIENCE: 1}, s => fill(8)({...s, dry: true}), more(o => o.sum('moist'), 1.02)],
  CREEP: [{PATIENCE: 1}, async s => { const o = await bench(s); for (let y = 70; y < 120; y++) for (let x = 40; x < 60; x++) o.w.land.green[y * 128 + x] = 1; o.run(8); return o }, more(o => o.sum('green'), 1.03)],
  WHEEL: [{}, async s => { const o = await bench(s); o.took = o.g.call('place', 2, 1) + o.g.call('place', 3, 1); return o }, more(o => o.w.stats.slots + .1)],
  SLOT: [{WHEEL: 1}, still, more(stat('slots'))],
  NOD: [{}, async s => { const o = await bench(s); o.cut().run(70); return o }, more(o => o.b.floods, 1.9)],
  GATE: [{WHEEL: 1, SLOT: 3}, async s => { const o = await bench(s); o.stood = o.g.call('place', 3, 2); return o }, some(o => o.stood)],
  BUCKET: [{WHEEL: 1, SLOT: 7}, s => flood(25)({...s, machines: tubs}), some(count('TIP'))],
  TRIP: [{...T}, s => flood(30)({...s, machines: gates}), some(count('OPEN'))],
  BEARING: [{...T}, s => flood(22)({...s, machines: row}), more(pay)],
  COOPER: [{TORRENT: 1}, still, more(stat('bucket'))],
  GONG: [{}, still, more(stat('window'), 1.9)],
  CAM: [{...T, TORRENT: 1}, async s => { const o = await bench(s), L = o.w.land.lips; o.g.call('place', 6, 0); let done = false; for (let i = 0; i < o.w.land.lip_count && !done; i++) if (L[i].a === 2) for (let j = 0; j < o.w.land.lip_count; j++) if (L[j].a === L[i].b) { o.g.call('place', i, 1); o.g.call('place', j, 2); done = true } o.cut(0, 0, 2).run(22); return o }, some(count('OPEN'))],
  LEARN: [{NOD: 1}, async s => { const o = await bench(s); o.cut(0).run(2); let k = 0; while ((o.w.flood.on || o.w.springs[0].state !== 1) && k++ < 90) o.run(.5); o.good = o.w.springs[0].keep[0]; o.w.springs[0].keep_pay = 1e9; o.cut(.6).run(1.5); o.kept = Math.abs(o.w.springs[0].keep[0] - o.good); return o }, less(o => o.kept + .01, .1)],
  DOMINO: [{...T, TORRENT: 1}, async s => { const o = await bench({...s, machines: tubs}); for (const [i] of tubs) o.w.rigs[i].load = 20; o.g.call('tap', tubs[0][0]); o.run(.2); return o }, more(count('TIP'), 3)],
  PODS: [{}, flood(28), some(count('SPROUT'))],
  REED: [{}, async s => { const o = await bench({...s, green: .9}); o.cut().run(18); return o }, more(pay)],
  DUCK: [{}, async s => { const o = await bench(s); o.run(2).cut().run(14); return o }, more(pay, 1.02)],
  GOAT: [{}, async s => { const o = await bench(s); o.goats = o.w.floats.filter(f => f.kind === C.BISCUIT).length; return o }, some(o => o.goats)],
  BEAVER: [{WHEEL: 1, SLOT: 3}, async s => { const o = await bench(s); o.g.call('place', 3, 4); o.run(18); return o }, some(o => o.w.rigs[3].pose)],
  ORCHARD: [{PODS: 1}, still, more(stat('tree'))],
  FROG: [{PATIENCE: 1}, fill(1), some(o => o.w.frogs)],
  FISH: [{PATIENCE: 1}, async s => { const o = await fill(26)(s); for (const p of o.w.land.pools) if (p.shape !== 3) { p.full = 0; p.still = 30 } o.cut().run(12); return o }, some(count('FISH'))],
  BEES: [{PATIENCE: 1}, async s => { const o = await bench(s); for (let i = 0; i < 20; i++) Object.assign(o.b.plants[i], {kind: 1, x: 10 + i * 5, y: 70, age: 1}); o.run(.5).cut().run(14); return o }, more(pay, 1.1)],
  COUSINS: [{...T}, async s => { const o = await bench(s); o.g.call('place', 3, 4); o.run(7); return o }, more(o => o.w.rigs[3].pose, 1.5)],
  RICH: [{CARVE: 1}, flood(20), more(o => o.sum('rich') + 1, 1.5)],
  DELTA: [{RICH: 1, CARVE: 1}, flood(22), some(o => Math.round(o.w.built * 100))],
  BRICK: [{BARROW: 1, DITCH: 1}, async s => { const o = await bench(s); o.b.barrow = 0; o.run(1, true, 60, 90, 1); return o }, some(o => o.w.land.kind.reduce((n, k) => n + (k === C.BERM), 0))],
  LOAM: [{PATIENCE: 1, RICH: 1}, still, some(o => o.w.nature.loam)],
  GOLD: [{DITCH: 1, RICH: 1}, async s => { const o = await bench(s); o.w.land.rich.fill(1); for (let i = 0; i < 12; i++) o.run(.4, true, 40 + i * 4, 85); return o }, some(count('GOLD'))],
  LARK: [{}, async s => { const o = await bench(s); for (let i = 0; i < 9; i++) { o.cut(); o.run(9); o.w.springs[0].cellar = 9000; o.run(5) } return o }, some(o => (o.b.finds >>> 0) + o.w.floats.filter(f => f.kind === C.KEEPSAKE).length)],
  GLAZE: [{PATIENCE: 1}, fill(12), more(o => o.sum('water'), 1.03)],
  FAN: [{RICH: 1, DELTA: 1, CARVE: 1}, flood(22), more(pay, 1.02)],
  SIPHON: [{reach: 2}, async s => { const o = await fill(6)({...s}); return o }, some(o => o.w.pipes.reduce((n, p) => n + p.flow, 0))],
  PIPE: [{SIPHON: 1}, still, more(stat('pipe'))],
  GARDEN: [{SIPHON: 1, reach: 2}, async s => { const o = await bench({...s}); for (let i = 0; i < 26624; i++) { const p = o.w.land.pools[o.w.land.pool[i]]; if (p.shape === 2) o.w.land.water[i] = Math.max(0, p.level - .03 - o.w.land.ground[i]); if (p.shape !== 2) o.w.land.moist[i] = 1 } o.run(9); return o }, more(pay, 2)],
  MAIN: [{SIPHON: 1}, async s => { const o = await bench(s); o.cut().run(3); let k = 0; while (o.w.springs[0].state !== 0 && k++ < 80) o.run(.25); for (let x = 20; x < 100; x++) for (let y = 200; y < 205; y++) o.w.land.water[y * 128 + x] = 2; const h = o.w.springs[0].held; o.run(1); o.gain = o.w.springs[0].held - h; return o }, more(o => o.gain, 1.05)],
  HUM: [{SIPHON: 1}, async s => { const o = await bench(s); let k = 0; while (!(o.w.springs[0].hum > 0) && k++ < 80) o.run(.1); o.cut(); k = 0; while (!o.w.flood.on && k++ < 60) o.run(.05); o.mult = o.w.flood.bonus; return o }, more(o => o.mult, 1.4)],
  TALLY: [{SIPHON: 1}, flood(20), more(pay)],
  PUMP: [{SIPHON: 1, WHEEL: 1, SLOT: 7, reach: 2}, async s => { const o = await bench({...s, machines: row}); for (const r of o.w.rigs) if (r.kind) { r.speed = 5; r.pose = 6.2 } o.run(.6); return o }, some(o => o.w.pipes.reduce((n, p) => n + p.flow, 0))],
  UNDER: [{}, still, more(stat('away'))],
  REMEMBER: [{}, flood(12), more(pay, 1.2)],
  CHANNEL: [{}, still, more(stat('recall'))],
  HEIRLOOM: [{}, still, more(stat('dig'), 1.5)],
  APPRENTICE: [{}, async s => { const o = await bench(s); o.cut().run(70); return o }, more(o => o.b.floods, 1.9)],
  FIRSTWATER: [{}, async s => { const o = await bench(s); o.b.totals[11] = 0; o.cut().run(12); return o }, more(pay, 2)],
  LONGDAY: [{}, still, more(stat('window'))],
  SHED: [{}, still, more(stat('away'), 1.9)],
  MAP: [{}, async s => { const o = await bench(s); o.road = o.g.call('trace', 60, o.g.call('crest', 0, 60)); return o }, some(o => o.road)],
  TIMBER: [{}, still, more(o => o.w.stats.slots + .1)],
  BOTH: [{TORRENT: 1}, async s => { const o = await bench(s); o.b.won = 1; o.shut = [C.SEEP, C.LILY].filter(i => o.g.call('gate', i) === 0).length; return o }, some(o => o.shut)],
  WEATHER: [{}, async s => { const o = await bench(s); let hit = 0; for (let i = 0; i < 6; i++) { o.b.task[0] = 5; o.b.year_marks = 1e9 * 60 ** i; o.b.memory_total = 0; if (o.g.call('dry', 2) && o.b.weather === 2) hit++; o.b.rank[C.WEATHER] = s.own.WEATHER ? 1 : 0 } o.hit = hit === 6 ? 1 : 0; return o }, some(o => o.hit)],
  DEEP: [{}, async s => { const o = await bench(s); o.b.year_marks = 1e7; return o }, more(o => o.g.call('lesson'), 1.3)],
  NIGHT: [{}, still, more(stat('hours'), 2.9)],
  TALES: [{...T}, s => flood(24)({...s, machines: tubs.slice(0, 3).concat(row.slice(3))}), more(pay)],
  TIDE: [{}, async s => { const o = await bench(s); o.b.totals[11] = 0; o.run(9); return o }, more(o => o.w.springs[0].held, 1.1)],
  TRADE: [{}, async s => { const o = await bench(s); o.b.year_marks = 1e6; o.b.spade_spent = 5e5; return o }, more(o => o.g.call('lesson'), 1.1)],
  NINETY: [{}, s => flood(12)({...s, year: 9}), more(pay, 1.3)],
}

const tests = {}
tests['every upgrade has a proof'] = () => assert.deepEqual(U.map(u => u.key).filter(k => !PROOF[k]), [])
tests['every upgrade can be bought, in some order, by a player who can pay'] = async () => {
  const got = new Set()
  for (const oath of ['TORRENT', 'PATIENCE']) {
    const o = await bench({}), b = o.b; b.won = 1; b.year = 1; b.marks = 1e300; b.memory = 1e300; b.life_marks = 1e300
    for (let again = true; again;) { again = false; for (let i = 0; i < 96; i++) { if (U[i].key === (oath === 'TORRENT' ? 'PATIENCE' : 'TORRENT') || U[i].key === 'BOTH' && !got.has('BOTH') && again) continue; const cost = o.g.call('price', i), have = i >= C.OLD_WAYS ? 'memory' : 'marks', was = b[have]; if (o.g.call('gate', i) === 0) { assert.equal(o.g.call('seen', i), 2, U[i].name + ' is buyable but hidden'); assert.equal(o.g.call('buy', i), 1, U[i].name); assert.ok(b[have] <= was, 'costs something'); assert.ok(cost > 0); got.add(U[i].key); again = true; b[have] = 1e300 } } }
  }
  assert.deepEqual(U.map(u => u.key).filter(k => !got.has(k)), []); return got.size + ' bought'
}
tests['nothing can be bought without the price'] = async () => { const o = await bench({}); o.b.marks = 24.9; o.b.life_marks = 100; assert.equal(o.g.call('buy', C.FLOW), 0); o.b.marks = 25; assert.equal(o.g.call('buy', C.FLOW), 1); assert.equal(o.b.marks, 0) }
for (const u of U) tests[u.name] = async () => {
  const [{reach = 0, ...own}, play, check] = PROOF[u.key]
  return check(await play({reach, own}), await play({reach, own: {...own, [u.key]: 1}}))
}
await suite('upgrades', tests)
