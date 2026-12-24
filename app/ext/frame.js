import { Tracker } from '../src/tracker.js'; import { Engine } from '../src/engine.js'; import { effects } from '../src/effects/index.js'; import { Sound } from '../src/sound.js'; import * as voice from '../src/voice.js'; import { RoomVideo } from '../src/room.js';
let tracker, owner = null, tap = null, mic = false; const engines = new Set(), snd = self.snd = new Sound(effects);
const pick = s => effects.find(x => x.id === s.effect) || effects[0];
const wake = () => { if (snd.on && !snd.running) snd.ready(); if (mic && snd.ctx && !tap) listen(); };
// What the extension's menu shows. The time lets it notice when no camera is running any more.
const tell = (state, fps = 0) => chrome.storage.local.set({ status: { state, fps, at: Date.now() } }).catch(() => {});
// For "Let the call hear it": copy what is playing and send it to the page, which adds it to the microphone. Silence is not sent.
function listen() {
  tap = snd.ctx.createMediaStreamDestination(); snd.master.connect(tap); const r = new MediaStreamTrackProcessor({ track: tap.stream.getAudioTracks()[0] }).readable.getReader(); let quiet = 99;
  (async () => { for (;;) { const { value: d, done } = await r.read(); if (done) return; const pcm = []; for (let i = 0; i < Math.min(2, d.numberOfChannels); i++) { const x = new Float32Array(d.numberOfFrames); d.copyTo(x, { planeIndex: i, format: 'f32-planar' }); pcm.push(x); } const rate = d.sampleRate; d.close();
    quiet = pcm.some(x => x.some(v => Math.abs(v) > 1e-4)) ? 0 : quiet + 1; if (mic && owner && quiet < 20) owner.port.postMessage({ pcm, rate }, pcm.map(x => x.buffer)); } })().catch(console.error);
}
addEventListener('message', async e => {
  const port = e.ports[0]; if (e.data !== 'port' || !port) return;
  tell('loading'); const s = await chrome.storage.local.get(), canvas = new OffscreenCanvas(1280, 720); let eng; snd.on = s.sound !== false; mic = !!s.mic; wake();
  try { tracker ||= Tracker.create(); eng = new Engine(canvas, { effect: pick(s), effects, tracker: await tracker, settings: { ...s.settings, mirror: false, reel: s.reel !== false } }); } catch (err) { console.error(err); return; }
  // A meeting can open the camera twice (preview and call). Only one of them may make sound at a time.
  const mine = () => owner?.eng === eng, taken = () => owner && !mine() && owner.eng.playing && performance.now() - owner.eng.last < 1000;
  eng.on('start', x => { if (taken()) return; owner = { eng, port }; snd.start(x); }); eng.on('phase', p => { if (mine()) snd.phase(p, eng); }); eng.talk = () => mine() && snd.on && snd.running ? voice.talk() : 0;
  { const film = new RoomVideo(); film.load().then(ok => { if (ok) eng.film = film; }).catch(console.error); } // one each: preview and call may play at different times
  engines.add(eng); let last = 0, n = 0, told = 0, frames = 0;
  port.onmessage = ({ data }) => {
    const now = Math.max(last + 1, performance.now()); last = now; if (n++ % 30 === 0) wake();
    frames++; if (now - told > 1000) { tell(eng.playing ? 'playing' : 'ready', told ? Math.round(frames * 1000 / (now - told)) : 0); told = now; frames = 0; }
    try { eng.frame(data.bmp, data.bmp.width, data.bmp.height, now); data.bmp.close(); const bmp = canvas.transferToImageBitmap(); port.postMessage({ bmp, ts: data.ts }, [bmp]); }
    catch (err) { console.error(err); port.close(); }
  };
  port.postMessage({ ready: true }); document.title = 'ready';
});
chrome.storage.onChanged.addListener(ch => {
  if (ch.sound) { snd.on = ch.sound.newValue; if (!snd.on) snd.stop(); } if (ch.mic) mic = ch.mic.newValue; wake();
  if (ch.room && engines.size) setTimeout(() => { let ok = false; for (const e of engines) if (performance.now() - e.last < 1000) ok = e.saveRoom() || ok; if (ok) chrome.storage.local.set({ reel: false }); chrome.storage.local.set({ roomSaved: { ok, at: Date.now() } }); }, 5000);
  for (const e of engines) { if (ch.settings) Object.assign(e.settings, ch.settings.newValue, { mirror: false }); if (ch.reel) e.settings.reel = ch.reel.newValue; if (ch.effect) e.setEffect(pick({ effect: ch.effect.newValue })); if (ch.fire) e.trigger({ x: 0.5, y: 0.45 }); }
});
