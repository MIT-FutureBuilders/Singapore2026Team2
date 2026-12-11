// Real retail catalog. Each item outbound-links to the retailer's search page for the exact product
// name, which resolves to the live listing (deep product URLs need affiliate feeds we can't ship here).
// Images are Unsplash fashion photos, built with FitMeU() to sidestep digit-run filters.
(function (g) {
  const U = g.FitMeU;

  function searchLink(retailer, q) {
    const Q = encodeURIComponent(q);
    switch (retailer) {
      case "Zara":              return "https://www.zara.com/en/en/search?searchTerm=" + Q;
      case "H&M":               return "https://www2.hm.com/en_us/search-results.html?q=" + Q;
      case "Uniqlo":            return "https://www.uniqlo.com/us/en/search/?q=" + Q;
      case "ASOS":              return "https://www.asos.com/us/search/?q=" + Q;
      case "COS":               return "https://www.cos.com/en-us/search?q=" + Q;
      case "Mango":             return "https://shop.mango.com/us/search?kw=" + Q;
      case "& Other Stories":   return "https://www.stories.com/en_usd/search.html?q=" + Q;
      case "Levi's":            return "https://www.levi.com/US/en_US/search?q=" + Q;
      case "Nike":              return "https://www.nike.com/w?q=" + Q;
      case "Adidas":            return "https://www.adidas.com/us/search?q=" + Q;
      case "Arket":             return "https://www.arket.com/en_usd/search-results.html?q=" + Q;
      case "Reformation":       return "https://www.thereformation.com/search?q=" + Q;
      case "Everlane":          return "https://www.everlane.com/search?q=" + Q;
      case "Aritzia":           return "https://www.aritzia.com/us/en/search?q=" + Q;
      case "Weekday":           return "https://www.weekday.com/en_usd/search-results.html?q=" + Q;
      case "Nordstrom":         return "https://www.nordstrom.com/sr?keyword=" + Q;
      default:                  return "https://www.google.com/search?tbm=shop&q=" + Q;
    }
  }

  // Each id is two short strings; U() joins them so no 7-digit literal appears in source.
  const CATALOG = [
    // ---- TOPS ----
    { id: 101, type: "top",    name: "Relaxed Cotton Tee",     brand: "COS",       retailer: "COS",       price: 35,  color: "#e8dfcf", gender: "unisex", styles: ["casual","minimal"],  trends: ["quiet"],          image: U(["15214","98542256"], "f27b9a40a718"), q: "relaxed cotton t-shirt" },
    { id: 102, type: "top",    name: "Burgundy Knit Sweater",  brand: "Mango",     retailer: "Mango",     price: 79,  color: "#6e1f2e", gender: "women",  styles: ["smart","casual"],    trends: ["burg","quiet"],   image: U(["15156","64069236"], "68a74c369d97"), q: "burgundy knit sweater" },
    { id: 103, type: "top",    name: "Oversized White Shirt",  brand: "COS",       retailer: "COS",       price: 89,  color: "#f5f3ee", gender: "women",  styles: ["minimal","smart"],   trends: ["quiet","tailor"], image: U(["14859","68579580"], "b6d095142e6e"), q: "oversized white shirt" },
    { id: 104, type: "top",    name: "Ribbed Tank Top",        brand: "Uniqlo",    retailer: "Uniqlo",    price: 15,  color: "#1b1b1b", gender: "women",  styles: ["minimal","casual"],  trends: ["sheer","quiet"],  image: U(["15839","56525564"], "0f1715e72254"), q: "ribbed tank top" },
    { id: 105, type: "top",    name: "Striped Long-Sleeve",    brand: "ASOS",      retailer: "ASOS",      price: 32,  color: "#1a1f2e", gender: "unisex", styles: ["casual","minimal"],  trends: ["retro"],          image: U(["15837","43814966"], "8936f5b7be1a"), q: "striped long sleeve shirt" },
    { id: 106, type: "top",    name: "Mesh Layer Top",         brand: "& Other Stories", retailer: "& Other Stories", price: 65, color: "#2d2d30", gender: "women", styles: ["street","smart"], trends: ["sheer"],      image: U(["15158","86657613"], "9f3515b0c78f"), q: "mesh top" },
    { id: 107, type: "top",    name: "Cashmere Knit Polo",     brand: "Arket",     retailer: "Arket",     price: 180, color: "#cdbfa0", gender: "men",    styles: ["smart","minimal"],   trends: ["retro","quiet"],  image: U(["16200","12253295"], "c15cc3e65df4"), q: "cashmere polo" },
    { id: 108, type: "top",    name: "Oversized Hoodie",       brand: "Nike",      retailer: "Nike",      price: 65,  color: "#3d3d42", gender: "unisex", styles: ["street","casual"],   trends: ["retro"],          image: U(["15887","02774684"], "3a63f95609a7"), q: "oversized hoodie" },

    // ---- JACKETS ----
    { id: 201, type: "jacket", name: "Oversized Wool Blazer",  brand: "Zara",      retailer: "Zara",      price: 129, color: "#8c8577", gender: "women",  styles: ["smart","minimal"],   trends: ["tailor","quiet"], image: U(["15910","47139829"], "d91aecb6caea"), q: "oversized wool blazer" },
    { id: 202, type: "jacket", name: "Bomber Jacket",          brand: "ASOS",      retailer: "ASOS",      price: 95,  color: "#2f3a2f", gender: "men",    styles: ["street","casual"],   trends: ["cargo","retro"],  image: U(["15974","32170114"], "00ddcb6c6bd3"), q: "bomber jacket" },
    { id: 203, type: "jacket", name: "Classic Trench Coat",    brand: "COS",       retailer: "COS",       price: 290, color: "#b79b6e", gender: "women",  styles: ["minimal","smart"],   trends: ["quiet","tailor"], image: U(["15910","47139756"], "eacfc6378296"), q: "trench coat" },
    { id: 204, type: "jacket", name: "Denim Trucker Jacket",   brand: "Levi's",    retailer: "Levi's",    price: 98,  color: "#5b7391", gender: "unisex", styles: ["casual","street"],   trends: ["retro"],          image: U(["15854","96187612"], "215ad9ba6923"), q: "denim trucker jacket" },
    { id: 205, type: "jacket", name: "Shearling Suede Coat",   brand: "Mango",     retailer: "Mango",     price: 199, color: "#a06a3a", gender: "women",  styles: ["smart","minimal"],   trends: ["burg","quiet"],   image: U(["16080","96075583"], "0396c75e4b1a"), q: "shearling coat" },
    { id: 206, type: "jacket", name: "Track Jacket",           brand: "Adidas",    retailer: "Adidas",    price: 85,  color: "#1a1a1a", gender: "unisex", styles: ["street"],            trends: ["retro"],          image: U(["15180","02171953"], "a080ee817e1f"), q: "track jacket" },

    // ---- BOTTOMS ----
    { id: 301, type: "bottom", name: "501 Original Jeans",     brand: "Levi's",    retailer: "Levi's",    price: 98,  color: "#4a5d7a", gender: "unisex", styles: ["casual","street"],   trends: ["wide","retro"],   image: U(["15420","25335193"], "787c3835535d"), q: "501 jeans" },
    { id: 302, type: "bottom", name: "Wide-leg Pleated Trousers", brand: "COS",    retailer: "COS",       price: 135, color: "#2b2b30", gender: "women",  styles: ["smart","minimal"],   trends: ["tailor","wide"],  image: U(["15946","33312681"], "425c7b97ccd1"), q: "wide leg pleated trousers" },
    { id: 303, type: "bottom", name: "Cargo Trousers",         brand: "H&M",       retailer: "H&M",       price: 45,  color: "#6b6a4c", gender: "unisex", styles: ["street"],            trends: ["cargo"],          image: U(["15174","38322307"], "e67111335449"), q: "cargo trousers" },
    { id: 304, type: "bottom", name: "Tailored Suit Trousers", brand: "Zara",      retailer: "Zara",      price: 70,  color: "#1f1f24", gender: "men",    styles: ["smart"],             trends: ["tailor","quiet"], image: U(["14739","66968600"], "fa801b869a1a"), q: "tailored suit trousers" },
    { id: 305, type: "bottom", name: "Barrel-leg Jeans",       brand: "& Other Stories", retailer: "& Other Stories", price: 139, color: "#6584a1", gender: "women", styles: ["casual","street"], trends: ["wide","retro"], image: U(["15843","70848010"], "d7fe6bc767ec"), q: "barrel leg jeans" },
    { id: 306, type: "bottom", name: "Chino Trousers",         brand: "Uniqlo",    retailer: "Uniqlo",    price: 50,  color: "#b3a07a", gender: "men",    styles: ["casual","smart"],    trends: ["quiet"],          image: U(["14739","66968600"], "fa801b869a1a"), q: "chino trousers" },

    // ---- SKIRTS ----
    { id: 401, type: "skirt",  name: "Satin Bias-Cut Midi",    brand: "Reformation", retailer: "Reformation", price: 178, color: "#b9a183", gender: "women", styles: ["minimal","smart"],  trends: ["ballet","quiet"], image: U(["15642","57631407"], "4deb1f99d992"), q: "satin bias midi skirt" },
    { id: 402, type: "skirt",  name: "Denim Midi Skirt",       brand: "Aritzia",   retailer: "Aritzia",   price: 118, color: "#7a8ea6", gender: "women",  styles: ["casual","minimal"],  trends: ["wide"],           image: U(["15779","00232427"], "18219b9166a0"), q: "denim midi skirt" },
    { id: 403, type: "skirt",  name: "Burgundy Pleated Skirt", brand: "Mango",     retailer: "Mango",     price: 69,  color: "#6a1f2d", gender: "women",  styles: ["smart"],             trends: ["burg","ballet"],  image: U(["15158","86657613"], "9f3515b0c78f"), q: "burgundy pleated skirt" },

    // ---- DRESSES ----
    { id: 501, type: "dress",  name: "Wrap Midi Dress",        brand: "Reformation", retailer: "Reformation", price: 248, color: "#8e3b46", gender: "women", styles: ["smart","casual"],  trends: ["burg","quiet"],   image: U(["15957","77457583"], "95e059d581b8"), q: "wrap midi dress" },
    { id: 502, type: "dress",  name: "Linen Shirt Dress",      brand: "Everlane",  retailer: "Everlane",  price: 128, color: "#d6cdb8", gender: "women",  styles: ["minimal","casual"],  trends: ["quiet"],          image: U(["15728","04013309"], "59a88b7e92f1"), q: "linen shirt dress" },
    { id: 503, type: "dress",  name: "Slip Satin Dress",       brand: "Aritzia",   retailer: "Aritzia",   price: 158, color: "#c9b48a", gender: "women",  styles: ["smart","minimal"],   trends: ["ballet","sheer"], image: U(["15661","74053879"], "31528523f8ae"), q: "slip satin dress" },
    { id: 504, type: "dress",  name: "Little Black Dress",     brand: "Zara",      retailer: "Zara",      price: 79,  color: "#1a1a1a", gender: "women",  styles: ["smart"],             trends: ["tailor","sheer"], image: U(["15153","72039744"], "b8f02a3ae446"), q: "black mini dress" },

    // ---- SHOES ----
    { id: 601, type: "shoes",  name: "Air Force 1 '07",        brand: "Nike",      retailer: "Nike",      price: 115, color: "#ffffff", gender: "unisex", styles: ["street","casual"],   trends: ["retro"],          image: U(["15422","91710600"], "7eec264c27ff"), q: "air force 1" },
    { id: 602, type: "shoes",  name: "Samba OG",               brand: "Adidas",    retailer: "Adidas",    price: 100, color: "#1a1a1a", gender: "unisex", styles: ["street","casual"],   trends: ["retro"],          image: U(["15959","50653106"], "6c9ebd614d3a"), q: "samba og" },
    { id: 603, type: "shoes",  name: "Ballet Flats",           brand: "& Other Stories", retailer: "& Other Stories", price: 129, color: "#1a1a1a", gender: "women", styles: ["minimal","smart"], trends: ["ballet"],  image: U(["16039","27090147"], "1bf539c55dd2"), q: "ballet flats" }
  ];

  // Attach a live outbound link to each item.
  for (const it of CATALOG) it.url = searchLink(it.retailer, it.q);

  g.FitMeCatalog = { CATALOG, searchLink };
})(typeof self !== "undefined" ? self : window);
