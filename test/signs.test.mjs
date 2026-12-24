// Real detections, plus tilted and mirrored copies, through the shipped classifier.
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
import { score } from '../app/src/signs/crossed-fingers.js'; import { score as point } from '../app/src/signs/two-index.js'; import { signs } from '../app/src/signs/index.js'; import { HoldTrigger } from '../app/src/signs/hold.js';
const data = JSON.parse(fs.readFileSync(new URL('landmarks.json', import.meta.url)));
const pt = a => a.map(([x, y, z]) => ({ x, y, z }));
// Turn in the image plane and mirror, in pixels, the same way for both views.
function change(h, deg, flip) {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), f = flip ? -1 : 1;
  const r = (p, w, H, cx, cy) => { const x = (p.x - cx) * w * f, y = (p.y - cy) * H; return { x: (x * c - y * s) / w + cx, y: (x * s + y * c) / H + cy, z: p.z }; };
  return { w: h.w, h: h.h, image: pt(h.image).map(p => r(p, h.w, h.h, .5, .5)), world: pt(h.world).map(p => r(p, 1, 1, 0, 0)) };
}
const fires = (d, deg = 0, flip = false) => d.hands.some(h => score(change(h, deg, flip)) >= .5);
const count = (rows, ...a) => rows.filter(d => fires(d, ...a)).length;
for (const set of ['asl', 'flickr']) test(`${set} photos`, () => {
  const rows = data.filter(d => d.set === set), P = rows.filter(d => d.label), N = rows.filter(d => !d.label), seen = P.filter(d => d.hands.length);
  const tp = count(P), fp = count(N), n = N.filter(d => d.hands.length).length;
  console.log(`${set}: true positives ${tp}/${P.length} photos (${seen.length} where the model found a hand); false positives ${fp}/${n} photos with a hand`);
  assert.equal(fp, 0); if (set === 'asl') assert.ok(tp / seen.length >= .85);
});
test('tilt and mirror', () => {
  const P = data.filter(d => d.label && d.hands.length), N = data.filter(d => !d.label && d.hands.length); let tp = 0, fp = 0, n = 0;
  for (const deg of [-60, -30, 0, 30, 60]) for (const flip of [false, true]) { n++; tp += count(P, deg, flip); fp += count(N, deg, flip); }
  console.log(`tilt and mirror: ${tp}/${P.length * n} true positives, ${fp}/${N.length * n} false positives`);
  assert.equal(fp, 0); assert.equal(tp, count(P) * n, 'result must not depend on tilt or mirroring');
});
test('one index finger up', () => {
  // D is an index finger up. L is left out: index up with the thumb out is allowed.
  const hit = (d, deg = 0, flip = false) => d.hands.some(h => point(change(h, deg, flip)) >= .5), P = data.filter(d => d.sign === 'D'), seen = P.filter(d => d.hands.length), N = data.filter(d => !['D', 'L'].includes(d.sign) && d.hands.length);
  const tp = P.filter(d => hit(d)).length, wrong = {}; let fp = 0, tilted = 0; for (const deg of [-60, -30, 0, 30, 60]) for (const flip of [false, true]) { for (const d of N) if (hit(d, deg, flip)) { fp++; wrong[d.sign] = (wrong[d.sign] || 0) + 1; } tilted += P.filter(d => hit(d, deg, flip)).length; }
  console.log(`index up: ${tp}/${P.length} photos (${seen.length} where the model found a hand); wrongly accepted ${fp}/${N.length * 10} with tilt and mirror`, wrong);
  assert.ok(fp / (N.length * 10) < .02); assert.ok(tp / seen.length >= .75); assert.equal(tilted, tp * 10);
});
for (const [id, letter, least] of [['three-up', 'W', .85], ['thumb-pinky', 'Y', .75]]) test(id, () => {
  const s = signs.find(x => x.id === id), hit = (d, deg = 0, flip = false) => d.hands.some(h => s.score(change(h, deg, flip)) >= .5), P = data.filter(d => d.sign === letter && d.hands.length), N = data.filter(d => d.sign !== letter && d.hands.length), wrong = {}; let tp = 0, fp = 0;
  for (const deg of [-60, -30, 0, 30, 60]) for (const flip of [false, true]) { tp += P.filter(d => hit(d, deg, flip)).length; for (const d of N) if (hit(d, deg, flip)) { fp++; wrong[d.sign] = (wrong[d.sign] || 0) + 1; } }
  console.log(`${id}: ${P.filter(d => hit(d)).length}/${P.length} hands; wrongly accepted ${fp}/${N.length * 10} with tilt and mirror`, wrong); assert.ok(tp / (P.length * 10) >= least); assert.ok(fp / (N.length * 10) < .01);
});
test('one hand never makes two signs', () => { for (const d of data) for (const h of d.hands) assert.ok(signs.filter(s => s.score(change(h, 0, false)) >= .5).length < 2, d.sign); });
test('hold trigger', () => {
  const run = f => { const t = new HoldTrigger(); const at = []; for (let ms = 0; ms < 6000; ms += 33) if (t.update(f(ms), ms).fired) at.push(ms); return at; };
  assert.equal(run(ms => ms < 200 ? 1 : 0).length, 0, 'too short');
  const held = run(() => 1); assert.equal(held.length, 1, 'fires once while held'); assert.ok(held[0] >= 300 && held[0] < 400);
  assert.equal(run(ms => ms % 330 < 33 ? 0 : 1).length, 1, 'survives a dropped frame');
  assert.equal(run(ms => ms % 3000 < 1000 ? 1 : 0).length, 2, 'fires again after letting go');
});
