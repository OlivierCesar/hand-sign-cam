// MediaPipe tries to send usage metrics to Google. The content policy must stop it, and the models must still run.
import test from 'node:test'; import assert from 'node:assert'; import { start, CSP } from '../server.mjs'; import { launch } from './browser.mjs';
for (const policy of [true, false]) test(policy ? 'policy on: nothing leaves' : 'control, policy off: is the attempt visible?', { timeout: 60000 }, async () => {
  const s = await start(), url = `http://127.0.0.1:${s.address().port}/`, b = await launch(), ctx = await b.newContext(), p = await ctx.newPage(); const out = [], blocked = [];
  await ctx.route(u => u.hostname !== '127.0.0.1', r => { out.push(new URL(r.request().url()).host); return r.abort(); });
  p.on('console', m => /Content Security Policy/.test(m.text()) && blocked.push(m.text()));
  await p.route('**/blank', r => r.fulfill({ body: '<!doctype html>', contentType: 'text/html', headers: policy ? { 'Content-Security-Policy': CSP } : {} })); await p.goto(url + 'blank');
  const masks = await p.evaluate(async () => { const { Tracker } = await import('/src/tracker.js'); const t = await Tracker.create(); const c = new OffscreenCanvas(640, 360); c.getContext('2d').fillRect(0, 0, 640, 360); let n = 0; for (let i = 1; i < 30; i++) { t.detectHands(c, i * 33, 640, 360); n += t.segment(c, i * 33) ? 1 : 0; } t.close(); await new Promise(r => setTimeout(r, 3000)); return n; });
  await b.close(); s.close(); console.log(policy ? 'on' : 'off', { masks, requestsOut: [...new Set(out)], blockedByPolicy: blocked.length }); assert.equal(masks, 29); if (policy) assert.equal(out.length, 0);
});
