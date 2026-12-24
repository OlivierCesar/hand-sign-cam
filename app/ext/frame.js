import { Tracker } from '../src/tracker.js'; import { Engine } from '../src/engine.js'; import { effects } from '../src/effects/index.js';
let tracker; const engines = new Set();
const pick = s => effects.find(x => x.id === s.effect) || effects[0];
addEventListener('message', async e => {
  const port = e.ports[0]; if (e.data !== 'port' || !port) return;
  const s = await chrome.storage.local.get(), canvas = new OffscreenCanvas(1280, 720); let eng;
  try { tracker ||= Tracker.create(); eng = new Engine(canvas, { effect: pick(s), effects, tracker: await tracker, settings: { ...s.settings, mirror: false } }); } catch (err) { console.error(err); return; }
  engines.add(eng); let last = 0;
  port.onmessage = ({ data }) => {
    const now = Math.max(last + 1, performance.now()); last = now;
    try { eng.frame(data.bmp, data.bmp.width, data.bmp.height, now); data.bmp.close(); const bmp = canvas.transferToImageBitmap(); port.postMessage({ bmp, ts: data.ts }, [bmp]); }
    catch (err) { console.error(err); port.close(); }
  };
  port.postMessage({ ready: true }); document.title = 'ready';
});
chrome.storage.onChanged.addListener(ch => { for (const e of engines) { if (ch.settings) Object.assign(e.settings, ch.settings.newValue, { mirror: false }); if (ch.effect) e.setEffect(pick({ effect: ch.effect.newValue })); if (ch.fire) e.trigger({ x: 0.5, y: 0.45 }); } });
