// No in-house products: each entry is a garment style, and every "Shop" link goes straight to
// that style's search results on the official site of one of the 10 biggest clothing brands.
(function (g) {
  const BRANDS = {
    "Nike":         "https://www.nike.com/w?q=",
    "Zara":         "https://www.zara.com/us/en/search?searchTerm=",
    "H&M":          "https://www2.hm.com/en_us/search-results.html?q=",
    "Uniqlo":       "https://www.uniqlo.com/us/en/search?q=",
    "Adidas":       "https://www.adidas.com/us/search?q=",
    "Lululemon":    "https://shop.lululemon.com/search?Ntt=",
    "Gap":          "https://www.gap.com/browse/search.do?searchText=",
    "Levi's":       "https://www.levi.com/US/en_US/search/{q}",
    "Ralph Lauren": "https://www.ralphlauren.com/search?q=",
    "Mango":        "https://shop.mango.com/us/search?kw=",
    "Amazon":       "https://www.amazon.com/s?k=",
    "Google Shopping": "https://www.google.com/search?tbm=shop&q="
  };
  // Marketplaces list many sellers, so their links/photos search the product, not a house brand.
  const MARKETS = ["Amazon", "Google Shopping"];
  const DOMAINS = { "Nike": "nike.com", "Zara": "zara.com", "H&M": "hm.com", "Uniqlo": "uniqlo.com", "Adidas": "adidas.com", "Lululemon": "lululemon.com", "Gap": "gap.com", "Levi's": "levi.com", "Ralph Lauren": "ralphlauren.com", "Mango": "mango.com", "Amazon": "amazon.com", "Google Shopping": "shopping.google.com" };
  // Google's favicon service sends no CORS headers, so snapDOM cannot embed
  // it directly. Route it through the CORS-enabled image proxy instead.
  const logo = (b) => "https://images.weserv.nl/?url=" + encodeURIComponent("www.google.com/s2/favicons?sz=64&domain=" + encodeURIComponent(DOMAINS[b] || "google.com"));
  const BRAND_NAMES = Object.keys(BRANDS);
  // Per-brand price level (x a style's typical price) and sizing: shift = sizes to move vs a standard chart
  // (+1 = runs small, size up; -1 = runs large, size down). Based on common shopper fit reports; estimates only.
  const BRAND_INFO = {
    "Nike":         { tier: 1.15, shift: 0,  note: "true to size" },
    "Zara":         { tier: 1.0,  shift: 1,  note: "runs small, size up" },
    "H&M":          { tier: 0.6,  shift: 1,  note: "runs small, size up" },
    "Uniqlo":       { tier: 0.65, shift: 0,  note: "true to size" },
    "Adidas":       { tier: 1.1,  shift: 0,  note: "true to size" },
    "Lululemon":    { tier: 1.5,  shift: 0,  note: "snug, numeric sizes" },
    "Gap":          { tier: 0.8,  shift: -1, note: "runs large, size down" },
    "Levi's":       { tier: 1.15, shift: 0,  note: "waist-inch sizes" },
    "Ralph Lauren": { tier: 2.2,  shift: -1, note: "classic fit runs large" },
    "Mango":        { tier: 1.0,  shift: 1,  note: "runs small, size up" },
    "Amazon":       { tier: 0.85, shift: 0,  note: "varies by seller, check the chart" },
    "Google Shopping": { tier: 0.9, shift: 0, note: "compares many stores" }
  };
  // Main material and typical mid-market price (USD) per style id.
  const SPEC = {
    101: ["Cotton", 25], 102: ["Wool", 60], 103: ["Cotton", 45], 104: ["Cotton", 15], 105: ["Cotton", 30], 106: ["Cotton", 50], 107: ["Fleece", 55],
    201: ["Wool", 120], 202: ["Nylon", 80], 203: ["Cotton", 140], 204: ["Denim", 80], 205: ["Polyester", 70],
    301: ["Denim", 70], 302: ["Polyester", 55], 303: ["Cotton", 50], 304: ["Wool", 90], 305: ["Cotton", 50], 306: ["Fleece", 45],
    401: ["Satin", 50], 402: ["Denim", 50], 403: ["Polyester", 45],
    501: ["Viscose", 70], 502: ["Linen", 70], 503: ["Satin", 60], 504: ["Polyester", 60],
    601: ["Leather", 100], 602: ["Leather", 90], 603: ["Leather", 60]
  };
  const priceAt = (item, brand) => Math.max(9, Math.round(item.base * ((BRAND_INFO[brand] || {}).tier || 1) / 5) * 5 - 0.01);
  const ALL = BRAND_NAMES;
  const FASHION = ["Zara", "H&M", "Uniqlo", "Gap", "Mango", "Ralph Lauren"];
  const SPORT = ["Nike", "Adidas", "Lululemon", "H&M", "Uniqlo", "Gap"];
  const DENIM = ["Levi's", "Gap", "Zara", "H&M", "Uniqlo", "Mango", "Ralph Lauren"];

  function brandLink(brand, q) {
    const base = BRANDS[brand] || "https://www.google.com/search?tbm=shop&q=";
    const term = encodeURIComponent(q);
    return base.includes("{q}") ? base.replace("{q}", term) : base + term;
  }

  const CATALOG = [
    // ---- TOPS ----
    { id: 101, type: "top",    name: "Relaxed cotton tee",      color: "#e8dfcf", gender: "unisex", styles: ["casual","minimal"], trends: ["quiet"],          q: "cotton t-shirt",        brands: ALL },
    { id: 102, type: "top",    name: "Burgundy knit sweater",   color: "#6e1f2e", gender: "women",  styles: ["smart","casual"],   trends: ["burg","quiet"],   q: "burgundy knit sweater", brands: FASHION },
    { id: 103, type: "top",    name: "Oversized white shirt",   color: "#f5f3ee", gender: "women",  styles: ["minimal","smart"],  trends: ["quiet","tailor"], q: "oversized white shirt", brands: FASHION },
    { id: 104, type: "top",    name: "Ribbed tank top",         color: "#1b1b1b", gender: "women",  styles: ["minimal","casual"], trends: ["sheer","quiet"],  q: "ribbed tank top",       brands: ["Uniqlo","H&M","Zara","Lululemon","Gap","Mango"] },
    { id: 105, type: "top",    name: "Striped long-sleeve",     color: "#1a1f2e", gender: "unisex", styles: ["casual","minimal"], trends: ["retro"],          q: "striped long sleeve",   brands: FASHION },
    { id: 106, type: "top",    name: "Knit polo",               color: "#cdbfa0", gender: "men",    styles: ["smart","minimal"],  trends: ["retro","quiet"],  q: "knit polo",             brands: ["Ralph Lauren","Zara","Uniqlo","H&M","Gap","Mango"] },
    { id: 107, type: "top",    name: "Oversized hoodie",        color: "#3d3d42", gender: "unisex", styles: ["street","casual"],  trends: ["retro"],          q: "oversized hoodie",      brands: SPORT },

    // ---- JACKETS ----
    { id: 201, type: "jacket", name: "Wool blazer",             color: "#8c8577", gender: "women",  styles: ["smart","minimal"],  trends: ["tailor","quiet"], q: "wool blazer",           brands: FASHION },
    { id: 202, type: "jacket", name: "Bomber jacket",           color: "#2f3a2f", gender: "men",    styles: ["street","casual"],  trends: ["cargo","retro"],  q: "bomber jacket",         brands: ["Zara","H&M","Nike","Adidas","Gap","Levi's"] },
    { id: 203, type: "jacket", name: "Trench coat",             color: "#b79b6e", gender: "women",  styles: ["minimal","smart"],  trends: ["quiet","tailor"], q: "trench coat",           brands: FASHION },
    { id: 204, type: "jacket", name: "Denim trucker jacket",    color: "#5b7391", gender: "unisex", styles: ["casual","street"],  trends: ["retro"],          q: "denim trucker jacket",  brands: DENIM },
    { id: 205, type: "jacket", name: "Track jacket",            color: "#1a1a1a", gender: "unisex", styles: ["street"],           trends: ["retro"],          q: "track jacket",          brands: SPORT },

    // ---- BOTTOMS ----
    { id: 301, type: "bottom", name: "Straight-leg jeans",      color: "#4a5d7a", gender: "unisex", styles: ["casual","street"],  trends: ["wide","retro"],   q: "straight leg jeans",    brands: DENIM },
    { id: 302, type: "bottom", name: "Wide-leg trousers",       color: "#2b2b30", gender: "women",  styles: ["smart","minimal"],  trends: ["tailor","wide"],  q: "wide leg trousers",     brands: FASHION },
    { id: 303, type: "bottom", name: "Cargo trousers",          color: "#6b6a4c", gender: "unisex", styles: ["street"],           trends: ["cargo"],          q: "cargo pants",           brands: ["H&M","Zara","Gap","Levi's","Nike","Uniqlo"] },
    { id: 304, type: "bottom", name: "Tailored suit trousers",  color: "#1f1f24", gender: "men",    styles: ["smart"],            trends: ["tailor","quiet"], q: "suit trousers",         brands: FASHION },
    { id: 305, type: "bottom", name: "Chinos",                  color: "#b3a07a", gender: "men",    styles: ["casual","smart"],   trends: ["quiet"],          q: "chinos",                brands: ["Uniqlo","Gap","Ralph Lauren","Levi's","H&M","Zara"] },
    { id: 306, type: "bottom", name: "Joggers",                 color: "#44464d", gender: "unisex", styles: ["street","casual"],  trends: ["retro"],          q: "joggers",               brands: SPORT },

    // ---- SKIRTS ----
    { id: 401, type: "skirt",  name: "Satin midi skirt",        color: "#b9a183", gender: "women",  styles: ["minimal","smart"],  trends: ["ballet","quiet"], q: "satin midi skirt",      brands: ["Zara","H&M","Mango","Uniqlo","Ralph Lauren"] },
    { id: 402, type: "skirt",  name: "Denim midi skirt",        color: "#7a8ea6", gender: "women",  styles: ["casual","minimal"], trends: ["wide"],           q: "denim midi skirt",      brands: DENIM },
    { id: 403, type: "skirt",  name: "Pleated skirt",           color: "#6a1f2d", gender: "women",  styles: ["smart"],            trends: ["burg","ballet"],  q: "pleated skirt",         brands: FASHION },

    // ---- DRESSES ----
    { id: 501, type: "dress",  name: "Wrap midi dress",         color: "#8e3b46", gender: "women",  styles: ["smart","casual"],   trends: ["burg","quiet"],   q: "wrap midi dress",       brands: FASHION },
    { id: 502, type: "dress",  name: "Linen shirt dress",       color: "#d6cdb8", gender: "women",  styles: ["minimal","casual"], trends: ["quiet"],          q: "linen shirt dress",     brands: FASHION },
    { id: 503, type: "dress",  name: "Satin slip dress",        color: "#c9b48a", gender: "women",  styles: ["smart","minimal"],  trends: ["ballet","sheer"], q: "satin slip dress",      brands: ["Zara","H&M","Mango","Ralph Lauren"] },
    { id: 504, type: "dress",  name: "Little black dress",      color: "#1a1a1a", gender: "women",  styles: ["smart"],            trends: ["tailor","sheer"], q: "black mini dress",      brands: FASHION },

    // ---- SHOES ----
    { id: 601, type: "shoes",  name: "White leather sneakers",  color: "#ffffff", gender: "unisex", styles: ["street","casual"],  trends: ["retro"],          q: "white leather sneakers", brands: ["Nike","Adidas","Zara","H&M","Ralph Lauren","Gap"] },
    { id: 602, type: "shoes",  name: "Retro terrace trainers",  color: "#1a1a1a", gender: "unisex", styles: ["street","casual"],  trends: ["retro"],          q: "retro sneakers",        brands: ["Adidas","Nike","Zara","H&M"] },
    { id: 603, type: "shoes",  name: "Ballet flats",            color: "#1a1a1a", gender: "women",  styles: ["minimal","smart"],  trends: ["ballet"],         q: "ballet flats",          brands: ["Zara","H&M","Mango","Ralph Lauren"] }
  ];

  CATALOG.forEach((i) => { i.brands = i.brands.slice(); MARKETS.forEach((m) => { if (!i.brands.includes(m)) i.brands.push(m); }); const s = SPEC[i.id] || ["Cotton", 40]; i.material = s[0]; i.base = s[1]; });
  const MATERIALS = [...new Set(CATALOG.map((i) => i.material))].sort();
  g.FitMeCatalog = { CATALOG, BRANDS: BRAND_NAMES, BRAND_INFO, MATERIALS, MARKETS, brandLink, priceAt, logo };
})(typeof self !== "undefined" ? self : window);
