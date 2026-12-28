// A small carpenter's kit. Machines and buildings are nailed together from
// bevelled boxes, turned posts and cut boards, then merged into one mesh.
import * as T from '../../lib/three.js'
export const PLAIN = 0, WOOD = 1, METAL = 2, FUR = 3, CLOTH = 4, STRAW = 5, SKIN = 6, STONE = 7, GLOW = 8, EYE = 9, LEATHER = 10, LEAF = 11
export const OAK = [.36, .185, .075], PALE = [.50, .30, .135], DARK = [.17, .085, .04], IRON = [.10, .09, .085], COPPER = [.52, .20, .085], BRASS = [.60, .40, .12],
  CLAYC = [.60, .235, .15], OCHRE = [.66, .33, .09], LIME = [.80, .66, .50], ROCK = [.42, .30, .24], ROSE = [.54, .175, .115], RED = [.42, .055, .035], TEAL = [.03, .30, .29], CREAM = [.80, .68, .50], GLASS = [1, .72, .35]
let seed = 1
export const rnd = () => (seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((seed ^ seed >>> 13) >>> 0) / 4294967296)
export const reseed = n => { seed = n | 0 || 1 }

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.m = new T.Matrix4(); this.stack = [] }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    this.stack.push(this.m.clone())
    this.m.multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s)))
    return this
  }
  pop() { this.m = this.stack.pop(); return this }
  add(pos, nor, idx, col, fin) {
    const base = this.p.length / 3, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(this.m)
    for (let k = 0; k < pos.length; k += 3) {
      v.set(pos[k], pos[k + 1], pos[k + 2]).applyMatrix4(this.m); this.p.push(v.x, v.y, v.z)
      v.set(nor[k], nor[k + 1], nor[k + 2]).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z)
      this.c.push(Math.sqrt(col[0]) * 255, Math.sqrt(col[1]) * 255, Math.sqrt(col[2]) * 255, fin * 16)
    }
    // Faces are wound to agree with their normals, whatever the caller did.
    const P = this.p, N = this.n, a = new T.Vector3(), b = new T.Vector3()
    for (let k = 0; k < idx.length; k += 3) {
      const [i, j, l] = [base + idx[k], base + idx[k + 1], base + idx[k + 2]].map(q => q * 3)
      a.set(P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2]); b.set(P[l] - P[i], P[l + 1] - P[i + 1], P[l + 2] - P[i + 2]); a.cross(b)
      const ok = a.x * (N[i] + N[j] + N[l]) + a.y * (N[i + 1] + N[j + 1] + N[l + 1]) + a.z * (N[i + 2] + N[j + 2] + N[l + 2]) >= 0
      this.i.push(i / 3, (ok ? j : l) / 3, (ok ? l : j) / 3)
    }
    return this
  }
  /** A bevelled box, centred. */
  box(w, h, d, col = OAK, fin = WOOD, b = Math.min(w, h, d) * .12) {
    const x = w / 2, y = h / 2, z = d / 2, P = [], N = [], I = [], t = .9 + rnd() * .2, c = col.map(v => v * t)
    const quad = (a, b2, c2, d2, n) => { const k = P.length / 3; P.push(...a, ...b2, ...c2, ...d2); for (let i = 0; i < 4; i++) N.push(...n); I.push(k, k + 1, k + 2, k, k + 2, k + 3) }
    for (const s of [1, -1]) {
      quad([s * x, -y + b, -s * (z - b) * -1], [s * x, -y + b, -s * (z - b)], [s * x, y - b, -s * (z - b)], [s * x, y - b, s * (z - b)], [s, 0, 0])
      quad([-(x - b), s * y, s * (z - b)], [x - b, s * y, s * (z - b)], [x - b, s * y, -s * (z - b)], [-(x - b), s * y, -s * (z - b)], [0, s, 0])
      quad([-s * (x - b), -y + b, s * z], [s * (x - b), -y + b, s * z], [s * (x - b), y - b, s * z], [-s * (x - b), y - b, s * z], [0, 0, s])
      for (const q of [1, -1]) {
        const r = Math.SQRT1_2
        quad([s * x, q * (y - b), z - b], [s * x, q * (y - b), -z + b], [s * (x - b), q * y, -z + b], [s * (x - b), q * y, z - b], [s * r, q * r, 0])
        quad([s * x, -y + b, q * (z - b)], [s * x, y - b, q * (z - b)], [s * (x - b), y - b, q * z], [s * (x - b), -y + b, q * z], [s * r, 0, q * r])
        quad([-x + b, s * y, q * (z - b)], [x - b, s * y, q * (z - b)], [x - b, s * (y - b), q * z], [-x + b, s * (y - b), q * z], [0, s * r, q * r])
        for (const e of [1, -1]) { const k = P.length / 3, m = 1 / Math.sqrt(3); P.push(s * x, q * (y - b), e * (z - b), s * (x - b), q * y, e * (z - b), s * (x - b), q * (y - b), e * z); for (let i = 0; i < 3; i++) N.push(s * m, q * m, e * m); I.push(k, k + 1, k + 2) }
      }
    }
    return this.add(P, N, I, c, fin)
  }
  /** A turned post along y from 0 to h; radii may differ. */
  post(r0, r1, h, col = OAK, fin = WOOD, n = 12, cap = true) {
    const P = [], N = [], I = [], sl = (r0 - r1) / h
    for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a); P.push(c * r0, 0, s * r0, c * r1, h, s * r1); N.push(c, sl, s, c, sl, s); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3) }
    if (cap) for (const [y, r, d] of [[0, r0, -1], [h, r1, 1]]) { if (r < .001) continue; const k = P.length / 3; P.push(0, y, 0); N.push(0, d, 0); for (let i = 0; i <= n; i++) { const a = i / n * 6.28318; P.push(Math.cos(a) * r, y, Math.sin(a) * r); N.push(0, d, 0); if (i < n) d > 0 ? I.push(k, k + i + 2, k + i + 1) : I.push(k, k + i + 1, k + i + 2) } }
    return this.add(P, N, I, col, fin)
  }
  /** A round beam between two points. */
  beam(a, b, r = .05, col = OAK, fin = WOOD, n = 8, r1 = r) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), h = d.length()
    this.stack.push(this.m.clone())
    this.m.multiply(new T.Matrix4().compose(A, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.divideScalar(h)), new T.Vector3(1, 1, 1)))
    this.post(r, r1, h, col, fin, n)
    return this.pop()
  }
  /** A square timber between two points. */
  plank(a, b, w = .12, t = .06, col = OAK, fin = WOOD, roll = 0) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), h = d.length()
    this.stack.push(this.m.clone())
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.divideScalar(h)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), roll))
    this.m.multiply(new T.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)))
    this.box(w, h, t, col, fin)
    return this.pop()
  }
  /** Spin a profile of [radius, height] points round y. */
  lathe(pts, col, fin = PLAIN, n = 20) {
    const P = [], N = [], I = [], m = pts.length
    for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a); pts.forEach(([r, y], k) => { const p = pts[Math.max(0, k - 1)], q = pts[Math.min(m - 1, k + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; P.push(c * r, y, s * r); N.push(c * dy / l, -dx / l, s * dy / l) }) }
    for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + m; I.push(a, a + 1, b, b, a + 1, b + 1) }
    return this.add(P, N, I, col, fin)
  }
  /** Pipe along a list of points. */
  pipe(pts, r, col = COPPER, fin = METAL, n = 10) {
    const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), false, 'catmullrom', .2), g = new T.TubeGeometry(c, pts.length * 7, r, n)
    return this.add([...g.attributes.position.array], [...g.attributes.normal.array], [...g.index.array], col, fin)
  }
  stone(x, y, z, r, col = ROCK, fin = STONE) {
    const g = new T.IcosahedronGeometry(1, 2), a = g.attributes.position, P = [], N = [], I = [], k = rnd() * 99
    for (let i = 0; i < a.count; i++) { const v = new T.Vector3().fromBufferAttribute(a, i), q = 1 + Math.sin(v.x * 2.7 + k) * .13 + Math.sin(v.y * 3.3 + k * 2) * .10 + Math.sin(v.z * 3.1 + k * 3) * .12; P.push(v.x * q, v.y * q * .78, v.z * q); N.push(v.x, v.y, v.z); I.push(i) }
    this.push(x, y, z, 0, rnd() * 6, 0, r); this.add(P, N, I, col.map(v => v * (.85 + rnd() * .3)), fin); return this.pop()
  }
  geo() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3))
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.n), 3))
    g.setAttribute('color', new T.BufferAttribute(new Uint8Array(this.c.map(v => Math.max(0, Math.min(255, v)))), 4, true))
    g.setIndex(this.i)
    return g
  }
}

// ---- Machines. Each stands at the middle of a lip, water running toward +z. ----
export function wheelFrame() {
  const k = new Kit()
  for (const s of [1, -1]) {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.push(s * (1.02 + (j - .5) * .30), -1.35 + i * .34, .55 + (i & 1 ? .08 : -.05)).box(.31, .33, .62 - i * .06, LIME.map(v => v * .72), STONE, .05).pop()
    k.plank([s * 1.0, -.45, .55], [s * 1.0, 1.0, .55], .26, .26, OAK)
    k.plank([s * 1.0, .35, .55], [s * 1.0, -.42, 1.35], .16, .16, DARK)
    k.push(s * 1.0, .46, .55).box(.34, .24, .42, DARK).pop()
    k.beam([s * .78, .46, .55], [s * 1.24, .46, .55], .085, IRON, METAL, 10)
  }
  k.plank([-1.25, 1.08, .55], [1.25, 1.08, .55], .22, .20, OAK, WOOD, 0)
  return k.geo()
}
export function wheelTurn() {
  // Spins about x, centred on the axle.
  const k = new Kit(), R = 1.32, n = 12
  for (const s of [.60, -.60]) {
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28318, b = (i + 1) / 24 * 6.28318; k.plank([s, Math.cos(a) * R, Math.sin(a) * R], [s, Math.cos(b) * R, Math.sin(b) * R], .09, .20, i & 1 ? OAK : PALE, WOOD, 0) }
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28318; k.plank([s, Math.cos(a) * .12, Math.sin(a) * .12], [s, Math.cos(a) * R, Math.sin(a) * R], .09, .13, PALE) }
    k.beam([s - .08, 0, 0], [s + .08, 0, 0], .20, IRON, METAL, 14)
  }
  for (let i = 0; i < n; i++) { const a = i / n * 6.28318; k.push(0, Math.cos(a) * (R - .14), Math.sin(a) * (R - .14), a + .28).box(1.16, .50, .055, i % 3 ? OAK : PALE).pop() }
  k.beam([-.95, 0, 0], [.95, 0, 0], .10, DARK, WOOD, 12)
  return k.geo()
}
export function gateFrame() {
  const k = new Kit()
  for (const s of [1, -1]) {
    k.push(s * 1.55, .12, 0).box(.42, 2.0, .46, OAK).pop()
    k.push(s * 1.55, 1.18, 0).box(.52, .14, .56, DARK).pop()
    for (let i = 0; i < 3; i++) k.push(s * (1.86 + (i & 1) * .07), -.85 + i * .33, (i - 1) * .05).box(.42, .32, .66, LIME.map(v => v * .7), STONE, .05).pop()
  }
  k.plank([-1.82, .98, 0], [1.82, .98, 0], .26, .30, OAK)
  k.push(0, 1.12, 0).post(.12, .10, .2, IRON, METAL).pop()
  return k.geo()
}
export function gateBoard() {
  const k = new Kit()
  for (let i = 0; i < 6; i++) k.push(-1.12 + i * .45, -.10, 0).box(.43, 1.25, .13, i & 1 ? OAK : PALE).pop()
  for (const y of [-.45, .30]) k.push(0, y, .09).box(2.66, .13, .06, IRON, METAL).pop()
  k.beam([0, .45, 0], [0, 1.75, 0], .055, IRON, METAL, 10)
  k.beam([-.34, 1.72, 0], [.34, 1.72, 0], .05, PALE, WOOD, 8)
  return k.geo()
}
export function bucketFrame() {
  const k = new Kit()
  for (const s of [1, -1]) {
    k.plank([s * 1.35, -1.0, -.42], [s * 1.12, 1.32, .30], .20, .20, OAK)
    k.plank([s * 1.35, -1.6, 1.10], [s * 1.12, 1.32, .30], .20, .20, OAK)
    k.push(s * 1.12, 1.22, .30).box(.28, .34, .34, DARK).pop()
    k.beam([s * .92, 1.05, .30], [s * 1.30, 1.05, .30], .07, IRON, METAL)
  }
  k.plank([-1.3, 1.36, .30], [1.3, 1.36, .30], .20, .18, PALE)
  return k.geo()
}
export function bucketTub() {
  // Swings about x at the origin.
  const k = new Kit(), n = 16
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.28318, r = .72; k.push(Math.cos(a) * r, -.62, Math.sin(a) * r, 0, Math.PI / 2 - a, 0).push(0, 0, 0, -.12).box(.29, .92, .075, i % 3 ? PALE : OAK).pop().pop() }
  k.push(0, -1.04, 0).post(.66, .66, .07, DARK, WOOD, 16).pop()
  for (const [y, r] of [[-.33, .815], [-.88, .735]]) k.push(0, y, 0).lathe([[r - .03, -.05], [r, -.05], [r, .05], [r - .03, .05]], IRON, METAL, 24).pop()
  for (const s of [1, -1]) k.plank([s * .80, -.35, 0], [s * .90, .05, 0], .10, .12, IRON, METAL)
  k.beam([-1.0, 0, 0], [-.8, 0, 0], .06, IRON, METAL).beam([.8, 0, 0], [1.0, 0, 0], .06, IRON, METAL)
  return k.geo()
}
export function sticks() {
  const k = new Kit(); reseed(77)
  for (let i = 0; i < 46; i++) {
    const x = (rnd() - .5) * 3.0, y = rnd() * .8, z = (rnd() - .5) * .7 * (1.2 - y), a = (rnd() - .5) * .9 + (rnd() < .3 ? 1.3 : 0), l = .7 + rnd() * .8, r = .035 + rnd() * .045
    const dx = Math.cos(a) * l * .5, dz = Math.sin(a) * l * .5, dy = (rnd() - .4) * .35
    k.beam([x - dx, y - .12 - dy, z - dz], [x + dx, y - .12 + dy, z + dz], r, [DARK, OAK, PALE, [.25, .15, .08]][i & 3], WOOD, 6, r * .6)
    if (i % 9 === 0) for (let j = 0; j < 4; j++) k.push(x + dx, y + dy, z + dz, rnd() * 3, rnd() * 6, 0).add([0, 0, 0, .07, .1, 0, 0, .24, 0, -.07, .1, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 1, 2, 0, 2, 3], [.13, .25, .04], LEAF).pop()
  }
  return k.geo()
}
/** Hob's end of the conversation: a brass horn on a copper pipe. */
export function speakingPipe() {
  const k = new Kit()
  k.pipe([[0, -1.2, 0], [0, 1.2, 0], [0, 2.0, 0], [.10, 2.42, 0], [.42, 2.58, 0]], .13)
  for (const y of [.1, 1.3]) k.push(0, y, 0).post(.19, .19, .16, BRASS, METAL, 14).pop()
  k.push(.42, 2.58, 0, 0, 0, -1.35).lathe([[.12, 0], [.14, .15], [.20, .32], [.33, .48], [.52, .58], [.55, .56], [.34, .44], [.18, .28], [.10, .1]], BRASS, METAL, 22).pop()
  k.push(0, -.05, 0).stone(.2, -.2, .25, .3).stone(-.25, -.2, -.1, .34).stone(.05, -.22, -.35, .28).pop()
  return k.geo()
}
/** The Oke house: limewash, a crooked roof, washing on the line. */
export function house() {
  const k = new Kit(); reseed(5)
  const wall = [.74, .56, .40]
  k.push(0, .95, 0).box(3.3, 2.1, 2.5, wall, PLAIN, .10).pop()
  k.push(-2.1, .62, .1).box(1.5, 1.45, 1.9, wall.map(v => v * .93), PLAIN, .10).pop()
  k.push(0, .02, 0).box(3.5, .34, 2.7, ROCK, STONE).pop()
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) k.push(-1.72 + j * .43 + (i & 1 ? .1 : 0), 2.95 - i * .205 + (rnd() - .5) * .03, s * (.12 + i * .275), s * .64, 0, (rnd() - .5) * .06).box(.44, .06, .40, [CLAYC, ROSE, [.50, .20, .12]][(i + j) % 3], PLAIN, .02).pop()
  for (let i = 0; i < 2; i++) k.push(i ? 1.62 : -1.62, 2.0, 0).add([0, 0, 1.24, 0, 0, -1.24, 0, .92, 0, 0, 0, 1.24, 0, 0, -1.24, 0, .92, 0], [1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0], [0, 1, 2, 3, 5, 4], wall, PLAIN).pop()
  k.push(-2.1, 1.42, .1, 0, 0, .17).box(1.75, .10, 2.1, ROSE, PLAIN).pop()
  k.push(.95, 3.0, -.45).box(.48, 1.3, .48, ROCK, STONE).pop().push(.95, 3.7, -.45).box(.6, .14, .6, ROSE, PLAIN).pop()
  // Door faces the valley; windows glow.
  k.push(-.55, .78, 1.27).box(.74, 1.5, .10, TEAL, WOOD).pop().push(-.55, 1.6, 1.30).box(1.0, .15, .14, DARK).pop().push(-.28, .78, 1.34).box(.07, .07, .06, BRASS, METAL).pop()
  for (const [x, y, z, r] of [[.75, 1.05, 1.27, 0], [1.67, 1.1, .3, Math.PI / 2], [-2.1, .8, 1.06, 0]]) k.push(x, y, z, 0, r).box(.62, .62, .05, GLASS, GLOW).box(.70, .07, .10, DARK).box(.07, .70, .10, DARK).push(0, -.36, .06).box(.8, .09, .16, DARK).pop().push(0, .36, .02).box(.8, .08, .12, DARK).pop().pop()
  for (const x of [2.3, 4.6]) k.beam([x, -.3, .5], [x, 1.7, .5], .06, OAK)
  k.beam([2.3, 1.62, .5], [4.6, 1.62, .5], .016, CREAM, CLOTH, 4)
  ;[RED, CREAM, TEAL, OCHRE].forEach((c, i) => k.push(2.68 + i * .5, 1.26, .5, (rnd() - .5) * .2).box(.38, .66 - (i & 1) * .15, .03, c, CLOTH, .008).pop())
  return k.geo()
}
export function lighthouse() {
  const k = new Kit(), h = 9.4; reseed(9)
  const wid = y => 1.75 - .72 * y / h
  for (let i = 0; i < 6; i++) { const a = i * h / 6, b = (i + 1) * h / 6; k.push(0, a, 0).post(wid(a), wid(b), b - a, i & 1 ? [.50, .11, .07] : [.80, .68, .54], PLAIN, 24, false).pop() }
  k.push(0, h, 0).post(1.42, 1.42, .22, ROCK, STONE, 24).pop()
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28318; k.beam([Math.cos(a) * 1.33, h + .2, Math.sin(a) * 1.33], [Math.cos(a) * 1.33, h + .85, Math.sin(a) * 1.33], .025, IRON, METAL, 5) }
  k.push(0, h + .85, 0).lathe([[1.30, -.03], [1.36, -.03], [1.36, .03], [1.30, .03]], IRON, METAL, 28).pop()
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28318; k.beam([Math.cos(a) * .80, h + .2, Math.sin(a) * .80], [Math.cos(a) * .80, h + 1.75, Math.sin(a) * .80], .05, IRON, METAL, 6) }
  k.push(0, h + 1.72, 0).lathe([[1.0, 0], [.98, .10], [.72, .55], [.30, .92], [.08, 1.05], [.05, 1.35], [0, 1.36]], RED, PLAIN, 20).pop()
  k.push(0, .85, 1.66, -.07).box(.72, 1.5, .16, TEAL, WOOD).pop()
  for (let i = 0; i < 3; i++) { const y = 3 + i * 2.2, a = .9 + i * 1.6; k.push(Math.sin(a) * wid(y), y, Math.cos(a) * wid(y), 0, a).box(.42, .66, .10, DARK, PLAIN).pop() }
  k.push(-2.5, .55, .5).box(2.2, 1.7, 1.7, [.68, .52, .40], PLAIN).pop().push(-2.5, 1.5, .5, 0, 0, .2).box(2.4, .12, 1.9, ROSE, PLAIN).pop()
  for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, r = 2.3 + rnd() * 1.6; k.stone(Math.cos(a) * r, -.1 - rnd() * .3, Math.sin(a) * r, .4 + rnd() * .5) }
  return k.geo()
}
export function lamp() { const k = new Kit(); k.lathe([[.0, 0], [.32, .06], [.44, .4], [.44, .8], [.32, 1.12], [0, 1.2]], GLASS, GLOW, 16); return k.geo() }
export function boat() {
  const k = new Kit()
  const hull = (t, s) => { const w = Math.sin(Math.min(1, t * 1.15 + .12) * Math.PI) ** .6 * .85; return [[0, -.6 + .35 * Math.abs(t - .5), (t - .5) * 4.4], [s * w * .65, -.35, (t - .5) * 4.5], [s * w, .25 + .4 * Math.abs(t - .5) ** 2 * 4, (t - .5) * 4.9]] }
  for (const s of [1, -1]) for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { const a = hull(i / 12, s), b = hull((i + 1) / 12, s), P = [...a[j], ...b[j], ...b[j + 1], ...a[j + 1]]; const n = new T.Vector3(...b[j]).sub(new T.Vector3(...a[j])).cross(new T.Vector3(...a[j + 1]).sub(new T.Vector3(...a[j]))).normalize().multiplyScalar(s > 0 ? -1 : 1); if (n.x * s < 0) n.negate(); k.add(P, [...n, ...n, ...n, ...n], [0, 1, 2, 0, 2, 3], j ? [.12, .26, .26] : OAK, WOOD) }
  k.plank([-.8, .15, .2], [.8, .15, .2], .4, .07, PALE).plank([-.65, .2, -1.2], [.65, .2, -1.2], .4, .07, PALE).beam([0, -.4, .7], [.25, 3.1, .6], .07, OAK).beam([-.7, 2.5, .62], [1.0, 2.75, .62], .045, OAK)
  return k.geo()
}
/** Arches, stairs and a cistern head from the drowned-dry city. */
export function arch() {
  const k = new Kit(), S = [.62, .44, .31]
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) k.push(s * 1.15, .3 + i * .5, 0).box(.56, .49, .62, S, STONE, .05).pop()
  for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * Math.PI; k.push(Math.cos(a) * 1.2, 2.55 + Math.sin(a) * 1.2, 0, 0, 0, a - Math.PI / 2).box(.50, .56, .64, S, STONE, .05).pop() }
  k.push(0, 4.08, 0).box(3.3, .28, .8, S.map(v => v * .85), STONE).pop()
  return k.geo()
}
export function tower() {
  const k = new Kit(), S = [.64, .42, .29]
  k.push(0, 1.6, 0).box(2.2, 4.4, 2.2, S, PLAIN, .12).pop().push(0, 3.95, 0).box(2.5, .3, 2.5, ROCK, STONE).pop().push(0, 4.7, 0).box(1.6, 1.3, 1.6, S, PLAIN, .1).pop()
  k.push(0, 5.35, 0).lathe([[1.0, 0], [.96, .3], [.7, .72], [.3, .98], [0, 1.05]], TEAL, METAL, 20).pop()
  for (const r of [0, 1, 2, 3]) k.push(0, 0, 0, 0, r * Math.PI / 2).push(0, 2.7, 1.1).box(.5, .9, .1, DARK, PLAIN).pop().push(.6, 1.3, 1.1).box(.36, .6, .1, DARK, PLAIN).pop().push(-.55, 1.5, 1.1).box(.36, .6, .1, r & 1 ? GLASS : DARK, r & 1 ? GLOW : PLAIN).pop().pop()
  return k.geo()
}
export function hut(v = 0) {
  const k = new Kit(), W = [[.72, .47, .32], [.78, .60, .42], [.62, .33, .22]][v % 3]; reseed(20 + v)
  k.push(0, .7, 0).box(2.2, 1.9, 1.9, W, PLAIN, .12).pop().push(0, 1.72, 0).box(2.45, .2, 2.15, W.map(q => q * .8), PLAIN, .06).pop()
  if (v & 1) k.push(.35, 2.2, -.1).box(1.2, .9, 1.2, W.map(q => q * 1.06), PLAIN, .1).pop()
  for (let i = -2; i < 3; i++) k.beam([i * .42, 1.45, 1.15], [i * .42, 1.45, .7], .06, OAK, WOOD, 6)
  k.push(-.45, .55, .96).box(.62, 1.2, .08, [TEAL, RED, OAK][v % 3], WOOD).pop().push(.5, .95, .96).box(.44, .44, .06, GLASS, GLOW).box(.5, .06, .1, DARK).pop()
  k.push(1.3, .15, .7).lathe([[.12, -.2], [.26, 0], [.28, .22], [.14, .42], [.18, .5]], ROSE, PLAIN, 14).pop()
  return k.geo()
}
// ---- Trees, one for each kind of pod ----
function leaves(k, x, y, z, rx, ry, n, cols, size) {
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - u * u), r = .72 + rnd() * .32, d = new T.Vector3(q * Math.cos(a), u, q * Math.sin(a))
    k.stack.push(k.m.clone())
    k.m.multiply(new T.Matrix4().compose(new T.Vector3(x + d.x * rx * r, y + d.y * ry * r, z + d.z * rx * r), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), d.clone().add(new T.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(1.3)).normalize()).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), rnd() * 6)), new T.Vector3(1, 1, 1)))
    const s = size * (.7 + rnd() * .6), c = cols[Math.floor(rnd() * cols.length)], t = .62 + .5 * (d.y * .5 + .5), base = k.p.length
    k.add([0, -s, 0, s * .55, 0, .05, 0, s, 0, -s * .55, 0, .05], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 1, 2, 0, 2, 3], c.map(v => v * t), LEAF)
    k.pop()
    // Round, soft shading: normals point out from the crown.
    const nn = d.clone().multiplyScalar(.8).add(new T.Vector3(0, .35, 0)).normalize()
    for (let j = 0; j < 4; j++) k.n.splice(base + j * 3, 3, nn.x, nn.y, nn.z)
  }
}
export function tree(kind) {
  const k = new Kit(); reseed(300 + kind)
  if (kind === 0) {
    // Apricot.
    k.pipe([[0, -.4, 0], [.05, .5, 0], [-.08, 1.1, .05]], .13, [.20, .11, .07], WOOD, 8)
    for (const [x, y, z] of [[.7, 1.9, .2], [-.7, 2.0, -.1], [.05, 2.4, -.5], [0, 2.1, .65]]) k.beam([-.06, 1.05, .03], [x * .8, y - .2, z * .8], .08, [.20, .11, .07], WOOD, 6, .03), leaves(k, x, y, z, .72, .6, 74, [[.15, .26, .04], [.22, .34, .06], [.28, .38, .07]], .17)
    for (let i = 0; i < 16; i++) { const a = i * 2.4; k.push(Math.cos(a) * (.5 + rnd() * .75), 1.65 + rnd() * .85, Math.sin(a) * (.5 + rnd() * .6)).lathe([[0, -.085], [.07, -.05], [.09, 0], [.07, .06], [0, .085]], [.85, .33, .05], PLAIN, 7).pop() }
  } else if (kind === 1) {
    // Date palm.
    const pts = []; for (let i = 0; i < 7; i++) pts.push([Math.sin(i * .35) * .28, -.4 + i * .52, i * .03]); k.pipe(pts, .13, [.27, .16, .09], WOOD, 9)
    for (let i = 0; i < 15; i++) {
      const a = i * 2.399, up = i < 6 ? .9 : .25, c = Math.cos(a), s = Math.sin(a); let p = [.24, 2.72, .18]
      for (let j = 0; j < 7; j++) { const e = up - j * .27, q = [p[0] + c * .28, p[1] + e * .26, p[2] + s * .28], w = .24 * Math.sin((j + 1) / 8 * Math.PI) + .04; k.add([p[0] - s * w, p[1] - .08, p[2] + c * w, p[0], p[1], p[2], p[0] + s * w, p[1] - .08, p[2] - c * w, q[0] - s * w * .9, q[1] - .08, q[2] + c * w * .9, q[0], q[1], q[2], q[0] + s * w * .9, q[1] - .08, q[2] - c * w * .9], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4], [[.16, .27, .06], [.21, .32, .08]][j & 1], LEAF); p = q }
    }
    for (let i = 0; i < 3; i++) k.stone(.24 + Math.cos(i * 2.1) * .22, 2.5, .18 + Math.sin(i * 2.1) * .22, .16, [.48, .20, .05], PLAIN)
  } else {
    // Tamarisk, all pink plumes.
    for (let i = 0; i < 7; i++) { const a = i * .9, x = Math.cos(a) * .62, z = Math.sin(a) * .62, h = 1.5 + (i % 3) * .35; k.beam([x * .1, -.3, z * .1], [x, h, z], .06, [.24, .11, .08], WOOD, 6, .02); leaves(k, x * 1.15, h + .15, z * 1.15, .42, .62, 52, [[.62, .22, .24], [.72, .34, .32], [.26, .34, .12]], .13) }
  }
  return k.geo()
}
