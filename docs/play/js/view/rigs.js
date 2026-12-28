// Machines in the lips, the pipes between cisterns and gardens, and the pegs
// that show where another machine could stand.
import * as T from '../../lib/three.js'
import {CELL} from './valley.js'
import {STEP} from './scenery.js'
import * as K from './kit.js'
import {solid, mesh, crowd, Rig} from './solid.js'
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))

export class Rigs {
  constructor(stage, cast) {
    this.stage = stage
    const mat = this.mat = solid(stage)
    this.geo = {wheelFrame: K.wheelFrame(), wheelTurn: K.wheelTurn(), gateFrame: K.gateFrame(), gateBoard: K.gateBoard(), bucketFrame: K.bucketFrame(), bucketTub: K.bucketTub(), sticks: K.sticks()}
    const w = new K.Kit(); w.push(0, 0, 0).post(.64, .64, .03, [.05, .42, .40], K.PLAIN, 16); this.geo.load = w.geo()
    this.slots = Array.from({length: 40}, () => ({kind: 0, root: new T.Group(), parts: {}}))
    for (const s of this.slots) stage.solid.add(s.root)
    this.cast = cast
    this.beavers = []
    const ring = new K.Kit(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + .62) / 12 * 6.283; ring.plank([Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25], [Math.cos(b) * 1.25, 0, Math.sin(b) * 1.25], .13, .10, [1, .86, .55], K.GLOW) }
    this.pegs = crowd(ring.geo(), solid(stage, {inst: true}), 40)
    this.pegs.userData.cast = null
    stage.solid.add(this.pegs)
    this.pipes = []
    this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.v = new T.Vector3(); this.s = new T.Vector3(1, 1, 1); this.up = new T.Vector3(0, 1, 0)
  }
  at(l, reach) { return [(64 - l.x) * CELL, l.level, l.y * CELL + reach * STEP, Math.atan2(-l.dx, l.dy)] }
  build(s, kind, l, reach) {
    s.root.clear(); s.kind = kind; s.parts = {}; s.born = 0
    for (const b of s.beavers || []) this.stage.solid.remove(b.mesh)
    s.beavers = null
    if (!kind) return
    const [x, y, z, a] = this.at(l, reach), add = (n, g) => { const m = mesh(this.geo[g], this.mat); s.parts[n] = m; s.root.add(m); return m }
    s.root.position.set(x, y, z); s.root.rotation.y = a; s.base = y
    if (kind === 1) { add('frame', 'wheelFrame'); add('turn', 'wheelTurn').position.set(0, .46, .55); s.root.position.y = y + .18 }
    if (kind === 2) { add('frame', 'gateFrame'); add('board', 'gateBoard'); s.root.position.y = y + .12 }
    if (kind === 3) { add('frame', 'bucketFrame').position.z = .7; add('tub', 'bucketTub').position.set(0, 1.05, 1.0); const w = add('load', 'load'); s.parts.tub.add(w); s.root.position.y = y + .1 }
    if (kind === 4) {
      add('sticks', 'sticks')
      s.beavers = [1, -1].map(k => { const r = new Rig(this.stage, this.cast.beaver); this.stage.solid.add(r.mesh); r.mesh.scale.setScalar(2.1); r.side = k; return r })
    }
  }
  update(sim, reach, dt, time, show) {
    const w = sim.w, L = w.land.lips, n = w.land.lip_count
    if (this.reach !== reach || this.mode !== w.mode) { for (const s of this.slots) if (s.kind) this.build(s, 0); this.reach = reach; this.mode = w.mode }
    let pegs = 0
    const free = w.rigs.filter(r => r.kind).length < w.stats.slots
    for (let i = 0; i < 40; i++) {
      const s = this.slots[i], g = w.rigs[i], l = L[i], kind = i < n ? g.kind : 0
      if (s.kind !== kind) this.build(s, kind, l, reach)
      if (kind && s.born < 1) { s.born = Math.min(1, s.born + dt * 2.2); const t = s.born, e = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; s.root.scale.setScalar(Math.max(.01, e)) }
      if (kind === 1) s.parts.turn.rotation.x = g.pose
      if (kind === 2) s.parts.board.position.y = damp(s.parts.board.position.y, (1 - g.pose) * .98, 30, dt)
      if (kind === 3) { const f = Math.min(1, g.load / w.stats.bucket), sway = Math.sin(time * 1.7 + i) * .03 * (1 - g.pose) + (g.timer > 0 && g.pose < .5 ? Math.sin(time * 14) * .12 * g.pose : 0); s.parts.tub.rotation.x = g.pose * 2.0 + sway - f * .10; s.parts.load.position.y = -1.0 + f * .82; s.parts.load.visible = f > .03 && g.pose < .6; const big = Math.min(1.35, Math.cbrt(w.stats.bucket / 46)); s.parts.tub.scale.setScalar(big) }
      if (kind === 4) {
        s.parts.sticks.scale.set(1.1, Math.max(.05, g.pose * 1.15), 1.0); s.parts.sticks.position.y = -.12
        const work = g.pose < 1 && g.timer <= 0
        for (const b of s.beavers) {
          const k = b.side, off = g.timer > 0 ? 2.5 : 1.75, h = work ? Math.max(0, Math.sin(time * 5 + k)) : 0
          const c = Math.cos(s.root.rotation.y), q = Math.sin(s.root.rotation.y), lx = k * off, lz = -.2 + (work ? Math.sin(time * 1.3 + k * 2) * .35 : .5)
          b.mesh.position.set(s.root.position.x + lx * c + lz * q, 0, s.root.position.z - lx * q + lz * c)
          const cx = Math.max(1, Math.min(126, Math.round(64 - b.mesh.position.x / CELL))), cz = Math.max(1, Math.min(206, Math.round((b.mesh.position.z - reach * STEP) / CELL)))
          b.mesh.position.y = w.land.ground[cz * 128 + cx] + h * .16 + .02
          b.mesh.rotation.y = s.root.rotation.y + (g.timer > 0 ? 0 : -k * 1.5) + Math.sin(time * .8 + k) * .2
          b.b.head.q.setFromAxisAngle(new T.Vector3(1, 0, 0), work ? Math.sin(time * 9 + k) * .22 : g.timer > 0 ? -.35 : 0)
          b.b.tail.q.setFromAxisAngle(new T.Vector3(1, 0, 0), g.timer > 7 ? Math.sin(time * 20) * .5 : Math.sin(time * 2 + k) * .08)
          b.b.armL.q.setFromAxisAngle(new T.Vector3(1, 0, 0), work ? Math.sin(time * 9) * .5 : 0); b.b.armR.q.setFromAxisAngle(new T.Vector3(1, 0, 0), work ? -Math.sin(time * 9) * .5 : 0)
          b.pose()
        }
      }
      if (show && i < n && !kind && free) { const [x, y, z, a] = this.at(l, reach), t = 1 + Math.sin(time * 3 + i) * .06; this.v.set(x, Math.max(y, w.land.ground[Math.round(l.y) * 128 + Math.round(l.x)]) + .35, z); this.q.setFromAxisAngle(this.up, a + time * .4); this.pegs.setMatrixAt(pegs++, this.m.compose(this.v, this.q, this.s.setScalar(t))) }
    }
    this.pegs.count = pegs; this.pegs.visible = pegs > 0; this.pegs.instanceMatrix.needsUpdate = true
    this.plumb(sim, reach, time)
  }
  plumb(sim, reach, time) {
    const w = sim.w, on = w.book.rank[71] > 0 && w.mode !== 3 ? w.pipe_count : 0, key = reach + ':' + on
    if (this.key !== key) {
      this.key = key
      for (const p of this.pipes) { this.stage.solid.remove(p); p.geometry.dispose() }
      this.pipes = []
      for (let i = 0; i < on; i++) {
        const p = w.pipes[i], a = w.land.pools[p.a], b = w.land.pools[p.b], ax = (64 - a.x) * CELL, az = a.y * CELL + reach * STEP, bx = (64 - b.x) * CELL, bz = b.y * CELL + reach * STEP, top = Math.max(a.level, b.level) + 1.5
        const mx = (ax + bx) / 2, mz = (az + bz) / 2, k = new K.Kit()
        k.pipe([[ax + (bx - ax) * .12, a.level - a.depth * .7, az + (bz - az) * .12], [ax + (bx - ax) * .16, a.level + .8, az + (bz - az) * .16], [mx, top, mz], [bx + (ax - bx) * .22, top + .1, bz + (az - bz) * .22], [bx + (ax - bx) * .10, b.level + .7, bz + (az - bz) * .10]], .15)
        for (const t of [.3, .5, .7]) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; k.beam([x, Math.min(a.level, b.level) - 1, z], [x, top - .2, z], .09, K.OAK) }
        const m = mesh(k.geo(), this.mat); this.stage.solid.add(m); this.pipes.push(m)
      }
    }
  }
}
