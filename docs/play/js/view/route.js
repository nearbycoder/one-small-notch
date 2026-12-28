// Grandmother's Map: a line of lights along the road the water would take
// from here. The road itself is worked out by the game.
import * as T from '../../lib/three.js'
import {HEAD, LIGHT} from './glsl.js'
import {CELL} from './valley.js'
import {STEP} from './scenery.js'
const N = 260
const V = `in vec3 position;in float aAt;uniform mat4 projectionMatrix,viewMatrix;uniform vec2 uRes;uniform float uShow;uniform float uTime;out float vA;out vec3 vPos;
void main(){vPos=position;float p=fract(aAt*.022-uTime*.55),w=smoothstep(.55,1.,p)*(1.-smoothstep(.97,1.,p));vA=uShow*(.6+.6*w);vec4 q=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=(.24+.2*w)*projectionMatrix[1][1]*uRes.y*.5/-q.z*step(.01,uShow);}`
const F = `in float vA;in vec3 vPos;layout(location=0) out vec4 o0;${LIGHT}
void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o0=vec4(haze(vec3(2.3,1.75,.7),vPos),vA*(1.-smoothstep(.25,1.,r)));}`

export class Route {
  constructor(stage) {
    this.p = new Float32Array(N * 3); this.key = ''; this.show = {value: 0}
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('aAt', new T.BufferAttribute(Float32Array.from({length: N}, (_, i) => i), 1))
    this.m = new T.Points(g, new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: HEAD + V, fragmentShader: HEAD + F, uniforms: {...stage.shared, uShow: this.show}, transparent: true, depthWrite: false, depthTest: true}))
    this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; stage.fluid.add(this.m)
  }
  /** `at` is where the spade is, or null to put the map away. */
  update(sim, at, reach, dt) {
    this.show.value += ((at ? 1 : 0) - this.show.value) * Math.min(1, dt * 6); this.m.visible = this.show.value > .01
    if (!at) { this.key = ''; return }
    const key = Math.round(at.x) + ':' + reach + ':' + Math.floor(performance.now() / 700); if (key === this.key) return; this.key = key
    const n = sim.call('trace', at.x, at.y), q = sim.w.trace, L = sim.w.land.look_a; if (n < 2) { this.m.geometry.setDrawRange(0, 0); return }
    const pt = i => { i = Math.max(0, Math.min(n - 1, i)); return [q[i * 2], q[i * 2 + 1]] }; let k = 0
    for (let i = 0; i < n - 1 && k < N; i++) {
      const [a, b, c, d] = [pt(i - 1), pt(i), pt(i + 1), pt(i + 2)], len = Math.hypot(c[0] - b[0], c[1] - b[1]), m = Math.max(1, Math.round(len / 1.25))
      for (let j = 0; j < m && k < N; j++) {
        const t = j / m, f = e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t), x = Math.max(1, Math.min(126, f(0))), y = Math.max(1, Math.min(206, f(1))), o = (Math.round(y) * 128 + Math.round(x)) * 4
        this.p.set([(64 - x) * CELL, Math.max(L[o], L[o + 1]) + .22, y * CELL + reach * STEP], k * 3); k++
      }
    }
    this.m.geometry.setDrawRange(0, k); this.m.geometry.attributes.position.needsUpdate = true
  }
}
