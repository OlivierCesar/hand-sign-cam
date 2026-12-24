// A video of your room that plays while a vanish effect has you gone: one you picked (kept in this browser only, never uploaded), else app/room/room.mp4 from your own folder.
import { clip, setClip } from './voice.js';
const KEY = 'room-video', OWN = new URL('../room/room.mp4', import.meta.url);
export const picked = () => clip(KEY).catch(() => null);
export const pick = file => setClip(KEY, file);

// Your folder may also hold room.json: { "hit": 4.46, "x": 0.45, "y": 0.5, "away": 1.5 }. Then you stay in the picture, over the video, until someone in it hits you
// at that second and place (0..1, y down), and that sets off the effect. away: seconds you are gone, instead of the duration setting.
export class RoomVideo {
  constructor() { const v = this.el = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; this.ready = false; }
  // Resolves to true when there is a video to play.
  async load() {
    this.ready = false; this.cue = null; this.el.pause(); if (this.url) URL.revokeObjectURL(this.url); this.url = null;
    const mine = await picked(), f = mine || await fetch(OWN).then(r => r.ok ? r.blob() : null).catch(() => null); if (!f) { this.el.removeAttribute('src'); return false; }
    if (!mine) { const c = await fetch(new URL('room.json', OWN)).then(r => r.ok ? r.json() : null).catch(() => null); if (c?.hit > 0) this.cue = { x: 0.5, y: 0.5, ...c }; }
    this.url = URL.createObjectURL(f); await new Promise((ok, no) => { this.el.onloadeddata = ok; this.el.onerror = () => no(new Error('That room video could not be read.')); this.el.src = this.url; }); return this.ready = true;
  }
  // The picture for so many seconds after the start of the effect. After its last frame the video stands still.
  at(t) {
    if (!this.ready) return null; const v = this.el, end = v.duration - 0.05;
    if (t < end && !v.seeking) { if (Math.abs(v.currentTime - t) > 0.4) v.currentTime = t; if (v.paused) v.play().catch(() => {}); }
    return this.still();
  }
  still() {
    const v = this.el; return this.ready && v.readyState >= 2 ? { src: v, w: v.videoWidth, h: v.videoHeight } : null;
  }
  // Back to the first frame, so the next start shows it at once.
  rewind() { this.el.pause(); if (this.ready) this.el.currentTime = 0; }
}
