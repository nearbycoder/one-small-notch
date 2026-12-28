// Tamsin runs to wherever the spade is wanted, plants her boots and digs.
// Her body is posed by hand every frame; both hands reach for the shaft.
import * as T from '../../lib/three.js'
import {CELL} from './valley.js'
import {STEP} from './scenery.js'
import {solid, mesh, Rig} from './solid.js'
import {Face} from './face.js'
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1)
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const turn = (a, b, k, dt) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-k * dt))
export const SIZE = 2.8

export class Tamsin {
  constructor(stage, cast) {
    this.rig = new Rig(stage, cast.tamsin)
    this.mesh = this.rig.mesh
    this.mesh.scale.setScalar(SIZE)
    this.mat = solid(stage)
    this.spade = mesh(cast.spade.geo, this.mat)
    this.spade.scale.setScalar(SIZE * 1.12)
    this.face = new Face(stage); this.face.mesh.scale.setScalar(SIZE)
    this.rig.mat.uniforms.uFill.value = .55; this.face.mat.uniforms.uFill.value = .62
    this.rig.b.head.size = 1.17
    stage.solid.add(this.mesh, this.spade, this.face.mesh)
    this.awe = 0; this.eye = new T.Vector3()
    this.x = 70; this.y = 54; this.h = 40; this.yaw = 0; this.speed = 0; this.step = 0; this.dig = 0; this.joy = 0; this.look = 0; this.away = 9; this.idle = 0; this.stroke = 0
    this.tip = new T.Vector3(); this.q = new T.Quaternion(); this.tq = new T.Quaternion(); this.a = new T.Vector3(); this.b = new T.Vector3(); this.c = new T.Vector3(); this.inv = new T.Matrix4()
    this.reach = 0
  }
  cheer(t = 1.4) { this.joy = Math.max(this.joy, t) }
  /** The dam has just gone. First the shock of it, then the joy. */
  gasp() { this.awe = .55; this.next = 2.4 }
  /** hand: {x, y, down, live}; ground(x, y) gives height. */
  update(dt, time, hand, reach, ground, watch, wet, eye, front) {
    const b = this.rig.b, set = (n, ax, v) => b[n].q.setFromAxisAngle(ax, v), mul = (n, ax, v) => b[n].q.multiply(this.q.setFromAxisAngle(ax, v))
    if (reach !== this.reach) { this.reach = reach; this.x = hand.x + 5; this.y = Math.max(3, hand.y); this.h = ground(this.x, this.y); this.tx = this.ty = null; this.think = 0; if (wet(this.x, this.y) > .1) this.away = 9 }
    this.dig = damp(this.dig, hand.down ? 1 : 0, hand.down ? 16 : 5, dt)
    this.away = hand.down ? 0 : this.away + dt
    // Where to stand: dry ground beside the notch. If the water comes to her,
    // she finds somewhere better.
    this.think = (this.think || 0) - dt
    const called = hand.live && (hand.down || this.away < .8), soaked = wet(this.x, this.y) > .22
    if (this.think <= 0 && (called || soaked)) {
      this.think = hand.down ? .12 : .3
      const ox = called ? hand.x : this.x, oy = called ? hand.y : this.y, s = this.x >= ox ? 1 : -1; let low = 1e9
      for (let i = -9; i <= 9; i++) for (let j = -7; j <= 7; j++) {
        const x = clamp(ox + i * (called ? 1.15 : 2), 3, 124), y = clamp(oy + j * (called ? 1.3 : 2), 3, 202), away = Math.hypot(x - ox, y - oy)
        if (called && away < 4.2) continue
        const w = wet(x, y), g = ground(x, y), c = (w > .1 ? 60 + w * 40 : 0) + (called ? Math.abs(away - 5.2) * 1.4 + Math.abs(y - oy) * .5 + (Math.sign(x - ox) === s ? 0 : 1.5) : away * .8) + Math.hypot(x - this.x, y - this.y) * .12 - g * 1.5 + Math.abs(ground(x + 1, y) - g) * 5 + Math.max(0, oy - 1 - y) * .9
        if (c < low) { low = c; this.tx = x; this.ty = y }
      }
    }
    const tx = this.tx ?? this.x, ty = this.ty ?? this.y
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy), want = d > .5 ? Math.min(hand.down ? 95 : 46, d * 9) : 0
    this.speed = damp(this.speed, want, 14, dt)
    if (d > .02) { const m = Math.min(d, this.speed * dt); this.x += dx / d * m; this.y += dy / d * m }
    const g = ground(this.x, this.y), v = this.speed * CELL
    this.h = damp(this.h, g, g > this.h ? 22 : 12, dt)
    this.step += v * dt * 1.9 / SIZE * 2.2
    const run = clamp(v / 5, 0, 1), still = 1 - run
    const face = run > .25 && d > .8 ? Math.atan2(-dx, dy) : hand.live && this.away < 3 ? Math.atan2(-(hand.x - this.x), hand.y - this.y) : watch != null ? watch : .5
    if (this.awe > 0 && (this.awe -= dt) <= 0) this.joy = this.next
    // While she's jumping about she turns to share it with whoever is watching.
    const toEye = Math.atan2(eye.x - (64 - this.x) * CELL, eye.z - (this.y * CELL + reach * STEP)), party = this.joy > .25 && this.awe <= 0 && !hand.down
    this.yaw = turn(this.yaw, party ? toEye + .35 : this.awe > 0 && front != null ? front : face, party ? 7 : 12, dt)
    this.joy = Math.max(0, this.joy - dt)
    const joy = clamp(this.joy * 2, 0, 1) * still, hop = joy * Math.abs(Math.sin(time * 9)) * .30
    this.stroke += dt * (hand.down ? 15 : 0)
    const push = this.dig * still, beat = Math.sin(this.stroke), breath = Math.sin(time * 1.9)
    this.mesh.position.set((64 - this.x) * CELL, this.h + hop * SIZE, this.y * CELL + reach * STEP)
    this.mesh.rotation.y = this.yaw
    const s = Math.sin(this.step), c = Math.cos(this.step)
    b.hips.move.set(0, -Math.abs(s) * .02 * run - push * (.075 + beat * .012) + breath * .003, push * .02)
    set('hips', X, run * .16 + push * .22); mul('hips', Y, s * .12 * run)
    set('chest', X, run * .12 + push * (.40 + beat * .10) + breath * .012 - joy * .15); mul('chest', Y, -s * .2 * run + push * beat * .12)
    set('head', X, -run * .16 - push * .34 - joy * .25 + breath * .015); mul('head', Y, still * (1 - push) * (party ? -.3 : Math.sin(time * .43) * .32)); mul('head', Z, still * Math.sin(time * .31) * .05)
    set('hat', X, -Math.abs(c) * .05 * run + hop * .5); mul('hat', Z, Math.sin(time * 2.3) * .015)
    set('braid', X, .10 + run * (.7 + s * .25) + hop * 1.5); set('tail', X, run * (.5 + c * .3) + Math.sin(time * 1.4) * .08 + hop)
    for (const [k, u] of [['L', 1], ['R', -1]]) {
      const w = Math.sin(this.step + (u > 0 ? 0 : Math.PI)), w2 = Math.cos(this.step + (u > 0 ? 0 : Math.PI))
      set('leg' + k, X, -w * .85 * run - push * (u > 0 ? .75 : .10) - .02 - hop * (u > 0 ? 2.6 : .3)); mul('leg' + k, Z, u * (.05 + push * .16))
      set('shin' + k, X, (Math.max(0, w2) * 1.15 + .15) * run + push * (u > 0 ? .72 : .42) + hop * (u > 0 ? 3.2 : .6))
      set('foot' + k, X, -push * (u > 0 ? -.05 : .1) + w * .2 * run)
    }
    // The spade: at the hand while digging, else carried or leaned on.
    const S = this.spade, ang = this.yaw
    const hx = (64 - hand.x) * CELL, hz = hand.y * CELL + reach * STEP, hh = ground(hand.x, hand.y)
    this.mesh.updateMatrixWorld()
    this.rig.pose()
    const body = (x, y, z, o) => o.set(x, y, z).applyMatrix4(this.mesh.matrixWorld)
    const work = clamp(this.dig * 1.4, 0, 1)
    this.a.set(hx, hh - .25 - beat * .10, hz)
    body(-.30, run > .3 ? .42 : 0, run > .3 ? -.42 : .20, this.b); if (run <= .3) this.b.y = ground(this.x + Math.cos(ang) * 0, this.y) + .02
    if (joy > .1) body(-.42, 1.35, .1, this.b)
    this.tip.lerpVectors(this.b, this.a, work); S.position.copy(this.tip)
    // Shaft leans back toward her chest while she digs.
    body(0, .80, .20, this.c); const up = this.c.clone().sub(this.a).normalize()
    const carry = joy > .1 ? new T.Vector3(.1, 1, 0) : run > .3 ? new T.Vector3(0, .75, 1).applyAxisAngle(Y, ang) : new T.Vector3(0, 1, -.04).applyAxisAngle(Y, ang)
    const axis = carry.normalize().lerp(up, work).normalize()
    this.tq.setFromUnitVectors(Y, axis); this.q.setFromAxisAngle(Y, ang); S.quaternion.copy(this.tq).multiply(this.q)
    // Hands reach for the shaft.
    const L = 1.09 * SIZE * 1.12
    this.reachFor('R', this.tip.clone().addScaledVector(axis, L * (joy > .1 ? .35 : .99)), 1)
    if (work > .1 || run > .3) this.reachFor('L', this.tip.clone().addScaledVector(axis, L * (.56 + beat * .03)), Math.max(work, run > .3 ? .9 : 0))
    else { set('armL', Z, .16 + joy * 2.3); mul('armL', X, breath * .03 + .05); set('foreL', X, -.25 - joy * .4) }
    this.rig.pose()
    const F = this.face; F.mesh.position.copy(this.mesh.position); F.mesh.rotation.y = this.yaw
    F.update(dt, this.rig.out[this.rig.order.indexOf(b.head)], {x: this.awe > 0 ? 0 : Math.sin(time * .61) * .5 * still, y: push ? -.7 * push : this.awe > 0 ? .3 : 0, grin: party ? 1 : this.awe > 0 ? .5 : push * .2, brow: this.awe > 0 ? 1 : party ? .6 : 0, worry: push * .5})
  }
  /** Two-bone reach in the chest's space. */
  reachFor(k, world, w) {
    const r = this.rig, A = r.b['arm' + k], F = r.b['fore' + k], H = r.b['hand' + k], u = k === 'L' ? 1 : -1
    r.pose()
    this.inv.multiplyMatrices(this.mesh.matrixWorld, r.b.chest.world).invert()
    const goal = world.applyMatrix4(this.inv).sub(A.off), l1 = F.off.length(), l2 = H.off.length() + .02, d = clamp(goal.length(), .08, l1 + l2 - .004)
    const dir = goal.clone().normalize(), pole = new T.Vector3(u * .8, -.75, -.35), bend = pole.addScaledVector(dir, -pole.dot(dir)).normalize()
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA)
    const elbow = dir.clone().multiplyScalar(cosA * l1).addScaledVector(bend, sinA * l1), hand = dir.multiplyScalar(d)
    const qa = new T.Quaternion().setFromUnitVectors(F.off.clone().normalize(), elbow.clone().normalize())
    const fore = hand.sub(elbow).normalize().applyQuaternion(qa.clone().invert()), qf = new T.Quaternion().setFromUnitVectors(H.off.clone().normalize(), fore)
    A.q.slerp(qa, w); F.q.slerp(qf, w)
  }
}
