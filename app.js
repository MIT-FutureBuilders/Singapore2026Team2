const $ = (id) => document.getElementById(id);
const F = FitMe;
const FIELDS = ["height", "bust", "waist", "hips", "fit", "style"];
let profile = {};
try { profile = JSON.parse(localStorage.getItem("fitme") || "{}"); } catch (e) { profile = {}; }
const persist = () => { try { localStorage.setItem("fitme", JSON.stringify(profile)); } catch (e) { alert("Photo too large to store; try a smaller one."); } };

/* ---------- garment shapes (100x100 box) ---------- */
const SHAPES = {
  top:    { d: "M30 10 L42 6 Q50 14 58 6 L70 10 L92 26 L82 40 L72 33 L72 92 L28 92 L28 33 L18 40 L8 26 Z", torso: 44, topY: 6, key: "bust", ease: 8, anchor: 0.19, wPct: 60 },
  jacket: { d: "M30 8 L42 4 Q50 12 58 4 L70 8 L96 70 L84 74 L72 38 L72 94 L28 94 L28 38 L16 74 L4 70 Z", torso: 44, topY: 4, key: "bust", ease: 12, anchor: 0.19, wPct: 66 },
  dress:  { d: "M38 4 L44 4 Q50 12 56 4 L62 4 L66 30 L60 36 L86 96 L14 96 L40 36 L34 30 Z", torso: 32, topY: 4, key: "bust", ease: 6, anchor: 0.19, wPct: 52 },
  bottom: { d: "M25 5 L75 5 L80 95 L56 95 L50 35 L44 95 L20 95 Z", torso: 50, topY: 5, key: "waist", ease: 6, anchor: 0.37, wPct: 44 },
  skirt:  { d: "M30 5 L70 5 L88 95 L12 95 Z", torso: 40, topY: 5, key: "waist", ease: 6, anchor: 0.37, wPct: 40 }
};
const NAMES = { top: "Top", jacket: "Jacket", dress: "Dress", bottom: "Trousers", skirt: "Skirt" };

const CATALOG = [
  { id: 1, name: "Relaxed cotton tee", type: "top", color: "#e8dfcf", price: 12.99, styles: ["casual", "minimal"] },
  { id: 2, name: "Burgundy knit sweater", type: "top", color: "#6e1f2e", price: 29.99, styles: ["smart", "casual"] },
  { id: 3, name: "Oversized blazer", type: "jacket", color: "#8c8577", price: 59.99, styles: ["smart", "minimal"] },
  { id: 4, name: "Bomber jacket", type: "jacket", color: "#2f3a2f", price: 54.99, styles: ["street", "casual"] },
  { id: 5, name: "Wide-leg jeans", type: "bottom", color: "#5b7391", price: 39.99, styles: ["casual", "street"] },
  { id: 6, name: "Cargo trousers", type: "bottom", color: "#6b6a4c", price: 34.99, styles: ["street"] },
  { id: 7, name: "Tailored trousers", type: "bottom", color: "#2b2b30", price: 44.99, styles: ["smart", "minimal"] },
  { id: 8, name: "Satin slip skirt", type: "skirt", color: "#b9a183", price: 27.99, styles: ["minimal", "smart"] },
  { id: 9, name: "Wrap midi dress", type: "dress", color: "#8e3b46", price: 49.99, styles: ["smart", "casual"] },
  { id: 10, name: "Linen shirt dress", type: "dress", color: "#d6cdb8", price: 42.99, styles: ["minimal", "casual"] },
  { id: 11, name: "Oversized hoodie", type: "top", color: "#3d3d42", price: 32.99, styles: ["street", "casual"] },
  { id: 12, name: "Trench coat", type: "jacket", color: "#b79b6e", price: 79.99, styles: ["minimal", "smart"] }
];
let customItems = [];
let filter = "all";
let current = null;
let pos = { x: 200, y: 300 };
const cv = $("cv"), ctx = cv.getContext("2d");
const sizeNames = F.CHART.map((r) => r.s);

/* ---------- profile ---------- */
function downscale(file, maxSide) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", 0.85));
    };
    img.src = URL.createObjectURL(file);
  });
}
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
let photoImg = null;
async function refreshPhoto() {
  photoImg = profile.photo ? await loadImg(profile.photo) : null;
  $("preview").src = profile.photo || "";
  $("drop").classList.toggle("has", !!profile.photo);
  $("rmPhoto").hidden = !profile.photo;
  $("dropText").innerHTML = profile.photo ? "Photo saved<br><small>Click to replace</small>" : "Choose a full-body photo<br><small>Stays on your device. Used only for try-on.</small>";
}
function setMode(photo) {
  $("m-photo").classList.toggle("on", photo);
  $("m-dims").classList.toggle("on", !photo);
  $("photoBox").hidden = !photo;
  $("dimsNote").hidden = photo;
  profile.mode = photo ? "photo" : "dims";
}
function hasBody() { return profile.bust && profile.waist && profile.hips; }
function usePhoto() { return profile.mode !== "dims" && photoImg; }

function renderSummary() {
  const top = F.recommendSize(profile, false), bot = F.recommendSize(profile, true), shape = F.bodyShape(profile);
  if (!top) { $("summary").innerHTML = ""; return; }
  const picks = F.STYLE_PICKS[profile.style || "casual"];
  $("summary").innerHTML = `
    <div class="stat"><div><small>Tops</small><div class="big">${top.size}</div></div><div><small>Bottoms</small><div class="big">${bot.size}</div></div>
    <small>Confidence: ${top.confidence}${top.alt ? `<br>Between sizes? ${top.alt} for a looser fit.` : ""}</small></div>
    ${shape ? `<small>Best cuts for a <b>${shape}</b> shape</small><div class="chips">${F.SHAPE_TIPS[shape].map((t) => `<span class="chip">${t}</span>`).join("")}</div>` : ""}
    <small>Your ${profile.style} staples</small><div class="chips">${picks.map((t) => `<span class="chip">${t}</span>`).join("")}</div>`;
}

/* ---------- trends ---------- */
function renderTrends() {
  $("trendList").innerHTML = F.TRENDS.map((t, i) => `
    <div class="card"><span class="tag">${t.tag}</span><h3>${t.name}</h3><p class="hint">${t.desc}</p>
    <button class="link" data-q="${t.q}">Shop this trend →</button></div>`).join("");
  $("trendList").querySelectorAll("button").forEach((b) => b.onclick = () => {
    filter = "trend:" + b.dataset.q;
    show("shop");
  });
}

/* ---------- shop ---------- */
const TREND_MATCH = {
  "linen shirt": [1, 10, 12], "wide jeans": [5], "oversized blazer": [3], "mesh top": [1, 11],
  "cargo trousers": [6], "satin skirt": [8], "burgundy": [2, 9], "knit polo": [2]
};
function allItems() { return CATALOG.concat(customItems); }
function visible() {
  let list = allItems();
  if (filter.startsWith("trend:")) { const ids = TREND_MATCH[filter.slice(6)] || []; list = list.filter((i) => ids.includes(i.id)); }
  else if (filter === "mine") list = list.filter((i) => i.custom || i.styles.includes(profile.style || "casual"));
  else if (filter !== "all") list = list.filter((i) => i.type === filter);
  return list;
}
function renderFilters() {
  const opts = [["all", "All"], ["mine", "For my style"], ["top", "Tops"], ["jacket", "Jackets"], ["dress", "Dresses"], ["bottom", "Trousers"], ["skirt", "Skirts"]];
  if (filter.startsWith("trend:")) opts.push([filter, "Trend: " + filter.slice(6)]);
  $("filters").innerHTML = opts.map(([k, l]) => `<button data-f="${k}" class="${filter === k ? "on" : ""}">${l}</button>`).join("");
  $("filters").querySelectorAll("button").forEach((b) => b.onclick = () => { filter = b.dataset.f; renderShop(); });
}
function recFor(item) {
  const bottom = item.type === "bottom" || item.type === "skirt";
  return F.recommendSize(profile, bottom);
}
function drawGarment(c, item, w, h) {
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  g.save();
  if (item.img) {
    const s = Math.min(w / item.img.width, h / item.img.height) * 0.9;
    g.drawImage(item.img, (w - item.img.width * s) / 2, (h - item.img.height * s) / 2, item.img.width * s, item.img.height * s);
  } else {
    const s = Math.min(w, h) / 100 * 0.9;
    g.translate((w - 100 * s) / 2, (h - 100 * s) / 2);
    g.scale(s, s);
    paintShape(g, item);
  }
  g.restore();
}
function paintShape(g, item) {
  const p = new Path2D(SHAPES[item.type].d);
  g.globalAlpha = 0.93;
  g.fillStyle = item.color;
  g.fill(p);
  g.globalAlpha = 1;
  g.lineWidth = 1;
  g.strokeStyle = "rgba(0,0,0,.35)";
  g.stroke(p);
}
function renderShop() {
  $("shopEmpty").hidden = hasBody();
  renderFilters();
  const list = visible();
  $("catalog").innerHTML = "";
  if (!list.length) $("catalog").innerHTML = "<p class='hint'>Nothing here yet. Try another filter.</p>";
  list.forEach((item) => {
    const b = document.createElement("button");
    b.className = "item" + (current && current.id === item.id ? " on" : "");
    const c = document.createElement("canvas");
    c.width = 200; c.height = 160;
    drawGarment(c, item, 200, 160);
    const r = recFor(item);
    b.append(c);
    b.insertAdjacentHTML("beforeend", `<b>${item.name}</b><span>${item.price ? "$" + item.price : NAMES[item.type]}</span> ${r ? `<span class="sz"> · size ${r.size}</span>` : ""}`);
    b.onclick = () => select(item);
    $("catalog").append(b);
  });
}
function select(item) {
  current = item;
  const r = recFor(item);
  $("sizeSel").innerHTML = sizeNames.map((s) => `<option ${r && r.size === s ? "selected" : ""}>${s}</option>`).join("");
  $("itemName").textContent = item.name;
  $("itemMeta").textContent = NAMES[item.type] + (item.price ? " · $" + item.price : "") + (r ? ` · we suggest ${r.size}` : "");
  resetPlacement();
  renderShop();
  update();
}

/* ---------- try-on canvas ---------- */
function ppc() { return (cv.height * 0.95) / (profile.height || 170); } // pixels per cm in model mode
function sizeRow() { return F.CHART.find((r) => r.s === $("sizeSel").value); }
function resetPlacement() {
  if (!current) return;
  const sh = current.img ? { anchor: current.type === "bottom" || current.type === "skirt" ? 0.37 : 0.19, wPct: 60, torso: 80, topY: 0 } : SHAPES[current.type];
  const photoMode = usePhoto();
  if (!photoMode && hasBody() && !current.img) {
    const row = sizeRow();
    const circ = row[SHAPES[current.type].key] + SHAPES[current.type].ease;
    const torsoPx = (circ / 2.6) * ppc();
    const totalPx = torsoPx / (sh.torso / 100);
    $("scale").value = Math.min(130, Math.max(20, Math.round(totalPx / cv.width * 100)));
  } else {
    $("scale").value = sh.wPct;
  }
  const u = cv.width * $("scale").value / 100 / 100;
  const photoH = photoMode ? cv.height : cv.height * 0.95;
  const top = photoMode ? cv.height * (sh.anchor + 0.0) : cv.height * 0.025 + photoH * sh.anchor;
  pos = { x: cv.width / 2, y: top + (50 - sh.topY) * u };
}
function sizeCanvasToPhoto() {
  if (usePhoto()) {
    cv.width = 400;
    cv.height = Math.round(400 * photoImg.height / photoImg.width);
  } else { cv.width = 400; cv.height = 640; }
}
function drawModel() {
  const H = cv.height, W = cv.width, cx = W / 2, k = ppc(), top = H * 0.025, bh = H * 0.95;
  const y = (f) => top + bh * f;
  const hw = (cm) => (cm / 2.6) * k / 2;
  const b = profile.bust || 90, w = profile.waist || 74, h = profile.hips || 98;
  ctx.fillStyle = "#e0d5c6";
  ctx.strokeStyle = "#c9bba8";
  ctx.beginPath(); ctx.ellipse(cx, y(0.06), bh * 0.04, bh * 0.052, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(cx - bh * 0.015, y(0.1), bh * 0.03, bh * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx - hw(b) * 1.05, y(0.19)); ctx.lineTo(cx + hw(b) * 1.05, y(0.19));
  ctx.lineTo(cx + hw(b), y(0.27)); ctx.lineTo(cx + hw(w), y(0.38)); ctx.lineTo(cx + hw(h), y(0.5));
  ctx.lineTo(cx - hw(h), y(0.5)); ctx.lineTo(cx - hw(w), y(0.38)); ctx.lineTo(cx - hw(b), y(0.27));
  ctx.closePath(); ctx.fill();
  const leg = hw(h) * 0.9;
  ctx.fillRect(cx - leg - 2, y(0.49), leg, bh * 0.47);
  ctx.fillRect(cx + 2, y(0.49), leg, bh * 0.47);
  const arm = bh * 0.02;
  ctx.fillRect(cx - hw(b) * 1.05 - arm * 1.6, y(0.2), arm * 1.6, bh * 0.3);
  ctx.fillRect(cx + hw(b) * 1.05, y(0.2), arm * 1.6, bh * 0.3);
}
function update() {
  if (current && !current.__placed) current.__placed = true;
  sizeCanvasToPhoto();
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = "#f3ece1"; ctx.fillRect(0, 0, cv.width, cv.height);
  if (usePhoto()) ctx.drawImage(photoImg, 0, 0, cv.width, cv.height);
  else if (hasBody() || profile.height) drawModel();
  else { ctx.fillStyle = "#7a736b"; ctx.font = "15px system-ui"; ctx.textAlign = "center"; ctx.fillText("Add your measurements to see a preview", cv.width / 2, cv.height / 2); }
  if (!current) return;
  const wpx = cv.width * $("scale").value / 100, u = wpx / 100;
  ctx.save();
  if (current.img) {
    const hpx = wpx * current.img.height / current.img.width;
    ctx.drawImage(current.img, pos.x - wpx / 2, pos.y - hpx / 2, wpx, hpx);
  } else {
    ctx.translate(pos.x - 50 * u, pos.y - 50 * u);
    ctx.scale(u, u);
    paintShape(ctx, current);
  }
  ctx.restore();
  renderReport();
}
function renderReport() {
  const row = sizeRow();
  if (!row || !hasBody()) { $("fitReport").innerHTML = ""; return; }
  const sh = SHAPES[current.type];
  const keys = sh.key === "bust" ? [["bust", "Chest"], ["waist", "Waist"]] : [["waist", "Waist"], ["hips", "Hips"]];
  const ease = { slim: -2, regular: 0, loose: 4 }[profile.fit || "regular"];
  $("fitReport").innerHTML = keys.map(([k, label]) => {
    const d = row[k] - profile[k];
    let cls = "good", msg = "comfortable fit";
    if (d < -1) { cls = "tight"; msg = `about ${Math.abs(d)} cm too tight`; }
    else if (d < 3 + ease) { cls = "good"; msg = "close, body-hugging fit"; }
    else if (d > 12) { cls = "loose"; msg = `about ${d} cm of extra room (very loose)`; }
    else if (d > 7) { cls = "loose"; msg = `${d} cm of room (relaxed)`; }
    return `<div class="${cls}"><b>${label}:</b> ${msg}</div>`;
  }).join("");
}

/* ---------- custom upload with background cut-out ---------- */
function cutout(img) {
  const w = 500, h = Math.round(img.height * (w / img.width));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), px = d.data;
  const bg = (i) => px[i] > 222 && px[i + 1] > 222 && px[i + 2] > 222;
  const seen = new Uint8Array(w * h), stack = [];
  for (let i = 0; i < w; i++) stack.push(i, (h - 1) * w + i);
  for (let j = 0; j < h; j++) stack.push(j * w, j * w + w - 1);
  while (stack.length) {
    const p = stack.pop();
    if (seen[p] || !bg(p * 4)) continue;
    seen[p] = 1; px[p * 4 + 3] = 0;
    const cxp = p % w;
    if (cxp > 0) stack.push(p - 1);
    if (cxp < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w);
    if (p < w * (h - 1)) stack.push(p + w);
  }
  x.putImageData(d, 0, 0);
  return c;
}

/* ---------- navigation ---------- */
function show(tab) {
  document.querySelectorAll(".tab").forEach((s) => { s.hidden = s.id !== tab; });
  document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  if (tab === "shop") { renderShop(); if (current) { resetPlacement(); } update(); }
}

async function init() {
  FIELDS.forEach((f) => { if (profile[f] != null) $(f).value = profile[f]; });
  setMode(profile.mode !== "dims");
  await refreshPhoto();
  renderSummary();
  renderTrends();
  document.querySelectorAll("#nav button").forEach((b) => b.onclick = () => show(b.dataset.tab));
  $("m-photo").onclick = () => { setMode(true); persist(); };
  $("m-dims").onclick = () => { setMode(false); persist(); };
  $("photo").onchange = async (e) => {
    if (!e.target.files[0]) return;
    profile.photo = await downscale(e.target.files[0], 900);
    persist(); await refreshPhoto();
  };
  $("rmPhoto").onclick = async (e) => { e.preventDefault(); delete profile.photo; persist(); await refreshPhoto(); };
  $("save").onclick = () => {
    FIELDS.forEach((f) => { const v = $(f).value; profile[f] = (f === "fit" || f === "style") ? v : (v ? Number(v) : null); });
    persist(); renderSummary();
    $("saved").hidden = false;
    setTimeout(() => { $("saved").hidden = true; }, 1500);
  };
  $("sizeSel").onchange = () => { resetPlacement(); update(); };
  $("scale").oninput = update;
  let drag = false;
  const at = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
  cv.onpointerdown = (e) => { drag = true; cv.setPointerCapture(e.pointerId); pos = at(e); update(); };
  cv.onpointermove = (e) => { if (drag) { pos = at(e); update(); } };
  cv.onpointerup = () => { drag = false; };
  $("customImg").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const img = await loadImg(URL.createObjectURL(f));
    const item = { id: 1000 + customItems.length, name: "My upload " + (customItems.length + 1), type: $("customType").value, color: "#999", custom: true, styles: [], img: cutout(img) };
    customItems.push(item);
    filter = "all";
    renderShop();
    select(item);
    e.target.value = "";
  };
  update();
}
init();
