// node test/room.e2e.mjs <photo of a person, top left corner empty.jpg>   Do you really vanish? A known room is learned, a person appears in it, and while the effect says "away" the room must show where they were.
import { start } from '../server.mjs'; import { launch, watch, serveFile } from './browser.mjs'; import assert from 'node:assert';
const s = await start(), b = await launch(), p = await b.newPage(), errs = watch(p), url = `http://127.0.0.1:${s.address().port}/`;
await p.route('**/blank', r => r.fulfill({ body: '<!doctype html><canvas id=c></canvas>', contentType: 'text/html' })); await serveFile(p, '**/photo.jpg', process.argv[2]); await p.goto(url + 'blank');
const rows = await p.evaluate(async () => {
  const [{ Tracker }, { Engine }, { effects }] = await Promise.all(['tracker', 'engine', 'effects/index'].map(f => import(`/src/${f}.js`))), tracker = await Tracker.create(), out = [], W = 1280, H = 720;
  const im = new Image(); im.src = '/photo.jpg'; await im.decode(); const mk = () => { const c = new OffscreenCanvas(W, H); return [c, c.getContext('2d')]; }, [room, r] = mk(), [both, g] = mk(), [look, l] = mk();
  r.drawImage(im, 0, 0, im.width * .14, im.height * .3, 0, 0, W, H); // the room: the photo's own top left corner, enlarged. Drawn patterns confuse the person model.
  const z = Math.max(W / im.width, H / im.height); g.drawImage(im, (W - im.width * z) / 2, (H - im.height * z) / 2 * (im.height > im.width ? .3 : 1), im.width * z, im.height * z);
  const diff = (e, want) => { l.drawImage(e.c.canvas, 0, 0); const at = e.live?.effect.id === 'substitution' ? [540, 60, 200, 160] : [540, 260, 200, 300], a = l.getImageData(...at).data, q = want.getImageData(...at).data; let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - q[i]); return +(d / a.length).toFixed(1); };
  for (const fx of effects.filter(x => x.needsRoom)) for (const how of ['saved', 'learned']) {
    const e = new Engine(document.createElement('canvas'), { effect: fx, effects, tracker, settings: { mirror: false, quality: '3', sign: false, hold: 3 } }); let T = (window.T0 = (window.T0 || 1000) + 60000);
    if (how === 'saved') { e.frame(both, W, H, T += 33); e.frame(room, W, H, T += 33); if (!e.saveRoom()) throw new Error('not saved'); } else for (let i = 0; i < 50; i++) e.frame(room, W, H, T += 33);
    e.frame(both, W, H, T += 33); const before = diff(e, g); e.trigger({ x: .5, y: .5 }, T); let away = 0, corner = 0, n = 0; while (e.playing) { e.frame(both, W, H, T += 33); if (e.phase === 'away' && ++n === 30) { away = diff(e, r); l.drawImage(e.c.canvas, 0, 0); const a = l.getImageData(1080, 560, 160, 120).data, q = r.getImageData(1080, 560, 160, 120).data; for (let i = 0; i < a.length; i++) corner += Math.abs(a[i] - q[i]) / a.length; } } e.frame(both, W, H, T += 33); out.push({ effect: fx.id, room: how, before, away, corner: +corner.toFixed(1), after: diff(e, g) });
  } return out;
});
console.table(rows); console.log('errors', errs); await b.close(); s.close(); assert.equal(rows.length, 4); assert.equal(errs.length, 0);
for (const r of rows) { assert.ok(r.before < 6 && r.after < 6, 'plain camera before and after'); assert.ok(r.away < 6, 'the room shows where the person was'); if (r.room === 'saved') assert.ok(r.corner < 3, 'with a saved photo the whole picture is the photo'); }
