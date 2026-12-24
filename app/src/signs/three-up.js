import { measure } from './crossed-fingers.js';
import { toPixels } from './geometry.js';

// Index, middle and ring finger up, thumb holding the pinky down.
export const id = 'three-up';
export const label = 'Three fingers up';
export const holdMs = 450;
const ramp = (v, bad, good) => Math.max(0, Math.min(1, (v - bad) / (good - bad)));
export function parts(w, f) {
  const up = m => Math.min(m.reach.index, m.reach.middle, m.reach.ring);
  return {
    straight: ramp(Math.max(w.bend.index, w.bend.middle, w.bend.ring), 95, 60), long: ramp(up(w), 1.35, 1.55),
    pinky: ramp(w.reach.pinky, 1.45, 1.2), apart: ramp(up(w) - w.reach.pinky, 0.15, 0.4), seen: ramp(up(f) - f.reach.pinky, 0, 0.2),
    uncrossed: ramp(w.tipGap + f.tipGap, 0, 0.12),
  };
}
export const score = hand => Math.min(...Object.values(parts(measure(hand.world), measure(toPixels(hand.image, hand.w, hand.h)))));
export const anchor = ({ image: p }) => ({ x: p[12].x, y: p[12].y });
