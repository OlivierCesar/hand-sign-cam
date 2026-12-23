// Runs inside the meeting page. Wraps getUserMedia so the page receives the processed camera, only when the user switched it on.
(() => {
  const md = navigator.mediaDevices; if (!md?.getUserMedia || !window.MediaStreamTrackProcessor || !window.MediaStreamTrackGenerator) return;
  const real = md.getUserMedia.bind(md), waiting = new Map(); let n = 0;
  addEventListener('message', e => { if (e.source !== window || e.data?.hsc !== 'reply') return; waiting.get(e.data.id)?.({ on: e.data.on, port: e.ports[0] }); waiting.delete(e.data.id); });
  const ask = () => new Promise(done => { const id = ++n; waiting.set(id, done); postMessage({ hsc: 'ask', id }, location.origin); setTimeout(() => { if (waiting.delete(id)) done({ on: false }); }, 3000); });

  function wrap(track, port) {
    const reader = new MediaStreamTrackProcessor({ track, maxBufferSize: 2 }).readable.getReader(), out = new MediaStreamTrackGenerator({ kind: 'video' }), writer = out.writable.getWriter();
    let busy = false, ready = false, live = true, sent = 0;
    const end = () => { if (!live) return; live = false; reader.cancel().catch(() => {}); track.stop(); port.close(); };
    port.onmessage = async ({ data }) => {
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
    for (const k of ['getSettings', 'getCapabilities', 'getConstraints', 'applyConstraints']) out[k] = (...a) => track[k](...a);
    Object.defineProperty(out, 'label', { get: () => track.label });
    const enabled = Object.getOwnPropertyDescriptor(MediaStreamTrack.prototype, 'enabled'); // camera off in the meeting must also blank the real one
    Object.defineProperty(out, 'enabled', { get() { return enabled.get.call(out); }, set(v) { enabled.set.call(out, v); track.enabled = v; } });
    return out;
  }
  md.getUserMedia = async function getUserMedia(c) {
    const s = await real(c); const [v] = s.getVideoTracks(); if (!v || !c?.video) return s;
    const { on, port } = await ask(); if (!on || !port) return s;
    try { return new MediaStream([...s.getAudioTracks(), wrap(v, port)]); } catch (e) { console.warn('Hand Sign Cam: using the plain camera.', e); return s; }
  };
})();
