// Small WebGL2 helpers. No library.
export function program(gl, vs, fs, name = '') {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
      throw new Error(`shader ${name}: ${gl.getShaderInfoLog(s)}`);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error(`link ${name}: ${gl.getProgramInfoLog(p)}`);
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(p, i);
    u[a.name] = { loc: gl.getUniformLocation(p, a.name), type: a.type };
  }
  return { p, u };
}

// use(gl, prog, {uName: number | array | {tex}}) sets uniforms by their declared type.
export function use(gl, prog, values) {
  gl.useProgram(prog.p);
  let unit = 0;
  for (const k in values) {
    const u = prog.u[k];
    if (!u) continue;
    const v = values[k];
    switch (u.type) {
      case gl.FLOAT: gl.uniform1f(u.loc, v); break;
      case gl.FLOAT_VEC2: gl.uniform2f(u.loc, v[0], v[1]); break;
      case gl.FLOAT_VEC3: gl.uniform3f(u.loc, v[0], v[1], v[2]); break;
      case gl.FLOAT_VEC4: gl.uniform4f(u.loc, v[0], v[1], v[2], v[3]); break;
      case gl.INT: gl.uniform1i(u.loc, v); break;
      case gl.SAMPLER_2D:
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v.tex);
        gl.uniform1i(u.loc, unit++);
        break;
    }
  }
}

export function texture(gl, w, h, internal, format, type, filter = gl.LINEAR, mips = false) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  const levels = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  gl.texStorage2D(gl.TEXTURE_2D, levels, internal, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { tex, w, h, format, type, mips };
}

export function target(gl, w, h, { hdr = true, mips = false, depth = false } = {}) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const t = hdr ? texture(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, mips)
                : texture(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, mips);
  t.fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  if (depth) {
    t.rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, t.rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rb);
  }
  return t;
}

// Multisampled twin of a target, for clean polygon edges. resolve() copies it into the target.
export function smooth(gl, t, samples = 4) {
  const n = Math.min(samples, gl.getParameter(gl.MAX_SAMPLES)), m = { w: t.w, h: t.h, fbo: gl.createFramebuffer(), rb: gl.createRenderbuffer(), rb2: gl.createRenderbuffer() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
  for (const [rb, fmt, at] of [[m.rb, gl.RGBA16F, gl.COLOR_ATTACHMENT0], [m.rb2, gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT]]) {
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, t.w, t.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb);
  }
  return m;
}
export function resolve(gl, m, t) {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, m.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fbo);
  gl.blitFramebuffer(0, 0, m.w, m.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
}

export function free(gl, t) {
  if (!t) return;
  if (t.tex) gl.deleteTexture(t.tex);
  if (t.rb2) gl.deleteRenderbuffer(t.rb2);
  if (t.fbo) gl.deleteFramebuffer(t.fbo);
  if (t.rb) gl.deleteRenderbuffer(t.rb);
}

export function bind(gl, t, w, h) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
  gl.viewport(0, 0, t ? t.w : w, t ? t.h : h);
}

export const mipmap = (gl, t) => { gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D); };

// Full-screen triangle; vUv has y pointing up, matching render targets.
export const QUAD_VS = `out vec2 vUv;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
export const quad = gl => gl.drawArrays(gl.TRIANGLES, 0, 3);
