// Paper Flock: you come apart into folded paper birds that fly off, the room stays empty, then they fly back and become you again.
// An original effect: shapes, colours, motion and sound are made in this file. `room` is the picture of the room without you (see compositor.js).
//   fold     creases run over you from your hand
//   scatter  square by square you turn into birds, and they leave
//   away     an empty room, for the duration setting
//   back     the birds return and lay themselves down as you
import { program, use, quad, target, bind, mipmap, smooth, resolve, QUAD_VS } from '../gl.js';
import { NOISE } from './noise.js';

export const id = 'paper-flock';
export const label = 'Paper Flock';
export const about = 'You fold into a flock of paper birds that flies away and leaves the room empty. Then they come back.';
export const sign = 'three-up';
export const needsRoom = true;
export const phases = { fold: 0.35, scatter: 2.4, back: 2.7 }; // "away" lasts for the duration setting
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export function timeline(t, { hold = 8, calm = false } = {}) {
  const a = phases.fold, b = a + phases.scatter, c = b + hold, end = c + phases.back;
  return { phase: t < a ? 'fold' : t < b ? 'scatter' : t < c ? 'away' : t < end ? 'back' : 'done', end, marks: { scatter: a, away: b, back: c },
    t, thin: calm ? 0.6 : 0.25, share: calm ? 0.4 : 0.85, back: c, returning: t >= c, snap: t >= c ? 2 : 1, clean: 1, bloom: 0.5 * step(0, 0.3, t) * (1 - step(end - 0.4, end, t)) };
}

// One square of you is one bird. Both shaders use the same clock for a square, so it disappears exactly when its bird lifts off.
const N = 24, CELLS = NOISE + `
const float N=${N}.; uniform float uAspect,uT,uBack,uRet,uShare; uniform vec2 uHand;
float leave(vec2 c){vec2 p=(c+.5)/N;return .35+1.05*min(length(p-uHand)/1.25,1.)+.28*h21(c+3.);}
float land(vec2 c){vec2 p=(c+.5)/N;return uBack+1.28+.95*min(length(p-uHand)/1.25,1.)+.25*h21(c+3.);}`;

const ROOM_FS = CELLS + `
in vec2 vUv; out vec4 o; uniform sampler2D uCam,uMask,uRoom; vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
void main(){ vec2 q=vUv*vec2(uAspect,1.),c=floor(q*N),f=fract(q*N); vec3 cam=lin(texture(uCam,vUv).rgb),room=texture(uRoom,vUv).rgb;
  float wide=smoothstep(.01,.10,max(textureLod(uMask,vUv,4.).r,textureLod(uMask,vUv,5.5).r)),m=texture(uMask,vUv).r,gone,crease;
  if(uRet<.5){float L=leave(c);gone=step(L,uT);crease=smoothstep(L-.45,L-.05,uT);} else {float L=land(c);gone=1.-step(L,uT);crease=1.-smoothstep(L,L+.45,uT);}
  // just before it lifts, a square shows its folds: two lit triangles and a thin edge
  float side=step(f.x,f.y),e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)),fold=abs(f.x-f.y); vec3 paper=mix(cam,vec3(.86,.80,.70)*(.35+dot(cam,vec3(.3,.6,.1))),.45*crease)*mix(1.,mix(.72,1.18,side),crease);
  paper*=1.-crease*.35*(1.-smoothstep(.0,.07,e)); paper+=crease*.10*(1.-smoothstep(.0,.05,fold));
  vec3 c0=mix(cam,paper,m); o=vec4(mix(c0,room,wide*gone),1.); }`;

const BIRD_VS = CELLS + `
uniform float uCols; uniform vec2 uMid; uniform sampler2D uSnap,uSnapMask; flat out vec3 vCol;
vec3 path(float a,vec2 home,vec4 h){ vec2 d=normalize(normalize(home-uMid+1e-3)*.75+vec2((h.x-.5)*1.5,.75+.4*h.y)); float s=.10*a+.44*a*a;
  return vec3(home+d*s+.055*min(a,1.)*vec2(sin(a*3.1+h.z*6.3),cos(a*2.6+h.w*6.3)),clamp((h.w*1.15-.35)*a*.55,-.6,.72)); }
void main(){
  float id=float(gl_InstanceID); vec2 c=vec2(mod(id,uCols),floor(id/uCols)),home=(c+.5)/N,uv=home/vec2(uAspect,1.); vec4 h=vec4(h21(c),h21(c+17.),h21(c+31.),h21(c+47.));
  float a=uRet<.5?uT-leave(c):(land(c)-uT)*1.7,dir=uRet<.5?1.:-1.; vCol=vec3(0.); gl_Position=vec4(3.,3.,0.,1.);
  if(a<=0.||a>2.2||h21(c+61.)>uShare||textureLod(uSnapMask,uv,3.).r<.45)return;
  float flap=mix(0.,.35+.75*sin(uT*(13.+5.*h.x)+h.y*6.3),smoothstep(0.,.35,a)),x=cos(flap),z=sin(flap);
  vec3 F=vec3(0.,.30,.05),B=vec3(0.,-.34,.04),K=vec3(0.,-.02,-.20),H=vec3(0.,.62,.02),W=vec3(-.98*x,-.16,.98*z),V=vec3(.98*x,-.16,.98*z),L=vec3(-.24,-.80,.14),M=vec3(.24,-.80,.14),P=vec3(0.,.80,-.10);
  vec3 T[24]=vec3[24](F,W,B, F,B,V, H,K,F, F,K,B, B,K,L, B,M,K, B,L,M, H,P,F); int t=gl_VertexID/3; vec3 v=T[gl_VertexID],n=normalize(cross(T[t*3+1]-T[t*3],T[t*3+2]-T[t*3]));
  vec3 p=path(a,home,h),d=normalize((path(a+.03,home,h)-path(max(a-.03,0.),home,h))*dir+vec3(0.,1e-4,0.)); vec3 up=normalize(vec3((h.x-.5)*1.4*min(a,1.),.35*min(a,1.),.9)),s=normalize(cross(d,up)),u=cross(s,d); mat3 R=mat3(s,d,u);
  p+=R*v*(.026+.026*h.z*min(a*2.,1.)); n=R*n; float back=step(n.z,0.); n*=sign(n.z+1e-4); float lit=.42+.70*max(dot(n,normalize(vec3(-.45,.65,.62))),0.);
  // your own colours first, then plain paper; a coral or deep blue back
  vec3 you=pow(textureLod(uSnap,uv,3.).rgb,vec3(2.2)),ivory=vec3(.84,.78,.67),tint=h.y>.5?vec3(.78,.20,.13):vec3(.07,.13,.36); float k=smoothstep(.05,.9,a);
  vCol=mix(mix(you,ivory,k*.72),mix(you,tint,k),back)*lit; float w=1.-p.z; gl_Position=vec4((p.x/uAspect*2.-1.),(p.y*2.-1.),-p.z*.9*w,w); // nearer birds are bigger and leave faster
}`;
const BIRD_FS = `flat in vec3 vCol; out vec4 o; uniform sampler2D uRoom; uniform vec2 uRes; uniform float uThin; void main(){o=vec4(mix(vCol,texture(uRoom,gl_FragCoord.xy/uRes).rgb,uThin),1.);}`;
const COPY = `in vec2 vUv; out vec4 o; uniform sampler2D uTex; void main(){o=texture(uTex,vUv);}`;

export function create(gl) {
  const room = program(gl, QUAD_VS, ROOM_FS, 'flock room'), bird = program(gl, BIRD_VS, BIRD_FS, 'flock birds'), copy = program(gl, QUAD_VS, COPY, 'flock copy');
  let snap, snapMask, ms, taken = 0, body = null;
  return {
    trigger() { taken = 0; },
    render({ w, h, aspect, tl, hand, video, mask, room: empty, body: now, out }) {
      if (!snap) { snap = target(gl, w / 2, h / 2, { hdr: false, mips: true }); snapMask = target(gl, w / 2, h / 2, { hdr: false, mips: true }); ms = smooth(gl, out); }
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      // remember what you looked like when the birds leave, and again when they come back
      if (taken !== tl.snap) { taken = tl.snap; body = now; for (const [t, from] of [[snap, video], [snapMask, mask]]) { bind(gl, t); use(gl, copy, { uTex: from }); quad(gl); mipmap(gl, t); } }
      const cols = Math.ceil(aspect * N), u = { uAspect: aspect, uT: tl.t, uShare: tl.share, uBack: tl.back, uRet: tl.returning ? 1 : 0, uHand: [hand.x * aspect, 1 - hand.y], uCols: cols, uMid: body ? [(body.x0 + body.x1) / 2 * aspect, 1 - (body.y0 + body.y1) / 2] : [aspect / 2, 0.4] };
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fbo); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); use(gl, room, { ...u, uCam: video, uMask: mask, uRoom: empty }); quad(gl);
      gl.enable(gl.DEPTH_TEST); use(gl, bird, { ...u, uSnap: snap, uSnapMask: snapMask, uRoom: empty, uRes: [w, h], uThin: tl.thin }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 24, cols * N); gl.disable(gl.DEPTH_TEST); resolve(gl, ms, out);
    },
  };
}

// Sound: a crisp paper crease, then many small wings, a soft rush of air, and the same again when they return.
export function sound(ctx, out, tl) {
  const t0 = ctx.currentTime + 0.02, bus = ctx.createGain(), nodes = [], len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; bus.gain.value = 1.5; bus.connect(out);
  const hiss = (f, q, a, z) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); s.start(t0 + a, Math.random()); s.stop(t0 + z + 0.1); nodes.push(s); return { g, b }; };
  const wings = (a, z, rise) => {
    for (let i = 0; i < 16; i++) { const from = a + Math.random() * (z - a) * 0.5, to = Math.min(z, from + 0.7 + Math.random() * 0.7), rate = 11 + Math.random() * 6, { g } = hiss(900 + Math.random() * 2600, 1.6, from, to), pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; g.connect(pan); pan.connect(bus);
      for (let t = from; t < to; t += 1 / rate) { const k = (t - from) / (to - from), v = 0.5 * (rise ? k : 1 - k) + 0.02; g.gain.setValueAtTime(0.0001, t0 + t); g.gain.linearRampToValueAtTime(v, t0 + t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 0.055); } }
    const { g, b } = hiss(400, 0.7, a, z); g.connect(bus); g.gain.setValueAtTime(0.0001, t0 + a); g.gain.exponentialRampToValueAtTime(0.35, t0 + a + (z - a) * (rise ? 0.7 : 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + z); b.frequency.setValueAtTime(rise ? 1500 : 350, t0 + a); b.frequency.exponentialRampToValueAtTime(rise ? 350 : 1700, t0 + z);
  };
  const crease = at => { for (let i = 0; i < 5; i++) { const t = at + i * 0.05 + Math.random() * 0.02, { g } = hiss(3200 + 900 * i, 2.5, t, t + 0.05); g.connect(bus); g.gain.setValueAtTime(0.7, t0 + t); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 0.045); } };
  crease(0.05); wings(tl.marks.scatter, tl.marks.away - 0.1, false); wings(tl.marks.back, tl.end - 0.25, true); crease(tl.end - 0.4);
  return { stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.06); for (const n of nodes) { try { n.stop(ctx.currentTime + 0.3); } catch { /* already ended */ } } } };
}
