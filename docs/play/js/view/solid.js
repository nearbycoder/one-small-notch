// Lit material for everything that isn't ground or water, and the loader for
// the sculpted cast.
import * as T from '../../lib/three.js'
import {HEAD, LIGHT} from './glsl.js'

const VERT = `
in vec3 position;in vec3 normal;in vec4 color;
#ifdef RIGGED
in vec2 bone;in float weight;uniform mat4 uBones[RIGGED];
#endif
#ifdef INST
in mat4 instanceMatrix;in vec4 tint;out vec4 vT;
#endif
uniform mat4 projectionMatrix,viewMatrix,modelMatrix;uniform float uTime;
out vec3 vPos;out vec3 vN;out vec4 vC;out vec3 vO;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vO=position;vC=color;
#ifdef RIGGED
 mat4 a=uBones[int(bone.x)],b=uBones[int(bone.y)];vec4 q=mix(a*p,b*p,weight);n=mix(mat3(a)*n,mat3(b)*n,weight);p=q;
#endif
 mat4 m=modelMatrix;
#ifdef INST
 m=m*instanceMatrix;vT=tint;
#endif
 vec4 w=m*p;
#ifdef LEAFY
 float bend=max(0.,position.y-.4)*.045;w.xz+=vec2(sin(uTime*1.3+w.x*.35+w.z*.2),cos(uTime*1.07+w.z*.4))*bend+sin(uTime*4.1+position.x*9.+position.z*7.)*bend*.35;
#endif
 vPos=w.xyz;vN=normalize(mat3(m)*n);gl_Position=projectionMatrix*viewMatrix*w;}`
const FRAG = `
in vec3 vPos;in vec3 vN;in vec4 vC;in vec3 vO;layout(location=0) out vec4 o0;
#ifdef INST
in vec4 vT;
#endif
uniform sampler2D tClay;uniform float uGlow;uniform float uWet;uniform float uFill;
${LIGHT}
void main(){vec3 n=normalize(vN);vec3 c=vC.rgb*vC.rgb;int f=int(vC.a*255./16.+.5);if(!gl_FrontFacing&&f!=11)n=-n;
#ifdef INST
 c*=vT.rgb;
#endif
 vec3 an=abs(n);vec2 u=an.y>an.x&&an.y>an.z?vO.xz:(an.x>an.z?vO.zy:vO.xy);
 vec4 t=texture(tClay,u*1.7),s=texture(tClay,u*.45+.3);float rough=.8,f0=.035;vec2 d=(t.rg*2.-1.)*.35;vec3 v=normalize(uEye-vPos);float sheen=0.,wrap=0.;
 if(f==1){vec4 g=texture(tClay,vec2(u.x*3.1,u.y*.32));c*=.72+.5*g.a;d=(g.rg*2.-1.)*.5;rough=.74;}
 else if(f==2){rough=.36+.3*t.a;f0=.5;c*=.75+.5*s.a;d*=.6;c=mix(c,vec3(.22,.075,.022),smoothstep(.52,.72,s.a)*.55);}
 else if(f==3){vec4 g=texture(tClay,vec2(u.x*4.3,u.y*1.1));d=(g.rg*2.-1.)*.55;c*=.8+.4*g.a;rough=.88;sheen=.5;}
 else if(f==4){float w=sin(u.x*520.)*sin(u.y*520.);c*=.93+.09*w;c*=.86+.28*s.a;rough=.94;sheen=.35;}
 else if(f==5){float r=length(vO.xz+vec2(0.,.02)),a=atan(vO.z+.02,vO.x);float w=sin(a*92.+floor(r*52.)*3.14)*.5+.5;c*=.70+.46*w;d=vec2(cos(a*92.+floor(r*52.)*3.14)*.42,sin(r*326.)*.3);rough=.72;sheen=.2;wrap=.35;}
 else if(f==6){rough=.52;wrap=.4;d*=.25;}
 else if(f==7){d*=1.7;c*=.7+.55*s.a;c*=1.-t.b*.4;rough=.9;}
 else if(f==11){rough=.62;wrap=.75;c*=.78+.4*s.a;d*=.4;}
 else if(f==9){rough=.12;f0=.05;d=vec2(0);}
 else if(f==10){rough=.55;c*=.75+.45*s.a;d*=.7;}
 if(f==8){o0=vec4(haze(c*uGlow,vPos),1.);return;}
 vec3 tx=normalize(cross(n,vec3(.31,.9,.29))),ty=cross(n,tx);n=normalize(n+tx*d.x*.55+ty*d.y*.55);
 c*=mix(1.,.62,uWet);rough=mix(rough,.35,uWet*.8);
 float sh=shade(vPos,n);vec3 col=lit(c,n,v,rough,f0,sh,1.);
 // Light that leaks through skin and straw, fuzz that catches it at the edge.
 col+=c*uSunCol*wrap*(.25+.75*sh)*smoothstep(-.7,.4,dot(n,uSun))*(1.-max(dot(n,uSun),0.))*.55*vec3(1.,.62,.42);
 float rim=pow(1.-max(dot(n,v),0.),3.);col+=(c+.04)*rim*(sheen*1.7+.35)*(uSkyLow*.45+uSunCol*.22*sh);
 // A reflector held just beside the lens, for people we want to see.
 if(uFill>0.)col+=c*uFill*(.35+.65*max(0.,dot(n,normalize(v+vec3(0.,.15,0.)))))*vec3(1.25,.98,.80);
 o0=vec4(haze(col,vPos),1.);}`
const CAST = `layout(location=0) out vec4 o0;void main(){o0=vec4(1.);}`

export function solid(stage, {inst = false, bones = 0, leafy = false} = {}) {
  const defines = {...stage.defines}
  if (inst) defines.INST = 1
  if (bones) defines.RIGGED = bones
  if (leafy) defines.LEAFY = 1
  const uniforms = {...stage.shared, uGlow: {value: 1}, uWet: {value: 0}, uFill: {value: 0}}
  if (bones) uniforms.uBones = {value: Array.from({length: bones}, () => new T.Matrix4())}
  const make = f => {
    const m = new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: HEAD + VERT, fragmentShader: HEAD + f, uniforms, defines, side: T.DoubleSide})
    stage.watch(m, defines)
    return m
  }
  const mat = make(FRAG)
  mat.userData.cast = make(CAST)
  return mat
}
/** A mesh that throws a shadow. */
export function mesh(geo, mat) {
  const m = new T.Mesh(geo, mat)
  m.userData.cast = mat.userData.cast
  return m
}
export function crowd(geo, mat, count) {
  const g = geo.clone()
  g.setAttribute('tint', new T.InstancedBufferAttribute(new Float32Array(count * 4).fill(1), 4))
  const m = new T.InstancedMesh(g, mat, count)
  m.userData.cast = mat.userData.cast
  m.frustumCulled = false
  m.count = 0
  return m
}

/** Reads the packed sculptures. Each becomes a geometry plus its skeleton. */
export async function loadCast(url) {
  const buf = await (await fetch(url)).arrayBuffer(), dv = new DataView(buf), len = dv.getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), base = 4 + len, out = {}
  for (const [name, h] of Object.entries(head)) {
    const n = h.verts, at = base + h.at, g = new T.BufferGeometry()
    const i16 = new T.InterleavedBuffer(new Int16Array(buf.slice(at, at + n * 20)), 10)
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), bone = new Uint8Array(n * 2), w = new Float32Array(n)
    const a = i16.array, bytes = new Uint8Array(a.buffer), signed = new Int8Array(a.buffer)
    for (let i = 0; i < n; i++) {
      const o = i * 20
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = a[i * 10 + k] / 32767 * h.span; nor[i * 4 + k] = signed[o + 8 + k] }
      w[i] = a[i * 10 + 3] / 32767
      for (let k = 0; k < 4; k++) col[i * 4 + k] = bytes[o + 12 + k]
      bone[i * 2] = bytes[o + 16]; bone[i * 2 + 1] = bytes[o + 17]
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.BufferAttribute(nor, 4, true))
    g.setAttribute('color', new T.BufferAttribute(col, 4, true))
    if (h.bones.length > 1) {
      g.setAttribute('bone', new T.BufferAttribute(bone, 2))
      g.setAttribute('weight', new T.BufferAttribute(w, 1))
    }
    const ib = at + n * 20
    g.setIndex(new T.BufferAttribute(h.wide ? new Uint32Array(buf.slice(ib, ib + h.index * 4)) : new Uint16Array(buf.slice(ib, ib + h.index * 2)), 1))
    out[name] = {geo: g, bones: h.bones, joints: h.joints}
  }
  return out
}

/** A skeleton posed by hand: each bone keeps a turn and a shift from rest. */
export class Rig {
  constructor(stage, model) {
    this.model = model
    this.mat = solid(stage, {bones: Math.max(2, model.bones.length)})
    this.mesh = mesh(model.geo, this.mat)
    this.mesh.frustumCulled = false
    this.group = this.mesh
    this.b = {}
    this.order = []
    for (const [name, [parent, at]] of Object.entries(model.joints)) {
      const p = parent ? model.joints[parent][1] : [0, 0, 0]
      const b = {name, parent: this.b[parent], rest: new T.Vector3(...at), off: new T.Vector3(at[0] - p[0], at[1] - p[1], at[2] - p[2]), move: new T.Vector3(), q: new T.Quaternion(), size: 1, world: new T.Matrix4()}
      this.b[name] = b
      this.order.push(b)
    }
    this.out = this.mat.uniforms.uBones.value
    this.tmp = new T.Matrix4()
    this.one = new T.Vector3(1, 1, 1)
    this.v = new T.Vector3()
  }
  pose() {
    this.order.forEach((b, i) => {
      this.v.copy(b.off).add(b.move)
      b.world.compose(this.v, b.q, this.one)
      if (b.size !== 1) b.world.scale(this.v.setScalar(b.size))
      if (b.parent) b.world.premultiply(b.parent.world)
      this.out[i].multiplyMatrices(b.world, this.tmp.makeTranslation(-b.rest.x, -b.rest.y, -b.rest.z))
    })
  }
  /** Where a bone's joint is now, in the model's space. */
  joint(name, v = new T.Vector3()) { return v.setFromMatrixPosition(this.b[name].world) }
}
