// Hollow Purple: a fan homage. All pictures are computed here; the sounds are synthesis plus CC0 recordings (app/sounds). Nothing is taken from the show.
// Your two index fingers lead it:
//   red     one index finger goes up and its sphere lights up: red on the right hand, blue on the left. It waits for the other finger
//   blue    the other index finger goes up and the second sphere lights up
//   hold    they stay on your fingers, and lightning grows between them as the fingers come closer
//   merge   the fingers touch: the spheres slide into each other, red and blue swirl round a magenta core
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
const names = Object.keys(phases), LOCK = 0.35, FAST = 1.9 / phases.beam, TOUCH = 0.17, SIZE = 0.105; // fingertip distance that counts as touching, in picture heights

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
        const c = blend(blend(from.R, from.L, 0.5), R, step(0.1, 0.85, m)), v = { x: (from.R.x - from.L.x) / 2, y: (from.R.y - from.L.y) / 2 }, len = Math.hypot(v.x, v.y) || 1e-3, turn = 0.7 * m * m;
        const far = mix(len, 0.095, step(0, 0.35, m)) * (1 - step(0.25, 0.95, m)), co = Math.cos(turn) * far / len, si = Math.sin(turn) * far / len, o = { x: v.x * co - v.y * si, y: v.x * si + v.y * co }; r = { x: c.x + o.x, y: c.y + o.y }; l = { x: c.x - o.x, y: c.y - o.y };
      }
      const grow = t => { const q = clamp((t - 0.1) / 0.75); return q <= 0 ? 0 : 1 - Math.pow(1 - q, 3) + 0.16 * Math.sin(q * Math.PI); };
      const small = i > 3 ? 0 : (1 + 0.12 * step(0, 0.6, m)) * (1 - step(0.80, 1, m)) * fade, breathe = 1 + 0.04 * Math.sin(T * 5);
      const born = i < 3 ? 0 : i === 3 ? 0.060 * step(0.62, 1, m) : mix(0.060, 0.185, i > 4 ? 1 : step(0, 1, ts / 0.95)), tight = i === 4 ? 1 - 0.26 * step(wait - 0.5, wait, ts) : 0.74;
      // the beam: its head starts slowly and speeds up; the tube then widens until the camera is inside it
      front = i === 5 ? Math.pow(clamp(b / 0.62), 1.7) : i > 5 ? 1 : 0;
      const wide = i === 5 ? 0.026 + 0.030 * step(0.1, 0.6, b) + 0.80 * Math.pow(clamp((b - 0.50) / 1.15), 2.0) : 0;
      return {
        phase: ph, end: 0, marks: {}, follow: a === 0, near: near * fade, join: i < 3 ? near * 0.55 * fade : i === 3 ? 0.55 + 0.45 * step(0, 0.5, m) : 0,
        red: { ...r, r: SIZE * grow(age.right) * small * breathe }, blue: { ...l, r: SIZE * grow(age.left) * small * breathe },
        purple: { ...(i === 3 ? blend(r, l, 0.5) : R), r: born * (i >= 4 ? tight : 1) * (i > 5 ? 0 : 1) }, spark: i === 3 ? step(0.60, 0.94, m) * 0.75 : i === 4 ? 0.75 * (1 - step(0, 0.55, ts)) : 0,
        lock: i === 4 ? step(wait - LOCK - 0.35, wait - 0.05, ts) : i === 5 ? 1 - step(0, 0.3, b) : 0,
        front, wide, white: i === 5 ? step(1.05, 1.62, b) : i > 5 ? 1 : 0, after: a, dark: step(0, 1.3, T) * 0.985 * fade * (1 - step(0.05, 0.85, a)),
        shake: calm ? 0 : (i === 5 ? 0.012 * step(0, 0.9, b) * (1 - step(1.2, 1.7, b)) : 0) + 0.004 * (a > 0 ? Math.pow(1 - a, 3) : 0),
        born: [age.right, age.left], swirl: i === 3 ? step(0, 0.35, m) * (1 - step(0.88, 1, m)) : i < 3 ? near * 0.25 * fade : 0, storm: (i === 2 ? 0.55 * near : i === 3 ? 0.8 : i === 4 ? 1 : i === 5 ? 1 - step(0.5, 1, b) : 0) * fade, hit: i === 5 && ts < 0.09 && !calm ? 1 : 0,
        soft: calm ? 0.45 : 1, bloom: Math.min(1, T / 0.4) * fade * (1 - step(0.5, 1, a)), awake: step(0.1, 1.3, T) * fade * (1 - step(0.45, 1, a)), eyes: (i === 5 && ts < 0.09 ? 0 : 1) * step(0.3, 1.2, T) * fade * (1 - step(0.35, 0.9, b)) * (a > 0 ? step(0.2, 0.45, a) * (1 - step(0.5, 0.95, a)) : 1),
      };
    },
  };
}
// The same performance on its own clock, for previews and for compiling shaders early.
export function timeline(t, s = {}) { const d = drive(); let r = d.step(0, null, s); for (let x = 0; x < t; x += 0.05) r = d.step(Math.min(0.05, t - x), null, s); return r; }

const FS = NOISE + `
in vec2 vUv; out vec4 o;
uniform sampler2D uCam,uMask; uniform float uAspect,uTime,uT,uJoin,uSpark,uFront,uWide,uWhite,uAfter,uDark,uShake,uSoft,uPower,uLock,uSwirl,uStorm,uHit; uniform vec2 uBorn; uniform vec3 uRed,uBlue,uPur;
const vec3 RED=vec3(1.,.045,.03),BLUE=vec3(.03,.20,1.),PUR=vec3(.46,.06,1.);
float mk(vec2 u){return texture(uMask,u).r;}
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// lightning from a to b: distance to a jagged line that jumps 14 times a second
float bolt(vec2 p,vec2 a,vec2 b,float seed,float wob){vec2 d=b-a;float L=length(d);if(L<.004)return length(p-a);d/=L; /* no direction: a point, or the whole screen lights up */ vec2 q=p-a;float x=dot(q,d),y=dot(q,vec2(-d.y,d.x)),k=clamp(x/L,0.,1.),j=floor(uTime*14.)*3.7+seed;
  float off=((noise(vec2(x*16.,j))-.5)+(noise(vec2(x*46.,j+9.))-.5)*.45)*wob*sin(k*3.1416);
  return length(vec2(max(abs(x-L*.5)-L*.5,0.),y-off));}
// A glassy planet: dark liquid inside, flat ribbons of light that wrap it and stream away to one side. side = where they stream to, age = seconds since it lit up.
vec3 orb(vec2 p,vec3 s,vec3 col,vec3 pale,vec2 side,float seed,float age,out float cover){ cover=0.; if(s.z<.001)return vec3(0.);
  vec2 d=(p-s.xy)/s.z; d=vec2(dot(d,side),dot(d,vec2(-side.y,side.x))); float r=length(d),in1=smoothstep(1.02,.97,r),z=sqrt(max(1.-r*r,0.)),born=exp(-max(age-.18,0.)*3.2)*uSoft; vec3 c=vec3(0.);
  vec2 q=d*(1.25-.45*z)+vec2(-uTime*.10,seed); float n=.45,n2=.5;if(r<1.03){n=fbm(q*2.3+seed);n2=fbm(q*5.+n*2.6+uTime*.15);} float vein=pow(1.-abs(2.*n2-1.),7.);
  vec3 body=col*(.05+.85*pow(n,2.))+mix(col,pale,.6)*vein*(.20+.7*n)+pale*pow(max(noise(q*30.)-.72,0.)*3.6,3.)*.9;
  float y=d.y+.16*sin(d.x*1.7-uTime*1.5+seed)+.10*sin(d.x*3.1-uTime*2.3),b=r<1.03||(d.x>-.3&&d.x<3.6&&abs(d.y)<1.1)?noise(vec2(d.x*.75-uTime*.95,y*2.0+seed*3.)):0.,band=smoothstep(.44,.49,b); // the ribbons
  float tail=smoothstep(-.3,.7,d.x)*smoothstep(3.6,.8,d.x)*smoothstep(1.02,.90,abs(d.y)*(1.+.10*d.x)),where=max(in1,tail*smoothstep(.95,1.02,r));
  body=mix(body,mix(col*.75,pale,.20+.45*smoothstep(.50,.72,b))*(.70+.45*n),band*.86); body+=pale*pow(1.-z,4.)*.30; c=body*in1+mix(col*.70,pale,.22)*band*tail*(1.-in1)*.85;
  cover=max(in1,band*tail*.8); c+=col*exp(-max(r-1.,0.)*2.4)*.16*(1.-in1);
  // it lights up: a white-hot flash inside, and long level streaks across the picture
  c+=(mix(pale,vec3(1.),.55)*in1*(.35+1.3*n)+col*exp(-max(r-1.,0.)*1.3)*.5)*born*1.5; vec2 e=p-s.xy; if(born>.004)for(int k=0;k<5;k++){float K=float(k),h=h11(K+seed),yy=(h-.5)*1.7*s.z;c+=mix(col,pale,.6)*exp(-abs(e.y-yy)*(170.+260.*h))*exp(-abs(e.x)*(1.1+1.5*h))*born*(.5+.5*h);}
  return c;}
float strike(vec2 p,vec2 a,vec2 b,float seed){vec2 d=b-a;float L=max(length(d),.01);d/=L;vec2 q=p-a;float x=dot(q,d),y=dot(q,vec2(-d.y,d.x)),k=clamp(x/L,0.,1.);
  float v=x*5.5+seed*7.,i=floor(v),g=mix(h11(i),h11(i+1.),fract(v)),v2=x*21.+seed*3.,i2=floor(v2),g2=mix(h11(i2+50.),h11(i2+51.),fract(v2)); return length(vec2(max(abs(x-L*.5)-L*.5,0.),(y-((g-.5)*.34+(g2-.5)*.055)*sin(k*3.1416))*.75));}
// Dark rocks that fly out from a point. go = how far along.
float rocks(vec2 p,float size,float go,float seed){float m=0.;if(dot(p,p)>size*size*9.)return m;for(int i=0;i<12;i++){float I=float(i)+seed,a=h11(I*3.3)*6.283,z=fract(h11(I*7.1)+go),R=size*(.35+2.4*z);vec2 q=p-vec2(cos(a+go*.8),sin(a+go*.8))*R;float w=size*(.035+.10*h11(I*5.7))*(.5+z);if(dot(q,q)>w*w*5.)continue;q=rot(go*5.*(h11(I)-.5)+I)*q;q.x*=1.+.7*h11(I*9.1);
  float e=-9.;for(int k=0;k<5;k++){float K=float(k),b=K*1.2566+h11(I*2.+K*3.7)*1.1;e=max(e,dot(q,vec2(cos(b),sin(b)))/w-.55-.45*h11(I+K*8.3));} m=max(m,smoothstep(.06,-.06,e)*smoothstep(0.,.12,z)*smoothstep(1.,.8,z));}return m;}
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
  for(int i=0;i<3;i++){ if(L[i].z<.001)continue; vec2 d=L[i].xy-p;float r=length(d),k=L[i].z/(i<2?.105:.075);
    light+=C[i]*k*.055/(r*r+.045); vec2 e=d/(r+1e-3)/A; float g=0.; for(int j=1;j<=4;j++)g+=max(m-mk(uv+e*float(j)*.0045),0.); rim+=C[i]*g*k*.30/(r+.22);}
  light+=vec3(.9,.75,1.)*uSpark*.05/(rp*rp+.02);
  vec3 gray=mix(vec3(l),cam,.45),bw=vec3(.80,.80,.92)*(.03*sqrt(l)+.62*smoothstep(.03,.62,l)),room=mix(cam,vec3(l)*vec3(.030,.026,.042),uDark),per=mix(cam,bw,uDark*.94);
  room+=(l*.9+.035)*min(light,vec3(5.))*.06*uDark; per+=(l*1.25+.02)*min(light,vec3(6.))*.55*uDark+min(rim,vec3(2.))*uDark;
  // the void behind you: faint clouds, red on the red side and blue on the blue side
  if(m<.99&&uDark>.01&&uWhite<1.){float n=fbm(p*2.1+vec2(uTime*.03,3.)),n2=fbm(p*5.3-uTime*.04+n*2.),cl=pow(max(n*1.5-.28,0.),2.)*(.35+1.3*n2),mid=R.z>.001&&B.z>.001?smoothstep(-.25,.25,dot(p-(R.xy+B.xy)*.5,normalize(R.xy-B.xy+1e-4))):R.z>.001?1.:0.; vec3 tint=mix(vec3(.02,.07,.55),vec3(.55,.02,.03),mid); tint=mix(tint,vec3(.30,.05,.55),smoothstep(.02,.07,pr));
    room+=(vec3(.05,.05,.10)+tint*(.30+1.5*uSwirl+.9*smoothstep(.02,.07,pr)))*cl*uDark*(1.-uWhite);}
  vec3 c=mix(room,per,m);
  // dust: drawn in by blue and merge, thrown out when fired
  if(uDark>.05&&uFront<.6&&pr>.001){vec2 d=p-h;float r=length(d),a=atan(d.y,d.x)/6.28318+.5;for(int k=0;k<2;k++){float K=float(k),N=70.+K*50.,u=a*N,id=floor(u),x=h11(id+K*47.),z=fract(log(r+.02)*.7+uT*(.5+x)*(uFront>0.?-2.:1.)+x*9.);
      c+=step(.70,x)*smoothstep(.12,.0,abs(fract(u)-.5))*smoothstep(.0,.12,z)*smoothstep(.34,.12,z)*mix(vec3(.55,.35,1.),vec3(1.),x*.5)*smoothstep(.09,.25,r)*smoothstep(1.1,.35,r)*uDark*smoothstep(.0,.07,pr)*(1.-smoothstep(.1,.6,uFront));}}
  {float cr,cb; vec2 ax=R.z>.001&&B.z>.001?normalize(R.xy-B.xy+1e-4):vec2(1.,0.); vec3 r1=orb(p,R,RED,vec3(1.,.13,.17),ax,3.,uBorn.x,cr),b1=orb(p,B,vec3(.035,.23,.78),vec3(.32,.70,1.),-ax,8.,uBorn.y,cb); float P=uPower*mix(1.,uSoft,.4);
    c=c*(1.-cr*.93)*(1.-cb*.93)+(r1*(1.-.45*cb)+b1*(1.-.45*cr))*P;
    // where they overlap: a small galaxy of red and blue arms round a magenta core
    if(uSwirl>.01){vec2 g=p-(R.xy+B.xy)*.5;float rad=mix(.05,.30,uSwirl),q=length(g)/rad,a=atan(g.y,g.x),w=q<1.1?fbm(g/rad*2.2+uTime*.3):.5,arm=sin(a*2.+log(q+.05)*4.2+uTime*5.+w*3.2),fine=sin(a*5.+log(q+.05)*9.+uTime*7.+w*6.); vec3 gal=mix(vec3(.10,.10,.85),vec3(.90,.03,.16),smoothstep(-.5,.5,arm))*(.55+.45*fine*fine)+PUR*.25;
      float k=smoothstep(1.05,.45,q)*uSwirl; c=mix(c,gal*.85,k*.88); c+=(vec3(.95,.16,1.)*exp(-q*q*17.)*1.15+vec3(1.,.75,1.)*exp(-q*q*80.)*.8+PUR*exp(-q*3.)*.22)*uSwirl*mix(.6,1.,uSoft);}}
  // big lightning that crosses the picture, a new pair five times a second
  if(uStorm>.01&&m<.99){float k=floor(uTime*5.),age=fract(uTime*5.); for(int i=0;i<2;i++){float I=float(i),h=h11(k*1.7+I*9.),g=h11(k*2.3+I*5.),sd=i==0?-1.:1.; vec2 a=vec2(sd*uAspect*.52,(h-.5)*1.1),b=vec2(sd*uAspect*(.02+.22*g),(g>.5?-.55:.55)); float x=strike(p,a,b,mod(k,97.)+I*31.),w=.0035+.0035*g;
      c+=(vec3(1.,.93,1.)*smoothstep(w,w*.3,x)*1.5+mix(PUR,vec3(1.,.7,1.),.3)*exp(-max(x-w,0.)*70.)*.9+PUR*exp(-x*13.)*.30)*step(.35,h11(k*3.1+I*3.))*(1.-.6*age)*uStorm*uSoft*(1.-.75*m);}}
  if(uJoin>.02&&R.z>.001){float j=smoothstep(.02,.6,uJoin); for(int i=0;i<3;i++){float b=bolt(p,R.xy,B.xy,float(i)*13.,.13);c+=(vec3(1.,.9,1.)*exp(-b*900.)*2.+mix(RED,BLUE,.5+.5*sin(float(i)*2.1))*exp(-b*75.)*.55)*j*(1.-uSwirl)*step(.35,h11(floor(uTime*14.)+float(i)*5.));}
    c+=PUR*exp(-length(p-(R.xy+B.xy)*.5)*(18.-8.*uJoin))*smoothstep(.5,1.,uJoin)*1.2*(1.-.8*uSwirl);}
  if(uLock>.001){float len=length(h),x=len>.01?dot(p,-h/len)+len:0.,y=len>.01?abs(dot(p,vec2(-h.y,h.x)/len)):1.,rr=length(p),R0=mix(.16,.045,uLock); // aim: a thin line to the middle and a ring that closes on it
    c+=mix(PUR,vec3(1.,.8,1.),.5)*(exp(-y*420.)*smoothstep(0.,.04,x)*smoothstep(len*uLock+.002,len*uLock-.03,x)*.8+exp(-abs(rr-R0)*420.)*.9)*uLock*uSoft;}
  if(uSpark>0.){float a=abs(dp.y)*(60.+400.*abs(dp.x)),b=abs(dp.x)*(60.+400.*abs(dp.y)); c+=(vec3(1.)*exp(-rp*150.)*5.+vec3(.8,.6,1.)*(exp(-a)*exp(-abs(dp.x)*9.)+exp(-b)*exp(-abs(dp.y)*14.))*1.3+PUR*exp(-rp*22.)*.7)*uSpark;}
  // the beam, behind its own head: distance from the view ray to the beam's axis, in space
  if(uFront>0.&&uAfter<=0.){ vec3 D=normalize(vec3(p,1.2)); float b=dot(D,Bx),cc=dot(Bx,Bx),da=dot(D,A0),u=clamp((b*da-dot(Bx,A0))/max(cc-b*b,1e-5),0.,uFront),s=max(da+u*b,0.); vec3 v=A0+Bx*u-D*s; float x=length(v)/uWide;
    vec3 n0=normalize(Bx),n1=normalize(cross(n0,vec3(0.,1.,0.))),n2=cross(n0,n1); float an=atan(dot(v,n1),dot(v,n2))/6.28318+.5,lz=-log(1.06-min(u,1.)),st=0.;
    float calmer=1.-smoothstep(.06,.30,uWide); // once it is wide, its streaks would flicker over the whole picture
    for(int k=0;k<2;k++){float K=float(k),N=9.+K*8.,uu=(an+lz*.10*(K-.4))*N,H=h11(mod(floor(uu),N)+K*23.),z=fract(lz*(.55+.3*H)-uTime*(1.5+1.3*H)+H*9.);st+=smoothstep(.5,.1,abs(fract(uu)-.5))*smoothstep(0.,.35,z)*smoothstep(1.,.5,z)*step(.30,H);}
    vec3 beam=PUR*(.62+.35*(1.-x))+vec3(1.,.82,1.)*exp(-x*x*8.)*1.3*mix(.55,1.,uSoft)+mix(PUR,vec3(1.,.7,1.),.5)*st*1.0*calmer*uSoft;
    beam=mix(beam,vec3(.16,.08,.95),smoothstep(.62,1.,x)*.7*calmer); beam=mix(beam,peak*(.86+.14*exp(-x*x*2.)),max(smoothstep(.10,.42,uWide)*.85,uWhite));
    c+=PUR*(exp(-max(x-1.,0.)*1.6)*.70+exp(-max(x-1.,0.)*.5)*.09)*uSoft; c=mix(c,beam,smoothstep(1.06,.86,x)); c+=vec3(.85,.42,1.)*exp(-abs(x-1.)*11.)*.55*uSoft*calmer;
    if(uFront>.35)c=mix(c,vec3(.09,.025,.24),rocks(p,.22+uWide*.5,uFront*.5+uTime*.5,70.)*.88*smoothstep(.35,.75,uFront)*uSoft); // rocks torn loose
    vec2 g=p-h; float gr=length(g); c+=(vec3(1.,.85,1.)*exp(-gr*46.)*1.5+PUR*exp(-gr*13.)*.8)*uSoft*calmer; // the finger it leaves from
  }
  // the purple sphere: on the finger, then the head of the beam
  if(pr>.001&&headA>.001){float r=rp/pr,a=atan(dp.y,dp.x); vec2 e=dp/(rp+1e-4); vec3 back=c;
    float edge=1.+(fbm(e*2.6+uTime*1.7)-.5)*.16+(noise(e*9.+uTime*5.)-.5)*.05,x=r/edge;
    c+=PUR*(exp(-max(x-1.,0.)*1.5)*.72+exp(-max(x-1.,0.)*.42)*.16)*uSoft;
    float ry=0.; for(int k=0;k<2;k++){float K=float(k),N=64.+K*70.,u=(a/6.28318+.5)*N,H=h11(floor(u)+K*19.);ry+=step(.5,H)*smoothstep(.42,.05,abs(fract(u)-.5))*smoothstep(1.7+H*2.6,1.,x)*step(1.,x)*(.7+.3*sin(uTime*9.+H*40.));}
    c+=mix(PUR,vec3(1.,.75,1.),.35)*ry*(.13+.45*smoothstep(0.,.3,uFront)*(1.-smoothstep(.45,.75,uFront)))*uSoft;
    // white-hot ragged core, magenta body, indigo edge
    vec2 v=dp/pr; float z=sqrt(max(1.-min(x*x,1.),0.)); vec2 s1=rot(uTime*1.6+1.6/(length(v)+.5))*v*(1.+.4*(1.-z)); float n=.5,n2=.5;if(x<1.06){n=fbm(s1*2.4+uTime*.5);n2=fbm(s1*6.-uTime*.8+n*2.);} float lv=length(v)+(n-.5)*.55+(n2-.5)*.22;
    vec3 ball=mix(vec3(.60,.09,.98),vec3(.10,.05,.80),smoothstep(.48,.98,length(v)+(n-.5)*.25))*(.62+.40*n2+.35*n); ball+=vec3(.95,.45,1.)*pow(1.-abs(2.*n2-1.),9.)*.28; ball=mix(ball,vec3(1.,.93,1.)*1.7,smoothstep(.52,.20,lv)*mix(.75,1.,uSoft)); ball+=vec3(1.,.35,1.)*exp(-lv*lv*5.)*.45+vec3(.35,.30,1.)*pow(1.-z,3.)*.5;
    if(x<1.04)ball*=1.-.80*rocks(dp,pr*.55,uTime*.16,3.)*(1.-smoothstep(.1,.4,uFront));
    ball=mix(ball,PUR*.95+vec3(1.,.82,1.)*exp(-dot(v,v)*3.)*.7*uSoft,smoothstep(.25,.62,uFront)*.92); // close to the lens its currents would flicker
    c=mix(c,ball*mix(.62,1.,uSoft)*uPower,smoothstep(1.02,.97,x)); c+=vec3(.30,.22,1.)*(exp(-abs(x-1.)*22.)*.75+exp(-max(x-1.,0.)*4.)*.30*step(1.,x))*uSoft;
    for(int i=0;i<4;i++){float I=float(i),H=h11(I*5.3+2.),R1=1.22+.26*I+.05*sin(uTime*2.+I),an=fract((a+uTime*(1.4+H)*(i%2==0?1.:-1.))/6.28318+H),w=abs(length(dp*vec2(1.,1.+.12*sin(I*2.)))/pr-R1); c+=vec3(.86,.74,1.)*exp(-w*85.)*smoothstep(0.,.32,an)*smoothstep(.48,.34,an)*.55*uSoft*smoothstep(.07,.12,pr)*(1.-smoothstep(.02,.2,uFront));} // thin arcs of wind round it
    if(x>1.02&&pr>.08&&uFront<.2)c*=1.-.90*rocks(dp,pr*1.25,uTime*.13,40.)*step(1.02,x)*smoothstep(.08,.13,pr)*(1.-smoothstep(.02,.2,uFront));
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
  // impact: for a blink, only white light and white lines on black
  if(uHit>.5){vec2 d=p-h;float r=length(d),a=atan(d.y,d.x),ln=smoothstep(.05,.16,abs(l-dot(lin(texture(uCam,uv+vec2(.0016,.0016)).rgb),vec3(.2126,.7152,.0722)))*3.)*m,sl=step(.80,noise(vec2(a*7.,3.)))*smoothstep(.20,.34,r)*smoothstep(1.1,.4,r)*smoothstep(.10,.0,abs(fract(a*7.)-.5)-.28); c=vec3(.82)*max(max(smoothstep(.27,.17,r+(fbm(d*9.)-.5)*.08),ln),sl);}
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
        uJoin: tl.join, uSpark: tl.spark, uFront: tl.front, uWide: tl.wide, uWhite: tl.white, uAfter: tl.after, uDark: tl.dark, uShake: tl.shake, uSoft: tl.soft, uLock: tl.lock, uBorn: tl.born, uSwirl: tl.swirl, uStorm: tl.storm, uHit: tl.hit });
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
