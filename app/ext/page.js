// Runs inside the meeting page. Wraps getUserMedia so the page receives the processed camera, only when the user switched it on.
(() => {
  const md = navigator.mediaDevices; if (!md?.getUserMedia || !window.MediaStreamTrackProcessor || !window.MediaStreamTrackGenerator) return;
  const real = md.getUserMedia.bind(md), waiting = new Map(); let n = 0;
  addEventListener('message', e => { if (e.source !== window || e.data?.hsc !== 'reply') return; waiting.get(e.data.id)?.({ on: e.data.on, mic: e.data.mic, port: e.ports[0] }); waiting.delete(e.data.id); });
  const ask = video => new Promise(done => { const id = ++n; waiting.set(id, done); postMessage({ hsc: 'ask', id, video }, location.origin); setTimeout(() => { if (waiting.delete(id)) done({ on: false }); }, video ? 3000 : 1000); });

  // Sound for the call. The engine sends its sound here in small pieces; they are added to your microphone, after echo cancellation.
  const mixers = new Set();
  function feed({ pcm, rate }) {
    for (const m of mixers) {
      const b = m.ctx.createBuffer(pcm.length, pcm[0].length, rate), s = m.ctx.createBufferSource(), now = m.ctx.currentTime; pcm.forEach((d, i) => b.copyToChannel(d, i));
      if (m.next < now) m.next = now + 0.08; s.buffer = b; s.connect(m.dest); s.start(m.next); m.next += b.duration;
    }
  }
  async function wrapMic(track) {
    const ctx = new AudioContext(); await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 500))]);
    if (ctx.state !== 'running') { ctx.close(); return track; } // never risk a silent microphone
    const dest = ctx.createMediaStreamDestination(), m = { ctx, dest, next: 0 }, out = dest.stream.getAudioTracks()[0]; ctx.createMediaStreamSource(new MediaStream([track])).connect(dest); mixers.add(m);
    const end = () => { if (mixers.delete(m)) { track.stop(); ctx.close(); } }, stop = out.stop.bind(out); out.stop = () => { stop(); end(); };
    track.addEventListener('ended', () => { if (mixers.has(m)) { out.stop(); out.dispatchEvent(new Event('ended')); } }); dress(out, track); return out;
  }
  // The page must see the settings, name and on/off switch of the real device. Off in the meeting must also silence or blank the real one.
  function dress(out, track) {
    for (const k of ['getSettings', 'getCapabilities', 'getConstraints', 'applyConstraints']) out[k] = (...a) => track[k](...a);
    Object.defineProperty(out, 'label', { get: () => track.label });
    const enabled = Object.getOwnPropertyDescriptor(MediaStreamTrack.prototype, 'enabled');
    Object.defineProperty(out, 'enabled', { get() { return enabled.get.call(out); }, set(v) { enabled.set.call(out, v); track.enabled = v; } });
  }

  function wrap(track, port) {
    const reader = new MediaStreamTrackProcessor({ track, maxBufferSize: 2 }).readable.getReader(), out = new MediaStreamTrackGenerator({ kind: 'video' }), writer = out.writable.getWriter();
    let busy = false, ready = false, live = true, sent = 0;
    const end = () => { if (!live) return; live = false; reader.cancel().catch(() => {}); track.stop(); port.close(); };
    port.onmessage = async ({ data }) => {
      if (data.pcm) { feed(data); return; }
      if (data.ready) { ready = true; return; }
      busy = false; ready = true; if (!live) { data.bmp?.close(); return; }
      const f = new VideoFrame(data.bmp, { timestamp: data.ts }); data.bmp.close(); await writer.write(f).catch(() => f.close());
    };
    (async () => {
      while (live) {
        const { value: f, done } = await reader.read().catch(() => ({ done: true })); if (done) break;
        if (busy && performance.now() - sent > 2000) { busy = false; ready = false; } // effect stopped answering: show the plain camera
        if (ready && !busy) { busy = true; sent = performance.now(); const ts = f.timestamp, bmp = await createImageBitmap(f); f.close(); port.postMessage({ bmp, ts }, [bmp]); }
        else if (!ready) await writer.write(f).catch(() => f.close()); else f.close();
      }
      if (live) { end(); out.stop(); }
    })();
    const stop = out.stop.bind(out); out.stop = () => { stop(); end(); };
    dress(out, track); return out;
  }
  md.getUserMedia = async function getUserMedia(c) {
    const s = await real(c); const [v] = s.getVideoTracks(), [a] = s.getAudioTracks(); if (!v && !a) return s;
    const { on, mic, port } = await ask(!!v); if (!on) return s;
    let v2 = v, a2 = a;
    if (v && port) try { v2 = wrap(v, port); } catch (e) { console.warn('Hand Sign Cam: using the plain camera.', e); }
    if (a && mic) try { a2 = await wrapMic(a); } catch (e) { console.warn('Hand Sign Cam: using the plain microphone.', e); }
    return v2 === v && a2 === a ? s : new MediaStream([a2, v2].filter(Boolean));
  };
})();
