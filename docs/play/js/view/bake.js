// Tileable surface detail, computed once on the GPU at start-up instead of
// downloaded. Every pattern repeats exactly at the texture edge.
import * as T from '../../lib/three.js'
import {FULL, NOISE, HEAD, triangle} from './glsl.js'

const CLAY = `
in vec2 vUv;layout(location=0) out vec4 o0;
${NOISE}
float height(vec2 u,out float crack,out float mott){
 vec2 w=u+.11*vec2(fbm(u*4.,4.)-.5,fbm(u*4.+3.,4.)-.5)+.02*vec2(vn(u*40.,40.)-.5,vn(u*40.+9.,40.)-.5);
 vec3 a=voro(w*5.,5.),b=voro(w*19.+.3,19.);
 float gate=smoothstep(.42,.62,fbm(u*5.+9.,5.));
 float c1=1.-smoothstep(.0,.018,a.y),c2=(1.-smoothstep(.0,.05,b.y))*gate;
 crack=max(c1,c2*.55);mott=fbm(u*8.,8.);
 float grain=fbm(u*64.,64.);
 float plate=a.z*.16+smoothstep(0.,.12,a.y)*.22;
 return plate+mott*.35+grain*.3-crack*.5;}
void main(){float c,m,t0,t1;float e=1./1024.;float h=height(vUv,c,m);
 float hx=height(vUv+vec2(e,0),t0,t1),hy=height(vUv+vec2(0,e),t0,t1);
 vec2 n=clamp(vec2(h-hx,h-hy)*7.,-1.,1.);
 o0=vec4(n*.5+.5,c,m);}
`
const RIPPLE = `
in vec2 vUv;layout(location=0) out vec4 o0;
${NOISE}
float wave(vec2 u){float s=0.;float a=.5;vec2 k=vec2(5.,3.);for(int i=0;i<7;i++){
 float n=vn(u*float(4<<(i/2))+float(i)*3.7,float(4<<(i/2)));s+=a*(1.-abs(sin(6.2831*(dot(u,k)+n*.9))));a*=.66;k=vec2(-k.y,k.x)+vec2(float(i&1)*3.,float((i+1)&1)*4.);}return s;}
void main(){float e=1./512.;float h=wave(vUv),x=wave(vUv+vec2(e,0)),y=wave(vUv+vec2(0,e));
 vec3 v=voro(vUv*14.+vec2(vn(vUv*20.,20.)),14.),w=voro(vUv*37.,37.);
 float foam=(1.-smoothstep(.02,.2,v.y))*.6+(1.-smoothstep(.0,.25,w.y))*.4;foam*=.55+.9*fbm(vUv*6.,6.);
 o0=vec4(clamp(vec2(h-x,h-y)*3.2,-1.,1.)*.5+.5,h*.45,clamp(foam,0.,1.));}
`
const CAUSTIC = `
in vec2 vUv;layout(location=0) out vec4 o0;
${NOISE}
void main(){vec2 u=vUv;vec2 w=u*6.+vec2(sin(6.2831*(u.y*2.+vn(u*4.,4.))),cos(6.2831*(u.x*2.+vn(u*4.+2.,4.))))*.13;
 vec3 a=voro(w,6.);vec2 w2=u*11.+vec2(vn(u*8.,8.),vn(u*8.+5.,8.))*.6;vec3 b=voro(w2,11.);
 float l=exp(-a.y*17.)*1.15+exp(-a.y*5.)*.28;float m=exp(-b.y*15.);
 o0=vec4(clamp(l*.8,0.,1.),clamp(m,0.,1.),0,1);}
`
export function bake(gl) {
  const scene = new T.Scene(), cam = new T.Camera()
  const tri = new T.Mesh(triangle())
  tri.frustumCulled = false
  scene.add(tri)
  const run = (size, frag) => {
    const rt = new T.WebGLRenderTarget(size, size, {
      wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 8,
    })
    tri.material = new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: FULL, fragmentShader: HEAD + frag, depthTest: false})
    gl.setRenderTarget(rt)
    gl.render(scene, cam)
    tri.material.dispose()
    return rt.texture
  }
  const out = {clay: run(1024, CLAY), ripple: run(512, RIPPLE), caustic: run(512, CAUSTIC)}
  gl.setRenderTarget(null)
  return out
}
