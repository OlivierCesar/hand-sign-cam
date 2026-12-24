import { measure } from './crossed-fingers.js';
import { toPixels } from './geometry.js';

// Both index fingers up, one on each hand, the other fingers folded. `pair` tells the engine that two hands must score.
export const id = 'two-index';
export const label = 'Both index fingers up, then touch them';
export const pair = true;

const ramp = (v, bad, good) => Math.max(0, Math.min(1, (v - bad) / (good - bad)));

export function parts(w, f) {
  const others = m => Math.max(m.reach.middle, m.reach.ring, m.reach.pinky);
  return {
    straight: ramp(w.bend.index, 85, 50),
    long: ramp(w.reach.index, 1.3, 1.55),
    folded: ramp(others(w), 1.5, 1.2),
    apart: ramp(w.reach.index - others(w), 0.15, 0.4),
    seen: ramp(f.reach.index - others(f), 0, 0.2), // also visible in the flat picture
  };
}
// One hand. { image: 21 points 0..1, world: 21 points in metres, w, h }. Returns 0..1: the weakest condition wins.
export function score(hand) { return Math.min(...Object.values(parts(measure(hand.world), measure(toPixels(hand.image, hand.w, hand.h))))); }
// The energy gathers just above the fingertip.
export const anchor = ({ image: p }) => ({ x: p[8].x + (p[8].x - p[6].x) * 0.4, y: p[8].y + (p[8].y - p[6].y) * 0.4 });
