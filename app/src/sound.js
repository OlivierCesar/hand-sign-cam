// Plays an effect's sounds and your voice clip, in step with its phases. Used by the app and by the extension.
import * as voice from './voice.js';
// Per effect: the phase that starts the clip, and the phase that starts a clip with a known blast time.
const CUES = { 'infinite-void': ['dark', 'dark'], 'hollow-purple': ['purple', 'blue'] };

export class Sound {
  constructor(effects, { on = true, onError = () => {} } = {}) { this.effects = effects; this.on = on; this.onError = onError; }
  get running() { return this.ctx?.state === 'running'; }
  // Browsers keep audio off until you have clicked in the page, so this may be called again and again.
  ready() {
    if (!this.ctx) {
      const c = this.ctx = new AudioContext(), m = this.master = c.createDynamicsCompressor(); // keeps clip and effects together from distorting
      m.threshold.value = -4; m.knee.value = 3; m.ratio.value = 20; m.attack.value = 0.002; m.connect(c.destination);
      for (const e of this.effects) { e.preload?.(c); voice.load(c, e.id).catch(() => this.onError('A voice clip could not be read. Pick another.')); }
    }
    if (!this.running) this.ctx.resume().catch(() => {});
  }
  gain(v) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(this.master); return g; }
  start({ effect, tl }) { this.stop(); if (!this.on || !effect.sound) return; this.ready(); this.level = this.gain(0.5); this.playing = effect.sound(this.ctx, this.level, tl); }
  stop() { this.playing?.stop(); this.playing = null; voice.hush(); }
  phase(p, eng) {
    if (p === 'idle') { this.stop(); return; } // no picture, no sound
    this.playing?.phase?.(p);
    const id = eng.live?.effect.id, cue = CUES[id]; if (!this.on || !this.running || !cue) return;
    const hit = voice.hitOf(id), now = this.ctx.currentTime, to = (v, s) => this.level?.gain.setTargetAtTime(v, now, s);
    if (hit && p === 'purple') { voice.resume(); return; }
    if (hit && p === 'after') voice.fade(1.5); // the blast is over: the clip leaves with the light
    if (hit && (p === 'beam' || p === 'after')) { this.level?.gain.cancelScheduledValues(0); to(p === 'beam' ? 0.6 : 0.25, p === 'beam' ? 0.002 : 0.4); return; } // the launch must be heard over the clip
    if (p !== cue[hit ? 1 : 0]) return; this.said = voice.speak(this.ctx, this.gain(1.1), id);
    if (hit) to(0.18, 0.3); // a full clip brings its own sound effects: keep ours low under it
  }
}
