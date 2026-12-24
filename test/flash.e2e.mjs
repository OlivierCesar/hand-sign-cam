// node test/flash.e2e.mjs <photo.jpg> [effect id]   Every registered effect, normal and reduced flash: flashes per second and frame time.
// WCAG 2.3.1 general flash: a pair of opposing changes of 10% or more in relative luminance, darker state below .80,
// over a quarter of the picture. The picture is split in 16 x 9 cells; limit: 3 flashes in any second.
import { start } from '../server.mjs'; import { launch, watch, serveFile } from './browser.mjs';
const s = await start(), url = `http://127.0.0.1:${s.address().port}/`, b = await launch(), p = await b.newPage(), errs = watch(p); let bad = 0;
await p.route('**/blank', r => r.fulfill({ body: '<!doctype html><canvas id=c></canvas>', contentType: 'text/html' })); await serveFile(p, '**/photo.jpg', process.argv[2]); await p.goto(url + 'blank');
const rows = await p.evaluate(async only => {
  const [{ Tracker }, { Engine }, { effects }] = await Promise.all(['tracker', 'engine', 'effects/index'].map(f => import(`/src/${f}.js`))), tracker = await Tracker.create(), out = [];
  const im = new Image(); im.src = '/photo.jpg'; await im.decode(); const k = new OffscreenCanvas(1280, 720), z = Math.max(1280 / im.width, 720 / im.height); k.getContext('2d').drawImage(im, 0, 0, im.width * z, im.height * z);
  const small = new OffscreenCanvas(16, 9), g = small.getContext('2d', { willReadFrequently: true }), lin = v => (v / 255) ** 2.2; let T = 1000;
  const e = new Engine(document.getElementById('c'), { effect: effects[0], tracker, settings: { mirror: false, quality: '3', sign: false, hold: 4 } }), gl = e.c.gl, one = new Uint8Array(4);
  for (const fx of effects.filter(x => !only || x.id === only)) for (const calm of [false, true]) {
    e.settings.calm = calm; if (e.effect !== fx) e.setEffect(fx); e.frame(k, 1280, 720, T += 33); e.trigger({ x: .4, y: .45 }, T); const cells = Array.from({ length: 144 }, () => []), ms = []; let whole = []; const t0 = T;
    while (e.playing) { const a = performance.now(); e.frame(k, 1280, 720, T += 1000 / 30); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); ms.push(performance.now() - a); g.drawImage(e.c.canvas, 0, 0, 16, 9); const d = g.getImageData(0, 0, 16, 9).data; let m = 0; for (let i = 0; i < 144; i++) { const y = .2126 * lin(d[i * 4]) + .7152 * lin(d[i * 4 + 1]) + .0722 * lin(d[i * 4 + 2]); cells[i].push(y); m += y / 144; } whole.push(m); }
    const turns = ys => { let lo = ys[0], hi = ys[0], dir = 0; const at = []; ys.forEach((y, i) => { if (dir <= 0) { lo = Math.min(lo, y); if (y - lo >= .1 && lo < .8) { at.push(i); dir = 1; hi = y; } } if (dir >= 0) { hi = Math.max(hi, y); if (hi - y >= .1 && y < .8) { at.push(i); dir = -1; lo = y; } } }); return at; };
    const all = cells.map(turns), n = whole.length; let most = 0, area = 0; for (let i = 0; i < n; i++) { const c = all.map(t => Math.floor(t.filter(x => x >= i && x < i + 30).length / 2)).sort((a, b) => b - a); most = Math.max(most, c[35]); area = Math.max(area, c.filter(v => v > 3).length / 144); }
    ms.sort((a, b) => a - b); out.push({ effect: fx.id, calm, flashesPerSecond: most, areaOver3: +(area * 100).toFixed(1) + '%', biggestStep: +Math.max(...whole.slice(1).map((y, i) => Math.abs(y - whole[i]))).toFixed(3), msMedian: +ms[n >> 1].toFixed(1), msP95: +ms[n * .95 | 0].toFixed(1) });
  }
  return out;
}, process.argv[3] || '');
console.table(rows); for (const r of rows) if (r.flashesPerSecond > 3) bad++; console.log('page errors', errs.length, errs[0] || ''); await b.close(); s.close(); process.exitCode = bad ? 1 : 0;
