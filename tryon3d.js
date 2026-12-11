/* tryon3d.js — Clothes-only extraction -> smooth 4096-face 3D garment.
   Pipeline: photo -> background flood-fill + skin removal + largest garment
   component (ONLY the clothes survive) -> silhouette-lofted shell mesh,
   exactly 64 around x 33 rings - 1 = 4,096 triangles, smooth normals,
   wrinkle displacement from the fabric luminance, fabric sheen material. */
(function () {
  "use strict";
  var TARGET_FACES = 4096, AROUND = 64, ROWS = 33;

  function loadImage(src) {
    // Accept an already-loaded <img> (no re-download, no extra CORS risk);
    // otherwise pull with CORS, then via a CORS proxy, then plain.
    if (src && src.naturalWidth) return Promise.resolve(src);
    function attempt(s, co) {
      return new Promise(function (res, rej) {
        var img = new Image(); if (co) img.crossOrigin = "anonymous";
        img.referrerPolicy = "no-referrer";
        img.onload = function () { res(img); }; img.onerror = rej; img.src = s;
      });
    }
    var url = String(src || "");
    var proxied = "https://images.weserv.nl/?url=" + encodeURIComponent(url.replace(/^https?:\/\//, ""));
    return attempt(url, true).catch(function () { return attempt(proxied, true); }).catch(function () { return attempt(url, false); });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- 1. ONLY THE CLOTHES: background flood + largest component ---------- */
  function cutoutClothes(img) {
    var MAX = 512, sc = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
    var W = Math.max(8, Math.round(img.naturalWidth * sc)), H = Math.max(8, Math.round(img.naturalHeight * sc));
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    var data;
    try { data = ctx.getImageData(0, 0, W, H); } catch (e) { throw new Error("cors"); }
    var px = data.data, N = W * H;

    // dominant border colours (the backdrop), quantized
    var border = [];
    for (var x = 0; x < W; x += 2) { border.push((0 * W + x) * 4, ((H - 1) * W + x) * 4); }
    for (var y = 0; y < H; y += 2) { border.push((y * W) * 4, (y * W + W - 1) * 4); }
    var seeds = [];
    border.forEach(function (i) {
      var r = px[i], g = px[i + 1], b = px[i + 2], found = null;
      for (var s = 0; s < seeds.length; s++) {
        var sd = seeds[s], d = Math.abs(r - sd[0]) + Math.abs(g - sd[1]) + Math.abs(b - sd[2]);
        if (d < 70) { found = sd; break; }
      }
      if (found) { found[0] += (r - found[0]) * 0.1; found[1] += (g - found[1]) * 0.1; found[2] += (b - found[2]) * 0.1; found[3]++; }
      else if (seeds.length < 5) seeds.push([r, g, b, 1]);
    });
    seeds.sort(function (a, b) { return b[3] - a[3]; });
    seeds = seeds.filter(function (s) { return s[3] >= border.length * 0.03; }).slice(0, 3);
    if (!seeds.length) seeds = [[255, 255, 255, 1]];

    function isBG(i) { // i = pixel index
      var p = i * 4, r = px[p], g = px[p + 1], b = px[p + 2];
      for (var s = 0; s < seeds.length; s++) {
        var sd = seeds[s], dr = r - sd[0], dg = g - sd[1], db = b - sd[2];
        if (dr * dr + dg * dg + db * db < 42 * 42) return true;
      }
      return false;
    }
    function isSkin(i) {
      var p = i * 4, r = px[p] / 255, g = px[p + 1] / 255, b = px[p + 2] / 255;
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
      if (d > 0) { if (mx === r) h = (60 * (((g - b) / d) % 6) + 360) % 360; else if (mx === g) h = 60 * ((b - r) / d + 2); else h = 60 * ((r - g) / d + 4); }
      var s = mx ? d / mx : 0;
      return h >= 8 && h <= 52 && s >= 0.22 && s <= 0.72 && mx >= 0.35 && r > g && g > b;
    }
    // flood background from every edge pixel
    var bg = new Uint8Array(N), q = new Int32Array(N), qh = 0, qt = 0;
    function push(i) { if (!bg[i]) { bg[i] = 1; q[qt++] = i; } }
    for (var x2 = 0; x2 < W; x2++) { if (isBG(x2)) push(x2); if (isBG((H - 1) * W + x2)) push((H - 1) * W + x2); }
    for (var y2 = 0; y2 < H; y2++) { if (isBG(y2 * W)) push(y2 * W); if (isBG(y2 * W + W - 1)) push(y2 * W + W - 1); }
    while (qh < qt) {
      var cur = q[qh++], cx = cur % W, cy = (cur / W) | 0;
      var nb = [cx > 0 ? cur - 1 : -1, cx < W - 1 ? cur + 1 : -1, cy > 0 ? cur - W : -1, cy < H - 1 ? cur + W : -1];
      for (var k = 0; k < 4; k++) { var n = nb[k]; if (n >= 0 && !bg[n] && isBG(n)) push(n); }
    }
    // foreground, minus skin (a model wearing it) unless that guts the garment
    var fg = new Uint8Array(N), skinCount = 0, fgCount = 0;
    for (var i = 0; i < N; i++) if (!bg[i]) { fg[i] = 1; fgCount++; if (isSkin(i)) skinCount++; }
    if (skinCount < fgCount * 0.55) for (var i2 = 0; i2 < N; i2++) if (fg[i2] && isSkin(i2)) fg[i2] = 0;
    // largest connected component = the garment (drops stray props / limbs)
    var lab = new Int32Array(N).fill(-1), best = -1, bestSize = 0, comp = 0;
    var stack = new Int32Array(N);
    for (var s0 = 0; s0 < N; s0++) {
      if (!fg[s0] || lab[s0] >= 0) continue;
      var sp = 0; stack[sp++] = s0; lab[s0] = comp; var size = 0;
      while (sp) {
        var cur2 = stack[--sp]; size++; var cx2 = cur2 % W, cy2 = (cur2 / W) | 0;
        if (cx2 > 0 && fg[cur2 - 1] && lab[cur2 - 1] < 0) { lab[cur2 - 1] = comp; stack[sp++] = cur2 - 1; }
        if (cx2 < W - 1 && fg[cur2 + 1] && lab[cur2 + 1] < 0) { lab[cur2 + 1] = comp; stack[sp++] = cur2 + 1; }
        if (cy2 > 0 && fg[cur2 - W] && lab[cur2 - W] < 0) { lab[cur2 - W] = comp; stack[sp++] = cur2 - W; }
        if (cy2 < H - 1 && fg[cur2 + W] && lab[cur2 + W] < 0) { lab[cur2 + W] = comp; stack[sp++] = cur2 + W; }
      }
      if (size > bestSize) { bestSize = size; best = comp; }
      comp++;
    }
    // dilate 2px to reclaim the anti-aliased edge, then keep only the component
    var keep = new Uint8Array(N);
    for (var i3 = 0; i3 < N; i3++) {
      if (lab[i3] === best) { keep[i3] = 1; continue; }
      var px3 = i3 % W, py3 = (i3 / W) | 0;
      if (px3 > 1 && lab[i3 - 1] === best) keep[i3] = 1;
      else if (px3 < W - 2 && lab[i3 + 1] === best) keep[i3] = 1;
      else if (py3 > 1 && lab[i3 - W] === best) keep[i3] = 1;
      else if (py3 < H - 2 && lab[i3 + W] === best) keep[i3] = 1;
    }
    // compose cutout with soft feathered alpha
    var mask = document.createElement("canvas"); mask.width = W; mask.height = H;
    var mctx = mask.getContext("2d"), mimg = mctx.createImageData(W, H);
    var minX = W, maxX = -1, minY = H, maxY = -1;
    for (var i4 = 0; i4 < N; i4++) {
      var p4 = i4 * 4;
      mimg.data[p4] = mimg.data[p4 + 1] = mimg.data[p4 + 2] = keep[i4] ? 255 : 0;
      mimg.data[p4 + 3] = keep[i4] ? 255 : 0;
      if (keep[i4]) { var xx = i4 % W, yy = (i4 / W) | 0; if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (yy < minY) minY = yy; if (yy > maxY) maxY = yy; }
    }
    mctx.putImageData(mimg, 0, 0);
    var out = document.createElement("canvas"); out.width = W; out.height = H;
    var octx = out.getContext("2d");
    octx.drawImage(c, 0, 0);
    octx.globalCompositeOperation = "destination-in";
    octx.filter = "blur(1.5px)"; octx.drawImage(mask, 0, 0); octx.filter = "none";
    octx.globalCompositeOperation = "destination-over";
    // decontaminate fringe: repaint semi-transparent edge pixels from nearest solid colour is overkill; blur already hides it
    return { canvas: out, mask: mask, W: W, H: H, box: { x0: minX, y0: minY, x1: maxX, y1: maxY }, keep: keep };
  }

  /* ---------- 1b. ISOLATE THE CLOTHES (person-aware) ----------
     The old flood-fill let the model leak in (hair, skin bridges, limbs).
     Proper isolation: MediaPipe selfie-segmentation gives the person,
     pose landmarks give neck/hip/knee/ankle lines, and the garment is
     person pixels that are NOT skin, NOT head/hair, inside the zone for
     its category (top: neck->below hip, bottom: hip->above shoes,
     dress: neck->below knee). Flat product photos (no person) fall
     back to the flood-fill cutout above. */
  var MP = null; // cached {seg, pose} promise
  function loadMP() {
    if (!MP) MP = (async function () {
      var vision = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm");
      var fileset = await vision.FilesetVision.createFilesetInstance(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
      async function tryCreate(make) { try { return await make("GPU"); } catch (e) { return await make("CPU"); } }
      var seg = await tryCreate(function (d) {
        return vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite", delegate: d },
          runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false
        });
      });
      var pose = await tryCreate(function (d) {
        return vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task", delegate: d },
          runningMode: "IMAGE", numPoses: 1
        });
      }).catch(function () { return null; });
      return { seg: seg, pose: pose };
    })();
    return MP;
  }
  function largestComp(fg, W, H) {
    var N = W * H, lab = new Int32Array(N).fill(-1), best = -1, bestSize = 0, comp = 0, stack = new Int32Array(N);
    for (var s0 = 0; s0 < N; s0++) {
      if (!fg[s0] || lab[s0] >= 0) continue;
      var sp = 0; stack[sp++] = s0; lab[s0] = comp; var size = 0;
      while (sp) {
        var cur = stack[--sp]; size++; var cx = cur % W, cy = (cur / W) | 0;
        if (cx > 0 && fg[cur - 1] && lab[cur - 1] < 0) { lab[cur - 1] = comp; stack[sp++] = cur - 1; }
        if (cx < W - 1 && fg[cur + 1] && lab[cur + 1] < 0) { lab[cur + 1] = comp; stack[sp++] = cur + 1; }
        if (cy > 0 && fg[cur - W] && lab[cur - W] < 0) { lab[cur - W] = comp; stack[sp++] = cur - W; }
        if (cy < H - 1 && fg[cur + W] && lab[cur + W] < 0) { lab[cur + W] = comp; stack[sp++] = cur + W; }
      }
      if (size > bestSize) { bestSize = size; best = comp; }
      comp++;
    }
    var keep = new Uint8Array(N);
    if (best >= 0) for (var i = 0; i < N; i++) if (lab[i] === best) keep[i] = 1;
    return { keep: keep, size: bestSize };
  }
  function dilate(m, W, H, it) {
    var N = W * H, cur = m;
    for (var k = 0; k < it; k++) {
      var nx = new Uint8Array(N);
      for (var i = 0; i < N; i++) {
        if (!cur[i]) continue;
        var x = i % W, y = (i / W) | 0;
        nx[i] = 1;
        if (x > 0) nx[i - 1] = 1; if (x < W - 1) nx[i + 1] = 1;
        if (y > 0) nx[i - W] = 1; if (y < H - 1) nx[i + W] = 1;
      }
      cur = nx;
    }
    return cur;
  }
  function fillHoles(keep, W, H) {
    var N = W * H, seen = new Uint8Array(N), q = new Int32Array(N), qh = 0, qt = 0;
    function push(i) { if (!seen[i]) { seen[i] = 1; q[qt++] = i; } }
    for (var x = 0; x < W; x++) { if (!keep[x]) push(x); if (!keep[(H - 1) * W + x]) push((H - 1) * W + x); }
    for (var y = 0; y < H; y++) { if (!keep[y * W]) push(y * W); if (!keep[y * W + W - 1]) push(y * W + W - 1); }
    while (qh < qt) {
      var c = q[qh++], cx = c % W, cy = (c / W) | 0;
      if (cx > 0 && !keep[c - 1] && !seen[c - 1]) push(c - 1);
      if (cx < W - 1 && !keep[c + 1] && !seen[c + 1]) push(c + 1);
      if (cy > 0 && !keep[c - W] && !seen[c - W]) push(c - W);
      if (cy < H - 1 && !keep[c + W] && !seen[c + W]) push(c + W);
    }
    var out = new Uint8Array(N);
    for (var i = 0; i < N; i++) out[i] = (keep[i] || !seen[i]) ? 1 : 0;
    return out;
  }
  function composeCutout(srcCanvas, keep, W, H) {
    var N = W * H;
    var mask = document.createElement("canvas"); mask.width = W; mask.height = H;
    var mctx = mask.getContext("2d"), mimg = mctx.createImageData(W, H);
    var minX = W, maxX = -1, minY = H, maxY = -1;
    for (var i = 0; i < N; i++) {
      var p = i * 4, v = keep[i] ? 255 : 0;
      mimg.data[p] = mimg.data[p + 1] = mimg.data[p + 2] = v; mimg.data[p + 3] = v;
      if (keep[i]) { var xx = i % W, yy = (i / W) | 0; if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (yy < minY) minY = yy; if (yy > maxY) maxY = yy; }
    }
    if (maxX < 0) throw new Error("empty");
    mctx.putImageData(mimg, 0, 0);
    var out = document.createElement("canvas"); out.width = W; out.height = H;
    var octx = out.getContext("2d");
    octx.drawImage(srcCanvas, 0, 0);
    octx.globalCompositeOperation = "destination-in";
    octx.filter = "blur(1.2px)"; octx.drawImage(mask, 0, 0); octx.filter = "none";
    octx.globalCompositeOperation = "destination-over";
    return { canvas: out, mask: mask, W: W, H: H, box: { x0: minX, y0: minY, x1: maxX, y1: maxY }, keep: keep };
  }
  function maskArray(m) {
    if (m.getAsFloat32Array) { var a = m.getAsFloat32Array(); if (a && a.length) return a; }
    if (m.getAsUint8Array) { var u = m.getAsUint8Array(), f = new Float32Array(u.length); for (var i = 0; i < u.length; i++) f[i] = u[i] / 255; return f; }
    throw new Error("mask api");
  }
  async function isolateClothes(img, kind) {
    var MAX = 512, sc = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
    var W = Math.max(8, Math.round(img.naturalWidth * sc)), H = Math.max(8, Math.round(img.naturalHeight * sc));
    var srcC = document.createElement("canvas"); srcC.width = W; srcC.height = H;
    var sctx = srcC.getContext("2d", { willReadFrequently: true });
    sctx.drawImage(img, 0, 0, W, H);
    var px;
    try { px = sctx.getImageData(0, 0, W, H).data; } catch (e) { throw new Error("cors"); }
    var N = W * H;
    try {
      var mp = await loadMP();
      // --- person mask from the selfie segmenter ---
      var segRes = mp.seg.segment(srcC);
      var cm = segRes.confidenceMasks && segRes.confidenceMasks[0];
      if (!cm) throw new Error("no person mask");
      var conf = maskArray(cm), mw = cm.getWidth(), mh = cm.getHeight();
      var person = new Uint8Array(N), pcount = 0;
      for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
        var mx = Math.min(mw - 1, (xx / W * mw) | 0), my = Math.min(mh - 1, (yy / H * mh) | 0);
        if (conf[my * mw + mx] > 0.45) { person[yy * W + xx] = 1; pcount++; }
      }
      var cover = pcount / N;
      if (cover < 0.04 || cover > 0.94) throw new Error("no clear person"); // flat product photo -> fallback
      // --- pose landmarks ---
      var lm = null;
      if (mp.pose) { try { var pr = mp.pose.detect(srcC); if (pr && pr.landmarks && pr.landmarks[0]) lm = pr.landmarks[0]; } catch (e) { lm = null; } }
      function pt(i) { var l = lm && lm[i]; if (!l || (l.visibility !== undefined && l.visibility < 0.35)) return null; return { x: l.x * W, y: l.y * H }; }
      function avg(idxs) {
        var pts = idxs.map(pt).filter(Boolean);
        if (!pts.length) return null;
        return { x: pts.reduce(function (a, p) { return a + p.x; }, 0) / pts.length, y: pts.reduce(function (a, p) { return a + p.y; }, 0) / pts.length };
      }
      var nose = pt(0), sh = avg([11, 12]), hip = avg([23, 24]), knee = avg([25, 26]), ank = avg([27, 28]);
      var shL = pt(11), shR = pt(12);
      var neckY = sh ? sh.y : H * 0.22, hipY = hip ? hip.y : H * 0.5;
      var torso = Math.max(10, hipY - neckY);
      var yTop, yBot;
      if (kind === "bottom") { yTop = hipY - 0.07 * torso; yBot = (ank ? ank.y : H * 0.92) - 0.045 * H; }
      else if (kind === "dress") { yTop = neckY - 0.01 * H; yBot = (knee ? knee.y : hipY + 0.5 * torso) + 0.10 * torso; }
      else if (kind === "skirt") { yTop = hipY - 0.05 * torso; yBot = (knee ? knee.y : hipY + 0.5 * torso) + 0.06 * torso; }
      else if (kind === "jacket") { yTop = neckY - 0.012 * H; yBot = hipY + 0.55 * torso; }
      else if (kind === "hat") { yTop = 0; yBot = neckY + 0.03 * H; }
      else if (kind === "shoes") { yTop = (ank ? ank.y : H * 0.8) - 0.03 * H; yBot = H; }
      else { yTop = neckY - 0.012 * H; yBot = hipY + 0.38 * torso; } // top: oversized hems allowed
      var headRx = 0, headY0 = -1, headY1 = -1, headCx = 0;
      if (nose && sh) {
        headCx = nose.x;
        headRx = Math.max(12, (shL && shR ? Math.abs(shR.x - shL.x) : W * 0.3) * 0.30);
        headY0 = nose.y - torso * 0.42; headY1 = sh.y + torso * 0.06;
      }
      var footL = avg([29, 30, 31]), footR = avg([32, 33, 34]);
      var cand = new Uint8Array(N);
      for (var i = 0; i < N; i++) {
        if (!person[i]) continue;
        var x = i % W, y = (i / W) | 0;
        if (y < yTop || y > yBot) continue;
        var p = i * 4, r = px[p], g = px[p + 1], b = px[p + 2];
        // skin in YCrCb (robust across tones) -> arms/neck/legs off
        var Y = 0.299 * r + 0.587 * g + 0.114 * b;
        var Cb = 128 - 0.168 * r - 0.213 * g + 0.0815 * b;
        var Cr = 128 + 0.5 * r - 0.418 * g - 0.0813 * b;
        var skin = Cr >= 133 && Cr <= 175 && Cb >= 77 && Cb <= 128 && r > g && g > b && (r - g) > 12;
        if (skin) continue;
        // head + hair around it (widened past the face, down to the shoulders)
        if (headRx && kind !== "hat" && y >= headY0 && y <= headY1) {
          var dxn = (x - headCx) / (headRx * 1.55);
          var dyn = (y - (headY0 + headY1) / 2) / Math.max(8, (headY1 - headY0) / 2);
          if (dxn * dxn + dyn * dyn <= 1) continue;
        }
        // shoes: only pixels near a foot landmark survive
        if (kind === "shoes") {
          var near = false;
          [footL, footR, ank].forEach(function (f) { if (f && Math.abs(x - f.x) < W * 0.11 && Math.abs(y - f.y) < H * 0.09) near = true; });
          if (!near) continue;
        }
        cand[i] = 1;
      }
      var big = largestComp(cand, W, H);
      if (big.size < N * 0.015) throw new Error("garment too small");
      // close small gaps (buttons, prints), keep garment, fill its holes
      var closed = dilate(big.keep, W, H, 2);
      var closedBig = largestComp(closed, W, H).keep;
      // erode back 1px so we don't eat into the model
      var eroded = new Uint8Array(N);
      for (var e = 0; e < N; e++) {
        if (!closedBig[e]) continue;
        var ex = e % W, ey = (e / W) | 0;
        if ((ex === 0 || closedBig[e - 1]) && (ex === W - 1 || closedBig[e + 1]) && (ey === 0 || closedBig[e - W]) && (ey === H - 1 || closedBig[e + W])) eroded[e] = 1;
      }
      var keep2 = largestComp(eroded, W, H).keep;
      keep2 = fillHoles(keep2, W, H);
      return composeCutout(srcC, keep2, W, H);
    } catch (e) {
      return cutoutClothes(img); // no person / ML unavailable -> flood-fill cutout
    }
  }

  /* ---------- 2. Silhouette profile: width + centre per row ---------- */
  function silhouette(cut) {
    var W = cut.W, H = cut.H, box = cut.box, keep = cut.keep;
    var rows = [];
    for (var r = 0; r < ROWS; r++) {
      var y = Math.round(box.y0 + (box.y1 - box.y0) * (r / (ROWS - 1)));
      var lo = W, hi = -1, sum = 0, n = 0;
      for (var x = box.x0; x <= box.x1; x++) {
        if (keep[y * W + x]) { if (x < lo) lo = x; if (x > hi) hi = x; sum += x; n++; }
      }
      rows.push(n ? { y: y, lo: lo, hi: hi, c: sum / n, w: hi - lo + 1 } : null);
    }
    // fill gaps, then smooth (3 passes) so the loft is silky, not stepped
    var last = null;
    rows.forEach(function (row, i) { if (row) last = row; else if (last) rows[i] = { y: box.y0 + (box.y1 - box.y0) * i / (ROWS - 1), lo: last.lo, hi: last.hi, c: last.c, w: last.w }; });
    var next = null;
    for (var i = ROWS - 1; i >= 0; i--) { if (rows[i]) next = rows[i]; else if (next) rows[i] = { y: box.y0, lo: next.lo, hi: next.hi, c: next.c, w: next.w }; }
    for (var pass = 0; pass < 3; pass++) {
      var s = rows.map(function (r) { return { y: r.y, c: r.c, w: r.w, lo: r.lo, hi: r.hi }; });
      for (var j = 1; j < ROWS - 1; j++) {
        rows[j].w = (s[j - 1].w + 2 * s[j].w + s[j + 1].w) / 4;
        rows[j].c = (s[j - 1].c + 2 * s[j].c + s[j + 1].c) / 4;
        rows[j].lo = rows[j].c - rows[j].w / 2; rows[j].hi = rows[j].c + rows[j].w / 2;
      }
    }
    return rows;
  }

  /* ---------- 3. The 4,096-face mesh ---------- */
  function buildGeometry(THREE, cut, rows, kind) {
    var box = cut.box, bw = Math.max(1, box.x1 - box.x0), bh = Math.max(1, box.y1 - box.y0);
    var depthRatio = kind === "dress" ? 0.62 : kind === "bottom" ? 0.58 : kind === "shoes" ? 0.95 : 0.46;
    var GH = 2; // garment height in world units
    var pos = [], uvA = [], idx = [];
    var lum = cut.canvas.getContext("2d", { willReadFrequently: true })
      .getImageData(0, 0, cut.W, cut.H).data;
    function luminance(u, v) {
      var x = clamp(Math.round(box.x0 + u * bw), 0, cut.W - 1), y = clamp(Math.round(box.y0 + (1 - v) * bh), 0, cut.H - 1);
      var p = (y * cut.W + x) * 4;
      return (lum[p] * 0.299 + lum[p + 1] * 0.587 + lum[p + 2] * 0.114) / 255;
    }
    for (var r = 0; r < ROWS; r++) {
      var row = rows[r], v = 1 - r / (ROWS - 1);           // v=1 top
      var yTop = (v - 0.5) * GH;
      var rx = Math.max(0.02, (row.w / bw) * GH * (bw / bh) * 0.5);
      // taper the neckline / waistband / hem so openings close softly
      var edge = Math.min(r, ROWS - 1 - r);
      var openTaper = 1 - 0.42 * Math.exp(-edge * 1.4);
      rx *= openTaper;
      var rz = rx * depthRatio * (1 + 0.10 * Math.sin(v * Math.PI));
      var cx = ((row.c - (box.x0 + bw / 2)) / bw) * GH * (bw / bh);
      for (var sgm = 0; sgm < AROUND; sgm++) {
        var a = (sgm / AROUND) * Math.PI * 2;
        var ca = Math.cos(a), sa = Math.sin(a);
        // superellipse: flatter front/back, fuller sides = a real garment cross-section
        var pxr = Math.sign(sa) * Math.pow(Math.abs(sa), 0.82) * rx;
        var pzr = Math.sign(ca) * Math.pow(Math.abs(ca), 0.9) * rz;
        // fabric wrinkles: fold waves + luminance valleys pulled in
        var uPlain = 0.5 + (cx + pxr) / Math.max(0.001, GH * (bw / bh));
        var fold = Math.sin(a * 9 + v * 6.0) * 0.5 + Math.sin(a * 17 - v * 11.0) * 0.3;
        var lumv = luminance(clamp(uPlain, 0, 1), v);
        var wrinkle = (fold * 0.010 + (lumv - 0.55) * 0.028) * GH * 0.5;
        var rl = Math.hypot(pxr, pzr) || 1;
        pxr += (pxr / rl) * wrinkle; pzr += (pzr / rl) * wrinkle;
        var yy = yTop + Math.sin(a * 5 + v * 4.0) * wrinkle * 0.35;
        pos.push(cx + pxr, yy, pzr);
        uvA.push(clamp(0.5 + (cx + pxr) / Math.max(0.001, GH * (bw / bh)), 0, 1), v);
      }
    }
    for (var r2 = 0; r2 < ROWS - 1; r2++) {
      for (var s2 = 0; s2 < AROUND; s2++) {
        var a0 = r2 * AROUND + s2, a1 = r2 * AROUND + (s2 + 1) % AROUND;
        var b0 = a0 + AROUND, b1 = a1 + AROUND;
        idx.push(a0, b0, a1, a1, b0, b1);
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvA, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals(); // smooth shading over shared verts = silky
    return geo;
  }

  /* ---------- viewer ---------- */
  var VIEW = null;
  async function ensureViewer(container) {
    if (VIEW) return VIEW;
    var THREE = await import("three");
    var OrbitControls = (await import("three/addons/controls/OrbitControls.js")).OrbitControls;
    var RoomEnvironment = (await import("three/addons/environments/RoomEnvironment.js")).RoomEnvironment;
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);
    renderer.domElement.className = "try3d-canvas";
    var scene = new THREE.Scene();
    var pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0.2, 6.4);
    var controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.07;
    controls.minDistance = 2.2; controls.maxDistance = 9;
    controls.autoRotate = true; controls.autoRotateSpeed = 1.1;
    controls.addEventListener("start", function () { controls.autoRotate = false; });
    var hemi = new THREE.HemisphereLight(0xffffff, 0x8a8578, 0.55); scene.add(hemi);
    var key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 5, 4); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.radius = 6;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xdfeaff, 1.1); rim.position.set(-4, 2, -3); scene.add(rim);
    var ground = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.ShadowMaterial({ opacity: 0.22 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -1.8; ground.receiveShadow = true; scene.add(ground);
    var group = new THREE.Group(); scene.add(group);
    function resize() {
      var w = container.clientWidth || 600, h = container.clientHeight || 600;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(container);
    var raf = 0;
    (function loop() {
      raf = requestAnimationFrame(loop); controls.update();
      if (VIEW && VIEW.pop) {
        var p = VIEW.pop, t = Math.min(1, (performance.now() - p.start) / 900);
        var e = 1 - Math.pow(1 - t, 3);
        var s = 0.82 + 0.18 * e + Math.sin(Math.min(1, t * 1.35) * Math.PI) * 0.045 * (1 - t);
        p.group.scale.setScalar(s);
        if (t >= 1) { p.group.scale.setScalar(1); VIEW.pop = null; }
      }
      renderer.render(scene, camera);
    })();
    VIEW = { THREE: THREE, renderer: renderer, scene: scene, camera: camera, controls: controls, group: group, container: container, mesh: null, dispose: function () { cancelAnimationFrame(raf); } };
    return VIEW;
  }

  function kindOf(item) {
    var t = (((item && item.type) || "") + " " + ((item && item.name) || "")).toLowerCase();
    if (/hat|beanie|bonnet|\bcap\b/.test(t)) return "hat";
    if (/shoe|sneaker|boot|heel|trainer/.test(t)) return "shoes";
    if (/dress|gown/.test(t)) return "dress";
    if (/skirt/.test(t)) return "skirt";
    if (/pant|jean|short|trouser|bottom|chino|jogger|legging/.test(t)) return "bottom";
    if (/jacket|blazer|trench|bomber/.test(t)) return "jacket";
    return "top";
  }
  var KIND_LABEL = { top: "Top → torso + sleeves", jacket: "Jacket → torso + arms", bottom: "Bottoms → legs", skirt: "Skirt → waist + legs", dress: "Dress → whole body", shoes: "Shoes → feet", hat: "Hat → head" };
  var FABRIC = { top: 0.88, jacket: 0.72, dress: 0.65, bottom: 0.95, skirt: 0.7, shoes: 0.45, hat: 0.8 };

  function clearGroup(view) {
    while (view.group.children.length) {
      var ch = view.group.children.pop(); view.group.remove(ch);
      (function dis(o) { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map) m.map.dispose(); if (m.bumpMap && m.bumpMap !== m.map) m.bumpMap.dispose(); m.dispose(); }); } if (o.children) o.children.forEach(dis); })(ch);
    }
  }
  function limb(THREE, a, b, r, mat) {
    var dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    var m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len - r * 1.2), 4, 12), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true; return m;
  }
  // Neutral 3D body built from the proportions detected in YOUR photo
  // (window.__fitmePose, set by app.js) — no person/model photo involved.
  function buildBody(THREE) {
    var P = (typeof window !== "undefined" && window.__fitmePose) || {};
    var sw = THREE.MathUtils.clamp((P.shoulderWidth || 0.26) / 0.26, 0.75, 1.35);
    var hw = THREE.MathUtils.clamp((P.hipWidth || 0.2) / 0.2, 0.75, 1.4);
    var g = new THREE.Group();
    var mat = new THREE.MeshPhysicalMaterial({ color: 0xb3a08e, roughness: 0.62, metalness: 0, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff) });
    // Ball-joints at every articulation, in the SAME material/colour as the body.
    var jointMat = mat;
    var shY = 1.18, hipY = 0.12, shHalf = 0.56 * sw, hipHalf = 0.44 * hw;
    // Limb landmark vertices from YOUR photo (MediaPipe pose points): X is
    // anchored on shoulder width, Y on the shoulder->ankle span, so joint
    // positions / limb lengths below are measured from your picture instead
    // of a fixed template. Points the detector didn't see fall back.
    var seenP = function (p) { return p && p.x != null && p.y != null && (p.visibility == null || p.visibility >= 0.35); };
    var _shMid = seenP(P.shoulder) ? P.shoulder : (seenP(P.shoulderL) && seenP(P.shoulderR) ? { x: (P.shoulderL.x + P.shoulderR.x) / 2, y: (P.shoulderL.y + P.shoulderR.y) / 2 } : { x: 0.5, y: 0.22 });
    var _ankMid = seenP(P.ankle) ? P.ankle : (seenP(P.ankleL) && seenP(P.ankleR) ? { x: (P.ankleL.x + P.ankleR.x) / 2, y: (P.ankleL.y + P.ankleR.y) / 2 } : { x: 0.5, y: 0.97 });
    var _cx = _shMid.x;
    var _scaleY = (shY + 1.58) / Math.max(0.2, _ankMid.y - _shMid.y);
    var _photoShW = seenP(P.shoulderL) && seenP(P.shoulderR) ? Math.abs(P.shoulderR.x - P.shoulderL.x) : (P.shoulderWidth || 0.26);
    var _scaleX = (2 * shHalf) / Math.max(0.05, _photoShW);
    if (seenP(P.hip)) hipY = THREE.MathUtils.clamp(shY - (P.hip.y - _shMid.y) * _scaleY, -0.15, 0.4);
    var torso = new THREE.Mesh(new THREE.CylinderGeometry(shHalf * 0.92, hipHalf * 1.02, shY - hipY, 28), mat);
    torso.position.y = (shY + hipY) / 2; torso.scale.z = 0.62; torso.castShadow = true; g.add(torso);
    function sph(x, y, z, r, sx, sy, sz) { var m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat); m.position.set(x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); m.castShadow = true; g.add(m); return m; }
    sph(0, shY + 0.02, 0, 0.3, shHalf / 0.3, 0.62, 0.55); // shoulder mass
    sph(0, shY - 0.30, 0, 0.3, (shHalf / 0.3) * 0.94, 0.95, 0.54); // chest mass
    sph(0, hipY + 0.06, 0, 0.3, hipHalf / 0.3, 0.78, 0.56); // pelvis mass
    sph(0, shY + 0.5, 0, 0.27, 1, 1.18, 0.94); // head
    var jt = function (x, y, z, r) { var m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), jointMat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    jt(0, shY + 0.16, 0, 0.125); // neck ball-joint
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.24, 16), mat);
    neck.position.y = shY + 0.2; neck.castShadow = true; g.add(neck);
    var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
    // Map a photo landmark vertex onto the model (clamped so a stray
    // detection can't fling a limb across the scene).
    function mp(p, fb) {
      if (!seenP(p)) return fb;
      return V(
        THREE.MathUtils.clamp((p.x - _cx) * _scaleX, -1.5, 1.5),
        THREE.MathUtils.clamp(shY - (p.y - _shMid.y) * _scaleY, -1.75, shY + 0.35),
        THREE.MathUtils.clamp((p.z || 0) * _scaleY * 0.6, -0.35, 0.35));
    }
    var MJ = {};
    [-1, 1].forEach(function (s) {
      var L = s < 0;
      MJ[L ? "L" : "R"] = {
        sh: mp(L ? P.shoulderL : P.shoulderR, V(s * shHalf * 0.98, shY - 0.02, 0)),
        el: mp(L ? P.elbowL : P.elbowR, V(s * (shHalf + 0.22), shY - 0.55, 0)),
        wr: mp(L ? P.wristL : P.wristR, V(s * (shHalf + 0.3), shY - 1.02, 0.04)),
        hip: mp(L ? P.hipL : P.hipR, V(s * hipHalf * 0.55, hipY - 0.05, 0)),
        knee: mp(L ? P.kneeL : P.kneeR, V(s * hipHalf * 0.62, -0.75, 0)),
        ank: mp(L ? P.ankleL : P.ankleR, V(s * hipHalf * 0.66, -1.58, 0))
      };
    });
    // Leg polish: level both feet on the ground plane (foot bottom = -1.70,
    // matching the shadow + height meter) and keep knees/ankles from
    // splaying or crossing when a photo detection is noisy.
    (function () {
      var feetY = THREE.MathUtils.clamp(Math.min(MJ.L.ank.y, MJ.R.ank.y), -1.585, -1.2);
      ["L", "R"].forEach(function (side) {
        var j = MJ[side];
        var dy = feetY - j.ank.y;
        j.ank.y = feetY; j.knee.y += dy * 0.45;
        j.knee.x = THREE.MathUtils.clamp(j.knee.x, j.hip.x - 0.24, j.hip.x + 0.24);
        j.ank.x = THREE.MathUtils.clamp(j.ank.x, j.knee.x - 0.3, j.knee.x + 0.3);
        j.ank.z = THREE.MathUtils.clamp(j.ank.z, -0.18, 0.18);
        j.knee.z = THREE.MathUtils.clamp(j.knee.z, -0.18, 0.18);
      });
    })();
    // Segment lengths measured from those vertices scale limb thickness a
    // little (longer limbs -> slightly thicker), tightly clamped so a bad
    // detection can't distort the body.
    function avgSeg(a, b) { return (MJ.L[a].distanceTo(MJ.L[b]) + MJ.R[a].distanceTo(MJ.R[b])) / 2; }
    var rArm = THREE.MathUtils.clamp(avgSeg("sh", "el") / 0.58, 0.92, 1.12);
    var rFore = THREE.MathUtils.clamp(avgSeg("el", "wr") / 0.55, 0.92, 1.12);
    var rThigh = THREE.MathUtils.clamp(avgSeg("hip", "knee") / 0.82, 0.92, 1.13);
    var rShin = THREE.MathUtils.clamp(avgSeg("knee", "ank") / 0.83, 0.92, 1.13);
    var J = {};
    [-1, 1].forEach(function (s) {
      var jp = MJ[s < 0 ? "L" : "R"], sh = jp.sh, el = jp.el, wr = jp.wr;
      g.add(limb(THREE, sh, el, 0.105 * sw * rArm, mat)); g.add(limb(THREE, el, wr, 0.085 * sw * rFore, mat));
      jt(sh.x, sh.y, sh.z, 0.145); jt(el.x, el.y, el.z, 0.12); jt(wr.x, wr.y, wr.z, 0.088); // shoulder / elbow / wrist joints
      var hDir = new THREE.Vector3().subVectors(wr, el); if (hDir.lengthSq() < 0.0001) hDir.set(0, -1, 0); hDir.normalize();
      var handP = wr.clone().addScaledVector(hDir, 0.1);
      sph(handP.x, handP.y, handP.z, 0.09, 1, 1.25, 1); // hand, continuing the forearm direction
      [-0.05, 0, 0.05].forEach(function (fo) { var f0 = wr.clone().addScaledVector(hDir, 0.2); f0.x += fo; var f1 = wr.clone().addScaledVector(hDir, 0.32); f1.x += fo * 1.7; f1.z += 0.01; g.add(limb(THREE, f0, f1, 0.024, mat)); }); // fingers
      var hip = jp.hip, knee = jp.knee, ank = jp.ank;
      var calfP = knee.clone().lerp(ank, 0.3);
      var thighTop = hip.clone().lerp(knee, 0.22);
      g.add(limb(THREE, hip, knee, 0.155 * hw * rThigh, mat));
      sph(thighTop.x, thighTop.y, thighTop.z, 0.155 * hw * rThigh, 1, 1.35, 1); // thigh-top mass blends hip into leg
      g.add(limb(THREE, knee, calfP, 0.118 * hw * rShin, mat)); // calf mass
      g.add(limb(THREE, calfP, ank, 0.095 * hw * rShin, mat)); // tapering down to the ankle
      jt(hip.x, hip.y, hip.z, 0.16); jt(knee.x, knee.y, knee.z, 0.145); jt(ank.x, ank.y, ank.z, 0.09); // hip / knee / ankle joints
      J[s < 0 ? "L" : "R"] = { sh: sh, el: el, wr: wr, hip: hip, knee: knee, ank: ank };
      var foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.34), mat);
      foot.position.set(ank.x, ank.y - 0.08, ank.z + 0.08); foot.castShadow = true; g.add(foot);
      sph(ank.x, ank.y - 0.09, ank.z + 0.22, 0.08, 1.05, 0.5, 1.2); // toes, flattened into the foot (kept inside the shoe sole)
      sph(ank.x, ank.y - 0.07, ank.z - 0.06, 0.075, 1, 0.75, 1); // heel
    });
    g.userData.fit = { shHalf: shHalf, hipHalf: hipHalf, shY: shY, hipY: hipY, sw: sw, hw: hw, J: J, armR: 0.105 * sw * rArm, foreR: 0.085 * sw * rFore, thighR: 0.155 * hw * rThigh, shinR: 0.118 * hw * rShin, headY: shY + 0.5, headR: 0.27, meas: { upperArm: avgSeg("sh", "el"), forearm: avgSeg("el", "wr"), thigh: avgSeg("hip", "knee"), shin: avgSeg("knee", "ank"), torso: shY - hipY, shoulderW: 2 * shHalf, hipW: 2 * hipHalf } };
    return g;
  }
  /* ---------- height meter: a ruler standing beside the model ----------
     Rebuilt with the body every time a new photo arrives, so the head-height
     marker visibly moves (and the badge reports the change) when the model
     built from your picture changes. */
  function modelHeightInfo(body) {
    var P = (typeof window !== "undefined" && window.__fitmePose) || {};
    var fit = body && body.userData && body.userData.fit;
    var headTop = fit ? fit.headY + fit.headR * 1.18 : 2.0;
    var footY = -1.70;
    if (fit && fit.J && fit.J.L && fit.J.R) footY = Math.min(fit.J.L.ank.y, fit.J.R.ank.y) - 0.12;
    var real = parseFloat(P.heightCm || window.__fitmeHeightCm || ((document.getElementById("height") || {}).value) || NaN);
    if (!(real >= 100 && real <= 230)) real = 172; // typical default until a height/photo calibration is set
    return { headTop: headTop, footY: footY, cm: Math.round(real), calibrated: P.heightCm || window.__fitmeHeightCm ? true : false };
  }
  function meterLabel(THREE, text, scaleW, color, px) {
    var c = document.createElement("canvas"); c.width = 256; c.height = 96;
    var g = c.getContext("2d");
    g.font = "700 " + (px || 46) + "px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = "rgba(255,255,255,.9)"; g.shadowBlur = 6;
    g.fillStyle = color || "#4a4238"; g.fillText(text, 128, 50);
    var tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    s.scale.set(scaleW || 0.4, (scaleW || 0.4) * 0.375, 1); s.renderOrder = 10;
    return s;
  }
  function buildMeter(view, body) {
    var THREE = view.THREE, info = modelHeightInfo(body);
    var g = new THREE.Group();
    var meterX = 1.32, perCm = (info.headTop - info.footY) / info.cm;
    var topCm = Math.ceil((info.cm + 12) / 20) * 20, topY = info.footY + topCm * perCm;
    var poleMat = new THREE.MeshStandardMaterial({ color: 0x8a8074, roughness: 0.5, metalness: 0.4 });
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, topY - info.footY, 10), poleMat);
    pole.position.set(meterX, (topY + info.footY) / 2, 0); g.add(pole);
    var base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.3), poleMat);
    base.position.set(meterX, info.footY + 0.015, 0); g.add(base);
    var tickMat = new THREE.MeshBasicMaterial({ color: 0x4a4238 });
    for (var cm = 0; cm <= topCm; cm += 10) {
      var y = info.footY + cm * perCm, big = cm % 20 === 0;
      var tick = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.16 : 0.09, 0.012, 0.012), tickMat);
      tick.position.set(meterX - (big ? 0.08 : 0.045), y, 0); g.add(tick);
      if (big) { var lab = meterLabel(THREE, String(cm), 0.34); lab.position.set(meterX + 0.26, y, 0); g.add(lab); }
    }
    // Head-height marker: an orange bar reaching from the model to the ruler,
    // with an arrowhead at the pole and the height in cm.
    var markMat = new THREE.MeshBasicMaterial({ color: 0xe8830c });
    var bar = new THREE.Mesh(new THREE.BoxGeometry(meterX - 0.35, 0.022, 0.022), markMat);
    bar.position.set((meterX + 0.35) / 2, info.headTop, 0); g.add(bar);
    var tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 16), markMat);
    tip.rotation.z = -Math.PI / 2; tip.position.set(meterX - 0.02, info.headTop, 0); g.add(tip);
    var headLab = meterLabel(THREE, info.cm + " cm", 0.62, "#e8830c", 54);
    headLab.position.set(meterX + 0.05, info.headTop + 0.17, 0); g.add(headLab);
    view.group.add(g);
    // Badge in the corner of the viewer: current height + change vs last build.
    try {
      var host = view.container;
      if (host && getComputedStyle(host).position === "static") host.style.position = "relative";
      var badge = document.getElementById("heightMeterBadge");
      if (!badge && host) {
        badge = document.createElement("div"); badge.id = "heightMeterBadge";
        badge.style.cssText = "position:absolute;top:8px;right:8px;z-index:5;background:rgba(255,251,243,.92);border:1px solid #e8830c;color:#4a3421;padding:5px 10px;border-radius:999px;font:600 13px system-ui,sans-serif;pointer-events:none";
        host.appendChild(badge);
      }
      if (badge) {
        var prev = window.__fitmePrevModelCm, txt = "📏 Model height: " + info.cm + " cm" + (info.calibrated ? "" : " (est.)");
        if (typeof prev === "number" && prev !== info.cm) txt += (info.cm > prev ? "  ▲ +" : "  ▼ ") + (info.cm - prev) + " cm vs previous photo";
        badge.textContent = txt;
      }
      window.__fitmePrevModelCm = info.cm;
    } catch (e) {}
    return info;
  }
  /* ---------- garment-type aware fitting: each piece of clothing goes on
     the body part it actually covers (sleeves on arms, trouser legs on
     legs, hat on head, shoe on each foot) ---------- */
  function detectSleeves(cut, item) {
    var nm = (((item && item.name) || "") + " " + ((item && item.type) || "")).toLowerCase();
    if (/sleeveless|tank|spaghetti/.test(nm)) return "none";
    if (/long[- ]sleeve/.test(nm)) return "long";
    if (/short[- ]sleeve|t-shirt|tee\b/.test(nm)) return "short";
    var W = cut.W, H = cut.H, box = cut.box, keep = cut.keep, bh = Math.max(1, box.y1 - box.y0);
    function rowW(f) {
      var y = Math.round(box.y0 + f * bh), lo = W, hi = -1;
      for (var x = box.x0; x <= box.x1; x++) if (keep[y * W + x]) { if (x < lo) lo = x; if (x > hi) hi = x; }
      return hi < 0 ? 0 : hi - lo + 1;
    }
    var chest = rowW(0.16); if (!chest) return "short";
    var extent = 0;
    for (var f = 0.1; f < 0.85; f += 0.03) if (rowW(f) > chest * 1.13) extent = f;
    if (extent > 0.55) return "long";
    if (extent > 0.27) return "short";
    return "none";
  }
  function buildFittedGarment(THREE, mat, soleMat, cut, kind, fit, item) {
    var g = new THREE.Group();
    var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
    // Chosen clothing size (set by the app): scales garment ease vs the recommended size.
    var sf = Math.max(0.78, Math.min(1.28, window.__fitmeSizeFactor || 1));
    var hemShift = (sf - 1) * 0.30; // bigger size hangs a touch longer; smaller rides up
    function remap(geo, u0, u1, v0, v1, front) {
      var uv = geo.attributes.uv;
      for (var i = 0; i < uv.count; i++) {
        var u = front ? uv.getX(i) + 0.5 : uv.getX(i); if (u > 1) u -= 1;
        uv.setXY(i, u0 + (u1 - u0) * u, v0 + (v1 - v0) * uv.getY(i));
      }
      uv.needsUpdate = true;
    }
    function tube(p0, p1, r0, r1, o) {
      o = o || {};
      var dir = new THREE.Vector3().subVectors(p1, p0), len = Math.max(0.01, dir.length());
      var geo = new THREE.CylinderGeometry(r1, r0, len, o.radial || 24, o.hseg || 6, true);
      remap(geo, o.u0 !== undefined ? o.u0 : 0, o.u1 !== undefined ? o.u1 : 1, o.v0 !== undefined ? o.v0 : 0, o.v1 !== undefined ? o.v1 : 1, o.front !== false);
      if (o.profile) {
        var pp = geo.attributes.position;
        for (var pi = 0; pi < pp.count; pi++) {
          var pt = (pp.getY(pi) + len / 2) / len, pk = o.profile(Math.max(0, Math.min(1, pt)));
          pp.setX(pi, pp.getX(pi) * pk); pp.setZ(pi, pp.getZ(pi) * pk);
        }
      }
      if (o.flatZ) { geo.scale(1, 1, o.flatZ); geo.computeVertexNormals(); }
      if (o.pleat) {
        var pa = geo.attributes.position;
        for (var i = 0; i < pa.count; i++) {
          if (pa.getY(i) < -len / 2 + 0.001) {
            var px = pa.getX(i), pz = pa.getZ(i), ang = Math.atan2(pz, px);
            var k = 1 + 0.07 * Math.sin(ang * 9); pa.setX(i, px * k); pa.setZ(i, pz * k);
          }
        }
        geo.computeVertexNormals();
      }
      var m = new THREE.Mesh(geo, o.mat || mat);
      m.position.copy(p0).addScaledVector(dir, 0.5);
      if (Math.abs(dir.clone().normalize().y) < 0.999) m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
      m.castShadow = true; g.add(m); return m;
    }
    function addMesh(geo, material, x, y, z, sx, sy, sz) {
      var m = new THREE.Mesh(geo, material); m.position.set(x, y, z);
      if (sx !== undefined) m.scale.set(sx, sy, sz);
      m.castShadow = true; g.add(m); return m;
    }
    var shY = fit.shY, hipY = fit.hipY, shHalf = fit.shHalf, hipHalf = fit.hipHalf;
    var nm = (((item && item.name) || "") + " " + ((item && item.type) || "")).toLowerCase();
    var isJacket = kind === "jacket";
    // Shaping profiles: radius multiplier along a tube (t=0 at p0, 1 at p1)
    // so garments follow the body's own curves instead of straight cones.
    function prof(pts) {
      return function (t) {
        if (t <= pts[0][0]) return pts[0][1];
        for (var i = 1; i < pts.length; i++) {
          if (t <= pts[i][0]) {
            var a = pts[i - 1], b = pts[i], f = (t - a[0]) / Math.max(0.0001, b[0] - a[0]);
            return a[1] + (b[1] - a[1]) * f;
          }
        }
        return pts[pts.length - 1][1];
      };
    }
    var torsoProfile = prof([[0, 1], [0.28, 0.93], [0.52, 0.91], [0.74, 1.01], [0.9, 1], [1, 0.85]]); // hem -> cinched waist -> chest -> neckline
    var bicepProfile = prof([[0, 1], [0.35, 1.07], [0.8, 0.98], [1, 0.94]]);
    var foreProfile = prof([[0, 1], [0.3, 1.08], [0.75, 0.97], [1, 0.9]]);
    var thighProfile = prof([[0, 1], [0.4, 1.08], [0.85, 0.97], [1, 0.93]]);
    var shinProfile = prof([[0, 1], [0.3, 1.09], [0.75, 0.97], [1, 0.9]]);
    var waistProfile = prof([[0, 1], [0.5, 0.97], [1, 0.93]]);
    var skirtProfile = prof([[0, 1], [0.45, 0.98], [0.75, 1.03], [1, 1]]);
    var dressSkirtProfile = prof([[0, 1], [0.5, 0.97], [0.82, 1.02], [1, 0.96]]);
    function torsoPiece(yBot, vBot, easeTop, easeBot) {
      tube(V(0, yBot - hemShift, 0), V(0, shY + 0.10, 0), hipHalf * easeBot * sf, shHalf * easeTop * sf,
        { u0: 0, u1: 1, v0: vBot, v1: 1, flatZ: 0.66, radial: 36, hseg: 14, profile: torsoProfile });
    }
    function sleeves(mode) {
      if (mode === "none") return;
      ["L", "R"].forEach(function (sd) {
        var J = fit.J[sd]; if (!J) return;
        var u0 = sd === "L" ? 0.02 : 0.81, u1 = sd === "L" ? 0.19 : 0.98;
        var endU = mode === "long" ? J.el : J.sh.clone().lerp(J.el, 0.55);
        tube(J.sh, endU, fit.armR * 1.32 * sf, fit.armR * 1.16 * sf, { u0: u0, u1: u1, v0: 0.88, v1: mode === "long" ? 0.52 : 0.58, front: false, radial: 18, hseg: 8, flatZ: 0.94, profile: bicepProfile });
        if (mode === "long") tube(J.el, J.wr.clone().lerp(J.el, 0.08), fit.foreR * 1.26 * sf, fit.foreR * 1.15 * sf, { u0: u0, u1: u1, v0: 0.52, v1: 0.06, front: false, radial: 18, hseg: 8, flatZ: 0.94, profile: foreProfile });
      });
    }
    function legPieces(vTop, vBot, throughKnee, shinT) {
      ["L", "R"].forEach(function (sd) {
        var J = fit.J[sd]; if (!J) return;
        var u0 = sd === "L" ? 0.02 : 0.52, u1 = sd === "L" ? 0.48 : 0.98;
        var vMid = vTop + (vBot - vTop) * 0.55;
        // Ease sized to clear the body's knee joint ball and calf mass.
        tube(J.hip, J.knee, fit.thighR * 1.24 * sf, fit.thighR * 1.16 * sf, { u0: u0, u1: u1, v0: vTop, v1: vMid, front: false, radial: 20, hseg: 8, flatZ: 0.95, profile: thighProfile });
        if (throughKnee) tube(J.knee, J.knee.clone().lerp(J.ank, shinT), fit.shinR * 1.34 * sf, fit.shinR * 1.20 * sf, { u0: u0, u1: u1, v0: vMid, v1: vBot, front: false, radial: 20, hseg: 8, flatZ: 0.95, profile: shinProfile });
      });
    }
    if (kind === "bottom") {
      tube(V(0, hipY - 0.34, 0), V(0, hipY + 0.22, 0), hipHalf * 1.10 * sf, hipHalf * 1.06 * sf, { u0: 0, u1: 1, v0: 0.60, v1: 1, flatZ: 0.66, radial: 32, hseg: 8, profile: waistProfile });
      if (/short/.test(nm)) legPieces(0.62, 0.30, false, 0);
      else if (/capri/.test(nm)) legPieces(0.78, 0.05, true, 0.45);
      else legPieces(0.78, 0.03, true, 0.88);
    } else if (kind === "skirt") {
      // Hem at mid-thigh: legs below stay untouched
      tube(V(0, hipY - 0.45 - hemShift, 0), V(0, hipY + 0.18, 0), hipHalf * 1.38 * sf, hipHalf * 1.08 * sf, { u0: 0, u1: 1, v0: 0, v1: 1, flatZ: 0.74, radial: 40, hseg: 10, pleat: true, profile: skirtProfile });
    } else if (kind === "dress") {
      torsoPiece(hipY + 0.04, 0.42, 1.04, 1.10);
      // Hem above the knee, not down the legs
      tube(V(0, hipY - 0.50 - hemShift, 0), V(0, hipY + 0.14, 0), hipHalf * 1.48 * sf, hipHalf * 1.10 * sf, { u0: 0, u1: 1, v0: 0, v1: 0.48, flatZ: 0.74, radial: 40, hseg: 10, pleat: true, profile: dressSkirtProfile });
      sleeves(/sleeve/.test(nm) ? detectSleeves(cut, item) : "none");
    } else if (kind === "shoes") {
      ["L", "R"].forEach(function (sd) {
        var J = fit.J[sd]; if (!J) return;
        // Anchor to the leveled ankle so shoes sit on the feet at any photo pose
        // (sole bottom = ank.y - 0.1225, matching the body's foot bottom).
        var ax = J.ank.x, ay = J.ank.y, az = J.ank.z;
        addMesh(new THREE.SphereGeometry(1, 24, 16), mat, ax, ay - 0.035, az + 0.10, 0.095, 0.062, 0.20);
        addMesh(new THREE.SphereGeometry(1, 20, 14), mat, ax, ay - 0.055, az + 0.27, 0.088, 0.052, 0.10);
        addMesh(new THREE.BoxGeometry(0.17, 0.035, 0.44), soleMat, ax, ay - 0.105, az + 0.10);
        if (/heel|boot/.test(nm)) addMesh(new THREE.BoxGeometry(0.14, 0.09, 0.07), soleMat, ax, ay - 0.07, az - 0.13);
      });
    } else if (kind === "hat") {
      var dome = addMesh(new THREE.SphereGeometry(fit.headR * 1.10, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), mat, 0, shY + 0.66, 0, 1, 0.80, 0.97);
      dome.rotation.x = -0.10;
      addMesh(new THREE.CylinderGeometry(fit.headR * 1.08, fit.headR * 1.22, 0.025, 28), mat, 0, shY + 0.63, 0.05, 1, 1, 1.12);
    } else { // top / jacket — ends AT the hips; only pants may cover the legs
      torsoPiece(isJacket ? hipY - 0.08 : hipY + 0.02, isJacket ? 0.02 : 0.12, isJacket ? 1.12 : 1.05, isJacket ? 1.16 : 1.09);
      sleeves(isJacket ? "long" : detectSleeves(cut, item));
    }
    var faces = 0;
    g.traverse(function (o) { if (o.geometry) faces += (o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3); });
    return { group: g, faces: Math.round(faces) };
  }

  async function showBody(container, statusEl) {
    if (statusEl) statusEl.textContent = "Building your 3D body from your photo…";
    var view = await ensureViewer(container);
    clearGroup(view);
    var bodyG = buildBody(view.THREE); view.group.add(bodyG); buildMeter(view, bodyG);
    bodyG.scale.setScalar(0.82); view.pop = { start: performance.now(), group: bodyG, mat: null };
    view.group.rotation.set(0, 0, 0); view.controls.autoRotate = true;
    if (statusEl) statusEl.textContent = "Your 3D body — pick an item and the clothes (no model) will be fitted onto it. Drag to spin.";
    return { faces: 0, kind: "body" };
  }
  async function show(container, imgSrc, item, statusEl) {
    if (statusEl) statusEl.textContent = "Isolating only the clothes — removing the model…";
    var img = await loadImage(imgSrc);
    var kind0 = kindOf(item);
    var cut = await isolateClothes(img, kind0);
    if (statusEl) statusEl.textContent = "Fitting the clothes onto your 3D body…";
    var view = await ensureViewer(container);
    var THREE = view.THREE;
    clearGroup(view);
    var kind = kindOf(item);
    // crop texture to garment bbox so the print fills the mesh
    var box = cut.box, bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1;
    var texCanvas = document.createElement("canvas"); texCanvas.width = bw; texCanvas.height = bh;
    texCanvas.getContext("2d").drawImage(cut.canvas, -box.x0, -box.y0);
    var tex = new THREE.CanvasTexture(texCanvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.flipY = true;
    var bump = new THREE.CanvasTexture(texCanvas); bump.anisotropy = 8;
    var mat = new THREE.MeshPhysicalMaterial({
      map: tex, bumpMap: bump, bumpScale: 0.6,
      roughness: FABRIC[kind] || 0.85, metalness: 0,
      sheen: kind === "shoes" ? 0.15 : 1.0, sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0xffffff),
      side: THREE.DoubleSide, envMapIntensity: 0.55
    });
    var soleMat = new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.6, metalness: 0 });
    // Fit each piece onto the body part it covers: sleeves on the arms,
    // trouser legs on the legs, a shoe on each foot, hat on the head.
    var body = buildBody(THREE);
    view.group.add(body); buildMeter(view, body);
    var built = buildFittedGarment(THREE, mat, soleMat, cut, kind, body.userData.fit, item);
    view.group.add(built.group); view.mesh = built.group;
    // Make the swap obvious: garment pops in with a scale bounce (colour untouched).
    built.group.scale.setScalar(0.82);
    view.pop = { start: performance.now(), group: built.group, mat: mat };
    view.group.rotation.set(0, 0, 0);
    view.controls.autoRotate = true;
    if (statusEl) statusEl.textContent = "Clothes fitted: " + (KIND_LABEL[kind] || "Top") + " — drag to spin";
    return { faces: built.faces, kind: kind };
  }

  function showFromFile(container, file, statusEl, kind) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      show(container, url, { type: kind || "top", name: file.name }, statusEl).then(function (r) { URL.revokeObjectURL(url); res(r); }, rej);
    });
  }

  // A real generated 3D clothing model (.glb from Meshy / Tripo / TRELLIS …),
  // scaled and anchored onto the matching part of the body.
  async function showModelFile(container, file, statusEl, kind) {
    var view = await ensureViewer(container);
    var THREE = view.THREE;
    var GLTFLoader = (await import("three/addons/loaders/GLTFLoader.js")).GLTFLoader;
    var url = URL.createObjectURL(file);
    try {
      var gltf = await new GLTFLoader().loadAsync(url);
      var model = gltf.scene;
      clearGroup(view);
      var body = buildBody(THREE);
      view.group.add(body); buildMeter(view, body);
      var fit = (body.userData && body.userData.fit) || {};
      var shHalf = fit.shHalf || 0.42, hipHalf = fit.hipHalf || 0.36;
      var shY = fit.shY != null ? fit.shY : 1.18, hipY = fit.hipY != null ? fit.hipY : 0.12;
      var headY = fit.headY != null ? fit.headY : shY + 0.5, headR = fit.headR || 0.27;
      var ank = fit.J && (fit.J.ankleL || fit.J.ankleR);
      var groundY = ank ? ank.y - 0.12 : hipY - 1.35;
      var torsoH = shY - hipY;
      var T = {
        top:    [shHalf * 2 * 1.12, torsoH + 0.35, shHalf * 1.3, 0, (shY + hipY) / 2 + 0.03, 0.02],
        jacket: [shHalf * 2 * 1.18, torsoH + 0.48, shHalf * 1.4, 0, (shY + hipY) / 2, 0.02],
        pants:  [hipHalf * 2 * 1.15, hipY - groundY + 0.15, hipHalf * 1.25, 0, (hipY + groundY) / 2, 0],
        shorts: [hipHalf * 2 * 1.15, torsoH * 0.55, hipHalf * 1.25, 0, hipY - torsoH * 0.2, 0],
        skirt:  [hipHalf * 2 * 1.45, torsoH * 0.55, hipHalf * 1.4, 0, hipY - torsoH * 0.18, 0],
        dress:  [hipHalf * 2 * 1.3, torsoH + 0.7, hipHalf * 1.35, 0, (shY + hipY) / 2 - 0.08, 0.01],
        shoes:  [shHalf * 0.95, 0.16, 0.5, 0, groundY + 0.08, 0.08],
        hat:    [headR * 2 * 1.2, headR * 0.9, headR * 2 * 1.2, 0, headY + headR * 0.55, 0]
      };
      var t = T[kind] || T.top;
      var box = new THREE.Box3().setFromObject(model);
      var size = new THREE.Vector3(); box.getSize(size);
      var center = new THREE.Vector3(); box.getCenter(center);
      if (size.x < 1e-6 || size.y < 1e-6 || size.z < 1e-6) throw new Error("empty model");
      model.scale.set(t[0] / size.x, t[1] / size.y, t[2] / size.z);
      model.position.set(t[3] - center.x * model.scale.x, t[4] - center.y * model.scale.y, t[5] - center.z * model.scale.z);
      var faces = 0;
      model.traverse(function (o) {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          if (o.geometry && o.geometry.attributes && o.geometry.attributes.position)
            faces += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
        }
      });
      view.group.add(model);
      view.mesh = model;
      view.group.rotation.set(0, 0, 0);
      view.controls.autoRotate = true;
      if (statusEl) statusEl.textContent = "Fitted your generated 3D model onto your body — drag to spin.";
      return { faces: Math.round(faces), kind: kind || "top" };
    } finally { setTimeout(function () { URL.revokeObjectURL(url); }, 4000); }
  }

  window.TRY3D = { show: show, showBody: showBody, showFromFile: showFromFile, showModelFile: showModelFile, faces: TARGET_FACES, classify: kindOf, labels: KIND_LABEL };
})();

/* ---------- bootstrap: hook the existing Try-on buttons ---------- */
(function () {
  var host, view, statusEl, facesEl, hiddenCanvas = null, retryTimer = null, shownSrc = "", shownKey = "";
  function els() {
    if (host) return true;
    host = document.getElementById("try3dHost"); view = document.getElementById("try3dView");
    statusEl = document.getElementById("try3dStatus"); facesEl = document.getElementById("try3dFaces");
    if (!host || !view) return false;
    var back = document.getElementById("try3dBack");
    if (back) back.style.display = "none"; // no 2D view anymore
    var file = document.getElementById("try3dFile");
    if (file) file.addEventListener("change", function () {
      if (!file.files || !file.files[0]) return;
      mount();
      var kindSel = document.getElementById("try3dKind");
      window.TRY3D.showFromFile(view, file.files[0], statusEl, kindSel ? kindSel.value : "top").then(function (r) {
        if (facesEl) facesEl.textContent = Number(r.faces).toLocaleString() + " faces · smooth";
      }).catch(function () { if (statusEl) statusEl.textContent = "Could not lift those clothes into 3D — try a clearer photo."; });
    });
    var modelfile = document.getElementById("try3dModel");
    if (modelfile) modelfile.addEventListener("change", function () {
      if (!modelfile.files || !modelfile.files[0]) return;
      mount();
      var kindSel2 = document.getElementById("try3dKind");
      if (statusEl) statusEl.textContent = "Loading your generated 3D model…";
      window.TRY3D.showModelFile(view, modelfile.files[0], statusEl, kindSel2 ? kindSel2.value : "top").then(function (r) {
        if (facesEl && r && r.faces) facesEl.textContent = Number(r.faces).toLocaleString() + " faces · generated";
      }).catch(function () { if (statusEl) statusEl.textContent = "Could not load that 3D model — make sure it is a .glb file."; });
    });
    annotate();
    return true;
  }
  function mount() {
    if (!els()) return;
    var cv = document.querySelector("#cv, .stage canvas, #tryon canvas, #try canvas, #stage canvas");
    if (cv) {
      if (hiddenCanvas && hiddenCanvas !== cv) hiddenCanvas.style.display = "";
      hiddenCanvas = cv;
      var parent = cv.parentNode;
      if (host.parentNode !== parent) parent.insertBefore(host, cv.nextSibling);
      cv.style.display = "none";
    }
    host.hidden = false;
    // The host may have been moved inside a .tab section that app.show() hid —
    // make its section the visible one so the 3D panel is never trapped in a hidden tab.
    var sec = host.closest ? host.closest(".tab") : null;
    if (sec && sec.hidden) document.querySelectorAll(".tab").forEach(function (s) { s.hidden = s !== sec; });
  }
  function realSrc(img) {
    if (!img) return "";
    var s = img.currentSrc || img.src || "";
    return (s && s.indexOf("data:image/svg") !== 0) ? s : "";
  }
  // Item picker inside the 3D panel: switch the garment in place,
  // without going back to the shop grid.
  function ensurePicker(item) {
    try {
      var existing = document.getElementById("try3dPick");
      if (existing) { if (item) existing.value = item.id; return; }
      if (!host) return;
      var cat = (window.FitMeCatalog && window.FitMeCatalog.CATALOG) || [];
      var wrap = document.createElement("div");
      wrap.style.margin = "8px 0";
      var lab = document.createElement("label");
      lab.textContent = "Try-on item: ";
      lab.style.fontWeight = "600";
      var sel = document.createElement("select");
      sel.id = "try3dPick";
      sel.style.cssText = "max-width:100%;padding:6px 8px;border-radius:8px;";
      cat.filter(function (i) { return i.type !== "shoe"; }).forEach(function (i) {
        var o = document.createElement("option"); o.value = i.id; o.textContent = i.name; sel.appendChild(o);
      });
      sel.addEventListener("change", function () {
        var it = null;
        for (var i = 0; i < cat.length; i++) if (String(cat[i].id) === String(sel.value)) { it = cat[i]; break; }
        if (!it) return;
        try { if (window.selectItem) window.selectItem(it); } catch (e) {}
        var btn = document.querySelector('[data-try="' + it.id + '"]');
        var cardEl = btn && btn.closest ? btn.closest(".item") : null;
        var img = cardEl && cardEl.querySelector("img");
        var src = realSrc(img);
        if (src) show(it, src);
        else if (statusEl) statusEl.textContent = "That item isn't in the current shop filter — clear the filter, then pick it here.";
      });
      lab.appendChild(sel); wrap.appendChild(lab);
      host.insertBefore(wrap, host.firstElementChild); // statusEl sits inside .try3d-bar, not host — inserting before it would throw
      if (item) sel.value = item.id;
    } catch (e) {}
  }
  function show(item, src) {
    var key = ((item && item.id) || "") + "|" + src;
    if (!src || key === shownKey) return;
    shownSrc = src; shownKey = key; mount(); ensurePicker(item);
    if (host) host.scrollIntoView({ block: "center", behavior: "smooth" });
    window.TRY3D.show(view, src, item, statusEl).then(function (r) {
      if (facesEl) facesEl.textContent = Number(r.faces || 4096).toLocaleString() + " faces · smooth";
    }).catch(function (e) {
      shownSrc = ""; shownKey = ""; // allow retrying this item
      if (statusEl) statusEl.textContent = "3D needs a loadable photo (the shop image blocked it) — use 📷 Clothes photo instead.";
      // never resurrect the 2D canvas: fall back to the 3D body alone
    });
  }
  function annotate() {
    if (!window.TRY3D || !window.TRY3D.classify) return;
    var cat = (window.FitMeCatalog && window.FitMeCatalog.CATALOG) || [];
    document.querySelectorAll("[data-try]").forEach(function (b) {
      var card = b.closest ? b.closest(".item") : null;
      if (!card || card.querySelector(".try3d-badge")) return;
      var id = b.getAttribute("data-try"), item = null;
      for (var i = 0; i < cat.length; i++) if (String(cat[i].id) === String(id)) { item = cat[i]; break; }
      if (!item) return;
      var s = document.createElement("span");
      s.className = "try3d-badge";
      s.textContent = window.TRY3D.labels[window.TRY3D.classify(item)];
      s.style.cssText = "display:inline-block;margin-top:4px;padding:2px 8px;border-radius:999px;background:#6c5ce7;color:#fff;font-size:11px;line-height:1.5";
      card.appendChild(s);
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("[data-try]") : null;
    if (!b) return;
    var id = b.getAttribute("data-try");
    var cat = (window.FitMeCatalog && window.FitMeCatalog.CATALOG) || [];
    var item = null;
    for (var i = 0; i < cat.length; i++) if (String(cat[i].id) === String(id)) { item = cat[i]; break; }
    var card = b.closest(".item");
    var tries = 0;
    if (retryTimer) clearInterval(retryTimer);
    var tick = function () {
      tries++; annotate();
      var img = card ? card.querySelector("img") : null;
      var src = realSrc(img);
      if (src) { clearInterval(retryTimer); show(item, src); }
      else if (tries > 10) clearInterval(retryTimer);
    };
    tick(); retryTimer = setInterval(tick, 700);
  }, true);
})();
