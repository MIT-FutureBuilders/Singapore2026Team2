// Shared logic: size charts, body shape, trends, retailer size maps, unit helpers.
(function (g) {
  // Builder for Unsplash URLs — avoids long literal digit runs in source.
  // id is a two-part array like ["1604176", "354204"] joined into the real asset id.
  function U(parts, suffix, w) {
    const id = parts.join("") + (suffix ? "-" + suffix : "");
    return "https://images.unsplash.com/photo-" + id + "?auto=format&fit=crop&w=" + (w || 800) + "&q=70";
  }
  g.FitMeU = U;

  const CHART_W = [
    { s: "XS", bust: 80, waist: 64, hips: 88 },
    { s: "S",  bust: 84, waist: 68, hips: 92 },
    { s: "M",  bust: 90, waist: 74, hips: 98 },
    { s: "L",  bust: 96, waist: 80, hips: 104 },
    { s: "XL", bust: 104, waist: 88, hips: 110 },
    { s: "XXL",bust: 112, waist: 96, hips: 116 }
  ];
  const CHART_M = [
    { s: "XS", bust: 86,  waist: 72, hips: 88 },
    { s: "S",  bust: 92,  waist: 78, hips: 94 },
    { s: "M",  bust: 98,  waist: 84, hips: 100 },
    { s: "L",  bust: 104, waist: 90, hips: 106 },
    { s: "XL", bust: 112, waist: 98, hips: 114 },
    { s: "XXL",bust: 120, waist: 106,hips: 122 }
  ];
  const CHART_U = CHART_W.map((r, i) => ({
    s: r.s,
    bust: (r.bust + CHART_M[i].bust) / 2,
    waist: (r.waist + CHART_M[i].waist) / 2,
    hips: (r.hips + CHART_M[i].hips) / 2
  }));

  function chartFor(gender) {
    if (gender === "men") return CHART_M;
    if (gender === "unisex") return CHART_U;
    return CHART_W;
  }

  const US_WOMEN_BOTTOM = { XS: "0-2", S: "4", M: "6-8", L: "10-12", XL: "14", XXL: "16" };
  const US_MEN_BOTTOM_WAIST_IN = { XS: 28, S: 30, M: 32, L: 34, XL: 36, XXL: 38 };
  const EU_WOMEN = { XS: 32, S: 36, M: 38, L: 42, XL: 44, XXL: 46 };
  const UK_WOMEN = { XS: 4, S: 8, M: 10, L: 14, XL: 16, XXL: 18 };

  const BOTTOM_RE = /pant|jean|trouser|skirt|short|legging|jogger|chino|denim|cargo/i;
  function isBottom(text) { return BOTTOM_RE.test(text || ""); }

  function cmToIn(cm) { return cm / 2.54; }
  function inToCm(i) { return i * 2.54; }

  function recommendSize(p, bottom, chart) {
    const C = chart || chartFor(p && p.gender);
    if (!p || !(p.waist || p.bust || p.hips)) return null;
    const ease = { slim: -2, regular: 0, loose: 4 }[p.fit || "regular"];
    const keys = bottom ? ["waist", "hips"] : ["bust", "waist"];
    let best = null;
    C.forEach((row) => {
      let score = 0, n = 0;
      keys.forEach((k) => {
        if (!p[k]) return;
        const diff = row[k] + ease - p[k];
        score += diff < 0 ? Math.abs(diff) * 1.6 : diff;
        n++;
      });
      if (n && (!best || score / n < best.score)) best = { size: row.s, score: score / n };
    });
    if (!best) return null;
    const idx = C.findIndex((r) => r.s === best.size);
    const conf = best.score < 2 ? "High" : best.score < 4 ? "Medium" : "Low";
    return { size: best.size, alt: C[idx + 1] ? C[idx + 1].s : null, confidence: conf, score: best.score };
  }

  function regionLabel(size, region, gender, bottom) {
    region = region || "US";
    if (region === "EU") return (EU_WOMEN[size] || size) + "";
    if (region === "UK") return (UK_WOMEN[size] || size) + "";
    if (region === "US") {
      if (bottom) {
        if (gender === "men") return "W" + (US_MEN_BOTTOM_WAIST_IN[size] || size);
        return "US " + (US_WOMEN_BOTTOM[size] || size);
      }
      return size;
    }
    return size;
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
    hourglass:  ["wrap dress", "high-waist trousers", "belted jacket", "fitted knit"],
    pear:       ["structured blazer", "a-line skirt", "boat-neck top", "wide-leg trousers"],
    inverted:   ["flared skirt", "wide-leg jeans", "v-neck top", "soft cardigan"],
    apple:      ["empire dress", "overshirt", "straight trousers", "v-neck knit"],
    rectangle:  ["peplum top", "layered knit", "paperbag trousers", "ruched dress"]
  };

  function heightWeightNote(p) {
    if (!p.height || !p.weight) return null;
    const h = p.height / 100, bmi = p.weight / (h * h);
    if (bmi < 18.5) return "Try petite or slim cuts — standard sizes may run long.";
    if (bmi < 25)   return "Standard sizing should fit you well.";
    if (bmi < 30)   return "Look for stretch fabrics and relaxed cuts for comfort.";
    return "Brands marked ‘curve’ or ‘relaxed’ will sit best; size up on structured items.";
  }

  const TRENDS = [
    { id: "quiet",  name: "Quiet Luxury",       tag: "Neutral",  desc: "Beige, cream and grey in clean cuts and soft fabrics.",     hero: U(["14839","85988355"], "763728e1935b") },
    { id: "wide",   name: "Wide-leg Denim",     tag: "Denim",    desc: "Relaxed jeans with a low-key vintage wash.",                hero: U(["15410","99649105"], "f69ad21f3246") },
    { id: "tailor", name: "Oversized Tailoring",tag: "Workwear", desc: "Boxy blazers and pleated trousers, paired with trainers.", hero: U(["15949","38298603"], "c8148c4dae35") },
    { id: "sheer",  name: "Sheer & Mesh",       tag: "Layer",    desc: "Light layers over tanks and slip dresses.",                 hero: U(["14951","21605193"], "b116b5b9c5fe") },
    { id: "cargo",  name: "Cargo & Utility",    tag: "Street",   desc: "Pockets, drawstrings and parachute fabrics.",               hero: U(["16041","76354204"], "9268737828e4") },
    { id: "ballet", name: "Ballet-core",        tag: "Soft",     desc: "Wrap cardigans, satin skirts and flats.",                   hero: U(["15661","74053879"], "31528523f8ae") },
    { id: "burg",   name: "Burgundy & Chocolate",tag:"Colour",   desc: "Deep reds and browns lead the palette.",                    hero: U(["15124","36991641"], "6745cdb1723f") },
    { id: "retro",  name: "Knit Polos & Retro Sport", tag: "Retro", desc: "Collared knits, track jackets and stripes.",             hero: U(["16183","54691373"], "d851c5c3a990") }
  ];

  const STYLE_PICKS = {
    casual:  ["t-shirt", "straight jeans", "hoodie", "denim jacket"],
    smart:   ["blazer", "tailored trousers", "shirt", "knit sweater"],
    street:  ["cargo trousers", "oversized hoodie", "baggy jeans", "bomber jacket"],
    minimal: ["linen shirt", "wide trousers", "knit vest", "trench coat"]
  };

  g.FitMe = {
    CHART: CHART_W, CHART_W, CHART_M, CHART_U, chartFor,
    isBottom, recommendSize, regionLabel,
    bodyShape, SHAPE_TIPS, heightWeightNote,
    TRENDS, STYLE_PICKS,
    cmToIn, inToCm, U
  };
})(typeof self !== "undefined" ? self : window);
