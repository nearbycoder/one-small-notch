// Shader pieces shared by every material. All colour is linear until the
// final pass.
export const FULL = `
out vec2 vUv;
void main(){vUv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(vUv*2.-1.,0.,1.);}
`
export const NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float a=h21(mod(i,per)),b=h21(mod(i+vec2(1,0),per)),c=h21(mod(i+vec2(0,1),per)),d=h21(mod(i+vec2(1,1),per));
 return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p,float per){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p,per);p*=2.;per*=2.;a*=.5;}return s;}
vec3 voro(vec2 p,float per){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0);
 vec2 mr,mg;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=h22(mod(i+g,per));vec2 r=g+o*.86-f;float d=dot(r,r);if(d<a){a=d;mr=r;mg=g;id=mod(i+g,per);}}
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y);vec2 o=h22(mod(i+g,per));vec2 r=g+o*.86-f;if(dot(mr-r,mr-r)>1e-5)b=min(b,dot(.5*(mr+r),unit(r-mr)));}
 return vec3(sqrt(max(a,0.)),b,h21(id+7.));}
`
// Height field access. Everything is smoothed by the same quadratic B-spline,
// so ground and water stay consistent with each other.
export const FIELD = `
uniform highp sampler2D tA;uniform highp sampler2D tB;
const ivec2 DIM=ivec2(128,208);
vec4 spline(highp sampler2D t,vec2 p){vec2 i=floor(p+.5),f=p-i;
 vec2 w0=.5*(.5-f)*(.5-f),w1=.75-f*f,w2=.5*(.5+f)*(.5+f);ivec2 c=ivec2(i);vec4 s=vec4(0);
 for(int y=-1;y<=1;y++){float wy=y<0?w0.y:y==0?w1.y:w2.y;for(int x=-1;x<=1;x++){float wx=x<0?w0.x:x==0?w1.x:w2.x;
 s+=wx*wy*texelFetch(t,clamp(c+ivec2(x,y),ivec2(0),DIM-1),0);}}return s;}
`
export const LIGHT = `
uniform vec3 uSun;uniform vec3 uSunCol;uniform vec3 uSkyTop;uniform vec3 uSkyLow;uniform vec3 uBounce;uniform vec3 uFog;uniform float uTime;
uniform vec3 uEye;uniform highp sampler2DShadow tShadow;uniform mat4 uShadow;uniform float uSoft;uniform float uHaze;
float shade(vec3 p,vec3 n){vec4 q=uShadow*vec4(p+n*.09,1.);vec3 c=q.xyz/q.w*.5+.5;
 if(c.x<.002||c.x>.998||c.y<.002||c.y>.998||c.z>1.)return 1.;
 float s=0.;float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283;
 #ifdef SOFT
 mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
 for(int i=0;i<9;i++){float r=sqrt((float(i)+.5)/9.);float t=float(i)*2.39996;s+=texture(tShadow,vec3(c.xy+m*vec2(cos(t),sin(t))*r*uSoft,c.z-.0006));}
 return s/9.;
 #else
 return texture(tShadow,vec3(c.xy,c.z-.0009));
 #endif
}
vec3 skyc(vec3 d){float h=max(d.y,0.);vec3 c=mix(uSkyLow,uSkyTop,spow(clamp(h*1.35,0.,1.),.55));
 float s=max(dot(d,uSun),0.);c+=uSunCol*(spow(s,6.)*.05+spow(s,60.)*.12);return c;}
vec3 ambient(vec3 n){float u=n.y*.5+.5;return mix(uBounce,mix(uSkyLow,uSkyTop,.55)*.72,u*u*(3.-2.*u));}
vec3 lit(vec3 alb,vec3 n,vec3 v,float rough,float f0,float sh,float ao){
 float nl=max(dot(n,uSun),0.);vec3 h=unit(v+uSun);float nh=max(dot(n,h),0.),nv=max(dot(n,v),.02),vh=max(dot(v,h),0.);
 float a=rough*rough,a2=a*a;float d=nh*nh*(a2-1.)+1.;float D=a2/(3.1416*d*d);float k=(rough+1.)*(rough+1.)/8.;
 float G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);float F=f0+(1.-f0)*spow(1.-vh,5.);
 vec3 amb=ambient(n)*ao;float fr=f0+(max(1.-rough,f0)-f0)*spow(1.-nv,5.);
 return alb*(uSunCol*nl*sh+amb)+uSunCol*nl*sh*D*G*F+skyc(reflect(-v,n))*fr*ao*.8;}
vec3 haze(vec3 c,vec3 p){vec3 d=p-uEye;float l=max(length(d),1e-4);d/=l;float f=1.-exp(-spow(l*uHaze,1.6));
 f*=mix(1.,.55,clamp((p.y-20.)/40.,0.,1.));float s=spow(max(dot(d,uSun),0.),5.);return mix(c,uFog+uSunCol*s*.12,f);}
`
// GLSL leaves pow of a negative and normalize of nothing undefined, and drivers differ. Shaders here call these instead.
export const HEAD = `precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;
float spow(float b,float e){return pow(max(b,0.),e);}
vec3 spow(vec3 b,vec3 e){return pow(max(b,vec3(0)),e);}
vec3 unit(vec3 v){float l=dot(v,v);return l>1e-14?v*inversesqrt(l):vec3(0.,1.,0.);}
vec2 unit(vec2 v){float l=dot(v,v);return l>1e-14?v*inversesqrt(l):vec2(1.,0.);}
`
import {BufferGeometry, BufferAttribute} from '../../lib/three.js'
/** One triangle that covers the screen. FULL places it by vertex number. */
export const triangle = () => new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3))
