// Turns a noisy per-frame score into one clean trigger: hold, hysteresis, cooldown.
export class HoldTrigger {
  constructor({ on = 0.5, off = 0.25, holdMs = 300, graceMs = 120, cooldownMs = 1500 } = {}) {
    Object.assign(this, { on, off, holdMs, graceMs, cooldownMs });
    this.reset();
  }
  reset() { this.since = null; this.lastGood = 0; this.armed = true; this.blockedUntil = -Infinity; }
  // Returns { progress: 0..1, fired: boolean }.
  update(score, now) {
    const good = this.since === null ? score >= this.on : score >= this.off;
    if (good) { this.lastGood = now; if (this.since === null) this.since = now; }
    else if (this.since !== null && now - this.lastGood > this.graceMs) { this.since = null; }
    if (this.since === null && score < this.off) this.armed = true; // the hand must let go before it can fire again
    if (this.since === null || !this.armed || now < this.blockedUntil) return { progress: 0, fired: false };
    const progress = Math.min(1, (now - this.since) / this.holdMs);
    if (progress < 1 || !good) return { progress, fired: false };
    this.armed = false; this.blockedUntil = now + this.cooldownMs;
    return { progress: 1, fired: true };
  }
}
