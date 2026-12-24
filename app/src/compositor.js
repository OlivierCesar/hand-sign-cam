import { program, use, texture, target, bind, quad, mipmap, QUAD_VS } from './gl.js';
import { PERSON, GLOW } from './awaken.js';

const COPY = `in vec2 vUv; out vec4 o; uniform sampler2D uTex; void main(){ o=vec4(texture(uTex,vUv).rgb,1.); }`;
// Camera frame to output frame: crop to fill, optional mirror, flip to y-up.
const MAP = `vec2 cam(vec2 v,vec2 crop,float mirror){ vec2 u=vec2(mirror>.5?1.-v.x:v.x,1.-v.y); return (u-.5)*crop+.5; }`;
const FIT = MAP + `in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uCrop; uniform float uMirror; void main(){ o=vec4(texture(uTex,cam(vUv,uCrop,uMirror)).rgb,1.); }`;
// Mask smoothing in time: steady where the person is still, quick where they move.
const TEMPORAL = MAP + `in vec2 vUv; out vec4 o; uniform sampler2D uNew,uOld; uniform vec2 uCrop; uniform float uMirror,uReset;
void main(){ vec2 a=texture(uNew,cam(vUv,uCrop,uMirror)).rg,b=texture(uOld,vUv).rg; vec2 k=max(vec2(uReset),mix(vec2(.35),vec2(1.),smoothstep(.08,.4,abs(a-b)))); o=vec4(mix(b,a,k),0.,1.); } // r person, g hair`;
// Guided filter (He, Sun and Tang) with a brightness + warm/cool guide: solved on a small grid, applied to the
// full-size frame, so the mask edge follows hair and fingers instead of the model's 256-pixel blocks.
const GUIDE = `vec2 guide(vec3 c){ return vec2(dot(c,vec3(.299,.587,.114)),(c.r-c.b)*.7); }`;
const STATS = GUIDE + `in vec2 vUv; layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D uVideo,uMask;
void main(){ vec2 I=guide(textureLod(uVideo,vUv,2.).rgb); float p=texture(uMask,vUv).r; a=vec4(I,p,I.x*I.y); b=vec4(I*p,I*I); }`;
const BLUR = `in vec2 vUv; layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D uA,uB; uniform vec2 uStep;
void main(){ a=vec4(0.);b=vec4(0.); float w=0.; for(int i=-4;i<=4;i++){ float g=exp(-float(i*i)/9.); vec2 u=vUv+uStep*float(i); a+=g*texture(uA,u); b+=g*texture(uB,u); w+=g; } a/=w; b/=w; }`;
const SOLVE = `in vec2 vUv; layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D uA,uB;
void main(){ vec4 s=texture(uA,vUv),t=texture(uB,vUv); vec2 I=s.xy,cov=t.xy-I*s.z,v=t.zw-I*I+.0008; float c=s.w-I.x*I.y,d=max(v.x*v.y-c*c,1e-7);
 vec2 k=clamp(vec2(v.y*cov.x-c*cov.y,v.x*cov.y-c*cov.x)/d,-8.,8.); a=vec4(k,s.z-dot(k,I),1.); b=vec4(0.); }`;
const APPLY = GUIDE + `in vec2 vUv; out vec4 o; uniform sampler2D uAB,uVideo,uMask;
void main(){ vec3 ab=texture(uAB,vUv).xyz; float soft=texture(uMask,vUv).r,g=clamp(dot(ab.xy,guide(texture(uVideo,vUv).rgb))+ab.z,0.,1.);
 float lo=smoothstep(.02,.25,soft),hi=smoothstep(.75,.97,soft); g=mix(g*lo,1.,hi); o=vec4(smoothstep(.12,.86,g)); }`;
// Clean plate: the room without the person, filled in from its blurred surroundings.
const PLATE1 = `in vec2 vUv; out vec4 o; uniform sampler2D uVideo,uMask; void main(){ float k=1.-smoothstep(.02,.3,textureLod(uMask,vUv,3.5).r); o=vec4(pow(texture(uVideo,vUv).rgb,vec3(2.2))*k,k); }`;
const PLATE2 = `in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; void main(){ vec4 a=texture(uTex,vUv); vec3 f=vec3(0.); float w=0.; for(int i=3;i<9;i++){ vec4 s=vec4(0.); float r=exp2(float(i))*.6; for(int j=0;j<8;j++){ float a=float(j)*.785+.3; s+=textureLod(uTex,vUv+vec2(cos(a),sin(a))*r*uPx,float(i))/8.; } float k=s.a*pow(.12,float(i-3)); f+=s.rgb/max(s.a,1e-3)*k; w+=k; } o=vec4(mix(f/max(w,1e-6),a.rgb/max(a.a,1e-3),a.a),1.); }`;
// Memory of the room: pixels seen without a person in front of them (the model gives empty background about .1 to .3, not 0). r g b as on screen, a = 1 once seen.
const LEARN = `in vec2 vUv; out vec4 o; uniform sampler2D uOld,uVideo,uSoft; uniform float uAspect; void main(){ vec4 a=texture(uOld,vUv); vec3 c=texture(uVideo,vUv).rgb; float m=texture(uSoft,vUv).r; for(int i=0;i<16;i++){ float t=float(i)*.7854,r=i<8?.022:.045; m=max(m,texture(uSoft,vUv+vec2(cos(t)/uAspect,sin(t))*r).r); }
 o=m<.4?vec4(mix(a.rgb,c,a.a>.5?.2:1.),1.):a; }`;
const EMPTY = `in vec2 vUv; out vec4 o; uniform sampler2D uMem,uFill; void main(){ vec4 a=texture(uMem,vUv); o=vec4(mix(texture(uFill,vUv).rgb,pow(a.rgb,vec3(2.2)),a.a),1.); }`;
const DOWN = `in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst; void main(){ vec3 s=vec3(0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec3 c=texture(uTex,vUv+uPx*vec2(i,j)*1.3).rgb; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c=min(c*smoothstep(.75,1.5,l),vec3(6.)); } s+=c*(i==0?2.:1.)*(j==0?2.:1.); } o=vec4(s/16.,1.); }`;
const UP = `in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; void main(){ vec3 s=vec3(0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++) s+=texture(uTex,vUv+uPx*vec2(i,j)).rgb*(i==0?2.:1.)*(j==0?2.:1.); o=vec4(s/16.,1.); }`;
// Below .75 the colours pass through untouched, so the start and end match the plain camera.
const FINAL = `in vec2 vUv; out vec4 o; uniform sampler2D uTex,uBloom; uniform float uAmt,uT,uGrain,uClean; float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){ vec3 c=texture(uTex,vUv).rgb+texture(uBloom,vUv).rgb*uAmt; vec3 x=max(c-.75,0.); c=mix(min(c,vec3(.75))+.25*(1.-exp(-x/.45)),min(c,1.),uClean); c=pow(max(c,0.),vec3(1./2.2)); c+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*uGrain; o=vec4(c,1.); }`;

const SMALL = [256, 144];

export class Compositor {
  constructor(canvas, w, h) {
    this.canvas = canvas; this.w = canvas.width = w; this.h = canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw new Error('This browser has no WebGL2.');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot draw to HDR textures.');
    const mk = (fs, n) => program(gl, QUAD_VS, fs, n);
    this.p = { copy: mk(COPY, 'copy'), fit: mk(FIT, 'fit'), temporal: mk(TEMPORAL, 'temporal'), stats: mk(STATS, 'stats'), blur: mk(BLUR, 'blur'), solve: mk(SOLVE, 'solve'), apply: mk(APPLY, 'apply'), plate1: mk(PLATE1, 'plate1'), plate2: mk(PLATE2, 'plate2'), learn: mk(LEARN, 'learn'), empty: mk(EMPTY, 'empty'), down: mk(DOWN, 'down'), up: mk(UP, 'up'), final: mk(FINAL, 'final'), person: mk(PERSON, 'person'), glow: mk(GLOW, 'glow') };
    this.vao = gl.createVertexArray();
    const pair = () => {
      const t = [target(gl, ...SMALL), target(gl, ...SMALL)], fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x.tex, 0));
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); return { t, fbo, w: SMALL[0], h: SMALL[1] };
    };
    this.t = {
      video: target(gl, w, h, { hdr: false, mips: true }), mask: target(gl, w, h, { hdr: false, mips: true }), scene: target(gl, w, h),
      plate: target(gl, w / 2, h / 2, { mips: true }), room: target(gl, w / 2, h / 2), empty: target(gl, w, h), mem0: target(gl, w, h, { hdr: false }), mem1: target(gl, w, h, { hdr: false }), photo: target(gl, w, h, { hdr: false }), film: target(gl, w, h, { hdr: false }), video2: target(gl, w, h, { hdr: false, mips: true }), mask2: target(gl, w, h, { hdr: false, mips: true }), m0: target(gl, 256, 256), m1: target(gl, 256, 256), s0: pair(), s1: pair(),
    };
    this.both = { fbo: gl.createFramebuffer(), w, h }; gl.bindFramebuffer(gl.FRAMEBUFFER, this.both.fbo);
    [this.t.video2, this.t.mask2].forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x.tex, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    this.bloom = []; for (let i = 1, bw = w / 2, bh = h / 2; i <= 6; i++, bw /= 2, bh /= 2) this.bloom.push(target(gl, bw, bh));
    this.cam = null; this.maskTex = null; this.fresh = true; this.crop = [1, 1];
  }
  begin() { const gl = this.gl; gl.bindVertexArray(this.vao); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); }
  pass(dst, prog, u) { const gl = this.gl; bind(gl, dst, this.w, this.h); use(gl, prog, u); quad(gl); }
  upload(src, sw, sh) {
    const gl = this.gl;
    if (!this.cam || this.cam.w !== sw || this.cam.h !== sh) { if (this.cam) gl.deleteTexture(this.cam.tex); this.cam = texture(gl, sw, sh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); }
    gl.bindTexture(gl.TEXTURE_2D, this.cam.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const a = sw / sh, b = this.w / this.h; this.crop = a > b ? [b / a, 1] : [1, a / b];
  }
  // Maps a point in the camera image (0..1, y down) to the output image (0..1, y down).
  toOutput(p, mirror) { const x = (p.x - 0.5) / this.crop[0] + 0.5; return { x: mirror ? 1 - x : x, y: (p.y - 0.5) / this.crop[1] + 0.5 }; }
  resetMask() { this.fresh = true; }
  setMask(m, mirror) {
    const gl = this.gl, T = this.t;
    if (!this.maskTex || this.maskTex.w !== m.w || this.maskTex.h !== m.h) this.maskTex = texture(gl, m.w, m.h, gl.RG8, gl.RG, gl.UNSIGNED_BYTE);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.w, m.h, gl.RG, gl.UNSIGNED_BYTE, m.data);
    this.begin(); this.pass(T.m1, this.p.temporal, { uNew: this.maskTex, uOld: T.m0, uCrop: this.crop, uMirror: mirror ? 1 : 0, uReset: this.fresh ? 1 : 0 });
    [T.m0, T.m1] = [T.m1, T.m0]; this.fresh = false;
    // where the person is, in the output picture (0..1, y down)
    let x0 = 1, x1 = 0, y0 = 1, y1 = 0; for (let y = 0; y < m.h; y += 4) for (let x = 0; x < m.w; x += 4) if (m.data[(y * m.w + x) * 2] > 150) { const p = this.toOutput({ x: x / m.w, y: y / m.h }, mirror); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const c = v => Math.max(0, Math.min(1, v)); this.body = x1 - x0 > 0.03 ? { x0: c(x0), x1: c(x1), y0: c(y0), y1: c(y1) } : null;
  }
  // A photo of the room with nobody in it. While it exists, vanish effects switch the whole picture to it.
  save() { this.begin(); this.pass(this.t.photo, this.p.copy, { uTex: this.t.video }); this.saved = true; }
  // One frame of the room video, fitted like the camera. While it plays it stands in for the photo. null: no video.
  setFilm(f, mirror) {
    this.filmOn = !!f; if (!f) return; const gl = this.gl;
    if (!this.filmTex || this.filmTex.w !== f.w || this.filmTex.h !== f.h) { if (this.filmTex) gl.deleteTexture(this.filmTex.tex); this.filmTex = texture(gl, f.w, f.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); }
    gl.bindTexture(gl.TEXTURE_2D, this.filmTex.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, f.src);
    const a = f.w / f.h, b = this.w / this.h; this.begin(); this.pass(this.t.film, this.p.fit, { uTex: this.filmTex, uCrop: a > b ? [b / a, 1] : [1, a / b], uMirror: mirror ? 1 : 0 });
  }
  // Learn the room from the current picture, around the person.
  learn() { this.begin(); const T = this.t; this.pass(T.mem1, this.p.learn, { uOld: T.mem0, uVideo: T.video, uSoft: T.m0, uAspect: this.w / this.h }); [T.mem0, T.mem1] = [T.mem1, T.mem0]; }
  forget() { const gl = this.gl; this.saved = false; for (const t of [this.t.mem0, this.t.mem1]) { bind(gl, t); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }
  drawVideo(mirror) { this.begin(); const view = `${mirror ? 1 : 0} ${this.cam.w} ${this.cam.h}`; if (view !== this.view) { this.view = view; this.forget(); } this.pass(this.t.video, this.p.fit, { uTex: this.cam, uCrop: this.crop, uMirror: mirror ? 1 : 0 }); }
  plain() { this.begin(); this.pass(null, this.p.copy, { uTex: this.t.video }); }
  refine(room) {
    const gl = this.gl, T = this.t, P = this.p; this.begin(); mipmap(gl, T.video);
    this.pass(T.s0, P.stats, { uVideo: T.video, uMask: T.m0 });
    const blur = () => { for (const s of [[1 / SMALL[0], 0], [0, 1 / SMALL[1]]]) { this.pass(T.s1, P.blur, { uA: T.s0.t[0], uB: T.s0.t[1], uStep: s }); [T.s0, T.s1] = [T.s1, T.s0]; } };
    blur(); this.pass(T.s1, P.solve, { uA: T.s0.t[0], uB: T.s0.t[1] }); [T.s0, T.s1] = [T.s1, T.s0]; blur();
    this.pass(T.mask, P.apply, { uAB: T.s0.t[0], uVideo: T.video, uMask: T.m0 }); mipmap(gl, T.mask);
    this.pass(T.plate, P.plate1, { uVideo: T.video, uMask: T.mask }); mipmap(gl, T.plate);
    if (room) { this.pass(T.room, P.plate2, { uTex: T.plate, uPx: [1 / T.plate.w, 1 / T.plate.h] }); this.pass(T.empty, P.empty, { uMem: this.filmOn ? T.film : this.saved ? T.photo : T.mem0, uFill: T.room }); }
  }
  // face: { v: numbers from readFace, sure: 0..1 } or null. tl.awake: 0..1, how far the person has changed; tl.eyes: light from the eyes.
  effect(fx, { tl, t, time, hand, quality, intensity, face }) {
    const gl = this.gl, T = this.t, P = this.p, k = tl.awake || 0; this.refine(tl.snap); let video = T.video, mask = T.mask;
    const v = face?.v || new Array(20).fill(0), who = { uAspect: this.w / this.h, uTime: time % 1000, uL: v.slice(0, 4), uLb: v.slice(4, 8), uR: v.slice(8, 12), uRb: v.slice(12, 16), uIris: v[16] };
    if (k > 0) { this.pass(this.both, P.person, { ...who, uVideo: video, uMask: mask, uSoft: T.m0, uK: k, uHead: [v[17], v[18], v[19], face?.sure || 0] }); video = T.video2; mask = T.mask2; mipmap(gl, video); mipmap(gl, mask); }
    fx.render({ gl, w: this.w, h: this.h, aspect: this.w / this.h, quality, t, time, tl, hand, intensity, video, mask, room: T.empty, full: !!(this.filmOn || this.saved), body: this.body, out: T.scene });
    this.begin(); const eyes = (tl.eyes ?? k) * (face?.sure || 0);
    if (eyes > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.pass(T.scene, P.glow, { ...who, uK: eyes }); gl.disable(gl.BLEND); }
    let src = T.scene;
    this.bloom.forEach((b, i) => { this.pass(b, P.down, { uTex: src, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); src = b; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.bloom.length - 1; i > 0; i--) this.pass(this.bloom[i - 1], P.up, { uTex: this.bloom[i], uPx: [1 / this.bloom[i].w, 1 / this.bloom[i].h] });
    gl.disable(gl.BLEND); this.pass(null, P.final, { uTex: T.scene, uBloom: this.bloom[0], uAmt: 0.16 * intensity * (tl.bloom ?? 1), uT: time, uClean: tl.clean || 0, uGrain: 0.016 * (tl.bloom ?? 1) });
  }
}
