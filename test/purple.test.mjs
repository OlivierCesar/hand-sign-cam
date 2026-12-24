// Hollow Purple is led by the hands: what happens when they touch, hide each other, or leave.
import test from 'node:test'; import assert from 'node:assert'; import { drive } from '../app/src/effects/hollow-purple.js';
const hand = (x, lost = 0) => ({ x, y: 0.5, lost });
function play(tipsAt, seconds = 30) {
  const d = drive({ at: { x: 0.7, y: 0.5 }, live: true }), seen = {}; let last = null, jump = 0;
  for (let t = 0; t < seconds; t += 1 / 30) { const r = d.step(1 / 30, tipsAt(t), {}); seen[r.phase] ??= t; if (r.phase === 'done') break; // from 'after' on, light covers the whole picture and the sphere is already behind the lens
    if (last) jump = Math.max(jump, ...(r.after ? [] : ['red', 'blue', 'purple']).map(k => Math.abs(r[k].r - last[k].r)), Math.abs(r.dark - last.dark)); last = r; }
  return { seen, jump };
}
test('waits for the fingers, then merges and fires, with no sudden change of size', () => {
  const { seen, jump } = play(t => { const k = Math.min(1, Math.max(0, (t - 6) / 1.5)); return { right: hand(0.7 - 0.18 * k), left: hand(0.3 + 0.18 * k) }; });
  assert.ok(seen.merge > 6.5 && seen.merge < 7.6, 'merge at ' + seen.merge); assert.ok(seen.beam > seen.purple && seen.done > seen.after); assert.ok(jump < 0.04, 'jump ' + jump);
});
test('locks before it fires: the start point ignores the hand, and the room does not shake while merging', () => {
  const d = drive({ at: { x: 0.7, y: 0.5 }, live: true }), at = []; let r;
  for (let t = 0; t < 12; t += 1 / 30) { const k = Math.min(1, Math.max(0, (t - 3) / 1)), wave = 0.03 * Math.sin(t * 9); r = d.step(1 / 30, { right: hand(0.7 - 0.18 * k + wave), left: hand(0.3 + 0.18 * k) }, {}); if (r.phase === 'merge' || r.phase === 'hold') assert.equal(r.shake, 0); if (r.phase === 'beam') at.push(r.purple.x); }
  assert.ok(at.length > 15); assert.equal(new Set(at).size, 1);
});
test('one finger lights one sphere, the other finger lights the second', () => {
  for (const [a, b, A, B] of [['right', 'left', 'red', 'blue'], ['left', 'right', 'blue', 'red']]) {
    const d = drive({ at: { x: 0.7, y: 0.5 }, live: true }), x = { right: 0.75, left: 0.25 }; let r;
    for (let t = 0; t < 4; t += 1 / 30) r = d.step(1 / 30, { [a]: hand(x[a]) }); assert.equal(r.phase, 'red'); assert.ok(r[A].r > 0.05); assert.equal(r[B].r, 0); assert.equal(r.join, 0);
    for (let t = 0; t < 2; t += 1 / 30) r = d.step(1 / 30, { [a]: hand(x[a]), [b]: hand(x[b]) }); assert.equal(r.phase, 'hold'); assert.ok(r[A].r > 0.05 && r[B].r > 0.05);
  }
});
test('one finger, then put down: fades out', () => { const { seen } = play(t => ({ right: hand(0.7, Math.max(0, t - 2)) })); assert.ok(!seen.blue); assert.ok(seen.done < 5, 'done at ' + seen.done); });
test('waits for a spoken clip: fires 2.3 s after the talking ends', () => {
  const d = drive({ live: false }); let fired = 0; for (let t = 0; t < 20 && !fired; t += 1 / 30) if (d.step(1 / 30, null, { talk: Math.max(0, 9.1 - t) }).phase === 'beam') fired = t;
  assert.ok(Math.abs(fired - 11.4) < 0.1, 'fired at ' + fired);
});
test('touching fingers hide one hand: still merges', () => { const { seen } = play(t => ({ right: hand(t < 4 ? 0.7 : 0.56), left: hand(t < 4 ? 0.3 : 0.44, Math.max(0, t - 4.5)) })); assert.ok(seen.purple); });
test('hands put down before touching: fades out, does not fire', () => { const { seen } = play(t => ({ right: hand(0.7, Math.max(0, t - 3)), left: hand(0.3, Math.max(0, t - 3)) })); assert.ok(!seen.merge); assert.ok(seen.done < 7, 'done at ' + seen.done); });
