// The spoken clip of an effect: one you picked (kept in this browser only, never uploaded), else one from your own app/voice folder. No clip, no voice.
const db = () => new Promise((ok, no) => { const r = indexedDB.open('hand-sign-cam', 1); r.onupgradeneeded = () => r.result.createObjectStore('voice'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const r = f(d.transaction('voice', mode).objectStore('voice')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
const clips = {}, FADE = 0.12, LEAD = 2.3; let playing = null; // LEAD: seconds the purple sphere needs before it fires
const list = fetch(new URL('../voice/clips.json', import.meta.url)).then(r => r.ok ? r.json() : {}).catch(() => ({}));
export const mine = async id => (await list)[id];
export const clip = id => store('readonly', s => s.get(id));
export const setClip = (id, file) => { delete clips[id]; return store('readwrite', s => file ? s.put(file, id) : s.delete(id)); };
export async function load(ctx, id) {
  const f = await clip(id).catch(() => null), m = f ? null : await mine(id); delete clips[id]; if (!f && !m) return false;
  const data = f ? await f.arrayBuffer() : await (await fetch(new URL('../voice/' + m.file, import.meta.url))).arrayBuffer(); clips[id] = { b: await ctx.decodeAudioData(data), hit: m?.hit || 0 }; return true;
}
export const hitOf = id => clips[id]?.hit || 0;
// Play from `from` to `to` seconds of the clip, faded at both ends so it never clicks.
function run(ctx, out, c, from, to) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + 0.01, end = t + to - from, f = Math.min(FADE, (to - from) / 4);
  s.buffer = c.b; s.connect(g); g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + f / 3); g.gain.setValueAtTime(1, end - f); g.gain.linearRampToValueAtTime(0, end); s.start(t, from); s.stop(end + 0.02); playing = { s, g, ctx, out, c, t0: t - from, to };
}
export function speak(ctx, out, id) { hush(); const c = clips[id]; if (!c) return 'none'; run(ctx, out, c, 0, c.hit ? Math.max(0.1, c.hit - LEAD) : c.b.duration); return 'clip'; }
// Seconds of talking left before the part that belongs to the purple sphere.
export const talk = () => playing?.c.hit ? Math.max(0, playing.to - (playing.ctx.currentTime - playing.t0)) : 0;
// The sphere is purple. Still talking: just keep going. Already waiting at the cut: play the rest from there.
export function resume() {
  if (!playing?.c.hit) return; const { s, g, ctx, out, c, t0, to } = playing, t = ctx.currentTime, all = c.b.duration;
  if (talk() > FADE + 0.05) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(1, t); s.stop(t0 + all); playing.to = all; } else { const from = Math.min(to, t - t0); hush(); run(ctx, out, c, from, all); }
}
// Fade the clip out over so many seconds, then stop it.
export function fade(len) { if (!playing) return; const { s, g, ctx } = playing, t = ctx.currentTime; try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, len / 4); s.stop(t + len + 0.1); } catch { /* already ended */ } }
export function hush() { if (!playing) return; const { s, g, ctx } = playing, t = ctx.currentTime; playing = null; try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, FADE / 3); s.stop(t + FADE * 2); } catch { /* already ended */ } }
