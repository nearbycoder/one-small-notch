// The sea. For most of the game it isn't there.
import * as T from '../../lib/three.js'
import {HEAD, LIGHT} from './glsl.js'
import {CELL} from './valley.js'
import {STEP, REACHES} from './scenery.js'

const V = `in vec3 position;uniform mat4 projectionMatrix,viewMatrix;uniform float uLevel;out vec3 vPos;
void main(){vPos=vec3(position.x,uLevel,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);}`
const F = `in vec3 vPos;layout(location=0) out vec4 o0;uniform sampler2D tScene;uniform highp sampler2D tDepth;uniform vec2 uRes;uniform vec2 uClip;uniform sampler2D tRipple;
${LIGHT}
float dist(float z){return uClip.x*uClip.y/(uClip.y-z*(uClip.y-uClip.x));}
void main(){
 if(abs(vPos.x)<${(63 * CELL).toFixed(2)}&&vPos.z<${(STEP * REACHES + 1.4).toFixed(2)})discard;
 vec2 uv=gl_FragCoord.xy/uRes;float own=dist(gl_FragCoord.z),behind=dist(texture(tDepth,uv).r);if(own>behind+.02)discard;
 vec3 v=normalize(uEye-vPos);float far=smoothstep(60.,420.,own);
 vec2 a=texture(tRipple,vPos.xz*.05+vec2(uTime*.012,uTime*.02)).rg,b=texture(tRipple,vPos.zx*.081-vec2(uTime*.017,-uTime*.009)).rg,c=texture(tRipple,vPos.xz*.013+vec2(-uTime*.004,uTime*.006)).rg;
 vec2 r=((a+b-1.)*.17+(c-.5)*.34)*(1.-far*.72);vec3 n=normalize(vec3(r.x,1.,r.y));
 vec2 off=n.xz*vec2(-1.,1.)*.9/own*smoothstep(0.,2.,behind-own);float z=dist(texture(tDepth,uv+off).r);if(z<own){off=vec2(0);z=behind;}
 float path=(z-own)*.75;vec3 tr=exp(-vec3(1.15,.10,.125)*path);float sh=own<150.?shade(vPos,vec3(0,1,0)):1.;
 vec3 sc=vec3(.006,.34,.38)*(.35+.65*sh)*(uSunCol*.3+.25);
 vec3 col=texture(tScene,uv+off).rgb*tr+sc*(1.-exp(-vec3(1.4,.42,.42)*path));
 float nv=max(dot(n,v),0.),fr=.022+.978*pow(1.-nv,5.)*(1.-far*.35);vec3 rd=reflect(-v,n);rd.y=abs(rd.y);col=mix(col,skyc(rd),fr);
 vec3 h=normalize(v+uSun);float nh=max(dot(n,h),0.);col+=uSunCol*sh*(pow(nh,360.)*4.+pow(nh,60.)*.16);
 // Small waves come in along the shore.
 float wave=sin(path*2.6-uTime*1.1+texture(tRipple,vPos.xz*.02).b*7.),fo=smoothstep(1.5,.0,path)*smoothstep(.25,1.,wave*.6+texture(tRipple,vPos.xz*.16+uTime*.01).a);
 float cap=texture(tRipple,vPos.xz*vec2(.031,.047)+vec2(uTime*.012,uTime*.004)).a*texture(tRipple,vPos.zx*.013+uTime*.003).b;fo+=smoothstep(.34,.52,cap)*.3*(1.-far);
 col=mix(col,vec3(.86,.93,.92)*(uSunCol*.62*sh+ambient(n)*.8),clamp(fo,0.,.9));
 o0=vec4(haze(mix(texture(tScene,uv).rgb,col,smoothstep(0.,.12,path)),vPos),1.);}`

export class Sea {
  constructor(stage) {
    const g = new T.PlaneGeometry(900, 960); g.rotateX(-Math.PI / 2); g.translate(10, 0, 655)
    this.level = {value: -13.4}
    this.mesh = new T.Mesh(g, new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: HEAD + V, fragmentShader: HEAD + F, defines: stage.defines, uniforms: {...stage.shared, uLevel: this.level}, side: T.DoubleSide}))
    this.mesh.frustumCulled = false; this.mesh.visible = false
    stage.fluid.add(this.mesh)
  }
  /** `full` is 0 for the desert and 1 for the sea as it was. */
  set(full) { this.full = full; this.level.value = -13.2 + 5.6 * full; this.mesh.visible = full > .001 }
}
