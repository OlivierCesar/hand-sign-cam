// The "awakened" look on the person: white hair with floating strands, and glowing blue eyes. Your own camera, live; nothing is saved.
// Runs before an effect, on the camera picture and the person mask, so every effect gets the changed person.
import { NOISE } from './effects/noise.js';

const EYES = `
uniform vec4 uL,uLb,uR,uRb; uniform float uIris; // corners (a.xy, b.zw); lid heights (up, low), iris centre
float eye(vec2 p,vec4 c,vec4 b){ vec2 m=(c.xy+c.zw)*.5,x=(c.zw-c.xy)*.5; float l=max(length(x),1e-4); x/=l; vec2 y=vec2(-x.y,x.x); if(y.y<0.)y=-y; vec2 q=p-m; float u=dot(q,x)/l,v=dot(q,y),s=max(1.-u*u,0.);
  float e=.10*l; return smoothstep(0.,e,b.x*s-v)*smoothstep(0.,e,v+b.y*s); }
float open(vec4 c,vec4 b){ return smoothstep(.10,.26,(b.x+b.y)/max(length(c.zw-c.xy),1e-4)); }`;

export const PERSON = NOISE + EYES + `
in vec2 vUv; layout(location=0) out vec4 o; layout(location=1) out vec4 oM;
uniform sampler2D uVideo,uMask,uSoft; uniform float uAspect,uTime,uK; uniform vec4 uHead; // centre, half height of the face, how sure
vec2 A; float hair(vec2 p){ return smoothstep(.14,.52,texture(uSoft,p/A+.5).g); }
vec3 vid(vec2 p,float lod){ return textureLod(uVideo,p/A+.5,lod).rgb; }
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){
  A=vec2(uAspect,1.); vec2 p=(vUv-.5)*A; float R=max(uHead.z,.02),K=uK,F=uHead.w*K; vec3 c=texture(uVideo,vUv).rgb; float m=texture(uMask,vUv).r;
  vec2 d=p-uHead.xy; float r=length(d)+1e-4;
  // the whole head of hair lifts and sways a little
  float top=smoothstep(.2,1.5,d.y/R); vec2 ps=p-F*R*top*vec2(.055*sin(uTime*1.5+d.y/R*1.8),.10+.035*sin(uTime*1.1+d.x/R*1.5));
  float h1=hair(p),h2=hair(ps),h=max(h1,h2); vec2 at=mix(p,ps,h2);
  // floating strands: outside the hair, walk back toward the head and see how far the hair is
  float strand=0.,shade=1.;
  if(F>.01&&h<.99&&r<R*3.4&&d.y>-R*.9){ float a0=atan(d.x,d.y),far=max(r/R-.9,0.);
    // distance back to the hair, smooth, up to the longest strand
    float LM=R*.62,edge=1.; vec2 in1=-normalize(mix(d/r,vec2(0.,1.),.35)); for(int j=1;j<=14;j++){ float s=float(j)/14.,g=hair(ps+in1*LM*s); if(g>.5){ float lo=s-1./14.,hi=s; for(int i=0;i<5;i++){ float mid=(lo+hi)*.5; if(hair(ps+in1*LM*mid)>.5)hi=mid; else lo=mid; } edge=hi; break; } }
    if(edge<1.) for(int k=0;k<4;k++){ float KK=float(k),N=74.+KK*47.,a=a0+(.10*sin(uTime*(.9+KK*.23)+far*3.+KK*1.7)+.05*sin(uTime*.6+a0*3.+KK*4.)+.05*sin(a0*5.+KK*2.))*far*F;
      float u=a/6.28318*N+KK*.37,id=floor(u),f=abs(fract(u)-.5)*2.,H=h11(id+KK*41.),clump=.45+.75*noise(vec2(a0*4.+KK*.6,KK*3.)),L=(.14+.86*H*H)*clump*F*(.88+.12*sin(uTime*(1.1+H)+id*2.)); float x=edge/max(L,1e-3);
      float al=max(smoothstep(1.,.35,x)*smoothstep(1.,.25,f+x*.65)*(.92-.13*KK),smoothstep(.045,.0,edge)*F)*smoothstep(-.30,.35,d.y/r)*(1.-smoothstep(.7,1.,h)); if(al>strand){strand=al;shade=.78+.30*h11(id*1.7+KK*9.)-.12*f;} } }
  // white hair: keep the light and dark of the real strands, change the colour
  if(h+strand>.003&&K>.003){ float w=1e-3,s=0.; for(int j=0;j<10;j++){ float a=float(j)*2.4,q=R*(.10+.05*float(j)); vec2 e=at+vec2(cos(a),sin(a))*q; float g=hair(e); s+=g*lum(vid(e,3.)); w+=g; }
    float mean=s/w,face=lum(vid(uHead.xy,5.)),amb=mix(.86,clamp(.58+face*.70,.66,1.02),uHead.w),x=(lum(vid(at,0.))+.035)/(mean+.035),fine=(lum(vid(at,0.))+.05)/(lum(vid(at,2.5))+.05);
    vec3 white=vec3(.93,.96,1.)*amb*clamp(.62+.32*pow(x,.6)+.20*(fine-1.),.34,1.10); white*=mix(vec3(.80,.89,1.05),vec3(1.),smoothstep(.25,.85,x));
    c=mix(c,white,h*K); vec3 st=vec3(.93,.96,1.)*amb*shade; c=mix(c,st,strand*.94); m=max(m,max(strand,h2*F)); }
  // eyes: bright sky-blue irises
  for(int i=0;i<2;i++){ vec4 C=i==0?uL:uR,B=i==0?uLb:uRb; if(uIris<.0005)break; vec2 q=p-B.zw; float rr=length(q)/(uIris*1.10); if(rr>3.5)continue; float in1=eye(p,C,B)*K*uHead.w,a=atan(q.y,q.x);
    vec3 ir=mix(vec3(.62,.97,1.),vec3(.03,.42,1.),smoothstep(.25,.85,rr)); ir=mix(ir,vec3(.0,.10,.50),smoothstep(.80,1.02,rr)); ir*=.86+.28*noise(vec2(a*7.,rr*2.)); ir=mix(ir,vec3(.02,.12,.42),smoothstep(.30,.20,rr)*.75);
    c=mix(c,ir,in1*smoothstep(1.12,.96,rr)); c+=vec3(.0,.05,.10)*in1; }
  o=vec4(c,1.); oM=vec4(m);
}`;

// Light from the eyes, added to the HDR picture so it blooms.
export const GLOW = NOISE + EYES + `
in vec2 vUv; out vec4 o; uniform float uAspect,uTime,uK;
void main(){ vec2 p=(vUv-.5)*vec2(uAspect,1.); vec3 c=vec3(0.); if(uIris>.0005) for(int i=0;i<2;i++){ vec4 C=i==0?uL:uR,B=i==0?uLb:uRb; vec2 q=p-B.zw; float r=length(q)/uIris; if(r>30.)continue; float op=open(C,B),e=eye(p,C,B),pulse=.92+.08*sin(uTime*2.2);
    c+=vec3(.02,.34,1.)*e*smoothstep(1.15,.55,r)*.75*op*pulse; c+=vec3(.02,.25,1.)*(exp(-r*.75)*.26+exp(-r*.17)*.045)*op*pulse; c+=vec3(.08,.42,1.)*exp(-abs(q.y)/uIris*3.4)*exp(-abs(q.x)/uIris*.26)*.24*op; }
  o=vec4(c*uK,1.); }`;

// Face model points -> what the shaders need, in picture units (height 1, y up, centre 0).
export function readFace(pts, map) {
  const P = i => map(pts[i]), mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const eye = (a, b, up, low, iris) => { const A = P(a), B = P(b), m = mid(A, B), c = P(iris); return { c: [A.x, A.y, B.x, B.y], b: [dist(P(up), m), dist(P(low), m), c.x, c.y] }; };
  const t = P(10), chin = P(152), c = mid(t, chin), l = eye(33, 133, 159, 145, 468), r = eye(362, 263, 386, 374, 473), iris = (dist(P(469), P(471)) + dist(P(474), P(476))) / 4;
  return [...l.c, ...l.b, ...r.c, ...r.b, iris, c.x, c.y, dist(t, chin) / 2];
}
