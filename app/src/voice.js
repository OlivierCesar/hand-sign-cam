// The spoken line of an effect. Your own clip if you added one (kept in this browser only, never uploaded), else a voice installed on this computer.
const db = () => new Promise((ok, no) => { const r = indexedDB.open('hand-sign-cam', 1); r.onupgradeneeded = () => r.result.createObjectStore('voice'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const r = f(d.transaction('voice', mode).objectStore('voice')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
const buffers = {}, FADE = 0.12; let playing = null;
export const clip = id => store('readonly', s => s.get(id));
export const setClip = (id, file) => { delete buffers[id]; return store('readwrite', s => file ? s.put(file, id) : s.delete(id)); };
export async function load(ctx, id) { const f = await clip(id).catch(() => null); if (f) buffers[id] = await ctx.decodeAudioData(await f.arrayBuffer()); else delete buffers[id]; return !!f; }
export function speak(ctx, out, id, line) {
  hush(); const b = buffers[id];
  if (b) { // fade the clip in and out, so it never starts or ends with a click
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + 0.01, end = t + b.duration, f = Math.min(FADE, b.duration / 4);
    s.buffer = b; s.connect(g); g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + f / 3); g.gain.setValueAtTime(1, end - f); g.gain.linearRampToValueAtTime(0, end); s.start(t); playing = { s, g, ctx }; return 'clip';
  }
  // Online voices would send text to a server, so only voices on this computer are used.
  const v = speechSynthesis.getVoices().filter(x => x.localService), en = v.filter(x => x.lang.startsWith('en')), best = en.find(x => /David|Mark|Guy|George|Ryan/i.test(x.name)) || en[0]; if (!best) return 'none';
  const u = new SpeechSynthesisUtterance(line); u.voice = best; u.pitch = 0.55; u.rate = 0.75; speechSynthesis.speak(u); return 'system';
}
export function hush() {
  if (playing) { const { s, g, ctx } = playing, t = ctx.currentTime; playing = null; try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, FADE / 3); s.stop(t + FADE * 2); } catch { /* already ended */ } }
  globalThis.speechSynthesis?.cancel();
}
