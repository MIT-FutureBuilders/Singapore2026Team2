const $ = (id) => document.getElementById(id);
const F = FitMe;
const CAT = FitMeCatalog.CATALOG, BRANDS = FitMeCatalog.BRANDS, brandLink = FitMeCatalog.brandLink;
const BINFO = FitMeCatalog.BRAND_INFO, priceAt = FitMeCatalog.priceAt;
const usd = (n) => "$" + Math.round(n);
const priceRange = (item) => { const p = item.brands.map((b) => priceAt(item, b)); return [Math.min(...p), Math.max(...p)]; };
// Which brand a card's Shop button points to: the brand filter, else a favourite brand, else the first seller.
const cardBrand = {}; // per-card brand picked in the card's brand filter
function brandFor(item) {
  if (cardBrand[item.id]) return cardBrand[item.id];
  const f = $("fRetailer") && $("fRetailer").value;
  if (f && f !== "all" && item.brands.includes(f)) return f;
  return item.brands.find((b) => profile.retailers.includes(b)) || item.brands[0];
}
const TYPE_NAMES = { top: "Top", jacket: "Jacket", dress: "Dress", bottom: "Trousers", skirt: "Skirt", shoes: "Shoes" };

/* ---------- state ---------- */
const DEFAULTS = { gender: "women", units: "cm", region: "US", fit: "regular", style: "casual", budget: 0, retailers: [] };
let profile = Object.assign({}, DEFAULTS);
try { Object.assign(profile, JSON.parse(localStorage.getItem("fitme2") || localStorage.getItem("fitme") || "{}")); } catch (e) {}
let favs = [];
try { favs = JSON.parse(localStorage.getItem("fitme_favs") || "[]"); } catch (e) {}
let photoData = null;
try { photoData = localStorage.getItem("fitme_photo"); } catch (e) {}
let basket = [];
try { basket = JSON.parse(localStorage.getItem("fitme_basket") || "[]"); } catch (e) {}
const saveBasket = () => { try { localStorage.setItem("fitme_basket", JSON.stringify(basket)); } catch (e) {} };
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
  // Plain neutral placeholder only (no drawn artwork) until a real product photo loads.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 133"><rect width="100" height="133" fill="#ece7df"/></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
// Images that fail to load fall back to a plain blank tile (error events don't bubble, so capture).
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
// Brand size matching: shift the standard recommendation by how the brand runs, then use its own size labels.
const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
function brandSize(item, brand) {
  const r = recFor(item);
  if (!r) return null;
  const info = BINFO[brand] || { shift: 0, note: "" };
  const s = SIZES[Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(r.size) + info.shift))];
  let label = sizeLabel(s, item);
  if (brand === "Lululemon" && profile.gender !== "men") label = { XS: "2", S: "4", M: "6-8", L: "10", XL: "12", XXL: "14" }[s];
  if (brand === "Levi's" && isBottomType(item.type) && profile.waist) label = "W" + Math.round(profile.waist / 2.54 + (profile.gender === "men" ? 0 : -2));
  return { size: s, label, note: info.note };
}
function cardInfo(item) {
  const b = brandFor(item), bs = brandSize(item, b), [lo, hi] = priceRange(item);
  const price = cardBrand[item.id] || ($("fRetailer") && $("fRetailer").value !== "all") ? `~${usd(priceAt(item, b))} at ${b}` : (lo === hi ? usd(lo) : `${usd(lo)}–${usd(hi)}`);
  return `<span class="br">${item.material} · ${item.brands.length} brands</span><b>${item.name}</b>
      <span class="price">${price}</span>
      ${bs ? `<span class="sz">Your ${b} size: ${bs.label} <small>(${bs.note})</small></span>` : ""}`;
}
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

/* ---------- product card ---------- */
/* ---------- shop the look: tap the clothes on the person ---------- */
const SPOT_POS = { top: [50, 36], jacket: [42, 34], dress: [50, 48], bottom: [52, 68], skirt: [50, 62], shoes: [46, 92] };
const LOOK_WITH = { top: ["bottom", "shoes"], jacket: ["bottom", "shoes"], bottom: ["top", "shoes"], skirt: ["top", "shoes"], dress: ["jacket", "shoes"], shoes: ["top", "bottom"] };
function lookFor(item) {
  const extra = (LOOK_WITH[item.type] || []).map((t) => CAT.filter((i) => i.type === t && genderOK(i))
    .sort((a, b) => b.styles.filter((s) => item.styles.includes(s)).length - a.styles.filter((s) => item.styles.includes(s)).length)[0]).filter(Boolean);
  return [item].concat(extra);
}
// Dots can be dragged onto the real garment in the photo; positions are remembered.
let spotSaved = {};
try { spotSaved = JSON.parse(localStorage.getItem("fitme_spots")) || {}; } catch (e) {}
function spots(item) {
  return `<div class="spots">` + lookFor(item).map((i, k) => {
    const key = item.id + ":" + i.id;
    const [x, y] = SPOT_POS[i.type] || [50, 50];
    return `<button class="spot ${k ? "" : "main"}" data-add="${i.id}" data-base="${key}" data-spot="${key}" data-type="${i.type}" data-color="${i.color}" title="Click to add · drag to move onto the clothes" style="left:${x}%;top:${y}%;background:${i.color}" aria-label="Add ${i.name} to basket"><span>${i.name} · 🛒+</span></button>`;
  }).join("") + `</div>`;
}
function card(item) {
  const r = recFor(item), fav = favs.includes(item.id);
  return `<div class="item ${current && current.id === item.id ? "on" : ""}">
    <div class="ph" data-g data-q="${item.q}" data-brand="${cardBrand[item.id] || ""}" data-key="${(cardBrand[item.id] || "") + "|" + item.q}" data-sketch="${fallbackSVG(item).replace(/"/g, "&quot;")}"><img src="${fallbackSVG(item)}" alt="${item.name}" loading="lazy" decoding="async" referrerpolicy="no-referrer">
      <button class="g-nav prev" data-slide="-1" aria-label="Previous photo">‹</button><button class="g-nav next" data-slide="1" aria-label="Next photo">›</button>
      <div class="g-meta"></div>
      ${spots(item)}
      <button class="g-zoom" data-zoom aria-label="Zoom photo" title="Zoom">⤢</button>
      <button class="heart ${fav ? "on" : ""}" data-fav="${item.id}" aria-label="Save">${fav ? "♥" : "♡"}</button></div>
    <div class="body"><div class="info">${cardInfo(item)}</div>
      <div class="acts">${item.type !== "shoes" ? `<button class="try" data-try="${item.id}">Try on</button>` : ""}<a class="buy" href="${brandLink(brandFor(item), item.q)}" target="_blank" rel="noopener">${brandFor(item)} ↗</a><button class="bask" data-add="${item.id}" title="Add to basket" aria-label="Add to basket">🛒+</button><select class="bsel" data-brandsel="${item.id}" aria-label="Filter photos by brand"><option value="">All brands</option>${item.brands.map((b) => `<option ${cardBrand[item.id] === b ? "selected" : ""}>${b}</option>`).join("")}</select></div>
    </div></div>`;
}

/* ---------- auto-place + colour the dots for EACH photo ----------
   Every photo is analysed once: body pose finds where the top / trousers / shoes are,
   then the pixels under each dot give the garment's real colour (e.g. blue kids' sneakers). */
let spotAuto = {};
try { spotAuto = JSON.parse(localStorage.getItem("fitme_spotauto")) || {}; } catch (e) {}
const BW = 90, BH = 120, BA = BW / BH; // analysis canvas, same 3:4 crop as the cards (object-fit: cover)
function coverMap(x, y, a) { // image-normalised -> box-normalised
  return a > BA ? [(x * a - (a - BA) / 2) / BA, y] : [x, y * (BA / a) - (BA / a - 1) / 2];
}
function poseSpot(type, p) {
  const t = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  if (type === "top") return t(p.shoulder, p.hip, 0.4);
  if (type === "jacket") { const q = t(p.shoulder, p.hip, 0.3); return { x: q.x + p.shoulderWidth * 0.32, y: q.y }; }
  if (type === "dress") return t(p.shoulder, p.hip, 0.85);
  if (type === "bottom") return t(p.hip, p.ankle, 0.35);
  if (type === "skirt") return t(p.hip, p.ankle, 0.18);
  if (type === "shoes") return { x: p.ankle.x, y: p.ankle.y + p.torsoLength * 0.07 };
}
function sampleColor(ctx, px, py) {
  const r = 5, cx = Math.round(px * BW), cy = Math.round(py * BH);
  const d = ctx.getImageData(cx - r, cy - r, r * 2 + 1, r * 2 + 1).data, bins = {};
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const R = d[i], G = d[i + 1], B = d[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    const w = 1 + 2 * (mx ? (mx - mn) / mx : 0); // favour colourful pixels over white soles/background
    const k = (R >> 5) + "," + (G >> 5) + "," + (B >> 5), b = bins[k] || (bins[k] = [0, 0, 0, 0]);
    b[0] += w; b[1] += R * w; b[2] += G * w; b[3] += B * w;
  }
  const b = Object.values(bins).sort((p, q) => q[0] - p[0])[0];
  return b ? `rgb(${b[1] / b[0] | 0},${b[2] / b[0] | 0},${b[3] / b[0] | 0})` : null;
}
const anaQ = [], anaMem = {};
let anaBusy = false;
function analyze(src) {
  if (spotAuto[src] || anaMem[src]) return Promise.resolve(spotAuto[src] || anaMem[src]);
  return new Promise((res) => { anaQ.push([src, res]); runAnaQ(); });
}
async function runAnaQ() {
  if (anaBusy) return;
  anaBusy = true;
  while (anaQ.length) {
    const [src, res] = anaQ.shift();
    let out = null;
    try {
      const img = new Image();
      img.crossOrigin = "anonymous"; img.referrerPolicy = "no-referrer"; img.src = src;
      await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight, a = w / h;
      const cv = document.createElement("canvas"); cv.width = BW; cv.height = BH;
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      const sw = a > BA ? h * BA : w, sh = a > BA ? h : w / BA;
      ctx.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, BW, BH);
      const p = F.pose ? await F.pose.detect(img) : null;
      out = {};
      Object.keys(SPOT_POS).forEach((type) => {
        let x = SPOT_POS[type][0] / 100, y = SPOT_POS[type][1] / 100, off = false;
        if (p && p.detected) {
          const q = poseSpot(type, p);
          [x, y] = coverMap(q.x, q.y, a);
          off = x < 0 || x > 1 || y < 0 || y > 1.01; // garment is out of frame in this photo
          x = Math.min(0.97, Math.max(0.03, x)); y = Math.min(0.97, Math.max(0.03, y));
        }
        let c = null;
        try { c = sampleColor(ctx, x, y); } catch (e) {}
        out[type] = [Math.round(x * 100), Math.round(y * 100), c, off];
      });
      spotAuto[src] = out;
      try { localStorage.setItem("fitme_spotauto", JSON.stringify(spotAuto)); } catch (e) {}
    } catch (e) { anaMem[src] = out = null; }
    res(out);
  }
  anaBusy = false;
}
function applySpots(ph, src, a) {
  ph.querySelectorAll(".spot").forEach((s) => {
    const key = s.dataset.base + "|" + src, man = spotSaved[key], auto = a && a[s.dataset.type];
    s.dataset.spot = key;
    const [x, y] = man || (auto && auto.slice(0, 2)) || SPOT_POS[s.dataset.type] || [50, 50];
    s.style.left = x + "%"; s.style.top = y + "%";
    s.style.background = (auto && auto[2]) || s.dataset.color;
    s.hidden = !man && !!(auto && auto[3]);
  });
}
function placeSpots(ph) {
  const img = ph.querySelector("img"), src = img && img.getAttribute("src");
  if (!src) return;
  if (src.startsWith("data:")) return applySpots(ph, "sketch", null);
  applySpots(ph, src, spotAuto[src]);
  if (!spotAuto[src]) analyze(src).then((a) => { if (img.getAttribute("src") === src && a) applySpots(ph, src, a); });
}
document.addEventListener("load", (e) => {
  const ph = e.target.tagName === "IMG" && e.target.parentElement;
  if (ph && ph.classList.contains("ph") && ph.querySelector(".spots")) placeSpots(ph);
}, true);

/* ---------- zoom a photo (dots stay usable & draggable) ---------- */
function openZoom(ph) {
  const box = document.createElement("div");
  box.className = "zoombox";
  const big = ph.cloneNode(true);
  big.classList.add("zoomed");
  big.querySelectorAll(".g-zoom,.g-nav,.heart").forEach((b) => b.remove());
  box.innerHTML = `<button class="zoom-x" aria-label="Close">✕</button><p class="zoom-tip">Tap a dot to add it · drag a dot onto the clothes</p>`;
  box.prepend(big);
  document.body.appendChild(box);
  placeSpots(big);
  const close = () => { box.remove(); placeSpots(ph); document.removeEventListener("keydown", esc); };
  const esc = (e) => e.key === "Escape" && close();
  document.addEventListener("keydown", esc);
  box.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    if (add) { e.stopPropagation(); const o = ph.querySelector(`.spot[data-add="${add.dataset.add}"]`); o && o.click(); add.classList.add("added"); setTimeout(() => add.classList.remove("added"), 600); return; }
    if (e.target === box || e.target.closest(".zoom-x")) close();
  });
}
document.addEventListener("click", (e) => {
  const z = e.target.closest("[data-zoom]");
  if (z) { e.preventDefault(); e.stopPropagation(); openZoom(z.closest(".ph")); }
}, true);

/* ---------- matching / filtering ---------- */
function genderOK(item) {
  if (profile.gender === "unisex") return true;
  return item.gender === "unisex" || item.gender === profile.gender;
}
function score(item) {
  let s = 0;
  if (item.styles.includes(profile.style)) s += 3;
  if (item.brands.some((b) => profile.retailers.includes(b))) s += 2;
  return s;
}
function filtered() {
  const t = $("fType").value, tr = $("fTrend").value, rt = $("fRetailer").value, mine = $("fMine").checked;
  const mat = $("fMat").value, pmin = +$("fPmin").value, pmax = +$("fPmax").value >= +$("fPmax").max ? Infinity : +$("fPmax").value;
  const inBudget = (i) => (rt === "all" ? i.brands : [rt]).some((b) => { const p = priceAt(i, b); return p >= pmin && p <= pmax; });
  let list = CAT.filter((i) => (t === "all" || i.type === t) && (tr === "all" || i.trends.includes(tr)) && (rt === "all" || i.brands.includes(rt)) && (mat === "all" || i.material === mat) && inBudget(i));
  if (mine) list = list.filter(genderOK);
  const s = $("fSort").value;
  const pr = (i) => rt === "all" ? priceRange(i)[0] : priceAt(i, rt);
  if (s === "az") list.sort((a, b) => a.name.localeCompare(b.name));
  else if (s === "low") list.sort((a, b) => pr(a) - pr(b));
  else if (s === "high") list.sort((a, b) => pr(b) - pr(a));
  else list.sort((a, b) => score(b) - score(a));
  return list;
}

/* ---------- trends ---------- */
function renderTrends() {
  $("statItems").textContent = CAT.length;
  $("statBrands").textContent = BRANDS.length;
  $("trendList").innerHTML = F.TRENDS.map((t) => `<button class="trend" data-trend="${t.id}" style="background-image:url('${t.hero}')"><div><span class="tag">${t.tag}</span><h3>${t.name}</h3><p>${t.desc}</p></div></button>`).join("")
    + `<div class="trend mat-tile"><div><span class="tag">Materials</span><h3>Shop by material</h3><p>Pick a fabric to see every style made from it.</p><div class="mat-chips">${FitMeCatalog.MATERIALS.map((m) => `<button data-mat="${m}" style="--c:${MAT_COLOR[m] || "#888"}">${m}</button>`).join("")}</div></div></div>`;
  const picks = CAT.filter(genderOK).sort((a, b) => score(b) - score(a)).slice(0, 8);
  $("trendPicks").innerHTML = picks.map(card).join("");
  renderShopBy();
}
/* ---------- shop by material / store (bottom of Trends) ---------- */
const MAT_COLOR = { Cotton: "#e8dfcf", Denim: "#3d5a80", Fleece: "#9a8c98", Leather: "#5b3a29", Linen: "#d9cbb0", Nylon: "#2b2d42", Polyester: "#6d6875", Satin: "#b5838d", Viscose: "#a26769", Wool: "#7f1d1d" };
/* ---------- price range slider ---------- */
function initPriceSlider() {
  const lo = $("fPmin"), hi = $("fPmax");
  const top = Math.ceil(Math.max(...CAT.flatMap((i) => i.brands.map((b) => priceAt(i, b) || 0))) / 10) * 10 || 300;
  lo.max = hi.max = top; hi.value = top;
  const paint = (e) => {
    if (+lo.value > +hi.value) { if (e && e.target === lo) hi.value = lo.value; else lo.value = hi.value; }
    const a = +lo.value, b = +hi.value, full = b >= top;
    $("fPriceOut").textContent = a === 0 && full ? "Any" : `$${a} – ${full ? "$" + top + "+" : "$" + b}`;
    $("fPriceFill").style.left = (a / top) * 100 + "%";
    $("fPriceFill").style.right = (100 - (b / top) * 100) + "%";
  };
  let t;
  [lo, hi].forEach((el) => el.oninput = (e) => { paint(e); clearTimeout(t); t = setTimeout(renderShop, 120); });
  paint();
}

/* ---------- drag the shop-the-look dots ---------- */
let spotDrag = null, spotMoved = false;
document.addEventListener("pointerdown", (e) => {
  const s = e.target.closest(".spot");
  if (!s) return;
  const box = s.closest(".spots").getBoundingClientRect();
  spotDrag = { s, box, x: e.clientX, y: e.clientY };
  spotMoved = false;
  s.setPointerCapture(e.pointerId);
});
document.addEventListener("pointermove", (e) => {
  if (!spotDrag) return;
  const { s, box } = spotDrag;
  if (!spotMoved && Math.hypot(e.clientX - spotDrag.x, e.clientY - spotDrag.y) < 5) return;
  spotMoved = true; s.classList.add("dragging");
  const x = Math.min(97, Math.max(3, ((e.clientX - box.left) / box.width) * 100));
  const y = Math.min(97, Math.max(3, ((e.clientY - box.top) / box.height) * 100));
  s.style.left = x + "%"; s.style.top = y + "%";
  spotSaved[s.dataset.spot] = [Math.round(x), Math.round(y)];
});
document.addEventListener("pointerup", () => {
  if (!spotDrag) return;
  spotDrag.s.classList.remove("dragging");
  if (spotMoved) try { localStorage.setItem("fitme_spots", JSON.stringify(spotSaved)); } catch (e) {}
  spotDrag = null;
});
// A drag must not count as a click (which would add to basket).
document.addEventListener("click", (e) => {
  if (spotMoved && e.target.closest(".spot")) { e.stopPropagation(); e.preventDefault(); spotMoved = false; }
}, true);

function renderShopBy() {
  $("storeList").innerHTML = BRANDS.map((b) => `<button class="store" data-store="${b}"><img src="${FitMeCatalog.logo(b)}" alt="" width="20" height="20" loading="lazy">${b}</button>`).join("");
}

/* ---------- shop ---------- */
function initFilters() {
  $("fTrend").innerHTML = `<option value="all">All trends</option>` + F.TRENDS.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");
  const rs = BRANDS;
  $("fRetailer").innerHTML = `<option value="all">All 10 brands</option>` + rs.map((r) => `<option>${r}</option>`).join("");
  $("fMat").innerHTML = `<option value="all">All materials</option>` + FitMeCatalog.MATERIALS.map((m) => `<option>${m}</option>`).join("");
  ["fType", "fTrend", "fRetailer", "fSort", "fMine", "fMat"].forEach((id) => $(id).onchange = renderShop);
  initPriceSlider();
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
  else drawModel(P, W, H);
  if (!current) { ctx.fillStyle = "#7a736b"; ctx.font = "15px system-ui"; ctx.textAlign = "center"; ctx.fillText("Tap “Try on” on any item", W / 2, H - 20); }
  if (current && current.type !== "shoes") { drawGarment(P, W, H); renderReport(); }
  $("poseNote").textContent = photoImg ? (photoPose ? (photoPose.detected ? "Body detected: garment is fitted to your shoulders and hips." : "Couldn't detect your pose; using a centred template. Drag to adjust.") : "Detecting your body…") : (hasBody() ? "Model built from your measurements." : "Default body. Add measurements in Measure to see it on your shape.");
}
function renderReport() {
  const row = chart().find((r) => r.s === $("sizeSel").value);
  if (!row || !hasBody()) { $("fitReport").innerHTML = hasBody() ? "" : "<div>Add your measurements for a fit report.</div>"; return; }
  const sh = SHAPES[current.type];
  const keys = current.type === "dress" ? [["bust", "Bust"], ["waist", "Waist"], ["hips", "Hips"]] : sh.key === "bust" ? [["bust", "Chest"], ["waist", "Waist"]] : [["waist", "Waist"], ["hips", "Hips"]];
  const ease = { slim: -2, regular: 0, loose: 4 }[profile.fit || "regular"];
  // Fabric awareness: stretchy fabrics give a few cm, rigid ones give none.
  const mat = (current.material || "").toLowerCase();
  const give = /spandex|elastane|lycra|jersey|knit|rib|nylon|stretch/.test(mat) ? 4 : /linen|leather|rigid|wool|tweed/.test(mat) ? 0 : /denim/.test(mat) ? 1 : 2;
  const fabricNote = `<div class="hint"><b>Fabric:</b> ${current.material || "unknown"} · ${give >= 4 ? "stretchy, forgiving if snug" : give === 0 ? "no stretch, size up if between sizes" : "a little give"}</div>`;
  $("fitReport").innerHTML = fabricNote + keys.map(([k, label]) => {
    const d = Math.round(row[k] - profile[k] + (row[k] < profile[k] ? give : 0));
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
  $("itemMeta").innerHTML = `${item.material} · ${usd(priceRange(item)[0])}–${usd(priceRange(item)[1])} across ${item.brands.length} brands${r ? ` · we suggest <b>${sizeLabel(r.size, item)}</b> (${r.confidence} confidence)${r.alt ? `, ${sizeLabel(r.alt, item)} for looser` : ""}` : ""}`;
  $("tryActions").innerHTML = `<div class="chips">${item.brands.map((b) => { const bs = brandSize(item, b); return `<a class="chip" href="${brandLink(b, item.q)}" target="_blank" rel="noopener" title="${(BINFO[b] || {}).note || ""}">${b}${bs ? " · " + bs.label : ""} · ~${usd(priceAt(item, b))} ↗</a>`; }).join("")}</div><button class="primary" data-add="${item.id}" data-fromtry="1">🛒 Add to basket</button> <button class="ghost" data-fav="${item.id}">${favs.includes(item.id) ? "♥ Saved" : "♡ Save"}</button>`;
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
  if (photoData) $("preview").src = photoData; else $("preview").removeAttribute("src");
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
  if (tab === "basket") renderBasket();
  scrollTo(0, 0);
}
function renderSaved() {
  const list = CAT.filter((i) => favs.includes(i.id));
  $("savedInfo").textContent = list.length ? `${list.length} saved` : "Nothing saved yet. Tap the heart on any item.";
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

/* ---------- basket ---------- */
const lineItem = (l) => CAT.find((i) => i.id === l.id);
function addToBasket(id, fromTry) {
  const item = CAT.find((i) => i.id === +id); if (!item) return;
  const brand = brandFor(item);
  const bs = brandSize(item, brand);
  const size = fromTry && $("sizeSel").value ? $("sizeSel").value : (bs ? bs.size : "M");
  const ex = basket.find((l) => l.id === item.id && l.brand === brand && l.size === size);
  if (ex) ex.qty++; else basket.push({ id: item.id, brand, size, qty: 1 });
  saveBasket(); updateBasketCount();
  toast(`Added ${item.name} (${brand}, ${sizeLabel(size, item)})`);
}
function updateBasketCount() { $("basketCount").textContent = basket.reduce((n, l) => n + l.qty, 0); }
function toast(msg) {
  let t = $("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
  t.innerHTML = `${msg} · <a href="#" data-tab="basket">View basket</a>`;
  t.className = "on"; clearTimeout(t._h); t._h = setTimeout(() => { t.className = ""; }, 2600);
}
function renderBasket() {
  basket = basket.filter(lineItem);
  if (!basket.length) {
    $("basketList").innerHTML = `<p class="hint">Your basket is empty. Tap 🛒+ on any item.</p>`;
    $("basketSum").innerHTML = ""; return;
  }
  $("basketList").innerHTML = basket.map((l, n) => {
    const it = lineItem(l), p = priceAt(it, l.brand);
    return `<div class="bline"><img src="${fallbackSVG(it)}" alt="">
      <div class="bl-info"><b>${it.name}</b><span>${it.material} · ${l.brand} · ~${usd(p)} each</span>
        <span class="bl-ctl">
          <select data-bsize="${n}" aria-label="Size">${SIZES.map((s) => `<option value="${s}" ${s === l.size ? "selected" : ""}>${sizeLabel(s, it)}</option>`).join("")}</select>
          <select data-bbrand="${n}" aria-label="Brand">${it.brands.map((b) => `<option ${b === l.brand ? "selected" : ""}>${b}</option>`).join("")}</select>
          <span class="qty"><button data-bqty="${n}" data-d="-1" aria-label="Fewer">−</button><b>${l.qty}</b><button data-bqty="${n}" data-d="1" aria-label="More">+</button></span>
        </span></div>
      <div class="bl-end"><b>${usd(p * l.qty)}</b><a href="${brandLink(l.brand, it.q)}" target="_blank" rel="noopener">Buy at ${l.brand} ↗</a><button class="link" data-brm="${n}">Remove</button></div></div>`;
  }).join("");
  const byBrand = {};
  basket.forEach((l) => { byBrand[l.brand] = (byBrand[l.brand] || 0) + priceAt(lineItem(l), l.brand) * l.qty; });
  const total = Object.values(byBrand).reduce((a, b) => a + b, 0), count = basket.reduce((n, l) => n + l.qty, 0);
  $("basketSum").innerHTML = `<h3>Summary</h3>${Object.entries(byBrand).map(([b, v]) => `<div class="srow"><span>${b}</span><span>${usd(v)}</span></div>`).join("")}
    <div class="srow tot"><span>${count} item${count > 1 ? "s" : ""} · est. total</span><span>${usd(total)}</span></div>
    <p class="hint">Estimated prices. You check out on each brand's own site.</p>
    <button class="primary" id="bPay">💳 Pay with card · ${usd(total)}</button>
    <button class="ghost" id="bOpen">Open all ${Object.keys(byBrand).length} brand${Object.keys(byBrand).length > 1 ? "s" : ""} ↗</button>
    <button class="ghost" id="bCopy">Copy basket</button> <button class="ghost" id="bClear">Clear</button>`;
  $("bPay").onclick = () => openCheckout(total, count);
  $("bOpen").onclick = () => basket.forEach((l) => window.open(brandLink(l.brand, lineItem(l).q), "_blank", "noopener"));
  $("bCopy").onclick = () => {
    const txt = basket.map((l) => { const it = lineItem(l); return `${l.qty}x ${it.name} – ${l.brand}, size ${sizeLabel(l.size, it)}, ~${usd(priceAt(it, l.brand) * l.qty)}: ${brandLink(l.brand, it.q)}`; }).join("\n") + `\nEst. total ${usd(total)}`;
    navigator.clipboard && navigator.clipboard.writeText(txt); $("bCopy").textContent = "Copied ✓";
  };
  $("bClear").onclick = () => { if (confirm("Empty the basket?")) { basket = []; saveBasket(); updateBasketCount(); renderBasket(); } };
}
/* ---------- card checkout (test mode: validates only, never charges or stores the card) ---------- */
const digits = (s) => s.replace(/\D/g, "");
function luhn(n) { let s = 0; n.split("").reverse().forEach((d, i) => { let x = +d; if (i % 2) { x *= 2; if (x > 9) x -= 9; } s += x; }); return n.length >= 12 && s % 10 === 0; }
function cardType(n) { return /^4/.test(n) ? "Visa" : /^(5[1-5]|2[2-7])/.test(n) ? "Mastercard" : /^3[47]/.test(n) ? "Amex" : /^6(011|5)/.test(n) ? "Discover" : ""; }
const PROMOS = { "67": 1 }; // code -> discount fraction (1 = 100% off)
let pay = { total: 0, count: 0, off: 0 };
function payRefresh() {
  const due = pay.total * (1 - pay.off);
  $("payTotal").textContent = `${pay.count} item${pay.count > 1 ? "s" : ""} · ${pay.off ? `<s>${usd(pay.total)}</s> ` : ""}${usd(due)}`.replace(/<\/?s>/g, "");
  $("payBtn").textContent = due === 0 ? "Place free order" : `Pay ${usd(due)}`;
  ["ccName", "ccNum", "ccExp", "ccCvc", "ccZip"].forEach((id) => { $(id).disabled = due === 0; });
}
function openCheckout(total, count) {
  pay = { total, count, off: 0 };
  const d = $("payDlg"), f = $("payForm");
  f.reset(); f.hidden = false; $("payDone").hidden = true; $("payErr").textContent = "";
  $("payTotal").textContent = `${count} item${count > 1 ? "s" : ""} · ${usd(total)}`;
  $("promoMsg").textContent = "";
  payRefresh();
  d.showModal();
}
function initCheckout() {
  const num = $("ccNum"), exp = $("ccExp");
  num.addEventListener("input", () => { const n = digits(num.value).slice(0, 19); num.value = n.replace(/(.{4})/g, "$1 ").trim(); $("ccType").textContent = cardType(n); });
  exp.addEventListener("input", () => { const n = digits(exp.value).slice(0, 4); exp.value = n.length > 2 ? n.slice(0, 2) + "/" + n.slice(2) : n; });
  $("payClose").onclick = () => $("payDlg").close();
  $("promoBtn").onclick = () => {
    const c = $("ccPromo").value.trim();
    pay.off = PROMOS[c] || 0;
    $("promoMsg").textContent = pay.off ? `Code ${c} applied: ${Math.round(pay.off * 100)}% off.` : "That code isn't valid.";
    $("payErr").textContent = "";
    payRefresh();
  };
  $("payForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (pay.off === 1) {
      const order = "FM-" + Date.now().toString(36).toUpperCase();
      $("payForm").hidden = true; $("payDone").hidden = false; trackOrder(order);
      $("payDoneTxt").innerHTML = `Order <b>${order}</b> · free with code ${$("ccPromo").value.trim()}. No card needed.`;
      return;
    }
    const n = digits(num.value), [mm, yy] = exp.value.split("/").map(Number), cvc = digits($("ccCvc").value), now = new Date();
    const err = !$("ccName").value.trim() ? "Enter the name on the card." : !luhn(n) ? "That card number isn't valid."
      : !(mm >= 1 && mm <= 12 && yy >= 0) || new Date(2000 + yy, mm) <= now ? "Check the expiry date."
      : cvc.length !== (cardType(n) === "Amex" ? 4 : 3) ? "Check the security code." : "";
    $("payErr").textContent = err;
    if (err) return;
    const order = "FM-" + Date.now().toString(36).toUpperCase();
    $("payForm").hidden = true; $("payDone").hidden = false; trackOrder(order);
    $("payDoneTxt").innerHTML = `Order <b>${order}</b> · ${cardType(n) || "Card"} ending ${n.slice(-4)}.<br>Test mode: no money was taken. Finish each item on the store's site from your basket.`;
    num.value = ""; $("ccCvc").value = ""; // never keep card data
  });
}
function basketChanged() { saveBasket(); updateBasketCount(); renderBasket(); }

/* ---------- order tracking (stored on this device; status advances with time since the order) ---------- */
let orders = [];
try { orders = JSON.parse(localStorage.getItem("fitme_orders")) || []; } catch (e) {}
const STAGES = [["Order placed", 0], ["Processing", 60e3], ["Shipped", 36e5], ["Out for delivery", 864e5], ["Delivered", 1728e5]];
function trackOrder(id) {
  orders.unshift({ id, at: Date.now(), items: basket.length });
  orders = orders.slice(0, 20);
  try { localStorage.setItem("fitme_orders", JSON.stringify(orders)); } catch (e) {}
  const old = $("payDone").querySelector(".trk-btn"); if (old) old.remove();
  const t = document.createElement("button");
  t.type = "button"; t.className = "primary trk-btn"; t.textContent = "Track this order";
  t.onclick = () => { $("payDlg").close(); showTracker(id); };
  $("payDone").appendChild(t);
  renderOrders(id);
}
function renderOrders(focus) {
  let box = $("orders");
  if (!box) { box = document.createElement("div"); box.id = "orders"; box.className = "orders"; $("basket").appendChild(box); }
  const now = Date.now();
  box.innerHTML = `<h2>Track your order</h2><form class="trk-find"><input placeholder="Order number, e.g. FM-…" aria-label="Order number"><button class="ghost">Track</button></form><p class="hint trk-msg"></p>` +
    (orders.length ? orders.map((o) => {
      const st = STAGES.filter((s) => now - o.at >= s[1]).length - 1;
      return `<div class="trk ${o.id === focus ? "focus" : ""}" id="trk-${o.id}"><div class="trk-h"><b>${o.id}</b><span>${new Date(o.at).toLocaleString()} · ${o.items} item${o.items === 1 ? "" : "s"}</span></div><ol class="trk-steps">${STAGES.map((s, i) => `<li class="${i <= st ? "done" : ""} ${i === st ? "now" : ""}"><i></i>${s[0]}</li>`).join("")}</ol></div>`;
    }).join("") : `<p class="hint">No orders yet. Orders you place show up here.</p>`);
  box.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const v = e.target.querySelector("input").value.trim().toUpperCase(), o = orders.find((x) => x.id === v);
    box.querySelector(".trk-msg").textContent = o ? "" : "No order with that number on this device.";
    if (o) showTracker(o.id);
  };
}
function showTracker(id) {
  const nav = document.querySelector('[data-tab="basket"],[href="#basket"]');
  if (nav) nav.click();
  renderOrders(id);
  const el = document.getElementById("trk-" + id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
}
setInterval(() => { if ($("orders")) renderOrders(); }, 60e3);

/* ---------- take a picture with the camera (full body required) ---------- */
async function checkFullBody() {
  const note = $("fullNote");
  if (!note || !photoImg || !F.pose) return;
  note.textContent = "Checking your photo…";
  const p = await F.pose.detect(photoImg).catch(() => null);
  note.textContent = !p || !p.detected ? "We couldn't find a person. Use a full-body photo, head to feet."
    : p.head.y < 0.02 || p.ankle.y > 0.98 ? "Your head or feet are cut off. Retake it with your whole body in frame so clothes fit properly."
    : "✓ Full body detected. Clothes will fit to your shoulders, hips and ankles.";
}
(function camera() {
  const b = document.createElement("button");
  b.type = "button"; b.className = "ghost cam-btn"; b.textContent = "📷 Take a picture";
  $("rmPhoto").before(b);
  const note = document.createElement("p"); note.className = "hint"; note.id = "fullNote"; $("rmPhoto").after(note);
  const takePicture = async (noteEl) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { noteEl.textContent = "Camera isn't available here. Upload a photo instead."; return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1920 } }, audio: false }); }
    catch (e) { noteEl.textContent = "Camera blocked. Allow camera access or upload a photo."; return; }
    const frontCam = (stream.getVideoTracks()[0].getSettings() || {}).facingMode !== "environment";
    const d = document.createElement("dialog");
    d.className = "cam-dlg";
    d.innerHTML = `<div class="cam-view"><video autoplay playsinline muted${frontCam ? ' style="transform:scaleX(-1)"' : ""}></video><div class="cam-guide"></div></div><p class="hint">Step back until your whole body, head to feet, fits inside the outline.</p><div class="cam-row"><button class="ghost" data-c="x">Cancel</button><button class="ghost" data-c="t">3 s timer</button><button class="primary" data-c="s">Capture</button></div>`;
    document.body.appendChild(d);
    const v = d.querySelector("video");
    v.srcObject = stream; d.showModal();
    const stop = () => { stream.getTracks().forEach((t) => t.stop()); d.remove(); };
    const snap = async () => {
      if (!v.videoWidth || !v.videoHeight) return;
      const s = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement("canvas");
      c.width = v.videoWidth * s | 0; c.height = v.videoHeight * s | 0;
      const cx = c.getContext("2d");
      if (frontCam) { cx.translate(c.width, 0); cx.scale(-1, 1); }
      cx.drawImage(v, 0, 0, c.width, c.height);
      photoData = c.toDataURL("image/jpeg", 0.88);
      stop();
      try { localStorage.setItem("fitme_photo", photoData); } catch (e) {}
      await refreshPhoto(); checkFullBody();
    };
    d.onclick = (e) => {
      const c = e.target.dataset && e.target.dataset.c;
      if (c === "x") stop();
      if (c === "s") snap();
      if (c === "t") { let n = 3; e.target.disabled = true; e.target.textContent = n; const iv = setInterval(() => { n--; e.target.textContent = n; if (n <= 0) { clearInterval(iv); if (d.isConnected) snap(); } }, 1000); }
    };
    d.addEventListener("cancel", stop);
  };
  b.onclick = () => takePicture(note);
  /* same camera, right inside the Try-on panel */
  const stage = document.querySelector(".tryon .stage");
  if (stage) {
    const b2 = document.createElement("button");
    b2.type = "button"; b2.className = "primary cam-btn"; b2.textContent = "📷 Use my camera"; b2.style.width = "100%"; b2.style.margin = "4px 0 8px";
    const note2 = document.createElement("p"); note2.className = "hint";
    b2.onclick = () => takePicture(note2);
    stage.after(note2); stage.after(b2);
  }
})();
(function () {
  const st = document.createElement("style");
  st.textContent = `.orders{margin-top:2rem;max-width:720px}.trk-find{display:flex;gap:.5rem;margin:.5rem 0}.trk-find input{flex:1}
.trk{border:1px solid rgba(127,127,127,.3);border-radius:10px;padding:1rem;margin:.75rem 0}.trk.focus{outline:2px solid currentColor}
.trk-h{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;margin-bottom:.75rem}.trk-h span{opacity:.7;font-size:.9em}
.trk-steps{display:flex;list-style:none;padding:0;margin:0;gap:.25rem}.trk-steps li{flex:1;font-size:.8em;opacity:.5;text-align:center}
.trk-steps li i{display:block;height:6px;border-radius:3px;background:rgba(127,127,127,.35);margin-bottom:.4rem}
.trk-steps li.done{opacity:1}.trk-steps li.done i{background:#2e9d5b}.trk-steps li.now{font-weight:700}
.trk-btn{margin-top:1rem}.cam-btn{margin:.5rem .5rem 0 0}
.cam-dlg{border:0;border-radius:14px;padding:1rem;max-width:min(92vw,480px)}.cam-dlg::backdrop{background:rgba(0,0,0,.7)}
.cam-view{position:relative}.cam-view video{width:100%;max-height:70vh;object-fit:cover;border-radius:10px;background:#000;transform:scaleX(-1)}
.cam-guide{position:absolute;inset:5% 30%;border:2px dashed rgba(255,255,255,.8);border-radius:40% 40% 10% 10%;pointer-events:none}
.cam-row{display:flex;gap:.5rem;justify-content:flex-end}`;
  document.head.appendChild(st);
})();
renderOrders();

/* ---------- events ---------- */
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tab],[data-go],[data-try],[data-fav],[data-trend],[data-unit],[data-add],[data-bqty],[data-brm],[data-mat],[data-store]");
  if (!t) return;
  if (t.dataset.mat) { show("shop"); $("fMat").value = t.dataset.mat; renderShop(); return; }
  if (t.dataset.store) { show("shop"); $("fRetailer").value = t.dataset.store; renderShop(); return; }
  if (t.dataset.add) { addToBasket(t.dataset.add, t.dataset.fromtry); return; }
  if (t.dataset.bqty) { const l = basket[+t.dataset.bqty]; l.qty += +t.dataset.d; if (l.qty < 1) basket.splice(+t.dataset.bqty, 1); basketChanged(); return; }
  if (t.dataset.brm) { basket.splice(+t.dataset.brm, 1); basketChanged(); return; }
  if (t.dataset.tab) { e.preventDefault(); show(t.dataset.tab); }
  else if (t.dataset.go) show(t.dataset.go);
  else if (t.dataset.fav) toggleFav(t.dataset.fav);
  else if (t.dataset.try) { const it = CAT.find((i) => i.id == t.dataset.try); show("shop"); selectItem(it); renderShop(); cv.scrollIntoView({ block: "center", behavior: "smooth" }); }
  else if (t.dataset.trend) { show("shop"); $("fTrend").value = t.dataset.trend; renderShop(); }
  else if (t.dataset.unit) { profile.units = t.dataset.unit; persist(); fillForm(); renderMeasure(); }
});
document.addEventListener("change", (e) => {
  const bs = e.target.closest("[data-bsize],[data-bbrand]");
  if (bs) {
    const l = basket[+(bs.dataset.bsize || bs.dataset.bbrand)];
    if (bs.dataset.bsize) l.size = bs.value; else l.brand = bs.value;
    basketChanged(); return;
  }
  const s = e.target.closest("[data-brandsel]");
  if (!s) return;
  const id = +s.dataset.brandsel, item = CAT.find((i) => i.id === id), b = s.value;
  if (b) cardBrand[id] = b; else delete cardBrand[id];
  const cardEl = s.closest(".item"), buy = cardEl.querySelector(".buy");
  buy.href = brandLink(brandFor(item), item.q);
  buy.textContent = brandFor(item) + " ↗";
  cardEl.querySelector(".info").innerHTML = cardInfo(item);
  FitMeGallery.setBrand(cardEl.querySelector(".ph"), b);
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
  await refreshPhoto(); checkFullBody();
};
$("rmPhoto").onclick = (e) => { e.preventDefault(); photoData = null; try { localStorage.removeItem("fitme_photo"); } catch (er) {} refreshPhoto(); };
$("sizeSel").onchange = update;
$("scale").oninput = update;
$("copyList").onclick = () => {
  const txt = CAT.filter((i) => favs.includes(i.id)).map((i) => `${i.name} (${brandFor(i)}): ${brandLink(brandFor(i), i.q)}`).join("\n");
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
updateBasketCount();
initCheckout();
renderTrends();
renderMeasure();
refreshPhoto();
