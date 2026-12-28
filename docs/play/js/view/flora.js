// Everything rooted: grass that comes up where the ground is green, reeds
// along the wet rims, lilies on still water, trees from the pods. The GPU
// reads the simulation's own textures, so nothing is ever placed by hand.
import * as T from '../../lib/three.js'
import {HEAD, LIGHT, FIELD} from './glsl.js'
import {CELL} from './valley.js'
import {Kit, tree, rnd, reseed} from './kit.js'
import {solid, crowd} from './solid.js'
import {STEP} from './scenery.js'

const VERT = `
in vec3 position;in vec4 aSeed;in float aTip;uniform mat4 projectionMatrix,viewMatrix;uniform vec3 uOff;uniform float uTime;uniform float uReeds;uniform float uStill[24];
out vec3 vPos;out vec3 vN;out vec3 vT;out float vG;
${FIELD}
float h(vec2 c){vec2 i=floor(c),f=c-i;ivec2 k=ivec2(i);float a=texelFetch(tA,k,0).x,b=texelFetch(tA,k+ivec2(1,0),0).x,d=texelFetch(tA,k+ivec2(0,1),0).x,e=texelFetch(tA,k+ivec2(1,1),0).x;return mix(mix(a,b,f.x),mix(d,e,f.x),f.y);}
vec4 sm(highp sampler2D t,vec2 c){vec2 i=floor(c),f=c-i;ivec2 k=ivec2(i);return mix(mix(texelFetch(t,k,0),texelFetch(t,k+ivec2(1,0),0),f.x),mix(texelFetch(t,k+ivec2(0,1),0),texelFetch(t,k+ivec2(1,1),0),f.x),f.y);}
void main(){vec2 c=aSeed.xy;vec4 A=sm(tA,c),B=sm(tB,c);float g=spline(tA,c).x;float deep=max(0.,A.y-A.x);
 float r=aSeed.z,q=aSeed.w;float a=r*62.8;float ca=cos(a),sa=sin(a);
 #if KIND==0
 float grow=smoothstep(r*.72+.10,r*.72+.38,B.g);float slope=abs(h(c+vec2(.7,0.))-h(c-vec2(.7,0.)))+abs(h(c+vec2(0.,.7))-h(c-vec2(0.,.7)));
 grow*=(1.-smoothstep(.55,1.1,slope))*(1.-smoothstep(.10,.34,deep));float tall=(.30+.42*q*q+.22*B.g)*grow;float wide=.8+.5*q;
 #elif KIND==1
 float edge=smoothstep(.0,.05,deep)*(1.-smoothstep(.30,.55,deep));float wet=smoothstep(.25,.6,B.r);float grow=uReeds*max(edge,wet*.6*step(.62,q))*smoothstep(.2,.55,B.g+edge*.5)*step(r,.55);
 float tall=(1.25+.9*q)*grow;float wide=1.2;
 #elif KIND==2
 int pool=int(aSeed.z);r=fract(aSeed.z*7.3+q*3.1);float grow=smoothstep(26.+q*50.,44.+q*50.,uStill[pool])*smoothstep(.18,.3,deep);float tall=grow;float wide=(.55+.7*q)*grow;
 #else
 float grow=smoothstep(.62+r*.3,.82+r*.3,B.g)*(1.-smoothstep(.02,.12,deep));float tall=(.42+.3*q)*grow;float wide=grow*1.1;
 #endif
 vec3 p=position;p.xz=vec2(p.x*ca-p.z*sa,p.x*sa+p.z*ca)*wide;
 vec3 base=vec3((64.-c.x)*${CELL},g,c.y*${CELL})+uOff;
 #if KIND==2
 p.y*=wide;base.y=A.y+.012;vec2 dr=vec2(sin(uTime*.4+r*20.),cos(uTime*.33+q*20.))*.05;base.xz+=dr;
 #else
 p.y*=tall;float bt=clamp(position.y,0.,1.15),b=bt*bt*tall;vec2 w=vec2(sin(uTime*1.6+base.x*.5+base.z*.3)+.5*sin(uTime*3.7+base.x*2.),cos(uTime*1.3+base.z*.6))*.16;
 vec2 fl=vec2(-A.z,A.w);fl*=smoothstep(.02,.12,deep)*min(1.,2.4/max(length(fl),.01))*.42;p.xz+=(w+fl)*b;p.y-=dot(fl,fl)*b*.5;
 #endif
 if(grow<.02)p=vec3(0.,-1.,0.);
 vPos=base+p;vN=normalize(vec3(ca*.35,1.,sa*.35));vT=vec3(aTip,r,q);vG=B.g;gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);}`
const FRAG = `
in vec3 vPos;in vec3 vN;in vec3 vT;in float vG;layout(location=0) out vec4 o0;
${LIGHT}
void main(){vec3 n=vN;float t=vT.x,rough=.6;vec3 c;
 #if KIND==0
 vec3 lush=mix(vec3(.10,.19,.025),vec3(.34,.46,.07),t);vec3 dry=mix(vec3(.24,.17,.03),vec3(.62,.44,.10),t);c=mix(dry,lush,smoothstep(.35,.85,vG+vT.y*.25));c*=.8+.4*vT.z;
 #elif KIND==1
 c=t>1.5?vec3(.20,.075,.02):mix(vec3(.07,.15,.03),vec3(.30,.42,.08),t);
 #elif KIND==2
 c=t>.5?mix(vec3(.95,.62,.62),vec3(1.,.93,.80),vT.z):mix(vec3(.06,.20,.05),vec3(.16,.34,.08),vT.y);rough=.3;n=normalize(vec3(sin(vT.y*40.)*.1,1.,cos(vT.y*40.)*.1));
 #else
 vec3 pal=vT.y<.3?vec3(.86,.10,.035):vT.y<.55?vec3(.95,.82,.62):vT.y<.8?vec3(.95,.55,.06):vec3(.42,.20,.62);c=t>.5?pal:vec3(.12,.22,.04);
 #endif
 vec3 v=normalize(uEye-vPos);float sh=shade(vPos,vec3(0.,1.,0.));vec3 col=lit(c,n,v,rough,.03,sh,.55+.45*t);
 col+=c*uSunCol*pow(max(dot(-v,uSun),0.),3.)*t*sh*.8;o0=vec4(haze(col,vPos),1.);}`

const geoOf = (pos, tip, idx) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aTip', new T.BufferAttribute(new Float32Array(tip), 1)); g.setIndex(idx); return g }
function blades(n, spread, w) {
  const p = [], t = [], ix = []; reseed(3)
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, l = .7 + rnd() * .5, b = rnd() * 6.28, c = Math.cos(b) * w, s = Math.sin(b) * w, lean = .16 + rnd() * .25, k = p.length / 3, dx = Math.cos(a) * lean, dz = Math.sin(a) * lean
    p.push(x - c, -.12, z - s, x + c, -.12, z + s, x + dx * .3 - c * .8, l * .55, z + dz * .3 - s * .8, x + dx * .3 + c * .8, l * .55, z + dz * .3 + s * .8, x + dx, l, z + dz)
    t.push(0, 0, .55, .55, 1); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4)
  }
  return [p, t, ix]
}
function reed() {
  const [p, t, ix] = blades(9, .16, .017)
  for (let i = 0; i < 2; i++) { const x = i * .13 - .06, z = .05 - i * .1, k = p.length / 3; for (let j = 0; j < 4; j++) { const a = j * 1.571, c = Math.cos(a), s = Math.sin(a); p.push(x + c * .008, 0, z + s * .008, x + c * .008, .84 + i * .12, z + s * .008, x + c * .032, .86 + i * .12, z + s * .032, x + c * .032, 1.05 + i * .12, z + s * .032, x, 1.10 + i * .12, z); t.push(0, .8, 2, 2, 2) } for (let j = 0; j < 4; j++) { const a = k + j * 5, b = k + ((j + 1) & 3) * 5; for (let m = 0; m < 3; m++) ix.push(a + m, a + m + 1, b + m, b + m, a + m + 1, b + m + 1); ix.push(a + 3, a + 4, b + 3) } }
  return [p, t, ix]
}
function lily() {
  const p = [0, 0, 0], t = [0], ix = []
  for (let i = 0; i <= 12; i++) { const a = .3 + i / 12 * 5.7; p.push(Math.cos(a) * .36, .012 * (i & 1), Math.sin(a) * .36); t.push(0); if (i) ix.push(0, i, i + 1) }
  for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + r * .4, k = p.length / 3, o = r ? .10 : .17, h = r ? .20 : .13; p.push(.12, .03, .05, .12 + Math.cos(a - .3) * o * .6, h * .6, .05 + Math.sin(a - .3) * o * .6, .12 + Math.cos(a) * o, h, .05 + Math.sin(a) * o, .12 + Math.cos(a + .3) * o * .6, h * .6, .05 + Math.sin(a + .3) * o * .6); t.push(1, 1, 1, 1); ix.push(k, k + 1, k + 2, k, k + 2, k + 3) }
  return [p, t, ix]
}
function bloom() {
  const p = [-.012, 0, 0, .012, 0, 0, 0, 1, 0], t = [0, 0, .4], ix = [0, 1, 2]
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28, k = p.length / 3; p.push(0, .96, 0, Math.cos(a - .42) * .10, 1.06, Math.sin(a - .42) * .10, Math.cos(a) * .15, 1.04, Math.sin(a) * .15, Math.cos(a + .42) * .10, 1.06, Math.sin(a + .42) * .10); t.push(.6, 1, 1, 1); ix.push(k, k + 1, k + 2, k, k + 2, k + 3) }
  return [p, t, ix]
}
const COUNT = {low: [6000, 900, 260, 500], medium: [13000, 1600, 420, 1100], high: [26000, 2600, 600, 2200]}
export class Flora {
  constructor(stage) {
    this.stage = stage
    this.sets = []
    const seeds = [26000, 2600, 600, 2200]
    this.shapes = [blades(6, .30, .022), reed(), lily(), bloom()].map((s, k) => { const n = seeds[k], a = new Float32Array(n * 4); reseed(40 + k); for (let i = 0; i < n; i++) a.set([2 + rnd() * 123, 2 + rnd() * 201, rnd(), rnd()], i * 4); return [s, a] })
    this.trees = [0, 1, 2].map(i => { const mat = solid(stage, {inst: true, leafy: true}), m = crowd(tree(i), mat, 256); stage.solid.add(m); return m })
    this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.v = new T.Vector3(); this.s = new T.Vector3(); this.e = new T.Euler()
  }
  /** Roots for one reach. `pools` decides where lilies may float. */
  plant(valley, pools, reach) {
    const st = this.stage, set = {reach, meshes: [], still: new Float32Array(24)}
    this.shapes.forEach(([shape, seeds], k) => {
      let arr = seeds
      if (k === 2) { arr = seeds.slice(); reseed(90 + reach); const ps = pools.filter(p => p.shape !== 3); for (let i = 0; i < arr.length / 4; i++) { const n = Math.floor(rnd() * ps.length), p = ps[n], a = rnd() * 6.28, r = Math.sqrt(rnd()) * .8; arr.set([p.x + Math.cos(a) * r * p.rx, p.y + Math.sin(a) * r * p.ry, pools.indexOf(p) + .01, rnd() * .98], i * 4) } }
      const g = geoOf(...shape)
      g.setAttribute('aSeed', new T.InstancedBufferAttribute(arr, 4))
      const mat = new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: HEAD + `#define KIND ${k}\n` + VERT, fragmentShader: HEAD + `#define KIND ${k}\n` + FRAG, defines: st.defines, side: T.DoubleSide,
        uniforms: {...st.shared, tA: {value: valley.a}, tB: {value: valley.b}, uOff: {value: valley.off}, uReeds: {value: 0}, uStill: {value: set.still}}})
      const m = new T.Mesh(g, mat)
      m.frustumCulled = false
      st.solid.add(m); set.meshes.push(m)
    })
    this.sets[reach] = set
  }
  /** Density follows the tier, and distant reaches make do with a third. */
  thin(current) {
    const c = COUNT[this.stage.tierName]
    for (const s of this.sets) if (s) s.meshes.forEach((m, k) => { const near = s.reach === current; m.geometry.instanceCount = Math.floor(c[k] * (near ? 1 : Math.abs(s.reach - current) === 1 ? .35 : .12)); m.visible = near || k !== 2 })
  }
  update(sim, reach, flags) {
    const w = sim.w, s = this.sets[reach]
    if (s) { s.meshes[1].material.uniforms.uReeds.value = flags.reeds ? 1 : 0; if (flags.lilies) w.land.pools.forEach((p, i) => { s.still[i] = p.still }); else s.still.fill(0) }
    const n = [0, 0, 0]
    if (w.mode !== 3) for (let r = 0; r < 4; r++) {
      const set = this.sets[r]; if (!set) continue
      const A = r === reach ? w.land.look_a : set.ground
      if (!A) continue
      for (let i = r * 64; i < r * 64 + 64; i++) {
        const p = w.book.plants[i]; if (!p.kind) continue
        const k = p.kind - 1, m = this.trees[k], j = n[k]++, c = (Math.floor(p.y) * 128 + Math.floor(p.x)) * 4, t = p.age, size = (.12 + 1.0 * (1 - (1 - t) ** 2.2)) * (.85 + (i * 37 % 10) / 33)
        this.v.set((64 - p.x) * CELL, A[c], p.y * CELL + r * STEP); this.q.setFromEuler(this.e.set(0, i * 2.3, 0)); m.setMatrixAt(j, this.m.compose(this.v, this.q, this.s.setScalar(size)))
      }
    }
    this.trees.forEach((m, k) => { m.count = n[k]; m.instanceMatrix.needsUpdate = true; m.visible = n[k] > 0 })
  }
  keep(reach, look) { if (this.sets[reach]) this.sets[reach].ground = look.slice() }
}
