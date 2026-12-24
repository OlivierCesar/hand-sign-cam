import { Tracker } from './tracker.js'; import { Engine, DEFAULTS } from './engine.js'; import { effects } from './effects/index.js'; import { tiles } from './tiles.js'; import { Sound } from './sound.js'; import * as voice from './voice.js'; import * as room from './room.js';
const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), KEY = 'hand-sign-cam';
const saved = JSON.parse(localStorage.getItem(KEY) || '{}'), calmDefault = matchMedia('(prefers-reduced-motion: reduce)').matches;
const S = { ...DEFAULTS, calm: calmDefault, sound: true, effect: effects[0].id, camera: '', ...saved }, save = () => localStorage.setItem(KEY, JSON.stringify(S));
for (const k of ['effect', 'camera', 'quality']) if (q.has(k)) S[k] = q.get(k);
for (const k of ['calm', 'mirror', 'sound', 'sign']) if (q.has(k)) S[k] = q.get(k) === '1';
for (const k of ['intensity', 'hold']) if (q.has(k) && isFinite(+q.get(k))) S[k] = +q.get(k);
const video = document.createElement('video'); video.muted = true; video.playsInline = true;
let eng, stream; const current = () => effects.find(e => e.id === S.effect) || effects[0];

const clean = on => document.body.classList.toggle('clean', on);
const status = t => { $('status').textContent = t; };
function describe() { $('about').textContent = current().about || ''; }
const snd = new Sound(effects, { on: S.sound, onError: status });
const SLOTS = [['infinite-void', 'clipVoid'], ['hollow-purple', 'clip']]; // one voice clip per effect: effect, field
async function showClip([id, el]) { const f = await voice.clip(id).catch(() => null); $(el + 'Name').textContent = f ? f.name : await voice.mine(id) ? 'Your voice folder' : 'None'; $(el + 'Off').hidden = !f; }
const film = new room.RoomVideo();
async function loadRoom() {
  try { const ok = await film.load(); if (eng) eng.film = ok ? film : null; } catch (e) { await room.pick(null); status(e.message + ' Pick another.'); }
  const f = await room.picked(); $('roomVideoName').textContent = f ? f.name : film.ready ? 'Your room folder' : 'None'; $('roomVideoOff').hidden = !f; $('reelRow').hidden = !film.ready; $('reelName').textContent = film.cue ? 'Friend hits you' : 'Play room video';
}
async function openCamera() {
  stream?.getTracks().forEach(t => t.stop());
  const size = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
  const get = v => navigator.mediaDevices.getUserMedia({ video: v });
  try { stream = await get({ ...size, ...(S.camera ? { deviceId: { exact: S.camera } } : {}) }); } catch (e) { if (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError') throw e; stream = await get(size); }
  video.srcObject = stream; await video.play();
  const list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); $('camera').replaceChildren(...list.map((d, i) => new Option(d.label || `Camera ${i + 1}`, d.deviceId)));
  $('camera').value = stream.getVideoTracks()[0].getSettings().deviceId; stream.getVideoTracks()[0].onended = () => status('Camera stopped. Pick a camera to continue.');
}
let last = 0, shown = 0, count = 0, since = 0;
function draw() {
  if (!eng || video.readyState < 2) return; const now = Math.max(last + 1, performance.now()); last = now;
  eng.frame(video, video.videoWidth, video.videoHeight, now); count++;
  if (now - shown > 120) { shown = now; document.body.dataset.state = eng.playing ? 'playing' : 'ready'; $('meter').firstChild.style.transform = `scaleX(${eng.playing ? 1 : eng.progress})`; if (!eng.playing) status(!S.sign ? 'Hand sign is off' : eng.handsSeen ? 'Hand seen. Make a sign and hold it.' : 'Show your hand'); }
  if (now - since > 1000) { $('perf').textContent = `${Math.round(count * 1000 / (now - since))} fps`; count = 0; since = now; }
}
const loop = () => { draw(); video.requestVideoFrameCallback(loop); };
// Browsers pause drawing in covered windows; a small worker clock keeps the output alive.
const ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)']))); ticker.onmessage = () => { if (performance.now() - last > 90) draw(); };

async function start() {
  document.body.dataset.state = 'loading'; $('start').disabled = true; $('start').textContent = 'Starting'; $('err').textContent = '';
  if (S.sound) snd.ready();
  try {
    if (!navigator.mediaDevices) throw new Error('Open this page at http://localhost, not as a file.');
    await openCamera(); const tracker = await Tracker.create();
    eng = new Engine($('view'), { effect: current(), effects, tracker, settings: S }); eng.settings = S; eng.talk = voice.talk; window.engine = eng; if (film.ready) eng.film = film;
    eng.on('start', x => snd.start(x)); eng.on('phase', p => { snd.phase(p, eng); window.said = snd.said; if (p === 'red') status('Raise your other index finger'); else if (p === 'hold') status('Bring your index fingers together'); else if (p !== 'idle') status(p[0].toUpperCase() + p.slice(1)); });
    describe(); $('intro').hidden = true; $('panel').hidden = false; if (q.get('clean') === '1') clean(true); loop();
  } catch (e) {
    const known = { NotAllowedError: 'The camera is blocked. Allow it from the icon in the address bar, then try again.', NotFoundError: 'No camera found. Plug one in, then try again.', NotReadableError: 'Another app is using the camera. Close it, then try again.' };
    document.body.dataset.state = 'off'; $('err').textContent = known[e.name] || e.message; $('start').disabled = false; $('start').textContent = 'Try again'; console.error(e);
  }
}
S.effect = current().id; // a saved effect may not exist any more
tiles($('effects'), S.effect, id => { S.effect = id; snd.stop(); eng?.setEffect(current()); save(); show(); });
const show = () => { for (const k of ['quality', 'intensity', 'hold']) $(k).value = S[k]; for (const k of ['sign', 'mirror', 'calm', 'sound', 'reel']) $(k).checked = S[k]; $('calm0').checked = S.calm; $('intensityOut').textContent = Math.round(S.intensity * 100) + '%'; $('holdOut').textContent = S.hold + ' s'; describe(); };
for (const k of ['sign', 'mirror', 'calm', 'sound', 'reel']) $(k).onchange = () => { S[k] = $(k).checked; if (k === 'sound') { snd.on = S.sound; if (S.sound) snd.ready(); else snd.stop(); } save(); show(); };
$('calm0').onchange = () => { S.calm = $('calm0').checked; save(); show(); };
for (const k of ['intensity', 'hold']) $(k).oninput = () => { S[k] = +$(k).value; save(); show(); };
$('quality').onchange = () => { S.quality = $('quality').value; save(); };
$('camera').onchange = async () => { S.camera = $('camera').value; save(); try { await openCamera(); } catch (e) { status('That camera did not open. Pick another.'); } };
const fire = () => eng?.trigger(eng.handsSeen ? null : { x: 0.5, y: 0.45 });
for (const slot of SLOTS) {
  const [id, el] = slot;
  $(el).onchange = async () => { const f = $(el).files[0]; if (!f) return; try { snd.ready(); await voice.setClip(id, f); await voice.load(snd.ctx, id); } catch { await voice.setClip(id, null); status('That voice clip could not be read. Pick another.'); } $(el).value = ''; showClip(slot); };
  $(el + 'Off').onclick = async () => { await voice.setClip(id, null); showClip(slot); };
  showClip(slot);
}
$('roomVideo').onchange = async () => { const f = $('roomVideo').files[0]; if (!f) return; await room.pick(f); $('roomVideo').value = ''; loadRoom(); };
$('roomVideoOff').onclick = async () => { await room.pick(null); loadRoom(); };
loadRoom();
// Five seconds to walk out of the picture, then remember the room.
$('room').onclick = () => { let n = 5; $('room').disabled = true; const tick = () => { if (n) { $('room').textContent = `Step out of view: ${n--}`; setTimeout(tick, 1000); return; } const ok = eng?.saveRoom(); if (ok) { save(); show(); } $('room').textContent = ok ? 'Room saved' : 'An effect was playing. Try again'; setTimeout(() => { $('room').textContent = 'Save empty room'; $('room').disabled = false; }, 2500); }; tick(); };
$('fire').onclick = fire; $('start').onclick = start; $('clean').onclick = () => clean(true);
addEventListener('keydown', e => { if (!eng || e.repeat || e.target.matches('input[type=range],select')) return; if (e.code === 'Space') { e.preventDefault(); fire(); } else if (e.key === 'Escape') { eng.stop(); snd.stop(); clean(false); } else if (e.key === 'h' || e.key === 'H') clean(!document.body.classList.contains('clean')); });
show(); if (q.get('clean') === '1') start(); // OBS mode: no clicks needed
