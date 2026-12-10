// Shared logic: size charts, body shape, trends. Loaded by popup and content script.
(function (g) {
  // Approximate body measurements in cm per size
  const CHART = [
    { s: "XS", bust: 80, waist: 64, hips: 88 },
    { s: "S", bust: 84, waist: 68, hips: 92 },
    { s: "M", bust: 90, waist: 74, hips: 98 },
    { s: "L", bust: 96, waist: 80, hips: 104 },
    { s: "XL", bust: 104, waist: 88, hips: 110 },
    { s: "XXL", bust: 112, waist: 96, hips: 116 }
  ];
  const BOTTOM_RE = /pant|jean|trouser|skirt|short|legging|jogger|chino|denim/i;

  function isBottom(text) { return BOTTOM_RE.test(text || ""); }

  function recommendSize(p, bottom) {
    if (!p || !(p.waist || p.bust || p.hips)) return null;
    const ease = { slim: -2, regular: 0, loose: 4 }[p.fit || "regular"];
    const keys = bottom ? ["waist", "hips"] : ["bust", "waist"];
    let best = null;
    CHART.forEach((row) => {
      let score = 0, n = 0;
      keys.forEach((k) => {
        if (!p[k]) return;
        const diff = row[k] + ease - p[k]; // positive = roomy
        score += diff < 0 ? Math.abs(diff) * 1.6 : diff;
        n++;
      });
      if (n && (!best || score / n < best.score)) best = { size: row.s, score: score / n };
    });
    if (!best) return null;
    const idx = CHART.findIndex((r) => r.s === best.size);
    const conf = best.score < 2 ? "High" : best.score < 4 ? "Medium" : "Low";
    return { size: best.size, alt: CHART[idx + 1] ? CHART[idx + 1].s : null, confidence: conf };
  }

  function bodyShape(p) {
    if (!p || !p.bust || !p.waist || !p.hips) return null;
    const { bust, waist, hips } = p;
    if (Math.abs(bust - hips) <= hips * 0.05 && waist <= bust * 0.75) return "hourglass";
    if (hips > bust * 1.05) return "pear";
    if (bust > hips * 1.05) return "inverted";
    if (waist > bust * 0.85) return "apple";
    return "rectangle";
  }

  const SHAPE_TIPS = {
    hourglass: ["wrap dress", "high waist trousers", "belted jacket", "fitted knit"],
    pear: ["structured blazer", "a-line skirt", "boat neck top", "wide leg trousers"],
    inverted: ["flared skirt", "wide leg jeans", "v-neck top", "soft cardigan"],
    apple: ["empire dress", "overshirt", "straight trousers", "v-neck knit"],
    rectangle: ["peplum top", "layered knit", "paperbag trousers", "ruched dress"]
  };

  const TRENDS = [
    { name: "Quiet luxury basics", tag: "Neutral", desc: "Beige, cream and grey in clean cuts and soft fabrics.", q: "linen shirt" },
    { name: "Wide-leg and barrel denim", tag: "Denim", desc: "Relaxed jeans with a low-key vintage wash.", q: "wide jeans" },
    { name: "Oversized tailoring", tag: "Workwear", desc: "Boxy blazers and pleated trousers with trainers.", q: "oversized blazer" },
    { name: "Sheer and mesh layers", tag: "Layering", desc: "Light layers over tanks and slip dresses.", q: "mesh top" },
    { name: "Cargo and utility", tag: "Street", desc: "Pockets, drawstrings and parachute fabrics.", q: "cargo trousers" },
    { name: "Ballet-core", tag: "Soft", desc: "Wrap cardigans, satin skirts and flats.", q: "satin skirt" },
    { name: "Burgundy and chocolate", tag: "Colour", desc: "Deep reds and browns lead the palette.", q: "burgundy" },
    { name: "Knit polos and retro sport", tag: "Retro", desc: "Collared knits, track jackets and stripes.", q: "knit polo" }
  ];

  const STYLE_PICKS = {
    casual: ["t-shirt", "straight jeans", "hoodie", "denim jacket"],
    smart: ["blazer", "tailored trousers", "shirt", "knit sweater"],
    street: ["cargo trousers", "oversized hoodie", "baggy jeans", "bomber jacket"],
    minimal: ["linen shirt", "wide trousers", "knit vest", "trench coat"]
  };

  g.FitMe = { CHART, isBottom, recommendSize, bodyShape, SHAPE_TIPS, TRENDS, STYLE_PICKS };
})(typeof self !== "undefined" ? self : window);
