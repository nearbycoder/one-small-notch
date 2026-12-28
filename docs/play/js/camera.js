// A calm camera. It frames the reach, leans toward what's happening, and gets
// out of the way the moment the player takes hold of it.
import {Vector3} from '../lib/three.js'
import {CELL} from './view/valley.js'
import {STEP} from './view/scenery.js'
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

const KEYS = ['x', 'z', 'yaw', 'pitch', 'dist', 'fov']

/** The camera has four moods. `vista` looks down the whole stair to the sea
 *  that isn't there, `work` comes in close on a dam that's ready to cut,
 *  `flood` pulls back to keep the front of the water in frame, and `free` is
 *  whatever the player last did with it. */
export class Camera {
  constructor(stage) {
    this.stage = stage
    this.reach = 0
    this.at = new Vector3(0, 33, 36)
    this.to = {x: 0, z: 36, yaw: .5, pitch: .56, dist: 66, fov: 38}
    this.now = {...this.to}
    this.shake = 0; this.kick = 0
    this.quiet = 99
    this.mid = 34
    this.film = null
    this.reduced = false; this.auto = true
    this.mood = 'vista'; this.own = false; this.look = 0; this.pref = 1; this.rate = 1.4; this.frozen = 0
  }
  get tall() { return this.stage.cam.aspect < .8 }
  /** The view that takes in most of a reach, by the shape of the window. */
  whole() {
    const a = this.stage.cam.aspect, tall = this.tall, wide = clamp((a - .8) / .9, 0, 1)
    return tall ? {x: 0, z: 31, yaw: .2, pitch: .80, dist: Math.min(92, Math.max(60, 34 / a)), fov: 46} : {x: -1.5, z: 32, yaw: .26 + wide * .30, pitch: .60, dist: 67 - (a > 2 ? 9 : 0), fov: 38}
  }
  home(reach = this.reach, snap = false) {
    this.reach = reach
    Object.assign(this.to, this.whole()); this.own = false
    if (snap) this.now = {...this.to}
  }
  vista(secs = 0, snap = false) {
    const tall = this.tall
    Object.assign(this.to, {x: tall ? -1 : -6, z: tall ? 47 : 50, yaw: tall ? .06 : .20, pitch: tall ? .47 : .44, dist: tall ? 70 : 66, fov: tall ? 64 : 57})
    this.mood = 'vista'; this.look = secs; this.own = false; this.rate = 1.5
    if (snap) this.now = {...this.to}
  }
  /** Frame a box on the ground, in grid places: closer when it's small. */
  frame(b, pitch, least) {
    const w = this.whole(), t = Math.tan(w.fov * Math.PI / 360), a = this.stage.cam.aspect, W = (b.x1 - b.x0) * CELL, D = (b.y1 - b.y0) * CELL
    const dist = clamp(Math.max((W * Math.cos(w.yaw) + D * Math.sin(w.yaw)) / (2 * t * a) * 1.04, (D * Math.cos(w.yaw) + W * Math.sin(w.yaw)) * Math.sin(pitch) / (2 * t) * 1.12), least, w.dist * 1.12)
    const f = clamp((dist - least) / Math.max(1, w.dist - least), 0, 1)
    return {x: (64 - (b.x0 + b.x1) / 2) * CELL * (1 - f * .8) + w.x * f, z: (b.y0 + b.y1) / 2 * CELL, yaw: w.yaw, pitch: pitch + (w.pitch - pitch) * f, dist: dist * this.pref, fov: w.fov}
  }
  /** Decide where to look. `s` is the state of play, from the game. */
  direct(dt, s) {
    this.frozen = s.busy ? .45 : Math.max(0, this.frozen - dt)
    if (this.look > 0 || this.mood === 'title') { this.look = Math.max(0, this.look - dt); if (this.look > 0 || this.mood === 'title') return; this.fresh = true }
    if (s.flooding && !this.was) this.own = false
    this.was = s.flooding
    if (!this.auto || this.reduced) { if (this.fresh || this.mood === 'vista') { this.home(); this.mood = 'whole'; this.fresh = false } return }
    if (this.own || this.frozen > 0) return
    this.fresh = false
    const mood = s.flooding ? 'flood' : 'work'; if (mood !== this.mood) { this.mood = mood; this.rate = mood === 'flood' ? 1.5 : 1.15 }
    if (s.box) Object.assign(this.to, this.frame(s.box, s.flooding ? .56 : this.tall ? .62 : .50, this.tall ? 40 : 33))
  }
  pan(dx, dy) {
    const k = this.now.dist * Math.tan(this.now.fov * Math.PI / 360) * .00393 * (720 / this.stage.ch), c = Math.cos(this.now.yaw), s = Math.sin(this.now.yaw)
    this.to.x += (dx * c + dy * s) * k
    this.to.z += (-dx * s + dy * c) * k * 1.15
    this.touch()
  }
  zoom(f) { const d = clamp(this.to.dist * f, 17, 118); this.pref = clamp(this.pref * d / this.to.dist, .7, 1.45); this.to.dist = d; this.touch() }
  turn(dyaw, dpitch = 0) { this.to.yaw = clamp(this.to.yaw + dyaw, -.75, 1.45); this.to.pitch = clamp(this.to.pitch + dpitch, .30, 1.25); this.touch() }
  touch() {
    this.quiet = 0; this.own = true; this.look = 0; this.mood = 'free'; this.rate = 5.5
    this.to.x = clamp(this.to.x, -26, 26)
    this.to.z = clamp(this.to.z, 4, 76)
  }
  jolt(v) { if (!this.reduced) this.shake = Math.min(1, this.shake + v) }
  nudge(v) { if (!this.reduced) this.kick = Math.max(this.kick, v) }
  /** `mid` is the height of the ground in view. */
  update(dt, ground) {
    this.quiet += dt
    const n = this.now, t = this.to
    // Ease in as well as out, so a change of mood never snatches the view.
    this.pull = damp(this.pull || this.rate, this.rate, 2.2, dt)
    for (const k of KEYS) n[k] = damp(n[k], t[k], this.pull, dt)
    this.shake = Math.max(0, this.shake - dt * 1.6); this.kick = damp(this.kick, 0, 2.6, dt)
    if (ground != null) this.mid = damp(this.mid, ground, 1.6, dt)
    const cam = this.stage.cam, f = this.film
    const x = f ? f.x : n.x, z = (f ? f.z : n.z) + this.reach * STEP, y = f?.y ?? this.mid
    const drift = this.mood === 'vista' && !this.reduced ? Math.sin(performance.now() * .00013) * .035 : 0
    let pitch = f?.pitch ?? n.pitch; const yaw = f?.yaw ?? n.yaw + drift, dist = f?.dist ?? n.dist * (1 - this.kick * .07)
    // Never let a bank stand between the lens and what it's looking at.
    let need = 0
    if (!f && this.over) { const sy = Math.sin(yaw), cy = Math.cos(yaw), far = Math.cos(pitch) * dist; for (let i = 1; i <= 12; i++) { const d = far * i / 12; if (d > 5) need = Math.max(need, Math.atan2(this.over(x - sy * d, z - cy * d) + 1.4 - y, d)) } }
    this.lift = damp(this.lift || 0, Math.max(0, need - pitch), 5, dt); pitch += this.lift
    const cp = Math.cos(pitch)
    this.at.set(x, y, z)
    const q = this.shake * this.shake * .32, w = performance.now() * .031
    cam.position.set(x - Math.sin(yaw) * cp * dist + Math.sin(w * 1.7) * q, y + Math.sin(pitch) * dist + Math.sin(w * 2.3) * q, z - Math.cos(yaw) * cp * dist)
    cam.fov = f?.fov ?? n.fov
    cam.lookAt(this.at)
    cam.near = Math.max(1, dist * .12); cam.far = 1100
    cam.updateProjectionMatrix()
  }
}
/** Grid column and row under a point on the screen. Walks the ray down until it
 *  meets the ground as it was first raised, or water standing over it. */
const O = new Vector3(), D = new Vector3()
export function pick(cam, nx, ny, land, reach, live = false) {
  O.setFromMatrixPosition(cam.matrixWorld)
  D.set(nx, ny, .5).unproject(cam).sub(O).normalize()
  const oz = reach * STEP
  const at = (x, z) => {
    const i = Math.round(64 - x / CELL), j = Math.round((z - oz) / CELL)
    if (i < 0 || j < 0 || i > 127 || j > 207) return -99
    const n = j * 128 + i
    return live ? land.ground[n] + land.water[n] : Math.max(land.first[n], land.ground[n])
  }
  let t = 10
  for (let k = 0; k < 900; k++) {
    const x = O.x + D.x * t, y = O.y + D.y * t, z = O.z + D.z * t, h = at(x, z)
    if (y < h) {
      let a = t - .5, b = t
      for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (O.y + D.y * m < at(O.x + D.x * m, O.z + D.z * m)) b = m; else a = m }
      return {x: 64 - (O.x + D.x * b) / CELL, y: (O.z + D.z * b - oz) / CELL, h: O.y + D.y * b}
    }
    if (y < -16) break
    t += .4
  }
  const g = (at(0, oz + 30) - O.y) / D.y
  return {x: 64 - (O.x + D.x * g) / CELL, y: (O.z + D.z * g - oz) / CELL, h: 0, miss: true}
}
export const spot = (x, y, h, reach, v = new Vector3()) => v.set((64 - x) * CELL, h, y * CELL + reach * STEP)
