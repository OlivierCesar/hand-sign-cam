// node dev/shots.mjs <photo.jpg> <out-prefix> [effect id] [x,y] [t1,t2,...]   Still pictures of an effect on a test photo, no webcam.
import fs from 'node:fs'; import { start } from '../server.mjs'; import { launch, watch, serveFile } from '../test/browser.mjs';
const [, , photo, out, id = '', at = '0.3,0.4', ts = '0.45,0.9,1.4,1.62,1.9,2.5,5,11.2,11.9,12.7'] = process.argv;
const s = await start(), url = `http://127.0.0.1:${s.address().port}/`, b = await launch(), p = await b.newPage(); const errs = watch(p);
await p.route('**/blank', r => r.fulfill({ body: '<!doctype html><canvas id=c></canvas>', contentType: 'text/html' })); await serveFile(p, '**/photo.jpg', photo); await p.goto(url + 'blank');
const info = await p.evaluate(async ({ id, at }) => {
  const [{ Tracker }, { Engine }, { effects }] = await Promise.all(['tracker', 'engine', 'effects/index'].map(f => import(`/src/${f}.js`)));
  const im = new Image(); im.src = '/photo.jpg'; await im.decode(); const k = new OffscreenCanvas(1280, 720), g = k.getContext('2d'), z = Math.max(1280 / im.width, 720 / im.height); g.drawImage(im, (1280 - im.width * z) / 2, (720 - im.height * z) / 2 * (im.height > im.width ? .3 : 1), im.width * z, im.height * z);
  const e = window.E = new Engine(document.getElementById('c'), { effect: effects.find(x => x.id === id) || effects[0], tracker: await Tracker.create(), settings: { mirror: false, quality: '3', sign: false } }); window.K = k;
  e.frame(k, 1280, 720, 1000); e.trigger(at, 1000); window.T = 1000; const x = e.c.gl.getExtension('WEBGL_debug_renderer_info'); return x && e.c.gl.getParameter(x.UNMASKED_RENDERER_WEBGL);
}, { id, at: { x: +at.split(',')[0], y: +at.split(',')[1] } }); console.log(info);
for (const t of ts.split(',').map(Number)) {
  const d = await p.evaluate(t => { while (T < 1000 + t * 1000 - 34) { T += 33; E.frame(K, 1280, 720, T); } E.frame(K, 1280, 720, T = 1000 + t * 1000); return [E.phase, E.c.canvas.toDataURL('image/jpeg', .92)]; }, t);
  fs.writeFileSync(`${out}-${t}.jpg`, Buffer.from(d[1].split(',')[1], 'base64')); console.log(t, d[0]);
}
console.log('errors', errs.slice(0, 5)); await b.close(); s.close();
