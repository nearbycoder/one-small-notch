// Whatever the flood is carrying, and whoever lives beside it.
import * as T from '../../lib/three.js'
import {CELL} from './valley.js'
import {STEP} from './scenery.js'
import {solid, mesh, Rig} from './solid.js'
import * as K from './kit.js'
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
const SIZE = [0, 1.9, 2.3, 2.3, 2.1, 1.9, 1]

export class Critters {
  constructor(stage, cast) {
    this.stage = stage; this.cast = cast
    this.mat = solid(stage)
    this.slots = Array.from({length: 48}, () => null)
    this.houseGeo = K.house()
    this.q = new T.Quaternion(); this.v = new T.Vector3()
  }
  make(f) {
    const g = new T.Group(), s = {kind: f.kind, g, which: f.which, age: 0, y: null, yaw: 0, from: null}
    const plain = geo => { const m = mesh(geo, this.mat); g.add(m); return m }
    if (f.kind === 1) s.body = plain(this.cast.pod.geo)
    if (f.kind === 2) { s.rig = new Rig(this.stage, this.cast[f.which & 1 ? 'hen' : 'drake']); g.add(s.rig.mesh) }
    if (f.kind === 3) { s.rig = new Rig(this.stage, this.cast.goat); g.add(s.rig.mesh); s.tub = plain(this.cast.tub.geo) }
    if (f.kind === 4) s.body = plain(this.cast.boulder.geo)
    if (f.kind === 5) s.body = plain(this.cast.keepsake.geo)
    if (f.kind === 6) s.body = plain(this.houseGeo)
    g.scale.setScalar(SIZE[f.kind])
    this.stage.solid.add(g)
    return s
  }
  update(sim, reach, dt, time, news) {
    const w = sim.w, A = w.land.look_a
    for (let i = 0; i < 48; i++) {
      const f = w.floats[i]; let s = this.slots[i]
      if (s && (s.kind !== f.kind || this.reach !== reach)) { this.stage.solid.remove(s.g); s = this.slots[i] = null }
      if (!f.kind) continue
      if (!s) { s = this.slots[i] = this.make(f); s.x = f.x; s.z = f.y; s.mood = f.mood }
      s.age += dt
      const c = Math.round(f.y) * 128 + Math.round(f.x), g = A[c * 4], d = w.land.water[c], afloat = d > .06, sp = Math.hypot(f.vx, f.vy)
      let y = afloat ? Math.max(g, A[c * 4 + 1]) : g
      s.y = s.y == null ? y : damp(s.y, y, afloat ? 9 : 14, dt)
      let x = f.x, z = f.y, lift = 0
      if (f.kind === 2 && f.mood !== s.mood) { s.from = [s.x, s.z, 0]; s.mood = f.mood }
      if (s.from) {
        // A duck changing ponds goes by air.
        const t = s.from[2] += dt / 1.8
        if (t >= 1) s.from = null
        else { const e = t * t * (3 - 2 * t); x = s.from[0] + (f.x - s.from[0]) * e; z = s.from[1] + (f.y - s.from[1]) * e; lift = Math.sin(t * Math.PI) * 3.2; s.yaw = Math.atan2(-(f.x - s.from[0]), f.y - s.from[1]) }
      }
      s.x = x; s.z = z
      const pop = Math.min(1, s.age * 3), grow = pop * (2 - pop)
      s.g.scale.setScalar(SIZE[f.kind] * grow)
      s.g.position.set((64 - x) * CELL, s.y + lift, z * CELL + reach * STEP)
      const bob = Math.sin(time * 2.1 + i * 1.7) * .03
      if (f.kind === 1) { s.body.rotation.set(Math.sin(time + i) * .2, f.turn * 2, 0); s.body.position.y = afloat ? .02 + bob : .05 }
      if (f.kind === 4) { s.roll = (s.roll || 0) + sp * dt * 1.4; s.yaw = damp(s.yaw, Math.atan2(-f.vx, f.vy), sp > .2 ? 6 : 0, dt); s.body.quaternion.setFromAxisAngle(Y, s.yaw).multiply(this.q.setFromAxisAngle(X, s.roll)); s.body.position.y = .22 }
      if (f.kind === 5) { s.body.rotation.set(.3 + bob * 3, time * .6, Math.sin(time * 1.3) * .3); s.body.position.y = .06 + bob }
      if (f.kind === 6) { s.g.position.y += afloat ? .1 : 0; s.body.rotation.set(Math.sin(time * 1.1) * .06 * (afloat ? 1 : 0), Math.PI * 0 + (afloat ? Math.sin(f.turn * .5) * .35 : 0), Math.sin(time * 1.6 + 1) * .07 * (afloat ? 1 : 0)) }
      if (f.kind === 2) {
        const r = s.rig, fly = lift > .05
        if (!s.from && sp > .12) s.yaw += Math.atan2(Math.sin(Math.atan2(-f.vx, f.vy) - s.yaw), Math.cos(Math.atan2(-f.vx, f.vy) - s.yaw)) * Math.min(1, dt * 2.5)
        else if (!s.from) s.yaw += Math.sin(time * .3 + i) * dt * .4
        s.g.rotation.y = s.yaw
        const dab = !fly && Math.sin(time * .37 + i * 2.1) > .93 ? 1 : 0; s.dab = damp(s.dab || 0, dab, 5, dt)
        r.b.body.q.setFromAxisAngle(X, s.dab * .75 + (fly ? -.35 + Math.sin(time * 26) * .10 : bob * .6)); r.b.head.q.setFromAxisAngle(X, s.dab * .9 + Math.sin(time * 1.4 + i) * .1); r.b.body.move.y = afloat || fly ? bob - .02 + s.dab * -.03 : .02; r.pose()
      }
      if (f.kind === 3) this.goat(s, f, afloat, sp, dt, time, bob)
    }
    this.reach = reach
  }
  goat(s, f, afloat, sp, dt, time, bob) {
    const r = s.rig, b = r.b, walk = f.mood === 2 && !afloat, q = (bone, axis, a) => b[bone].q.setFromAxisAngle(axis, a)
    s.ride = damp(s.ride || 0, afloat || f.mood === 1 ? 1 : 0, 9, dt)
    if (walk) s.yaw = Math.atan2(-Math.sin(f.turn), Math.cos(f.turn)); else if (afloat) s.yaw = f.turn; else s.yaw += Math.sin(time * .21) * dt * .2
    s.g.rotation.y = s.yaw
    s.tub.visible = s.ride > .05; s.tub.scale.setScalar(s.ride * 1.12); s.tub.position.y = -.10 + bob
    const t = time * 11, k = walk ? .55 : 0, sit = s.ride
    q('fl', X, Math.sin(t) * k - sit * 1.2); q('br', X, Math.sin(t) * k + sit * 1.3); q('fr', X, -Math.sin(t) * k - sit * 1.2); q('bl', X, -Math.sin(t) * k + sit * 1.3)
    b.body.move.y = -sit * .26 + (walk ? Math.abs(Math.sin(t)) * .05 : 0) + bob * sit
    b.body.q.setFromAxisAngle(Z, sit * Math.sin(time * 1.9) * .09)
    // Grazing, or shouting at whoever did this.
    const graze = !walk && !afloat && Math.sin(time * .4) > -.2 ? 1 : 0; s.eat = damp(s.eat || 0, graze, 3, dt)
    q('neck', X, s.eat * 1.35 - sit * .15); q('head', X, s.eat * .35 + Math.sin(time * 7) * .08 * s.eat - sit * (.35 + Math.max(0, Math.sin(time * 5)) * .25)); q('tail', Z, Math.sin(time * 6) * .35)
    r.pose()
  }
}
