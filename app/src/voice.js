// The spoken line. Your own clip if you added one (kept in this browser only, never uploaded), else a voice installed on this computer.
const db = () => new Promise((ok, no) => { const r = indexedDB.open('hand-sign-cam', 1); r.onupgradeneeded = () => r.result.createObjectStore('voice'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const r = f(d.transaction('voice', mode).objectStore('voice')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
let buffer = null, source = null;
export const clip = () => store('readonly', s => s.get('hollow-purple'));
export const setClip = file => { buffer = null; return store('readwrite', s => file ? s.put(file, 'hollow-purple') : s.delete('hollow-purple')); };
export async function load(ctx) { const f = await clip().catch(() => null); buffer = f ? await ctx.decodeAudioData(await f.arrayBuffer()) : null; return !!f; }
export function speak(ctx, out) {
  hush(); if (buffer) { source = ctx.createBufferSource(); source.buffer = buffer; source.connect(out); source.start(); return 'clip'; }
  // Online voices would send text to a server, so only voices on this computer are used.
  const v = speechSynthesis.getVoices().filter(x => x.localService), en = v.filter(x => x.lang.startsWith('en')), best = en.find(x => /David|Mark|Guy|George|Ryan/i.test(x.name)) || en[0]; if (!best) return 'none';
  const u = new SpeechSynthesisUtterance('Hollow... Purple.'); u.voice = best; u.pitch = 0.55; u.rate = 0.75; speechSynthesis.speak(u); return 'system';
}
export function hush() { try { source?.stop(); } catch { /* already ended */ } source = null; globalThis.speechSynthesis?.cancel(); }
