import { measure } from './crossed-fingers.js';
import { bend, dist, toPixels } from './geometry.js';

// Thumb and pinky out, the three middle fingers folded ("call me").
export const id = 'thumb-pinky';
export const label = 'Thumb and pinky out';
export const holdMs = 450;
const ramp = (v, bad, good) => Math.max(0, Math.min(1, (v - bad) / (good - bad)));
const thumbOut = p => dist(p[4], p[5]) / (dist(p[0], p[9]) || 1e-9); // thumb tip to index knuckle, in palm lengths
export function parts(hand) {
  const flat = toPixels(hand.image, hand.w, hand.h), w = measure(hand.world), f = measure(flat), mid = m => Math.max(m.reach.index, m.reach.middle, m.reach.ring);
  return {
    pinky: ramp(w.bend.pinky, 110, 70), long: ramp(w.reach.pinky, 1.15, 1.35), folded: ramp(mid(w), 1.45, 1.2),
    apart: ramp(w.reach.pinky - mid(w), 0.02, 0.22), seen: ramp(f.reach.pinky - mid(f), 0, 0.2),
    thumb: ramp(thumbOut(hand.world), 0.3, 0.55), thumbSeen: ramp(thumbOut(flat), 0.35, 0.55), thumbStraight: ramp(bend(hand.world, [1, 2, 3, 4]), 95, 60),
  };
}
export const score = hand => Math.min(...Object.values(parts(hand)));
export const anchor = ({ image: p }) => ({ x: p[9].x, y: p[9].y });
