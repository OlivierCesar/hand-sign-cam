// node test/default.e2e.mjs <camera.mjpeg> <shot.png>   The app as a visitor gets it: default effect, fake camera, sign -> every phase -> plain picture.
import { start } from '../server.mjs'; import { launch, watch } from './browser.mjs'; import assert from 'node:assert';
const [, , cam, shot] = process.argv, s = await start(), url = `http://localhost:${s.address().port}/`;
const b = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${cam}`]);
const mine = e => !/404|odml|Fetch API/.test(e); // the blocked metrics call is expected
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errs = watch(p);
await p.goto(url + '?hold=3'); await p.click('#start'); await p.waitForFunction(() => window.engine, null, { timeout: 60000 });
const name = await p.evaluate(() => { window.seen = []; const on = engine.listeners.phase; engine.on('phase', x => { seen.push(x); on?.(x); }); window.n0 = engine.n; window.c0 = performance.now(); return engine.effect.id; });
const names = await p.evaluate(() => Object.keys(engine.effect.phases)), last = names.at(-1);
await p.waitForFunction(l => seen.includes(l), last, { timeout: 40000, polling: 50 }).catch(() => {});
await p.waitForFunction(() => engine.playing && engine.effect.timeline((engine.last - engine.t0) / 1000, engine.settings).phase === 'void', null, { timeout: 20000 }).catch(() => {});
await p.waitForTimeout(900); await p.screenshot({ path: shot });
const r = await p.evaluate(() => ({ seen, fps: Math.round((engine.n - n0) / (performance.now() - c0) * 1e3), ms: Math.round(engine.stage.total) }));
console.log(name, r, 'errors', errs.filter(mine)); await b.close(); s.close();
for (const n of names) assert(r.seen.includes(n), 'missing phase ' + n); assert(r.seen.includes('idle')); assert.equal(errs.filter(mine).length, 0);
