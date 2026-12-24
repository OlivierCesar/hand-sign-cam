import { Compositor } from './compositor.js';
import { signs } from './signs/index.js';
import { HoldTrigger } from './signs/hold.js';
import { readFace } from './awaken.js';

// Quality steps: scale = resolution of the background world, segEvery = person mask every N frames.
const LEVELS = [{ scale: 0.4, detail: false, segEvery: 3 }, { scale: 0.6, detail: false, segEvery: 2 }, { scale: 0.8, detail: true, segEvery: 2 }, { scale: 1, detail: true, segEvery: 1 }];
export const DEFAULTS = { mirror: true, intensity: 1, hold: 8, calm: false, auto: true, quality: 'auto', sign: true, reel: true };

export class Engine {
  constructor(canvas, { w = 1280, h = 720, effect, effects = [], tracker, settings = {} }) {
    this.c = new Compositor(canvas, w, h); this.tracker = tracker; this.settings = { ...DEFAULTS, ...settings };
    this.all = effects; this.made = new Map(); this.level = 2; this.n = 0; this.t0 = null; this.hand = { x: 0.5, y: 0.5 }; this.progress = 0; this.score = 0; this.cost = 30; this.last = 0; this.stage = {};
    this.listeners = {}; this.setEffect(effect);
  }
  on(name, f) { this.listeners[name] = f; }
  emit(name, v) { this.listeners[name]?.(v); }
  // The chosen effect answers to its own sign. Every other sign plays the first effect registered for it.
  setEffect(e) {
    this.stop(); this.effect = e; const used = new Set([e.sign]);
    this.slots = [e, ...this.all.filter(x => !used.has(x.sign) && used.add(x.sign))].map(effect => { const sign = signs.find(s => s.id === effect.sign) || signs[0]; return { effect, sign, hold: new HoldTrigger(sign.holdMs ? { holdMs: sign.holdMs } : {}) }; });
    for (const s of this.slots) { if (!this.made.has(s.effect.id)) { this.made.set(s.effect.id, s.effect.create(this.c.gl)); this.warm(s.effect, this.made.get(s.effect.id)); } s.fx = this.made.get(s.effect.id); }
    this.live = this.slots[0]; this.sign = this.live.sign;
  }
  // Draw a few hidden moments of an effect once, so its shaders are compiled before the first trigger.
  warm(effect, fx) {
    const c = this.c, k = new OffscreenCanvas(64, 36); k.getContext('2d').fillRect(0, 0, 64, 36); c.upload(k, 64, 36); c.drawVideo(false); c.setMask({ data: new Uint8Array(256 * 256 * 2), w: 256, h: 256 }, false);
    fx.trigger({ x: 0.5, y: 0.5, aspect: c.w / c.h, seed: 1 });
    for (const t of effect.warmAt || [0.3, 1.2, 1.8, 4]) c.effect(fx, { tl: effect.timeline(t, this.settings), t, time: t, hand: this.hand, quality: LEVELS[this.level], intensity: 1, face: { v: new Array(20).fill(0.01), sure: 1 } });
    c.plain(); c.gl.finish(); c.resetMask();
  }
  get playing() { return this.t0 !== null; }
  stop() { if (this.playing) this.film?.rewind?.(); this.t0 = null; this.run = null; this.tips = null; this.face = null; this.emit('phase', 'idle'); }
  // at: optional {x, y} in the output picture, 0..1, y down
  trigger(at, now = this.last || performance.now(), slot = this.slots[0]) {
    if (this.playing) return false;
    if (at) this.hand = { x: at.x, y: at.y };
    // A room video with a hit in it: first you just sit there, and the effect starts so that it shows at the hit.
    this.reel = this.settings.reel; const cue = this.cue = this.reel && slot.effect.needsRoom && this.film?.cue || null; this.lead = cue ? Math.max(0, cue.hit - (slot.effect.strike || 0)) : 0; if (cue) this.hand = this.c.toOutput(cue, this.settings.mirror);
    this.live = slot; slot.fx.trigger({ ...this.hand, aspect: this.c.w / this.c.h, seed: (now | 0) || 1 }); this.t0 = now; this.c.resetMask(); this.phase = ''; this.face = null;
    // An effect with a `drive` is led by the hands instead of a fixed clock. Without live hands (Play button) it plays its own script.
    if (at) this.tips = null; this.run = slot.effect.drive ? slot.effect.drive({ at: this.hand, aspect: this.c.w / this.c.h, live: !!this.tips }) : null;
    this.begun = false; if (!this.lead) this.begin(); return true;
  }
  get play() { return this.cue?.away >= 0 ? { ...this.settings, hold: this.cue.away } : this.settings; }
  begin() { this.begun = true; this.emit('start', { effect: this.live.effect, tl: { ...this.live.effect.timeline(0, this.play), hit: this.cue ? this.live.effect.strike || 0 : null } }); }
  // Before the hit: the room video, with you cut out of the live camera on top.
  timeline(t) {
    const fx = this.live.effect, at = t - this.lead; if (!this.lead) return fx.timeline(t, this.play);
    if (at < 0) return { ...fx.timeline(0, this.play), phase: 'wait', t: at, snap: -1, swap: Math.min(1, t / 0.3) };
    if (!this.begun) this.begin(); const tl = fx.timeline(at, this.play); if (at < 1) tl.swap = 1; return tl;
  }
  // Scores every sign on every hand. Returns the slot that has been held long enough, if any.
  look(src, now, w, h) {
    const hands = this.tracker.detectHands(src, now, w, h); this.handsSeen = hands.length; this.score = 0; this.progress = 0; let fired = null;
    for (const slot of this.slots) {
      const all = hands.map(hand => ({ hand, s: slot.sign.score(hand) })).sort((a, b) => b.s - a.s), score = all[0]?.s || 0, best = all[0]?.hand;
      const r = slot.hold.update(score, now); this.score = Math.max(this.score, score);
      if (r.progress > this.progress) this.progress = r.progress;
      if (r.fired && !fired) { fired = slot; if (slot.sign.join) { this.tips = {}; this.live = slot; this.assign([best], now); this.assign(hands, now); this.hand = { ...(this.tips.right || this.tips.left).to }; } else { this.tips = null; this.hand = this.c.toOutput(slot.sign.anchor(best), this.settings.mirror); } }
    }
    return fired;
  }
  // Which hand is which? The first hand is named by the hand model. Checked on a raw, unmirrored picture: its "Right" is your right hand.
  // The second hand joins once it makes the sign too. After that they are told apart by which wrist is further left: fingertips meet, wrists do not.
  assign(hands, now) {
    const T = this.tips, sign = this.live.sign, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), other = k => k === 'right' ? 'left' : 'right';
    const put = (k, h) => { const p = this.c.toOutput(sign.anchor(h), this.settings.mirror), o = T[k]; T[k] = { ...(o || p), to: p, wrist: h.image[0], at: now, lost: 0 }; };
    if (!T.right && !T.left) { if (hands[0]) put(hands[0].side === 'Left' ? 'left' : 'right', hands[0]); return; }
    const two = hands.length > 1 && dist(hands[0].image[0], hands[1].image[0]) >= 0.06;
    if (T.right && T.left) {
      if (two) { const [a, b] = hands.slice(0, 2).sort((x, y) => x.image[0].x - y.image[0].x); put(this.leftmost, a); put(other(this.leftmost), b); }
      else if (hands.length) { const w = hands[0].image[0], k = dist(w, T.right.wrist) <= dist(w, T.left.wrist) ? 'right' : 'left'; if (dist(w, T[k].wrist) < 0.35) put(k, hands[0]); }
      return;
    }
    const k = T.right ? 'right' : 'left', near = hands.slice().sort((a, b) => dist(a.image[0], T[k].wrist) - dist(b.image[0], T[k].wrist));
    if (near[0] && dist(near[0].image[0], T[k].wrist) < 0.35) put(k, near[0]); else return;
    this.joining = two && sign.score(near[1]) >= 0.5 ? (this.joining || 0) + 1 : 0;
    if (this.joining >= 3) { this.joining = 0; put(other(k), near[1]); this.leftmost = near[0].image[0].x < near[1].image[0].x ? k : other(k); }
  }
  // Points arrive every second frame; glide to them so nothing jumps.
  glide(dt, now) { const k = 1 - Math.exp(-dt * 20); for (const n of ['right', 'left']) { const p = this.tips[n]; if (!p) continue; p.x += (p.to.x - p.x) * k; p.y += (p.to.y - p.y) * k; p.lost = (now - p.at) / 1000; } }
  // The face, for the white hair and blue eyes. Fades out when the face is not found.
  look2(src, now) {
    const pts = this.tracker.detectFace(src, now), a = this.c.w / this.c.h, F = this.face ||= { v: null, sure: 0, goal: 0 }; F.goal = pts ? 1 : 0; if (!pts) return;
    const v = readFace(pts, p => { const o = this.c.toOutput(p, this.settings.mirror); return { x: (o.x - 0.5) * a, y: 0.5 - o.y }; });
    if (!F.v) F.v = v; else { const move = Math.hypot(v[17] - F.v[17], v[18] - F.v[18]) / v[19], k = Math.min(1, 0.45 + move * 8); F.v = F.v.map((x, i) => x + (v[i] - x) * k); }
  }
  // Call this when nobody is in view: the picture becomes the photo of the empty room.
  // A new photo switches the room video off (film: { at(seconds) and still() -> { src, w, h } or null, rewind() }).
  saveRoom() { if (this.playing || !this.last) return false; this.c.save(); this.settings.reel = false; return true; }
  // The room while you are gone. Video switched off: your photo, else the video's first picture.
  room(t) { return (this.reel ? this.film?.at(t) : this.c.saved ? null : this.film?.still()) || null; }
  // While an effect that stays on the hand plays: follow the hand nearest to where it was.
  follow(src, now, w, h) {
    let near = null, far = 0.3; for (const hand of this.tracker.detectHands(src, now, w, h)) { const p = this.c.toOutput(this.live.sign.anchor(hand), this.settings.mirror), d = Math.hypot(p.x - this.hand.x, p.y - this.hand.y); if (d < far) { far = d; near = p; } }
    if (near) { const k = Math.min(0.85, 0.35 + far * 6); this.hand = { x: this.hand.x + (near.x - this.hand.x) * k, y: this.hand.y + (near.y - this.hand.y) * k }; }
  }
  frame(src, sw, sh, now) {
    const s = this.settings, c = this.c, time = now / 1000, clock = () => performance.now(), a = clock(); this.last = now; this.n++;
    c.upload(src, sw, sh); c.drawVideo(s.mirror); const b = clock();
    // Hands: every second frame. While an effect plays the sign is not needed.
    if (this.tracker && s.sign && !this.playing && this.n % 2 === 0) {
      const slot = this.look(src, now, sw, sh); if (slot) this.trigger(null, now, slot);
    }
    // Between effects, look at the room about twice a second, so it is known when you vanish.
    if (this.tracker && !this.playing && this.n % 15 === 1 && this.slots.some(x => x.effect.needsRoom)) { const m = this.tracker.segment(src, now); if (m) { c.resetMask(); c.setMask(m, s.mirror); c.learn(); } }
    const d = clock(); let q = LEVELS[s.quality === 'auto' ? this.level : +s.quality], tl = null, e = d;
    if (this.playing) {
      const t = (now - this.t0) / 1000, dt = Math.min(0.4, (now - (this.prev || now)) / 1000); if (this.tips) this.glide(dt, now);
      tl = this.run ? this.run.step(now === this.t0 ? 0 : dt, this.tips, { ...s, talk: this.talk?.() || 0 }) : this.timeline(t);
      if (tl.phase === 'done') { this.stop(); tl = null; for (const x of this.slots) x.hold.update(0, now); }
      else {
        if (tl.phase !== this.phase) this.emit('phase', this.phase = tl.phase);
        if (this.tracker && (c.fresh || this.n % q.segEvery === 0)) { const m = this.tracker.segment(src, now); if (m) { c.setMask(m, s.mirror); if (this.live.effect.needsRoom) c.learn(); } }
        if (tl.follow && this.tracker && s.sign && this.n % 2 === 0 && now !== this.t0) { if (this.tips) this.assign(this.tracker.detectHands(src, now, sw, sh), now); else if (!this.run) this.follow(src, now, sw, sh); }
        if (tl.awake > 0 && this.tracker && (this.n % 2 || !this.face)) this.look2(src, now);
        if (this.face) this.face.sure += (this.face.goal - this.face.sure) * (1 - Math.exp(-dt * 6));
        if (this.live.effect.needsRoom) c.setFilm(this.room(t), s.mirror);
        e = clock();
        c.effect(this.live.fx, { tl, t, time, hand: this.hand, quality: q, intensity: s.intensity, face: this.face?.v ? this.face : null });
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
