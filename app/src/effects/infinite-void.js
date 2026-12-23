// Infinite Void: a fan homage. Every shape here is computed in this file; no frames, logos or sounds from the show.
// Timeline (seconds after the sign is held): 0-0.5 the room goes dark, 0.5-1.4 light rushes out of the hand,
// 1.4+ the void: a black sun with a burning rim, bent stars, and threads of light falling into it.
// When the domain closes, the void is pulled back into the hand.
// Unofficial fan homage to Jujutsu Kaisen (Gege Akutami / Shueisha, MAPPA). Not affiliated.
import { program, use, quad, target, free, bind, mipmap, QUAD_VS } from '../gl.js';

export const id = 'infinite-void';
export const label = 'Infinite Void';
export const about = 'Domain expansion: the room goes dark, light rushes out of your crossed fingers, and a black sun opens behind you.';
export const sign = 'crossed-fingers';
export const phases = { dark: 0.5, rush: 1.2, collapse: 1.2 }; // "void" lasts for the duration setting

export function timeline(t, { hold = 8, calm = false } = {}) {
  const t1 = phases.dark, t2 = t1 + phases.rush, t3 = t2 + hold, end = t3 + phases.collapse;
  return {
    phase: t < t1 ? 'dark' : t < t2 ? 'rush' : t < t3 ? 'void' : t < end ? 'collapse' : 'done', end,
    marks: { rush: t1, void: t2, collapse: t3 },
    close: Math.max(0, Math.min(1, (t - t3) / phases.collapse)),
    soft: calm ? 0.35 : 1, // calm mode: a much dimmer rush of light
    bloom: Math.min(1, t / 0.4) * (1 - Math.max(0, Math.min(1, (t - t3) / phases.collapse))),
  };
}

const COMMON = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n*17.3+3.1));}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){s+=a*noise(p);p=m*p*2.03+7.1;a*=.5;}return s;}
`;

// The void itself, drawn at reduced size in HDR.
const VOID_FS = COMMON + `
in vec2 vUv; out vec4 o;
uniform float uAspect,uT,uTime,uSoft; uniform vec2 uSun,uHand;
float streakEnds(float f){return smoothstep(0.,.35,f)*smoothstep(1.,.88,f);}
vec3 stars(vec2 p,float cell,float keep){vec2 g=p*cell,i=floor(g),f=fract(g)-.5;vec2 r=h22(i);
  float on=step(keep,h21(i+9.7)),d=length(f-(r-.5)*.7),tw=.75+.25*sin(uTime*1.3+r.x*40.);
  return on*tw*smoothstep(.09,.0,d)*mix(vec3(.6,.72,1.),vec3(1.,.9,1.),r.y)*(.6+2.2*r.x*r.x);}
void main(){
  vec2 p=(vUv-.5)*vec2(uAspect,1.);
  float age=max(uT-.9,0.), R=.235*(1.+.05*sin(uTime*.35))*smoothstep(.0,1.3,age+.15);
  vec2 d=p-uSun; float r=length(d)+1e-4, a=atan(d.y,d.x);
  // light bends around the sun: sample the sky closer to the centre than where we look
  float bend=R*R/(r*r+.002); vec2 q=uSun+d*(1.-.9*bend); q*=1.-.10*(1.-exp(-age*.25));
  float sw=1.6*R/(r+.12); mat2 S=mat2(cos(sw),-sin(sw),sin(sw),cos(sw)); vec2 n=S*(q-uSun);
  float cl1=fbm(n*2.2+vec2(uTime*.02,0.)),cl2=fbm(n*4.6+cl1*2.4-vec2(0.,uTime*.03));
  vec3 c=vec3(.006,.007,.022);
  c+=vec3(.03,.07,.36)*pow(cl1,3.4)*1.05;
  c+=vec3(.34,.07,.62)*pow(cl2,4.6)*2.1;
  c+=vec3(.55,.80,1.)*pow(max(cl1*cl2*2.2-.72,0.),1.5)*2.;
  c+=stars(q+uTime*.0015,26.,.72)+stars(q*1.3-uTime*.001,54.,.80)*.55;
  // threads of light falling in: thin arcs in polar space
  float lr=log(r/max(R,.02)); 
  for(int k=0;k<3;k++){float K=float(k),N=70.+K*46.,u=a/6.28318+.10*lr*(1.+K*.35)+K*.37;float id=mod(floor(u*N),N);
    float h=h11(id+K*71.),x=abs(fract(u*N)-.5),fall=fract(lr*(.30+.2*h)+uTime*(.10+.16*h)+h*7.);
    float dash=smoothstep(.0,.55,fall)*smoothstep(1.,.86,fall);
    c+=step(.62,h)*smoothstep(.16,.0,x)*dash*mix(vec3(.45,.65,1.),vec3(1.,.95,1.),h11(id+3.))*exp(-abs(lr-.7)*1.35)*step(0.,lr)*(1.15-.3*K);}
  // burning rim
  float e=r-R, bright=.62+.38*sin(a*1.-.9)+.35*(fbm(vec2(cos(a),sin(a))*1.7+uTime*.2)-.5);
  bright=max(bright,.12);
  float fl=fbm(vec2(cos(a),sin(a))*(3.+lr*2.)-uTime*.25);
  c+=vec3(1.,.97,1.)*exp(-abs(e)*150.)*3.4*bright;
  c+=vec3(.62,.72,1.)*exp(-max(e,0.)*(26.+34.*fl))*step(0.,e)*1.2*bright;
  c+=vec3(.42,.22,.95)*exp(-max(e,0.)*7.)*.24;
  // tilted disc crossing in front of the sun
  vec2 t=mat2(.955,-.296,.296,.955)*d; float el=length(t*vec2(1.,15.)),fr=pow(smoothstep(R*3.1,R*1.1,el),1.7)*smoothstep(R*1.02,R*1.3,el);
  float streak=.35+.95*fbm(vec2(el*26./max(R,.05)*.24,cos(atan(t.y*15.,t.x))*1.8-uTime*.7));
  float core=smoothstep(R*1.0,R*.94,r);
  c*=1.-core;
  float front=max(step(t.y,0.),1.-core);
  c+=vec3(.86,.90,1.)*fr*streak*1.25*front*(.75+.5*smoothstep(R*2.,-R*2.,t.x));
  c*=smoothstep(.95,1.7,uT);
  // the rush of light from the hand (0.5-1.4 s)
  vec2 hd=(vUv-uHand)*vec2(uAspect,1.);float hr=length(hd),ha=atan(hd.y,hd.x);
  float b=smoothstep(.45,.75,uT)*(1.-smoothstep(1.05,1.75,uT));
  if(b>0.){float front2=(uT-.45)*2.6,s=0.;
    for(int k=0;k<3;k++){float K=float(k),N=90.+K*70.,u=(ha/6.28318+.5)*N,id=floor(u),h=h11(id+K*31.7);
      s+=step(.45,h)*smoothstep(.5,.1,abs(fract(u)-.5))*streakEnds(fract(hr*(.7+h)-uT*(2.+2.*h)+h*9.))*smoothstep(.02,.35,hr);}
    float reach=smoothstep(front2,front2-.5,hr);
    vec3 warp=mix(vec3(.38,.50,1.),vec3(1.),clamp(s*.45,0.,1.))*s*.62*reach+vec3(.75,.82,1.)*exp(-hr*7.)*1.4;
    c=mix(c,warp*uSoft,b);}
  o=vec4(max(c,0.),1.);
}`;

// Put the person back in front, relit by the void.
const MIX_FS = COMMON + `
in vec2 vUv; out vec4 o;
uniform sampler2D uCam,uMask,uVoid; uniform float uAspect,uT,uTime,uEnd,uPower; uniform vec2 uSun,uHand,uPx;
float mk(vec2 u){return texture(uMask,u).r;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec2 uv=vUv; vec3 cam=texture(uCam,uv).rgb;
  vec2 hd=(uv-uHand)*vec2(uAspect,1.);float hr=length(hd);
  float m=smoothstep(.30,.78,mk(uv)*.4+.15*(mk(uv+vec2(uPx.x,0.)*1.5)+mk(uv-vec2(uPx.x,0.)*1.5)+mk(uv+vec2(0.,uPx.y)*1.5)+mk(uv-vec2(0.,uPx.y)*1.5)));
  vec3 v=texture(uVoid,uv).rgb*uPower;
  vec3 bloom=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.785+.3;vec2 k=vec2(cos(a),sin(a))*uPx;
    bloom+=textureLod(uVoid,uv+k*7.,2.5).rgb*.026+textureLod(uVoid,uv+k*24.,4.).rgb*.020+textureLod(uVoid,uv+k*70.,5.5).rgb*.012;}
  // rim: where the mask falls away toward the sun
  vec2 dir=normalize((uSun/vec2(uAspect,1.)+.5-uv)*vec2(uAspect,1.)+1e-4);
  float rim=0.;for(int i=1;i<=5;i++)rim+=max(m-mk(uv+dir*uPx*float(i)*3.2),0.);rim/=5.;
  float edge=0.;for(int i=0;i<8;i++){float a=float(i)*.785;edge+=1.-mk(uv+vec2(cos(a),sin(a))*uPx*7.);}edge=edge/8.*m;
  float l=dot(cam,vec3(.299,.587,.114));
  vec3 lit=mix(vec3(l),cam,.55); lit=pow(lit,vec3(1.45))*vec3(.66,.72,1.)*.92;
  lit+=vec3(.70,.80,1.)*rim*1.7+vec3(.40,.34,1.)*edge*.42;
  lit+=bloom*.14*m;
  float dark=smoothstep(0.,.42,uT);
  vec3 room=cam*mix(1.,.0,dark*(1.-.55*exp(-hr*5.)*(1.-smoothstep(.40,.5,uT))));
  room+=vec3(.35,.5,1.)*exp(-hr*11.)*dark*.55;
  float open=smoothstep(.45,.62,uT);
  lit*=mix(.55,1.,smoothstep(.9,1.8,uT))+.45*smoothstep(.5,.8,uT)*(1.-smoothstep(1.,1.6,uT));
  vec3 bg=mix(room,v+bloom,open), fg=mix(mix(cam,cam*vec3(.34,.38,.6),dark)+vec3(.35,.5,1.)*exp(-hr*11.)*dark*.35,lit,open);
  vec3 c=mix(bg,fg,m); vec2 z=(uv-.5)*1.25; 
  c=mix(c,aces(c*1.05),open); c*=1.-open*.38*dot(z,z);
  // closing: the void shrinks into the hand, with a bright lip
  float R=mix(1.75,0.,pow(uEnd,.75)),w=.02+.05*noise(vec2(atan(hd.y,hd.x)*4.,uTime*3.));
  float inside=uEnd<=0.?1.:smoothstep(R+w,R-.01,hr);
  c=mix(cam,c,inside)+(uEnd<=0.?0.:exp(-abs(hr-R)*34.)*(1.-uEnd)*.9)*vec3(.65,.75,1.);
  o=vec4(pow(max(c,0.),vec3(2.2)),1.); // the app works in linear light
}`;

export function create(gl) {
  const a = program(gl, QUAD_VS, VOID_FS, 'infinite-void sky'), b = program(gl, QUAD_VS, MIX_FS, 'infinite-void mix');
  let sky = null, side = 1;
  return {
    // the sun opens on the side away from the hand, above the shoulder
    trigger({ x }) { side = x > 0.5 ? -1 : 1; },
    render({ w, h, aspect, quality, t, time, tl, hand, intensity, video, mask, out }) {
      const k = quality.scale * 0.8, sw = Math.round(w * k), sh = Math.round(h * k);
      if (!sky || sky.w !== sw || sky.h !== sh) { free(gl, sky); sky = target(gl, sw, sh, { mips: true }); }
      const u = { uAspect: aspect, uT: t, uTime: time, uEnd: tl.close, uSoft: tl.soft, uPower: 0.6 + 0.4 * intensity, uSun: [side * aspect * 0.27, 0.17], uHand: [hand.x, 1 - hand.y] };
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      bind(gl, sky); use(gl, a, u); quad(gl); mipmap(gl, sky);
      bind(gl, out); use(gl, b, { ...u, uCam: video, uMask: mask, uVoid: sky, uPx: [1 / w, 1 / h] }); quad(gl);
    },
  };
}

// Sound, made from oscillators and noise: a breath in, one deep hit, a low choir-like hum, and a breath back.
export function sound(ctx, out, tl) {
  const t0 = ctx.currentTime + 0.02, { marks: m, end } = tl, bus = ctx.createGain(), nodes = [];
  bus.gain.value = 0.55; bus.connect(out);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const env = points => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); for (const [t, v] of points) g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0001), t0 + t); g.connect(bus); return g; };
  const tone = (type, from, to, a, z, g) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t0 + a); o.frequency.exponentialRampToValueAtTime(to, t0 + z); o.connect(g); o.start(t0 + a); o.stop(t0 + z + 0.1); nodes.push(o); };
  const air = (f0, f1, a, z, q, g) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t0 + a); f.frequency.exponentialRampToValueAtTime(f1, t0 + z); s.connect(f); f.connect(g); s.start(t0 + a); s.stop(t0 + z + 0.1); nodes.push(s); };
  air(200, 3200, 0, m.rush, 1.2, env([[m.rush - 0.04, 0.35], [m.rush, 0.0001]]));
  tone('sine', 120, 32, m.rush, m.rush + 2, env([[m.rush, 0.0001], [m.rush + 0.03, 0.9], [m.rush + 2, 0.0001]]));
  air(5000, 500, m.rush, m.void + 0.8, 0.7, env([[m.rush, 0.0001], [m.rush + 0.06, 0.4], [m.void + 0.8, 0.0001]]));
  const hum = env([[m.rush + 0.4, 0.0001], [m.void + 0.6, 0.11], [m.collapse, 0.11], [end - 0.2, 0.0001]]);
  for (const f of [55, 82.4, 110.4, 164.6, 220.9]) tone('sine', f, f * 1.004, m.rush, end, hum);
  air(700, 1300, m.rush, end, 7, env([[m.rush + 0.5, 0.0001], [m.void + 1, 0.05], [m.collapse, 0.05], [end - 0.2, 0.0001]]));
  air(300, 4200, m.collapse, end - 0.1, 1.2, env([[m.collapse, 0.0001], [end - 0.16, 0.32], [end - 0.08, 0.0001]]));
  return { stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.05); for (const n of nodes) { try { n.stop(ctx.currentTime + 0.3); } catch { /* already ended */ } } } };
}
