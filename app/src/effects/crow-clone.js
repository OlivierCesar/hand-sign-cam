// Crow Clone: you turn black, burst into a flock of crows and are gone; then the crows come back and become you.
// A homage to Itachi's crows. The crow model, its motion and the sound are made in this file; nothing is taken from the show.
// `room` is the picture without you. `full` = it is a saved photo: then the whole picture switches to it, and the live camera returns at the end.
//   scatter  from your hand outwards you go black and break into crows
//   away     only the room, for the duration setting
//   back     the flock returns, packs together and is you
import { program, use, quad, smooth, resolve, target, bind, mipmap, QUAD_VS } from '../gl.js';
import { NOISE } from './noise.js';

export const id = 'crow-clone';
export const label = 'Crow Clone';
export const about = 'You burst into a flock of black crows and are gone. Then they come back and become you.';
export const sign = 'three-up';
export const needsRoom = true;
export const phases = { scatter: 3.0, back: 3.3 }; // "away" lasts for the duration setting
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export function timeline(t, { hold = 8, calm = false } = {}) {
  const a = phases.scatter, b = a + hold, end = b + phases.back;
  return { phase: t < a ? 'scatter' : t < b ? 'away' : t < end ? 'back' : 'done', end, marks: { scatter: 0.15, away: a, back: b }, t, back: b, returning: t >= b, snap: t >= b ? 2 : 1, clean: 1, bloom: 0,
    swap: step(0, 0.3, t) * (1 - step(end - 0.4, end - 0.02, t)), share: calm ? 0.24 : 0.5, thin: calm ? 0.55 : 0 }; // reduced flash: fewer, fainter crows
}

// The crow, built from triangles: x = along the wing, y = forward, z = up, w = 1 on the wings.
function crow() {
  const v = [], tri = (...p) => p.forEach(q => v.push(q[0], q[1], q[2] || 0, q[3] || 0)), quadr = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const rings = [[-0.45, 0.03, 0], [-0.22, 0.09, 0], [0.08, 0.12, -0.01], [0.28, 0.085, 0.01], [0.40, 0.078, 0.03], [0.49, 0.042, 0.02], [0.53, 0.026, 0.01], [0.70, 0.002, -0.02]], at = ([y, r, z], i) => [Math.cos(i / 6 * 6.2832) * r, y, z + Math.sin(i / 6 * 6.2832) * r];
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < 6; i++) quadr(at(rings[k], i), at(rings[k], i + 1), at(rings[k + 1], i + 1), at(rings[k + 1], i));
  for (let i = -2; i <= 2; i++) quadr([i * 0.012, -0.34], [i * 0.075 - 0.045, -0.76 + Math.abs(i) * 0.035], [i * 0.080, -0.81 + Math.abs(i) * 0.035], [i * 0.075 + 0.045, -0.76 + Math.abs(i) * 0.035]);
  for (const s of [-1, 1]) {
    const w = (x, y) => [s * x, y, 0, 1];
    quadr(w(0.05, 0.24), w(0.30, 0.33), w(0.30, -0.10), w(0.05, -0.16)); quadr(w(0.30, 0.33), w(0.50, 0.36), w(0.50, -0.06), w(0.30, -0.10)); quadr(w(0.50, 0.36), w(0.70, 0.27), w(0.66, 0.02), w(0.50, -0.06));
    for (let i = 0; i < 7; i++) { const x = 0.09 + i * 0.068; tri(w(x - 0.05, -0.05), w(x + 0.06, -0.04), w(x + 0.02, -0.215 + i * 0.008)); } // ragged back edge
    for (let i = 0; i < 6; i++) { const a = 0.02 - i * 0.17, L = [0.33, 0.37, 0.36, 0.32, 0.27, 0.22][i], bx = 0.67 - i * 0.012, by = 0.24 - i * 0.046, dx = Math.cos(a), dy = Math.sin(a), n = 0.036; // fingers at the tip
      quadr(w(bx, by), w(bx + dx * L * 0.72 - dy * n, by + dy * L * 0.72 + dx * n), w(bx + dx * L, by + dy * L), w(bx + dx * L * 0.72 + dy * n, by + dy * L * 0.72 - dx * n)); }
  }
  return new Float32Array(v);
}

// One patch of you is one crow. Both shaders use the same clock for a place, so it is gone exactly when its crow takes off.
const N = 22, CLOCK = NOISE + `
const float N=${N}.; uniform float uAspect,uT,uBack,uRet; uniform vec2 uHand;
float far(vec2 p){return min(length(p-uHand)/1.2,1.);}
float leave(vec2 p){return .38+.85*far(p)+.40*(fbm(p*7.)-.5);}
float land(vec2 p){return uBack+1.55+.75*far(p)+.55*(fbm(p*7.)-.5);}`;

const ROOM_FS = CLOCK + `
in vec2 vUv; out vec4 o; uniform sampler2D uCam,uMask,uRoom; uniform float uFull,uSwap; vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
void main(){ vec2 p=vUv*vec2(uAspect,1.); vec3 cam=lin(texture(uCam,vUv).rgb),room=texture(uRoom,vUv).rgb; float m=texture(uMask,vUv).r,wide=smoothstep(.01,.10,max(textureLod(uMask,vUv,4.).r,textureLod(uMask,vUv,5.5).r));
  float n=(fbm(p*26.)-.5)*.16,gone,black; if(uRet<.5){float L=leave(p)+n;gone=smoothstep(L-.02,L+.03,uT);black=smoothstep(L-.50,L-.16,uT);}else{float L=land(p)+n;gone=1.-smoothstep(L-.03,L+.02,uT);black=1.-smoothstep(L+.14,L+.46,uT);}
  vec3 bg=mix(cam,room,mix(wide*gone,uSwap,uFull)); o=vec4(mix(bg,mix(cam,vec3(.004,.004,.007),black),m*(1.-gone)*max(uFull,black)),1.); }`;

const CROW_VS = CLOCK + `
layout(location=0) in vec4 aPos; uniform float uCols,uShare; uniform vec2 uMid; uniform sampler2D uSnapMask; out vec3 vPos; out float vFar;
vec3 path(float a,vec2 home,vec4 h,float big){ vec2 d=normalize(normalize(home-uMid+vec2(h.x-.5,h.y-.4)*.12)+vec2((h.x-.5)*1.7,.30+.8*h.y)); float s=(.12*a+.46*a*a)*mix(.45,1.35,h.z);
  return vec3(home+d*s+.05*min(a,1.)*vec2(sin(a*2.7+h.z*6.3),cos(a*2.2+h.w*6.3)),mix(clamp((h.w-.55)*a*.75,-.9,.35),min(a*.75,.84),big)); }
void main(){
  float id=float(gl_InstanceID); vec2 c=vec2(mod(id,uCols),floor(id/uCols)),j=vec2(h21(c+5.),h21(c+9.)),home=(c+j)/N,uv=home/vec2(uAspect,1.); vec4 h=vec4(h21(c),h21(c+17.),h21(c+31.),h21(c+47.)); float big=step(.965,h21(c+71.));
  float a=uRet<.5?uT-leave(home)+.12:(land(home)+.12-uT)*1.25,dir=uRet<.5?1.:-1.; gl_Position=vec4(3.,3.,0.,1.); vPos=vec3(0.); vFar=0.;
  if(a<=0.||a>2.6||h21(c+61.)>uShare||textureLod(uSnapMask,uv,3.).r<.4)return;
  float ph=uT*(17.+7.*h.x)+h.y*6.3,a1=.22+.85*sin(ph),a2=a1*.55+.55*sin(ph-1.15); vec3 v=aPos.xyz;
  if(aPos.w>.5){float s=max(abs(v.x)-.05,0.),l=min(s,.45),r=s-l;v=vec3(sign(v.x)*(.05+cos(a1)*l+cos(a2)*r),v.y,sin(a1)*l+sin(a2)*r+.03);}
  vec3 p=path(a,home,h,big),d=normalize((path(a+.03,home,h,big)-path(max(a-.03,0.),home,h,big))*dir+vec3(0.,1e-4,0.)); vec3 up=normalize(vec3((h.x-.5)*.9,.72,.70)),s=normalize(cross(d,up)),u=cross(s,d);
  p+=mat3(s,d,u)*v*(.060+.040*h.x)*smoothstep(-.05,.22,a); vPos=p; vFar=clamp(-p.z,0.,1.); float w=1.-p.z; w=max(w,.08); vec2 q=vec2(p.x-uAspect*.5,p.y-.5)*2.; gl_Position=vec4(q.x/uAspect,q.y,-p.z*.9*w,w);
}`;
const CROW_FS = `in vec3 vPos; in float vFar; out vec4 o; uniform sampler2D uRoom; uniform vec2 uRes; uniform float uThin;
void main(){ vec3 n=normalize(cross(dFdx(vPos),dFdy(vPos))); n*=sign(n.z+1e-5); float k=max(dot(n,normalize(vec3(-.4,.8,.45))),0.); vec3 c=vec3(.002,.002,.003)+vec3(.008,.010,.016)*k*k; o=vec4(mix(c,texture(uRoom,gl_FragCoord.xy/uRes).rgb,max(uThin,.22*vFar)),1.); }`;
const COPY = `in vec2 vUv; out vec4 o; uniform sampler2D uTex; void main(){o=texture(uTex,vUv);}`;

export function create(gl) {
  const room = program(gl, QUAD_VS, ROOM_FS, 'crow room'), bird = program(gl, CROW_VS, CROW_FS, 'crows'), copy = program(gl, QUAD_VS, COPY, 'crow copy'), mesh = crow(), vao = gl.createVertexArray(), old = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(old);
  let snapMask, ms, taken = 0, body = null;
  return {
    trigger() { taken = 0; },
    render({ w, h, aspect, tl, hand, video, mask, room: empty, full, body: now, out }) {
      if (!ms) { snapMask = target(gl, w / 2, h / 2, { hdr: false, mips: true }); ms = smooth(gl, out); }
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      if (taken !== tl.snap) { taken = tl.snap; body = now; bind(gl, snapMask); use(gl, copy, { uTex: mask }); quad(gl); mipmap(gl, snapMask); } // where you are when they leave, and when they return
      const cols = Math.ceil(aspect * N), u = { uAspect: aspect, uT: tl.t, uBack: tl.back, uRet: tl.returning ? 1 : 0, uHand: [hand.x * aspect, 1 - hand.y], uCols: cols, uShare: tl.share, uThin: tl.thin, uMid: body ? [(body.x0 + body.x1) / 2 * aspect, 1 - (body.y0 + body.y1) / 2] : [aspect / 2, 0.4] };
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fbo); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); use(gl, room, { ...u, uCam: video, uMask: mask, uRoom: empty, uFull: full ? 1 : 0, uSwap: tl.swap }); quad(gl);
      gl.bindVertexArray(vao); gl.enable(gl.DEPTH_TEST); use(gl, bird, { ...u, uSnapMask: snapMask, uRoom: empty, uRes: [w, h] }); gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 4, cols * N); gl.disable(gl.DEPTH_TEST); resolve(gl, ms, out);
    },
  };
}

// Sound: many heavy wings, a rush of air, and hoarse caws (a rough buzz through two throat resonances).
export function sound(ctx, out, tl) {
  const t0 = ctx.currentTime + 0.02, bus = ctx.createGain(), nodes = [], len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; bus.gain.value = 0.8; bus.connect(out);
  const side = p => { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(bus); return n; };
  const hiss = (type, f, q, a, z, to) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(to); s.start(t0 + a, Math.random()); s.stop(t0 + z + 0.1); nodes.push(s); return { g, b }; };
  const wings = (a, z, rise) => {
    for (let i = 0; i < 18; i++) { const from = a + Math.random() * (z - a) * 0.5, to = Math.min(z, from + 0.8 + Math.random() * 0.9), rate = 4.5 + Math.random() * 2.5, { g } = hiss('bandpass', 260 + Math.random() * 900, 1.1, from, to, side(Math.random() * 1.6 - 0.8));
      for (let t = from; t < to; t += 1 / rate) { const k = (t - from) / (to - from), v = 0.8 * (rise ? k : 1 - k) + 0.02; g.gain.setValueAtTime(0.0001, t0 + t); g.gain.linearRampToValueAtTime(v, t0 + t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 0.13); } }
    const { g, b } = hiss('lowpass', 500, 0.5, a, z, bus); g.gain.setValueAtTime(0.0001, t0 + a); g.gain.exponentialRampToValueAtTime(0.5, t0 + a + (z - a) * (rise ? 0.7 : 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + z); b.frequency.setValueAtTime(rise ? 1600 : 400, t0 + a); b.frequency.exponentialRampToValueAtTime(rise ? 400 : 1600, t0 + z);
  };
  const caw = (at, loud) => { const L = 0.24 + Math.random() * 0.12, f = 470 + Math.random() * 160, o = ctx.createOscillator(), r = ctx.createOscillator(), rg = ctx.createGain(), g = ctx.createGain(), p = side(Math.random() * 1.4 - 0.7); o.type = 'sawtooth'; r.type = 'square'; r.frequency.value = 62 + Math.random() * 25; rg.gain.value = 150; r.connect(rg); rg.connect(o.frequency);
    o.frequency.setValueAtTime(f * 0.85, t0 + at); o.frequency.linearRampToValueAtTime(f, t0 + at + 0.06); o.frequency.linearRampToValueAtTime(f * 0.7, t0 + at + L); g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(loud, t0 + at + 0.03); g.gain.setValueAtTime(loud, t0 + at + L * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + L);
    for (const [c, q] of [[1250, 3], [2100, 4]]) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = c; b.Q.value = q; o.connect(b); b.connect(g); } g.connect(p); for (const n of [o, r]) { n.start(t0 + at); n.stop(t0 + at + L + 0.05); nodes.push(n); } };
  wings(0.15, tl.marks.away, false); wings(tl.marks.back, tl.end - 0.7, true); for (const [t, v] of [[0.35, 0.5], [0.72, 0.55], [0.95, 0.35], [1.5, 0.3], [2.0, 0.16], [2.4, 0.09]]) caw(t, v); for (const [t, v] of [[0.3, 0.1], [0.8, 0.22], [1.3, 0.4], [1.65, 0.45]]) caw(tl.marks.back + t, v);
  return { stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.06); for (const n of nodes) { try { n.stop(ctx.currentTime + 0.3); } catch { /* already ended */ } } } };
}
