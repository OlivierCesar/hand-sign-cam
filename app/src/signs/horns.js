import { measure } from './crossed-fingers.js';
import { toPixels } from './geometry.js';

// Horns: index and little finger straight up, middle and ring folded. The thumb may be anywhere.
export const id = 'horns';
export const label = 'Index and little finger up';

const ramp = (v, bad, good) => Math.max(0, Math.min(1, (v - bad) / (good - bad)));

export function parts(w, f) {
  return {
    straightIndex: ramp(w.bend.index, 95, 60),
    straightPinky: ramp(w.bend.pinky, 95, 60),
    longIndex: ramp(w.reach.index, 1.3, 1.55),
    longPinky: ramp(w.reach.pinky, 1.2, 1.42),
    middleFolded: ramp(w.reach.middle, 1.6, 1.25),
    ringFolded: ramp(w.reach.ring, 1.5, 1.2),
    apart: ramp(Math.min(w.reach.index, w.reach.pinky) - Math.max(w.reach.middle, w.reach.ring), 0.05, 0.3),
    seen: ramp(Math.min(f.reach.index, f.reach.pinky) - Math.max(f.reach.middle, f.reach.ring), 0, 0.2), // also visible in the flat picture
  };
}
// hand: { image: 21 points 0..1, world: 21 points in metres, w, h }. Returns 0..1: the weakest condition wins.
export function score(hand) { return Math.min(...Object.values(parts(measure(hand.world), measure(toPixels(hand.image, hand.w, hand.h))))); }
// The technique gathers just above the index fingertip.
export const anchor = ({ image: p }) => ({ x: p[8].x + (p[8].x - p[6].x) * 0.5, y: p[8].y + (p[8].y - p[6].y) * 0.5 });
