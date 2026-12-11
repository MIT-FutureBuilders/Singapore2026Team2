const $ = (id) => document.getElementById(id);
const F = FitMe;
const CAT = FitMeCatalog.CATALOG;
const TYPE_NAMES = { top: "Top", jacket: "Jacket", dress: "Dress", bottom: "Trousers", skirt: "Skirt", shoes: "Shoes" };

/* ---------- state ---------- */
const DEFAULTS = { gender: "women", units: "cm", region: "US", fit: "regular", style: "casual", budget: 0, retailers: [] };
let profile = Object.assign({}, DEFAULTS);
try { Object.assign(profile, JSON.parse(localStorage.getItem("fitme2") || localStorage.getItem("fitme") || "{}")); } catch (e) {}
let favs = [];
try { favs = JSON.parse(localStorage.getItem("fitme_favs") || "[]"); } catch (e) {}
let photoData = null;
try { photoData = localStorage.getItem("fitme_photo"); } catch (e) {}
const persist = () => { try { localStorage.setItem("fitme2", JSON.stringify(profile)); localStorage.setItem("fitme_favs", JSON.stringify(favs)); } catch (e) {} };

/* ---------- shapes for the try-on silhouettes (100x100 box) ---------- */
const SHAPES = {
  top:    { d: "M30 10 L42 6 Q50 14 58 6 L70 10 L92 26 L82 40 L72 33 L72 92 L28 92 L28 33 L18 40 L8 26 Z", topY: 6, botY: 92, key: "bust", ease: 8, sw: 40 },
  jacket: { d: "M30 8 L42 4 Q50 12 58 4 L70 8 L96 70 L84 74 L72 38 L72 94 L28 94 L28 38 L16 74 L4 70 Z", topY: 4, botY: 94, key: "bust", ease: 12, sw: 40 },
  dress:  { d: "M38 4 L44 4 Q50 12 56 4 L62 4 L66 30 L60 36 L86 96 L14 96 L40 36 L34 30 Z", topY: 4, botY: 96, key: "bust", ease: 6, sw: 32 },
  bottom: { d: "M25 5 L75 5 L80 95 L56 95 L50 35 L44 95 L20 95 Z", topY: 5, botY: 95, key: "waist", ease: 6, sw: 50 },
  skirt:  { d: "M30 5 L70 5 L88 95 L12 95 Z", topY: 5, botY: 95, key: "waist", ease: 6, sw: 40 },
  shoes:  { d: "M8 50 Q30 38 48 52 L92 58 L92 78 L8 78 Z", topY: 38, botY: 78, key: "hips", ease: 0, sw: 80 }
};
function fallbackSVG(item) {
  const s = SHAPES[item.type] || SHAPES.top;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 133"><rect width="100" height="133" fill="#f1ebe1"/><g transform="translate(5,18) scale(.9)"><path d="${s.d}" fill="${item.color}" stroke="rgba(0,0,0,.3)" stroke-width="1"/></g></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
// Images that fail to load fall back to a coloured silhouette (error events don't bubble, so capture).
document.addEventListener("error", (e) => {
  const t = e.target;
  if (t.tagName === "IMG" && t.dataset.id && !t.dataset.fb) { t.dataset.fb = 1; t.src = fallbackSVG(CAT.find((i) => i.id == t.dataset.id)); }
}, true);

/* ---------- helpers ---------- */
const unitIn = () => profile.units === "in";
const toDisp = (cm, k) => cm == null || cm === "" ? "" : (k === "wt" ? (unitIn() ? +(cm * 2.2046).toFixed(1) : +cm) : (unitIn() ? +(cm / 2.54).toFixed(1) : +cm));
const fromDisp = (v, k) => v === "" || isNaN(v) ? null : (k === "wt" ? (unitIn() ? v / 2.2046 : v) : (unitIn() ? v * 2.54 : v));
const hasBody = () => profile.bust && profile.waist && profile.hips;
const chart = () => F.chartFor(profile.gender);
const money = (n) => "$" + n;
const isBottomType = (t) => t === "bottom" || t === "skirt";
function recFor(item) {
  if (item.type === "shoes") return null;
  const C = chart();
  if (item.type === "dress") {
    const a = F.recommendSize(profile, false, C), b = F.recommendSize(profile, true, C);
    if (!a || !b) return a || b;
    const ia = C.findIndex((r) => r.s === a.size), ib = C.findIndex((r) => r.s === b.size);
    return ia >= ib ? a : b;
  }
  return F.recommendSize(profile, isBottomType(item.type), C);
}
const sizeLabel = (size, item) => F.regionLabel(size, profile.region, profile.gender, isBottomType(item.type));
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

/* ---------- product card ---------- */
function card(item) {
  const r = recFor(item), fav = favs.includes(item.id);
  return `<div class="item ${current && current.id === item.id ? "on" : ""}">
    <div class="ph"><img src="${item.image}" data-id="${item.id}" alt="${item.name}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=fallbackSVG(CAT.find(i=>i.id==${item.id}))">
      <button class="heart ${fav ? "on" : ""}" data-fav="${item.id}" aria-label="Save">${fav ? "♥" : "♡"}</button></div>
    <div class="body"><span class="br">${item.brand}</span><b>${item.name}</b>
      <span><span class="price">${money(item.price)}</span> ${r ? `<span class="sz">· Size ${sizeLabel(r.size, item)}</span>` : ""}</span>
      <div class="acts">${item.type !== "shoes" ? `<button class="try" data-try="${item.id}">Try on</button>` : ""}<a class="buy" href="${item.url}" target="_blank" rel="noopener sponsored">Buy at ${item.retailer} ↗</a></div>
    </div></div>`;
}

/* ---------- matching / filtering ---------- */
function genderOK(item) {
  if (profile.gender === "unisex") return true;
  return item.gender === "unisex" || item.gender === profile.gender;
}
function score(item) {
  let s = 0;
  if (item.styles.includes(profile.style)) s += 3;
  if (profile.retailers.includes(item.retailer)) s += 2;
  if (!profile.budget || item.price <= profile.budget) s += 1;
  return s;
}
function filtered() {
  const t = $("fType").value, tr = $("fTrend").value, rt = $("fRetailer").value, mine = $("fMine").checked;
  let list = CAT.filter((i) => (t === "all" || i.type === t) && (tr === "all" || i.trends.includes(tr)) && (rt === "all" || i.retailer === rt));
  if (mine) list = list.filter((i) => genderOK(i) && (!profile.budget || i.price <= profile.budget));
  const s = $("fSort").value;
  if (s === "low") list.sort((a, b) => a.price - b.price);
  else if (s === "high") list.sort((a, b) => b.price - a.price);
  else list.sort((a, b) => score(b) - score(a));
  return list;
}

/* ---------- trends ---------- */
function renderTrends() {
  $("statItems").textContent = CAT.length;
  $("statBrands").textContent = new Set(CAT.map((i) => i.retailer)).size;
  $("trendList").innerHTML = F.TRENDS.map((t) => `<button class="trend" data-trend="${t.id}" style="background-image:url('${t.hero}')"><div><span class="tag">${t.tag}</span><h3>${t.name}</h3><p>${t.desc}</p></div></button>`).join("");
  const picks = CAT.filter(genderOK).sort((a, b) => score(b) - score(a)).slice(0, 8);
  $("trendPicks").innerHTML = picks.map(card).join("");
}

/* ---------- shop ---------- */
function initFilters() {
  $("fTrend").innerHTML = `<option value="all">All trends</option>` + F.TRENDS.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");
  const rs = [...new Set(CAT.map((i) => i.retailer))].sort();
  $("fRetailer").innerHTML = `<option value="all">All retailers</option>` + rs.map((r) => `<option>${r}</option>`).join("");
  ["fType", "fTrend", "fRetailer", "fSort", "fMine"].forEach((id) => $(id).onchange = renderShop);
  $("retailerChecks").innerHTML = rs.map((r) => `<label class="chip"><input type="checkbox" value="${r}" ${profile.retailers.includes(r) ? "checked" : ""}>${r}</label>`).join("");
  $("retailerChecks").onchange = () => {
    profile.retailers = [...$("retailerChecks").querySelectorAll("input:checked")].map((i) => i.value);
    persist();
  };
}
function renderShop() {
  const list = filtered();
  $("resultInfo").textContent = list.length + " items" + (hasBody() ? "" : " · add your measurements in Measure to see your size on every item");
  $("catalog").innerHTML = list.length ? list.map(card).join("") : "<p class='hint'>Nothing matches. Loosen the filters or untick “For my profile”.</p>";
}

/* ---------- try-on ---------- */
const cv = $("cv"), ctx = cv.getContext("2d");
let current = null, photoImg = null, photoPose = null, off = { x: 0, y: 0 };
function modelPose() {
  const b = profile.bust || 90, h = profile.hips || 98;
  return { detected: true, shoulder: { x: .5, y: .22 }, hip: { x: .5, y: .52 }, waist: { x: .5, y: .4 }, shoulderWidth: .26 * Math.pow(b / 90, .8), hipWidth: .2 * Math.pow(h / 98, .8), torsoLength: .3, ankle: { x: .5, y: .97 }, head: { x: .5, y: .08 } };
}
function curPose() { return photoImg ? (photoPose || F.pose.fallback()) : modelPose(); }
function drawModel(P, W, H) {
  ctx.fillStyle = "#e0d5c6";
  const cx = P.shoulder.x * W, sw = P.shoulderWidth * W, hw = P.hipWidth * W * 1.1;
  const ww = Math.min(sw, hw * 1.6) * (profile.waist ? .75 * (profile.waist / 74) : .75);
  ctx.beginPath(); ctx.ellipse(cx, P.head.y * H, H * .04, H * .052, 0, 0, 7); ctx.fill();
  ctx.fillRect(cx - 8, P.head.y * H + H * .04, 16, H * .05);
  ctx.beginPath();
  ctx.moveTo(cx - sw / 2, P.shoulder.y * H); ctx.lineTo(cx + sw / 2, P.shoulder.y * H);
  ctx.lineTo(cx + ww / 2, P.waist.y * H); ctx.lineTo(cx + hw / 2, P.hip.y * H);
  ctx.lineTo(cx - hw / 2, P.hip.y * H); ctx.lineTo(cx - ww / 2, P.waist.y * H); ctx.closePath(); ctx.fill();
  const legW = hw * .46;
  ctx.fillRect(cx - hw / 2, P.hip.y * H - 4, legW, (P.ankle.y - P.hip.y) * H);
  ctx.fillRect(cx + hw / 2 - legW, P.hip.y * H - 4, legW, (P.ankle.y - P.hip.y) * H);
  ctx.fillRect(cx - sw / 2 - 16, P.shoulder.y * H, 14, H * .3);
  ctx.fillRect(cx + sw / 2 + 2, P.shoulder.y * H, 14, H * .3);
}
function sizeFactor() {
  const C = chart(), r = current && recFor(current);
  if (!r) return 1;
  const d = C.findIndex((x) => x.s === $("sizeSel").value) - C.findIndex((x) => x.s === r.size);
  return 1 + d * 0.07;
}
function drawGarment(P, W, H) {
  const sh = SHAPES[current.type], f = sizeFactor() * $("scale").value / 100;
  let sx, sy, top, cx;
  const t = current.type;
  if (t === "top" || t === "jacket") {
    sx = P.shoulderWidth * W * 1.15 / sh.sw * f;
    top = (P.shoulder.y - .015) * H;
    const bottom = (P.hip.y + (t === "jacket" ? .12 : .06)) * H;
    sy = (bottom - top) / (sh.botY - sh.topY);
    cx = P.shoulder.x * W;
  } else if (t === "dress") {
    sx = P.shoulderWidth * W * 1.1 / sh.sw * f;
    top = (P.shoulder.y - .015) * H;
    sy = ((P.hip.y + (P.ankle.y - P.hip.y) * .55) * H - top) / (sh.botY - sh.topY);
    cx = P.shoulder.x * W;
  } else if (t === "bottom") {
    sx = P.hipWidth * W * 1.35 / sh.sw * f;
    top = P.waist.y * H;
    sy = (P.ankle.y * H - top) / (sh.botY - sh.topY);
    cx = P.hip.x * W;
  } else {
    sx = P.hipWidth * W * 1.3 / sh.sw * f;
    top = P.waist.y * H;
    sy = ((P.hip.y + (P.ankle.y - P.hip.y) * .5) * H - top) / (sh.botY - sh.topY);
    cx = P.hip.x * W;
  }
  ctx.save();
  ctx.translate(cx - 50 * sx + off.x, top - sh.topY * sy + off.y);
  ctx.scale(sx, sy);
  const p = new Path2D(sh.d);
  ctx.globalAlpha = .94; ctx.fillStyle = current.color; ctx.fill(p);
  ctx.globalAlpha = 1; ctx.save(); ctx.clip(p);
  const g = ctx.createLinearGradient(0, 0, 100, 0);
  g.addColorStop(0, "rgba(0,0,0,.18)"); g.addColorStop(.45, "rgba(255,255,255,.12)"); g.addColorStop(1, "rgba(0,0,0,.2)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 100, 100); ctx.restore();
  ctx.lineWidth = 1; ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.stroke(p);
  ctx.restore();
}
function update() {
  cv.width = 400;
  cv.height = photoImg ? Math.round(400 * photoImg.height / photoImg.width) : 640;
  const W = cv.width, H = cv.height, P = curPose();
  ctx.fillStyle = "#f3ece1"; ctx.fillRect(0, 0, W, H);
  if (photoImg) ctx.drawImage(photoImg, 0, 0, W, H);
  else if (hasBody() || profile.height) drawModel(P, W, H);
  else { ctx.fillStyle = "#7a736b"; ctx.font = "15px system-ui"; ctx.textAlign = "center"; ctx.fillText("Add measurements or a photo to preview", W / 2, H / 2); }
  if (current && current.type !== "shoes") { drawGarment(P, W, H); renderReport(); }
  $("poseNote").textContent = photoImg ? (photoPose ? (photoPose.detected ? "Body detected: garment is fitted to your shoulders and hips." : "Couldn't detect your pose; using a centred template. Drag to adjust.") : "Detecting your body…") : "";
}
function renderReport() {
  const row = chart().find((r) => r.s === $("sizeSel").value);
  if (!row || !hasBody()) { $("fitReport").innerHTML = hasBody() ? "" : "<div>Add your measurements for a fit report.</div>"; return; }
  const sh = SHAPES[current.type];
  const keys = current.type === "dress" ? [["bust", "Bust"], ["waist", "Waist"], ["hips", "Hips"]] : sh.key === "bust" ? [["bust", "Chest"], ["waist", "Waist"]] : [["waist", "Waist"], ["hips", "Hips"]];
  const ease = { slim: -2, regular: 0, loose: 4 }[profile.fit || "regular"];
  $("fitReport").innerHTML = keys.map(([k, label]) => {
    const d = Math.round(row[k] - profile[k]);
    let cls = "good", msg = "comfortable fit";
    if (d < -1) { cls = "tight"; msg = `about ${Math.abs(d)} cm too tight`; }
    else if (d < 3 + ease) msg = "close, body-hugging fit";
    else if (d > 12) { cls = "loose"; msg = `about ${d} cm of extra room (very loose)`; }
    else if (d > 7) { cls = "loose"; msg = `${d} cm of room (relaxed)`; }
    return `<div class="${cls}"><b>${label}:</b> ${msg}</div>`;
  }).join("");
}
function selectItem(item) {
  current = item; off = { x: 0, y: 0 };
  const r = recFor(item), C = chart();
  $("sizeSel").innerHTML = C.map((x) => `<option value="${x.s}" ${r && r.size === x.s ? "selected" : ""}>${sizeLabel(x.s, item)}</option>`).join("");
  $("scale").value = 100;
  $("itemName").textContent = item.name;
  $("itemMeta").innerHTML = `${item.brand} · ${money(item.price)}${r ? ` · we suggest <b>${sizeLabel(r.size, item)}</b> (${r.confidence} confidence)${r.alt ? `, ${sizeLabel(r.alt, item)} for looser` : ""}` : ""}`;
  $("tryActions").innerHTML = `<a class="primary" href="${item.url}" target="_blank" rel="noopener sponsored">Buy at ${item.retailer} ↗</a><button class="ghost" data-fav="${item.id}">${favs.includes(item.id) ? "♥ Saved" : "♡ Save"}</button>`;
  update();
}

/* ---------- measure ---------- */
function renderMeasure() {
  document.querySelectorAll(".ul").forEach((e) => e.textContent = unitIn() ? "in" : "cm");
  document.querySelectorAll(".wl").forEach((e) => e.textContent = unitIn() ? "lb" : "kg");
  document.querySelectorAll("#unitSeg button").forEach((b) => b.classList.toggle("on", b.dataset.unit === profile.units));
  const top = F.recommendSize(profile, false, chart()), bot = F.recommendSize(profile, true, chart());
  if (!top) { $("sizeResult").innerHTML = "Enter bust, waist and hips to see your size."; $("chartWrap").innerHTML = ""; return; }
  const shape = F.bodyShape(profile), note = F.heightWeightNote(profile), reg = profile.region;
  $("sizeResult").innerHTML = `
    <div class="stat"><div><small>Tops (${reg})</small><div class="big">${F.regionLabel(top.size, reg, profile.gender, false)}</div></div>
    <div><small>Bottoms (${reg})</small><div class="big">${F.regionLabel(bot.size, reg, profile.gender, true)}</div></div>
    <small>Confidence: ${top.confidence}${top.alt ? `<br>Between sizes? ${F.regionLabel(top.alt, reg, profile.gender, false)} for a looser fit.` : ""}</small></div>
    ${note ? `<p class="hint">${note}</p>` : ""}
    ${shape ? `<h3>Best cuts for a ${shape} shape</h3><div class="chips">${F.SHAPE_TIPS[shape].map((t) => `<span class="chip">${t}</span>`).join("")}</div>` : ""}
    <h3>Your ${profile.style} staples</h3><div class="chips">${F.STYLE_PICKS[profile.style].map((t) => `<span class="chip">${t}</span>`).join("")}</div>
    <button class="primary" data-go="shop">See clothes in my size</button>`;
  const u = (v) => unitIn() ? (v / 2.54).toFixed(1) : Math.round(v);
  $("chartWrap").innerHTML = `<h3>Size chart (${unitIn() ? "inches" : "cm"})</h3><table><tr><th>Size</th><th>${reg}</th><th>Bust</th><th>Waist</th><th>Hips</th></tr>${chart().map((r) => `<tr class="${r.s === top.size ? "me" : ""}"><td>${r.s}</td><td>${F.regionLabel(r.s, reg, profile.gender, false)}</td><td>${u(r.bust)}</td><td>${u(r.waist)}</td><td>${u(r.hips)}</td></tr>`).join("")}</table>`;
}
function fillForm() {
  document.querySelectorAll("[data-k]").forEach((el) => {
    const k = el.dataset.k, v = profile[k];
    el.value = el.dataset.u ? toDisp(v, el.dataset.u) : (v == null || v === 0 ? "" : v);
  });
}

/* ---------- photo ---------- */
function downscale(file, max) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", .85));
    };
    img.src = URL.createObjectURL(file);
  });
}
async function refreshPhoto() {
  photoImg = photoData ? await loadImg(photoData).catch(() => null) : null;
  photoPose = null;
  $("preview").src = photoData || "";
  $("drop").classList.toggle("has", !!photoImg);
  $("rmPhoto").hidden = !photoImg;
  $("dropText").innerHTML = photoImg ? "Photo saved<br><small>Click to replace</small>" : "Choose a full-body photo<br><small>Stays on your device.</small>";
  update();
  if (photoImg) { const img = photoImg; const p = await F.pose.detect(img); if (img === photoImg) { photoPose = p; update(); } }
}

/* ---------- navigation ---------- */
function show(tab) {
  document.querySelectorAll(".tab").forEach((s) => { s.hidden = s.id !== tab; });
  document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  if (tab === "trends") renderTrends();
  if (tab === "shop") { renderShop(); update(); }
  if (tab === "measure") renderMeasure();
  if (tab === "saved") renderSaved();
  scrollTo(0, 0);
}
function renderSaved() {
  const list = CAT.filter((i) => favs.includes(i.id)), total = list.reduce((s, i) => s + i.price, 0);
  $("savedInfo").textContent = list.length ? `${list.length} items · ${money(total)} total` : "Nothing saved yet. Tap the heart on any item.";
  $("savedList").innerHTML = list.map(card).join("");
  $("copyList").hidden = !list.length;
}
function toggleFav(id) {
  id = +id;
  favs = favs.includes(id) ? favs.filter((x) => x !== id) : favs.concat(id);
  persist(); $("favCount").textContent = favs.length;
  const active = document.querySelector(".tab:not([hidden])").id;
  if (active === "saved") renderSaved(); else if (active === "trends") renderTrends(); else renderShop();
  if (current) { $("tryActions").querySelector("[data-fav]").textContent = favs.includes(current.id) ? "♥ Saved" : "♡ Save"; }
}

/* ---------- events ---------- */
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tab],[data-go],[data-try],[data-fav],[data-trend],[data-unit]");
  if (!t) return;
  if (t.dataset.tab) show(t.dataset.tab);
  else if (t.dataset.go) show(t.dataset.go);
  else if (t.dataset.fav) toggleFav(t.dataset.fav);
  else if (t.dataset.try) { const it = CAT.find((i) => i.id == t.dataset.try); show("shop"); selectItem(it); renderShop(); cv.scrollIntoView({ block: "center", behavior: "smooth" }); }
  else if (t.dataset.trend) { show("shop"); $("fTrend").value = t.dataset.trend; renderShop(); }
  else if (t.dataset.unit) { profile.units = t.dataset.unit; persist(); fillForm(); renderMeasure(); }
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (!el.dataset || !el.dataset.k) return;
  const k = el.dataset.k;
  if (el.dataset.u) profile[k] = fromDisp(el.value === "" ? "" : +el.value, el.dataset.u);
  else if (el.type === "number") profile[k] = el.value === "" ? 0 : +el.value;
  else profile[k] = el.value;
  persist(); renderMeasure(); if (current) update();
});
$("photo").onchange = async (e) => {
  if (!e.target.files[0]) return;
  photoData = await downscale(e.target.files[0], 900);
  try { localStorage.setItem("fitme_photo", photoData); } catch (er) {}
  refreshPhoto();
};
$("rmPhoto").onclick = (e) => { e.preventDefault(); photoData = null; try { localStorage.removeItem("fitme_photo"); } catch (er) {} refreshPhoto(); };
$("sizeSel").onchange = update;
$("scale").oninput = update;
$("copyList").onclick = () => {
  const txt = CAT.filter((i) => favs.includes(i.id)).map((i) => `${i.brand} ${i.name} ${money(i.price)} ${i.url}`).join("\n");
  navigator.clipboard && navigator.clipboard.writeText(txt);
  $("copyList").textContent = "Copied ✓";
};
let drag = null;
cv.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y }; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = (e) => { if (!drag) return; const k = cv.width / cv.getBoundingClientRect().width; off = { x: drag.ox + (e.clientX - drag.x) * k, y: drag.oy + (e.clientY - drag.y) * k }; update(); };
cv.onpointerup = () => { drag = null; };

/* ---------- init ---------- */
initFilters();
fillForm();
$("favCount").textContent = favs.length;
renderTrends();
renderMeasure();
refreshPhoto();
