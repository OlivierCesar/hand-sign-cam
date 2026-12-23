// Landmark maths shared by sign modules. Input: 21 points {x,y,z} in one consistent unit.
export const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };
export const dist = (a, b) => len(sub(a, b));
export const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) * 180 / Math.PI;

// Image landmarks are 0..1 on both axes: undo the aspect ratio so lengths are comparable.
export const toPixels = (lm, w, h) => lm.map(p => ({ x: p.x * w, y: p.y * h, z: p.z * w }));

export const FINGERS = { index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };

// Total bend of a finger in degrees (0 = straight), from the wrist to the tip.
export function bend(p, [m, a, b, t]) {
  return angle(sub(p[a], p[m]), sub(p[b], p[a])) + angle(sub(p[b], p[a]), sub(p[t], p[b]));
}
