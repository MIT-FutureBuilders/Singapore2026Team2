// Background-object calibration for photo measurements.
// COCO-SSD (loaded lazily, on-device) finds objects in the photo; each class
// is matched to a standard real-world size, every instance is counted and
// averaged, and pose angles (shoulder/hip tilt, torso lean) correct the
// scale. Falls back gracefully to the height-based estimate if anything
// (network, model, no known objects) is unavailable.
(function () {
  // Standard real-world sizes (cm) for COCO classes. axis: which bbox side
  // carries the known dimension. rel: reliability 0..1 (how standard the
  // size really is). aspect: expected w/h when the object faces the camera
  // (used to spot angled/foreshortened instances and down-weight them).
  const KNOWN = {
    "cell phone":   { size: 15.5, axis: "h", rel: 0.85, aspect: 0.48 }, // phones ~14.7–16.5cm tall
    "remote":       { size: 15,   axis: "h", rel: 0.7,  aspect: 0.35 },
    "bottle":       { size: 23,   axis: "h", rel: 0.6,  aspect: 0.3 },  // 500ml bottle
    "cup":          { size: 9.5,  axis: "h", rel: 0.7 },
    "wine glass":   { size: 20,   axis: "h", rel: 0.5 },
    "bowl":         { size: 15,   axis: "w", rel: 0.6 },
    "book":         { size: 24,   axis: "h", rel: 0.6,  aspect: 0.7 },
    "laptop":       { size: 33,   axis: "w", rel: 0.6 },
    "toothbrush":   { size: 19,   axis: "long", rel: 0.7 },
    "spoon":        { size: 19,   axis: "long", rel: 0.6 },
    "knife":        { size: 22,   axis: "long", rel: 0.6 },
    "fork":         { size: 19,   axis: "long", rel: 0.6 },
    "scissors":     { size: 20,   axis: "long", rel: 0.55 },
    "baseball bat": { size: 86,   axis: "long", rel: 0.5 },
    "umbrella":     { size: 80,   axis: "long", rel: 0.35 },
    "chair":        { size: 80,   axis: "h", rel: 0.4 },   // typical back height
    "dining table": { size: 75,   axis: "h", rel: 0.5 },
    "door":         { size: 203,  axis: "h", rel: 0.8, aspect: 0.4 },
    "bed":          { size: 200,  axis: "w", rel: 0.3 },
    "sofa":         { size: 90,   axis: "h", rel: 0.3 },
    "suitcase":     { size: 55,   axis: "h", rel: 0.4 },
    "handbag":      { size: 30,   axis: "w", rel: 0.3 },
    "tv":           { size: 72,   axis: "w", rel: 0.15 },  // very variable — low trust
    "car":          { size: 450,  axis: "w", rel: 0.1 },
  };

  let modelPromise = null;
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  function withTimeout(p, ms) {
    return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  }
  function loadModel() {
    if (!modelPromise) modelPromise = (async () => {
      if (!window.tf) await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.17.0/dist/tf.min.js");
      if (!window.cocoSsd) await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js");
      return withTimeout(window.cocoSsd.load({ base: "lite_mobilenet_v2" }), 25000);
    })();
    return modelPromise;
  }

  // Angles from pose landmarks, corrected for image aspect (landmarks are
  // normalized per-axis, so raw dx/dy would distort angles on non-square photos).
  function poseAngles(pose, img) {
    const W = img.naturalWidth || 1, H = img.naturalHeight || 1;
    const ang = (a, b) => Math.atan2((b.y - a.y) * H, (b.x - a.x) * W);
    const shoulderTilt = Math.abs(ang(pose.shoulder.l, pose.shoulder.r));
    const hipTilt = Math.abs(ang(pose.hip.l, pose.hip.r));
    const sm = { x: (pose.shoulder.l.x + pose.shoulder.r.x) / 2, y: (pose.shoulder.l.y + pose.shoulder.r.y) / 2 };
    const hm = { x: (pose.hip.l.x + pose.hip.r.x) / 2, y: (pose.hip.l.y + pose.hip.r.y) / 2 };
    const lean = Math.abs(Math.atan2((hm.x - sm.x) * W, (hm.y - sm.y) * H)); // from vertical
    const tilt = Math.max(shoulderTilt > Math.PI / 2 ? Math.PI - shoulderTilt : shoulderTilt,
                          hipTilt > Math.PI / 2 ? Math.PI - hipTilt : hipTilt);
    return { tilt, lean };
  }

  function weightedMedian(items) { // items: {v, w}
    const s = items.slice().sort((a, b) => a.v - b.v);
    const total = s.reduce((a, i) => a + i.w, 0);
    let acc = 0;
    for (const i of s) { acc += i.w; if (acc >= total / 2) return i.v; }
    return s.length ? s[s.length - 1].v : null;
  }

  async function analyze(img, pose, opts) {
    const out = { cmPerUnit: null, sources: [], tiltWarn: false };
    if (!img || !pose || !pose.detected) return out;
    const W = img.naturalWidth || 1, H = img.naturalHeight || 1;
    const { tilt, lean } = poseAngles(pose, img);
    out.tiltWarn = tilt > 0.35 || lean > 0.35; // >~20°: widths get unreliable

    // Torso-lean correction: vertical span shrinks by cos(lean) when tilted.
    const headTopY = pose.head.y - (pose.shoulder.y - pose.head.y) * 0.9;
    const span = Math.max(0.3, (pose.ankle.y - headTopY) / Math.max(0.8, Math.cos(lean)));
    const heightScale = opts && opts.height ? (opts.height / span) * (W / H) : null; // -> cm per width-unit, matching pose widths

    let detections = [];
    try {
      const model = await loadModel();
      detections = await withTimeout(model.detect(img), 20000);
    } catch (e) { /* fall back to height scale below */ }

    // Subject's torso band (normalized y) — objects near it are at roughly
    // the subject's depth, so their scale is the most trustworthy.
    const torsoMidY = (pose.shoulder.y + pose.hip.y) / 2;
    const byClass = new Map();
    const samples = [];
    for (const d of detections) {
      const spec = KNOWN[d.class];
      if (!spec || d.score < 0.45) continue;
      const [x, y, w, h] = d.bbox;
      const nw = w / W, nh = h / H;
      // Express every dimension in width-normalized units (same units as
      // pose.x landmarks) so h-, w- and long-axis objects are comparable.
      const dimN = spec.axis === "h" ? nh * (H / W) : spec.axis === "w" ? nw : Math.max(nw, nh * (H / W));
      if (!dimN || dimN < 0.015) continue; // too small to measure reliably
      let weight = spec.rel * Math.min(1, d.score + 0.25);
      // Depth weight: penalize objects far above/below the torso band.
      const cy = (y + h / 2) / H;
      weight /= 1 + 3.5 * Math.abs(cy - torsoMidY);
      // Angle weight: if the bbox aspect is far from the object's true
      // aspect, it's rotated/foreshortened — trust it less.
      if (spec.aspect) {
        const ratio = Math.abs(Math.log((w / h) / spec.aspect));
        if (ratio > 0.35) weight *= Math.max(0.25, 1 - (ratio - 0.35));
      }
      const cmPerUnit = spec.size / dimN;
      if (!(cmPerUnit > 30 && cmPerUnit < 600)) continue; // sanity bounds
      samples.push({ v: cmPerUnit, w: weight });
      if (!byClass.has(d.class)) byClass.set(d.class, { label: d.class, count: 0, size: spec.size, vals: [] });
      const g = byClass.get(d.class);
      g.count++; g.vals.push(cmPerUnit);
    }

    let objectScale = null;
    if (samples.length) {
      objectScale = weightedMedian(samples);
      out.sources = [...byClass.values()].map((g) => ({
        label: g.label, count: g.count, size: g.size,
        cmPerUnit: Math.round(g.vals.slice().sort((a, b) => a - b)[Math.floor(g.vals.length / 2)]),
      })).sort((a, b) => b.count - a.count);
    }

    if (objectScale && heightScale) out.cmPerUnit = (objectScale * 2 + heightScale) / 3; // objects lead, height steadies
    else out.cmPerUnit = objectScale || heightScale;
    // Widths in pose.js are Euclidean joint distances, already invariant to
    // in-plane tilt; the lean correction above covers the vertical span.
    return out;
  }

  window.FitMeasure = { analyze, poseAngles, KNOWN };
})();
