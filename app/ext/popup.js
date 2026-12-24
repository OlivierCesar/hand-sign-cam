import { effects } from '../src/effects/index.js'; import { tiles } from '../src/tiles.js';
const $ = id => document.getElementById(id), st = chrome.storage.local, s = await st.get(); s.settings ||= {};
tiles($('effects'), effects.some(e => e.id === s.effect) ? s.effect : effects[0].id, id => st.set({ effect: id }));
$('on').checked = !!s.on; $('calm').checked = !!s.settings.calm; $('sound').checked = s.sound !== false; $('mic').checked = !!s.mic; $('reel').checked = s.reel !== false;
fetch('../room/room.json').then(r => { $('reelRow').hidden = !r.ok; }).catch(() => {}); // only with a room video of your own that has a hit in it
let status = s.status, note = 0, count = 0;
function show() {
  const on = $('on').checked, live = on && status && Date.now() - status.at < (status.state === 'loading' ? 40000 : 3000), state = !on ? 'off' : live ? status.state : 'wait';
  if (document.body.dataset.state !== state) note = 0; document.body.dataset.state = state; $('fps').textContent = live && status.fps ? status.fps + ' fps' : ''; if (Date.now() < note) return;
  const t = { off: 'Off. Meetings get your normal camera.', wait: 'Waiting for a meeting camera', loading: 'Loading, about 10 seconds', ready: 'Ready. Show a sign.', playing: 'Playing' }[state]; if ($('state').textContent !== t) $('state').textContent = t;
}
const say = t => { note = Date.now() + 4000; $('state').textContent = t; show(); };
chrome.storage.onChanged.addListener(c => { if (c.reel) $('reel').checked = c.reel.newValue; if (c.status) { status = c.status.newValue; show(); } if (c.roomSaved) { clearInterval(count); say(c.roomSaved.newValue.ok ? 'Room saved' : 'An effect was playing. Try again.'); } }); setInterval(show, 500); show();
$('on').onchange = () => { st.set({ on: $('on').checked }); show(); if ($('on').checked) say('On. Reload the meeting tab.'); };
for (const k of ['sound', 'mic', 'reel']) $(k).onchange = () => st.set({ [k]: $(k).checked });
$('calm').onchange = () => { s.settings.calm = $('calm').checked; st.set({ settings: s.settings }); };
$('fire').onclick = () => { if (!['ready', 'playing'].includes(document.body.dataset.state)) { say('Turn your camera on in a meeting first'); return; } st.set({ fire: Date.now() }); };
// The meeting tab waits five seconds, so you can walk out of the picture, then remembers the room.
$('room').onclick = () => { if (document.body.dataset.state !== 'ready') { say('Turn your camera on in a meeting first'); return; } st.set({ room: Date.now() }); let n = 5; const tick = () => { if (n) say(`Step out of view: ${n--}`); else clearInterval(count); }; clearInterval(count); tick(); count = setInterval(tick, 1000); };
$('open').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
