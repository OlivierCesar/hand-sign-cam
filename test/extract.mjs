// node test/extract.mjs <image folder> <out.json>  Runs the shipped hand model on each photo and saves landmarks.
import fs from 'node:fs'; import path from 'node:path'; import { start } from '../server.mjs'; import { launch, watch } from './browser.mjs';
const [, , dir, out] = process.argv; const s = await start(); const url = `http://127.0.0.1:${s.address().port}/`;
const b = await launch(); const p = await b.newPage(); const errs = watch(p);
await p.route('**/blank', r => r.fulfill({ body: '<!doctype html>', contentType: 'text/html' })); await p.goto(url + 'blank');
await p.route('**/img/*', r => r.fulfill({ body: fs.readFileSync(path.join(dir, decodeURIComponent(r.request().url().split('/img/')[1]))), contentType: 'image/jpeg' }));
await p.evaluate(async () => { const { Tracker } = await import('/src/tracker.js'); window.T = await Tracker.create({ runningMode: 'IMAGE' }); });
const res = {}; const r5 = v => Math.round(v * 1e5) / 1e5;
for (const f of fs.readdirSync(dir).filter(f => /\.(jpe?g|png|img)$/i.test(f))) {
  try {
    res[f] = await p.evaluate(async f => { const im = new Image(); im.src = '/img/' + encodeURIComponent(f); await im.decode(); const k = Math.min(1, 1280 / Math.max(im.width, im.height)); const c = new OffscreenCanvas(im.width * k, im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return T.detectHands(c, 0, c.width, c.height); }, f);
    for (const h of res[f]) for (const k of ['image', 'world']) h[k] = h[k].map(q => [r5(q.x), r5(q.y), r5(q.z)]);
  } catch (e) { console.log(f, e.message.split('\n')[0]); }
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(Object.keys(res).length, 'photos;', Object.values(res).filter(h => h.length).length, 'with a hand;', errs.length, 'page errors', errs[0] || '');
await b.close(); s.close();
