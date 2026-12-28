// Droplets, clods, dust, foam mist and the small bright things that say
// something good just happened. One pooled buffer of soft points.
import * as T from '../../lib/three.js'
import {HEAD, LIGHT} from './glsl.js'
import {CELL} from './valley.js'
import {STEP} from './scenery.js'
const N = 2600
const V = `in vec3 position;in vec4 aLook;in vec3 aTint;uniform mat4 projectionMatrix,viewMatrix;uniform vec2 uRes;out vec4 vL;out vec3 vC;out vec3 vPos;
void main(){vPos=position;vL=aLook;vC=aTint;vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(aLook.x*projectionMatrix[1][1]*uRes.y*.5/-p.z,180.);}`
const F = `in vec4 vL;in vec3 vC;in vec3 vPos;layout(location=0) out vec4 o0;${LIGHT}
void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float a=vL.y;vec3 c;
 if(vL.z<.5){vec3 n=vec3(q.x,-q.y,sqrt(max(0.,1.-r)));float s=spow(max(0.,dot(n,unit(vec3(-.5,.7,.5)))),8.);c=mix(vec3(.55,.86,.84),vec3(1.),.5+.5*n.y)*(uSunCol*.30+ambient(vec3(0.,1.,0.))*.5)+s*1.6;a*=1.-smoothstep(.6,1.,r);}
 else if(vL.z<1.5){c=vC*(uSunCol*.42*(.6-.4*q.y)+ambient(vec3(0.,1.,0.))*.7);a*=(1.-smoothstep(.7,1.,r));}
 else if(vL.z<2.5){c=vC*(uSunCol*.33+ambient(vec3(0.,1.,0.))*.6);float w=.62+.38*sin(q.x*5.+vPos.x*3.)*sin(q.y*4.+vPos.z*3.);a*=(1.-r)*(1.-r)*w;}
 else{float w=max(0.,1.-abs(q.x*q.y)*22.-r*.7)+exp(-r*9.);c=vC*3.2;a*=clamp(w,0.,1.);}
 o0=vec4(haze(c,vPos),a);}`
export class Spray {
  constructor(stage) {
    this.stage = stage
    this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.look = new Float32Array(N * 4); this.tint = new Float32Array(N * 3); this.s = Array.from({length: N}, () => ({t: 1, life: 0, size: 0, g: 0, drag: 0, floor: -99, alpha: 1}))
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('aLook', new T.BufferAttribute(this.look, 4)); g.setAttribute('aTint', new T.BufferAttribute(this.tint, 3))
    this.m = new T.Points(g, new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: HEAD + V, fragmentShader: HEAD + F, uniforms: stage.shared, transparent: true, depthWrite: false}))
    this.m.frustumCulled = false
    this.m.renderOrder = 5
    stage.fluid.add(this.m)
    this.next = 0; this.budget = 1
  }
  one(x, y, z, vx, vy, vz, kind, size, life, col, o = {}) {
    const i = this.next; this.next = (i + 1) % N
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.tint.set(col || [1, 1, 1], i * 3); this.look[i * 4 + 2] = kind
    Object.assign(this.s[i], {t: 0, life, size, g: 9.8, drag: .4, floor: -99, alpha: 1, grow: 0, ...o})
  }
  /** A burst at a grid place. */
  splash(x, y, h, reach, n, up = 2.5, push = [0, 0]) {
    n = Math.ceil(n * this.budget)
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random() ** .5, s = .5 + Math.random(); this.one((64 - x) * CELL + Math.cos(a) * r * .7, h, y * CELL + reach * STEP + Math.sin(a) * r * .7, Math.cos(a) * s - push[0], up * (.4 + Math.random() * .8), Math.sin(a) * s + push[1], 0, .028 + Math.random() ** 2 * .075, .5 + Math.random() * .6, null, {floor: h - .5}) }
    for (let i = 0; i < n / 9; i++) this.one((64 - x) * CELL + (Math.random() - .5), h + .1, y * CELL + reach * STEP + (Math.random() - .5), (Math.random() - .5) - push[0] * .3, .5 + Math.random() * .5, (Math.random() - .5) + push[1] * .3, 2, .5 + Math.random() * .6, .7 + Math.random() * .6, [.95, 1, .98], {g: .2, drag: 1.5, alpha: .055, grow: 2})
  }
  /** One tuft of the breaking front: a few beads and a puff of brown mist. */
  crest(x, y, h, reach, u, v) {
    const X = (64 - x) * CELL + (Math.random() - .5) * .4, Z = y * CELL + reach * STEP + (Math.random() - .5) * .4, s = Math.min(4, Math.hypot(u, v))
    for (let i = 0; i < 2; i++) this.one(X, h + .05, Z, -u * .8 + (Math.random() - .5), .6 + Math.random() * s * .6, v * .8 + (Math.random() - .5), 0, .022 + Math.random() ** 2 * .05, .35 + Math.random() * .4, null, {floor: h - .4})
    if (Math.random() < .5) this.one(X, h + .1, Z, -u * .35, .25 + Math.random() * .3, v * .35, 2, .30 + Math.random() * .4, .8 + Math.random() * .7, [.95, .84, .72], {g: .1, drag: 1.4, alpha: .16, grow: 1.8})
  }
  /** The dam goes: a wall of dust, clay and spray thrown down the valley. */
  burst(x, y, h, reach) {
    const Z = y * CELL + reach * STEP, B = this.budget
    for (let i = 0; i < 26 * B; i++) { const a = (Math.random() - .5) * 2.4; this.one((64 - x) * CELL + (Math.random() - .5) * 2.4, h + Math.random() * .5, Z + Math.random(), Math.sin(a) * 2.4, .5 + Math.random() * 1.5, Math.cos(a) * 2.6, 2, .7 + Math.random() * 1.3, 1.3 + Math.random() * 1.5, [[.80, .52, .34], [.88, .64, .44], [.70, .42, .27]][i % 3], {g: -.15, drag: 1.5, alpha: .34, grow: 2.2}) }
    for (let i = 0; i < 60 * B; i++) { const a = (Math.random() - .5) * 2.6, s = 1 + Math.random() * 4; this.one((64 - x) * CELL + (Math.random() - .5) * 1.2, h, Z, Math.sin(a) * s, 1.5 + Math.random() * 4, Math.cos(a) * s * 1.2, 1, .03 + Math.random() ** 3 * .16, .7 + Math.random() * .7, [.56, .27, .10].map(v => v * (.7 + Math.random() * .6)), {floor: h - 2.5}) }
  }
  clods(x, y, h, reach, n, col = [.55, .26, .10]) {
    for (let i = 0; i < n * this.budget; i++) { const a = Math.random() * 6.283, s = .4 + Math.random() * 1.6; this.one((64 - x) * CELL + (Math.random() - .5) * .6, h + .1, y * CELL + reach * STEP + (Math.random() - .5) * .6, Math.cos(a) * s, 1.6 + Math.random() * 2.6, Math.sin(a) * s, 1, .06 + Math.random() * .14, .5 + Math.random() * .4, col.map(v => v * (.7 + Math.random() * .6)), {floor: h - .3}) }
    this.dust(x, y, h, reach, n / 6, col)
  }
  dust(x, y, h, reach, n, col = [.72, .45, .30]) { for (let i = 0; i < n * this.budget; i++) this.one((64 - x) * CELL + (Math.random() - .5) * 1.4, h + .15, y * CELL + reach * STEP + (Math.random() - .5) * 1.4, (Math.random() - .5) * .8, .3 + Math.random() * .5, (Math.random() - .5) * .8, 2, .8 + Math.random() * 1.2, .9 + Math.random(), col, {g: 0, drag: 1.2, alpha: .30, grow: 1.4}) }
  glint(x, y, h, reach, n, col = [1, .82, .42]) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random(), s = .9 + Math.random() * 1.1; this.one((64 - x) * CELL, h + .4, y * CELL + reach * STEP, Math.cos(a) * s, 1.4 + Math.random() * 1.6, Math.sin(a) * s, 3, .26 + Math.random() * .3, .8 + Math.random() * .5, col, {g: 2.4, drag: 1.1}) } }
  update(dt) {
    const {p, v, look} = this; let any = false
    for (let i = 0; i < N; i++) {
      const s = this.s[i]; if (s.t >= 1) { look[i * 4 + 1] = 0; look[i * 4] = 0; continue }
      any = true; s.t += dt / s.life
      const k = i * 3, d = Math.exp(-s.drag * dt)
      v[k] *= d; v[k + 2] *= d; v[k + 1] = v[k + 1] * d - s.g * dt
      p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt
      if (p[k + 1] < s.floor) s.t = 1
      look[i * 4] = s.size * (1 + s.grow * s.t) * 2; look[i * 4 + 1] = s.alpha * Math.min(1, (1 - s.t) * 2.5) * Math.min(1, s.t * 12 + .2)
    }
    this.m.visible = any
    for (const a of ['position', 'aLook', 'aTint']) this.m.geometry.attributes[a].needsUpdate = true
  }
}
