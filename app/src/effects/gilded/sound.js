// Synthesised in the browser: no samples. Schedules the whole effect from "now". Returns { stop }.
export function sound(ctx, out, { marks }) {
  const t0 = ctx.currentTime + 0.02, nodes = [];
  const gain = pts => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); for (const [t, v] of pts) g.gain.linearRampToValueAtTime(Math.max(v, 0.0001), t0 + t); g.connect(out); return g; };
  const osc = (type, f0, f1, a, b, dest) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0 + a); o.frequency.exponentialRampToValueAtTime(f1, t0 + b); o.connect(dest); o.start(t0 + a); o.stop(t0 + b); nodes.push(o); };
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const noise = (type, f0, f1, q, a, b, dest) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = buf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t0 + a); f.frequency.exponentialRampToValueAtTime(f1, t0 + b); s.connect(f).connect(dest); s.start(t0 + a); s.stop(t0 + b); nodes.push(s); };
  // Porcelain: bell partials that are not in tune with each other
  const chime = (t, f, v, len = 1.4) => [1, 2.76, 5.4, 8.93].forEach((m, i) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0 + t); g.gain.exponentialRampToValueAtTime(v / (i + 1), t0 + t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + len / (i + 1)); g.connect(out); osc('sine', f * m, f * m * 0.999, t, t + len, g); });
  const { hush, burst, collapse, mend } = marks;
  for (let i = 0; i < 9; i++) chime(hush * Math.pow(i / 9, 0.7), 900 + 1500 * ((i * 0.618) % 1), 0.035, 0.3);
  noise('bandpass', 300, 2400, 2, 0, hush, gain([[hush * 0.9, 0.10], [hush, 0]]));
  noise('lowpass', 5200, 220, 0.7, burst, burst + 1.6, gain([[burst, 0], [burst + 0.02, 0.5], [burst + 1.6, 0]]));
  osc('sine', 92, 34, burst, burst + 1.3, gain([[burst, 0], [burst + 0.02, 0.7], [burst + 1.3, 0]]));
  for (let i = 0; i < 16; i++) chime(burst + 0.05 + i * 0.09 + (i % 3) * 0.03, 700 + 2200 * ((i * 0.382) % 1), 0.04);
  const pad = gain([[burst + 0.4, 0], [burst + 2, 0.09], [collapse, 0.09], [mend, 0]]);
  for (const f of [73.4, 110, 164.8, 220.6]) osc('triangle', f, f * 1.003, burst, mend, pad);
  for (let i = 0; i < 12; i++) chime(collapse + 0.3 + i * 0.1, 2600 - i * 150, 0.03, 0.5);
  chime(mend, 523, 0.12, 2);
  return { stop: () => nodes.forEach(n => { try { n.stop(); } catch {} }) };
}
