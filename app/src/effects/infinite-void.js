// Infinite Void: a fan homage. Every shape here is computed in this file; no frames, logos or sounds from the show.
// Shots (seconds after the sign is held):
//   dark    the room drops away
//   tunnel  crimson, magenta and violet lines rush out of the hand, white tears fly past
//   drift   a breath of floating bubbles in dark water
//   void    white-out, then a black hole with a pale rainbow halo; white paint tears across space
//   flood   the paint covers everything, then breaks open on the room
// Unofficial fan homage to Jujutsu Kaisen (Gege Akutami / Shueisha, MAPPA). Not affiliated.
import { program, use, quad, target, free, bind, QUAD_VS } from '../gl.js';
import { NOISE } from './noise.js';

export const id = 'infinite-void';
export const label = 'Infinite Void';
export const about = 'Domain expansion: lines of light rush out of your crossed fingers, then a black hole opens behind you and white tears through space.';
export const sign = 'crossed-fingers';
export const line = 'Infinite... Void.'; // what the computer voice says, see voice.js
export const phases = { dark: 0.4, tunnel: 1.9, drift: 0.8, flood: 1.9 }; // "void" lasts for the duration setting

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export function timeline(t, { hold = 8, calm = false } = {}) {
  const a = phases.dark, b = a + phases.tunnel, c = b + phases.drift, d = c + hold, end = d + phases.flood;
  const inTunnel = t >= a && t < b, inDrift = t >= b && t < c, inVoid = t >= c;
  // Each shot fades into the next: `prev` keeps moving underneath while `mix` goes from 0 to 1.
  return {
    phase: t < a ? 'dark' : t < b ? 'tunnel' : t < c ? 'drift' : t < d ? 'void' : t < end ? 'flood' : 'done', end,
    awake: step(0.1, 1.3, t) * (1 - step(end - 0.5, end, t)), // white hair and blue eyes, see awaken.js
    marks: { rush: a, drift: b, void: c, tear: c + Math.min(2.6, hold * 0.35), collapse: d },
    shot: inTunnel ? 1 : inDrift ? 2 : inVoid ? 3 : 0,
    shotT: inTunnel ? t - a : inDrift ? t - b : inVoid ? t - c : 0,
    prev: inTunnel ? 0 : inDrift ? 1 : inVoid ? 2 : 0, prevT: inDrift ? t - a : inVoid ? t - b : 0, mix: inTunnel ? step(a, a + 0.5, t) : inDrift ? step(b, b + 0.5, t) : inVoid ? step(c, c + 0.7, t) : 1,
    dark: step(0, 0.55, t),
    white: inVoid ? (1 - step(0.1, 1.3, t - c)) * (calm ? 0.35 : 1) : inDrift ? step(c - 0.45, c, t) * (calm ? 0.35 : 1) : 0,
    tear: clamp((t - c - Math.min(2.6, hold * 0.35)) / 1.1) * (1 + 0.12 * clamp((t - c - 3.6) / 8)),
    flood: step(d, d + 0.95, t), open: clamp((t - d - 1.05) / (phases.flood - 1.05)),
    soft: calm ? 0.4 : 1,
    bloom: Math.min(1, t / 0.4) * (1 - step(d, d + 0.9, t)),
  };
}

const SKY_FS = NOISE + `
in vec2 vUv; out vec4 o;
uniform float uAspect,uShot,uS,uPrev,uPrevS,uMix,uTime,uSoft,uSide; uniform vec2 uSun,uHand; float S;

// ---- shot 1: lines rushing out of the hand
vec3 ray(float h){return h<.26?vec3(.85,.05,.22):h<.52?vec3(.78,.13,.92):h<.72?vec3(.30,.10,.98):h<.86?vec3(1.,.45,.95):vec3(1.,.93,1.);}
vec3 tunnel(vec2 p,vec2 c){
  vec2 d=p-c; float r=length(d)+1e-4,a=atan(d.y,d.x)/6.28318+.5;
  // some sectors are packed and glow, others stay black
  vec2 ca=vec2(cos(a*6.28318),sin(a*6.28318)); float sector=smoothstep(.46,.74,noise(ca*2.6+3.)*.7+noise(ca*6.+9.+S*.4)*.3+.10*smoothstep(-.2,.9,ca.y));
  float glowN=fbm(ca*7.+vec2(r*1.2-S*2.4,0.));
  vec3 col=vec3(.012,.0,.022)+vec3(.62,.10,.80)*sector*glowN*smoothstep(.05,.7,r)*.80+vec3(.20,.03,.26)*pow(fbm(p*2.4+4.),1.6);
  float grow=smoothstep(0.,.5,S)*2.4;
  for(int k=0;k<4;k++){float K=float(k),N=46.+K*34.,u=a*N,id=mod(floor(u),N),h=h11(id*1.7+K*53.1),h2=h11(id+K*17.9+.5);
    float on=step(.83-.52*sector,h), off=abs(fract(u)-.5-(h2-.5)*.5)/N*6.28318*r;
    float w=(.0008+.0050*r*h2*h2*h2)*(1.+sector*.6);
    float z=fract(log(r+.03)*.55-S*(1.05+h*.9)+h2*7.); // dashes flying outward, stretched by perspective
    float dash=smoothstep(0.,.12,z)*smoothstep(1.,.45+.4*h,z), line=smoothstep(w+.0014,w*.35,off), halo=exp(-off/(w*5.+.002));
    vec3 c2=ray(h11(id*3.1+K*9.7));
    col+=on*dash*(line*mix(c2,vec3(1.),.12)*1.25+halo*c2*.34)*smoothstep(.03,.16,r)*smoothstep(grow,grow-.4,r);}
  // white tears flying past
  float best=-1.; for(int i=0;i<6;i++){float I=float(i),q=fract(S*.52+h11(I*7.3+1.)),an=I*1.047+h11(I+2.)*1.2,sz=.03+.30*q*q;
    vec2 e=vec2(cos(an),sin(an)),g=d-e*(.10+1.35*q*q); vec2 l=vec2(dot(g,e),dot(g,vec2(-e.y,e.x)))/sz;
    float f=.30-length(l*vec2(.62,1.5)); best=max(best,(paint(f*.8,l*.55+I*13.)-.10)*smoothstep(.0,.15,q));}
  col=mix(col,vec3(1.,.90,1.),smoothstep(.0,.05,best)*step(.12,S))+vec3(.75,.2,.9)*exp(-abs(min(best,0.))*9.)*.10;
  col+=vec3(.9,.55,1.)*exp(-r*9.)*(.5+1.2*exp(-S*3.));
  return col;}

// ---- shot 2: bubbles in dark water
vec3 bubbles(vec2 p){
  vec3 c=vec3(.006,.018,.022)+vec3(.06,.17,.18)*fbm(p*1.6+uTime*.05);
  for(int L=0;L<4;L++){float k=float(L),s=2.1+k*k*1.5+k; vec2 q=p*s*(1.-S*.10)+vec2(k*3.7,-S*(.35+.1*k)+k*5.1),i=floor(q);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y),r=h22(g+k*11.); float R=.10+.30*h21(g+k+2.)*h21(g+k+2.);
      if(h21(g+k*3.+8.)<.45)continue; vec2 d=(q-g-.2-.6*r)/R; float l=length(d); if(l>1.15)continue;
      float in1=smoothstep(1.03,.97,l),rim=pow(clamp(l,0.,1.),5.); float tex=fbm(d*1.8+g*3.);
      vec3 b=vec3(.03,.06,.065)+vec3(.58,.80,.78)*rim*(.35+.65*smoothstep(-.9,.9,d.y-d.x*.5))+vec3(.5,.7,.68)*pow(tex,3.)*1.6+vec3(1.)*smoothstep(.22,.0,length(d-vec2(-.34,.42)))*.9;
      c=mix(c,b,in1*(.92-.16*k));}}
  vec2 g=p*30.+vec2(0.,-S*1.2),i=floor(g); c+=vec3(.5,.7,.7)*step(.86,h21(i))*smoothstep(.22,.0,length(fract(g)-.5-(h22(i)-.5)*.6))*.5;
  return c;}

// ---- shot 3: the black hole
vec3 stars(vec2 p,float cell,float keep){vec2 g=p*cell,i=floor(g),f=fract(g)-.5,r=h22(i);
  return step(keep,h21(i+9.7))*smoothstep(.07,.0,length(f-(r-.5)*.7))*mix(vec3(.6,.75,1.),vec3(1.),r.y)*(.3+1.6*r.x*r.x);}
vec3 hole(vec2 p){
  p*=1.-.05*(1.-exp(-S*.35)); p.x*=uSide; vec2 sun=vec2(uSun.x*uSide,uSun.y); // always drawn with the hole on the right, then flipped
  vec2 d=p-sun; float r=length(d)+1e-4,a=atan(d.y,d.x),R=.198*(1.+.012*sin(uTime*.6)),x=r/R,spin=uTime*.10;
  vec3 c=vec3(.003,.005,.012)+vec3(.05,.15,.24)*smoothstep(.25,-.45,p.y)*fbm(p*1.5+2.)*1.3+stars(p,24.,.86)+stars(p*1.4+3.,46.,.90)*.4;
  // cloud bank drifting off on the far side
  vec2 q=p-sun+vec2(.98,-.03); vec2 w=vec2(fbm(q*2.6+uTime*.03),fbm(q*2.6+5.2-uTime*.02));
  float cl=fbm(q*3.4+w*2.2),body=exp(-dot(q*vec2(1.5,3.1),q*vec2(1.5,3.1)));
  c+=vec3(.56,.61,.86)*pow(cl,1.9)*body*2.0+vec3(.75,.80,.95)*pow(max(cl-.45,0.)*2.2,2.)*body*.5;
  float veil=fbm(vec2(q.x*46.,q.y*2.4+w.x*2.))*fbm(q*7.+1.);
  c+=vec3(.25,.72,.78)*pow(veil,1.7)*2.3*exp(-pow(abs(q.y+.12+.08*w.x)*13.,2.))*exp(-pow(abs(q.x-.05)*1.9,2.));
  // feathered gas pulled round the hole
  vec2 e=vec2(cos(a+spin),sin(a+spin)); float sw=2.6*log(x+.02);
  vec2 es=vec2(cos(a+spin+sw),sin(a+spin+sw));
  float feather=fbm(es*3.1+vec2(x*2.2,-x*1.7)+fbm(e*4.+x*2.)*.9)*.60+fbm(es*9.+x*5.)*.40;
  float gas=smoothstep(.98,1.06,x)*(1.-smoothstep(1.12,1.75,x+(.52-feather)*1.1));
  c=mix(c,vec3(.012,.012,.030),smoothstep(2.35,1.75,x)*.92);
  c+=vec3(.70,.72,.82)*gas*pow(feather,1.7)*2.3+vec3(.36,.37,.52)*smoothstep(2.0,1.2,x)*pow(feather,1.6)*.80;
  // pale rainbow halo, wider than the hole and slightly off centre, bright above and below
  vec2 hd=(p-sun-vec2(-.012,.004)*1.)*mat2(.985,-.17,.17,.985)*vec2(1.,.955); float hr=length(hd)/R,ha=atan(hd.y,hd.x),b=(hr-1.88)/.80;
  float fine=.72+.56*fbm(vec2(hr*13.+e.x*1.4,e.y*1.6+uTime*.05)),arc=.30+.95*pow(abs(sin(ha+.32)),1.6)+.45*smoothstep(.2,1.,cos(ha-2.5));
  vec3 rb=mix(vec3(1.,.97,.90),vec3(1.,.74,.46),smoothstep(.04,.20,b)); rb=mix(rb,vec3(.95,.55,.40),smoothstep(.18,.32,b)); rb=mix(rb,vec3(.80,.80,.42),smoothstep(.30,.46,b)); rb=mix(rb,vec3(.36,.70,.62),smoothstep(.44,.62,b)); rb=mix(rb,vec3(.20,.42,.66),smoothstep(.62,.9,b));
  float band=smoothstep(-.05,.03,b)*exp(-max(b,0.)*1.55)*smoothstep(1.25,.5,b);
  c+=rb*band*fine*arc*1.02+vec3(1.,.98,.95)*exp(-abs(b-.02)*34.)*arc*.95+vec3(.45,.50,.85)*smoothstep(-.75,.0,b)*step(b,0.)*arc*.20;
  c+=vec3(.24,.50,.58)*pow(fbm(vec2(hr*5.,e.x*2.+e.y)),2.)*smoothstep(2.0,2.6,hr)*exp(-(hr-2.2)*.9)*.8*smoothstep(-.6,.5,hd.y/R);
  c*=1.-smoothstep(1.015,.985,x);
  return c;}
vec3 shot(float n,vec2 p,vec2 h){return n>2.5?hole(p):n>1.5?bubbles(p):n>.5?tunnel(p,h)*uSoft:vec3(0.);}
void main(){
  vec2 p=(vUv-.5)*vec2(uAspect,1.),h=(uHand-.5)*vec2(uAspect,1.); S=uS; vec3 c=shot(uShot,p,h);
  if(uMix<1.&&uPrev>.5){S=uPrevS;c=mix(shot(uPrev,p,h),c,uMix);}
  o=vec4(max(c,0.),1.);
}`;

// White paint, the person in front, and the light on them.
const MIX_FS = NOISE + `
in vec2 vUv; out vec4 o;
uniform sampler2D uCam,uMask,uSky; uniform float uAspect,uShot,uS,uPrev,uMix,uTime,uDark,uWhite,uTear,uFlood,uOpen,uPower,uSide,uSoft; uniform vec2 uSun,uHand,uPx;
float mk(vec2 u){return texture(uMask,u).r;}
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 halo(float n){return n<.5?vec3(0.):n<1.5?vec3(.9,.25,.85):vec3(.55,.72,1.);}
vec3 person(float n,vec3 cam,float l,float hr,float edge,float wideEdge){ vec3 fg=cam;
  if(n<.5)fg=mix(cam,cam*vec3(.20,.15,.28)+vec3(.45,.25,.7)*exp(-hr*9.)*.25,uDark);
  else if(n<1.5){float k=pow(clamp(l*1.25,0.,1.),1.25);fg=mix(vec3(.030,.004,.045),vec3(.98,.62,.92),k)*.80+cam*.16+vec3(1.,.35,.95)*wideEdge*.75*(.7+.3*noise(vec2(uTime*9.,1.)))+vec3(.6,.2,.8)*exp(-hr*7.)*.22;}
  else if(n<2.5)fg=mix(vec3(l),cam,.3)*vec3(.42,.60,.60)*.75+vec3(.5,.8,.8)*wideEdge*.40;
  else{float k=pow(clamp(l*1.12,0.,1.),1.12); fg=mix(vec3(k),cam,.34)*vec3(.62,.72,.92)*.82+vec3(.75,.86,1.)*(edge*1.05+wideEdge*.45); fg=mix(fg,mix(vec3(l),cam,.6)*1.05+.05,max(uFlood,uWhite*.75));}
  return fg;}
void main(){
  vec2 uv=vUv,p=(uv-.5)*vec2(uAspect,1.); vec3 cam=lin(texture(uCam,uv).rgb);
  float m=smoothstep(.28,.78,mk(uv)*.5+.125*(mk(uv+vec2(uPx.x,0.)*1.5)+mk(uv-vec2(uPx.x,0.)*1.5)+mk(uv+vec2(0.,uPx.y)*1.5)+mk(uv-vec2(0.,uPx.y)*1.5)));
  float hr=length((uv-uHand)*vec2(uAspect,1.)),l=dot(cam,vec3(.2126,.7152,.0722));
  float near=0.,far=0.; for(int i=0;i<12;i++){float a=float(i)*.5236;vec2 k=vec2(cos(a),sin(a))*uPx;near+=mk(uv+k*4.);far+=mk(uv+k*13.);} near/=12.;far/=12.;
  vec3 paper=vec3(.86,.88,.90)*mix(.45,1.,uSoft);

  // background
  vec3 bg=mix(cam,cam*.0+vec3(.10,.05,.16)*exp(-hr*6.),uDark),sky=lin(texture(uSky,uv).rgb)*uPower;
  if(uShot>.5)bg=uPrev<.5?mix(bg,sky,uMix):sky;
  float ink=0.,lip=0.;
  if(uTear>0.&&uShot>2.5){ // a torn white band crosses the void from the far side and over the hole
    vec2 s=vec2(p.x*uSide,p.y); float reach=mix(-1.25,1.35,1.-pow(1.-min(uTear,1.),2.6)),mid=.02-.20*s.x+.05*sin(s.x*4.+1.),wide=(.085+.17*smoothstep(.35,-.9,s.x))*max(uTear,.6);
    float f=min(wide-abs(s.y-mid),(reach-s.x)*.6); vec2 k=s+vec2(-uTime*.012,0.);
    float v=paint(f*1.5,k)-.045; ink=smoothstep(0.,.012,v); lip=exp(-abs(v)*36.);
    float bl=.105*smoothstep(.55,1.,uTear)-length((s-vec2(-.06,-.40))*vec2(.9,1.)); ink=max(ink,smoothstep(0.,.012,paint(bl*1.5,k+7.)-.06));}
  if(uFlood>0.){float v=paint(uFlood*1.5-.62-.35*fbm(p*1.4+3.),p*.8+2.)-.05; ink=max(ink,smoothstep(0.,.012,v)); ink=max(ink,step(.999,uFlood));}
  bg*=1.-lip*.5*(1.-uFlood); bg=mix(bg,paper,ink); bg=mix(bg,paper,uWhite);

  // the person: lit by whatever is behind them
  float edge=m*(1.-near),wideEdge=m*(1.-far); vec3 fg=person(uShot,cam,l,hr,edge,wideEdge); if(uMix<1.)fg=mix(person(uPrev,cam,l,hr,edge,wideEdge),fg,uMix);
  float glow=(1.-m)*far*far; // thin halo around the outline, as in the reference
  if(uShot>.5)bg+=mix(halo(uPrev),halo(uShot),uMix)*glow*.55*(1.-ink)*(1.-uWhite);
  vec3 c=mix(bg,fg,m); vec2 z=(uv-.5)*1.2; c*=1.-.42*dot(z,z)*uDark*(1.-max(ink,uWhite))*(1.-uFlood);
  if(uOpen>0.){float e=uOpen*uOpen*(3.-2.*uOpen),v=paint(e*2.0-.75-.45*fbm(p*1.3+9.),p*.8+11.)-.05;c=mix(c,cam,max(smoothstep(0.,.012,v),step(.999,uOpen)));c=mix(c,cam,m*e);}
  o=vec4(c,1.);
}`;

export function create(gl) {
  const a = program(gl, QUAD_VS, SKY_FS, 'infinite-void sky'), b = program(gl, QUAD_VS, MIX_FS, 'infinite-void mix');
  let sky = null, side = 1;
  return {
    // the hole opens on the side away from the hand
    trigger({ x }) { side = x > 0.5 ? -1 : 1; },
    render({ w, h, aspect, quality, time, tl, hand, intensity, video, mask, out }) {
      const k = Math.min(1, quality.scale * 1.1), sw = Math.round(w * k), sh = Math.round(h * k);
      if (!sky || sky.w !== sw || sky.h !== sh) { free(gl, sky); sky = target(gl, sw, sh); }
      const u = { uAspect: aspect, uShot: tl.shot, uS: tl.shotT, uPrev: tl.prev, uPrevS: tl.prevT, uMix: tl.mix, uTime: time % 1000, uSoft: tl.soft, uSide: side, uPower: 0.6 + 0.4 * intensity, uSun: [side * aspect * 0.25, 0.05], uHand: [hand.x, 1 - hand.y],
        uDark: tl.dark, uWhite: tl.white, uTear: tl.tear, uFlood: tl.flood, uOpen: tl.open };
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      if (tl.shot > 0 && tl.flood < 1) { bind(gl, sky); use(gl, a, u); quad(gl); }
      bind(gl, out); use(gl, b, { ...u, uCam: video, uMask: mask, uSky: sky, uPx: [1 / w, 1 / h] }); quad(gl);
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
