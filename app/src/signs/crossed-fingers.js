import { sub, dot, len, norm, dist, bend, FINGERS, toPixels } from './geometry.js';

// Crossed fingers: index and middle straight and crossed, ring and pinky folded.
//
// The main idea: measure where the index sits relative to the middle finger along the knuckle line
// (index knuckle -> pinky knuckle). At the knuckles that gap is always one way. When the fingers cross,
// the gap at the tips flips sign. Dividing by palm size makes it independent of distance, and measuring
// along the hand's own axis makes it independent of tilt, mirroring and left/right hand.
export const id = 'crossed-fingers';
export const label = 'Crossed fingers';

const ramp = (v, bad, good) => Math.max(0, Math.min(1, (v - bad) / (good - bad)));

export function measure(p) {
  const palm = dist(p[0], p[9]) || 1e-9;
  const across = sub(p[17], p[5]);
  const side = norm(across);
  const gap = (a, b) => dot(sub(p[b], p[a]), side) / palm; // + = index on its natural side
  const knuckleGap = gap(5, 9);
  const reach = f => dist(p[0], p[f[3]]) / palm;
  const f = FINGERS;
  return {
    tipGap: gap(8, 12), dipGap: gap(7, 11), pipGap: gap(6, 10), knuckleGap,
    tipDist: dist(p[8], p[12]) / palm,
    bend: { index: bend(p, f.index), middle: bend(p, f.middle), ring: bend(p, f.ring), pinky: bend(p, f.pinky) },
    reach: { index: reach(f.index), middle: reach(f.middle), ring: reach(f.ring), pinky: reach(f.pinky) },
    thumb: dist(p[4], p[13]) / palm,
    width: len(across) / palm,
  };
}

// Folding is judged on the 3D view (safe when the hand tilts). Crossing uses both views added together:
// on real photos the sum separates "crossed" from "side by side" better than either view alone.
export function parts(world, flat) {
  const cross = world.tipGap + flat.tipGap;
  return {
    straightIndex: ramp(world.bend.index, 95, 65),
    straightMiddle: ramp(world.bend.middle, 95, 65),
    long: ramp(Math.min(world.reach.index, world.reach.middle), 1.25, 1.5),
    crossed: ramp(cross, 0.1, -0.02),
    close: ramp(world.tipDist, 0.55, 0.38),
    ringFolded: ramp(world.reach.ring, 1.45, 1.2),
    pinkyFolded: ramp(world.reach.pinky, 1.4, 1.15),
  };
}

// hand: { image: 21 points 0..1, world: 21 points in metres, w, h }. Returns 0..1: the weakest condition wins.
export function score(hand) {
  const p = parts(measure(hand.world), measure(toPixels(hand.image, hand.w, hand.h)));
  return Math.min(...Object.values(p));
}

// Where the effect starts: between the two fingertips, in 0..1 image space.
export const anchor = hand => ({ x: (hand.image[8].x + hand.image[12].x) / 2, y: (hand.image[8].y + hand.image[12].y) / 2 });
