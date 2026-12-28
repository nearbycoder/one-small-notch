// The country around the staircase: mesas on the far side, falling ground on
// the near side, and the dry seabed running out to the horizon.
import * as T from '../../lib/three.js'
import {HEAD, LIGHT} from './glsl.js'
import {CLAYFN, W, H, CELL} from './valley.js'

export const STEP = 204 * CELL
export const REACHES = 4
const mix = (a, b, t) => a + (b - a) * t
const ramp = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = ramp(0, 1, x - i), v = ramp(0, 1, y - j)
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1
}
const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.1 + 5, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 9) * .12

/** `edges[r]` holds the heights down the left and right borders of reach r. */
export function outline(edges) {
  const at = (side, z) => {
    const r = Math.max(0, Math.min(REACHES - 1, Math.floor(z / STEP)))
    const y = Math.max(0, Math.min(H - 1, (z - r * STEP) / CELL))
    const i = Math.floor(y), e = edges[r][side], next = edges[r + 1]?.[side]
    let v = mix(e[i], e[Math.min(H - 1, i + 1)], y - i)
    if (next && y > 190) v = mix(v, next[0], ramp(190, 204, y))
    return v
  }
  return (X, Z) => {
    const half = 63.2 * CELL, end = STEP * REACHES + 1
    const zc = Math.max(0, Math.min(end - 1.5, Z))
    const sea = ramp(end - 60, end + 10, Z), out = -12.6 + noise(X * .13, Z * .13) * .16
    if (Math.abs(X) < half && Z > 0 && Z < end) return Math.min(at(0, zc), at(1, zc)) - 16
    const left = X > 0, t = Math.max(0, Math.abs(X) - half), n = fbm(X * .03, Z * .03), fine = fbm(X * .12, Z * .12)
    let edge = at(left ? 0 : 1, zc), h
    if (left) {
      // Mesas, a storey at a time.
      const k = (t + n * 11 + 2) / 13, step = Math.floor(k), f = k - step
      const tall = 5.4 * (1 - sea * .92)
      h = edge + Math.max(0, Math.min(5, step + ramp(.0, .22, f) - 1)) * tall + fine * .5
      h = mix(h, out + ramp(70, 160, t) * 14 * ramp(-.2, .3, n), sea)
    } else {
      const k = (t + n * 7 + 1) / 11, step = Math.floor(k), f = k - step
      h = edge - Math.min(3, step + ramp(.72, .98, f)) * 1.5 * (1 - sea) + fine * .4
      const far = ramp(48, 120, t + n * 20)
      h += Math.floor(far * 4 + .3 * n) * 4.6 * (1 - sea)
      h = mix(h, out, sea)
    }
    h = mix(edge, h, ramp(0, 3, t))
    if (Z <= 0.4) {
      const back = -Z, b = mix(edge, 47.4 + fine * .6 + ramp(8, 40, back) * (3 + n * 5), ramp(0, 3, back + t))
      h = Math.abs(X) < half ? mix(47.45, b, ramp(0, 6, back)) : mix(h, Math.max(h, b), ramp(0, 14, back))
    }
    if (Z > end) h = mix(h, out, ramp(0, 14, Z - end))
    return h
  }
}

const V = `in vec3 position;in vec3 normal;in float rim;uniform mat4 projectionMatrix,viewMatrix;out vec3 vPos;out vec3 vN;out float vR;
void main(){vPos=position;vN=normal;vR=rim;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
const F = `in vec3 vPos;in vec3 vN;in float vR;layout(location=0) out vec4 o0;uniform float uSea;uniform float uGrown;
${LIGHT}${CLAYFN}
void main(){vec3 n=normalize(vN);Clay c=clay(vPos,n,vR,0.,0.);
 float salt=smoothstep(-10.5,-12.,vPos.y);vec3 pan=mix(vec3(.62,.42,.33),vec3(.78,.62,.50),texture(tClay,vPos.xz*.035).a);
 pan*=1.-texture(tClay,vPos.xz*.03).b*.38;c.alb=mix(c.alb,pan,salt*.85);
 float g=uGrown*smoothstep(.35,.7,n.y)*smoothstep(.45,.75,texture(tClay,vPos.xz*.03+.5).a+.12);c.alb=mix(c.alb,vec3(.19,.25,.05),g*.85);
 vec3 v=normalize(uEye-vPos);float sh=shade(vPos,n);
 o0=vec4(haze(lit(c.alb,c.n,v,c.rough,.03,sh,c.ao*(.82+.18*n.y)),vPos),1.);}`

export class Scenery {
  constructor(stage, edges) {
    this.stage = stage
    this.height = outline(edges)
    const xs = [], zs = []
    for (let x = -410; x <= 440;) { xs.push(x); const a = Math.abs(x); x += a < 24 ? 3 : a < 60 ? 1.15 : a < 110 ? 2.4 : a < 200 ? 6 : 22 }
    for (let z = -70; z <= 1050;) { zs.push(z); z += z < 310 ? 1.25 : z < 420 ? 4 : 24 }
    const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), rim = new Float32Array(nx * nz), idx = []
    const y = new Float32Array(nx * nz)
    zs.forEach((z, j) => xs.forEach((x, i) => { y[j * nx + i] = this.height(x, z) }))
    const v = new T.Vector3()
    zs.forEach((z, j) => xs.forEach((x, i) => {
      const k = j * nx + i, l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), u = Math.max(0, j - 1), d = Math.min(nz - 1, j + 1)
      pos.set([x, y[k], z], k * 3)
      v.set(-(y[j * nx + r] - y[j * nx + l]) / (xs[r] - xs[l]), 1, -(y[d * nx + i] - y[u * nx + i]) / (zs[d] - zs[u])).normalize()
      nor.set([v.x, v.y, v.z], k * 3)
      const avg = (y[j * nx + l] + y[j * nx + r] + y[u * nx + i] + y[d * nx + i]) / 4
      rim[k] = Math.max(0, Math.min(1, (y[k] - avg) * .8))
      if (i < nx - 1 && j < nz - 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1)
    }))
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.BufferAttribute(nor, 3))
    g.setAttribute('rim', new T.BufferAttribute(rim, 1))
    g.setIndex(idx)
    const make = f => new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: HEAD + V, fragmentShader: HEAD + f, defines: stage.defines, uniforms: {...stage.shared, uSea: {value: 0}, uGrown: {value: 0}}, side: T.DoubleSide})
    this.mesh = new T.Mesh(g, make(F))
    this.mesh.userData.cast = make('layout(location=0) out vec4 o0;void main(){o0=vec4(1.);}')
    this.mesh.frustumCulled = false
    stage.solid.add(this.mesh)
  }
}
