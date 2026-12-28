// Plays every trial valley from many places and prints what one notch can do.
//   node tools/pars.mjs [first] [last]        look
//   node tools/pars.mjs --hunt valley from    find a seed where the best cut takes finding
//   node tools/pars.mjs --write a.json b.json put the pars into trials.js
import {readFileSync, writeFileSync} from 'node:fs'
import {game, notch} from '../tests/host.mjs'
import {trials} from '../docs/play/js/trials.js'
const [,, a = '0', b = '11', ...rest] = process.argv
if (a === '--write') {
  const all = Object.assign({}, ...[b, ...rest].map(f => JSON.parse(readFileSync(f)))), at = new URL('../docs/play/js/trials.js', import.meta.url)
  const par = trials.map((_, i) => Math.max(2, all[i].best - 1)), seed = trials.map((t, i) => all[i].seed || t.seed)
  writeFileSync(at, readFileSync(at, 'utf8').replace(/const SEED = \[[^\]]*\]/, `const SEED = [${seed.join(', ')}]`).replace(/const PAR = \[[^\]]*\]/, `const PAR = [${par.join(', ')}]`))
  console.log(par.join(' '))
} else if (a === '--hunt') {
  for (let seed = +rest[0]; seed < +rest[0] + 40; seed++) {
    const got = await tries(+b, seed), best = Math.max(...got), n = got.filter(k => k === best).length
    console.error(seed, best, n)
    if (best >= 5 && n >= 2 && n <= 9) { console.log(JSON.stringify({[b]: {best, seed, got}})); break }
  }
} else {
  const out = {}
  for (let i = +a; i <= +b; i++) { const got = await tries(i, trials[i].seed); out[i] = {best: Math.max(...got), seed: trials[i].seed, got} }
  console.log(JSON.stringify(out))
}
async function tries(i, seed) {
  const g = await game(5), w = g.w, got = []
  w.book.won = 1
  for (let k = 0; k < 15; k++) for (const n of [1, 2]) {
    g.call('valley', seed, i, 5)
    const p = w.land.pools[0]
    notch(g, 0, p.x + (k - 7) / 7 * p.rx * .8, n)
    for (let t = 0; t < 60 * 70 && !(w.last.on === 1 && !w.flood.on && t > 200 && w.last.age > 3); t++) { g.step(0, false, 64, 60); if (!w.flood.on && w.notches > 0 && t > 300) break }
    got.push(w.flood.on ? w.flood.basins : w.last.basins)
    g.call('leave_valley')
  }
  return got
}
