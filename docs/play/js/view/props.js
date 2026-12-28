// What people left on the staircase: a house, huts, arches, boats, pipes with
// brass ears, dry scrub, and one lighthouse a long way from the sea.
import * as T from '../../lib/three.js'
import {CELL} from './valley.js'
import {STEP, noise} from './scenery.js'
import * as K from './kit.js'
import {solid, mesh, crowd} from './solid.js'

const TALL = 1.9
export class Props {
  constructor(stage, looks, scenery) {
    this.stage = stage
    this.mat = solid(stage)
    this.glow = solid(stage)
    this.groups = [0, 1, 2, 3].map(() => { const g = new T.Group(); stage.solid.add(g); return g })
    const h = (r, x, y) => looks[r][(Math.round(y) * 128 + Math.round(x)) * 4]
    const put = (r, geo, x, y, yaw = 0, s = 1, sink = 0) => { const m = mesh(geo, this.mat); m.position.set((64 - x) * CELL, h(r, x, y) - sink, y * CELL + r * STEP); m.rotation.y = yaw; m.scale.setScalar(s); this.groups[r].add(m); return m }
    const out = (r, geo, X, y, yaw = 0, s = 1, sink = 0) => { const m = mesh(geo, this.mat), z = y * CELL + r * STEP; m.position.set(X, scenery.height(X, z) - sink, z); m.rotation.y = yaw; m.scale.setScalar(s); this.groups[r].add(m); return m }
    this.house = put(0, K.house(), 64, 14, .35, 1.25, .1)
    const pipe = K.speakingPipe()
    this.horns = [put(0, pipe, 104, 34, 1.2, 1.3), put(1, pipe, 104, 24, 1.2, 1.3), put(2, pipe, 103, 22, 1.2, 1.3), put(3, pipe, 98, 20, 1.2, 1.3)]
    const huts = [0, 1, 2].map(K.hut)
    // Terraces: a village on the ledges over the far wall, and a few brave huts on the near side.
    ;[[26.5, 34], [30, 52], [27.2, 70], [31, 84], [27.6, 108], [30.5, 128], [27.5, 150], [31, 172]].forEach(([X, y], i) => out(1, huts[i % 3], X, y, -1.35 + noise(i * 3, 1) * .5, 1.35 + (i % 3) * .15, .1))
    ;[[-26, 66], [-27, 104], [-25.6, 140]].forEach(([X, y], i) => out(1, huts[(i + 1) % 3], X, y, 1.3, 1.25, .1))
    const arch = K.arch(), tower = K.tower()
    ;[[27, 26], [28, 58], [30, 96], [27.5, 126], [31, 158]].forEach(([X, y], i) => out(2, tower, X, y, i * .7, 1.5 + (i & 1) * .5, .3))
    ;[[26, 42], [26.4, 76], [26, 112], [26.6, 142], [26, 176]].forEach(([X, y], i) => out(2, arch, X, y, Math.PI / 2 + noise(i, 4) * .3, 1.3, .2))
    ;[[-25.5, 50], [-26, 92], [-25.6, 134]].forEach(([X, y], i) => out(2, i & 1 ? arch : huts[i], X, y, 1.45, 1.25, .2))
    put(2, arch, 64, 13, 0, 1.6, .2)
    this.tower = put(3, K.lighthouse(), 83, 156, 2.5, TALL, .15)
    this.lamp = mesh(K.lamp(), this.glow); this.lamp.position.copy(this.tower.position); this.lamp.position.y += (9.4 + .32) * TALL; this.lamp.scale.setScalar(TALL); this.groups[3].add(this.lamp)
    this.glow.uniforms.uGlow.value = .06
    // Two beams, once somebody has a match.
    const cone = new T.CylinderGeometry(.35, 7.5, 74, 20, 1, true); cone.rotateZ(Math.PI / 2); cone.translate(-37.6, 0, 0); const back = cone.clone(); back.rotateY(Math.PI)
    this.beamMat = new T.RawShaderMaterial({glslVersion: T.GLSL3, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: {k: {value: 0}, uEye: stage.shared.uEye},
      vertexShader: 'precision highp float;in vec3 position;in vec3 normal;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;out vec3 p;out vec3 n;out vec3 ax;out float d;void main(){ax=mat3(modelMatrix)*vec3(1.,0.,0.);d=abs(position.x)/75.;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'precision highp float;in vec3 p;in vec3 n;in vec3 ax;in float d;uniform float k;uniform vec3 uEye;layout(location=0) out vec4 o;void main(){vec3 v=normalize(uEye-p);float f=abs(dot(normalize(n),v))*(1.-smoothstep(.45,.9,abs(dot(normalize(ax),v))));o=vec4(vec3(1.,.82,.48)*k*pow(f,1.6)*pow(1.-d,1.5),1.);}'})
    this.beam = new T.Group(); this.beam.add(new T.Mesh(cone, this.beamMat), new T.Mesh(back, this.beamMat)); this.beam.position.copy(this.lamp.position); this.beam.position.y += .5; this.beam.children.forEach(m => { m.frustumCulled = false; m.renderOrder = 4 }); stage.fluid.add(this.beam)
    const boat = K.boat()
    ;[[-29, 60, .6, .22], [-33, 118, 2.0, -.3], [30, 140, 1.1, .25], [34, 40, 2.6, -.2]].forEach(([X, y, a, tilt], i) => { const m = out(3, boat, X, y, a, 1.7 + (i & 1) * .4, -.55); m.rotation.z = tilt; (this.boats ||= []).push({m, tilt, y: m.position.y, i}) })
    // Scrub and loose stone wherever nobody has been digging.
    const tuft = new K.Kit(); K.reseed(12)
    for (let i = 0; i < 26; i++) { const a = K.rnd() * 6.28, l = .5 + K.rnd() * .55, e = .2 + K.rnd() * .5, c = Math.cos(a), s = Math.sin(a), w = .035; tuft.add([-s * w, 0, c * w, s * w, 0, -c * w, c * e * .5 + s * w * .7, l * .62, s * e * .5 - c * w * .7, c * e, l, s * e], [c * .3, 1, s * .3, c * .3, 1, s * .3, c * .3, 1, s * .3, c * .3, 1, s * .3], [0, 1, 2, 0, 2, 3], [[.62, .40, .08], [.50, .34, .07], [.72, .50, .14]][i % 3], K.LEAF) }
    const rock = new K.Kit(); rock.stone(0, 0, 0, 1, [.50, .19, .125])
    this.tufts = crowd(tuft.geo(), solid(stage, {inst: true, leafy: true}), 900); this.rocks = crowd(rock.geo(), solid(stage, {inst: true}), 900)
    const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), s3 = new T.Vector3(), up = new T.Vector3(0, 1, 0)
    K.reseed(99); let a = 0, b = 0
    for (let i = 0; i < 5200 && a < 900 && b < 900; i++) {
      const X = -75 + K.rnd() * 155, z = -30 + K.rnd() * 345; if (Math.abs(X) < 24.4 && z > -1) continue
      const y = scenery.height(X, z), sl = Math.abs(scenery.height(X + 1, z) - y) + Math.abs(scenery.height(X, z + 1) - y); if (sl > .55) continue
      const sea = z > STEP * 3.2 ? .3 : 1; if (K.rnd() > sea) continue
      v.set(X, y - .04, z); q.setFromAxisAngle(up, K.rnd() * 6.28)
      if (K.rnd() < .62) { const s = .9 + K.rnd() * 1.4; this.tufts.setMatrixAt(a++, m4.compose(v, q, s3.set(s, s, s))) } else { const s = .2 + K.rnd() ** 3 * 1.3; this.rocks.setMatrixAt(b++, m4.compose(v, q, s3.set(s, s, s))) }
    }
    this.tufts.count = a; this.rocks.count = b
    stage.solid.add(this.tufts, this.rocks)
  }
  update(w, time, talking, lit, sea = 0, level = -14) {
    // Boats that have sat on the sand for ninety years.
    for (const {m, tilt, y, i} of this.boats) { const top = level - .25 + Math.sin(time * .9 + i * 2) * .07, up = Math.max(0, Math.min(1, (top - y) * 1.6)); m.position.y = sea ? Math.max(y, top) : y; m.rotation.z = tilt * (1 - up) + Math.sin(time * .8 + i) * .05 * up; m.rotation.x = Math.sin(time * .63 + i * 3) * .04 * up }
    this.house.visible = !(w.mode === 1 || w.mode === 2 || w.book.won) && w.mode !== 3
    this.horns.forEach((h, i) => { const t = talking && i === w.book.reach ? 1 : 0; h.rotation.z = t * Math.sin(time * 23) * .03; h.scale.setScalar((i ? 1.2 : 1.25) * (1 + t * Math.abs(Math.sin(time * 11)) * .04)) })
    const g = this.glow.uniforms.uGlow; g.value += ((lit ? 3.2 : .06) - g.value) * .03
    const b = this.beamMat.uniforms.k; b.value += ((lit ? .5 : 0) - b.value) * .02; this.beam.visible = b.value > .01 && this.groups[3].visible; this.beam.rotation.y = time * .42
  }
}
