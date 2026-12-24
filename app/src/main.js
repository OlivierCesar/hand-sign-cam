import { Tracker } from './tracker.js'; import { Engine, DEFAULTS } from './engine.js'; import { effects } from './effects/index.js'; import * as voice from './voice.js';
const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), KEY = 'hand-sign-cam';
const saved = JSON.parse(localStorage.getItem(KEY) || '{}'), calmDefault = matchMedia('(prefers-reduced-motion: reduce)').matches;
const S = { ...DEFAULTS, calm: calmDefault, sound: true, effect: effects[0].id, camera: '', ...saved }, save = () => localStorage.setItem(KEY, JSON.stringify(S));
for (const k of ['effect', 'camera', 'quality']) if (q.has(k)) S[k] = q.get(k);
for (const k of ['calm', 'mirror', 'sound', 'sign']) if (q.has(k)) S[k] = q.get(k) === '1';
for (const k of ['intensity', 'hold']) if (q.has(k) && isFinite(+q.get(k))) S[k] = +q.get(k);
const video = document.createElement('video'); video.muted = true; video.playsInline = true;
let eng, audio, playing, stream, level, master; const current = () => effects.find(e => e.id === S.effect) || effects[0];

const clean = on => document.body.classList.toggle('clean', on);
const status = t => { $('status').textContent = t; };
function describe() { $('about').textContent = current().about || ''; if (eng) $('signName').replaceChildren(...eng.slots.map(x => { const d = document.createElement('div'); d.textContent = `${x.sign.label}: ${x.effect.label}`; return d; })); }
function playSound({ effect, tl }) { playing?.stop(); playing = null; voice.hush(); if (!S.sound || !effect.sound) return; readySound(); const g = audio.createGain(); g.gain.value = 0.5; g.connect(master); playing = effect.sound(audio, g, tl); level = g; }

function readySound() { if (!audio) { audio = new AudioContext(); master = audio.createDynamicsCompressor(); master.threshold.value = -4; master.knee.value = 3; master.ratio.value = 20; master.attack.value = 0.002; master.connect(audio.destination); /* keeps clip and effects together from distorting */ for (const e of effects) e.preload?.(audio); for (const e of effects) voice.load(audio, e.id).catch(() => status('A voice clip could not be read. Pick another.')); } audio.resume(); }
// One voice slot per effect: effect, field, the phase that starts the clip, and the phase that starts a clip with a known blast time.
const SLOTS = [['infinite-void', 'clipVoid', 'dark', 'dark'], ['hollow-purple', 'clip', 'purple', 'blue']];
async function showClip([id, el]) { const f = await voice.clip(id).catch(() => null); $(el + 'Name').textContent = f ? f.name : await voice.mine(id) ? 'Your voice folder' : 'None'; $(el + 'Off').hidden = !f; }
function say(p) { const e = eng.live.effect, x = SLOTS.find(x => x[0] === e.id); if (!S.sound || !audio || !x) return; const hit = voice.hitOf(e.id);
  if (hit && p === 'purple') { voice.resume(); return; }
  if (hit && level && (p === 'beam' || p === 'after')) { level.gain.cancelScheduledValues(0); level.gain.setTargetAtTime(p === 'beam' ? 0.6 : 0.25, audio.currentTime, p === 'beam' ? 0.002 : 0.4); return; } // the launch must be heard over the clip
  if (p !== x[hit ? 3 : 2]) return; const g = audio.createGain(); g.gain.value = 1.1; g.connect(master); window.said = voice.speak(audio, g, e.id);
  if (hit) level?.gain.setTargetAtTime(0.18, audio.currentTime, 0.3); // a full clip brings its own sound effects: keep ours low under it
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
  if (now - shown > 120) { shown = now; $('meter').firstChild.style.transform = `scaleX(${eng.playing ? 1 : eng.progress})`; if (!eng.playing) status(!S.sign ? 'Hand sign is off' : eng.handsSeen ? 'Hand seen. Make a sign and hold it.' : 'Show your hand'); }
  if (now - since > 1000) { $('perf').textContent = `${Math.round(count * 1000 / (now - since))} frames per second`; count = 0; since = now; }
}
const loop = () => { draw(); video.requestVideoFrameCallback(loop); };
// Browsers pause drawing in covered windows; a small worker clock keeps the output alive.
const ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)']))); ticker.onmessage = () => { if (performance.now() - last > 90) draw(); };

async function start() {
  $('start').disabled = true; $('start').textContent = 'Starting'; $('err').textContent = '';
  if (S.sound) readySound();
  try {
    if (!navigator.mediaDevices) throw new Error('Open this page at http://localhost, not as a file.');
    await openCamera(); const tracker = await Tracker.create();
    eng = new Engine($('view'), { effect: current(), effects, tracker, settings: S }); eng.settings = S; eng.talk = voice.talk; window.engine = eng;
    eng.on('start', playSound); eng.on('phase', p => { if (p === 'idle' && !eng.finished) voice.hush(); /* after a full run the clip may ring out */ playing?.phase?.(p); say(p); if (p === 'red') status('Raise your other index finger'); else if (p === 'hold') status('Bring your index fingers together'); else if (p !== 'idle') status(p[0].toUpperCase() + p.slice(1)); });
    describe(); $('intro').hidden = true; $('panel').hidden = false; if (q.get('clean') === '1') clean(true); loop();
  } catch (e) {
    const known = { NotAllowedError: 'The camera is blocked. Allow it from the icon in the address bar, then try again.', NotFoundError: 'No camera found. Plug one in, then try again.', NotReadableError: 'Another app is using the camera. Close it, then try again.' };
    $('err').textContent = known[e.name] || e.message; $('start').disabled = false; $('start').textContent = 'Try again'; console.error(e);
  }
}
for (const e of effects) $('effect').add(new Option(e.label, e.id));
const show = () => { for (const k of ['effect', 'quality', 'intensity', 'hold']) $(k).value = S[k]; for (const k of ['sign', 'mirror', 'calm', 'sound']) $(k).checked = S[k]; $('calm0').checked = S.calm; $('intensityOut').textContent = Math.round(S.intensity * 100) + '%'; $('holdOut').textContent = S.hold + ' s'; describe(); };
for (const k of ['sign', 'mirror', 'calm', 'sound']) $(k).onchange = () => { S[k] = $(k).checked; if (k === 'sound') { if (S.sound) readySound(); else { playing?.stop(); voice.hush(); } } save(); show(); };
$('calm0').onchange = () => { S.calm = $('calm0').checked; save(); show(); };
for (const k of ['intensity', 'hold']) $(k).oninput = () => { S[k] = +$(k).value; save(); show(); };
$('quality').onchange = () => { S.quality = $('quality').value; save(); };
$('effect').onchange = () => { S.effect = $('effect').value; playing?.stop(); eng.setEffect(current()); save(); show(); };
$('camera').onchange = async () => { S.camera = $('camera').value; save(); try { await openCamera(); } catch (e) { status('That camera did not open. Pick another.'); } };
const fire = () => eng?.trigger(eng.handsSeen ? null : { x: 0.5, y: 0.45 });
for (const slot of SLOTS) {
  const [id, el] = slot;
  $(el).onchange = async () => { const f = $(el).files[0]; if (!f) return; try { readySound(); await voice.setClip(id, f); await voice.load(audio, id); } catch { await voice.setClip(id, null); status('That voice clip could not be read. Pick another.'); } $(el).value = ''; showClip(slot); };
  $(el + 'Off').onclick = async () => { await voice.setClip(id, null); showClip(slot); };
  showClip(slot);
}
 $('fire').onclick = fire; $('start').onclick = start; $('clean').onclick = () => clean(true);
addEventListener('keydown', e => { if (!eng || e.repeat || e.target.matches('input[type=range],select')) return; if (e.code === 'Space') { e.preventDefault(); fire(); } else if (e.key === 'Escape') { eng.stop(); playing?.stop(); clean(false); } else if (e.key === 'h' || e.key === 'H') clean(!document.body.classList.contains('clean')); });
show(); if (q.get('clean') === '1') start(); // OBS mode: no clicks needed
