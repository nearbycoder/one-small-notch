import * as T from '../../lib/three.js'
import {HEAD, LIGHT, NOISE} from './glsl.js'
const V = `in vec3 position;uniform mat4 projectionMatrix,viewMatrix;uniform vec3 uEye;out vec3 vD;
void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(uEye+position*500.,1.);gl_Position=p.xyww;}`
const F = `in vec3 vD;out vec4 o0;${LIGHT}${NOISE}
float cl(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p,4096.);p=p*2.03+7.;a*=.52;}return s;}
void main(){vec3 d=normalize(vD);vec3 c=skyc(d);
 // Fair-weather cumulus standing in rows above the horizon.
 for(int k=0;k<2;k++){float h=.035+float(k)*.075;float w=.09+float(k)*.05;float a=atan(d.x,d.z)*(9.-float(k)*3.)+uTime*.002*float(k+1);
  float y=(d.y-h)/w;if(y>-.3&&y<2.2){float b=cl(vec2(a*2.,y*1.6+float(k)*20.)+3.);vec2 q=vec2(a*.8+40.,float(k)*9.);float lump=vn(q,4096.)*.62+vn(q*2.03+7.,4096.)*.36+b*.06;
  float top=lump*2.1-.25;float m=smoothstep(.02,.22,b*1.25-.28-max(0.,y-top)*.8-max(0.,-y)*3.)*smoothstep(.30,.55,lump);
  float li=clamp(b*1.5-.35+y*.25,0.,1.);vec3 cc=mix(uFog*vec3(.92,.84,.98),vec3(1.65,1.38,1.12),li);c=mix(c,cc,m*.92);}}
 c=mix(c,uFog*1.05,exp(-max(d.y,0.)*26.)*.75);if(d.y<0.)c=uFog;
 float s=max(dot(d,uSun),0.);c+=uSunCol*smoothstep(.9993,.9997,s)*6.;
 o0=vec4(c,1.);}`
export function sky(stage) {
  const m = new T.Mesh(new T.IcosahedronGeometry(1, 3), new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: HEAD + V, fragmentShader: HEAD + F, uniforms: stage.shared, side: T.DoubleSide, depthWrite: false}))
  m.frustumCulled = false
  m.renderOrder = 10
  stage.solid.add(m)
  return m
}
