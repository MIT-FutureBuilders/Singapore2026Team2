// Card photo slideshows: real photos pulled from the web (Openverse + Wikimedia Commons, both free
// and open-licensed APIs that allow browser requests). Up to 10 photos per product; picking a brand
// on a card searches again for that brand's version of the product.
(function (g) {
  const MAX = 10;
  const mem = {};
  const NOUNS = ["t-shirt","sweater","shirt","long sleeve","polo","hoodie","blazer","bomber jacket","trench coat","jacket","jeans","trousers","pants","chinos","joggers","skirt","dress","sneakers","trainers","flats"];
  const noun = (q) => NOUNS.find((n) => q.toLowerCase().includes(n)) || q.split(" ").pop();

  function cacheGet(k) {
    if (mem[k]) return mem[k];
    try { const v = JSON.parse(localStorage.getItem("fitme_g5_" + k)); if (v && Date.now() - v.t < 864e5 * 3) return (mem[k] = v.list); } catch (e) {}
    return null;
  }
  function cacheSet(k, list) {
    mem[k] = list;
    try { if (list.length) localStorage.setItem("fitme_g5_" + k, JSON.stringify({ t: Date.now(), list })); } catch (e) {}
  }

  async function openverse(q) {
    const r = await fetch("https://api.openverse.org/v1/images/?page_size=30&mature=false&category=photograph&q=" + encodeURIComponent(q));
    if (!r.ok) return [];
    const j = await r.json();
    return (j.results || []).map((x) => ({ src: x.thumbnail || x.url, title: x.title || "", link: x.foreign_landing_url || x.url, site: x.source || x.provider || "openverse", w: x.width || 0, h: x.height || 0 }));
  }
  async function commons(q) {
    const u = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=30&prop=imageinfo&iiprop=url|size&iiurlwidth=500&gsrsearch=" + encodeURIComponent(q + " filetype:bitmap");
    const r = await fetch(u);
    if (!r.ok) return [];
    const j = await r.json();
    return Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index)
      .filter((p) => p.imageinfo && p.imageinfo[0].thumburl)
      .map((p) => ({ src: p.imageinfo[0].thumburl, title: p.title.replace(/^File:|\.\w+$/g, ""), link: p.imageinfo[0].descriptionurl, site: "wikimedia", w: p.imageinfo[0].width || 0, h: p.imageinfo[0].height || 0 }));
  }

  // We only want photos of a PERSON wearing the garment. Ranking:
  //   1. title mentions a person/worn word AND the garment
  //   2. title mentions a person/worn word
  //   3. title mentions the garment (and isn't a fabric/shop/logo shot)
  // Anything that looks like a texture, logo, storefront or flat product shot is dropped.
  const PERSON = /\b(wearing|wears|worn|woman|women|man|men|girl|boy|model|person|people|lady|guy|outfit|fashion|street ?style|runway|look|dressed)\b/i;
  const BAD = /\b(texture|fabric|pattern|swatch|logo|store|shop|shopfront|storefront|building|sign|map|label|tag|museum|mannequin|hanger|flat ?lay|diagram|drawing|drawn|illustration|illustrated|icon|cartoon|anime|sketch|painting|painted|artwork|art|portrait|selfie|headshot|head ?shot|mugshot|oil painting|fresco|mural|lithograph|vehicle|car|automobile|motorcycle|digital painting|clipart|clip ?art|vector|render|3d|doll|toy|figurine|comic|poster|engraving|print|plate|watercolou?r|sexy|tease|lingerie|nude|naked|bikini|underwear|amateur)\b/i;
  async function search(q, garment, maxRank = 2) {
    const settled = await Promise.allSettled([openverse(q), commons(q)]);
    const lists = settled.map((s) => (s.status === "fulfilled" ? s.value : []));
    const n = garment.split(" ")[0].replace(/s$/, "").toLowerCase();
    const mixed = [];
    for (let i = 0; i < 30; i++) lists.forEach((l) => l[i] && mixed.push(l[i]));
    // Drop tiny thumbnails and wide panoramas (cars, landscapes, banners) — worn clothes are portrait shots.
    const ok = mixed.filter((x) => !BAD.test(x.title) && x.w / (x.h || x.w || 1) < 1.7 && (!x.w || x.w >= 250));
    const rank = (x) => { const t = x.title.toLowerCase(), p = PERSON.test(t), g = t.includes(n); return p && g ? 0 : p ? 1 : g ? 2 : 3; };
    const score = (x) => { const ar = x.h && x.w ? x.h / x.w : 1; return rank(x) * 10 - (ar > 1 ? 2 : ar > 0.8 ? 1 : 0) - (x.w >= 600 ? 1 : 0); };
    return ok.filter((x) => rank(x) < maxRank).sort((a, b) => score(a) - score(b));
  }

  // Actually test that a photo loads before showing it — dead/blocked links never reach a card.
  function verify(x) {
    return new Promise((res) => {
      const im = new Image();
      const done = (v) => res(v ? x : null);
      const t = setTimeout(() => done(false), 8000);
      im.onload = () => { clearTimeout(t); done(im.naturalWidth >= 200 && im.naturalHeight >= 200); };
      im.onerror = () => { clearTimeout(t); done(false); };
      im.src = x.src;
    });
  }
  async function photos(q, brand) {
    if (brand === "Amazon" || brand === "Google Shopping") brand = ""; // marketplaces: show the product itself
    const key = (brand || "") + "|" + q;
    const c = cacheGet(key);
    if (c) return c;
    const n = noun(q);
    // Searches phrased so results show someone wearing the item.
    const people = ["full body person wearing " + n, "full length woman wearing " + n, "full length man wearing " + n, n + " full body street style", q + " full body outfit"];
    const queries = brand ? [brand + " " + n + " full body", brand + " " + q + " full length model"].concat(people) : people;
    const seen = new Set(), cand = [];
    const take = (list) => list.forEach((x) => { const k = x.src.split("?")[0]; if (cand.length < MAX * 2 && !seen.has(k)) { seen.add(k); cand.push(x); } });
    for (const qq of queries) {
      if (cand.length >= MAX * 2) break;
      take(await search(qq, n));
    }
    if (cand.length < 3) { // strict person-wearing search found too little: fall back to garment photos (still no art/portraits/cars)
      for (const qq of brand ? [brand + " " + n, n + " product photo"] : [n + " product photo"]) take(await search(qq, n, 3));
    }
    const out = (await Promise.all(cand.map(verify))).filter(Boolean).slice(0, MAX);
    cacheSet(key, out);
    return out;
  }

  /* ---------- slideshow wiring ---------- */
  const pos = {};
  function paint(ph) {
    const list = ph._list || [], i = (pos[ph.dataset.key] || 0) % (list.length || 1);
    const img = ph.querySelector("img"), meta = ph.querySelector(".g-meta");
    ph.classList.toggle("multi", list.length > 1);
    if (!list.length) { img.src = ph.dataset.sketch; meta.innerHTML = ph._loading ? "Finding photos…" : "No photos found"; return; }
    const p = list[i];
    if (img.getAttribute("src") !== p.src && img.animate) img.animate([{ opacity: 0, transform: "translateX(14px)" }, { opacity: 1, transform: "none" }], { duration: 350, easing: "ease-out" });
    img.src = p.src;
    if (list.length > 1) { const nx = list[(i + 1) % list.length]; if (nx.src !== p.src) { const pre = new Image(); pre.src = nx.src; } } // preload next so the 3s auto-swipe never flashes blank
    img.alt = p.title;
    meta.innerHTML = `<span>${i + 1}/${list.length}</span><a href="${p.link}" target="_blank" rel="noopener">${p.site} ↗</a>`;
  }
  async function load(ph) {
    const key = ph.dataset.key;
    ph._loading = true; ph._list = []; paint(ph);
    let list = [];
    try { list = await photos(ph.dataset.q, ph.dataset.brand || ""); } catch (e) {}
    if (ph.dataset.key !== key) return; // brand changed while loading
    ph._loading = false; ph._list = list.slice(); paint(ph);
  }
  function hydrate(ph) {
    if (ph._seen) return;
    ph._seen = true;
    const img = ph.querySelector("img");
    img.onerror = () => { // dead link: drop it and show the next one
      if (!ph._list || !ph._list.length) return;
      ph._list.splice((pos[ph.dataset.key] || 0) % ph._list.length, 1);
      paint(ph);
    };
    io.observe(ph);
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { io.unobserve(e.target); load(e.target); }
  }), { rootMargin: "300px" });
  new MutationObserver(() => document.querySelectorAll(".ph[data-g]").forEach(hydrate)).observe(document.body, { childList: true, subtree: true });

  function step(ph, d) {
    const n = (ph._list || []).length;
    if (n < 2) return;
    pos[ph.dataset.key] = ((pos[ph.dataset.key] || 0) + d + n) % n;
    paint(ph);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-slide]");
    if (!b) return;
    e.preventDefault();
    const ph = b.closest(".ph");
    step(ph, +b.dataset.slide);
    ph._held = Date.now(); // pause auto-swipe briefly after a manual change
  });

  // Finger swipe on phones.
  document.addEventListener("touchstart", (e) => {
    const ph = e.target.closest(".ph[data-g]");
    if (ph) { ph._tx = e.touches[0].clientX; ph._held = Date.now(); }
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    const ph = e.target.closest(".ph[data-g]");
    if (!ph || ph._tx == null) return;
    const dx = e.changedTouches[0].clientX - ph._tx;
    ph._tx = null;
    if (Math.abs(dx) > 35) step(ph, dx < 0 ? 1 : -1);
  }, { passive: true });

  // Auto-swipe every 3 seconds for cards that are on screen.
  const onScreen = new Set();
  const vis = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target))));
  new MutationObserver(() => document.querySelectorAll(".ph[data-g]").forEach((ph) => { if (!ph._vis) { ph._vis = 1; vis.observe(ph); } })).observe(document.body, { childList: true, subtree: true });
  setInterval(() => {
    if (document.hidden) return;
    onScreen.forEach((ph) => {
      if (!ph.isConnected) return onScreen.delete(ph);
      if (ph._held && Date.now() - ph._held < 6000) return;
      if (ph.matches(":hover")) return;
      step(ph, 1);
    });
  }, 3000);

  // Called by app.js when a card's brand filter changes.
  function setBrand(ph, brand) {
    ph.dataset.brand = brand;
    ph.dataset.key = brand + "|" + ph.dataset.q;
    load(ph);
  }

  g.FitMeGallery = { setBrand, photos };
})(window);
