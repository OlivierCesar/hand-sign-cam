// Substitution: a burst of white smoke, you are gone, and a log drops where you were. Another burst, and you are back.
// A homage to the log trick in Naruto. The log, the smoke and the sound are computed in this file; nothing is taken from the show.
// `room` is the picture without you. `full` = it is a saved photo: then the whole picture switches to it, and the live camera returns at the end.
//   puff   smoke hides you; the log hangs in the air with smoke curling round it, falls and bounces
//   away   the log stands there, for the duration setting
//   poof   smoke again, and the log is you
import { program, use, quad, QUAD_VS } from '../gl.js';
import { NOISE } from './noise.js';

export const id = 'substitution';
export const label = 'Substitution';
export const about = 'A burst of smoke, and only a log is left where you were.';
export const sign = 'thumb-pinky';
export const needsRoom = true;
export const phases = { puff: 2.2, poof: 1.9 }; // "away" lasts for the duration setting
const SWAP = 0.34, HANG = 0.95, FALL = 0.42, LAND = HANG + FALL, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export function timeline(t, { hold = 8 } = {}) {
  const a = phases.puff, b = a + hold, end = b + phases.poof, gone = step(SWAP - 0.04, SWAP + 0.04, t) * (1 - step(b + SWAP - 0.04, b + SWAP + 0.04, t)), x = t - LAND;
  // height above its resting place (0..1) and turn of the log
  const drop = x < 0 ? 1 - Math.pow(clamp((t - HANG) / FALL), 2) + 0.03 * Math.sin(t * 5) * step(HANG, HANG - 0.3, t) : x < 0.30 ? 0.17 * 4 * (x / 0.30) * (1 - x / 0.30) : x < 0.46 ? 0.045 * 4 * ((x - 0.30) / 0.16) * (1 - (x - 0.30) / 0.16) : 0;
  const turn = x < 0 ? -1.0 + 0.45 * t + 0.62 * Math.pow(clamp((t - HANG) / FALL), 1.3) : 0.13 + 0.115 * Math.exp(-x * 3.2) * Math.cos(x * 11);
  return { phase: t < a ? 'puff' : t < b ? 'away' : t < end ? 'poof' : 'done', end, marks: { land: LAND, back: b }, pitch: 0.42 - 0.84 * step(HANG, LAND, t), snap: t >= b ? 2 : 1, clean: 1, bloom: 0, gone, swap: step(SWAP - 0.2, SWAP + 0.1, t) * (1 - step(end - 0.5, end - 0.05, t)),
    smoke: t < b ? t : t - b, seed: t < b ? 1 : 5, drop, turn, curl: t < b ? t - SWAP : 9 };
}

const FS = NOISE + `
in vec2 vUv; out vec4 o; uniform sampler2D uCam,uMask,uRoom; uniform float uAspect,uTime,uGone,uSwap,uFull,uSmoke,uSeed,uTurn,uPitch,uCurl; uniform vec4 uBody; uniform vec3 uLog; // body: centre, half size; log: centre, size
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));} mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
const float H=.36,R=.130; // half length and radius
float bark(vec3 q){vec2 d=normalize(q.xz+1e-4);return fbm(d*4.2+vec2(q.y*2.1,-q.y*1.6));}
float tree(vec3 q){ float r=length(q.xz),e=R*(1.+.10*smoothstep(-.1,-H,q.y)),d=max(r-e,abs(q.y)-H); vec3 b=q-vec3(R*.80,.10,.03);b.xy=rot(-.75)*b.xy;d=min(d,max(length(b.xz)-.030,abs(b.y-.02)-.075)); if(d<.035)d+=(.5-bark(q))*.030*smoothstep(H,H-.02,abs(q.y)); return d; }
vec4 wood(vec2 p,vec3 amb){ // the log at p, seen from slightly above; a = coverage
  p/=uLog.z; if(length(p)>.56)return vec4(0.); vec3 ro=vec3(p,.8),rd=normalize(vec3(p*.12,-1.)); mat2 T=rot(-uTurn),P=rot(uPitch); ro.xy=T*ro.xy;rd.xy=T*rd.xy;ro.yz=P*ro.yz;rd.yz=P*rd.yz; float t=.2,d=1.,near=1.;
  for(int i=0;i<56;i++){d=tree(ro+rd*t);near=min(near,d);if(d<.0008||t>1.7)break;t+=d*.72;} if(d>.004)return vec4(0.);
  vec3 q=ro+rd*t;vec2 e=vec2(.0022,0.);vec3 n=normalize(vec3(tree(q+e.xyy)-tree(q-e.xyy),tree(q+e.yxy)-tree(q-e.yxy),tree(q+e.yyx)-tree(q-e.yyx))); float r=length(q.xz),b=bark(q),fine=fbm(vec2(atan(q.z,q.x)*9.,q.y*34.)); vec3 c;
  if(abs(q.y)>H-.006&&r<R*.93){float ring=.5+.5*sin(r*250.+6.*fbm(q.xz*22.));c=mix(vec3(.50,.31,.145),vec3(.68,.47,.25),ring);c*=.80+.35*fbm(q.xz*60.);c*=1.-.45*smoothstep(.012,.0,abs(q.x*.8+q.z*.3)-.0+.008*fbm(q.xz*30.))*step(r,.07);c=mix(c,vec3(.17,.09,.045),smoothstep(R*.82,R*.93,r));}
  else {c=mix(vec3(.030,.016,.009),vec3(.27,.155,.080),smoothstep(.30,.68,b))*(.65+.7*fine);c=mix(c,vec3(.13,.17,.055),.40*smoothstep(.55,.72,fbm(q.xy*7.+3.)));}
  vec3 L=vec3(-.45,.70,.55); L.xy=T*L.xy;L.yz=P*L.yz; float k=max(dot(n,normalize(L)),0.); vec3 V=-rd; float rim=pow(1.-max(dot(n,V),0.),3.); return vec4(c*(.34+1.15*k+.18*rim)*amb,1.); }
// Ribbons of smoke curling round the log. x = in front of it, y = behind it.
vec2 ribbons(vec2 p){ vec2 s=vec2(0.); float x=uCurl,fade=smoothstep(.0,.25,x)*(1.-smoothstep(.75,1.55,x)); if(fade<=0.||length(p)>.75)return s; p+=(vec2(fbm(p*6.+uTime*.3),fbm(p*6.+9.-uTime*.3))-.5)*.06;
  for(int k=0;k<3;k++){vec2 a=vec2(0.);for(int i=0;i<=26;i++){float u=float(i)/26.,an=u*5.4+float(k)*2.1+x*1.9,w=(.17+.12*u+.05*float(k))*(1.+.35*x);vec2 b=vec2(cos(an)*w,(u-.5)*(.62-.12*float(k))+sin(an)*.055+.06*x);
    if(i>0){vec2 d=b-a,f=p-a;float h=clamp(dot(f,d)/dot(d,d),0.,1.),W=(.006+.026*sin(3.14*u))*(1.-.45*smoothstep(.6,1.5,x)),v=smoothstep(W,W*.35,length(f-d*h));if(sin(an)<0.)s.x=max(s.x,v);else s.y=max(s.y,v);}a=b;}} return s*fade; }
void main(){ vec2 p=vUv*vec2(uAspect,1.); vec3 cam=lin(texture(uCam,vUv).rgb),room=texture(uRoom,vUv).rgb; float m=texture(uMask,vUv).r,wide=smoothstep(.01,.10,max(textureLod(uMask,vUv,4.).r,textureLod(uMask,vUv,5.5).r));
  vec3 c=mix(cam,room,mix(wide*uGone,uSwap,uFull)); c=mix(c,cam,m*(1.-uGone)*uFull); vec3 white=vec3(.86,.87,.87),shade=vec3(.46,.53,.58);
  if(uGone>0.){ vec3 amb=lin(textureLod(uCam,vec2(.5),9.).rgb); float l=dot(amb,vec3(.3,.6,.1)); amb=mix(vec3(1.),amb/max(l,1e-3),.35)*clamp(.6+l*1.6,.6,1.3);
    vec2 q=p-uLog.xy,s=ribbons(q/uLog.z),px=vec2(.0007,.0); c=mix(c,mix(shade,white,.55),s.y*.85*uGone); vec4 w=(wood(q+px.xy,amb)+wood(q-px.xy,amb))*.5; c=mix(c,w.rgb/max(w.a,1e-3),w.a*uGone); c=mix(c,white,s.x*.92*uGone); }
  // smoke: round puffs that rush out, slow down, then get eaten away by noise
  if(uSmoke<1.9){ float out1=1.-exp(-uSmoke*9.5),thin=smoothstep(.36,1.45,uSmoke),sum=1e-4,light=0.,deep=0.; vec2 grow=uBody.zw*(.20+.80*out1)*(1.+.30*thin); float n1=fbm(p*5.+uSeed*3.+vec2(0.,-uTime*.25)),n2=fbm(p*13.+uSeed+vec2(uTime*.2,-uTime*.4));
    for(int j=0;j<5;j++)for(int i=0;i<5;i++){ vec2 g=vec2(i,j),r=h22(g+uSeed*9.); vec2 at=uBody.xy+((g+.5+(r-.5)*.8)/2.5-1.)*grow+vec2(0.,thin*(.05+.12*r.x)); float S=(max(grow.x,grow.y)*.34+.05)*(.75+.6*r.y)*out1; vec2 d=(p-at)/max(S,1e-3); float k=1.-length(d)+(n1-.5)*.75+(n2-.5)*.30;
      float wt=exp(7.*k)*(.6+.8*r.x); sum+=wt; light+=wt*dot(normalize(vec3(d+(vec2(n2,n1)-.5)*1.1,.7)),normalize(vec3(-.5,.75,.6))); deep+=wt*r.y; }
    light/=sum; deep/=sum; float dens=log(sum)/7.,a=smoothstep(.0,.16,dens-thin*1.25)*(1.-smoothstep(1.55,1.9,uSmoke)); c=mix(c,mix(shade,white,clamp(light*.85+.16+(n2-.5)*.7+(n1-.5)*.6+(deep-.5)*.35,0.,1.)),a*mix(1.,.8,thin)); }
  o=vec4(c,1.); }`;

export function create(gl) {
  const p = program(gl, QUAD_VS, FS, 'substitution'); let taken = 0, smoke, log;
  return {
    trigger() { taken = 0; },
    render({ aspect, time, tl, video, mask, room, full, body, out }) {
      if (taken !== tl.snap) {
        const b = body || { x0: 0.28, x1: 0.72, y0: 0.2, y1: 1 }, cx = (b.x0 + b.x1) / 2 * aspect, cy = 1 - (b.y0 + b.y1) / 2, hx = (b.x1 - b.x0) / 2 * aspect, hy = (b.y1 - b.y0) / 2;
        smoke = [cx, cy, hx * 1.12 + 0.06, hy * 1.10 + 0.06]; if (!taken) { const z = clamp(hy * 2.1, 0.75, 1.15), y = Math.max(1 - b.y1, 0) + 0.27 * z; log = [cx, y, z, clamp(0.60 - y, 0.12, 0.40)]; } taken = tl.snap;
      }
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo); gl.viewport(0, 0, out.w, out.h);
      use(gl, p, { uCam: video, uMask: mask, uRoom: room, uAspect: aspect, uTime: time % 1000, uGone: tl.gone, uSwap: tl.swap, uFull: full ? 1 : 0, uSmoke: tl.smoke, uSeed: tl.seed, uTurn: tl.turn, uPitch: tl.pitch, uCurl: tl.curl, uBody: smoke, uLog: [log[0], log[1] + tl.drop * log[3], log[2]] }); quad(gl);
    },
  };
}

// Sound: a soft burst of air, the hollow knock of wood as the log lands and bounces, and a second burst.
export function sound(ctx, out, tl) {
  const t0 = ctx.currentTime + 0.02, bus = ctx.createGain(), nodes = [], len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; bus.gain.value = 0.6; bus.connect(out);
  const env = (a, peak, up, down) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0 + a); g.gain.exponentialRampToValueAtTime(peak, t0 + a + up); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + up + down); g.connect(bus); return g; };
  const tone = (f0, f1, a, z, g) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(f0, t0 + a); o.frequency.exponentialRampToValueAtTime(f1, t0 + a + z); o.connect(g); o.start(t0 + a); o.stop(t0 + a + z + 0.1); nodes.push(o); };
  const air = (type, f0, f1, a, z, g) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = buf; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t0 + a); f.frequency.exponentialRampToValueAtTime(f1, t0 + a + z); s.connect(f); f.connect(g); s.start(t0 + a, Math.random()); s.stop(t0 + a + z + 0.1); nodes.push(s); };
  const burst = a => { tone(210, 70, a, 0.18, env(a, 0.7, 0.006, 0.18)); air('lowpass', 5200, 260, a, 1.2, env(a, 0.9, 0.02, 1.2)); air('highpass', 2500, 5000, a, 0.12, env(a, 0.25, 0.004, 0.12)); };
  const knock = (a, v) => { for (const [f, k, z] of [[185, 1, 0.16], [392, 0.6, 0.10], [705, 0.35, 0.06], [1180, 0.18, 0.035]]) tone(f, f * 0.94, a, z, env(a, k * v * 0.7, 0.003, z)); air('bandpass', 1400, 500, a, 0.05, env(a, 0.45 * v, 0.002, 0.05)); };
  burst(0); knock(tl.marks.land, 1); knock(tl.marks.land + 0.30, 0.55); knock(tl.marks.land + 0.46, 0.25); burst(tl.marks.back);
  return { stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.06); for (const n of nodes) { try { n.stop(ctx.currentTime + 0.3); } catch { /* already ended */ } } } };
}
