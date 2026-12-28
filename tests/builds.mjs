// Torrent and Patience have to be two different games by the end. This buys
// everything each oath can have, then plays the same valley with both.
import assert from 'node:assert/strict'
import {bench, C, suite} from './lib.mjs'
import {SAY} from './host.mjs'
import {upgrades as U} from '../docs/play/js/layout.js'
const MARKS = [...Array(C.OLD_WAYS).keys()]
const grow = async (oath, reach) => {
  const o = await bench({own: {[oath]: 1}, reach}); o.b.opened = 4
  for (let again = true; again;) { again = false; for (const i of MARKS) if (o.g.call('gate', i) === 0 && U[i].key !== 'TORRENT' && U[i].key !== 'PATIENCE') { o.b.marks = 1e300; if (o.g.call('buy', i)) again = true } }
  o.b.marks = 0; return o
}
const owned = o => MARKS.filter(i => o.b.rank[i])
/** Fill the lips the same way and count what each kind of pay came to over some floods. */
async function season(oath, reach) {
  const o = await grow(oath, reach), by = {ground: 0, chain: 0}; for (let i = 0, k = 0; i < o.w.land.lip_count && k < 12; i++) if (o.w.rigs[i].kind || o.g.call('place', i, [1, 3, 2][k % 3])) k++
  let seen = o.w.serial; const start = o.b.life_marks
  for (let f = 0; f < 3; f++) { for (let i = 0; i < 60 * 45; i++) { if (o.w.springs[0].state === 1 && i % 120 === 0) o.cut(((f * 7) % 5 - 2) * .2); o.g.step(0, false, 64, 60); for (; seen < o.w.serial; seen++) { const s = o.w.signals[seen % 64]; if (s.kind !== C.SAY_TASK && s.kind !== C.SAY_RECEIPT && s.kind !== C.SAY_PAY && s.value > 0) { by.chain += s.value; const n = SAY[s.kind]; by[n] = (by[n] || 0) + s.value } } } }
  const all = o.b.life_marks - start; by.ground = Math.max(0, all - by.chain); return {all, by, share: by.chain / all}
}
await suite('builds', {
  async 'each oath closes a real part of the map'() {
    const a = owned(await grow('TORRENT', 0)), b = owned(await grow('PATIENCE', 0)), both = a.filter(i => b.includes(i)), all = new Set([...a, ...b]), of = both.length / all.size
    assert.ok(a.length - both.length >= 10 && b.length - both.length >= 10, `${a.length - both.length} and ${b.length - both.length} of their own`); assert.ok(of < .75)
    return `${both.length} shared, ${a.length - both.length} only Torrent, ${b.length - both.length} only Patience (${(of * 100).toFixed(0)}% overlap)`
  },
  async 'the best cards of each are its own'() {
    const a = owned(await grow('TORRENT', 0)), b = owned(await grow('PATIENCE', 0)), top = (p, q) => p.filter(i => !q.includes(i)).filter(i => U[i].reach === 2).length
    assert.ok(top(a, b) >= 3 && top(b, a) >= 3, `${top(a, b)} and ${top(b, a)}`)
  },
  async 'they earn in different ways and neither is a mistake'() {
    const out = []; for (const r of [1, 2]) { const t = await season('TORRENT', r), p = await season('PATIENCE', r); out.push(`reach ${r + 1}: ${(t.share * 100).toFixed(0)}% of Torrent's pay comes from the chain, ${(p.share * 100).toFixed(0)}% of Patience's, pay ${(t.all / p.all).toFixed(2)} to 1`); console.log('     ' + out.at(-1)); assert.ok(t.share > p.share * 1.5, out.at(-1)); assert.ok(t.all / p.all > .33 && t.all / p.all < 3, out.at(-1)) }
  },
})
