// Lumps of the dam. They break off where the bank is washing away, go over
// with the water, roll along the bottom and melt.
import * as T from '../../lib/three.js'
import {CELL} from './valley.js'
import {STEP} from './scenery.js'
import {solid, crowd} from './solid.js'
import * as K from './kit.js'
const N = 90
export class Rubble {
  constructor(stage) {
    K.reseed(5); const k = new K.Kit(); k.stone(0, 0, 0, 1, [.60, .29, .10])
    this.m = crowd(k.geo(), solid(stage, {inst: true}), N); stage.solid.add(this.m)
    this.p = Array.from({length: N}, () => ({t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, a: new T.Vector3(0, 1, 0), r: 0, w: 0})); this.i = 0; this.was = null; this.n = 0
    this.m4 = new T.Matrix4(); this.q = new T.Quaternion(); this.v = new T.Vector3(); this.k = new T.Vector3()
  }
  drop(x, y, h, reach, s, push = 0) {
    const p = this.p[this.i = (this.i + 1) % N], R = Math.random
    Object.assign(p, {t: 0, x: (64 - x) * CELL, y: h, z: y * CELL + reach * STEP, vx: (R() - .5) * 1.4, vy: .4 + R() * 1.4 * (1 + push), vz: .5 + R() * 1.6 + push * 2.2, s, r: R() * 6, w: (R() - .5) * 9, squash: .6 + R() * .5}); p.a.set(R() - .5, R() - .5, R() - .5).normalize()
  }
  /** Look for places the bank went down since last time. */
  watch(land, reach, budget) {
    if (++this.n % 3) return
    const g = land.ground, d = land.dam; let hits = 0
    if (!this.was) this.was = g.slice(); else {
      for (let i = 0; i < g.length; i++) if (d[i] > 0) { const fell = this.was[i] - g[i]; if (fell > .02 && Math.random() < fell * 1.1 * budget && hits < 5) { hits++; this.drop(i % 128, i >> 7, this.was[i] + .1, reach, .10 + Math.random() ** 2 * .34) } }
      this.was.set(g)
    }
    return hits
  }
  update(dt, land, reach) {
    let c = 0; const A = land.look_a
    for (const p of this.p) {
      if (p.t > 3.2) continue
      p.t += dt
      const i = Math.round(Math.max(1, Math.min(126, 64 - p.x / CELL))), j = Math.round(Math.max(1, Math.min(206, (p.z - reach * STEP) / CELL))), k = (j * 128 + i) * 4, wet = A[k + 1] - A[k] > .06 && p.y < A[k + 1]
      if (wet) { const e = 1 - Math.exp(-3.5 * dt); p.vx += (-A[k + 2] * 1.1 - p.vx) * e; p.vz += (A[k + 3] * 1.1 - p.vz) * e; p.vy += (-1.5 - p.vy) * e } else p.vy -= 9.8 * dt
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt
      const floor = A[k] + p.s * .35; if (p.y < floor) { p.y = floor; if (p.vy < -1) p.vy *= -.28; else p.vy = 0; if (!wet) { p.vx *= .9; p.vz *= .9; p.w *= .9 } }
      const s = p.s * Math.min(1, (3.2 - p.t) * (wet ? 1 : .8)); if (s <= .01) continue
      this.q.setFromAxisAngle(p.a, p.r); this.m.setMatrixAt(c++, this.m4.compose(this.v.set(p.x, p.y, p.z), this.q, this.k.set(s, s * p.squash, s)))
    }
    this.m.count = c; this.m.visible = c > 0; this.m.instanceMatrix.needsUpdate = true
  }
}
