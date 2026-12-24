// node test/both-signs.e2e.mjs <camera.mjpeg> <expected effect id> <shot-prefix>   The app with its default settings and a fake camera: which effect does the sign start?
import { start } from '../server.mjs'; import { launch, watch } from './browser.mjs'; import assert from 'node:assert';
const [, , cam, want, shot] = process.argv, s = await start(), b = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${cam}`]);
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errs = watch(p); await p.goto(`http://localhost:${s.address().port}/?hold=3&sound=1`); await p.click('#start'); await p.waitForFunction(() => window.engine, null, { timeout: 60000 });
await p.waitForFunction(() => engine.playing, null, { timeout: 20000, polling: 30 });
const r = await p.evaluate(async () => { const e = engine, id = e.live.effect.id, seen = [], n0 = e.n, c0 = performance.now(); while (e.playing) { if (seen.at(-1) !== e.phase) seen.push(e.phase); await new Promise(r => setTimeout(r, 15)); } return { id, seen, fps: Math.round((e.n - n0) / (performance.now() - c0) * 1000), level: e.level, hand: e.hand }; });
if (shot) await p.screenshot({ path: shot }); const bad = errs.filter(e => !/404|odml|Fetch API/.test(e)); console.log(r, 'errors', bad); await b.close(); s.close();
assert.equal(r.id, want); assert.deepEqual(r.seen.filter(Boolean).length >= 5, true); assert.equal(bad.length, 0);
