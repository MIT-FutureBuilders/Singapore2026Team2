// Body landmark detection for the uploaded photo (MediaPipe Pose Landmarker, loaded from CDN).
// Falls back to a centred template when no pose is found, so try-on always works.
(function (g) {
  const VERSION = "0.10.14";
  const BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + VERSION;
  const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
  let detectorPromise = null;

  function loadDetector() {
    if (!detectorPromise) {
      detectorPromise = (async () => {
        const vision = await import(BASE + "/vision_bundle.mjs");
        const fileset = await vision.FilesetResolver.forVisionTasks(BASE + "/wasm");
        return vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL },
          runningMode: "IMAGE",
          numPoses: 1
        });
      })();
      detectorPromise.catch(() => { detectorPromise = null; });
    }
    return detectorPromise;
  }

  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function build(lm) {
    const lS = lm[11], rS = lm[12], lH = lm[23], rH = lm[24];
    const shoulder = mid(lS, rS), hip = mid(lH, rH);
    return {
      detected: true,
      head: lm[0],
      shoulder, hip,
      waist: { x: (shoulder.x + hip.x) / 2, y: shoulder.y + (hip.y - shoulder.y) * 0.62 },
      shoulderWidth: dist(lS, rS),
      hipWidth: dist(lH, rH),
      torsoLength: dist(shoulder, hip),
      ankle: mid(lm[27], lm[28])
    };
  }

  function fallback() {
    return {
      detected: false,
      head: { x: 0.5, y: 0.08 },
      shoulder: { x: 0.5, y: 0.22 },
      hip: { x: 0.5, y: 0.52 },
      waist: { x: 0.5, y: 0.4 },
      shoulderWidth: 0.26,
      hipWidth: 0.2,
      torsoLength: 0.3,
      ankle: { x: 0.5, y: 0.97 }
    };
  }

  async function detect(img) {
    try {
      const d = await loadDetector();
      const res = d.detect(img);
      const lm = res && res.landmarks && res.landmarks[0];
      if (lm && lm[11] && lm[12] && lm[23] && lm[24]) {
        const p = build(lm);
        if (p.shoulderWidth > 0.05 && p.torsoLength > 0.05) return p;
      }
    } catch (e) {
      console.warn("Pose detection unavailable, using template:", e && e.message);
    }
    return fallback();
  }

  g.FitMe = g.FitMe || {};
  g.FitMe.pose = { detect, fallback };
})(typeof self !== "undefined" ? self : window);
