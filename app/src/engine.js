import { Compositor } from './compositor.js';
import { signs } from './signs/index.js';
import { HoldTrigger } from './signs/hold.js';

// Quality steps: scale = resolution of the background world, segEvery = person mask every N frames.
const LEVELS = [{ scale: 0.4, detail: false, segEvery: 3 }, { scale: 0.6, detail: false, segEvery: 2 }, { scale: 0.8, detail: true, segEvery: 2 }, { scale: 1, detail: true, segEvery: 1 }];
export const DEFAULTS = { mirror: true, intensity: 1, hold: 8, calm: false, auto: true, quality: 'auto', sign: true };

export class Engine {
  constructor(canvas, { w = 1280, h = 720, effect, tracker, settings = {} }) {
    this.c = new Compositor(canvas, w, h); this.tracker = tracker; this.settings = { ...DEFAULTS, ...settings };
    this.hold = new HoldTrigger(); this.level = 2; this.n = 0; this.t0 = null; this.hand = { x: 0.5, y: 0.5 }; this.progress = 0; this.score = 0; this.cost = 30; this.last = 0; this.stage = {};
    this.listeners = {}; this.setEffect(effect);
  }
  on(name, f) { this.listeners[name] = f; }
  emit(name, v) { this.listeners[name]?.(v); }
  setEffect(e) { this.stop(); this.effect = e; this.fx = e.create(this.c.gl); this.sign = signs.find(s => s.id === e.sign) || signs[0]; this.hold.reset(); this.warm(); }
  // Draw a few hidden moments of the effect once, so its shaders are compiled before the first trigger.
  warm() {
    const c = this.c, k = new OffscreenCanvas(64, 36); k.getContext('2d').fillRect(0, 0, 64, 36); c.upload(k, 64, 36); c.drawVideo(false); c.setMask({ data: new Uint8Array(256 * 256), w: 256, h: 256 }, false);
    this.fx.trigger({ x: 0.5, y: 0.5, aspect: c.w / c.h, seed: 1 });
    for (const t of [0.3, 1.2, 1.8, 4]) c.effect(this.fx, { tl: this.effect.timeline(t, this.settings), t, time: t, hand: this.hand, quality: LEVELS[this.level], intensity: 1 });
    c.plain(); c.gl.finish(); c.resetMask();
  }
  get playing() { return this.t0 !== null; }
  stop() { this.t0 = null; this.emit('phase', 'idle'); }
  // at: optional {x, y} in the output picture, 0..1, y down
  trigger(at, now = this.last || performance.now()) {
    if (this.playing) return false;
    if (at) this.hand = at;
    this.fx.trigger({ ...this.hand, aspect: this.c.w / this.c.h, seed: (now | 0) || 1 }); this.t0 = now; this.c.resetMask(); this.phase = '';
    this.emit('start', this.effect.timeline(0, this.settings)); return true;
  }
  look(src, now, w, h) {
    const hands = this.tracker.detectHands(src, now, w, h); let best = null, score = 0;
    for (const hand of hands) { const s = this.sign.score(hand); if (s > score) { score = s; best = hand; } }
    this.score = score; this.handsSeen = hands.length;
    if (best) this.hand = this.c.toOutput(this.sign.anchor(best), this.settings.mirror);
    return score;
  }
  frame(src, sw, sh, now) {
    const s = this.settings, c = this.c, time = now / 1000, clock = () => performance.now(), a = clock(); this.last = now; this.n++;
    c.upload(src, sw, sh); c.drawVideo(s.mirror); const b = clock();
    // Hands: every second frame. While an effect plays the sign is not needed.
    if (this.tracker && s.sign && !this.playing && this.n % 2 === 0) {
      const r = this.hold.update(this.look(src, now, sw, sh), now); this.progress = r.progress;
      if (r.fired) this.trigger(null, now);
    }
    const d = clock(); let q = LEVELS[s.quality === 'auto' ? this.level : +s.quality], tl = null, e = d;
    if (this.playing) {
      const t = (now - this.t0) / 1000; tl = this.effect.timeline(t, s);
      if (tl.phase === 'done') { this.stop(); tl = null; this.hold.update(0, now); }
      else {
        if (tl.phase !== this.phase) this.emit('phase', this.phase = tl.phase);
        if (this.tracker && (c.fresh || this.n % q.segEvery === 0)) { const m = this.tracker.segment(src, now); if (m) c.setMask(m, s.mirror); }
        e = clock();
        c.effect(this.fx, { tl, t, time, hand: this.hand, quality: q, intensity: s.intensity });
      }
    }
    if (!tl) c.plain();
    const f = clock(); this.stage = { upload: b - a, hands: d - b, mask: e - d, draw: f - e, total: f - a };
    if (s.quality === 'auto' && this.playing) this.adapt(now);
    this.prev = now;
  }
  // Follow the real frame rate: drop a step when frames come late, climb back slowly.
  adapt(now) {
    if (this.prev) this.cost += (Math.min(200, now - this.prev) - this.cost) * 0.06;
    if (now < (this.nextStep || 0)) return;
    if (this.cost > 44 && this.level > 0) { this.level--; this.nextStep = now + 1500; }
    else if (this.cost < 36 && this.stage.total < 12 && this.level < 2) { this.level++; this.nextStep = now + 4000; }
  }
}
