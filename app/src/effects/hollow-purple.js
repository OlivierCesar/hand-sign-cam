// Hollow Purple: a fan homage. Every shape and sound here is computed in this file; nothing is taken from the show.
// Shots (seconds after the sign is held):
//   red     the room dims; a red sphere that pushes outward lights up beside the hand
//   blue    a blue sphere that pulls everything in answers on the other side
//   merge   they circle the fingertip, faster and closer, with lightning between them
//   hush    they touch: one white point, no sound
//   purple  the purple sphere swells on the fingertip
//   blast   it is fired at the camera and swallows the picture
//   after   it has passed: the room comes back with embers and a shaking frame
// Unofficial fan homage to Jujutsu Kaisen (Gege Akutami / Shueisha, MAPPA). Not affiliated.
import { program, use, quad, QUAD_VS } from '../gl.js';
import { NOISE } from './noise.js';

export const id = 'hollow-purple';
export const label = 'Hollow Purple';
export const about = 'Raise your index and little finger: red and blue spheres circle your fingertip, merge into purple, and fire at the camera.';
export const sign = 'horns';
export const phases = { red: 1.1, blue: 1.1, merge: 1.5, hush: 0.4, purple: 1.5, blast: 1.15, after: 1.6 };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const names = Object.keys(phases), at = {}; let sum = 0; for (const n of names) { at[n] = sum; sum += phases[n]; }
const end = sum;

export function timeline(t, { calm = false } = {}) {
  let phase = 'done'; for (const n of names) if (t >= at[n] && t < at[n] + phases[n]) phase = n;
  const k = clamp((t - at.merge) / phases.merge), join = k * k * (3 - 2 * k);
  // circling: slow at first, then faster and faster
  const turn = 0.35 * Math.max(0, t - at.blue) + 15 * k * k * k, apart = 0.26 * (1 - Math.pow(join, 1.4));
  const pop = (a, x) => { const q = clamp((x - a) / 0.55); return q <= 0 ? 0 : 1 + Math.pow(1 - q, 3) * -1 + 0.22 * Math.sin(q * Math.PI) ; };
  const gone = t >= at.hush ? 0 : 1, grow = clamp((t - at.purple) / 0.9), b = clamp((t - at.blast) / phases.blast), a = clamp((t - at.after) / phases.after);
  const wind = 1 - 0.22 * step(at.blast - 0.35, at.blast, t); // it tightens just before it is fired
  return {
    phase, end, marks: at, follow: t < at.blast,
    red: { x: -Math.cos(turn) * apart, y: Math.sin(turn) * apart * 0.62, r: 0.062 * pop(0.35, t) * gone * (1 - 0.35 * join) },
    blue: { x: Math.cos(turn) * apart, y: -Math.sin(turn) * apart * 0.62, r: 0.062 * pop(at.blue, t) * gone * (1 - 0.35 * join) },
    join: join * gone, spark: t >= at.hush && t < at.purple + 0.25 ? 1 - step(at.purple, at.purple + 0.25, t) : 0,
    purple: t < at.purple ? 0 : t < at.blast ? 0.135 * (1 - Math.pow(1 - grow, 3)) * wind : 0.105 * Math.exp(4.1 * Math.pow(b, 1.7)),
    fire: b, after: a, dark: step(0, 0.5, t) * (0.90 + 0.08 * step(at.merge, at.hush, t)) * (1 - step(0, 0.7, a)),
    shake: calm ? 0 : (0.0025 * join * gone + 0.004 * grow * (t < at.blast ? 1 : 0) + 0.020 * Math.pow(b, 1.5) * (a > 0 ? 0 : 1) + (a > 0 ? 0.018 * Math.pow(1 - a, 3) : 0)),
    soft: calm ? 0.45 : 1, bloom: Math.min(1, t / 0.4) * (1 - step(0.5, 1, a)),
  };
}

const FS = NOISE + `
in vec2 vUv; out vec4 o;
uniform sampler2D uCam,uMask; uniform float uAspect,uTime,uT,uJoin,uSpark,uPurple,uFire,uAfter,uDark,uShake,uSoft,uPower; uniform vec2 uHand,uPx; uniform vec3 uRed,uBlue;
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
  vec2 A=vec2(uAspect,1.),sh=(vec2(noise(vec2(uTime*13.,1.)),noise(vec2(uTime*13.,7.)))-.5)*2.*uShake,uv=vUv+sh,p=(vUv-.5)*A,h=(uHand-.5)*A;
  vec3 R=vec3(h+uRed.xy,uRed.z),B=vec3(h+uBlue.xy,uBlue.z); 
  vec2 aim=mix(h,vec2(0.),smoothstep(0.,.75,uFire)); float pr=uAfter>0.?0.:uPurple; vec2 dp=p-aim; float rp=length(dp);
  // the air bends: red pushes, blue pulls, purple swallows
  vec2 q=vec2(0.); 
  if(R.z>.001){vec2 d=p-R.xy;q-=d*exp(-dot(d,d)/(R.z*R.z*5.))*.45;} if(B.z>.001){vec2 d=p-B.xy;q+=d*exp(-dot(d,d)/(B.z*B.z*5.))*.75;}
  if(pr>.001)q+=dp*exp(-max(rp/pr-1.,0.)*2.2)*.42;
  uv=clamp(uv+q/A,.001,.999);
  vec3 cam=lin(texture(uCam,uv).rgb); float m=smoothstep(.25,.8,mk(uv)),l=dot(cam,vec3(.2126,.7152,.0722));
  // light on the person and the room
  vec3 light=vec3(0.),rim=vec3(0.); vec3 L[3]; vec3 C[3]; L[0]=R;C[0]=RED;L[1]=B;C[1]=BLUE;L[2]=vec3(aim,pr);C[2]=PUR;
  for(int i=0;i<3;i++){ if(L[i].z<.001)continue; vec2 d=L[i].xy-p;float r=length(d),k=L[i].z/.062;
    light+=C[i]*k*.055/(r*r+.045); vec2 e=d/(r+1e-3)/A; float g=0.; for(int j=1;j<=4;j++)g+=max(m-mk(uv+e*float(j)*.0045),0.); rim+=C[i]*g*k*.30/(r+.22);}
  light+=vec3(.9,.75,1.)*uSpark*.05/(rp*rp+.02);
  vec3 gray=mix(vec3(l),cam,.45),room=mix(cam,gray*vec3(.10,.09,.16),uDark),per=mix(cam,gray*vec3(.26,.23,.36),uDark);
  room+=(l*.9+.035)*min(light,vec3(5.))*.55*uDark; per+=(l*1.25+.02)*min(light,vec3(6.))*.95*uDark+min(rim,vec3(2.))*uDark;
  vec3 c=mix(room,per,m);
  // dust: drawn in by blue and merge, thrown out when fired
  if(uDark>.05&&uFire<.6){vec2 d=p-h;float r=length(d),a=atan(d.y,d.x)/6.28318+.5;for(int k=0;k<2;k++){float K=float(k),N=70.+K*50.,u=a*N,id=floor(u),x=h11(id+K*47.),z=fract(log(r+.02)*.7+uT*(.5+x)*(uFire>0.?-2.:1.)+x*9.);
      c+=step(.70,x)*smoothstep(.12,.0,abs(fract(u)-.5))*smoothstep(.0,.12,z)*smoothstep(.34,.12,z)*mix(vec3(.55,.35,1.),vec3(1.),x*.5)*smoothstep(.09,.25,r)*smoothstep(1.1,.35,r)*uDark*(.25+uJoin*1.1+step(.001,pr)*.8);}}
  c+=(orb(p,R,RED,1.,3.)+orb(p,B,BLUE,-1.,8.))*uPower*mix(1.,uSoft,.4);
  if(uJoin>.02&&R.z>.001){float j=smoothstep(.02,.4,uJoin); for(int i=0;i<3;i++){float b=bolt(p,R.xy,B.xy,float(i)*13.,.13);c+=(vec3(1.,.9,1.)*exp(-b*900.)*2.+mix(RED,BLUE,.5+.5*sin(float(i)*2.1))*exp(-b*75.)*.55)*j*step(.35,h11(floor(uTime*14.)+float(i)*5.));}
    c+=PUR*exp(-length(p-h)*(16.-8.*uJoin))*uJoin*1.4;}
  if(uSpark>0.){float a=abs(dp.y)*(60.+400.*abs(dp.x)),b=abs(dp.x)*(60.+400.*abs(dp.y)); c+=(vec3(1.)*exp(-rp*150.)*5.+vec3(.8,.6,1.)*(exp(-a)*exp(-abs(dp.x)*9.)+exp(-b)*exp(-abs(dp.y)*14.))*1.3+PUR*exp(-rp*22.)*.7)*uSpark;}
  // purple
  if(pr>.001){float r=rp/pr,a=atan(dp.y,dp.x),wild=smoothstep(.0,.5,uFire); vec2 e=dp/(rp+1e-4);
    float edge=1.+(fbm(e*2.6+uTime*1.7)-.5)*.16+(noise(e*9.+uTime*5.)-.5)*.05,x=r/edge;
    c+=PUR*(exp(-max(x-1.,0.)*1.5)*.72+exp(-max(x-1.,0.)*.42)*.16)*uSoft;
    // rays off the surface when it is fired
    float ry=0.; for(int k=0;k<2;k++){float K=float(k),N=64.+K*70.,u=(a/6.28318+.5)*N,H=h11(floor(u)+K*19.);ry+=step(.5,H)*smoothstep(.42,.05,abs(fract(u)-.5))*smoothstep(1.7+H*2.6,1.,x)*step(1.,x)*(.7+.3*sin(uTime*9.+H*40.));}
    c+=mix(PUR,vec3(1.,.75,1.),.35)*ry*(.13+.80*wild)*uSoft;
    // the ball: nearly black violet, threaded with white-hot, red and blue currents
    vec2 v=dp/pr; float z=sqrt(max(1.-min(x*x,1.),0.)); v*=1.+.55*(1.-z); vec2 s1=rot(uTime*2.3+2.2/(length(v)+.4))*v;
    float n=fbm(s1*2.2+uTime*.4),t1=1.-abs(2.*fbm(s1*3.1+n*2.4-uTime*.7)-1.),t2=1.-abs(2.*fbm(s1*5.2-n*3.+uTime*.9)-1.);
    vec3 ball=vec3(.016,.0,.050)+PUR*(.03+1.05*n*n*n)+vec3(.72,.22,1.)*pow(t1,11.)*1.05+vec3(1.,.04,.22)*pow(t2,14.)*.75+vec3(.05,.12,1.)*pow(1.-t2,4.)*.30;
    ball+=vec3(1.,.86,1.)*exp(-dot(v,v)*(17.-6.*wild))*(1.3+.5*wild)+PUR*exp(-dot(v,v)*4.5)*.45+vec3(.60,.22,1.)*pow(1.-z,3.)*.85;
    ball=mix(ball,mix(vec3(.46,.17,.80),vec3(.80,.52,1.),smoothstep(.55,1.,uFire)*uSoft),smoothstep(.12,.62,uFire)*.94); // close to the lens it is only light; its currents would flicker
    c=mix(c,ball*mix(.62,1.,uSoft)*uPower,smoothstep(1.02,.97,x)); c+=vec3(.80,.40,1.)*exp(-abs(x-1.)*26.)*.85*uSoft;
    for(int i=0;i<5;i++){float I=float(i),k=floor(uTime*11.)+I*17.,an=h11(k)*6.283,l2=.5+1.1*h11(k+3.);vec2 e1=vec2(cos(an),sin(an)),e2=vec2(cos(an+.7),sin(an+.7));float b=bolt(p,aim+e1*pr*.96,aim+e2*pr*(1.+l2),I*7.,pr*.9)/max(pr,.05);
      c+=(vec3(1.,.9,1.)*exp(-b*130.)*1.8+PUR*exp(-b*14.)*.5)*step(.3,h11(k+8.))*uSoft*(1.-smoothstep(.05,.35,uFire));}
  }
  // it has gone through the camera: light tears open from the middle, embers drift
  if(uAfter>0.){vec2 d=p;float r=length(d),n=fbm(d*3.+uTime*.3),open=pow(uAfter,.62)*2.5-.12,k=smoothstep(open+.03,open-.22,r+(n-.5)*.55);
    vec3 lightC=mix(vec3(.80,.52,1.)*.92,PUR*.62,smoothstep(0.,.16,uAfter))*mix(.55,1.,uSoft); c=mix(lightC,c,max(k,smoothstep(.45,.62,uAfter)));
    c+=mix(PUR,vec3(1.,.7,1.),.3)*exp(-abs(r+(n-.5)*.55-open)*9.)*(1.-smoothstep(.2,.6,uAfter))*.40*uSoft;
    for(int k=0;k<34;k++){float K=float(k),H=h11(K*3.1+2.),G=h11(K*7.7+5.);vec2 e=vec2((H-.5)*2.1+.05*sin(uTime*(1.+G)+K),(G-.5)*1.25+uAfter*(.10+.30*h11(K+9.)));float s=length(p-e),w=.0016+.0040*H*G;
      c+=(mix(PUR,vec3(1.,.8,1.),.5)*smoothstep(w,w*.3,s)*1.6+PUR*exp(-s/w*.55)*.35)*smoothstep(.05,.2,uAfter)*(1.-smoothstep(.35+.3*G,.55+.4*G,uAfter));}}
  vec2 z=(vUv-.5)*1.2; c*=1.-.45*dot(z,z)*uDark*(1.-uFire);
  o=vec4(max(c,0.),1.);
}`;

export function create(gl) {
  const a = program(gl, QUAD_VS, FS, 'hollow-purple');
  return {
    trigger() {},
    render({ w, h, aspect, t, time, tl, hand, intensity, video, mask, out }) {
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo); gl.viewport(0, 0, out.w, out.h);
      use(gl, a, { uCam: video, uMask: mask, uPx: [1 / w, 1 / h], uAspect: aspect, uTime: time % 1000, uT: t, uHand: [hand.x, 1 - hand.y], uPower: 0.6 + 0.4 * intensity,
        uRed: [tl.red.x, tl.red.y, tl.red.r], uBlue: [tl.blue.x, tl.blue.y, tl.blue.r], uJoin: tl.join, uSpark: tl.spark, uPurple: tl.purple, uFire: tl.fire, uAfter: tl.after, uDark: tl.dark, uShake: tl.shake, uSoft: tl.soft });
      quad(gl);
    },
  };
}

// Sound, from oscillators and noise: a hot buzz, a cold hum, both rising, silence, then one long blast.
export function sound(ctx, out, { marks: m }) {
  const t0 = ctx.currentTime + 0.02, bus = ctx.createGain(), nodes = []; bus.gain.value = 0.5; bus.connect(out);
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const env = pts => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); for (const [t, v] of pts) g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0001), t0 + t); g.connect(bus); return g; };
  const tone = (type, f0, f1, a, z, g) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0 + a); o.frequency.exponentialRampToValueAtTime(f1, t0 + z); o.connect(g); o.start(t0 + a); o.stop(t0 + z + 0.05); nodes.push(o); };
  const air = (f0, f1, a, z, q, g) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = buf; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t0 + a); f.frequency.exponentialRampToValueAtTime(f1, t0 + z); s.connect(f); f.connect(g); s.start(t0 + a); s.stop(t0 + z + 0.05); nodes.push(s); };
  const cut = m.hush, red = env([[0.35, 0.0001], [0.5, 0.10], [m.merge, 0.06], [cut - 0.02, 0.13], [cut, 0.0001]]), blue = env([[m.blue, 0.0001], [m.blue + 0.15, 0.32], [m.merge, 0.2], [cut - 0.02, 0.36], [cut, 0.0001]]);
  tone('sawtooth', 220, 660, 0.35, cut, red); tone('sawtooth', 223, 672, 0.35, cut, red); tone('sine', 70, 210, m.blue, cut, blue); tone('sine', 105, 320, m.blue, cut, blue);
  air(300, 5200, m.merge, cut, 1.5, env([[m.merge, 0.0001], [cut - 0.02, 0.35], [cut, 0.0001]]));
  tone('sine', 2100, 2090, cut, m.purple + 0.3, env([[cut, 0.0001], [cut + 0.02, 0.07], [m.purple + 0.3, 0.0001]]));
  const swell = env([[m.purple, 0.0001], [m.purple + 0.6, 0.28], [m.blast, 0.42], [m.after, 0.7], [m.after + 1.5, 0.0001]]);
  tone('sine', 44, 58, m.purple, m.after + 1.4, swell); tone('sine', 66.5, 88, m.purple, m.after + 1.4, swell); tone('triangle', 88, 176, m.purple, m.after + 0.2, swell);
  air(260, 2600, m.blast, m.after, 0.6, env([[m.blast, 0.0001], [m.blast + 0.06, 0.5], [m.after - 0.05, 0.9], [m.after + 1.2, 0.0001]])); air(1800, 120, m.after, end, 0.5, env([[m.after, 0.0001], [m.after + 0.04, 0.8], [end - 0.1, 0.0001]]));
  tone('sine', 150, 30, m.after - 0.1, m.after + 1.3, env([[m.after - 0.1, 0.0001], [m.after, 1], [m.after + 1.3, 0.0001]]));
  return { stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.05); for (const n of nodes) { try { n.stop(ctx.currentTime + 0.3); } catch { /* already ended */ } } } };
}
