// Be Right Back: a burst of smoke, and a cardboard box with a note sits where you were. Another burst, and you are back.
// An original effect: the box is drawn below, the smoke and sound are computed. `room` is the picture of the room without you (see compositor.js).
//   puff   smoke bursts out and hides you; you are swapped inside it
//   away   the box sits there and fidgets, for the duration setting
//   poof   smoke again, and the box is you
import { program, use, quad, texture, QUAD_VS } from '../gl.js';
import { NOISE } from './noise.js';

export const id = 'be-right-back';
export const label = 'Be Right Back';
export const about = 'A burst of smoke, and there is only a cardboard box where you were.';
export const sign = 'thumb-pinky';
export const needsRoom = true;
export const phases = { puff: 1.2, poof: 1.9 }; // "away" lasts for the duration setting
const SWAP = 0.40, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export function timeline(t, { hold = 8 } = {}) {
  const a = phases.puff, b = a + hold, end = b + phases.poof, x = t - SWAP, gone = step(SWAP - 0.04, SWAP + 0.04, t) * (1 - step(b + SWAP - 0.04, b + SWAP + 0.04, t));
  const land = x > 0 ? Math.exp(-x * 5.5) * Math.cos(x * 17) : 0, u = (t - a) % 3.4, fidget = t > a && t < b - 0.2 ? Math.exp(-Math.pow((u - 1.7) * 3.2, 2)) : 0; // now and then something moves inside
  return { phase: t < a ? 'puff' : t < b ? 'away' : t < end ? 'poof' : 'done', end, marks: { swap: SWAP, back: b, swap2: b + SWAP }, snap: t >= b ? 2 : 1, clean: 1, bloom: 0.4 * step(0, 0.3, t) * (1 - step(end - 0.4, end, t)),
    gone, smoke: t < b ? t : t - b, seed: t < b ? 1 : 5, squash: -0.20 * land + 0.035 * fidget * Math.sin(u * 30), tilt: 0.035 * fidget * Math.sin(u * 23), hop: 0.018 * fidget * Math.abs(Math.sin(u * 15)) };
}

// The box, drawn once on a canvas: front, side, open flaps, tape and a note.
function drawBox() {
  const S = 768, c = new OffscreenCanvas(S, S), g = c.getContext('2d'); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = fill; g.fill(); }, grad = (x0, y0, x1, y1, a, b) => { const k = g.createLinearGradient(x0, y0, x1, y1); k.addColorStop(0, a); k.addColorStop(1, b); return k; };
  poly([[96, 250], [250, 172], [690, 188], [548, 268]], '#4a3018'); // inside
  poly([[250, 172], [690, 188], [716, 92], [286, 70]], grad(0, 70, 0, 190, '#b98a56', '#8f6638')); // back flap
  poly([[96, 250], [250, 172], [128, 96], [6, 196]], grad(10, 100, 240, 240, '#c99a63', '#a87a46')); // left flap
  poly([[96, 250], [548, 268], [548, 744], [110, 712]], grad(96, 250, 548, 744, '#d2a56d', '#b98850')); // front
  poly([[548, 268], [690, 188], [682, 640], [548, 744]], grad(548, 0, 690, 0, '#94693a', '#7c562d')); // side
  poly([[548, 268], [690, 188], [762, 262], [628, 352]], grad(560, 200, 740, 340, '#c08f59', '#a37541')); // right flap
  poly([[96, 250], [548, 268], [530, 366], [70, 342]], grad(0, 250, 0, 366, '#dcb27b', '#c4935a')); // front flap
  g.fillStyle = 'rgba(70,42,16,.28)'; g.beginPath(); g.moveTo(72, 344); g.lineTo(530, 368); g.lineTo(546, 384); g.lineTo(100, 360); g.fill(); // its shadow
  g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 5200; i++) { g.fillStyle = rnd() > 0.5 ? 'rgba(255,232,196,.10)' : 'rgba(74,44,16,.10)'; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 16, 1 + rnd() * 1.5); } g.restore();
  poly([[290, 370], [350, 373], [352, 726], [294, 722]], 'rgba(236,214,176,.42)'); // tape
  g.save(); g.translate(218, 540); g.rotate(-0.07); g.fillStyle = 'rgba(60,34,10,.30)'; g.fillRect(-104, -92, 222, 206); g.fillStyle = grad(0, -100, 0, 110, '#ffd9e4', '#f7b9cb'); g.fillRect(-112, -102, 222, 206);
  g.strokeStyle = '#2b2350'; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D('M-84-50V34M-84 2c10-26 48-22 48 8s-38 34-48 10M-14 34V-14M-14 4c4-16 18-22 32-18M44-50V34M44 2c10-26 48-22 48 8s-38 34-48 10')); g.lineWidth = 7; g.stroke(new Path2D('M-70 70C-30 58 20 80 74 64')); g.restore();
  return c;
}

const FS = NOISE + `
in vec2 vUv; out vec4 o; uniform sampler2D uCam,uMask,uRoom,uBox; uniform float uAspect,uTime,uGone,uSmoke,uSeed,uSquash,uTilt; uniform vec4 uBody,uPlace; // body: centre, half size; box: bottom centre, size, shown
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
void main(){ vec2 A=vec2(uAspect,1.),p=vUv*A; vec3 cam=lin(texture(uCam,vUv).rgb),room=texture(uRoom,vUv).rgb; float wide=smoothstep(.01,.10,max(textureLod(uMask,vUv,4.).r,textureLod(uMask,vUv,5.5).r)); vec3 c=mix(cam,room,wide*uGone);
  if(uGone>0.){ // light in the room, so the box belongs there
    vec3 amb=textureLod(uCam,vec2(.5),9.).rgb; amb=lin(amb); float L=dot(amb,vec3(.3,.6,.1)); vec3 tone=mix(vec3(1.),amb/max(L,1e-3),.35)*clamp(.55+L*1.5,.5,1.25);
    vec2 q=p-uPlace.xy; float cs=cos(uTilt),sn=sin(uTilt); q=mat2(cs,sn,-sn,cs)*q; q/=uPlace.z*vec2(1.-uSquash*.6,1.+uSquash); float sh=exp(-dot(q*vec2(2.1,5.5)-vec2(.12,.05),q*vec2(2.1,5.5)-vec2(.12,.05))); c*=1.-.55*sh*uGone;
    vec2 b=vec2(q.x+.5,q.y+.035); if(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.){vec4 t=texture(uBox,vec2(b.x,1.-b.y));c=mix(c,lin(t.rgb/max(t.a,1e-3))*tone,t.a*uGone);} }
  // smoke: round puffs that rush out, slow down, then get eaten away by noise
  if(uSmoke<1.9){ float out1=1.-exp(-uSmoke*8.5),thin=smoothstep(.45,1.75,uSmoke),sum=1e-4,light=0.,deep=0.; vec2 grow=uBody.zw*(.20+.80*out1)*(1.+.22*thin); float n1=fbm(p*5.+uSeed*3.+vec2(0.,-uTime*.25)),n2=fbm(p*13.+uSeed+vec2(uTime*.2,-uTime*.4));
    for(int j=0;j<5;j++)for(int i=0;i<5;i++){ vec2 g=vec2(i,j),r=h22(g+uSeed*9.); vec2 at=uBody.xy+((g+.5+(r-.5)*.8)/2.5-1.)*grow+vec2(0.,thin*(.05+.10*r.x)); float R=(max(grow.x,grow.y)*.34+.05)*(.75+.6*r.y)*out1; vec2 d=(p-at)/max(R,1e-3); float k=1.-length(d)+(n1-.5)*.75+(n2-.5)*.30;
      float wt=exp(7.*k)*(.6+.8*r.x); sum+=wt; light+=wt*dot(normalize(vec3(d+(vec2(n2,n1)-.5)*1.1,.7)),normalize(vec3(-.5,.75,.6))); deep+=wt*r.y; }
    light/=sum; deep/=sum; float dens=log(sum)/7.; float a=smoothstep(.0,.16,dens-thin*1.25)*(1.-smoothstep(1.55,1.9,uSmoke)); vec3 s=mix(vec3(.30,.40,.44),vec3(.80,.79,.75),clamp(light*.85+.08+(n2-.5)*.7+(n1-.5)*.6+(deep-.5)*.35,0.,1.)); c=mix(c,s,a*mix(1.,.8,thin)); }
  o=vec4(c,1.); }`;

export function create(gl) {
  const p = program(gl, QUAD_VS, FS, 'be-right-back'), box = texture(gl, 768, 768, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, drawBox()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
  let taken = 0, smoke, place;
  return {
    trigger() { taken = 0; },
    render({ aspect, time, tl, hand, video, mask, room, body, out }) {
      if (taken !== tl.snap) {
        const b = body || { x0: 0.28, x1: 0.72, y0: 0.2, y1: 1 }, cx = (b.x0 + b.x1) / 2 * aspect, cy = 1 - (b.y0 + b.y1) / 2, hx = (b.x1 - b.x0) / 2 * aspect, hy = (b.y1 - b.y0) / 2;
        smoke = [cx, cy, hx * 1.12 + 0.06, hy * 1.10 + 0.06]; if (!taken || !place) place = [cx, Math.max(1 - b.y1 - 0.03, -0.03), clamp(Math.min(hy * 1.45, hx * 2.2), 0.42, 0.85)]; taken = tl.snap;
      }
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo); gl.viewport(0, 0, out.w, out.h);
      use(gl, p, { uCam: video, uMask: mask, uRoom: room, uBox: box, uAspect: aspect, uTime: time % 1000, uGone: tl.gone, uSmoke: tl.smoke, uSeed: tl.seed, uSquash: tl.squash, uTilt: tl.tilt, uBody: smoke, uPlace: [place[0], place[1] + tl.hop, place[2], 1] }); quad(gl);
    },
  };
}

// Sound: a soft cork pop with a cloud of air, the thud of a box, a rustle when it fidgets, and a second pop.
export function sound(ctx, out, tl) {
  const t0 = ctx.currentTime + 0.02, bus = ctx.createGain(), nodes = [], len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; bus.gain.value = 0.6; bus.connect(out);
  const env = (a, peak, up, down) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0 + a); g.gain.exponentialRampToValueAtTime(peak, t0 + a + up); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + up + down); g.connect(bus); return g; };
  const tone = (type, f0, f1, a, z, g) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0 + a); o.frequency.exponentialRampToValueAtTime(f1, t0 + a + z); o.connect(g); o.start(t0 + a); o.stop(t0 + a + z + 0.1); nodes.push(o); };
  const air = (type, f0, f1, a, z, g) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = buf; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t0 + a); f.frequency.exponentialRampToValueAtTime(f1, t0 + a + z); s.connect(f); f.connect(g); s.start(t0 + a, Math.random()); s.stop(t0 + a + z + 0.1); nodes.push(s); };
  const pop = a => { tone('sine', 260, 90, a, 0.16, env(a, 0.8, 0.006, 0.16)); air('lowpass', 5200, 260, a, 1.2, env(a, 0.9, 0.02, 1.2)); air('highpass', 2500, 5000, a, 0.12, env(a, 0.25, 0.004, 0.12)); };
  pop(0); tone('sine', 120, 52, tl.marks.swap + 0.08, 0.22, env(tl.marks.swap + 0.08, 0.9, 0.006, 0.22)); air('bandpass', 700, 240, tl.marks.swap + 0.08, 0.14, env(tl.marks.swap + 0.08, 0.6, 0.004, 0.14));
  for (let a = phases.puff + 1.35; a < tl.marks.back - 0.4; a += 3.4) for (let i = 0; i < 5; i++) air('bandpass', 1500 + 500 * Math.random(), 700, a + i * 0.13, 0.07, env(a + i * 0.13, 0.30, 0.008, 0.07)); pop(tl.marks.back);
  return { stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.06); for (const n of nodes) { try { n.stop(ctx.currentTime + 0.3); } catch { /* already ended */ } } } };
}
