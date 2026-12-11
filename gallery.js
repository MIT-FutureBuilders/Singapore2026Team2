/* FitMe — product photos for catalog cards + try-on.
 *
 * CONTRACT (app.js): window.FitMeGallery = { photos(q, brand), setBrand(el, brand) }
 *   photos() resolves to [{src, hi, url, thumb, alt, title, source}, ...] (>= 1 item).
 *
 * Strategy, in order:
 *  1. Real retailer product image: fetch the store/image search for the exact
 *     item query (optionally brand-scoped) through a CORS proxy and rank
 *     retailer-CDN results first (nike/adidas/zara/hm/mango/shein/asos/amazon…).
 *  2. Generic web product image for the same query.
 *  3. Curated clean product-shot pools keyed by garment type (always loads).
 */
(function () {
  'use strict';

  var U = function (id) { return 'https://images.unsplash.com/' + id + '?auto=format&fit=crop&w=640&q=70'; };

  var POOLS = [
    [/dress|gown/,          [U('photo-1509631179647-0177331693ae'), U('photo-1529139574466-a303027c1d8b'), U('photo-1490481651871-ab68de25d43d')]],
    [/skirt/,               [U('photo-1594633312681-425c7b97ccd1'), U('photo-1490481651871-ab68de25d43d')]],
    [/jeans|denim/,         [U('photo-1542272604-787c3835535d'), U('photo-1541099649105-f69ad21f3246'), U('photo-1445205170230-053b83016050')]],
    [/shorts|trousers|pants|chinos|leggings/, [U('photo-1594633312681-425c7b97ccd1'), U('photo-1542272604-787c3835535d'), U('photo-1445205170230-053b83016050')]],
    [/jacket|coat|blazer|parka|puffer|leather/, [U('photo-1551028719-00167b16eac5'), U('photo-1591047139829-d91aecb6caea'), U('photo-1445205170230-053b83016050')]],
    [/knit|sweater|hoodie|cardigan|pullover|jumper/, [U('photo-1434389677669-e08b4cac3105'), U('photo-1523381210434-271e8be1f52b'), U('photo-1445205170230-053b83016050')]],
    [/heels|pumps|sandals/, [U('photo-1543163521-1bf539c55dd2'), U('photo-1549298916-b41d501d3772')]],
    [/sneakers|trainers|shoes|boots|loafers/, [U('photo-1549298916-b41d501d3772'), U('photo-1560343090-f0409e92791a'), U('photo-1600185365483-26d7a4cc7519')]],
    [/hat|cap|beanie|bucket/, [U('photo-1588850561407-ed78c282e89b'), U('photo-1521369909029-2afed882baee')]],
    [/backpack|rucksack/,   [U('photo-1553062407-98eeb64c6a62'), U('photo-1548036328-c9fa89d128fa')]],
    [/bag|tote|handbag|purse|clutch/, [U('photo-1584917865442-de89df76afd3'), U('photo-1548036328-c9fa89d128fa'), U('photo-1553062407-98eeb64c6a62')]],
    [/sunglasses|glasses|shades/, [U('photo-1572635196237-14b3f281503f'), U('photo-1511499767150-a48a237f0083')]],
    [/watch/,               [U('photo-1523275335684-37898b6baf30'), U('photo-1524805444758-089113d48a6d')]],
    [/shirt|tee|t-shirt|top|blouse|tank|polo/, [U('photo-1521572163474-6864f9cf17ab'), U('photo-1596755094514-f87e34085b2c'), U('photo-1576566588028-4147f3842f27'), U('photo-1523381210434-271e8be1f52b')]]
  ];
  var FALLBACK = [U('photo-1441986300917-64674bd600d8'), U('photo-1445205170230-053b83016050'), U('photo-1523381210434-271e8be1f52b')];

  function poolFor(q) {
    var s = String(q || '').toLowerCase();
    for (var i = 0; i < POOLS.length; i++) if (POOLS[i][0].test(s)) return POOLS[i][1];
    return FALLBACK;
  }

  function hash(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

  function pack(urls, q, source) {
    return urls.map(function (u) { return { src: u, hi: u, url: u, thumb: u, alt: q, title: q, source: source }; });
  }

  function poolResult(q) {
    var p = poolFor(q).slice();
    var r = hash(q) % p.length;
    p = p.slice(r).concat(p.slice(0, r));
    return pack(p, q, 'Product photo');
  }

  /* ---------- real retailer / web image search ---------- */

  var RETAILER_CDNS = [
    'nike.com', 'adidas.com', 'zara.com', 'hm.com', 'mango.com', 'uniqlo.com',
    'ltwebstatic.com', 'shein.com', 'asos.com', 'media-amazon.com', 'images-amazon.com',
    'ebayimg.com', 'target.com', 'walmart.com', 'nordstrom.com', 'macys.com',
    'gap.com', 'oldnavy.com', 'levi.com', 'thenorthface.com', 'puma.com', 'reebok.com',
    'converse.com', 'vans.com', 'fossil.com', 'michaelkors.com', 'coach.com',
    'gucci.com', 'prada.com', 'ralphlauren.com', 'tommy.com', 'calvinklein.com',
    'hollisterco.com', 'abercrombie.com', 'urbanoutfitters.com', 'freepeople.com'
  ];
  var BAD = /(avatar|profile|logo|icon|sprite|emoji|placeholder|watermark)/i;

  function fetchText(url, ms) {
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, ms || 2200);
    return fetch(url, { signal: ctl.signal, credentials: 'omit' })
      .then(function (r) { return r.ok ? r.text() : Promise.reject(new Error('http ' + r.status)); })
      .finally(function () { clearTimeout(t); });
  }

  function viaProxies(target) {
    // corsproxy.io now requires an API key (401) — dropped. Try the
    // no-key proxies in parallel so a dead one can't stall the chain.
    var tries = [
      'https://api.codetabs.com/v1/proxy/?quest=' + encodeURIComponent(target),
      'https://api.allorigins.win/raw?url=' + encodeURIComponent(target)
    ];
    return Promise.any(tries.map(function (u) { return fetchText(u, 2000); }));
  }

  function cleanUrl(u) {
    return String(u || '')
      .replace(/\\u0026/g, '&').replace(/&amp;/g, '&').replace(/\\"/g, '"')
      .replace(/\\u003d/g, '=').replace(/\\u003f/g, '?');
  }

  function rankImages(urls, q, brand) {
    var seen = {}, out = [];
    var brandTok = String(brand || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    var qToks = String(q || '').toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length > 3; });
    urls.forEach(function (raw) {
      var u = cleanUrl(raw);
      if (!/^https?:\/\//i.test(u) || seen[u] || BAD.test(u)) return;
      if (!/\.(jpe?g|webp|png)(\?|#|$)/i.test(u) && !/images|static|media|cdn|photo/i.test(u)) return;
      seen[u] = 1;
      var lu = u.toLowerCase(), score = 0;
      RETAILER_CDNS.forEach(function (d) { if (lu.indexOf(d) !== -1) score += 40; });
      if (brandTok && lu.indexOf(brandTok) !== -1) score += 25;
      qToks.forEach(function (w) { if (lu.indexOf(w) !== -1) score += 4; });
      if (/\/product|\/catalog|\/image|\/media/.test(lu)) score += 6;
      if (/blog|article|news|guide/.test(lu)) score -= 30;
      out.push({ u: u, s: score });
    });
    out.sort(function (a, b) { return b.s - a.s; });
    return out.map(function (x) { return x.u; });
  }

  function searchImages(query) {
    var target = 'https://www.bing.com/images/search?q=' + encodeURIComponent(query) + '&count=40&form=HDRSC2&qft=+filterui:imagesize-large';
    return viaProxies(target).then(function (html) {
      var urls = [], m;
      var re1 = /"murl"\s*:\s*"(https:[^"]+)"/g;
      while ((m = re1.exec(html)) && urls.length < 80) urls.push(m[1]);
      if (!urls.length) {
        var re2 = /(?:src|data-src)="([^"]+\.(?:jpe?g|webp|png)[^"]*)"/gi;
        while ((m = re2.exec(html)) && urls.length < 80) urls.push(m[1]);
      }
      return urls;
    });
  }

  function retailerPhotos(q, brand) {
    var queries = [];
    if (brand) queries.push(brand + ' ' + q + ' buy');
    queries.push(q + ' product');
    var chain = Promise.resolve([]);
    queries.forEach(function (query) {
      chain = chain.then(function (acc) {
        if (acc.length >= 3) return acc;
        return searchImages(query)
          .then(function (urls) { return rankImages(urls, q, brand); })
          .then(function (ranked) { return acc.concat(ranked); })
          .catch(function () { return acc; });
      });
    });
    return chain.then(function (all) {
      var seen = {}, uniq = [];
      all.forEach(function (u) { if (!seen[u]) { seen[u] = 1; uniq.push(u); } });
      return uniq.slice(0, 6);
    });
  }

  /* ---------- public contract ---------- */

  var activeRetail = 0, retailQueue = [];
  function pumpRetail() { while (activeRetail < 4 && retailQueue.length) retailQueue.shift()(); }
  function withRetailLimit(fn) {
    return new Promise(function (resolve, reject) {
      var run = function () { activeRetail++; fn().then(function (v) { activeRetail--; pumpRetail(); resolve(v); }, function (e) { activeRetail--; pumpRetail(); reject(e); }); };
      if (activeRetail < 4) run(); else retailQueue.push(run);
    });
  }
  var cache = {};   // key -> Promise<results> (in-flight dedupe + memo)

  function photos(q, brand) {
    q = String(q || '').trim();
    brand = String(brand || '').trim();
    if (!q) return Promise.resolve(poolResult('clothing'));
    var key = q.toLowerCase() + '|' + brand.toLowerCase();
    if (cache[key]) return cache[key];
    var p = Promise.race([
      withRetailLimit(function () { return retailerPhotos(q, brand); }),
      new Promise(function (res) { setTimeout(function () { res([]); }, 2400); }) // never hang a card
    ]).then(function (urls) {
      if (urls && urls.length) {
        var store = pack(urls.map(function (u) { return 'https://wsrv.nl/?url=' + encodeURIComponent(u.replace(/^https?:\/\//, '')) + '&w=700&output=jpg'; }), q, brand ? ('Store product photo · ' + brand) : 'Store product photo');
        return store.concat(poolResult(q).slice(0, 2)); // retailer pics first, curated behind them
      }
      return poolResult(q);
    }).catch(function () { return poolResult(q); });
    cache[key] = p;
    return p;
  }

  function setBrand(phEl, brand) {
    try {
      if (!phEl) return;
      brand = String(brand || '').trim();
      phEl.dataset.brand = brand;
      phEl._fitmeBrand = brand;
      var badge = phEl.querySelector('.brand-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'brand-badge';
        badge.style.cssText = 'position:absolute;left:10px;top:10px;z-index:3;background:rgba(20,16,12,.72);color:#fff;font-size:11px;font-weight:700;letter-spacing:.06em;padding:4px 9px;border-radius:999px;text-transform:uppercase;pointer-events:none';
        if (getComputedStyle(phEl).position === 'static') phEl.style.position = 'relative';
        phEl.appendChild(badge);
      }
      badge.textContent = brand;
      badge.style.display = brand ? '' : 'none';
      var img = phEl.querySelector('img');
      var query = (img && (img.dataset.q || img.alt)) || phEl.dataset.q || '';
      if (img && query && brand) {
        photos(query, brand).then(function (list) {
          if (list && list[0] && list[0].src && img.getAttribute('src') !== list[0].src) {
            img.setAttribute('src', list[0].src);
            if (list[0].hi && list[0].hi !== list[0].src) img.dataset.hi = list[0].hi;
          }
        }).catch(function () {});
      }
    } catch (e) { /* brand badge is cosmetic — never break the card */ }
  }

  /* ---------- auto-fill card photos ----------
   * Cards render with an SVG sketch first; swap in a real photo that
   * actually loads (test each candidate, fall through on error). */
  function tryLoad(urls, img, sketch) {
    if (!urls.length) { if (sketch && img.getAttribute('src') !== sketch) img.setAttribute('src', sketch); return; }
    var u = urls[0], t = new Image();
    t.referrerPolicy = 'no-referrer';
    t.onload = function () { img.setAttribute('src', u); img.dataset.hi = u; };
    t.onerror = function () { tryLoad(urls.slice(1), img, sketch); };
    t.src = u;
  }
  function hydrate(ph) {
    if (!ph || ph._hyd) return;
    var img = ph.querySelector('img');
    if (!img) return;
    ph._hyd = 1;
    var q = ph.dataset.q || img.alt || '';
    var brand = ph.dataset.brand || ph._fitmeBrand || '';
    var sketch = ph.dataset.sketch || '';
    photos(q, brand).then(function (list) {
      var urls = (list || []).map(function (x) { return x.src; }).filter(Boolean);
      tryLoad(urls.concat(poolResult(q).map(function (x) { return x.src; })), img, sketch);
    }).catch(function () { tryLoad(poolResult(q).map(function (x) { return x.src; }), img, sketch); });
  }
  function scanHydrate(root) {
    var scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll('.ph[data-g]').forEach(hydrate);
  }
  function startHydrate() {
    scanHydrate(document);
    if (document.body) new MutationObserver(function (muts) {
      muts.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scanHydrate(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startHydrate); else startHydrate();

  window.FitMeGallery = { photos: photos, setBrand: setBrand, hydrate: hydrate };

  /* Back-compat aliases (older callers). */
  window.GALLERY = {
    photos: photos,
    setBrand: setBrand,
    photosFor: function (item) { return poolResult((item && (item.q || item.name)) || 'clothing').map(function (x) { return x.src; }); },
    photoFor: function (item) { var r = poolResult((item && (item.q || item.name)) || 'clothing'); return r[0] && r[0].src; },
    search: function (name) { return photos(name, ''); }
  };
})();
