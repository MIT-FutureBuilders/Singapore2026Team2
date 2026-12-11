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

  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, visibility: a.visibility != null && b.visibility != null ? (a.visibility + b.visibility) / 2 : undefined });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function build(lm) {
    const lS = lm[11], rS = lm[12], lH = lm[23], rH = lm[24];
    const shoulder = mid(lS, rS), hip = mid(lH, rH);
    // MediaPipe indices are the PERSON's left/right, which appears mirrored on
    // screen for a front camera. Normalise to screen-left/right so garment
    // sides never cross, and keep every landmark the try-on needs — shoulders,
    // elbows, wrists, hips, KNEES and ankles — with its visibility property
    // intact, instead of deriving sides from centre ± width/2 (wrong when
    // the body is turned or a leg is bent).
    const leftOnScreen = lS.x <= rS.x;
    const side = (personLeftIdx, personRightIdx) => leftOnScreen ? lm[personLeftIdx] : lm[personRightIdx];
    const sideR = (personLeftIdx, personRightIdx) => leftOnScreen ? lm[personRightIdx] : lm[personLeftIdx];
    return {
      detected: true,
      head: lm[0],
      shoulder, hip,
      waist: { x: (shoulder.x + hip.x) / 2, y: shoulder.y + (hip.y - shoulder.y) * 0.62 },
      shoulderWidth: dist(lS, rS),
      hipWidth: dist(lH, rH),
      torsoLength: dist(shoulder, hip),
      ankle: mid(lm[27], lm[28]),
      shoulderL: side(11, 12), shoulderR: sideR(11, 12),
      elbowL: side(13, 14), elbowR: sideR(13, 14),
      wristL: side(15, 16), wristR: sideR(15, 16),
      hipL: side(23, 24), hipR: sideR(23, 24),
      kneeL: side(25, 26), kneeR: sideR(25, 26),
      ankleL: side(27, 28), ankleR: sideR(27, 28)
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
      ankle: { x: 0.5, y: 0.97 },
      shoulderL: { x: 0.37, y: 0.22 }, shoulderR: { x: 0.63, y: 0.22 },
      elbowL: { x: 0.33, y: 0.38 }, elbowR: { x: 0.67, y: 0.38 },
      wristL: { x: 0.34, y: 0.52 }, wristR: { x: 0.66, y: 0.52 },
      hipL: { x: 0.4, y: 0.52 }, hipR: { x: 0.6, y: 0.52 },
      kneeL: { x: 0.42, y: 0.74 }, kneeR: { x: 0.58, y: 0.74 },
      ankleL: { x: 0.43, y: 0.97 }, ankleR: { x: 0.57, y: 0.97 }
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
