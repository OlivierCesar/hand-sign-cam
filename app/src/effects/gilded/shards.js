// Cuts the picture into broken-porcelain pieces around the point of impact.
// Plane coordinates: x in [-aspect, aspect], y in [-1, 1], y up.
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// The same point always moves the same way, so neighbouring pieces keep matching edges.
const warp = (x, y) => [x + 0.020 * Math.sin(y * 9.1 + 1.3) + 0.011 * Math.sin(y * 23 + x * 7), y + 0.020 * Math.sin(x * 8.3 + 4.1) + 0.011 * Math.sin(x * 21 - y * 9)];

export function cut(ox, oy, aspect, seed) {
  const r = rng(seed), sites = [], far = Math.hypot(aspect + Math.abs(ox), 1 + Math.abs(oy)) + 0.1;
  // Rings of pieces: small near the impact, larger away from it.
  for (let rad = 0.05, ring = 0; rad < far; rad *= 1.52, ring++) {
    const n = Math.min(17, 5 + ring * 2), off = r() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = off + (i + (r() - 0.5) * 0.7) / n * 6.283, d = rad * (1 + (r() - 0.5) * 0.4), x = ox + Math.cos(a) * d, y = oy + Math.sin(a) * d;
      if (Math.abs(x) < aspect * 1.12 && Math.abs(y) < 1.12) sites.push([x, y]);
    }
  }
  const tri = [], edge = [], X = aspect * 1.05, Y = 1.05;
  for (const [sx, sy] of sites) {
    let poly = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]];
    for (const [qx, qy] of sites) {
      if (qx === sx && qy === sy) continue;
      const nx = qx - sx, ny = qy - sy, c = (qx * qx + qy * qy - sx * sx - sy * sy) / 2, next = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length], da = a[0] * nx + a[1] * ny - c, db = b[0] * nx + b[1] * ny - c;
        if (da <= 0) next.push(a);
        if ((da < 0) !== (db < 0)) { const t = da / (da - db); next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      });
      poly = next; if (poly.length < 3) break;
    }
    if (poly.length < 3) continue;
    const ring = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06));
      for (let k = 0; k < n; k++) ring.push(warp(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n));
    });
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    const size = Math.max(...ring.map(p => Math.hypot(p[0] - cx, p[1] - cy))), s = [r(), r(), r(), r()], th = 0.02 + 0.02 * s[3], mid = [cx, cy];
    // position(2), rim, z | face (0 front, 1 back, 2 side), centre(2) | seed(4) | size
    const v = (p, rim, z, face) => tri.push(p[0], p[1], rim, z, face, cx, cy, ...s, size);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      v(mid, 0, 0, 0); v(a, 1, 0, 0); v(b, 1, 0, 0); v(mid, 0, -th, 1); v(b, 1, -th, 1); v(a, 1, -th, 1);
      v(a, 1, 0, 2); v(a, 1, -th, 2); v(b, 1, 0, 2); v(b, 1, 0, 2); v(a, 1, -th, 2); v(b, 1, -th, 2);
      for (const c of [0, 1, 2, 2, 1, 3]) edge.push(a[0], a[1], b[0], b[1], c);
    });
  }
  return { tri: new Float32Array(tri), edge: new Float32Array(edge) };
}
