// Hollow Purple: a fan homage. All pictures are computed here; the sounds are synthesis plus CC0 recordings (app/sounds). Nothing is taken from the show.
// Your two index fingers lead it:
//   red     one index finger goes up and its sphere lights up: red on the right hand, blue on the left. It waits for the other finger
//   blue    the other index finger goes up and the second sphere lights up
//   hold    they stay on your fingers, and lightning grows between them as the fingers come closer
//   merge   the fingers touch: the spheres spiral into each other and turn purple
//   purple  the purple sphere stays on the right index
//   beam    it leaves the finger as a beam that runs at the camera and takes over the picture
//   after   the light opens and the room comes back
// Unofficial fan homage to Jujutsu Kaisen (Gege Akutami / Shueisha, MAPPA). Not affiliated.
import { program, use, quad, QUAD_VS } from '../gl.js';
import { NOISE } from './noise.js';

export const id = 'hollow-purple';
export const label = 'Hollow Purple';
export const about = 'Raise one index finger for the first sphere, then the other for the second: red on the right, blue on the left. Touch them together to make purple. It stays on your right index, then locks on and fires at the middle of the camera.';
export const sign = 'two-index';
export const phases = { red: 0.9, blue: 0.9, hold: 1.4, merge: 1.4, purple: 2.3, beam: 0.75, after: 1.8 }; // hold lasts until your fingers touch
export const warmAt = [0.5, 2.5, 4.2, 6, 7.1, 7.5, 8.4];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k, blend = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) });
const names = Object.keys(phases), LOCK = 0.35, FAST = 1.9 / phases.beam, TOUCH = 0.17; // fingertip distance that counts as touching, in picture heights

// One performance. step(dt, tips) moves it on and returns everything the picture needs. Points: centre 0, height 1, y up.
export function drive({ at = { x: 0.5, y: 0.45 }, aspect = 16 / 9, live = false } = {}) {
  const P = p => ({ x: (p.x - 0.5) * aspect, y: 0.5 - p.y }), home = P(at);
  let n = 0, ts = 0, T = 0, R = home, L = home, from = null, gap = 1, quit = 0, front = 0, locked = null, extra = 0; // extra: how much longer the purple sphere waits for a spoken clip
  const len = () => phases[names[n]] + (n === 4 ? extra : 0), next = talk => { ts -= len(); n++; if (n === 4) extra = talk; };
  const age = { right: live ? 0 : 1e-6, left: 0 }; // seconds since each sphere lit up, 0 = not yet
  return {
    step(dt, tips, { calm = false, talk = 0 } = {}) {
      T += dt; ts += dt; for (const k of ['right', 'left']) if (age[k] || (live ? tips?.[k] : n > 0)) age[k] += dt || 1e-6;
      const phase = () => names[n] || 'done';
      if (live) { if (tips?.right) R = P(tips.right); if (tips?.left && n < 3) L = P(tips.left); }
      else { const k = phase() === 'hold' ? step(0, phases.hold, ts) : n > 2 ? 1 : 0, w = 0.31 * (1 - k) + 0.05; R = { x: home.x + w, y: home.y + 0.012 * Math.sin(T * 2) }; L = { x: home.x - w, y: home.y + 0.012 * Math.sin(T * 2 + 1) }; }
      const second = Math.min(age.right, age.left), lost = live ? Math.max(tips?.right?.lost ?? 9, tips?.left?.lost ?? 9) : 0, both = live ? Math.min(tips?.right?.lost ?? 9, tips?.left?.lost ?? 9) : 0, d = Math.hypot(R.x - L.x, R.y - L.y); if (lost < 0.15) gap = d;
      if (phase() === 'red') { if (live ? second > 0 && ts > 0.25 : ts >= phases.red) { n++; ts = 0; quit = 0; } else if (live && (both > 1 || ts > 30)) quit += dt; else quit = 0; }
      if (phase() === 'blue' && ts >= phases.blue) next();
      // Touching fingers often hide each other from the hand model: losing one hand while they were close also counts.
      if (phase() === 'hold') {
        if (live ? d < TOUCH || (lost > 0.2 && gap < 0.32 && both < 0.5) : ts >= phases.hold) { n++; ts = 0; from = { R, L }; }
        else if (live && (both > 1.5 || lost > 4 || ts > 20)) quit += dt;
        else quit = 0;
      }
      if (n > 2) while (n < names.length && ts >= len()) next(talk);
      const wait = phases.purple + extra;
      // Lock: just before it fires, the start point stops following the hand, so the shot runs in one straight line to the middle.
      if (locked) R = locked; else if (n > 4 || (n === 4 && ts >= wait - LOCK)) locked = R;
      const ph = quit > 0.6 ? 'done' : phase(), i = n, m = i < 3 ? 0 : i > 3 ? 1 : clamp(ts / phases.merge), b = i === 5 ? ts * FAST : 0, a = i === 6 ? clamp(ts / phases.after) : i > 6 ? 1 : 0, fade = 1 - step(0, 0.6, quit);
      // the two spheres: on the fingertips, then one spiral into the right index
      let r = R, l = L; const near = i < 3 ? step(0.75, TOUCH, d) * step(0.2, 0.9, second) : 1;
      if (i === 3) {
        const c = blend(blend(from.R, from.L, 0.5), R, step(0.1, 0.85, m)), v = { x: (from.R.x - from.L.x) / 2, y: (from.R.y - from.L.y) / 2 }, len = Math.hypot(v.x, v.y) || 1e-3, turn = 13 * Math.pow(m, 1.9);
        const far = mix(len, 0.105, step(0, 0.35, m)) * (1 - step(0.30, 0.94, m)), co = Math.cos(turn) * far / len, si = Math.sin(turn) * far / len, o = { x: v.x * co - v.y * si, y: v.x * si + v.y * co }; r = { x: c.x + o.x, y: c.y + o.y }; l = { x: c.x - o.x, y: c.y - o.y };
      }
      const grow = t => { const q = clamp((t - 0.1) / 0.75); return q <= 0 ? 0 : 1 - Math.pow(1 - q, 3) + 0.16 * Math.sin(q * Math.PI); };
      const small = i > 3 ? 0 : (1 - 0.30 * step(0, 0.6, m)) * (1 - step(0.72, 1, m)) * fade, breathe = 1 + 0.04 * Math.sin(T * 5);
      const born = i < 3 ? 0 : i === 3 ? 0.052 * step(0.55, 1, m) : mix(0.052, 0.112, i > 4 ? 1 : step(0, 1, ts / 0.95)), tight = i === 4 ? 1 - 0.26 * step(wait - 0.5, wait, ts) : 0.74;
      // the beam: its head starts slowly and speeds up; the tube then widens until the camera is inside it
      front = i === 5 ? Math.pow(clamp(b / 0.62), 1.7) : i > 5 ? 1 : 0;
      const wide = i === 5 ? 0.026 + 0.030 * step(0.1, 0.6, b) + 0.80 * Math.pow(clamp((b - 0.50) / 1.15), 2.0) : 0;
      return {
        phase: ph, end: 0, marks: {}, follow: a === 0, near: near * fade, join: i < 3 ? near * 0.55 * fade : i === 3 ? 0.55 + 0.45 * step(0, 0.5, m) : 0,
        red: { ...r, r: 0.060 * grow(age.right) * small * breathe }, blue: { ...l, r: 0.060 * grow(age.left) * small * breathe },
        purple: { ...(i === 3 ? blend(r, l, 0.5) : R), r: born * (i >= 4 ? tight : 1) * (i > 5 ? 0 : 1) }, spark: i === 3 ? step(0.60, 0.94, m) * 0.75 : i === 4 ? 0.75 * (1 - step(0, 0.55, ts)) : 0,
        lock: i === 4 ? step(wait - LOCK - 0.35, wait - 0.05, ts) : i === 5 ? 1 - step(0, 0.3, b) : 0,
        front, wide, white: i === 5 ? step(1.05, 1.62, b) : i > 5 ? 1 : 0, after: a, dark: step(0, 1.15, T) * (0.86 + 0.10 * step(0, 1, m)) * fade * (1 - step(0.05, 0.85, a)),
        shake: calm ? 0 : (i === 5 ? 0.012 * step(0, 0.9, b) * (1 - step(1.2, 1.7, b)) : 0) + 0.004 * (a > 0 ? Math.pow(1 - a, 3) : 0),
        soft: calm ? 0.45 : 1, bloom: Math.min(1, T / 0.4) * fade * (1 - step(0.5, 1, a)), awake: step(0.1, 1.3, T) * fade * (1 - step(0.45, 1, a)), eyes: step(0.3, 1.2, T) * fade * (1 - step(0.35, 0.9, b)) * (a > 0 ? step(0.2, 0.45, a) * (1 - step(0.5, 0.95, a)) : 1),
      };
    },
  };
}
// The same performance on its own clock, for previews and for compiling shaders early.
export function timeline(t, s = {}) { const d = drive(); let r = d.step(0, null, s); for (let x = 0; x < t; x += 0.05) r = d.step(Math.min(0.05, t - x), null, s); return r; }

const FS = NOISE + `
in vec2 vUv; out vec4 o;
uniform sampler2D uCam,uMask; uniform float uAspect,uTime,uT,uJoin,uSpark,uFront,uWide,uWhite,uAfter,uDark,uShake,uSoft,uPower,uLock; uniform vec3 uRed,uBlue,uPur;
const vec3 RED=vec3(1.,.045,.03),BLUE=vec3(.03,.20,1.),PUR=vec3(.46,.06,1.);
float mk(vec2 u){return texture(uMask,u).r;}
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// lightning from a to b: distance to a jagged line that jumps 14 times a second
float bolt(vec2 p,vec2 a,vec2 b,float seed,float wob){vec2 d=b-a;float L=length(d);if(L<.004)return length(p-a);d/=L; /* no direction: a point, or the whole screen lights up */ vec2 q=p-a;float x=dot(q,d),y=dot(q,vec2(-d.y,d.x)),k=clamp(x/L,0.,1.),j=floor(uTime*14.)*3.7+seed;
  float off=((noise(vec2(x*16.,j))-.5)+(noise(vec2(x*46.,j+9.))-.5)*.45)*wob*sin(k*3.1416);
  return length(vec2(max(abs(x-L*.5)-L*.5,0.),y-off));}
// A burning sphere. dir +1 throws light outward (red), -1 drags it in (blue).
vec3 orb(vec2 p,vec3 s,vec3 col,float dir,float seed){ if(s.z<.001)return vec3(0.);
  vec2 d=p-s.xy; float r=length(d)/s.z,a=atan(d.y,d.x); vec2 e=vec2(cos(a),sin(a)); vec3 c=vec3(0.);
  float fl=.92+.08*sin(uTime*23.+seed);
  c+=col*exp(-max(r-1.,0.)*1.05)*.60*fl+col*exp(-max(r-1.,0.)*.33)*.10; // glow
  vec2 w=rot(dir*(-1.6/(r+.35))+uTime*dir*-1.4)*d/s.z; float n=fbm(w*2.6+seed),n2=fbm(w*5.+n*2.+seed+uTime*.6);
  float body=smoothstep(1.04,.94,r);
  vec3 in1=col*(.10+1.5*pow(n2,1.8))+mix(col,vec3(1.),.40)*pow(max(n*1.6-.50,0.),2.)*1.5+vec3(1.,.95,.95)*exp(-r*r*13.)*1.5+col*pow(clamp(r,0.,1.),5.)*.8;
  c=mix(c,in1,body)+mix(col,vec3(1.),.22)*exp(-abs(r-1.)*17.)*.95;
  // spiral arms: thin threads flung out or pulled in
  float lr=log(max(r,.2)); for(int k=0;k<2;k++){float K=float(k),N=13.+K*10.,u=(a/6.28318+.5)*N+lr*(dir>0.?.9:3.6),id=mod(floor(u),N),h=h11(id+seed*7.+K*31.);
    float z=fract(lr*.8-uTime*dir*(1.1+h)+h*5.),th=smoothstep(.13,.0,abs(fract(u)-.5))*smoothstep(0.,.3,z)*smoothstep(1.,.5,z);
    c+=step(.42,h)*th*mix(col,vec3(1.),.35)*smoothstep(1.,1.15,r)*exp(-(r-1.)*1.15)*1.7;}
  return c;}
void main(){
  vec2 A=vec2(uAspect,1.),sh=(vec2(noise(vec2(uTime*13.,1.)),noise(vec2(uTime*13.,7.)))-.5)*2.*uShake,uv=vUv+sh,p=(vUv-.5)*A,h=uPur.xy;
  vec3 R=uRed,B=uBlue,peak=uSoft>.9?vec3(.80,.52,1.):vec3(.34,.13,.62); 
  // the beam axis runs from the finger (one step in front of the lens) to a point right in front of the lens, so on screen it runs to the exact middle
  vec3 A0=vec3(h,1.2),E=vec3(0.,0.,.30),Bx=E-A0,tip=A0+Bx*uFront; float zoom=1.2/max(tip.z,.06);
  vec2 aim=uFront>0.?tip.xy*zoom:h; float pr=uAfter>0.?0.:uPur.z*zoom,headA=1.-smoothstep(.80,.97,uFront); vec2 dp=p-aim; float rp=length(dp);
  if(uFront>0.)pr=min(pr,2.5);
  uv=clamp(uv,.001,.999); // the room behind the spheres stays still
  vec3 cam=lin(texture(uCam,uv).rgb); float m=smoothstep(.25,.8,mk(uv)),l=dot(cam,vec3(.2126,.7152,.0722));
  // light on the person and the room
  vec3 light=vec3(0.),rim=vec3(0.); vec3 L[3]; vec3 C[3]; L[0]=R;C[0]=RED;L[1]=B;C[1]=BLUE;L[2]=vec3(aim,min(pr,.30)*headA+(uFront>0.?.10+uWide*.4:0.));C[2]=PUR;
  for(int i=0;i<3;i++){ if(L[i].z<.001)continue; vec2 d=L[i].xy-p;float r=length(d),k=L[i].z/.062;
    light+=C[i]*k*.055/(r*r+.045); vec2 e=d/(r+1e-3)/A; float g=0.; for(int j=1;j<=4;j++)g+=max(m-mk(uv+e*float(j)*.0045),0.); rim+=C[i]*g*k*.30/(r+.22);}
  light+=vec3(.9,.75,1.)*uSpark*.05/(rp*rp+.02);
  vec3 gray=mix(vec3(l),cam,.45),room=mix(cam,gray*vec3(.10,.09,.16),uDark),per=mix(cam,gray*vec3(.26,.23,.36),uDark);
  room+=(l*.9+.035)*min(light,vec3(5.))*.55*uDark; per+=(l*1.25+.02)*min(light,vec3(6.))*.95*uDark+min(rim,vec3(2.))*uDark;
  vec3 c=mix(room,per,m);
  // dust: drawn in by blue and merge, thrown out when fired
  if(uDark>.05&&uFront<.6&&pr>.001){vec2 d=p-h;float r=length(d),a=atan(d.y,d.x)/6.28318+.5;for(int k=0;k<2;k++){float K=float(k),N=70.+K*50.,u=a*N,id=floor(u),x=h11(id+K*47.),z=fract(log(r+.02)*.7+uT*(.5+x)*(uFront>0.?-2.:1.)+x*9.);
      c+=step(.70,x)*smoothstep(.12,.0,abs(fract(u)-.5))*smoothstep(.0,.12,z)*smoothstep(.34,.12,z)*mix(vec3(.55,.35,1.),vec3(1.),x*.5)*smoothstep(.09,.25,r)*smoothstep(1.1,.35,r)*uDark*smoothstep(.0,.07,pr)*(1.-smoothstep(.1,.6,uFront));}}
  c+=(orb(p,R,RED,1.,3.)+orb(p,B,BLUE,-1.,8.))*uPower*mix(1.,uSoft,.4);
  if(uJoin>.02&&R.z>.001){float j=smoothstep(.02,.6,uJoin); for(int i=0;i<3;i++){float b=bolt(p,R.xy,B.xy,float(i)*13.,.13);c+=(vec3(1.,.9,1.)*exp(-b*900.)*2.+mix(RED,BLUE,.5+.5*sin(float(i)*2.1))*exp(-b*75.)*.55)*j*step(.35,h11(floor(uTime*14.)+float(i)*5.));}
    c+=PUR*exp(-length(p-(R.xy+B.xy)*.5)*(18.-8.*uJoin))*smoothstep(.5,1.,uJoin)*1.2;}
  if(uLock>.001){float len=length(h),x=len>.01?dot(p,-h/len)+len:0.,y=len>.01?abs(dot(p,vec2(-h.y,h.x)/len)):1.,rr=length(p),R0=mix(.16,.045,uLock); // aim: a thin line to the middle and a ring that closes on it
    c+=mix(PUR,vec3(1.,.8,1.),.5)*(exp(-y*420.)*smoothstep(0.,.04,x)*smoothstep(len*uLock+.002,len*uLock-.03,x)*.8+exp(-abs(rr-R0)*420.)*.9)*uLock*uSoft;}
  if(uSpark>0.){float a=abs(dp.y)*(60.+400.*abs(dp.x)),b=abs(dp.x)*(60.+400.*abs(dp.y)); c+=(vec3(1.)*exp(-rp*150.)*5.+vec3(.8,.6,1.)*(exp(-a)*exp(-abs(dp.x)*9.)+exp(-b)*exp(-abs(dp.y)*14.))*1.3+PUR*exp(-rp*22.)*.7)*uSpark;}
  // the beam, behind its own head: distance from the view ray to the beam's axis, in space
  if(uFront>0.&&uAfter<=0.){ vec3 D=normalize(vec3(p,1.2)); float b=dot(D,Bx),cc=dot(Bx,Bx),da=dot(D,A0),u=clamp((b*da-dot(Bx,A0))/max(cc-b*b,1e-5),0.,uFront),s=max(da+u*b,0.); vec3 v=A0+Bx*u-D*s; float x=length(v)/uWide;
    vec3 n0=normalize(Bx),n1=normalize(cross(n0,vec3(0.,1.,0.))),n2=cross(n0,n1); float an=atan(dot(v,n1),dot(v,n2))/6.28318+.5,lz=-log(1.06-min(u,1.)),st=0.;
    float calmer=1.-smoothstep(.06,.30,uWide); // once it is wide, its streaks would flicker over the whole picture
    for(int k=0;k<2;k++){float K=float(k),N=9.+K*8.,uu=(an+lz*.10*(K-.4))*N,H=h11(mod(floor(uu),N)+K*23.),z=fract(lz*(.55+.3*H)-uTime*(1.5+1.3*H)+H*9.);st+=smoothstep(.5,.1,abs(fract(uu)-.5))*smoothstep(0.,.35,z)*smoothstep(1.,.5,z)*step(.30,H);}
    vec3 beam=PUR*(.62+.35*(1.-x))+vec3(1.,.82,1.)*exp(-x*x*8.)*1.3*mix(.55,1.,uSoft)+mix(PUR,vec3(1.,.7,1.),.5)*st*1.0*calmer*uSoft;
    beam=mix(beam,peak*(.86+.14*exp(-x*x*2.)),max(smoothstep(.10,.42,uWide)*.85,uWhite));
    c+=PUR*(exp(-max(x-1.,0.)*1.6)*.70+exp(-max(x-1.,0.)*.5)*.09)*uSoft; c=mix(c,beam,smoothstep(1.06,.86,x)); c+=vec3(.85,.42,1.)*exp(-abs(x-1.)*11.)*.55*uSoft*calmer;
    vec2 g=p-h; float gr=length(g); c+=(vec3(1.,.85,1.)*exp(-gr*46.)*1.5+PUR*exp(-gr*13.)*.8)*uSoft*calmer; // the finger it leaves from
  }
  // the purple sphere: on the finger, then the head of the beam
  if(pr>.001&&headA>.001){float r=rp/pr,a=atan(dp.y,dp.x); vec2 e=dp/(rp+1e-4); vec3 back=c;
    float edge=1.+(fbm(e*2.6+uTime*1.7)-.5)*.16+(noise(e*9.+uTime*5.)-.5)*.05,x=r/edge;
    c+=PUR*(exp(-max(x-1.,0.)*1.5)*.72+exp(-max(x-1.,0.)*.42)*.16)*uSoft;
    float ry=0.; for(int k=0;k<2;k++){float K=float(k),N=64.+K*70.,u=(a/6.28318+.5)*N,H=h11(floor(u)+K*19.);ry+=step(.5,H)*smoothstep(.42,.05,abs(fract(u)-.5))*smoothstep(1.7+H*2.6,1.,x)*step(1.,x)*(.7+.3*sin(uTime*9.+H*40.));}
    c+=mix(PUR,vec3(1.,.75,1.),.35)*ry*(.13+.45*smoothstep(0.,.3,uFront)*(1.-smoothstep(.45,.75,uFront)))*uSoft;
    // nearly black violet, threaded with white-hot, red and blue currents
    vec2 v=dp/pr; float z=sqrt(max(1.-min(x*x,1.),0.)); v*=1.+.55*(1.-z); vec2 s1=rot(uTime*2.3+2.2/(length(v)+.4))*v;
    float n=fbm(s1*2.2+uTime*.4),t1=1.-abs(2.*fbm(s1*3.1+n*2.4-uTime*.7)-1.),t2=1.-abs(2.*fbm(s1*5.2-n*3.+uTime*.9)-1.);
    vec3 ball=vec3(.016,.0,.050)+PUR*(.03+1.05*n*n*n)+vec3(.72,.22,1.)*pow(t1,11.)*1.05+vec3(1.,.04,.22)*pow(t2,14.)*.75+vec3(.05,.12,1.)*pow(1.-t2,4.)*.30;
    ball+=vec3(1.,.86,1.)*exp(-dot(v,v)*17.)*1.3+PUR*exp(-dot(v,v)*4.5)*.45+vec3(.60,.22,1.)*pow(1.-z,3.)*.85;
    ball=mix(ball,PUR*.95+vec3(1.,.82,1.)*exp(-dot(v,v)*3.)*.7*uSoft,smoothstep(.25,.62,uFront)*.92); // close to the lens its currents would flicker
    c=mix(c,ball*mix(.62,1.,uSoft)*uPower,smoothstep(1.02,.97,x)); c+=vec3(.80,.40,1.)*exp(-abs(x-1.)*26.)*.85*uSoft;
    for(int i=0;i<5;i++){float I=float(i),k=floor(uTime*11.)+I*17.,an=h11(k)*6.283,l2=.5+1.1*h11(k+3.);vec2 e1=vec2(cos(an),sin(an)),e2=vec2(cos(an+.7),sin(an+.7));float b=bolt(p,aim+e1*pr*.96,aim+e2*pr*(1.+l2),I*7.,pr*.9)/max(pr,.05);
      c+=(vec3(1.,.9,1.)*exp(-b*130.)*1.8+PUR*exp(-b*14.)*.5)*step(.3,h11(k+8.))*uSoft*smoothstep(.03,.08,pr)*(1.-smoothstep(.02,.2,uFront));}
    c=mix(back,c,headA);
  }
  // it has gone through the camera: light tears open from the middle, embers drift
  if(uAfter>0.){vec2 d=p;float r=length(d),n=fbm(d*3.+uTime*.3),open=pow(uAfter,.85)*2.7-.30,k=smoothstep(open+.10,open-.34,r+(n-.5)*.55);
    vec3 lightC=mix(peak*.88,PUR*mix(.40,.62,uSoft),smoothstep(0.,.34,uAfter)); c=mix(lightC,c,max(k,smoothstep(.40,.72,uAfter)));
    c+=mix(PUR,vec3(1.,.7,1.),.3)*exp(-abs(r+(n-.5)*.55-open)*9.)*(1.-smoothstep(.2,.6,uAfter))*.40*uSoft;
    for(int k=0;k<34;k++){float K=float(k),H=h11(K*3.1+2.),G=h11(K*7.7+5.);vec2 e=vec2((H-.5)*2.1+.05*sin(uTime*(1.+G)+K),(G-.5)*1.25+uAfter*(.10+.30*h11(K+9.)));float s=length(p-e),w=.0016+.0040*H*G;
      c+=(mix(PUR,vec3(1.,.8,1.),.5)*smoothstep(w,w*.3,s)*1.6+PUR*exp(-s/w*.55)*.35)*smoothstep(.05,.2,uAfter)*(1.-smoothstep(.35+.3*G,.55+.4*G,uAfter));}}
  vec2 z=(vUv-.5)*1.2; c*=1.-.45*dot(z,z)*uDark*(1.-smoothstep(0.,.5,uWide+uAfter));
  o=vec4(max(c,0.),1.);
}`;

export function create(gl) {
  const a = program(gl, QUAD_VS, FS, 'hollow-purple'), v = o => [o.x, o.y, o.r];
  return {
    trigger() {},
    render({ aspect, t, time, tl, intensity, video, mask, out }) {
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo); gl.viewport(0, 0, out.w, out.h);
      use(gl, a, { uCam: video, uMask: mask, uAspect: aspect, uTime: time % 1000, uT: t, uPower: 0.6 + 0.4 * intensity, uRed: v(tl.red), uBlue: v(tl.blue), uPur: v(tl.purple),
        uJoin: tl.join, uSpark: tl.spark, uFront: tl.front, uWide: tl.wide, uWhite: tl.white, uAfter: tl.after, uDark: tl.dark, uShake: tl.shake, uSoft: tl.soft, uLock: tl.lock });
      quad(gl);
    },
  };
}

// Sound follows the phases, because your hands decide when they start. Recordings: Kenney "Sci-Fi Sounds", CC0. The rest is synthesis.
const clips = {};
export function preload(ctx) { for (const n of ['appear', 'merge', 'hum', 'launch', 'beam', 'boom', 'crash']) clips[n] ||= fetch(new URL(`../../sounds/${n}.ogg`, import.meta.url)).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => { clips[n] = b; }).catch(() => { delete clips[n]; }); }
export function sound(ctx, out) {
  preload(ctx); const bus = ctx.createGain(), squash = ctx.createDynamicsCompressor(), nodes = new Set(); bus.gain.value = 0.8; bus.connect(squash); squash.connect(out);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const keep = n => { nodes.add(n); n.onended = () => nodes.delete(n); return n; }, now = () => ctx.currentTime + 0.01;
  // pts: [seconds from now, level]
  const env = pts => { const g = ctx.createGain(), t = now(); g.gain.setValueAtTime(0.0001, t); for (const [x, v] of pts) g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0001), t + Math.max(x, 0.005)); g.connect(bus); return g; };
  const tone = (type, f0, f1, len, g) => { const o = keep(ctx.createOscillator()), t = now(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); o.connect(g); o.start(t); o.stop(t + len + 0.05); };
  const air = (f0, f1, len, q, g) => { const s = keep(ctx.createBufferSource()), f = ctx.createBiquadFilter(), t = now(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); s.connect(f); f.connect(g); s.start(t); s.stop(t + len + 0.05); };
  const clip = (n, level, { rate = 1, wait = 0, loop = false } = {}) => { if (!(clips[n] instanceof AudioBuffer)) return null; const s = keep(ctx.createBufferSource()), g = ctx.createGain(); s.buffer = clips[n]; s.loop = loop; s.playbackRate.value = rate; g.gain.value = level; s.connect(g); g.connect(bus); s.start(now() + wait); return { s, g }; };
  const ease = (x, v, len, rate) => { if (!x) return; x.g.gain.setTargetAtTime(v, now(), len / 3); if (rate) x.s.playbackRate.setTargetAtTime(rate, now(), len / 3); if (v === 0) x.s.stop(now() + len * 2); };
  // The shot itself: a sharp crack, a falling zap and a deep punch, all in the first third of a second.
  const crack = () => { air(5200, 700, 0.22, 0.5, env([[0.004, 1.4], [0.22, 0.0001]])); tone('sawtooth', 2400, 70, 0.38, env([[0.006, 0.38], [0.38, 0.0001]])); tone('square', 900, 45, 0.26, env([[0.004, 0.20], [0.26, 0.0001]])); tone('sine', 190, 30, 0.9, env([[0.008, 1.3], [0.9, 0.0001]])); };
  let hum, low;
  const on = {
    red() { clip('appear', 0.5, { rate: 1.25 }); hum = clip('hum', 0.0001, { loop: true, rate: 1.1 }); ease(hum, 0.35, 0.8); tone('sawtooth', 220, 330, 1.6, env([[0.2, 0.05], [1.6, 0.0001]])); },
    blue() { clip('appear', 0.55, { rate: 0.7 }); low = clip('hum', 0.0001, { loop: true, rate: 0.6 }); ease(low, 0.5, 0.8); tone('sine', 70, 110, 1.8, env([[0.2, 0.25], [1.8, 0.0001]])); },
    merge() { clip('merge', 0.7); clip('merge', 0.5, { rate: 0.6, wait: 0.25 }); ease(hum, 0.6, 1.2, 2.3); ease(low, 0.6, 1.2, 1.4); const l = phases.merge; tone('sine', 90, 540, l, env([[l * 0.8, 0.22], [l + 0.1, 0.0001]])); air(300, 4800, l, 1.6, env([[l * 0.9, 0.28], [l + 0.12, 0.0001]])); },
    purple() { ease(hum, 0.22, 0.4, 0.8); ease(low, 0.65, 0.4, 0.5); const l = phases.purple; tone('sine', 160, 42, 1.1, env([[0.02, 0.6], [1.1, 0.0001]])); tone('sine', 46, 62, l, env([[0.5, 0.30], [l, 0.42], [l + 0.1, 0.0001]])); air(200, 1900, l, 1.2, env([[l * 0.5, 0.02], [l - 0.05, 0.22], [l, 0.0001]])); },
    beam() { ease(hum, 0, 0.2); ease(low, 0, 0.5); crack(); clip('launch', 1.0, { rate: 0.62 }); clip('launch', 0.7, { rate: 1.15 }); clip('boom', 1.1, { rate: 0.8 }); const b = clip('beam', 0.0001, { rate: 0.75 }), l = 1.5; ease(b, 1.0, 0.35, 1.15); if (b) { b.g.gain.setTargetAtTime(0.0001, now() + l, 0.5); }
      tone('sine', 60, 34, l + 0.8, env([[0.05, 0.7], [l, 0.8], [l + 0.8, 0.0001]])); tone('sawtooth', 110, 55, l, env([[0.05, 0.10], [l, 0.0001]])); air(500, 3200, l, 0.6, env([[0.06, 0.35], [l * 0.75, 0.75], [l + 0.4, 0.0001]])); clip('crash', 0.9, { rate: 0.6, wait: 0.4 }); },
    after() { clip('crash', 0.35, { rate: 0.42 }); air(1400, 110, 1.3, 0.5, env([[0.05, 0.35], [1.3, 0.0001]])); },
  };
  return { phase(p) { on[p]?.(); }, stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.08); for (const n of nodes) { try { n.stop(ctx.currentTime + 0.5); } catch { /* already ended */ } } } };
}
