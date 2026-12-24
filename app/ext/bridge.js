// Connects the meeting page to a hidden frame of this extension, where the models and effects run.
let frame;
const load = () => frame ||= new Promise(done => {
  const f = document.createElement('iframe'); f.src = chrome.runtime.getURL('ext/frame.html');
  f.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;border:0;pointer-events:none;z-index:2147483647'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.allow = 'autoplay';
  f.onload = () => done(f); (document.body || document.documentElement).append(f);
});
addEventListener('message', async e => {
  if (e.source !== window || e.data?.hsc !== 'ask') return;
  const { on = false, sound = true, mic = false } = await chrome.storage.local.get(['on', 'sound', 'mic']), id = e.data.id;
  if (!on) { postMessage({ hsc: 'reply', id, on: false }, location.origin); return; }
  if (!e.data.video) { postMessage({ hsc: 'reply', id, on: true, mic: sound && mic }, location.origin); return; }
  const f = await load(), ch = new MessageChannel();
  f.contentWindow.postMessage('port', chrome.runtime.getURL('').slice(0, -1), [ch.port1]);
  postMessage({ hsc: 'reply', id, on: true, mic: sound && mic }, location.origin, [ch.port2]);
});
