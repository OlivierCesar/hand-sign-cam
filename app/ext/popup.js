import { effects } from '../src/effects/index.js'; import { signs } from '../src/signs/index.js';
const $ = id => document.getElementById(id), st = chrome.storage.local, s = await st.get(); s.settings ||= {};
// One small drawing per hand sign.
const HANDS = { 'crossed-fingers': 'M12 13 17 2M16 13 11 2M7 15c0-3 5-3 5 0M16 15c0-3 5-3 5 0M7 15v5c0 4 3 6 7 6s7-2 7-6v-5', 'two-index': 'M11 16V3.500M11 13.500c0-3 4-3 4 0M15 13.500c0-3 4-3 4 0M11 15c-3 0-4 1-4 3.500 0 5 3 7.500 6.500 7.500S19 24 19 19.500v-6' };
const HOW = { 'crossed-fingers': 'Cross your index and middle finger', 'two-index': 'One index finger up, then the other' };
for (const e of effects) {
  const l = document.createElement('label'), i = Object.assign(document.createElement('input'), { type: 'radio', name: 'effect', value: e.id, checked: e.id === (s.effect || effects[0].id) }), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(svg.namespaceURI, 'path'), d = document.createElement('div'), b = document.createElement('b'), h = document.createElement('small');
  svg.setAttribute('viewBox', '0 0 28 28'); svg.setAttribute('aria-hidden', 'true'); p.setAttribute('d', HANDS[e.sign] || ''); svg.append(p); b.textContent = e.label; h.textContent = HOW[e.sign] || signs.find(x => x.id === e.sign)?.label || ''; d.append(b, h); l.append(i, svg, d); $('effects').append(l);
  i.onchange = () => st.set({ effect: e.id });
}
$('on').checked = !!s.on; $('calm').checked = !!s.settings.calm; $('sound').checked = s.sound !== false; $('mic').checked = !!s.mic;
let status = s.status, note = 0;
function show() {
  const on = $('on').checked, live = on && status && Date.now() - status.at < (status.state === 'loading' ? 40000 : 3000), state = !on ? 'off' : live ? status.state : 'wait';
  if (document.body.dataset.state !== state) note = 0; document.body.dataset.state = state; $('fps').textContent = live && status.fps ? status.fps + ' fps' : ''; if (Date.now() < note) return;
  const t = { off: 'Off. Meetings get your normal camera.', wait: 'Waiting for a meeting camera', loading: 'Loading, about 10 seconds', ready: 'Ready. Show a sign.', playing: 'Playing' }[state]; if ($('state').textContent !== t) $('state').textContent = t;
}
const say = t => { note = Date.now() + 4000; $('state').textContent = t; show(); };
chrome.storage.onChanged.addListener(c => { if (c.status) { status = c.status.newValue; show(); } }); setInterval(show, 500); show();
$('on').onchange = () => { st.set({ on: $('on').checked }); show(); if ($('on').checked) say('On. Reload the meeting tab.'); };
for (const k of ['sound', 'mic']) $(k).onchange = () => st.set({ [k]: $(k).checked });
$('calm').onchange = () => { s.settings.calm = $('calm').checked; st.set({ settings: s.settings }); };
$('fire').onclick = () => { if (!['ready', 'playing'].includes(document.body.dataset.state)) { say('Turn your camera on in a meeting first'); return; } st.set({ fire: Date.now() }); };
$('open').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
