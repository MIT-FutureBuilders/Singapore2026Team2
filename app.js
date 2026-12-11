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
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 133"><rect width="100" height="133" fill="#f4f1ea"/></svg>`;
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
    return `<button class="spot ${k ? "" : "main"}" data-add="${i.id}" data-base="${key}" data-spot="${key}" data-type="${i.type}" data-color="${i.color}" title="Click to add · drag to move onto the clothes" style="left:${x}%;top:${y}%;background:${i.color}" aria-label="Add ${i.name} to basket"><span>${i.name} +</span></button>`;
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
      <div class="acts">${item.type !== "shoes" ? `<button class="try" data-try="${item.id}">Try on</button>` : ""}<a class="buy" href="${brandLink(brandFor(item), item.q)}" target="_blank" rel="noopener">${brandFor(item)} ↗</a><button class="bask" data-add="${item.id}" title="Add to basket" aria-label="Add to basket">Add</button><select class="bsel" data-brandsel="${item.id}" aria-label="Filter photos by brand"><option value="">All brands</option>${item.brands.map((b) => `<option ${cardBrand[item.id] === b ? "selected" : ""}>${b}</option>`).join("")}</select></div>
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
  $("storeList").innerHTML = BRANDS.map((b) => `<button class="store" data-store="${b}"><img src="${FitMeCatalog.logo(b)}" alt="" width="20" height="20" loading="lazy" onerror="this.remove()">${b}</button>`).join("");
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
const cv = $("cv"), ctx = cv ? cv.getContext("2d") : null;
if (cv) cv.style.display = "none"; // no 2D view: a photo now builds a 3D body model instead
let current = null, photoImg = null, photoPose = null, off = { x: 0, y: 0 };
let garmentImg = null, garmentItemId = null, garmentCut = null; // selected item's real photo, composited onto the pose (garmentCut = background removed)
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
let manualSize = false; // true once the user picks a clothing size themselves
function sizeFactor() {
  const C = chart(), r = current && recFor(current);
  if (!r) return 1;
  const d = C.findIndex((x) => x.s === $("sizeSel").value) - C.findIndex((x) => x.s === r.size);
  return 1 + d * 0.07;
}
// Landmarks in normalized photo coords, with left/right derived from centre+widths
// when the detector only returned centres (measured model / fallback template).
function garmentLandmarks(P) {
  const c = P.shoulder || { x: .5, y: .22 }, h = P.hip || { x: c.x, y: .52 };
  const sw = P.shoulderWidth || .26, hw = P.hipWidth || .2;
  // Use a real landmark only when the detector actually saw it: MediaPipe
  // reports a visibility property per point, and a low/occluded point placed
  // by guesswork would drag the garment off the body. Below threshold we fall
  // back to the derived position (or null for elbows/knees, which the
  // garment builder synthesises along the limb instead).
  const seen = (p) => p && p.x != null && p.y != null && (p.visibility == null || p.visibility >= .35);
  const vis = (p, fb) => seen(p) ? p : fb;
  const sL = vis(P.shoulderL, { x: c.x - sw / 2, y: c.y }), sR = vis(P.shoulderR, { x: c.x + sw / 2, y: c.y });
  let hL = vis(P.hipL, { x: h.x - hw / 2, y: h.y }), hR = vis(P.hipR, { x: h.x + hw / 2, y: h.y });
  // Hip landmarks hide under shirt hems and are often squeezed toward the
  // centre even with high visibility — which collapses trousers into a
  // sliver. Hips are never under ~half the shoulder width in a frontal shot
  // (and the shoulders narrow too in profile), so floor the hip width.
  const hipCx = (hL.x + hR.x) / 2, minHalf = Math.abs(sR.x - sL.x) * .24;
  if (Math.abs(hR.x - hL.x) / 2 < minHalf) { hL = { x: hipCx - minHalf, y: hL.y }; hR = { x: hipCx + minHalf, y: hR.y }; }
  return {
    sL, sR, hL, hR,
    eL: vis(P.elbowL, null), eR: vis(P.elbowR, null), wL: vis(P.wristL, null), wR: vis(P.wristR, null),
    kL: vis(P.kneeL, null), kR: vis(P.kneeR, null),
    aL: vis(P.ankleL, null), aR: vis(P.ankleR, null),
    head: P.head || { x: c.x, y: Math.max(0, c.y - .15) },
    ankle: P.ankle || { x: h.x, y: .97 }, waist: P.waist || null, cx: c.x
  };
}
// AI fit: the garment is not a pre-drawn box. Its outline is built from the detected
// shoulder / elbow / wrist / hip / ankle landmarks, then widened or narrowed by
// (a) your bust-waist-hip measurements, (b) the size you picked vs your recommended
// size (sizeFactor), and (c) slim/regular/loose preference. Pick a bigger size and
// the shirt genuinely gets roomier on your body; pick a smaller one and it pulls in.
function drawGarment(P, W, H) {
  const L = garmentLandmarks(P), t = current.type;
  let f = sizeFactor() * $("scale").value / 100;
  if (profile.fit === "slim") f *= .96; else if (profile.fit === "loose") f *= 1.07;
  const cx = L.cx * W;
  const pt = (p) => ({ x: p.x * W, y: p.y * H });
  const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  const widen = (p, k) => ({ x: cx + (p.x - cx) * k, y: p.y }); // p already in px
  const waistR = hasBody() && profile.bust ? Math.max(.6, Math.min(.95, profile.waist / profile.bust)) : .78;
  const hipR = hasBody() && profile.bust ? Math.max(.8, Math.min(1.2, profile.hips / profile.bust)) : .95;
  const sL = pt(L.sL), sR = pt(L.sR), hL = pt(L.hL), hR = pt(L.hR);
  const waistL = widen(mix(sL, hL, .48), waistR * f), waistRr = widen(mix(sR, hR, .48), waistR * f);
  const hipLw = widen(hL, Math.max(.9, hipR) * f), hipRw = widen(hR, Math.max(.9, hipR) * f);
  const neckY = Math.min(sL.y, sR.y) - H * .018;
  const path = new Path2D();
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  const reg = (p) => { if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y; return p; };
  const M = (p) => { p = reg(p); path.moveTo(p.x, p.y); return p; };
  const Ln = (p) => { p = reg(p); path.lineTo(p.x, p.y); return p; };
  const sleeveEnd = (s, e, w) => {
    if (!e) return { x: s.x + (s.x < cx ? -W * .055 : W * .055) * f, y: s.y + H * .13 };
    e = pt(e);
    if (t === "jacket" && w) { const wr = pt(w); return mix(e, wr, .55); }
    return mix(s, e, t === "jacket" ? .8 : .52); // tee = short sleeve, jacket = long
  };
  let hemL, hemR, collar = true, beltL = null, beltR = null;
  if (t === "top" || t === "jacket" || t === "dress") {
    const sLl = widen(sL, f), sRr = widen(sR, f);
    // Tops/jackets end AT the hips — legs are only ever covered by pants.
    const drop = t === "jacket" ? H * .045 : t === "dress" ? 0 : H * .015;
    if (t === "dress") {
      const hemY = mix(hL, L.aL ? pt(L.aL) : pt(L.ankle), .34).y; // stops above the knee, legs stay visible below
      hemL = { x: cx - (hipRw.x - cx) * 1.25 * f, y: hemY }; hemR = { x: cx + (hipRw.x - cx) * 1.25 * f, y: hemY };
    } else { hemL = { x: hipLw.x, y: hL.y + drop }; hemR = { x: hipRw.x, y: hR.y + drop }; }
    const eL2 = sleeveEnd(sL, L.eL, L.wL), eR2 = sleeveEnd(sR, L.eR, L.wR);
    const pitL = mix(sLl, waistL, .3), pitR = mix(sRr, waistRr, .3);
    M({ x: cx - W * .055 * f, y: neckY });
    Ln(sLl); Ln(eL2); Ln({ x: eL2.x + (pitL.x - eL2.x) * .6, y: eL2.y + H * .02 }); Ln(pitL);
    if (t === "dress") { Ln(waistL); Ln({ x: cx - (hipLw.x - cx) * 1.1, y: mix(waistL, hemL, .55).y }); }
    else { Ln(mix(waistL, hemL, .6)); }
    Ln(hemL); Ln(hemR);
    if (t === "dress") { Ln({ x: cx + (hipRw.x - cx) * 1.1, y: mix(waistRr, hemR, .55).y }); Ln(waistRr); }
    else { Ln(mix(waistRr, hemR, .6)); }
    Ln(pitR); Ln({ x: eR2.x + (pitR.x - eR2.x) * .6, y: eR2.y + H * .02 }); Ln(eR2); Ln(sRr);
    Ln({ x: cx + W * .055 * f, y: neckY });
    path.quadraticCurveTo(cx, neckY + H * .045, cx - W * .055 * f, neckY); // scoop neckline
    path.closePath();
  } else { // bottom / skirt: waistband at the waist, each leg follows its own hip -> knee -> ankle
    collar = false;
    beltL = widen(mix(sL, hL, .5), waistR * f); beltR = widen(mix(sR, hR, .5), waistR * f);
    const aL = L.aL ? pt(L.aL) : { x: hipLw.x, y: pt(L.ankle).y }, aR = L.aR ? pt(L.aR) : { x: hipRw.x, y: pt(L.ankle).y };
    if (t === "skirt") {
      const hemY = mix(hL, aL, .30).y; // above the knee — never paints down the legs like pants
      hemL = { x: cx - (hipRw.x - cx) * 1.3 * f, y: hemY }; hemR = { x: cx + (hipRw.x - cx) * 1.3 * f, y: hemY };
      M(beltL); Ln(beltR); Ln(hemR); Ln(hemL); path.closePath();
    } else {
      // Knees bent during detection bend the trousers too; no knee seen ->
      // synthesise it midway along the (widened) hip->ankle line.
      const kL = L.kL ? pt(L.kL) : mix(hipLw, aL, .52);
      const kR = L.kR ? pt(L.kR) : mix(hipRw, aR, .52);
      hemL = aL; hemR = aR;
      const crotch = { x: cx, y: mix(hL, aL, .16).y };
      // seat/hip block from waistband down to the crotch
      M(beltL); Ln(beltR); Ln(hipRw); Ln({ x: cx, y: crotch.y + H * .02 }); Ln(hipLw); path.closePath();
      // each leg is its own tapered tube along hip -> knee -> ankle, widened
      // by the picked size (f, via hipLw/hipRw) and narrowing to the cuff
      const leg = (hipC, kneeP, ankP, sideSign, halfHip) => {
        const ctr = [hipC, kneeP, ankP], hs = [halfHip, halfHip * .82, halfHip * .6];
        const outer = ctr.map((p, i) => ({ x: p.x + sideSign * hs[i], y: p.y }));
        const inner = ctr.map((p, i) => ({ x: p.x - sideSign * hs[i], y: p.y }));
        M(outer[0]); Ln(outer[1]); Ln(outer[2]); Ln(inner[2]); Ln(inner[1]); Ln(inner[0]); path.closePath();
      };
      const halfL = Math.max(9, (cx - hipLw.x) * .42), halfR = Math.max(9, (hipRw.x - cx) * .42);
      leg({ x: hipLw.x + halfL, y: hipLw.y }, kL, aL, -1, halfL);
      leg({ x: hipRw.x - halfR, y: hipRw.y }, kR, aR, 1, halfR);
    }
  }
  // soft contact shadow so it sits on the body
  ctx.save(); ctx.shadowColor = "rgba(74,56,38,.28)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  ctx.fillStyle = "rgba(0,0,0,.15)"; ctx.fill(path); ctx.restore();
  ctx.save(); ctx.clip(path);
  const gi = garmentImg && garmentImg.complete && garmentImg.naturalWidth ? garmentImg : null;
  if (gi) {
    // Fit the PICTURE's clothes onto the body: take the garment's own tight bounds
    // in its photo (from the cutout alpha; guessed fractions only for a raw photo),
    // then warp it in strips so the neckline sits at the shoulders, sleeves follow
    // the arms, the print tapers through the waist and the hem lands where this
    // garment type ends — instead of stretching the whole photo into a rectangle.
    const srcImg = garmentCut || gi;
    const SW = srcImg.width || gi.naturalWidth, SH = srcImg.height || gi.naturalHeight;
    let sr;
    if (garmentCut) {
      if (!garmentCut._tightBox) {
        let bx0 = SW, by0 = SH, bx1 = -1, by1 = -1;
        try {
          const dd = garmentCut.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, SW, SH).data;
          for (let yy = 0; yy < SH; yy++) for (let xx = 0; xx < SW; xx++) {
            if (dd[(yy * SW + xx) * 4 + 3] > 20) { if (xx < bx0) bx0 = xx; if (xx > bx1) bx1 = xx; if (yy < by0) by0 = yy; if (yy > by1) by1 = yy; }
          }
        } catch (e) { /* tainted — fall through to fractions */ }
        garmentCut._tightBox = bx1 > bx0 ? { x: bx0, y: by0, w: bx1 - bx0 + 1, h: by1 - by0 + 1 } : null;
      }
      sr = garmentCut._tightBox;
    }
    if (!sr) {
      const crop = { top: [.12, .04, .76, .58], jacket: [.12, .04, .76, .62], bottom: [.12, .38, .76, .62], skirt: [.12, .38, .76, .55], dress: [.12, .03, .76, .95] }[t] || [.1, .05, .8, .9];
      sr = { x: SW * crop[0], y: SH * crop[1], w: SW * crop[2], h: SH * crop[3] };
    }
    // Body edge stations (where the garment's left/right edges ride at each height)
    const sLl2 = widen(sL, f), sRr2 = widen(sR, f);
    const tipL = sleeveEnd(sL, L.eL, L.wL), tipR = sleeveEnd(sR, L.eR, L.wR);
    const pitL2 = mix(sLl2, waistL, .3), pitR2 = mix(sRr2, waistRr, .3);
    let topY, botY, Lst, Rst;
    if (t === "top" || t === "jacket" || t === "dress") {
      topY = neckY; botY = (hemL.y + hemR.y) / 2;
      Lst = [{ y: neckY, x: cx - W * .055 * f }, { y: sLl2.y, x: sLl2.x }, { y: tipL.y, x: tipL.x }, { y: pitL2.y, x: pitL2.x }, { y: waistL.y, x: waistL.x }, { y: hipLw.y, x: hipLw.x }, { y: hemL.y, x: hemL.x }];
      Rst = [{ y: neckY, x: cx + W * .055 * f }, { y: sRr2.y, x: sRr2.x }, { y: tipR.y, x: tipR.x }, { y: pitR2.y, x: pitR2.x }, { y: waistRr.y, x: waistRr.x }, { y: hipRw.y, x: hipRw.x }, { y: hemR.y, x: hemR.x }];
    } else {
      const halfL2 = Math.max(9, (cx - hipLw.x) * .42), halfR2 = Math.max(9, (hipRw.x - cx) * .42);
      topY = Math.min(beltL.y, beltR.y); botY = (hemL.y + hemR.y) / 2;
      Lst = [{ y: beltL.y, x: beltL.x }, { y: hipLw.y, x: hipLw.x }, { y: hemL.y, x: t === "skirt" ? hemL.x : hemL.x - halfL2 }];
      Rst = [{ y: beltR.y, x: beltR.x }, { y: hipRw.y, x: hipRw.x }, { y: hemR.y, x: t === "skirt" ? hemR.x : hemR.x + halfR2 }];
    }
    Lst.sort((a, b) => a.y - b.y); Rst.sort((a, b) => a.y - b.y);
    const edgeAt = (st, y) => {
      if (y <= st[0].y) return st[0].x;
      for (let i = 1; i < st.length; i++) if (y <= st[i].y) { const a = st[i - 1], b = st[i]; return a.x + (b.x - a.x) * (b.y > a.y ? (y - a.y) / (b.y - a.y) : 0); }
      return st[st.length - 1].x;
    };
    ctx.filter = "saturate(1.07) contrast(1.04) brightness(1.015)";
    const NSTRIP = 48;
    for (let i = 0; i < NSTRIP; i++) {
      const v0 = i / NSTRIP, v1 = (i + 1) / NSTRIP;
      const dy0 = topY + (botY - topY) * v0, dy1 = topY + (botY - topY) * v1;
      const lx = edgeAt(Lst, dy0), rx = edgeAt(Rst, dy0);
      if (rx - lx < 2) continue;
      ctx.drawImage(srcImg, sr.x, sr.y + sr.h * v0, sr.w, Math.max(1, sr.h / NSTRIP), lx, dy0, rx - lx, (dy1 - dy0) + 1);
    }
    ctx.filter = "none";
  } else {
    ctx.fillStyle = current.color || "#3c3c3c"; ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
    // woven fabric texture
    ctx.globalAlpha = .07; ctx.strokeStyle = "#000"; ctx.lineWidth = 1;
    for (let y = minY; y < maxY; y += 3) { ctx.beginPath(); ctx.moveTo(minX, y); ctx.lineTo(maxX, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  // body shading: darker at the sides, light down the centre, folds under the bust/waist
  let g = ctx.createLinearGradient(minX, 0, maxX, 0);
  g.addColorStop(0, "rgba(0,0,0,.20)"); g.addColorStop(.3, "rgba(255,255,255,.10)"); g.addColorStop(.55, "rgba(255,255,255,.16)");
  g.addColorStop(.8, "rgba(0,0,0,.06)"); g.addColorStop(1, "rgba(0,0,0,.22)");
  ctx.fillStyle = g; ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
  ctx.globalAlpha = .10; ctx.fillStyle = "#000";
  [.3, .48, .66].forEach((k) => { const fx = minX + (maxX - minX) * k; ctx.fillRect(fx - 2, minY + (maxY - minY) * .25, 4, (maxY - minY) * .65); });
  ctx.globalAlpha = 1;
  // seams, collar, placket+buttons, hem stitching, waistband
  ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = Math.max(1.2, W / 300);
  if (collar) {
    ctx.beginPath(); ctx.moveTo(cx - W * .055 * f, neckY); ctx.quadraticCurveTo(cx, neckY + H * .045, cx + W * .055 * f, neckY); ctx.stroke();
    if (t === "jacket" || t === "top") {
      ctx.beginPath(); ctx.moveTo(cx, neckY + H * .02); ctx.lineTo(cx, hemL.y - H * .01); ctx.stroke();
      ctx.fillStyle = "rgba(0,0,0,.35)";
      for (let k = 1; k <= 4; k++) { ctx.beginPath(); ctx.arc(cx, neckY + (hemL.y - neckY) * k / 5, Math.max(1.6, W / 220), 0, 7); ctx.fill(); }
    }
  } else if (beltL && beltR) {
    // waistband: two stitch lines just below the belt top edge + button/fly
    ctx.beginPath(); ctx.moveTo(beltL.x, beltL.y + H * .008); ctx.lineTo(beltR.x, beltR.y + H * .008); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(beltL.x, beltL.y + H * .024); ctx.lineTo(beltR.x, beltR.y + H * .024); ctx.stroke();
    if (t === "bottom") {
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.arc(cx, beltL.y + H * .016, Math.max(1.8, W / 200), 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.moveTo(cx, beltL.y + H * .024); ctx.lineTo(cx, beltL.y + H * .09); ctx.stroke();
    }
  }
  ctx.strokeStyle = "rgba(255,255,255,.22)";
  if (t === "bottom") { // cuff stitching per leg — never a line across the gap between legs
    [[hemL, W * .05], [hemR, W * .05]].forEach(([a, hw]) => { ctx.beginPath(); ctx.moveTo(a.x - hw, a.y - H * .012); ctx.lineTo(a.x + hw, a.y - H * .012); ctx.stroke(); });
  } else { ctx.beginPath(); ctx.moveTo(hemL.x + 4, hemL.y - H * .012); ctx.lineTo(hemR.x - 4, hemR.y - H * .012); ctx.stroke(); }
  ctx.restore();
  ctx.lineWidth = Math.max(1.2, W / 300); ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.stroke(path);
}

let last3dSig = "", t3Timer = null;
function schedule3D() {
  const host = $("try3dHost"); if (host) host.hidden = false;
  const seg = document.getElementById("viewSeg"); if (seg) seg.remove();
  const hint = $("stageHint"); if (hint) hint.textContent = "Your photo builds a 3D body; the clothes (model removed) are fitted onto it. Drag to spin.";
  const view = $("try3dView"); if (!view || !window.TRY3D) return;
  window.__fitmePose = curPose();
  window.__fitmeHeightCm = parseFloat(profile.heightCm || profile.height) || NaN; // real height for the 3D height meter
  window.__fitmeSizeFactor = sizeFactor(); // chosen clothing size, read by the 3D builder
  const src = garmentImg && garmentImg.complete && garmentImg.naturalWidth ? garmentImg.src : "";
  const sig = [current && current.id, src, photoImg ? "photo" : "model", window.__fitmePose.shoulderWidth, window.__fitmePose.hipWidth, $("sizeSel") && $("sizeSel").value, window.__fitmeHeightCm, $("scale") && $("scale").value].join("|");
  if (sig === last3dSig) return; last3dSig = sig;
  clearTimeout(t3Timer);
  t3Timer = setTimeout(() => {
    const status = $("try3dStatus"), faces = $("try3dFaces");
    if (!current) {
      window.TRY3D.showBody(view, status);
      // pull the first item's clothes onto the body right away
      if (!window.__fitmeAutoPulled) { window.__fitmeAutoPulled = true; const b = document.querySelector("[data-try]"); if (b) b.click(); }
      return;
    }
    if (src) window.TRY3D.show(view, garmentImg, current, status).then((r) => { if (faces) faces.textContent = Number(r.faces || 4096).toLocaleString() + " faces · fitted to your 3D body"; }).catch(() => { if (status) status.textContent = "Pulling the clothes failed (shop image blocked) — your 3D body is shown; try 📷 Clothes photo."; window.TRY3D.showBody(view, status); });
    else if (status) status.textContent = "Building your 3D body… finding the clothes photo to fit onto it.";
  }, 50);
}
function update() {
  const poseNoteEl = $("poseNote");
  if (poseNoteEl) poseNoteEl.textContent = photoImg ? (photoPose ? (photoPose.detected ? "Body detected: your 3D model is built from your photo and the clothes are fitted onto it." : "Couldn't detect your pose; using a centred 3D body template.") : "Building your 3D body from your photo…") : (hasBody() ? "3D body built from your measurements." : "Add your photo or measurements in Measure and your 3D body will be built from them.");
  if (current && current.type !== "shoes") renderReport();
  draw2D(); schedule3D(); return;
}
function draw2D() {
  // Hi-DPI backing store: draw in logical 400px coordinates but render at up to 2.5x,
  // so the photo and garment stay pin-sharp on retina displays instead of upscaling blur.
  const LW = 400, LH = photoImg ? Math.round(400 * photoImg.height / photoImg.width) : 640;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(LW * dpr); cv.height = Math.round(LH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  const W = LW, H = LH, P = curPose();
  ctx.fillStyle = "#f3ece1"; ctx.fillRect(0, 0, W, H);
  if (photoImg) ctx.drawImage(photoImg, 0, 0, W, H);
  else drawModel(P, W, H);
  if (!current) { ctx.fillStyle = "#7a736b"; ctx.font = "15px system-ui"; ctx.textAlign = "center"; ctx.fillText("Tap “Try on” on any item", W / 2, H - 20); }
  if (current && current.type !== "shoes") { drawGarment(P, W, H); renderReport(); }
  const poseNoteEl2 = $("poseNote");
  if (poseNoteEl2) poseNoteEl2.textContent = photoImg ? (photoPose ? (photoPose.detected ? "Body detected: garment is fitted to your shoulders and hips." : "Couldn't detect your pose; using a centred template. Drag to adjust.") : "Detecting your body…") : (hasBody() ? "Model built from your measurements." : "Default body. Add measurements in Measure to see it on your shape.");
}
function renderReport() {
  const reportEl = $("fitReport"), sizeEl = $("sizeSel");
  if (!reportEl || !sizeEl) return; // report panel not in the DOM (e.g. 3D view active) — never crash the pitch
  if (!hasBody()) { reportEl.innerHTML = "<div>Add your measurements or upload your photo for a definite size verdict.</div>"; return; }
  const sh = SHAPES[current.type];
  const keys = current.type === "dress" ? [["bust", "Bust"], ["waist", "Waist"], ["hips", "Hips"]] : sh.key === "bust" ? [["bust", "Chest"], ["waist", "Waist"]] : [["waist", "Waist"], ["hips", "Hips"]];
  const ease = { slim: -2, regular: 0, loose: 4 }[profile.fit || "regular"];
  // Fabric awareness: stretchy fabrics give a few cm, rigid ones give none.
  const mat = (current.material || "").toLowerCase();
  const give = /spandex|elastane|lycra|jersey|knit|rib|nylon|stretch/.test(mat) ? 4 : /linen|leather|rigid|wool|tweed/.test(mat) ? 0 : /denim/.test(mat) ? 1 : 2;
  const fabricNote = `<div class="hint"><b>Fabric:</b> ${current.material || "unknown"} · ${give >= 4 ? "stretchy, forgiving if snug" : give === 0 ? "no stretch, size up if between sizes" : "a little give"}</div>`;
  // DEFINITE VERDICT: smallest chart size that fits on EVERY key (with fit ease + fabric give),
  // or an explicit WILL NOT FIT when even the biggest size is too small on some measurement.
  const C = chart();
  const eff = (r, k) => r[k] + ease + give;
  const fitsAll = (r) => keys.every(([k]) => profile[k] == null || eff(r, k) >= profile[k]);
  const buyRow = C.find(fitsAll) || null;
  let verdictHtml;
  if (buyRow) {
    if (!manualSize) sizeEl.value = buyRow.s;
    const chosen = sizeEl.value;
    const rowFor = (s) => C.find((r) => r.s === s);
    // Why a neighbouring size isn't the definite fit, in plain centimetres:
    const whyNot = (r) => {
      if (!r) return "";
      const tight = keys.filter(([k]) => profile[k] != null && eff(r, k) < profile[k])
        .map(([k, label]) => `${label} is ${Math.round(profile[k] - eff(r, k))}cm short`);
      if (tight.length) return `<div class="hint"><b>Why not ${sizeLabel(r.s, current)}?</b> ${tight.join(" · ")} — too tight there, it would pull and feel restrictive.</div>`;
      let roomiest = null;
      keys.forEach(([k, label]) => { if (profile[k] != null) { const d = Math.round(eff(r, k) - profile[k]); if (!roomiest || d > roomiest.d) roomiest = { d, label }; } });
      if (roomiest && roomiest.d > 6) return `<div class="hint"><b>Why not ${sizeLabel(r.s, current)}?</b> It leaves about ${roomiest.d}cm extra at the ${roomiest.label.toLowerCase()} — noticeably looser than your definite fit, more fabric bunching and less shape.</div>`;
      return `<div class="hint"><b>${sizeLabel(r.s, current)}</b> would also fit, just a bit roomier than the definite size.</div>`;
    };
    const bi = C.indexOf(buyRow);
    const previewNote = (manualSize && chosen !== buyRow.s)
      ? `<div class="buyline">You're previewing <b>${sizeLabel(chosen, current)}</b> — definite buy size is <b>${sizeLabel(buyRow.s, current)}</b>. <a href="#" id="autoSize">Use recommended size</a></div>` + whyNot(rowFor(chosen))
      : "";
    const adjacentWhy = [C[bi - 1], C[bi + 1]].filter((r) => r && r.s !== chosen).map(whyNot).join("");
    verdictHtml = `<div style="font-size:1.25em;font-weight:800;padding:10px 14px;border-radius:10px;background:#14632e;color:#fff">✓ DEFINITE: BUY SIZE ${buyRow.s}</div><div class="hint">Smallest size that fits your measurements on every point of this item — no guessing.</div>` + previewNote + adjacentWhy;
  } else {
    const maxRow = C[C.length - 1];
    sizeEl.value = maxRow.s;
    const blockers = keys.filter(([k]) => profile[k] != null && eff(maxRow, k) < profile[k]).map(([k, label]) => `${label} ${Math.round(profile[k])}cm vs biggest size ${Math.round(eff(maxRow, k))}cm`).join(" · ");
    verdictHtml = `<div style="font-size:1.25em;font-weight:800;padding:10px 14px;border-radius:10px;background:#8c1d18;color:#fff">✗ WILL NOT FIT YOU</div><div class="hint">Even the biggest size (${maxRow.s}) is too small: ${blockers}. Don't buy this one.</div>`;
  }
  const verdictKey = buyRow ? `buy:${current.id}:${buyRow.s}` : maxRow ? `warn:${current.id}:${maxRow.s}` : "";
  if (verdictKey && window.__fitmeVerdictKey !== verdictKey) {
    window.__fitmeVerdictKey = verdictKey;
    if (window.FitSounds) FitSounds.play(buyRow ? "success" : "warn");
  } else if (!verdictKey) window.__fitmeVerdictKey = "";
  const row = C.find((r) => r.s === sizeEl.value) || buyRow || C[C.length - 1];
  reportEl.innerHTML = verdictHtml + fabricNote + keys.map(([k, label]) => {
    const d = Math.round(row[k] - profile[k] + (row[k] < profile[k] ? give : 0));
    let cls = "good", msg = "comfortable fit";
    if (d < -1) { cls = "tight"; msg = `about ${Math.abs(d)} cm too tight`; }
    else if (d < 3 + ease) msg = "close, body-hugging fit";
    else if (d > 12) { cls = "loose"; msg = `about ${d} cm of extra room (very loose)`; }
    else if (d > 7) { cls = "loose"; msg = `${d} cm of room (relaxed)`; }
    return `<div class="${cls}"><b>${label}:</b> ${msg}</div>`;
  }).join("");
  const a = document.getElementById("autoSize");
  if (a) a.onclick = (e) => { e.preventDefault(); manualSize = false; update(); };
}
// Cut the background OUT of the garment photo so only the garment itself is worn on the model —
// otherwise the whole product picture (backdrop and all) gets pasted on as a rectangle.
// Flood-fills from the image borders with the corner colour as the backdrop reference; returns
// null when the image can't be read (non-CORS) or the mask looks wrong, so callers fall back
// to compositing the raw photo exactly as before.
function cutoutGarment(img) {
  try {
    const s = Math.min(1, 560 / img.naturalWidth), w = Math.max(2, Math.round(img.naturalWidth * s)), h = Math.max(2, Math.round(img.naturalHeight * s));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0, w, h);
    const id = x.getImageData(0, 0, w, h), d = id.data; // throws if the canvas is CORS-tainted
    let r = 0, g = 0, b = 0, n = 0;
    const sample = (cx, cy) => { for (let yy = cy; yy < Math.min(h, cy + 6); yy++) for (let xx = cx; xx < Math.min(w, cx + 6); xx++) { const i = (yy * w + xx) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } };
    sample(0, 0); sample(w - 6, 0); sample(0, h - 6); sample(w - 6, h - 6);
    if (!n) return null;
    r /= n; g /= n; b /= n;
    const isBg = (idx) => { const i = idx * 4; if (d[i + 3] < 16) return true; const dr = d[i] - r, dg = d[i + 1] - g, db = d[i + 2] - b; return dr * dr + dg * dg + db * db < 36 * 36; };
    const bg = new Uint8Array(w * h), stack = [];
    const seed = (idx) => { if (!bg[idx] && isBg(idx)) { bg[idx] = 1; stack.push(idx); } };
    for (let xx = 0; xx < w; xx++) { seed(xx); seed((h - 1) * w + xx); }
    for (let yy = 0; yy < h; yy++) { seed(yy * w); seed(yy * w + w - 1); }
    while (stack.length) {
      const idx = stack.pop(), xx = idx % w, yy = (idx / w) | 0;
      if (xx > 0) seed(idx - 1); if (xx < w - 1) seed(idx + 1);
      if (yy > 0) seed(idx - w); if (yy < h - 1) seed(idx + w);
    }
    let kept = 0;
    for (let i = 0; i < w * h; i++) if (!bg[i]) kept++;
    if (kept / (w * h) < 0.06) return null; // mask ate the garment (e.g. white-on-white) — keep raw photo
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = bg[i] ? 0 : d[i * 4 + 3];
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { // one softening pass so edges don't look razor-cut
      let sum = 0, cnt = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = xx + dx, ny = yy + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h) { sum += alpha[ny * w + nx]; cnt++; } }
      d[(yy * w + xx) * 4 + 3] = sum / cnt;
    }
    x.putImageData(id, 0, 0);
    return c;
  } catch (e) { return null; }
}
// Find the garment on its retailer's own site: fetch the retailer's page for this item
// (through a CORS proxy, since retailers block direct cross-origin reads) and pull out the
// real product photo from it. Resolves null when the retailer blocks the fetch or the page
// has no convincing product image, so the caller can fall back to card/gallery photos.
function pickRetailerPhoto(html, base, item) {
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const abs = (u) => { try { return new URL(u, base).href; } catch (e) { return u; } };
    const meta = (sel) => { const m = doc.querySelector(sel); return m ? (m.getAttribute("content") || "") : ""; };
    const ogType = meta('meta[property="og:type"]').toLowerCase(), ogImg = meta('meta[property="og:image"]');
    if (ogImg && ogType.includes("product")) return abs(ogImg);
    const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
    for (const sc of scripts) {
      try {
        const j = JSON.parse(sc.textContent || "");
        for (const nd of (Array.isArray(j) ? j : [j])) {
          if (nd && /product/i.test(String(nd["@type"] || ""))) {
            const im = Array.isArray(nd.image) ? nd.image[0] : ((nd.image && nd.image.url) || nd.image);
            if (typeof im === "string" && im) return abs(im);
          }
        }
      } catch (e) {}
    }
    // Listing/search page: score its photos against the garment query, skip logos/banners/icons.
    const words = item.q.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    let best = "", bestScore = 0;
    doc.querySelectorAll("img").forEach((im) => {
      let src = im.getAttribute("src") || im.getAttribute("data-src") || "";
      if (!src || src.indexOf("data:") === 0) { const ss = im.getAttribute("srcset") || im.getAttribute("data-srcset") || ""; src = (ss.match(/\S+/) || [""])[0]; }
      if (!src) return;
      src = abs(src);
      const hay = (src + " " + (im.getAttribute("alt") || "")).toLowerCase();
      if (/logo|favicon|sprite|placeholder|spinner|avatar|flag-/.test(hay)) return;
      if (!/\.(jpe?g|webp|png|avif)(\?|#|$)/i.test(src) && !/product|pdp|plp|catalog|media/.test(src)) return;
      let sc = 0;
      words.forEach((w) => { if (hay.includes(w)) sc += 3; });
      if (/product|pdp|plp|catalog/.test(src)) sc += 2;
      const wd = parseInt(im.getAttribute("width") || "0", 10);
      if (wd >= 200) sc += 2; else if (wd > 0 && wd < 80) sc -= 4;
      if (sc > bestScore) { bestScore = sc; best = src; }
    });
    if (bestScore >= 3) return best;
    // Embedded product data (Next.js __NEXT_DATA__, JSON blobs) often carries CDN image URLs
    // that never appear as <img> tags — scan the raw page for them, scored by nearby text.
    let rawBest = "", rawScore = 0;
    const seen = new Set();
    for (const m of html.matchAll(/https?:\/\/[^\s"'\\<>]+?\.(?:jpe?g|webp|png|avif)(?:\?[^\s"'\\<>]*)?/gi)) {
      const u = m[0];
      if (seen.has(u)) continue; seen.add(u);
      const low = u.toLowerCase();
      if (/logo|favicon|sprite|placeholder|spinner|avatar|banner|hero/.test(low)) continue;
      const ctx = html.slice(Math.max(0, m.index - 300), m.index + 300).toLowerCase();
      let sc = 0;
      words.forEach((w) => { if (low.includes(w)) sc += 3; if (ctx.includes(w)) sc += 1; });
      if (/product|pdp|plp|t_prod|c_limit|w_592|w_800/.test(low)) sc += 2;
      if (sc > rawScore) { rawScore = sc; rawBest = u; }
    }
    return rawScore >= 4 ? rawBest.replace(/\\u0026/g, "&") : null; // nothing convincing — caller falls back
  } catch (e) { return null; }
}
// Pressing Try on goes and finds this garment on its retailer first, then tries that photo on;
// the card photo and then the gallery are fallbacks if the retailer page can't be read.
function loadGarmentPhoto(item) {
  garmentImg = null; garmentCut = null; garmentItemId = item.id;
  const note = document.createElement("div");
  note.id = "tryFind"; note.style.cssText = "font-size:12px;opacity:.75;margin-top:8px";
  note.textContent = "Finding the " + item.name.toLowerCase() + " on " + brandFor(item) + "…";
  setTimeout(() => { const ta = $("tryActions"); if (ta && garmentItemId === item.id) ta.appendChild(note); }, 0); // after selectItem renders the panel
  const setNote = (t) => { if (garmentItemId === item.id) note.textContent = t; };
  const card = [...document.querySelectorAll(".item")].find((el) => el.querySelector(`[data-try="${item.id}"],[data-add="${item.id}"]`));
  const imgEl = card && card.querySelector(".ph img");
  const direct = imgEl && /^https?:/.test(imgEl.src || "") ? imgEl.src : "";
  let triedGallery = false;
  const fromGallery = () => {
    triedGallery = true;
    if (window.FitMeGallery) FitMeGallery.photos(item.q, "").then((l) => {
      if (l && l[0]) use(l[0].hi || l[0].src);
      else setNote("No photo found for it yet — colour preview shown.");
    }).catch(() => setNote("No photo found for it yet — colour preview shown."));
  };
  const use = (src, viaRetailer) => {
    if (!src || garmentItemId !== item.id) return;
    let retried = false;
    const im = new Image(); im.crossOrigin = "anonymous";
    im.onload = () => { if (garmentItemId === item.id) { garmentImg = im; garmentCut = cutoutGarment(im); setNote(viaRetailer ? "Found it on " + brandFor(item) + " — trying it on." : "Trying it on."); update(); setTimeout(() => { if (note.isConnected) note.remove(); }, 3500); } };
    im.onerror = () => {
      if (!retried) { retried = true; im.crossOrigin = ""; im.src = src; return; } // CORS-blocked: show the raw photo rather than nothing
      if (!triedGallery) fromGallery();
    };
    im.src = src;
  };
  const fallback = () => { update(); if (direct) use(direct); else fromGallery(); };
  // AI fit first: garment shape (from your pose + size) shows instantly; a real retailer photo
  // replaces the fabric fill clipped into that same shape only if it actually loads.
  setNote("AI-fitting this to your shoulders, waist and hips\u2026");
  fallback();

}
function selectItem(item) {
  current = item; off = { x: 0, y: 0 };
  loadGarmentPhoto(item); // wear the real clothes, not the placeholder colour block
  const r = recFor(item), C = chart();
  manualSize = false; // a new garment starts back on the recommended size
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
// Estimate bust/waist/hips (cm) from pose landmarks so a photo gives a size
// straight away. Landmark widths are skeletal (joint-to-joint), so each is
// scaled by its average joint-width -> circumference ratio, calibrated
// against the user's height when they've entered it.
function estimateFromPose(p, scaleOverride) {
  const H = profile.height || 168; // cm
  const headTopY = p.head.y - (p.shoulder.y - p.head.y) * 0.9;
  const span = Math.max(0.3, p.ankle.y - headTopY); // normalized body height
  // Height span is in height-normalized units; pose widths are mostly
  // width-normalized, so convert by the photo's aspect ratio (portrait
  // photos would otherwise underestimate widths).
  const asp = photoImg && photoImg.naturalWidth && photoImg.naturalHeight ? photoImg.naturalWidth / photoImg.naturalHeight : 1;
  const scale = scaleOverride || (H / span) * asp; // cm per width-normalized unit
  const male = profile.gender === "male";
  const bust = Math.round(p.shoulderWidth * scale * (male ? 2.55 : 2.5) * 2) / 2;
  const hips = Math.round(p.hipWidth * scale * (male ? 4.4 : 4.7) * 2) / 2;
  const waist = Math.round(((bust + hips) / 2) * (male ? 0.84 : 0.82) * 2) / 2;
  return { bust, waist, hips };
}
let measureScanPromise = null;
function loadMeasureScan() {
  if (window.FitMeasure) return Promise.resolve(true);
  if (!measureScanPromise) measureScanPromise = new Promise((res) => {
    const s = document.createElement("script");
    s.src = "measure-scan.js"; s.onload = () => res(true); s.onerror = () => res(false);
    document.head.appendChild(s);
  });
  return measureScanPromise;
}
async function applyPhotoMeasurements(p) {
  if (!p || !p.detected) return;
  // Calibrate scale from background objects (counted + averaged, angle-
  // corrected) when possible; falls back to the height-based estimate.
  let scale = null, sources = [], tiltWarn = false;
  try {
    if (await loadMeasureScan() && window.FitMeasure) {
      const r = await window.FitMeasure.analyze(photoImg, p, { height: profile.height });
      if (r) { scale = r.cmPerUnit; sources = r.sources || []; tiltWarn = !!r.tiltWarn; }
    }
  } catch (e) { /* height-based estimate still applies */ }
  const est = estimateFromPose(p, scale);
  const fromPhoto = new Set(profile.__photo || []);
  let filled = false;
  ["bust", "waist", "hips"].forEach((k) => { if (!profile[k] || fromPhoto.has(k)) { profile[k] = est[k]; filled = true; } });
  if (!filled) return; // keep numbers the user typed in themselves
  profile.__photo = ["bust", "waist", "hips"];
  fillForm(); renderMeasure(); update(); // rebuild 2D/3D figure + garments around the new measurements
  const sr = $("sizeResult");
  if (sr && F.recommendSize(profile, false, chart())) {
    const srcTxt = sources.length
      ? " Scale from background: " + sources.map((s) => `${s.count}× ${s.label} (${s.size} cm)`).join(", ") + ", counted & averaged."
      : "";
    const tiltTxt = tiltWarn ? " ⚠️ Photo looks tilted — retake standing straight-on for exact widths." : "";
    sr.insertAdjacentHTML("afterbegin", `<p class="hint">📏 From your photo: bust ${est.bust}, waist ${est.waist}, hips ${est.hips} cm.${srcTxt}${tiltTxt} Adjust in Measure for an exact fit.</p>`);
  }
}
async function refreshPhoto() {
  photoImg = photoData ? await loadImg(photoData).catch(() => null) : null;
  photoPose = null;
  if (photoData) $("preview").src = photoData; else $("preview").removeAttribute("src");
  $("drop").classList.toggle("has", !!photoImg);
  $("rmPhoto").hidden = !photoImg;
  $("dropText").innerHTML = photoImg ? "Photo saved<br><small>Click to replace</small>" : "Choose a full-body photo<br><small>Stays on your device.</small>";
  update();
  if (photoImg) { const img = photoImg; const p = await F.pose.detect(img); if (img === photoImg) { photoPose = p; update(); applyPhotoMeasurements(p); } }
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
    $("basketList").innerHTML = `<p class="hint">Your basket is empty. Use “Add” on any item.</p>`;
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
    // Permissions & properties BEFORE touching the camera: getUserMedia only
    // works in a secure context, only if the Permissions-API state isn't
    // denied, and only when a videoinput device actually exists. Checking
    // first gives the real reason instead of a generic failure.
    if (!window.isSecureContext) { noteEl.textContent = "Camera is blocked on this page: it isn't a secure context (needs https or localhost). Upload a photo instead."; return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { noteEl.textContent = "Camera isn't available here (no getUserMedia support). Upload a photo instead."; return; }
    let permState = "prompt";
    try {
      const p = await navigator.permissions.query({ name: "camera" });
      permState = p.state; // "granted" | "prompt" | "denied"
      p.onchange = () => { permState = p.state; };
    } catch (e) { /* Permissions API unavailable (some browsers) — getUserMedia will prompt */ }
    if (permState === "denied") { noteEl.textContent = "Camera permission is denied for this site. Allow the camera in your browser's site settings, or upload a photo."; return; }
    noteEl.textContent = permState === "granted" ? "Camera permission granted — opening camera…" : "Asking for camera permission…";
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1920 } }, audio: false }); }
    catch (e) {
      noteEl.textContent = e.name === "NotAllowedError" || e.name === "SecurityError" ? "Camera permission was refused. Allow camera access for this site, or upload a photo."
        : e.name === "NotFoundError" || e.name === "OverconstrainedError" ? "No camera was found on this device. Upload a photo instead."
        : e.name === "NotReadableError" ? "The camera is busy in another app. Close it there, then try again."
        : "Camera couldn't start (" + (e.name || "error") + "). Upload a photo instead.";
      return;
    }
    try { // device labels are only visible once permission is granted; verify a camera really exists
      const devs = await navigator.mediaDevices.enumerateDevices();
      if (!devs.some((d) => d.kind === "videoinput")) { stream.getTracks().forEach((t) => t.stop()); noteEl.textContent = "No camera found on this device. Upload a photo instead."; return; }
    } catch (e) {}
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
  else if (t.dataset.try) { const it = CAT.find((i) => i.id == t.dataset.try); show("shop"); selectItem(it); renderShop(); (document.getElementById("try3dHost") || cv).scrollIntoView({ block: "center", behavior: "smooth" }); }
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
    if (window.FitSounds) FitSounds.play("shutter");
  if (!e.target.files[0]) return;
  photoData = await downscale(e.target.files[0], 900);
  try { localStorage.setItem("fitme_photo", photoData); } catch (er) {}
  await refreshPhoto(); checkFullBody();
};
$("rmPhoto").onclick = (e) => { e.preventDefault(); photoData = null; try { localStorage.removeItem("fitme_photo"); } catch (er) {} refreshPhoto(); };
$("sizeSel").onchange = () => { manualSize = true; if (window.FitSounds) FitSounds.play("pop"); update(); };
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


/* 3-second countdown before the camera takes the photo, so you can pose hands-free
   (most people don't have a third arm to tap the button mid-pose). */
(function () {
  let releasedAt = 0;
  function countdown(btn) {
    if (btn.dataset.cdBusy) return;
    btn.dataset.cdBusy = "1"; btn.disabled = true;
    const view = document.querySelector(".cam-view") || btn.closest("dialog, .card, div");
    let el = view && view.querySelector(".cam-count");
    if (!el && view) { el = document.createElement("div"); el.className = "cam-count"; view.appendChild(el); }
    let n = 3, done = false;
    const show = (t) => { if (!el) return; el.textContent = t; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); };
    show(n);
    const stop = () => { clearInterval(iv); done = true; if (el) el.remove(); delete btn.dataset.cdBusy; btn.disabled = false; };
    if (el) { el.title = "Tap to cancel"; el.onclick = stop; }
    const iv = setInterval(() => {
      if (done) return;
      n--;
      if (n > 0) { show(n); return; }
      clearInterval(iv);
      show("📸"); if (el) el.classList.add("go");
      setTimeout(() => {
        if (done) return; done = true;
        if (el) el.remove();
        delete btn.dataset.cdBusy; btn.disabled = false;
        releasedAt = Date.now();
        btn.click(); // the real capture handler runs now
        setTimeout(() => { releasedAt = 0; }, 1200);
      }, 400);
    }, 1000);
  }
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || !/take photo|snapshot|capture|📸/i.test(btn.textContent || "")) return;
    if (releasedAt || btn.dataset.cdBusy) return; // the delayed real click after the countdown
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    countdown(btn);
  }, true);
})();

// Deep link: index.html#shop opens the try-on view directly
if (location.hash === "#shop") show("shop");
