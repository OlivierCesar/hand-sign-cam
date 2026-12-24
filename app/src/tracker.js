import { FaceLandmarker, FilesetResolver, HandLandmarker, ImageSegmenter } from '../vendor/mediapipe/vision_bundle.mjs';

const base = new URL('..', import.meta.url).href;

export class Tracker {
  static async create({ delegate = 'GPU', hands = 2, runningMode = 'VIDEO' } = {}) {
    const t = new Tracker();
    const files = await FilesetResolver.forVisionTasks(base + 'vendor/mediapipe/wasm');
    const make = async d => {
      t.hands = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: base + 'models/hand_landmarker.task', delegate: d },
        runningMode, numHands: hands, minHandDetectionConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      t.seg = await ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: base + 'models/selfie_multiclass.tflite', delegate: d },
        runningMode, outputConfidenceMasks: true, outputCategoryMask: false,
      });
      t.face = await FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: base + 'models/face_landmarker.task', delegate: d }, runningMode, numFaces: 1,
      });
      t.delegate = d;
    };
    try { await make(delegate); } catch (e) { if (delegate === 'CPU') throw e; await make('CPU'); }
    t.image = runningMode === 'IMAGE';
    // The first run compiles GPU programs (2-3 s). Do it now, not in the middle of an effect.
    if (!t.image) { const c = new OffscreenCanvas(1280, 720); c.getContext('2d').fillRect(0, 0, 1280, 720); for (let i = 1; i < 4; i++) { t.detectHands(c, i, 1280, 720); t.segment(c, i); t.detectFace(c, i); } }
    return t;
  }

  detectHands(src, now, w, h) {
    // MediaPipe stops for good if a timestamp does not go up.
    if (!this.image) now = this.handsAt = Math.max(now, (this.handsAt || 0) + 1);
    const r = this.image ? this.hands.detect(src) : this.hands.detectForVideo(src, now);
    return r.landmarks.map((image, i) => ({ image, world: r.worldLandmarks[i], side: r.handedness[i]?.[0]?.categoryName, w, h }));
  }

  // 478 face points (0..1 in the camera picture), or null.
  detectFace(src, now) {
    if (!this.image) now = this.faceAt = Math.max(now, (this.faceAt || 0) + 1);
    return (this.image ? this.face.detect(src) : this.face.detectForVideo(src, now)).faceLandmarks[0] || null;
  }

  // Two values a pixel: person (1 - background class) and hair. Returns {data: Uint8Array, w, h}, first row = top of the image.
  segment(src, now) {
    let out = null;
    const read = r => {
      const m = r.confidenceMasks[0];
      const f = m.getAsFloat32Array(), hair = r.confidenceMasks[1].getAsFloat32Array();
      if (!this.buf || this.buf.length !== f.length * 2) this.buf = new Uint8Array(f.length * 2);
      for (let i = 0; i < f.length; i++) { this.buf[i * 2] = 255 * (1 - f[i]); this.buf[i * 2 + 1] = 255 * hair[i]; }
      out = { data: this.buf, w: m.width, h: m.height };
    };
    if (!this.image) now = this.segAt = Math.max(now, (this.segAt || 0) + 1);
    if (this.image) this.seg.segment(src, read); else this.seg.segmentForVideo(src, now, read);
    return out;
  }
  close() { this.hands?.close(); this.seg?.close(); this.face?.close(); }
}
