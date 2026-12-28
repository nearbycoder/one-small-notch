// The whole staircase on one stage: four reaches, the country around them,
// and everybody in it. Only the reach you stand in is alive; the others keep
// the look they were left with.
import {Stage} from './stage.js'
import {Valley} from './valley.js'
import {sky} from './sky.js'
import {Scenery, STEP} from './scenery.js'
import {loadCast} from './solid.js'
import {Flora} from './flora.js'
import {Rigs} from './rigs.js'
import {Critters} from './critters.js'
import {Spray} from './spray.js'
import {Rubble} from './rubble.js'
import {Tamsin} from './tamsin.js'
import {Props} from './props.js'
import {Sea} from './sea.js'
import {Route} from './route.js'
import {Camera, spot} from '../camera.js'
import {CELL} from './valley.js'

export class View {
  static async make(canvas, tier, sim, base = '') {
    const v = new View()
    const cast = await loadCast(base + 'models/cast.bin')
    v.stage = new Stage(canvas, tier)
    v.sky = sky(v.stage)
    v.valleys = [0, 1, 2, 3].map(r => new Valley(v.stage, [0, 0, r * STEP]))
    v.stage.valleys = v.valleys
    v.looks = []
    v.scout = sim.scout()
    v.survey(sim)
    const edges = v.looks.map(a => [0, 1].map(side => Float32Array.from({length: 208}, (_, y) => a[(y * 128 + (side ? 126 : 1)) * 4])))
    v.scenery = new Scenery(v.stage, edges)
    v.sea = new Sea(v.stage)
    v.props = new Props(v.stage, v.looks, v.scenery)
    v.flora = new Flora(v.stage)
    v.valleys.forEach((q, r) => { v.flora.plant(q, v.pools[r], r); v.flora.keep(r, v.looks[r]) })
    v.rigs = new Rigs(v.stage, cast)
    v.critters = new Critters(v.stage, cast)
    v.spray = new Spray(v.stage)
    v.rubble = new Rubble(v.stage)
    v.route = new Route(v.stage)
    v.tamsin = new Tamsin(v.stage, cast)
    v.cam = new Camera(v.stage)
    v.cam.over = (x, z) => { const i = 64 - x / CELL, j = (z - v.reach * STEP) / CELL; return !v.land || i < 1 || i > 126 || j < 0 || j > 206 ? v.scenery.height(x, z) : v.land.first[Math.round(j) * 128 + Math.round(i)] }
    v.time = 0
    v.reach = -1
    v.use(tier)
    return v
  }
  /** Ask the game what every reach looks like, in a copy it never plays. */
  survey(sim, only) {
    if (only == null) this.pools = []
    for (let r = only ?? 0; r <= (only ?? 3); r++) {
      sim.copyTo(this.scout)
      this.scout.call('show', r)
      const l = this.scout.w.land
      this.looks[r] = l.look_a.slice()
      this.pools[r] = l.pools.slice(0, l.pool_count).map(p => ({x: p.x, y: p.y, rx: p.rx, ry: p.ry, shape: p.shape, level: p.level}))
      this.valleys[r].read(l); this.valleys[r].readKind(l.kind); this.valleys[r].dirty = 1
      if (this.flora) { this.flora.keep(r, this.looks[r]) }
    }
  }
  use(tier) {
    if (this.stage.tierName !== tier) this.stage.use(tier)
    this.spray.budget = tier === 'low' ? .4 : tier === 'medium' ? .7 : 1
    this.flora.thin(Math.max(0, this.reach))
  }
  /** Height the feet stand on, smoothed the same way the ground is drawn. */
  ground = (x, y) => {
    const A = this.land.look_a, i = Math.max(0, Math.min(126, Math.floor(x))), j = Math.max(0, Math.min(206, Math.floor(y))), f = x - i, g = y - j, k = (j * 128 + i) * 4
    return (A[k] * (1 - f) + A[k + 4] * f) * (1 - g) + (A[k + 512] * (1 - f) + A[k + 516] * f) * g
  }
  wet = (x, y) => this.land.water[Math.round(Math.max(0, Math.min(207, y))) * 128 + Math.round(Math.max(0, Math.min(127, x)))]
  update(sim, dt, hand, o) {
    const w = sim.w, r = w.mode === 3 ? 0 : w.book.reach
    this.land = w.land
    this.time += dt
    const fresh = this.reach !== r || this.mode !== w.mode
    if (fresh) {
      const was = this.reach
      if (was >= 0 && this.valleys[was]) this.valleys[was].dirty = false
      this.reach = r; this.mode = w.mode
      this.valleys.forEach((v, i) => { if (i === r) { v.dirty = true; v.readKind(w.land.kind) } })
      if (w.mode === 3) this.flora.plant0?.()
      this.flora.thin(r)
      this.cam.reach = r; this.valleys[r].age?.fill(9); this.rubble.was = null
    }
    const v = this.valleys[r]
    if (dt > 0 || fresh) { v.read(w.land, fresh ? 0 : dt, w.mode === 2 ? .5 : 1); this.looks[r].set(w.land.look_a); this.flora.sets[r].ground = w.land.look_a }
    this.valleys.forEach((q, i) => { const near = w.mode !== 3 || i === 0; q.ground.visible = q.water.visible = near; this.props.groups[i].visible = near && !(w.mode === 3) })
    this.flora.sets.forEach((s, i) => { for (const m of s.meshes) if (Math.abs(i - r) > 1 && !this.wide) m.visible = false; else if (i === r) m.visible = true })
    this.flora.update(sim, r, o)
    this.rigs.update(sim, r, dt, this.time, o.pegs)
    this.critters.update(sim, r, dt, this.time)
    this.tamsin.update(dt, this.time, hand, r, this.ground, o.watch, this.wet, this.stage.cam.position, o.front)
    // The sea comes in with the last flood, and stays.
    const full = w.mode === 3 ? 0 : w.mode === 1 ? (r === 3 ? w.sea : 0) : w.mode === 2 || w.book.won ? 1 : 0, grown = w.mode === 3 ? 0 : w.mode === 2 || w.book.won ? 1 : 0
    this.sea.set(full); const gr = this.scenery.mesh.material.uniforms.uGrown; gr.value += (grown - gr.value) * (this.time < 1 ? 1 : Math.min(1, dt * .16))
    this.props.update(w, this.time, o.talking, o.lit || w.book.won > 0 && w.mode === 0, full, this.sea.level.value)
    this.route.update(sim, o.map, r, dt)
    this.rubble.watch(w.land, r, this.spray.budget); this.rubble.update(dt, w.land, r)
    // Spray and mist along the breaking front.
    const F = v.front; if (F.length && dt > 0) { const A = w.land.look_a, n = Math.min(9, F.length * .10) * this.spray.budget * dt * 60; for (let q = Math.random() < n % 1 ? -1 : 0; q < Math.floor(n); q++) { const i = F[Math.random() * F.length | 0], j = i * 4; this.spray.crest(i % 128, i >> 7, A[j + 1], r, A[j + 2], A[j + 3]) } }
    this.spray.update(dt)
    const c = this.cam, cx = Math.max(1, Math.min(126, 64 - c.now.x / CELL)), cy = Math.max(1, Math.min(206, c.now.z / CELL))
    c.update(dt, w.land.first[Math.round(cy) * 128 + Math.round(cx)])
    const u = v.ground.material.uniforms.uCut.value, k = o.ring ? 1 : 0
    u.set((64 - hand.x) * CELL, hand.y * CELL + r * STEP, u.z + (k - u.z) * Math.min(1, dt * 10), this.ground(hand.x, hand.y))
    const s = Math.min(70, 26 + c.now.dist * .30)
    this.stage.aimSun(c.at.x, c.at.y, c.at.z + 4, s)
  }
  render() { this.stage.render(this.time) }
  /** Where a grid place is on the screen, in CSS pixels. */
  project(x, y, h) { const p = spot(x, y, h, this.reach).project(this.stage.cam); return [(p.x * .5 + .5) * this.stage.cw, (-p.y * .5 + .5) * this.stage.ch, p.z < 1] }
}
