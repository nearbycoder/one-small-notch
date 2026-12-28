// Owns the canvas and the order of drawing: relief, shadows, solids, water
// over a copy of the solids, then the lens.
import * as T from '../../lib/three.js'
import {bake} from './bake.js'
import {grid} from './valley.js'
import {FULL, HEAD, triangle} from './glsl.js'

const v3 = (...a) => ({value: new T.Vector3(...a)})
export const TIERS = {
  low: {scale: 1, cap: 1.0, step: 1, shadow: 1024, soft: false, ssr: false, msaa: 0, ao: false, bloom: 3},
  medium: {scale: 1, cap: 1.5, step: 1, shadow: 2048, soft: true, ssr: false, msaa: 2, ao: false, bloom: 4},
  high: {scale: 1, cap: 2, step: .5, shadow: 2048, soft: true, ssr: true, msaa: 4, ao: true, bloom: 5},
}
const COPY = `in vec2 vUv;out vec4 o;uniform sampler2D t;void main(){o=texture(t,vUv);}`
const DOWN = `in vec2 vUv;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float cut;
void main(){vec3 c=vec3(0);for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec3 s=texture(t,vUv+(vec2(x,y)*2.-1.)*px).rgb;s=min(s,vec3(12.));float l=max(s.r,max(s.g,s.b));c+=s*(cut>0.?max(0.,l-cut)/max(l,.001):1.);}o=vec4(c*.25,1.);}`
const UP = `in vec2 vUv;out vec4 o;uniform sampler2D t;uniform vec2 px;
void main(){vec3 c=texture(t,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);c+=texture(t,vUv+d*px).rgb*2.;c+=texture(t,vUv+(i<2?vec2(d.x,0.):vec2(0.,d.y))*px*2.).rgb;}o=vec4(c/16.,1.);}`
const LENS = `in vec2 vUv;out vec4 o;uniform sampler2D t;uniform sampler2D b;uniform highp sampler2D tDepth;uniform vec2 px;uniform float uTime;uniform vec2 uClip;uniform vec2 uSunUv;uniform float uShaft;uniform float uFade;uniform float uWarm;
vec3 aces(vec3 x){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
 x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
float luma(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec3 c=texture(t,vUv).rgb;
 #ifdef AO
 float z=uClip.x*uClip.y/(uClip.y-texture(tDepth,vUv).r*(uClip.y-uClip.x));float occ=0.;
 float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28;
 for(int i=0;i<10;i++){float r=(float(i)+.5)/10.;float q=a+float(i)*2.4;vec2 d=vec2(cos(q),sin(q))*r*vec2(1.,px.x>0.?px.y/px.x:1.)*.55/z;
  float s=uClip.x*uClip.y/(uClip.y-texture(tDepth,vUv+d).r*(uClip.y-uClip.x));float dz=z-s;occ+=smoothstep(.02,.35,dz)*(1.-smoothstep(.5,1.6,dz));}
 c*=1.-occ/10.*.62;
 #endif
 c+=texture(b,vUv).rgb*.085;
 c*=1.-uFade;
 c=aces(c*.80);
 vec2 q=vUv-.5;c*=1.-dot(q,q)*.38;
 c=spow(c,vec3(1./2.2));c=mix(vec3(luma(c)),c,1.13);
 c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;
 o=vec4(c,1.);}`

export class Stage {
  constructor(canvas, tier = 'high') {
    this.canvas = canvas
    this.gl = new T.WebGLRenderer({canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance'})
    this.gl.autoClear = false
    this.gl.outputColorSpace = T.LinearSRGBColorSpace
    this.tex = bake(this.gl)
    this.solid = new T.Scene()
    this.fluid = new T.Scene()
    this.cam = new T.PerspectiveCamera(30, 1, 1, 1100)
    this.sunCam = new T.OrthographicCamera(-50, 50, 50, -50, 1, 200)
    this.full = new T.Mesh(triangle())
    this.full.frustumCulled = false
    this.quad = new T.Scene()
    this.quad.add(this.full)
    this.none = new T.Camera()
    this.valleys = []
    this.shared = {
      uSun: v3(-.62, .62, .48), uSunCol: v3(3.3, 2.72, 1.95), uSkyTop: v3(.24, .46, .92), uSkyLow: v3(1.12, .92, .78), uBounce: v3(.34, .17, .13),
      uFog: v3(1.30, 1.00, .84), uHaze: {value: .0024}, uTime: {value: 0}, uEye: v3(), tShadow: {value: null}, uShadow: {value: new T.Matrix4()}, uSoft: {value: .0014},
      tClay: {value: this.tex.clay}, tCaustic: {value: this.tex.caustic}, tRipple: {value: this.tex.ripple},
      tScene: {value: null}, tDepth: {value: null}, uRes: {value: new T.Vector2()}, uClip: {value: new T.Vector2()}, uVP: {value: new T.Matrix4()}, uInv: {value: new T.Matrix4()},
    }
    this.shared.uSun.value.normalize()
    this.defines = {}
    this.watched = []
    this.use(tier)
  }
  use(name) {
    this.tierName = name
    this.tier = TIERS[name]
    for (const k of ['SOFT', 'SSR', 'AO']) delete this.defines[k]
    if (this.tier.soft) this.defines.SOFT = 1
    if (this.tier.ssr) this.defines.SSR = 1
    if (this.tier.ao) this.defines.AO = 1
    for (const [m, d] of this.watched) { delete d.SOFT; if (this.tier.soft) d.SOFT = 1; m.needsUpdate = true }
    this.grid = grid(this.tier.step)
    for (const v of this.valleys) { v.ground.geometry = v.water.geometry = this.grid }
    for (const s of [this.solid, this.fluid]) s.traverse(m => { if (m.material) m.material.needsUpdate = true })
    this.shadow?.dispose()
    const s = this.tier.shadow
    this.shadow = new T.WebGLRenderTarget(s, s, {colorSpace: T.NoColorSpace})
    this.shadow.depthTexture = new T.DepthTexture(s, s, T.UnsignedIntType)
    this.shadow.depthTexture.compareFunction = T.LessEqualCompare
    this.shadow.depthTexture.minFilter = this.shadow.depthTexture.magFilter = T.LinearFilter
    this.shared.tShadow.value = this.shadow.depthTexture
    this.mats = {
      copy: this.mat(COPY, {t: {value: null}}), down: this.mat(DOWN, {t: {value: null}, px: {value: new T.Vector2()}, cut: {value: 0}}),
      up: this.mat(UP, {t: {value: null}, px: {value: new T.Vector2()}}),
      lens: this.mat(LENS, {t: {value: null}, b: {value: null}, px: {value: new T.Vector2()}, uSunUv: {value: new T.Vector2()}, uShaft: {value: 0}, uFade: {value: 0}, uWarm: {value: 0},
        tDepth: this.shared.tDepth, uClip: this.shared.uClip, uTime: this.shared.uTime}),
    }
    this.mats.up.blending = T.AdditiveBlending
    this.mats.up.transparent = true
    this.size(this.cw || 1280, this.ch || 720)
  }
  /** Materials with extra defines follow the tier through this list. */
  watch(mat, defines) { this.watched.push([mat, defines]) }
  mat(frag, uniforms) {
    return new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: FULL, fragmentShader: HEAD + frag, uniforms, defines: this.defines, depthTest: false, depthWrite: false})
  }
  size(cw, ch, dpr = globalThis.devicePixelRatio || 1) {
    this.cw = cw; this.ch = ch
    const k = Math.min(dpr, this.tier.cap) * this.tier.scale
    const w = Math.max(2, Math.round(cw * k)), h = Math.max(2, Math.round(ch * k))
    this.gl.setSize(w, h, false)
    for (const r of [this.rtA, this.rtB, ...(this.chain || [])]) r?.dispose()
    const hdr = {type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter}
    this.rtA = new T.WebGLRenderTarget(w, h, {...hdr, samples: this.tier.msaa})
    this.rtA.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType)
    this.rtB = new T.WebGLRenderTarget(w, h, hdr)
    this.chain = []
    for (let i = 0, a = w, b = h; i < this.tier.bloom; i++) {
      a = Math.max(2, a >> 1); b = Math.max(2, b >> 1)
      this.chain.push(new T.WebGLRenderTarget(a, b, {...hdr, depthBuffer: false}))
    }
    this.shared.uRes.value.set(w, h)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
  }
  draw(mat, target) {
    this.full.material = mat
    this.gl.setRenderTarget(target)
    this.gl.render(this.quad, this.none)
  }
  aimSun(x, y, z, r) {
    const s = this.sunCam, d = this.shared.uSun.value
    s.position.set(x + d.x * 90, y + d.y * 90, z + d.z * 90)
    s.lookAt(x, y, z)
    s.left = s.bottom = -r; s.right = s.top = r
    s.updateProjectionMatrix(); s.updateMatrixWorld()
    this.shared.uShadow.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse)
    this.shared.uSoft.value = .075 / r
  }
  render(time) {
    const {gl, cam, shared: u} = this
    u.uTime.value = time
    cam.updateMatrixWorld()
    u.uEye.value.copy(cam.position)
    u.uClip.value.set(cam.near, cam.far)
    u.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    for (const v of this.valleys) if (v.dirty !== false) { this.draw(v.pass, v.relief); if (v.dirty === 1) v.dirty = false }
    // Shadows: every solid that casts swaps in its depth-only material.
    const swap = []
    this.solid.traverse(m => {
      if (!m.isMesh && !m.isPoints) return
      if (m.userData.cast) { swap.push([m, m.material, m.visible]); m.material = m.userData.cast } else { swap.push([m, m.material, m.visible]); m.visible = false }
    })
    gl.setRenderTarget(this.shadow)
    gl.clear(false, true, false)
    gl.render(this.solid, this.sunCam)
    for (const [m, mat, vis] of swap) { m.material = mat; m.visible = vis }
    gl.setRenderTarget(this.rtA)
    gl.setClearColor(0x000000, 1)
    gl.clear(true, true, false)
    gl.render(this.solid, cam)
    u.tScene.value = this.rtA.texture
    u.tDepth.value = this.rtA.depthTexture
    this.mats.copy.uniforms.t.value = this.rtA.texture
    gl.setRenderTarget(this.rtB)
    gl.clear(true, true, false)
    this.draw(this.mats.copy, this.rtB)
    gl.render(this.fluid, cam)
    // Bloom.
    let src = this.rtB
    this.chain.forEach((r, i) => {
      const d = this.mats.down.uniforms
      d.t.value = src.texture; d.px.value.set(.5 / src.width, .5 / src.height); d.cut.value = i ? 0 : 1.05
      this.draw(this.mats.down, r); src = r
    })
    for (let i = this.chain.length - 1; i > 0; i--) {
      const d = this.mats.up.uniforms
      d.t.value = this.chain[i].texture; d.px.value.set(.5 / this.chain[i].width, .5 / this.chain[i].height)
      this.draw(this.mats.up, this.chain[i - 1])
    }
    const l = this.mats.lens.uniforms
    l.t.value = this.rtB.texture; l.b.value = this.chain[0].texture; l.px.value.set(1 / this.rtB.width, 1 / this.rtB.height)
    this.draw(this.mats.lens, null)
  }
}
