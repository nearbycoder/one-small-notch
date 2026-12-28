// One reach of the staircase: the ground and the water standing on it. Both
// meshes share a grid and read their heights from the simulation's textures.
import * as T from '../../lib/three.js'
import {FULL, FIELD, LIGHT, HEAD} from './glsl.js'

export const W = 128, H = 208, CELL = .36

const float = (w, h) => {
  const t = new T.DataTexture(new Float32Array(w * h * 4), w, h, T.RGBAFormat, T.FloatType)
  t.magFilter = t.minFilter = T.NearestFilter
  t.needsUpdate = true
  return t
}

// Normals, soft occlusion and rim shape, computed from the height field.
const RELIEF = `
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
in vec2 vUv;${FIELD}
float g(vec2 p){return spline(tA,p).x;}
void main(){vec2 p=vUv*vec2(DIM)-.5;const float C=${CELL};float e=.5;
 vec4 c=spline(tA,p);
 float gx=g(p+vec2(e,0))-g(p-vec2(e,0)),gy=g(p+vec2(0,e))-g(p-vec2(0,e));
 vec3 n=normalize(vec3(gx,C,-gy));
 float occ=0.,avg=0.;
 for(int i=0;i<8;i++){float a=float(i)*.7854+.3;vec2 d=vec2(cos(a),sin(a));float m=0.;
  for(int k=1;k<=4;k++){float r=float(k*k)*.55+.7;float dh=texelFetch(tA,clamp(ivec2(p+d*r+.5),ivec2(0),DIM-1),0).x-c.x;
   m=max(m,(dh-.05)/(r*C));if(k==3)avg+=dh;}
  occ+=m/sqrt(1.+m*m);}
 float ao=1.-occ/8.;float rim=clamp(-avg/8.*1.35,0.,1.);
 o0=vec4(n.x,n.z,ao*ao,rim);
 o1=spline(tB,p);o1.b=clamp(o1.b,0.,1.);
 vec4 l=spline(tA,p-vec2(1,0)),r=spline(tA,p+vec2(1,0)),u=spline(tA,p-vec2(0,1)),v=spline(tA,p+vec2(0,1));
 float wl=l.y>l.x?l.y:c.y,wr=r.y>r.x?r.y:c.y,wu=u.y>u.x?u.y:c.y,wv=v.y>v.x?v.y:c.y;
 vec3 wn=normalize(vec3(wr-wl,2.*C,-(wv-wu)));
 o2=vec4(wn.x,wn.z,c.y-c.x,length(c.zw));}
`
const GRID = `
in vec2 aCell;uniform mat4 projectionMatrix,viewMatrix;uniform vec3 uOff;
out vec3 vPos;out vec2 vUv;out vec4 vA;
${FIELD}
vec3 place(vec2 c,float y){return vec3((64.-c.x)*${CELL},y,c.y*${CELL})+uOff;}
`
const CLAYFN = `
uniform sampler2D tClay;uniform sampler2D tCaustic;uniform sampler2D tRipple;
vec3 strata(float y,float w){float t=y*.9+w*.9;float a=sin(t*2.1)*.5+.5,b=sin(t*5.3+1.7)*.5+.5,c=smoothstep(.86,.97,sin(t*1.27+.6));
 vec3 k=mix(vec3(.50,.145,.095),vec3(.62,.235,.16),a);k=mix(k,vec3(.40,.105,.075),b*.45);return mix(k,vec3(.80,.50,.33),c*.62);}
struct Clay{vec3 alb;vec3 n;float rough;float ao;};
// Dry clay from its shape: rose floors, ochre rims, banded faces, cracks.
Clay clay(vec3 p,vec3 n,float rim,float moist,float earth){
 float steep=smoothstep(.82,.55,n.y);
 vec2 uf=p.xz*.105,us=vec2(dot(p.xz,normalize(vec2(-n.z,n.x)+1e-4)),p.y*1.4)*.13;
 vec4 a=texture(tClay,uf),b=texture(tClay,us),f=texture(tClay,uf*4.7+.37);
 vec4 t=mix(a,b,steep);float big=texture(tClay,p.xz*.017+.2).a;
 vec3 top=mix(vec3(.50,.155,.105),vec3(.61,.225,.145),t.a*1.3-.2);
 top=mix(top,vec3(.43,.115,.08),smoothstep(.45,.7,big)*.6);
 vec3 och=mix(vec3(.60,.255,.055),vec3(.72,.36,.10),f.a);
 top=mix(top,och,smoothstep(.08,.45,rim+(t.a-.5)*.35)*.9);
 top=mix(top,och*vec3(.98,.9,.82),earth);
 vec3 face=strata(p.y+(t.a-.5)*.5,big*2.);face=mix(face,och*.82,earth*.75);
 vec3 c=mix(top,face,steep);
 c*=.86+.28*f.a;c*=1.-t.b*.40*smoothstep(.25,.7,big+.12)*(1.-moist*.5);
 float wet=smoothstep(.05,.75,moist+(t.a-.5)*.25);
 c*=mix(vec3(1),vec3(.44,.40,.42),wet);
 vec2 d=(t.rg*2.-1.)*.62+(f.rg*2.-1.)*.5;d*=1.-wet*.45;
 vec3 tn=normalize(n+vec3(d.x,0,d.y)*(1.-steep)+vec3(-n.z*d.x,d.y*.9,n.x*d.x)*steep);
 return Clay(c,tn,mix(.93,.34,wet),1.-t.b*.35);}
float net(vec2 p,float t){vec4 q=texture(tRipple,p*.045+vec2(t*.006,-t*.004));p+=(q.rg*2.-1.)*2.2;
 float a=texture(tCaustic,p*.27+vec2(t*.021,t*.014)).r,b=texture(tCaustic,p.yx*.21-vec2(t*.017,-t*.019)+.4).r,c=texture(tCaustic,p*.43+vec2(-t*.03,t*.026)).g;
 float patch_=smoothstep(.25,.85,texture(tRipple,p.yx*.021-t*.003).b*2.1);
 return (min(a,b)*2.6+a*b*2.2)*(.25+1.05*patch_)+c*.22*patch_;}
`
const GROUND_V = GRID + `
void main(){vA=spline(tA,aCell);vPos=place(aCell,vA.x);vUv=(aCell+.5)/vec2(DIM);gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);}
`
const GROUND_F = `
in vec3 vPos;in vec2 vUv;in vec4 vA;layout(location=0) out vec4 o0;
uniform sampler2D tR0;uniform sampler2D tR1;uniform sampler2D tR2;uniform sampler2D tKind;uniform vec4 uCut;
${LIGHT}${CLAYFN}
void main(){vec4 r=texture(tR0,vUv),s=texture(tR1,vUv),w=texture(tR2,vUv);
 vec3 n=vec3(r.x,sqrt(max(0.,1.-r.x*r.x-r.y*r.y)),r.y);
 float earth=texture(tKind,vUv).r;float moist=s.r;
 Clay c=clay(vPos,n,r.w,moist,earth);
 vec4 t=texture(tClay,vPos.xz*.21+.1);
 float under=smoothstep(.03,.3,w.z);float gr=(1.-under*.9)*smoothstep(t.a*.75+.12,t.a*.75+.42,s.g*1.05)*smoothstep(.35,.72,n.y);
 vec3 moss=mix(vec3(.17,.23,.035),vec3(.30,.36,.06),texture(tClay,vPos.xz*.5).a);moss=mix(moss,vec3(.09,.17,.04),smoothstep(.6,1.,s.g)*.5);
 c.alb=mix(c.alb,moss*mix(1.,.72,moist),gr*.92);c.rough=mix(c.rough,.85,gr);
 vec3 v=normalize(uEye-vPos);float sh=shade(vPos,n);float ao=r.z*c.ao;
 float d=w.z;
 vec3 col=lit(c.alb,c.n,v,c.rough,mix(.03,.045,moist),sh,ao);
 if(d>.01){float k=smoothstep(.01,.22,d);vec2 q=vPos.xz+uSun.xz/uSun.y*d*.7+n.xz*.3;
  float ca=net(q,uTime);float fade=exp(-d*.26);
  col*=mix(1.,.80,k);col+=c.alb*uSunCol*max(dot(n,uSun),.15)*sh*ca*k*fade*1.5*vec3(1.,.96,.72);}
 float ring=length(vPos.xz-uCut.xy);col+=uCut.z*vec3(1.,.78,.4)*smoothstep(.10,.0,abs(ring-1.05))*.55*(1.-smoothstep(.5,1.1,uCut.w-vPos.y));
 o0=vec4(haze(col,vPos),1.);}
`
const WATER_V = GRID + `
void main(){vA=spline(tA,aCell);vPos=place(aCell,vA.y);vUv=(aCell+.5)/vec2(DIM);gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);}
`
const WATER_F = `
in vec3 vPos;in vec2 vUv;in vec4 vA;layout(location=0) out vec4 o0;
uniform sampler2D tR1;uniform sampler2D tR2;uniform sampler2D tScene;uniform highp sampler2D tDepth;uniform vec2 uRes;uniform vec2 uClip;uniform mat4 uVP;uniform mat4 uInv;
${LIGHT}
uniform sampler2D tRipple;
float dist(float z){return uClip.x*uClip.y/(uClip.y-z*(uClip.y-uClip.x));}
#ifdef SSR
vec4 trace(vec3 p,vec3 r){float t=.25;for(int i=0;i<22;i++){t*=1.24;vec3 q=p+r*t;vec4 c=uVP*vec4(q,1.);if(c.w<=0.)break;vec2 u=c.xy/c.w*.5+.5;
  if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float z=dist(texture(tDepth,u).r);float dz=c.w-z;
  if(dz>0.&&dz<t*.55+.25){float e=smoothstep(0.,.12,min(min(u.x,1.-u.x),min(u.y,1.-u.y)));return vec4(texture(tScene,u).rgb,e);}}return vec4(0);}
#endif
void main(){
 float deep=vA.y-vA.x;if(deep<.002)discard;
 vec2 uv=gl_FragCoord.xy/uRes;float own=dist(gl_FragCoord.z),behind=dist(texture(tDepth,uv).r);if(own>behind+.02)discard;
 vec4 s=texture(tR1,vUv),w=texture(tR2,vUv);
 vec2 fl=vec2(-vA.z,vA.w);float sp=length(fl);fl*=min(1.,3.2/max(sp,.001));
 // Two layers of ripples ride the current and cross-fade before they stretch.
 float t0=fract(uTime*.55),t1=fract(uTime*.55+.5);float m=abs(t0*2.-1.);
 vec2 p=vPos.xz*.21;vec4 a=texture(tRipple,p-fl*t0*.33),b=texture(tRipple,p+.43-fl*t1*.33);vec4 r=mix(a,b,m);
 vec2 calm=texture(tRipple,vPos.xz*.11+vec2(uTime*.018,uTime*.013)).rg+texture(tRipple,vPos.zx*.17-vec2(uTime*.016,-uTime*.011)).rg-1.;
 vec2 rip=(r.rg*2.-1.)*(.12+min(sp,3.)*.16)+calm*.16;
 vec3 n=vec3(w.x,0.,w.y);n.y=sqrt(max(.05,1.-dot(w.xy,w.xy)));vec3 big=n;n=normalize(n+vec3(rip.x,0.,rip.y));
 vec3 v=normalize(uEye-vPos);float sh=shade(vPos,vec3(0,1,0));
 // The back of a wave would mirror nothing but sky. Lean it round to face us.
 n=normalize(n+v*max(0.,.24-dot(n,v)));
 vec2 off=(n.xz-big.xz*.4)*vec2(-1.,1.)*min(deep,1.2)*.9/own;
 float z=dist(texture(tDepth,uv+off).r);if(z<own){off=vec2(0);z=behind;}
 vec3 bg=texture(tScene,uv+off).rgb;float path=min(z-own,deep*3.)*.5+deep*.8;
 float mud=clamp(s.a*2.2,0.,1.);
 vec3 sig=mix(vec3(1.15,.10,.125),vec3(4.2,6.,8.5),mud);vec3 tr=exp(-sig*path);
 float day=.35+.65*sh;vec3 sc=mix(vec3(.008,.47,.45),vec3(.44,.17,.055),mud)*day*(uSunCol*.3+.25);
 sc*=mix(1.1,.78,clamp(deep*.5,0.,1.));
 vec3 col=bg*tr+sc*(1.-exp(-(sig+vec3(.45,.45,.45)*(1.-mud))*path));
 float nv=max(dot(n,v),0.);float F=.022+.978*pow(1.-nv,5.);vec3 rd=reflect(-v,n);rd.y=abs(rd.y);
 vec3 re=skyc(rd);
 #ifdef SSR
 vec4 h=trace(vPos,rd);re=mix(re,h.rgb,h.a);
 #endif
 col=mix(col,re,F);
 vec3 hv=normalize(v+uSun);float nh=max(dot(n,hv),0.);col+=uSunCol*sh*(pow(nh,420.)*5.+pow(nh,70.)*.16);
 // Foam: clumps where water fights itself, streaks where it falls.
 float fall=smoothstep(.55,.9,1.-big.y)*smoothstep(.8,2.,sp);
 float fo=clamp(s.b*.95+fall*.5-.16,0.,1.);
 float pat=mix(texture(tRipple,vPos.xz*.37-fl*t0*.5).a,texture(tRipple,vPos.xz*.37+.31-fl*t1*.5).a,m)*.7+r.b*.55;
 float edge=(1.-smoothstep(.0,.06,deep))*.35*smoothstep(.15,.8,sp);
 float f=smoothstep(1.02-fo*.8,1.4-fo*.75,pat+fo*.22)*smoothstep(.0,.08,fo)*(.35+.65*fo)+edge*pat;f=clamp(f,0.,1.);
 vec3 fc=mix(vec3(.86,.93,.90),vec3(.78,.58,.42),mud*.7)*(uSunCol*(.35+.65*max(dot(n,uSun),0.))*sh*.8+ambient(n)*.9);
 col=mix(col,fc,f*.93);
 float al=smoothstep(.002,.03,deep);
 o0=vec4(haze(mix(texture(tScene,uv).rgb,col,al),vPos),1.);}
`
const CAST_F = `layout(location=0) out vec4 o0;void main(){o0=vec4(1.);}`

export function grid(step) {
  const nx = (W - 1) / step + 1, ny = (H - 1) / step + 1
  const pos = new Float32Array(nx * ny * 2), idx = new Uint32Array((nx - 1) * (ny - 1) * 6)
  let k = 0
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { pos[k++] = x * step; pos[k++] = y * step }
  k = 0
  for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i = y * nx + x
    if ((x + y) & 1) idx.set([i, i + 1, i + nx, i + 1, i + nx + 1, i + nx], k)
    else idx.set([i, i + 1, i + nx + 1, i, i + nx + 1, i + nx], k)
    k += 6
  }
  const g = new T.BufferGeometry()
  g.setAttribute('aCell', new T.BufferAttribute(pos, 2))
  g.setIndex(new T.BufferAttribute(idx, 1))
  return g
}

export class Valley {
  constructor(stage, off = [0, 0, 0]) {
    this.stage = stage
    this.off = new T.Vector3(...off); this.front = []
    this.a = float(W, H)
    this.b = float(W, H)
    this.kind = new T.DataTexture(new Uint8Array(W * H), W, H, T.RedFormat, T.UnsignedByteType)
    this.kind.magFilter = this.kind.minFilter = T.LinearFilter
    this.kind.unpackAlignment = 1
    this.relief = new T.WebGLRenderTarget(W * 2, H * 2, {count: 3, type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false})
    const f = {tA: {value: this.a}, tB: {value: this.b}, uOff: {value: this.off}}
    const r = {tR0: {value: this.relief.textures[0]}, tR1: {value: this.relief.textures[1]}, tR2: {value: this.relief.textures[2]}, tKind: {value: this.kind}}
    const make = (v, fr, more = {}) => new T.RawShaderMaterial({
      glslVersion: T.GLSL3, vertexShader: HEAD + v, fragmentShader: HEAD + fr, defines: stage.defines,
      uniforms: {...stage.shared, ...f, ...r, ...more}, side: T.DoubleSide,
    })
    this.pass = make(FULL, RELIEF)
    const geo = stage.grid
    this.ground = new T.Mesh(geo, make(GROUND_V, GROUND_F, {uCut: {value: new T.Vector4()}}))
    this.ground.userData.cast = make(GROUND_V, CAST_F)
    this.water = new T.Mesh(geo, make(WATER_V, WATER_F))
    this.ground.frustumCulled = this.water.frustumCulled = false
    stage.solid.add(this.ground)
    stage.fluid.add(this.water)
  }
  /** `dt` given: this reach is live, so new water arrives as a brown, foaming
   *  front and clears behind itself. `front` collects where it's breaking. */
  read(land, dt = 0, k = 1) {
    this.a.image.data.set(land.look_a)
    const b = this.b.image.data; b.set(land.look_b)
    if (dt) {
      const A = land.look_a, t = this.age ||= new Float32Array(W * H).fill(9), f = this.front; f.length = 0
      for (let i = 0; i < W * H; i++) {
        const j = i * 4
        if (A[j + 1] - A[j] < .03) { t[i] = Math.max(0, t[i] - dt * 1.5 * Math.min(4, t[i])); continue }
        const n = t[i]; if (n > 8) continue; t[i] = n + dt
        const v = Math.abs(A[j + 2]) + Math.abs(A[j + 3]), go = Math.min(1, v * .55), foam = Math.max(0, 1.25 - n / 1.5) * go, mud = Math.exp(-n * .30) * (.55 + .45 * go) * .62 * k
        if (foam > b[j + 2]) b[j + 2] = foam
        if (mud > b[j + 3]) b[j + 3] = mud
        if (n < .35 && v > 1 && f.length < 400) f.push(i)
      }
    }
    this.a.needsUpdate = this.b.needsUpdate = true
  }
  readKind(kind) {
    const d = this.kind.image.data
    for (let i = 0; i < d.length; i++) d[i] = kind[i] === 1 ? 255 : 0
    this.kind.needsUpdate = true
  }
}
export {CLAYFN}
