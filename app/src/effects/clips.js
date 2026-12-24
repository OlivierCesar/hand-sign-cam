// A small sound desk for effects that mix recordings (app/sounds) with synthesis. Times are in seconds from the start of the effect.
const store = {};
export const load = (ctx, names) => Promise.all(names.map(n => store[n] instanceof AudioBuffer ? 0 : store[n] ||= fetch(new URL(`../../sounds/${n}.ogg`, import.meta.url)).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => { store[n] = b; }).catch(() => { delete store[n]; })));
export function desk(ctx, out, { level = 1, room = 0.25, echo = 0.17 } = {}) {
  const t0 = ctx.currentTime + 0.02, bus = ctx.createGain(), send = ctx.createGain(), nodes = []; bus.gain.value = level; bus.connect(out);
  { const d = ctx.createDelay(1), back = ctx.createGain(), soft = ctx.createBiquadFilter(); d.delayTime.value = echo; back.gain.value = 0.42; soft.type = 'lowpass'; soft.frequency.value = 1900; send.gain.value = room; send.connect(d); d.connect(soft); soft.connect(back); back.connect(d); soft.connect(bus); } // a short, dark echo: open air
  const n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), x = buf.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
  const strip = (pan, wet) => { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(bus); if (wet) p.connect(send); return p; };
  return {
    // One recording. from, len: which part of it. tone: lowpass, as if further away. to: pan at the end.
    clip(name, at, vol, { rate = 1, pan = 0, to = pan, from = 0, len, tone, fade = 0.04, wet = true } = {}) {
      const b = store[name]; if (!(b instanceof AudioBuffer)) return; const s = ctx.createBufferSource(), g = ctx.createGain(), p = strip(pan, wet), L = (len ?? b.duration - from) / rate, t = t0 + at; s.buffer = b; s.playbackRate.value = rate;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.setValueAtTime(vol, t + Math.max(0.007, L - fade)); g.gain.linearRampToValueAtTime(0, t + L); p.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, to)), t + L);
      if (tone) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = tone; s.connect(f); f.connect(g); } else s.connect(g); g.connect(p); s.start(t, from, L * rate + 0.05); nodes.push(s);
    },
    // A falling or rising tone. pts: [seconds after at, level]
    tone(type, f0, f1, at, len, pts) { const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); for (const [a, v] of pts) g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0001), t + a); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.05); nodes.push(o); },
    // Moving air
    air(type, f0, f1, q, at, len, pts, pan = 0) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = t0 + at; s.buffer = buf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); for (const [a, v] of pts) g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0001), t + a); s.connect(f); f.connect(g); g.connect(strip(pan, false)); s.start(t, Math.random()); s.stop(t + len + 0.05); nodes.push(s); },
    // A fist landing
    punch(at) { this.tone('sine', 190, 46, at, 0.22, [[0.004, 0.9], [0.22, 0.0001]]); this.air('bandpass', 1700, 500, 0.8, at, 0.12, [[0.003, 0.9], [0.12, 0.0001]]); this.air('bandpass', 500, 1500, 1.2, Math.max(0, at - 0.2), 0.2, [[0.18, 0.25], [0.2, 0.0001]]); },
    stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.06); for (const n of nodes) { try { n.stop(ctx.currentTime + 0.3); } catch { /* already ended */ } } },
  };
}
