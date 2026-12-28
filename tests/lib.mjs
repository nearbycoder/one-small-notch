// A valley on the bench: chosen ranks, chosen reach, and everything counted.
import {game, C, SAY, notch} from './host.mjs'
export {C, notch, game}
export async function bench({reach = 0, own = {}, machines = [], green = 0, seed = 5, weather = 0, year = 0} = {}) {
  const g = await game(seed), w = g.w, b = w.book
  b.opened = 4; b.weather = weather; b.year = year; b.year_clock = 1
  for (const [k, n] of Object.entries(own)) b.rank[C[k]] = n === true ? 1 : n
  g.wake(); if (reach) g.call('travel', reach)
  for (const [i, k] of machines) { if (w.rigs[i].kind) g.call('place', i, 0); g.call('place', i, k) }
  if (green) for (let i = 0; i < 26624; i++) if (w.land.kind[i] === C.CLAY) { w.land.green[i] = green; w.land.moist[i] = green }
  // Every dam starts full.
  for (let i = 0; i < 60 * 40 && w.springs.some(s => s.pool < 24 && s.state !== 1); i++) g.step(0, false, 64, 60)
  for (const s of w.springs) s.timer = 0
  b.marks = 0; b.life_marks = 0; b.year_marks = 0
  const o = {g, w, b, n: {}, seen: w.serial, t: 0}
  o.run = (sec, down = false, x = 64, y = 60, tool = 0) => {
    for (let i = Math.round(sec * 60); i > 0; i--) { g.step(tool, down, x, y); o.t += 1 / 60; if (w.serial - o.seen > 40 || i === 1) o.hear() }
    return o
  }
  o.hear = () => { for (; o.seen < w.serial; o.seen++) { const s = w.signals[o.seen % 64]; o.n[SAY[s.kind]] = (o.n[SAY[s.kind]] || 0) + 1 } }
  o.cut = (dx = 0, s = 0, passes = 1) => { const p = w.land.pools[w.springs[s].pool]; notch(g, s, p.x + dx * p.rx, passes); return o }
  o.sum = k => { let v = 0; const a = w.land[k]; for (let i = 0; i < a.length; i++) v += a[i]; return v }
  return o
}
/** Run tests a few at a time in one process, report each, fail at the end. */
export async function suite(name, tests) {
  const only = process.argv[2]?.match(/^(\d+)\/(\d+)$/), list = Object.entries(tests).filter((_, i) => !only || i % +only[2] === only[1] - 1); let bad = 0
  for (const [t, f] of list) { try { const r = await f(); console.log('ok   ' + t + (r ? '  ' + r : '')) } catch (e) { bad++; console.log('FAIL ' + t + '\n     ' + e.message.split('\n').slice(0, 6).join('\n     ')) } }
  console.log(`${name}: ${list.length - bad} of ${list.length} passed`); process.exitCode = bad ? 1 : 0
}
