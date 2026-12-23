// node test/app.e2e.mjs <camera.mjpeg> <shot.png>   The real app with a fake camera: sign -> trigger -> all phases -> plain picture. Measures speed and flashes.
import { start } from '../server.mjs'; import { launch, watch } from './browser.mjs'; import assert from 'node:assert';
const [, , cam, shot] = process.argv, s = await start(), url = `http://localhost:${s.address().port}/`;
const b = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${cam}`]);
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage(), errs = watch(p), away = []; await ctx.route(u => !['localhost', '127.0.0.1'].includes(u.hostname), r => { away.push(r.request().url()); r.abort(); });
await p.goto(url + '?effect=gilded-hollow&hold=3'); await p.screenshot({ path: shot.replace('.png', '-intro.png') }); await p.click('#start'); await p.waitForFunction(() => window.engine, null, { timeout: 60000 });
await p.evaluate(() => {
  const e = engine, gl = e.c.gl, px = new Uint8Array(4 * 64 * 36), small = new OffscreenCanvas(64, 36), g = small.getContext('2d', { willReadFrequently: true }), f = e.frame.bind(e); window.log = []; window.phases = [];
  const on = e.listeners.phase; e.on('phase', x => { phases.push(x); on(x); });
  e.frame = (...a) => { f(...a); g.drawImage(e.c.canvas, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let y = 0; for (let i = 0; i < d.length; i += 4) { const l = v => (v / 255) ** 2.2; y += .2126 * l(d[i]) + .7152 * l(d[i + 1]) + .0722 * l(d[i + 2]); } log.push({ t: a[3], y: y / 2304, phase: e.playing ? e.phase : 'idle', level: e.level, ...e.stage }); };
});
await p.waitForFunction(() => phases.includes('burst'), null, { timeout: 40000 }); await p.waitForFunction(() => engine.phase === 'world' && engine.playing, null, { timeout: 20000 }); await p.waitForTimeout(600); await p.screenshot({ path: shot });
await p.waitForFunction(() => phases.at(-1) === 'idle', null, { timeout: 30000 });
const { log, phases, gpu } = await p.evaluate(() => { const x = engine.c.gl.getExtension('WEBGL_debug_renderer_info'); return { log, phases, gpu: engine.c.gl.getParameter(x.UNMASKED_RENDERER_WEBGL) }; });
const play = log.filter(l => l.phase !== 'idle'), avg = k => (play.reduce((a, l) => a + l[k], 0) / play.length).toFixed(2), i0 = log.findIndex(l => l.phase !== 'idle');
console.log(gpu); console.log('phases', phases.join(' > ')); console.log('fps while playing', (1000 * (play.length - 1) / (play.at(-1).t - play[0].t)).toFixed(1), 'frames', play.length, 'level', play.at(-1).level);
const med = k => play.map(l => l[k]).sort((a, b) => a - b)[play.length >> 1].toFixed(1), gaps = play.slice(1).map((l, i) => l.t - play[i].t).sort((a, b) => a - b); console.log('median ms: mask', med('mask'), 'total', med('total'), '| gap between frames: median', gaps[gaps.length >> 1].toFixed(0), 'p95', gaps[gaps.length * .95 | 0].toFixed(0), 'worst', gaps.at(-1).toFixed(0)); console.log('ms per frame (CPU side): upload', avg('upload'), 'mask', avg('mask'), 'draw', avg('draw'), 'total', avg('total'), '| hands while idle', (log.slice(0, i0).filter(l => l.hands > .05).reduce((a, l, _, r) => a + l.hands / r.length, 0)).toFixed(2));
// General flash rule: opposing changes of 10% or more in relative luminance, darker state under .80; two make one flash.
let ref = play[0].y, dir = 0, turns = []; for (const l of play) { const d = l.y - ref; if (dir >= 0 ? d < -.1 : d > .1) { dir = Math.sign(d); turns.push(l.t); ref = l.y; } else if (dir > 0 ? l.y > ref : dir < 0 ? l.y < ref : false) ref = l.y; }
let worst = 0; for (const t of turns) worst = Math.max(worst, turns.filter(x => x >= t && x < t + 1000).length); console.log('whole-frame luminance changes over 10%:', turns.length, '; most in one second:', worst, '=', Math.floor(worst / 2), 'flashes; range', Math.min(...play.map(l => l.y)).toFixed(3), Math.max(...play.map(l => l.y)).toFixed(3));
console.log('requests away', away.length, 'page errors', errs.filter(e => !/odml|Content Security/.test(e)));
assert.deepEqual(phases, ['charge', 'hush', 'burst', 'world', 'collapse', 'mend', 'idle']); assert.ok(worst < 6); assert.equal(away.length, 0); await b.close(); s.close();
