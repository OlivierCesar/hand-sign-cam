// node test/both-signs.e2e.mjs <camera.mjpeg> <expected effect id> <shot-prefix>   The app with its default settings and a fake camera: which effect does the sign start, and does it play to the end?
import { start } from '../server.mjs'; import { launch, watch } from './browser.mjs'; import assert from 'node:assert';
const [, , cam, want, shot] = process.argv, s = await start(), b = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', `--use-file-for-fake-video-capture=${cam}`]);
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errs = watch(p); await p.goto(`http://localhost:${s.address().port}/?hold=3&sound=1`); await p.click('#start'); await p.waitForFunction(() => window.engine, null, { timeout: 60000 });
await p.waitForFunction(() => engine.playing, null, { timeout: 25000, polling: 30 });
const r = await p.evaluate(async shot => {
  const e = engine, id = e.live.effect.id, seen = [], n0 = e.n, c0 = performance.now(), pics = [], grab = () => pics.push([seen.at(-1).phase + (pics.length), e.c.canvas.toDataURL('image/jpeg', .85)]); let next = 0;
  while (e.playing) { const now = performance.now(); if (seen.at(-1)?.phase !== e.phase && e.phase) { seen.push({ phase: e.phase, ms: Math.round(now - c0), right: e.tips?.right && [+e.tips.right.x.toFixed(2), +e.tips.right.y.toFixed(2)], left: e.tips?.left && [+e.tips.left.x.toFixed(2), +e.tips.left.y.toFixed(2)] }); next = now + 450; } if (shot && next && now > next) { next = 0; grab(); } await new Promise(r => setTimeout(r, 15)); }
  return { id, seen, fps: Math.round((e.n - n0) / (performance.now() - c0) * 1000), level: e.level, face: !!e.look2, said: window.said, pics };
}, shot);
if (shot) { const fs = await import('node:fs'); for (const [n, d] of r.pics) fs.writeFileSync(`${shot}-${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); await p.screenshot({ path: shot + '-app.png' }); } delete r.pics; delete r.face;
const bad = errs.filter(e => !/404|odml|Fetch API/.test(e)); console.log(JSON.stringify(r, null, 1).replace(/\n\s{3,}/g, ' '), 'errors', bad); await b.close(); s.close();
assert.equal(r.id, want); assert.ok(r.seen.length >= 5); assert.equal(bad.length, 0);
