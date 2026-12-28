// A small sculpting kit. Shapes are signed distances, blended like clay, then
// skinned with surface nets. Every shape names the bone it hangs from.
export const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  len: a => Math.hypot(a[0], a[1], a[2]),
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
export const smax = (a, b, k) => -smin(-a, -b, k)

export const ball = (c, r) => p => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r
export const egg = (c, r, rot) => {
  const inv = rot ? rotation(rot) : null
  return p => {
    let q = V.sub(p, c); if (inv) q = inv(q)
    const k0 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]), k1 = Math.hypot(q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2)
    return k0 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1
  }
}
/** Tapered limb from a to b. */
export const limb = (a, b, ra, rb) => {
  const d = V.sub(b, a), l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2
  return p => {
    const q = V.sub(p, a), t = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / l2, 0, 1)
    return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - mix(ra, rb, t)
  }
}
export const box = (c, s, r = .01, rot) => {
  const inv = rot ? rotation(rot) : null
  return p => {
    let q = V.sub(p, c); if (inv) q = inv(q)
    const x = Math.abs(q[0]) - s[0] + r, y = Math.abs(q[1]) - s[1] + r, z = Math.abs(q[2]) - s[2] + r
    return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r
  }
}
/** Torus lying flat round the y axis. */
export const ring = (c, R, r, squash = 1) => p => Math.hypot(Math.hypot(p[0] - c[0], p[2] - c[2]) - R, (p[1] - c[1]) / squash) - r
/** Inverse rotation from x, y, z angles in radians. */
export function rotation([x, y, z]) {
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z)
  return ([a, b, c]) => {
    [a, b] = [a * cz + b * sz, -a * sz + b * cz];
    [a, c] = [a * cy - c * sy, a * sy + c * cy];
    [b, c] = [b * cx + c * sx, -b * sx + c * cx]
    return [a, b, c]
  }
}

/** Finish codes the shader reads from the colour's fourth channel. */
export const PLAIN = 0, WOOD = 1, METAL = 2, FUR = 3, CLOTH = 4, STRAW = 5, SKIN = 6, STONE = 7, GLOW = 8, EYE = 9, LEATHER = 10

export class Sculpt {
  constructor(bones = ['root']) { this.bones = bones; this.parts = [] }
  /** `k` blends this part into the ones before it that share its `skin`. */
  add(d, color, {bone = this.bones[0], finish = PLAIN, k = 0, skin = null} = {}) {
    const b = this.bones.indexOf(bone)
    if (b < 0) throw Error('No bone ' + bone)
    this.parts.push({d, color: typeof color === 'function' ? color : () => color, bone: b, finish, k, skin: skin ?? this.parts.length})
    return this
  }
  dist(p) {
    let all = 1e9
    const skins = new Map()
    for (const s of this.parts) { const d = s.d(p), o = skins.get(s.skin); skins.set(s.skin, o === undefined ? d : smin(o, d, s.k)) }
    for (const v of skins.values()) all = Math.min(all, v)
    return all
  }
  build(lo, hi, cell) {
    const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), at = (x, y, z) => (z * n[1] + y) * n[0] + x
    const f = new Float32Array(n[0] * n[1] * n[2])
    // Coarse pass first: skip blocks that are clearly empty.
    const B = 4
    f.fill(1)
    for (let z = 0; z < n[2]; z += B) for (let y = 0; y < n[1]; y += B) for (let x = 0; x < n[0]; x += B) {
      const c = [lo[0] + (x + B / 2) * cell, lo[1] + (y + B / 2) * cell, lo[2] + (z + B / 2) * cell], d = this.dist(c)
      if (Math.abs(d) > cell * B * 1.6) { if (d < 0) for (let k = z; k < Math.min(z + B, n[2]); k++) for (let j = y; j < Math.min(y + B, n[1]); j++) f.fill(-1, at(x, j, k), at(Math.min(x + B, n[0]) - 1, j, k) + 1); continue }
      for (let k = z; k < Math.min(z + B, n[2]); k++) for (let j = y; j < Math.min(y + B, n[1]); j++) for (let i = x; i < Math.min(x + B, n[0]); i++) f[at(i, j, k)] = this.dist([lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell])
    }
    const id = new Int32Array(f.length).fill(-1), P = [], I = []
    for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
      let c = 0, s = [0, 0, 0], mask = 0
      const v = []
      for (let k = 0; k < 8; k++) { v[k] = f[at(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))]; if (v[k] < 0) mask |= 1 << k }
      if (mask === 0 || mask === 255) continue
      for (let a = 0; a < 8; a++) for (let e = 0; e < 3; e++) {
        const b = a | 1 << e
        if (b === a || (v[a] < 0) === (v[b] < 0)) continue
        const t = v[a] / (v[a] - v[b])
        s[0] += (a & 1) + (e === 0 ? t : 0); s[1] += (a >> 1 & 1) + (e === 1 ? t : 0); s[2] += (a >> 2) + (e === 2 ? t : 0); c++
      }
      id[at(x, y, z)] = P.length
      P.push([lo[0] + (x + s[0] / c) * cell, lo[1] + (y + s[1] / c) * cell, lo[2] + (z + s[2] / c) * cell])
    }
    for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
      const a = f[at(x, y, z)] < 0
      const quad = (b, q) => { if (a === b) return; if (q.some(i => i < 0)) return; if (a) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]) }
      quad(f[at(x + 1, y, z)] < 0, [id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)]])
      quad(f[at(x, y + 1, z)] < 0, [id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)]])
      quad(f[at(x, y, z + 1)] < 0, [id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)]])
    }
    const e = cell * .4
    const verts = P.map(p => {
      const g = [this.dist([p[0] + e, p[1], p[2]]) - this.dist([p[0] - e, p[1], p[2]]), this.dist([p[0], p[1] + e, p[2]]) - this.dist([p[0], p[1] - e, p[2]]), this.dist([p[0], p[1], p[2] + e]) - this.dist([p[0], p[1], p[2] - e])]
      const l = V.len(g) || 1, nrm = g.map(x => x / l)
      // Nearest part gives the colour, nearest two bones share the weight.
      let best = null, bd = 1e9
      const bone = new Map()
      for (const s of this.parts) { const d = s.d(p); if (d < bd) { bd = d; best = s } bone.set(s.bone, Math.min(bone.get(s.bone) ?? 1e9, d)) }
      const near = [...bone].sort((a, b) => a[1] - b[1]).slice(0, 2)
      const w1 = near[1] ? clamp(.5 - (near[1][1] - near[0][1]) / (cell * 9), 0, .5) : 0
      // Darken the creases: a cheap, soft occlusion baked with the mesh.
      let ao = 1
      for (const [h, w] of [[.02, .5], [.05, .35], [.11, .25]]) { const d = this.dist([p[0] + nrm[0] * h, p[1] + nrm[1] * h, p[2] + nrm[2] * h]); ao -= clamp((h - d) / h, 0, 1) * w * .62 }
      const c = best.color(p)
      return {p, n: nrm, c: c.map(x => x * mix(.42, 1, clamp(ao, 0, 1))), f: best.finish, b: [near[0][0], near[1]?.[0] ?? near[0][0]], w: w1}
    })
    return {verts, index: I}
  }
}

/** Pack meshes into one binary file with a JSON header. */
export function pack(models) {
  const head = {}, chunks = []
  let at = 0
  for (const [name, {mesh, bones, joints, lift}] of Object.entries(models)) {
    const n = mesh.verts.length, span = mesh.verts.reduce((m, v) => Math.max(m, Math.abs(v.p[0]), Math.abs(v.p[1]), Math.abs(v.p[2])), 0)
    const buf = Buffer.alloc(n * 20)
    mesh.verts.forEach((v, i) => {
      const o = i * 20
      v.p.forEach((x, k) => buf.writeInt16LE(Math.round(x / span * 32767), o + k * 2))
      buf.writeInt16LE(Math.round(v.w * 32767), o + 6)
      v.n.forEach((x, k) => buf.writeInt8(Math.round(x * 127), o + 8 + k))
      v.c.forEach((x, k) => buf.writeUInt8(clamp(Math.round(Math.sqrt(x) * 255), 0, 255), o + 12 + k))
      buf.writeUInt8(v.f * 16, o + 15); buf.writeUInt8(v.b[0], o + 16); buf.writeUInt8(v.b[1], o + 17)
    })
    const idx = n < 65536 ? Buffer.from(new Uint16Array(mesh.index).buffer) : Buffer.from(new Uint32Array(mesh.index).buffer)
    head[name] = {at, verts: n, index: mesh.index.length, wide: n >= 65536, span, bones, joints, lift}
    const pad = Buffer.alloc((4 - idx.length % 4) % 4)
    chunks.push(buf, idx, pad)
    at += buf.length + idx.length + pad.length
  }
  let json = Buffer.from(JSON.stringify(head))
  json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)])
  const len = Buffer.alloc(4); len.writeUInt32LE(json.length)
  return Buffer.concat([len, json, ...chunks])
}
