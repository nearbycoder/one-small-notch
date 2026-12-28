// Tamsin's face. Eyes, lids, brows and mouth are small separate shapes that
// ride on her head, so she can blink, look, worry and grin.
import * as T from '../../lib/three.js'
import {solid, mesh} from './solid.js'
const B = {head: 0, look: 1, lids: 2, browL: 3, browR: 4, smile: 5, grin: 6}, SKIN = 6 * 16, EYE = 9 * 16, GLOW = 8 * 16, PLAIN = 11 * 16
const SK = [.66, .355, .215], INK = [.030, .020, .018]
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))

function build() {
  const pos = [], nor = [], col = [], bone = [], idx = []
  const put = (g, b, c, fin) => { const o = pos.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(...c.map(v => Math.round(Math.sqrt(v) * 255)), fin); bone.push(b, b) } for (const i of g.index.array) idx.push(i + o) }
  const egg = (x, y, z, a, b, c, w = 20, h = 14, turn = 0) => { const g = new T.SphereGeometry(1, w, h); g.scale(a, b, c); if (turn) g.rotateY(turn); g.translate(x, y, z); return g }
  const tube = (pts, r0, r1 = r0) => { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n = 14, g = new T.TubeGeometry(c, n, 1, 8, false), P = g.attributes.position, v = new T.Vector3(), q = new T.Vector3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const e = Math.sin(Math.PI * Math.min(1, Math.max(0, .06 + .88 * i / n))) ** .5, r = (r0 + (r1 - r0) * i / n) * e; for (let k = 0; k <= 8; k++) { const j = i * 9 + k; v.fromBufferAttribute(P, j).sub(q).multiplyScalar(r).add(q); P.setXYZ(j, v.x, v.y, v.z) } } return g }
  for (const x of [1, -1]) {
    const t = x * .32
    put(egg(x * .067, 1.228, .139, .0365, .043, .021, 22, 16, t), B.head, [.90, .87, .82], EYE)
    put(egg(x * .064, 1.227, .1500, .0235, .0290, .0125, 20, 14, t), B.look, [.075, .034, .016], EYE)
    put(egg(x * .0635, 1.227, .1545, .0130, .0165, .0092, 16, 12, t), B.look, [.008, .006, .006], EYE)
    put(egg(x * .064 - .009, 1.239, .1640, .0058, .0066, .0030, 10, 8), B.look, [1, 1, 1], GLOW)
    put(egg(x * .067, 1.228, .1400, .0395, .0460, .0250, 22, 16, t), B.lids, SK, SKIN)
    put(tube([[x * .030, 1.284, .158], [x * .066, 1.298, .154], [x * .106, 1.284, .130]], .0095, .0060), x > 0 ? B.browL : B.browR, INK, 3 * 16)
  }
  put(tube([[-.042, 1.142, .139], [-.022, 1.131, .149], [0, 1.128, .152], [.022, 1.131, .149], [.042, 1.142, .139]], .0058), B.smile, [.20, .045, .035], SKIN)
  // An open grin: dark behind, a row of teeth above, tongue below.
  const half = egg(0, 0, 0, .046, .040, .016, 22, 14), P = half.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > .008) P.setY(i, .008); half.translate(0, 1.140, .1400); half.computeVertexNormals(); put(half, B.grin, [.075, .012, .012], SKIN)
  put(egg(0, 1.1405, .1475, .037, .0085, .010, 18, 10), B.grin, [.92, .88, .80], EYE)
  put(egg(0, 1.1120, .1455, .024, .011, .010, 16, 10), B.grin, [.62, .16, .13], SKIN)
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(col), 4, true)); g.setAttribute('bone', new T.BufferAttribute(new Uint8Array(bone), 2)); g.setAttribute('weight', new T.BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1)); g.setIndex(idx)
  return g
}
export class Face {
  constructor(stage) {
    this.mat = solid(stage, {bones: 7}); this.mesh = mesh(build(), this.mat); this.mesh.frustumCulled = false; this.mesh.userData.cast = null
    this.m = new T.Matrix4(); this.k = new T.Matrix4(); this.v = {x: 0, y: 0, grin: 0, brow: 0, worry: 0, lid: 0}; this.blink = 2
  }
  /** head: the head bone's skinning matrix. want: {x, y, grin, brow, worry}. */
  update(dt, head, want) {
    const v = this.v, out = this.mat.uniforms.uBones.value, {m, k} = this
    for (const n of ['x', 'y']) v[n] = damp(v[n], want[n] || 0, 9, dt)
    for (const n of ['grin', 'brow', 'worry']) v[n] = damp(v[n], want[n] || 0, 11, dt)
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.4
    const shut = this.blink < 0 ? Math.sin(Math.min(1, -this.blink / .14) * Math.PI) : 0, lid = Math.max(shut, .20 + v.grin * .16 - v.brow * .16)
    const at = (i, x, y, z, sx, sy, sz, rz = 0) => { m.makeTranslation(x, y, z); if (rz) m.multiply(k.makeRotationZ(rz)); m.multiply(k.makeScale(sx, sy, sz)).multiply(k.makeTranslation(-x, -y, -z)); out[i].multiplyMatrices(head, m) }
    out[0].copy(head)
    out[1].multiplyMatrices(head, m.makeTranslation(v.x * .013, v.y * .012, -Math.abs(v.x) * .003))
    at(2, 0, 1.274, .139, 1, Math.max(.02, lid), 1)
    const up = v.brow * .020 - v.worry * .002
    m.makeTranslation(0, up, 0); at(3, .067, 1.29, .15, 1, 1, 1, v.worry * -.30 - .17); out[3].multiply(k.makeTranslation(0, up, 0)); at(4, -.067, 1.29, .15, 1, 1, 1, v.worry * .30 + .17); out[4].multiply(k.makeTranslation(0, up, 0))
    const g = v.grin; at(5, 0, 1.13, .145, g > .35 ? .001 : 1 + g * .3, g > .35 ? .001 : 1 + g * .8, g > .35 ? .001 : 1)
    at(6, 0, 1.146, .135, g > .35 ? .72 + g * .42 : .001, g > .35 ? .35 + g * .75 : .001, g > .35 ? 1 : .001)
  }
}
