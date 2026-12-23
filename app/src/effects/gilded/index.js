import { program, use, bind, quad, mipmap, target, smooth, resolve, free, QUAD_VS } from '../../gl.js';
import * as S from './shaders.js';
import { cut } from './shards.js';
export { sound } from './sound.js';

export const id = 'gilded-hollow';
export const label = 'Gilded Hollow';
export const about = 'The room cracks like glazed porcelain, breaks away, and leaves you inside a vast bowl mended with molten gold.';
export const sign = 'crossed-fingers';
export const phases = { charge: 1.05, hush: 0.45, burst: 1.5, collapse: 1.7, mend: 0.9 }; // "world" lasts for the duration setting

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

export function timeline(t, { hold = 8, calm = false } = {}) {
  const P = phases, t1 = P.charge, t2 = t1 + P.hush, t3 = t2 + P.burst, t4 = t3 + hold, t5 = t4 + P.collapse, end = t5 + P.mend;
  const phase = t < t1 ? 'charge' : t < t2 ? 'hush' : t < t3 ? 'burst' : t < t4 ? 'world' : t < t5 ? 'collapse' : t < end ? 'mend' : 'done';
  const hush = ss(t1 - 0.12, t1 + 0.14, t), after = Math.max(0, t - t2), heal = clamp((t - t4) / P.collapse), mend = ss(0, 1, (t - t5) / P.mend), open = t >= t2 && t < t5, early = t < t2;
  return {
    phase, end, open, after, heal,
    marks: { hush: t1, burst: t2, collapse: t4, mend: t5 },
    reach: early ? 3.6 * Math.pow(clamp(t / t1), 1.7) : 4,
    crackHeat: early ? 1 - 0.72 * hush : 1.1, crackFade: early ? 1 : 1 - mend,
    dim: early ? 1 - 0.35 * ss(0, t1, t) - 0.61 * hush : 0.65 + 0.35 * mend,
    gray: early ? 0.25 * ss(0, t1, t) + 0.6 * hush : 0.25 * (1 - mend),
    charge: early ? ss(0, 0.5, t) * (1 - 0.35 * hush) : Math.exp(-after * 5),
    // One light pulse, never a strobe. Calm mode keeps a faint one and opens more slowly.
    flash: early ? 0 : (calm ? 0.15 : 0.6) * Math.exp(-after * (calm ? 1.6 : 2.6)),
    openTime: after * (calm ? 0.75 : 1),
    heat: open ? (0.35 + 0.65 * ss(0.1, 1.3, after)) * (1 - 0.45 * heal) : 1,
    push: open ? 0.55 * (1 - Math.exp(-after * 0.9)) + 0.03 * Math.min(after, 40) : 0,
    grade: open ? ss(0, 0.7, after) * (1 - ss(0.6, 1, heal)) : 0,
    bloom: early ? ss(0, 0.3, t) : 1 - mend,
  };
}

export function create(gl) {
  const P = {
    world: program(gl, QUAD_VS, S.WORLD_FS, 'world'), shard: program(gl, S.SHARD_VS, S.SHARD_FS, 'shard'), crack: program(gl, S.CRACK_VS, S.CRACK_FS, 'crack'),
    dust: program(gl, S.DUST_VS, S.DUST_FS, 'dust'), comp: program(gl, QUAD_VS, S.COMP_FS, 'comp'),
    copy: program(gl, QUAD_VS, 'in vec2 vUv;out vec4 o;uniform sampler2D uTex;void main(){o=texture(uTex,vUv);}', 'copy'),
  };
  const vaoT = gl.createVertexArray(), vaoE = gl.createVertexArray(), none = gl.createVertexArray(), bt = gl.createBuffer(), be = gl.createBuffer();
  let nT = 0, nE = 0, origin = [0, 0], T = {}, dims = '';
  const attrs = (stride, list) => { let o = 0; list.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o); o += n * 4; }); };
  const load = (vao, buf, data, stride, list) => { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); attrs(stride, list); return data.length / stride; };
  function size(w, h, q) {
    const key = [w, h, q].join(); if (key === dims) return; dims = key;
    for (const k in T) free(gl, T[k]);
    T = { back: target(gl, w * q, h * q), world: target(gl, w, h, { mips: true }), crack: target(gl, w / 2, h / 2) }; T.ms = smooth(gl, T.world);
  }
  return {
    trigger({ x, y, aspect, seed = 1 }) {
      origin = [(x * 2 - 1) * aspect, 1 - y * 2]; const g = cut(...origin, aspect, seed);
      nT = load(vaoT, bt, g.tri, 12, [4, 3, 4, 1]); nE = load(vaoE, be, g.edge, 5, [4, 1]); gl.bindVertexArray(null);
    },
    render({ w, h, aspect, quality, time, tl, video, mask, room, out, intensity }) {
      size(w, h, quality.scale);
      const cam = [Math.sin(time * 0.21) * 0.55, Math.sin(time * 0.17 + 1) * 0.4], heat = tl.heat * (0.6 + 0.4 * intensity);
      const dust = (near, amount, n) => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(gl, P.dust, { uT: time, uAspect: aspect, uAmount: amount * (1 - tl.heal) * intensity, uScale: h / 720, uNear: near, uCam: cam }); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND); };
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none);
      if (tl.open) {
        bind(gl, T.back); use(gl, P.world, { uAspect: [aspect, 1], uCam: cam, uT: time, uHeat: heat, uPush: tl.push, uDetail: quality.detail ? 1 : 0 }); quad(gl);
        bind(gl, T.ms); use(gl, P.copy, { uTex: T.back }); quad(gl); gl.clear(gl.DEPTH_BUFFER_BIT);
        dust(0, ss(0.2, 1.4, tl.after), quality.detail ? 600 : 300);
        gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(vaoT);
        use(gl, P.shard, { uAspect: aspect, uOpen: tl.openTime, uHeal: tl.heal, uT: time, uOrigin: origin, uCam: cam, uRoom: room, uHeat: heat, uFlash: tl.flash, uDim: Math.min(0.65, 0.04 + tl.after) });
        gl.drawArrays(gl.TRIANGLES, 0, nT); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none); resolve(gl, T.ms, T.world); mipmap(gl, T.world);
      }
      bind(gl, T.crack); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!tl.open) {
        gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.bindVertexArray(vaoE);
        use(gl, P.crack, { uAspect: aspect, uWidth: 0.03, uOrigin: origin, uReach: tl.reach, uHeat: tl.crackHeat * (0.6 + 0.4 * intensity), uT: time, uFade: tl.crackFade });
        gl.drawArrays(gl.TRIANGLES, 0, nE); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.bindVertexArray(none);
      }
      bind(gl, out);
      use(gl, P.comp, { uVideo: video, uMask: mask, uWorld: T.world, uCrack: T.crack, uAspect: aspect, uWorldOn: tl.open ? 1 : 0, uDim: tl.dim, uHeat: heat, uCharge: tl.charge * intensity, uFlash: tl.flash * intensity, uGrade: tl.grade, uGray: tl.gray, uOrigin: origin, uPx: [1 / w, 1 / h] });
      quad(gl);
      if (tl.open) dust(1, 0.7 * ss(0.4, 1.6, tl.after), 26);
      gl.bindVertexArray(null);
    },
  };
}
