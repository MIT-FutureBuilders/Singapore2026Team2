/* FitMe Games: dress-up studio + rich-life roleplay. Self-contained; loaded after app.js. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const fmt$ = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  /* ============ DRESS-UP STUDIO ============ */
  const stage = $("#dollStage");
  if (stage) {
    stage.innerHTML =
`<svg id="dollSvg" viewBox="0 0 300 520" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Your fashion doll">
<g id="dHairBack" style="display:none"><path class="hairC" fill="#3b2314" d="M104 66 Q150 16 196 66 L205 208 Q207 258 188 264 L112 264 Q93 258 95 208 Z"/></g>
<g><rect class="skinF" fill="#f2c9a4" x="128" y="288" width="17" height="172" rx="8"/><rect class="skinF" fill="#f2c9a4" x="155" y="288" width="17" height="172" rx="8"/></g>
<g id="outGown"><path class="outMain" fill="#7a1f3d" d="M130 138 L170 138 L178 206 L201 336 Q150 360 99 336 L122 206 Z"/><path fill="#c9a227" d="M123 204 L177 204 L179 219 L121 219 Z"/><path fill="#e8c766" d="M150 219 l5 8 -5 8 -5 -8 Z"/></g>
<g id="outSuit" style="display:none"><path class="outMain" fill="#1f3a5f" d="M126 138 L174 138 L180 230 L120 230 Z"/><path fill="#f5f0e6" d="M143 138 L157 138 L152 176 L148 176 Z"/><rect class="outMain2" fill="#14100c" x="126" y="228" width="20" height="234" rx="6"/><rect class="outMain2" fill="#14100c" x="154" y="228" width="20" height="234" rx="6"/></g>
<g id="outStreet" style="display:none"><path class="outMain" fill="#e07a2f" d="M122 140 Q150 124 178 140 L188 228 Q150 244 112 228 Z"/><path fill="#00000033" d="M128 196 Q150 186 172 196 L170 222 Q150 230 130 222 Z"/><rect class="outMain2" fill="#264653" x="126" y="234" width="20" height="228" rx="6"/><rect class="outMain2" fill="#264653" x="154" y="234" width="20" height="228" rx="6"/></g>
<g><path class="skinS" fill="none" stroke="#f2c9a4" stroke-width="13" stroke-linecap="round" d="M130 152 Q106 212 114 274"/><path class="skinS" fill="none" stroke="#f2c9a4" stroke-width="13" stroke-linecap="round" d="M170 152 Q194 212 186 274"/></g>
<g id="shoeHeels"><path class="shoeC" fill="#8e2434" d="M122 456 L150 456 L156 470 L124 470 Z"/><rect class="shoeC" fill="#8e2434" x="126" y="470" width="5" height="15"/><path class="shoeC" fill="#8e2434" d="M152 456 L180 456 L184 470 L154 470 Z"/><rect class="shoeC" fill="#8e2434" x="176" y="470" width="5" height="15"/></g>
<g id="shoeSneakers" style="display:none"><rect class="shoeC" fill="#f5f0e6" x="120" y="456" width="32" height="17" rx="8"/><rect fill="#ffffff" x="120" y="469" width="32" height="6" rx="3"/><rect class="shoeC" fill="#f5f0e6" x="150" y="456" width="32" height="17" rx="8"/><rect fill="#ffffff" x="150" y="469" width="32" height="6" rx="3"/></g>
<g id="shoeBoots" style="display:none"><rect class="shoeC" fill="#14100c" x="123" y="388" width="24" height="80" rx="7"/><rect class="shoeC" fill="#14100c" x="120" y="462" width="30" height="14" rx="6"/><rect class="shoeC" fill="#14100c" x="153" y="388" width="24" height="80" rx="7"/><rect class="shoeC" fill="#14100c" x="150" y="462" width="30" height="14" rx="6"/></g>
<g id="dBagBirkin"><path class="bagS" fill="none" stroke="#8a5a2b" stroke-width="5" d="M216 264 Q233 240 250 264"/><rect class="bagF" fill="#8a5a2b" x="202" y="264" width="62" height="47" rx="8"/><rect fill="#00000026" x="202" y="264" width="62" height="17" rx="8"/><rect fill="#e8c766" x="228" y="275" width="11" height="9" rx="2"/></g>
<g id="dBagClutch" style="display:none"><ellipse class="bagF" fill="#8a5a2b" cx="233" cy="290" rx="35" ry="15" transform="rotate(-8 233 290)"/><rect fill="#e8c766" x="228" y="282" width="10" height="7" rx="2"/></g>
<g id="dBagTote" style="display:none"><path class="bagS" fill="none" stroke="#8a5a2b" stroke-width="5" d="M216 272 Q233 248 250 272"/><path class="bagF" fill="#8a5a2b" d="M205 270 L261 270 L255 320 L211 320 Z"/><text x="233" y="302" text-anchor="middle" font-size="11" fill="#fff8e7" font-family="Georgia,serif">ESSA</text></g>
<rect class="skinF" fill="#f2c9a4" x="143" y="104" width="15" height="30" rx="5"/>
<ellipse class="skinF" fill="#f2c9a4" cx="150" cy="80" rx="35" ry="41"/>
<g id="accEarrings" style="display:none"><circle cx="115" cy="98" r="4.5" fill="#e8c766"/><circle cx="185" cy="98" r="4.5" fill="#e8c766"/></g>
<g class="mkShadow" style="display:none"><ellipse cx="133" cy="78" rx="8" ry="4.2" fill="#b388eb"/><ellipse cx="167" cy="78" rx="8" ry="4.2" fill="#b388eb"/></g>
<ellipse cx="133" cy="85" rx="4.2" ry="5.6" fill="#2e1c12"/><ellipse cx="167" cy="85" rx="4.2" ry="5.6" fill="#2e1c12"/>
<g class="mkLash" style="display:none"><path d="M126 81 Q133 74 140 81" fill="none" stroke="#2e1c12" stroke-width="2.4" stroke-linecap="round"/><path d="M160 81 Q167 74 174 81" fill="none" stroke="#2e1c12" stroke-width="2.4" stroke-linecap="round"/></g>
<path d="M124 71 Q133 66 142 71" fill="none" stroke="#4a3226" stroke-width="2.6" stroke-linecap="round"/><path d="M158 71 Q167 66 176 71" fill="none" stroke="#4a3226" stroke-width="2.6" stroke-linecap="round"/>
<g class="mkBlush" style="display:none"><ellipse cx="120" cy="97" rx="8.5" ry="4.6" fill="#f28ba8"/><ellipse cx="180" cy="97" rx="8.5" ry="4.6" fill="#f28ba8"/></g>
<g class="mkFreckles" style="display:none" fill="#b06a3b" opacity=".75"><circle cx="128" cy="93" r="1.6"/><circle cx="136" cy="97" r="1.4"/><circle cx="121" cy="99" r="1.5"/><circle cx="172" cy="93" r="1.6"/><circle cx="164" cy="97" r="1.4"/><circle cx="179" cy="99" r="1.5"/><circle cx="150" cy="94" r="1.3"/><circle cx="146" cy="99" r="1.2"/><circle cx="155" cy="99" r="1.2"/></g>
<path id="lipEl" fill="#c98a94" d="M140 105 Q150 112 160 105 Q155 117 150 117 Q145 117 140 105 Z"/>
<g id="hairLong"><path class="hairC" fill="#3b2314" d="M112 66 Q150 28 188 66 L197 212 Q172 228 165 197 L162 98 Q150 78 138 98 L135 197 Q128 228 103 212 Z"/></g>
<g id="hairBob" style="display:none"><path class="hairC" fill="#3b2314" d="M110 76 Q150 32 190 76 L190 142 L171 142 L171 94 Q150 70 129 94 L129 142 L110 142 Z"/></g>
<g id="hairBun" style="display:none"><path class="hairC" fill="#3b2314" d="M115 74 Q150 38 185 74 Q150 56 115 74 Z"/><circle class="hairC" fill="#3b2314" cx="150" cy="36" r="16"/><rect fill="#e8c766" x="138" y="48" width="24" height="6" rx="3"/></g>
<g id="hairCurly" style="display:none">
<circle class="hairC" fill="#3b2314" cx="124" cy="52" r="17"/><circle class="hairC" fill="#3b2314" cx="146" cy="40" r="18"/><circle class="hairC" fill="#3b2314" cx="170" cy="48" r="17"/><circle class="hairC" fill="#3b2314" cx="112" cy="76" r="15"/><circle class="hairC" fill="#3b2314" cx="188" cy="76" r="15"/><circle class="hairC" fill="#3b2314" cx="113" cy="104" r="14"/><circle class="hairC" fill="#3b2314" cx="187" cy="104" r="14"/><circle class="hairC" fill="#3b2314" cx="118" cy="130" r="12"/><circle class="hairC" fill="#3b2314" cx="182" cy="130" r="12"/></g>
<g id="accNecklace" style="display:none"><path d="M131 126 Q150 152 169 126" fill="none" stroke="#c9a227" stroke-width="3"/><circle cx="150" cy="147" r="4.5" fill="#e8c766"/></g>
<g id="accShades" style="display:none"><rect x="114" y="76" width="29" height="17" rx="6" fill="#14100c" opacity=".92"/><rect x="157" y="76" width="29" height="17" rx="6" fill="#14100c" opacity=".92"/><rect x="143" y="81" width="14" height="4" fill="#14100c"/><path d="M114 80 L104 70 M186 80 L196 70" stroke="#14100c" stroke-width="3" stroke-linecap="round"/></g>
<g id="accHat" style="display:none"><path fill="#8a5a2b" d="M123 54 L132 16 Q150 6 168 16 L177 54 Z"/><ellipse cx="150" cy="56" rx="64" ry="10" fill="#8a5a2b"/><rect x="124" y="44" width="52" height="9" fill="#7a1f3d"/></g>
<g id="accBow" style="display:none"><ellipse cx="174" cy="42" rx="13" ry="8" fill="#e75480" transform="rotate(-24 174 42)"/><ellipse cx="196" cy="42" rx="13" ry="8" fill="#e75480" transform="rotate(24 196 42)"/><circle cx="185" cy="44" r="5.5" fill="#c2244f"/></g>
</svg>`;

    const svg = $("#dollSvg", stage);
    const def = { hair: "long", hairColor: "#3b2314", skin: "#f2c9a4", lip: "#c98a94",
      blush: false, shadow: false, lash: false, freckles: false, scene: "runway", brief: 0, stars: 0, briefDone: {}, outfit: "gown", outMain: "#7a1f3d", outColor2: "#c9a227",
      shoes: "heels", shoeColor: "#8e2434", bag: "birkin", bagColor: "#8a5a2b",
      shades: false, hat: false, necklace: true, earrings: true, bow: false };
    let S = Object.assign({}, def);
    try { const saved = JSON.parse(localStorage.getItem("fitme_doll") || "null"); if (saved) S = Object.assign({}, def, saved); } catch (e) {}

    const SCENES = {
      runway: "radial-gradient(ellipse at 50% 30%, #fff3d6, #e9c766 55%, #b76e79)",
      sunset: "linear-gradient(180deg,#2b1055 0%,#7597de 45%,#ff9a76 75%,#ffd29d)",
      cafe: "linear-gradient(160deg,#fff8e7,#f3dfc2 60%,#e2b98a)",
      rooftop: "linear-gradient(180deg,#0b1026,#1f2a52 55%,#3d4a7a)",
      rose: "linear-gradient(160deg,#ffe3ec,#f5b8cc 55%,#d6336c)",
    };
    const CATS = [
      ["hair", "💇‍♀️ Hair"], ["makeup", "💄 Makeup"], ["outfit", "👗 Outfit"],
      ["shoes", "👠 Shoes"], ["bag", "👜 Bag"], ["extras", "✨ Extras"], ["scene", "🖼️ Scene"], ["skin", "🎨 Skin"],
    ];
    const OPTS = {
      hair: [["long", "Long waves"], ["bob", "Bob"], ["bun", "Top bun"], ["curly", "Curls"]],
      outfit: [["gown", "👑 Gown"], ["suit", "Suit"], ["street", "Streetwear"]],
      shoes: [["heels", "👠 Heels"], ["sneakers", "👟 Sneakers"], ["boots", "🥾 Boots"], ["none", "Barefoot"]],
      bag: [["birkin", "👜 Birkin"], ["clutch", "Clutch"], ["tote", "Tote"], ["none", "No bag"]],
      scene: [["runway", "🏟️ Runway"], ["sunset", "🌅 Sunset"], ["cafe", "☕ Café"], ["rooftop", "🌃 Rooftop"], ["rose", "🌹 Rose studio"]],
    };
    const TOGGLES = {
      makeup: [["blush", "🌸 Blush"], ["shadow", "🦋 Eyeshadow"], ["lash", "👁️ Lashes"], ["freckles", "✨ Freckles"]],
      extras: [["shades", "🕶️ Shades"], ["hat", "👒 Hat"], ["necklace", "📿 Necklace"], ["earrings", "💎 Earrings"], ["bow", "🎀 Bow"]],
    };
    const COLORS = {
      hair: [["hairColor", ["#3b2314", "#8a5a2b", "#d9b45b", "#b03a2e", "#7a1f5c", "#2b2b3a", "#e8e8e8"]]],
      makeup: [["lip", ["#c98a94", "#d6336c", "#b91c1c", "#e75480", "#8e2434", "#3d2314"]]],
      outfit: [["outMain", ["#7a1f3d", "#1f3a5f", "#14532d", "#14100c", "#b76e79", "#264653", "#e07a2f"]],
               ["outColor2", ["#c9a227", "#d9c9a3", "#264653", "#8e2434", "#f5f0e6", "#14100c"]]],
      shoes: [["shoeColor", ["#8e2434", "#14100c", "#e8c766", "#f5f0e6", "#264653", "#b76e79"]]],
      bag: [["bagColor", ["#8a5a2b", "#14100c", "#b91c1c", "#e07a2f", "#f5f0e6", "#7a1f5c"]]],
      skin: [["skin", ["#ffe0bd", "#f2c9a4", "#d9a066", "#a0663a", "#6f4423"]]],
    };
    const COLOR_OF = { hair: "hairColor", makeup: "lip", outfit: "outMain", shoes: "shoeColor", bag: "bagColor", skin: "skin" };
    let cat = "hair";

    const show = (id, on) => { const el = document.getElementById(id); if (el) el.style.display = on ? "" : "none"; };
    function apply() {
      $$(".skinF", svg).forEach((e) => e.setAttribute("fill", S.skin));
      $$(".skinS", svg).forEach((e) => e.setAttribute("stroke", S.skin));
      $$(".hairC", svg).forEach((e) => e.setAttribute("fill", S.hairColor));
      $("#lipEl", svg).setAttribute("fill", S.lip);
      $$(".outMain", svg).forEach((e) => e.setAttribute("fill", S.outMain));
      $$(".outMain2", svg).forEach((e) => e.setAttribute("fill", S.outColor2));
      $$(".shoeC", svg).forEach((e) => e.setAttribute("fill", S.shoeColor));
      $$(".bagF", svg).forEach((e) => e.setAttribute("fill", S.bagColor));
      $$(".bagS", svg).forEach((e) => e.setAttribute("stroke", S.bagColor));
      show("dHairBack", S.hair === "long");
      ["Long", "Bob", "Bun", "Curly"].forEach((h) => show("hair" + h, S.hair === h.toLowerCase()));
      ["Gown", "Suit", "Street"].forEach((o) => show("out" + o, S.outfit === o.toLowerCase()));
      ["Heels", "Sneakers", "Boots"].forEach((s) => show("shoe" + s, S.shoes === s.toLowerCase()));
      ["Birkin", "Clutch", "Tote"].forEach((b) => show("dBag" + b, S.bag === b.toLowerCase()));
      show("accShades", S.shades); show("accHat", S.hat); show("accNecklace", S.necklace);
      show("accEarrings", S.earrings); show("accBow", S.bow);
      $$(".mkBlush", svg).forEach((e) => (e.style.display = S.blush ? "" : "none"));
      $$(".mkShadow", svg).forEach((e) => (e.style.display = S.shadow ? "" : "none"));
      $$(".mkLash", svg).forEach((e) => (e.style.display = S.lash ? "" : "none"));
      $$(".mkFreckles", svg).forEach((e) => (e.style.display = S.freckles ? "" : "none"));
      stage.style.background = SCENES[S.scene] || SCENES.runway;
      // score
      let sc = 34;
      if (S.lip === "#d6336c" || S.lip === "#b91c1c" || S.lip === "#8e2434") sc += 10;
      if (S.blush) sc += 8; if (S.shadow) sc += 8; if (S.lash) sc += 6;
      if (S.outfit === "gown") sc += 12; else if (S.outfit === "suit") sc += 9;
      if (S.shoes === "heels") sc += 8; else if (S.shoes === "boots") sc += 5;
      if (S.bag === "birkin") sc += 10; else if (S.bag === "clutch") sc += 6;
      if (S.freckles) sc += 3; if (S.scene && S.scene !== "runway") sc += 2;
      ["shades", "hat", "necklace", "earrings", "bow"].forEach((k) => { if (S[k]) sc += 3; });
      sc = Math.min(100, sc);
      const title = sc >= 92 ? "👑 Style Icon" : sc >= 78 ? "✨ Runway ready" : sc >= 58 ? "💅 Stylist to watch" : sc >= 44 ? "🌷 Getting somewhere" : "👖 Closet casual";
      $("#dollTitle").textContent = title;
      $("#dollScore").textContent = "Style " + sc;
      $("#dollMeter").style.width = sc + "%";
      renderBrief();
      try { localStorage.setItem("fitme_doll", JSON.stringify(S)); } catch (e) {}
    }
    const BRIEFS = [
      { t: "📸 Red carpet gala", need: [["outfit", "gown", "Gown"], ["shoes", "heels", "Heels"], ["bag", "birkin", "Birkin"], ["lash", true, "Lashes"]] },
      { t: "💼 Boss brunch", need: [["outfit", "suit", "Suit"], ["bag", "clutch", "Clutch"], ["earrings", true, "Earrings"]] },
      { t: "🌴 Riviera day out", need: [["hat", true, "Sun hat"], ["shades", true, "Shades"], ["bag", "tote", "Tote"]] },
      { t: "🏙️ Street-style star", need: [["outfit", "street", "Streetwear"], ["shoes", "sneakers", "Sneakers"], ["bow", true, "Bow"]] },
      { t: "💎 Diamond dinner", need: [["outfit", "gown", "Gown"], ["necklace", true, "Necklace"], ["earrings", true, "Earrings"], ["shadow", true, "Eyeshadow"]] },
      { t: "☕ Café cutie", need: [["hair", "bob", "Bob"], ["blush", true, "Blush"], ["bag", "clutch", "Clutch"]] },
      { t: "🎀 Sweetheart glam", need: [["bow", true, "Bow"], ["blush", true, "Blush"], ["lash", true, "Lashes"], ["bag", "birkin", "Birkin"]] },
      { t: "🌅 Golden-hour muse", need: [["scene", "sunset", "Sunset scene"], ["hair", "curly", "Curls"], ["freckles", true, "Freckles"]] },
    ];
    function renderBrief() {
      const box = $("#dollBrief"); if (!box) return;
      if (!S.briefDone) S.briefDone = {};
      const idx = BRIEFS[S.brief] ? S.brief : 0;
      const b = BRIEFS[idx];
      const all = b.need.every(([k, v]) => S[k] === v);
      if (all && !S.briefDone[idx]) { S.briefDone[idx] = 1; S.stars = (S.stars || 0) + 1; }
      box.innerHTML = `<b>${b.t}${all ? ' <span class="tag">NAILED IT ✓ ⭐ +1</span>' : ""}</b>` +
        b.need.map(([k, v, l]) => { const ok = S[k] === v; return `<div class="${ok ? "ok" : ""}">${ok ? "✓" : "○"} ${l}</div>`; }).join("");
      const st = $("#dollStars"); if (st) st.textContent = "⭐ " + (S.stars || 0) + " style star" + ((S.stars || 0) === 1 ? "" : "s");
    }
    function renderOpts() {
      $("#dollCats").innerHTML = CATS.map(([k, l]) =>
        `<button type="button" class="chip doll-cat${cat === k ? " on" : ""}" data-cat="${k}">${l}</button>`).join("");
      let h = "";
      if (OPTS[cat]) h += `<div class="chips">${OPTS[cat].map(([v, l]) =>
        `<button type="button" class="chip doll-opt${S[cat] === v ? " on" : ""}" data-k="${cat}" data-v="${v}">${l}</button>`).join("")}</div>`;
      if (TOGGLES[cat]) h += `<div class="chips">${TOGGLES[cat].map(([k, l]) =>
        `<button type="button" class="chip doll-tog${S[k] ? " on" : ""}" data-k="${k}">${l}${S[k] ? " ✓" : ""}</button>`).join("")}</div>`;
      (COLORS[cat] || []).forEach(([key, cols]) => {
        h += `<div class="row doll-swatches"><span class="hint">${key === "lip" ? "Lips" : key === "skin" ? "Tone" : key === "hairColor" ? "Hair colour" : key === "outColor2" ? "Second colour" : "Colour"}</span>` +
          cols.map((c) => `<button type="button" class="sw${S[key] === c ? " on" : ""}" data-k="${key}" data-v="${c}" style="background:${c}" aria-label="${c}"></button>`).join("") + "</div>";
      });
      $("#dollOpts").innerHTML = h || `<p class="hint">Pick a look above.</p>`;
    }
    function rerender() { apply(); renderOpts(); }
    stage.addEventListener("click", (e) => {
      const catBtn = e.target.closest(".doll-cat");
      if (catBtn) { cat = catBtn.dataset.cat; renderOpts(); return; }
      const opt = e.target.closest(".doll-opt,.doll-tog,.sw");
      if (!opt) return;
      if (opt.classList.contains("doll-tog")) S[opt.dataset.k] = !S[opt.dataset.k];
      else S[opt.dataset.k] = opt.dataset.v;
      rerender();
    });
    $("#dollRandom").addEventListener("click", () => {
      S.hair = pick(OPTS.hair)[0]; S.outfit = pick(OPTS.outfit)[0];
      S.shoes = pick(OPTS.shoes)[0]; S.bag = pick(OPTS.bag)[0];
      COLORS.hair[0][1] && (S.hairColor = pick(COLORS.hair[0][1]));
      S.skin = pick(COLORS.skin[0][1]); S.lip = pick(COLORS.makeup[0][1]);
      S.outMain = pick(COLORS.outfit[0][1]); S.outColor2 = pick(COLORS.outfit[1][1]);
      S.shoeColor = pick(COLORS.shoes[0][1]); S.bagColor = pick(COLORS.bag[0][1]);
      S.blush = Math.random() > 0.35; S.shadow = Math.random() > 0.45; S.lash = Math.random() > 0.4;
      S.freckles = Math.random() > 0.6; S.scene = pick(OPTS.scene)[0];
      ["shades", "hat", "necklace", "earrings", "bow"].forEach((k) => (S[k] = Math.random() > 0.55));
      rerender();
    });
    $("#dollSave").addEventListener("click", () => {
      const clone = svg.cloneNode(true);
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "my-essa-look.svg"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
    const briefBtn = $("#dollBriefBtn");
    if (briefBtn) briefBtn.addEventListener("click", () => {
      let n = Math.floor(Math.random() * BRIEFS.length);
      if (n === (S.brief || 0)) n = (n + 1) % BRIEFS.length;
      S.brief = n; rerender();
    });
    rerender();
  }

  /* ============ RICH LIFE ROLEPLAY ============ */
  const richEls = { cash: $("#richCash"), net: $("#richNet"), day: $("#richDay"), followers: $("#richFollowers"), status: $("#richStatus"),
    mood: $("#richMood"), moodTxt: $("#richMoodTxt"), log: $("#richLog"), assets: $("#richAssets") };
  if (richEls.cash) {
    const SHOP = [
      { icon: "👜", name: "Birkin 30 (Togo)", price: 28500, app: 0.012 },
      { icon: "👜", name: "Kelly Retourné", price: 31000, app: 0.014 },
      { icon: "⌚", name: "Rolex Daytona", price: 42000, app: 0.006 },
      { icon: "💎", name: "Diamond necklace", price: 65000, app: 0.008 },
      { icon: "📿", name: "Cartier Love bracelet", price: 18500, app: 0.004 },
      { icon: "👜", name: "Chanel flap bag", price: 11200, app: 0.005 },
      { icon: "👠", name: "Louboutin heels", price: 1350, app: 0 },
      { icon: "🚗", name: "Lamborghini Huracán", price: 245000, app: -0.002 },
      { icon: "🏢", name: "Boutique business", price: 850000, app: 0.003, yield: 2200 },
      { icon: "🏠", name: "Paris penthouse", price: 4800000, app: 0.002, yield: 3500 },
    ];
    const LIFE = [
      { icon: "💅", name: "Spa day + glow-up", price: 900, mood: 18 },
      { icon: "✈️", name: "Private jet hour", price: 9500, mood: 22 },
      { icon: "⛵", name: "Yacht day charter", price: 25000, mood: 32 },
      { icon: "🌍", name: "World tour (first class)", price: 60000, mood: 45 },
      { icon: "🎉", name: "Throw a gala", price: 40000, mood: 38 },
      { icon: "🏝️", name: "Maldives villa week", price: 32000, mood: 35 },
    ];
    const EVENTS = [
      [0.7, "📈 The market loves you: your assets sparkle today."],
      [-0.04, "📉 A slow news day dips the market a little."],
      [0, "📸 Paparazzi snap your outfit — free publicity!"],
      [0, "💌 A stylist begs you to front their campaign."],
      [-0.02, "🗞️ Tabloids feud with your ex… chaos, darling."],
      [0.5, "✨ A magazine names you an icon of the season."],
    ];
    /* Prices are jacked up to cover the tax man + boutique fees, and every sale earns Essa a guaranteed $1 profit. */
    const TAX = 0.12, FEE = 0.03, PROFIT = 1, INCOME_TAX = 0.15;
    const totalOf = (it) => Math.round(it.price * (1 + TAX + FEE)) + PROFIT;
    const sellFor = (a) => Math.max(Math.round(a.value * 0.92), (a.costPaid || a.value) + PROFIT);
    let R = { cash: 2500, day: 1, mood: 50, followers: 120, assets: [], biz: [], bizOffer: null, log: [], titles: [], quests: {}, flags: {} };
    try { const s = JSON.parse(localStorage.getItem("fitme_rich") || "null"); if (s && s.assets) R = Object.assign(R, s); } catch (e) {}
    if (!R.followers) R.followers = 120;
    if (!R.quests) R.quests = {};
    if (!R.flags) R.flags = {};
    if (!Array.isArray(R.biz)) R.biz = [];
    if (R.bizOffer === undefined) R.bizOffer = null;
    if (!R.log.length) R.log = ["🌸 Day 1: you have $2,500 and a dream. Work, collab, invest — then buy the Birkin."];

    const netWorth = () => R.cash + R.assets.reduce((a, x) => a + x.value, 0);
    const titleFor = (n) => n >= 1e8 ? "👑 Billionaire baby" : n >= 1e7 ? "🥂 Old money energy" : n >= 1e6 ? "💎 Rich rich" : n >= 1e5 ? "🛍️ Millionaire in the making" : n >= 1e4 ? "✨ Comfortable cutie" : "🌸 Side-hustle era";
    const clampMood = () => { R.mood = Math.max(0, Math.min(100, Math.round(R.mood))); };
    function addLog(msg) { R.log.unshift(msg); R.log = R.log.slice(0, 9); }
    function save() { try { localStorage.setItem("fitme_rich", JSON.stringify(R)); } catch (e) {} }
    const LOCAL_BIZ = [
      { icon: "🥐", name: "Mia's Corner Bakery", owner: "Mia", price: 8000, profit: 180, upkeep: 60 },
      { icon: "☕", name: "The Daily Grind Café", owner: "Leo", price: 15000, profit: 350, upkeep: 90 },
      { icon: "💅", name: "Tips & Toes Nail Studio", owner: "Anya", price: 12000, profit: 300, upkeep: 70 },
      { icon: "🌸", name: "Petal Pushers Flower Shop", owner: "Rose", price: 10000, profit: 240, upkeep: 55 },
      { icon: "📚", name: "Chapter & Verse Bookshop", owner: "Omar", price: 18000, profit: 400, upkeep: 100 },
      { icon: "🚚", name: "Lucky Dumpling Food Truck", owner: "Jun", price: 22000, profit: 520, upkeep: 110 },
      { icon: "👗", name: "Rewind Vintage Clothing", owner: "Zoe", price: 26000, profit: 600, upkeep: 130 },
      { icon: "🥤", name: "Sunshine Juice Bar", owner: "Kai", price: 9000, profit: 210, upkeep: 65 },
      { icon: "🐾", name: "Pampered Paws Pet Salon", owner: "Freya", price: 14000, profit: 340, upkeep: 80 },
      { icon: "🍦", name: "Scoop Society Ice Cream", owner: "Ben", price: 17000, profit: 390, upkeep: 85 },
    ];
    const levelCost = (b) => Math.round((b.invested || b.price) * 0.45) + 1500;
    function bizDaily(b) {
      const lm = 1 + (b.level - 1) * 0.35;
      const gross = b.profit * lm * (1 + b.branches * 0.6);
      return Math.round(gross * (0.85 + Math.random() * 0.3)) - b.upkeep * (b.branches + 1);
    }
    function renderBiz() {
      const shop = $("#richBizShop"), owned = $("#richBizOwned"), offer = $("#richBizOffer");
      if (!shop) return;
      shop.innerHTML = LOCAL_BIZ.map((b, i) => {
        const mine = R.biz.some((x) => x.tpl === i);
        return `<button type="button" class="rich-item" data-biz="${i}" ${mine ? "disabled" : ""}><span class="rich-ic">${b.icon}</span><span><b>${b.name}</b><small>Owner ${b.owner} · ${fmt$(totalOf({ price: b.price }))} incl. tax · earns ~${fmt$(b.profit)}/day, upkeep ${fmt$(b.upkeep)}/day</small></span></button>`;
      }).join("");
      owned.innerHTML = R.biz.length ? R.biz.map((b) => {
        const lm = 1 + (b.level - 1) * 0.35;
        const perDay = Math.round(b.profit * lm * (1 + b.branches * 0.6));
        return `<div class="rich-asset"><span>${b.icon} <b>${b.name}</b> <small>Lv${b.level}${b.branches ? " · 🏬 ×" + (b.branches + 1) + " locations" : ""} · owner ${b.owner} · earns ~${fmt$(perDay)}/day (upkeep ${fmt$(b.upkeep * (b.branches + 1))}/day) · invested ${fmt$(b.invested)}</small></span><span class="row"><button type="button" class="ghost" data-bhustle="${b.uid}" ${b.hustleDay === R.day ? "disabled" : ""}>📣 Hustle</button><button type="button" class="ghost" data-blevel="${b.uid}">⬆️ Lv up ${fmt$(levelCost(b))}</button><button type="button" class="ghost rich-sell" data-bsell="${b.uid}">Sell</button></span></div>`;
      }).join("") : `<p class="hint">None yet — buy a little local spot above, or open your own below! 🏪</p>`;
      if (offer) {
        const ob = R.bizOffer && R.biz.find((x) => String(x.uid) === String(R.bizOffer.uid));
        offer.innerHTML = ob ? `<div class="biz-offer">💡 <b>${ob.owner}</b> wants to expand <b>${ob.name}</b> — a second location! Invest <b>${fmt$(Math.round((ob.price || ob.invested) * 0.7))}</b> for about <b>+60% profit/day</b>.<div class="row"><button type="button" class="primary w-auto" data-offer="yes">Invest! 🎉</button><button type="button" class="ghost" data-offer="no">Maybe later</button></div></div>` : "";
      }
    }
    function renderShop() {
      $("#richShop").innerHTML = SHOP.map((it, i) =>
        `<button type="button" class="rich-item" data-shop="${i}"><span class="rich-ic">${it.icon}</span><span><b>${it.name}</b><small>${fmt$(it.price)} + tax/fees = <b>${fmt$(totalOf(it))}</b>${it.yield ? " · earns " + fmt$(it.yield) + "/day" : it.app > 0 ? " · appreciates" : ""}</small></span></button>`).join("");
      $("#richLife").innerHTML = LIFE.map((it, i) =>
        `<button type="button" class="rich-item" data-life="${i}"><span class="rich-ic">${it.icon}</span><span><b>${it.name}</b><small>${fmt$(totalOf(it))} incl. tax · mood +${it.mood}</small></span></button>`).join("");
    }
    const QUESTS = [
      { id: "birkin", icon: "👜", name: "Own a Birkin", reward: 2500, done: (r) => r.flags.boughtBirkin || r.assets.some((a) => /Birkin/.test(a.name)) },
      { id: "sell1", icon: "👛", name: "Sell an item at a profit (min. $1!)", reward: 1000, done: (r) => r.flags.soldProfit },
      { id: "day14", icon: "📅", name: "Live 14 days of the rich life", reward: 3000, done: (r) => r.day >= 14 },
      { id: "nw100k", icon: "✨", name: "Reach $100K net worth", reward: 5000, done: (r) => netWorth() >= 1e5 },
      { id: "fans10k", icon: "📈", name: "Reach 10,000 followers", reward: 10000, done: (r) => (r.followers || 0) >= 10000 },
      { id: "nw1m", icon: "💎", name: "Reach $1M net worth", reward: 50000, done: (r) => netWorth() >= 1e6 },
      { id: "penthouse", icon: "🏠", name: "Buy the Paris penthouse", reward: 100000, done: (r) => r.flags.boughtPenthouse || r.assets.some((a) => /penthouse/i.test(a.name)) },
      { id: "local1", icon: "🏪", name: "Own a tiny local business", reward: 1500, done: (r) => (r.biz || []).length >= 1 },
      { id: "local3", icon: "🏙️", name: "Own 3 businesses", reward: 8000, done: (r) => (r.biz || []).length >= 3 },
    ];
    function renderQuests() {
      const box = $("#richQuests"); if (!box) return;
      box.innerHTML = QUESTS.map((q) => {
        const claimed = !!R.quests[q.id]; const ready = !claimed && q.done(R);
        return `<div class="rich-quest ${claimed ? "claimed" : ready ? "done" : ""}"><span>${q.icon} <b>${q.name}</b><small>${claimed ? "Claimed ✓" : ready ? "Ready to claim!" : "Reward " + fmt$(q.reward)}</small></span>` +
          (claimed ? `<span class="tag">✓ done</span>` : ready ? `<button type="button" class="primary w-auto" data-quest="${q.id}">Claim ${fmt$(q.reward)}</button>` : `<span class="hint">${fmt$(q.reward)}</span>`) + `</div>`;
      }).join("");
    }
    function render() {
      clampMood();
      const n = netWorth();
      richEls.cash.textContent = fmt$(R.cash);
      richEls.net.textContent = fmt$(n);
      richEls.day.textContent = R.day;
      if (richEls.followers) richEls.followers.textContent = (R.followers || 0).toLocaleString("en-US");
      richEls.moodTxt.textContent = R.mood;
      richEls.mood.style.width = R.mood + "%";
      const t = titleFor(n);
      if (!R.titles.includes(t)) { R.titles.push(t); addLog("👑 NEW STATUS: " + t + "!"); }
      richEls.status.textContent = t;
      richEls.assets.innerHTML = R.assets.length
        ? R.assets.map((a, i) => `<div class="rich-asset"><span>${a.icon} <b>${a.name}</b> <small>worth ${fmt$(a.value)} · you paid ${fmt$(a.costPaid || a.value)}</small></span><button type="button" class="ghost rich-sell" data-sell="${i}">Sell ${fmt$(sellFor(a))}</button></div>`).join("")
        : `<p class="hint">Nothing yet — go buy that Birkin. 👜</p>`;
      richEls.log.innerHTML = R.log.map((l) => `<p>${l}</p>`).join("");
      renderBiz();
      renderQuests();
      save();
    }
    function spend(price, okMsg) { if (R.cash < price) { addLog("🥺 Not enough cash for that yet — keep hustling!"); render(); return false; } R.cash -= price; addLog(okMsg); return true; }

    $("#richWork").addEventListener("click", () => {
      const gross = R.mood < 20 ? 350 : 650;
      const tax = Math.round(gross * INCOME_TAX); const pay = gross - tax;
      R.cash += pay; R.mood -= 4; R.followers += Math.round(Math.random() * 20);
      addLog(`💼 Shift done: +${fmt$(pay)} (${fmt$(gross)} gross − 15% tax ${fmt$(tax)}). ${R.mood < 20 ? "You are running on fumes… rest soon!" : ""}`); render();
    });
    $("#richCollab").addEventListener("click", () => {
      const tier = netWorth();
      const gross = Math.round(800 + (R.followers || 0) * 0.15 + Math.random() * 2500 + (R.mood > 70 ? 1800 : 0) + Math.min(20000, tier * 0.004));
      const tax = Math.round(gross * INCOME_TAX); const pay = gross - tax;
      const fans = Math.round(60 + Math.random() * 350 + pay / 800);
      R.cash += pay; R.mood += 6; R.followers = (R.followers || 0) + fans;
      addLog(`📸 Brand collab: +${fmt$(pay)} net (${fmt$(gross)} gross − 15% tax ${fmt$(tax)}). +${fans.toLocaleString("en-US")} followers 📈 The girls are watching.`); render();
    });
    $$(".rich-inv").forEach((b) => b.addEventListener("click", () => {
      const amt = +b.dataset.amt;
      if (!spend(amt, "")) return;
      const chg = -0.3 + Math.random() * 0.75;
      const delta = Math.round(amt * chg);
      R.cash += amt + delta;
      addLog(`📈 Invested ${fmt$(amt)} → ${delta >= 0 ? "+" : ""}${fmt$(delta)}. ${delta >= 0 ? "Diamond hands 💎" : "Ouch. The market giveth…"}`); render();
    }));
    $("#richShop").addEventListener("click", (e) => {
      const b = e.target.closest("[data-shop]"); if (!b) return;
      const it = SHOP[+b.dataset.shop];
      const total = totalOf(it);
      if (spend(total, `${it.icon} Bought the ${it.name} for ${fmt$(total)} (${fmt$(it.price)} + ${fmt$(total - it.price)} tax, fees & your $1 profit)! Icon behaviour.`)) {
        R.assets.push({ icon: it.icon, name: it.name, value: it.price, costPaid: total, app: it.app || 0, yield: it.yield || 0 });
        if (/Birkin/.test(it.name)) R.flags.boughtBirkin = true;
        if (/penthouse/i.test(it.name)) R.flags.boughtPenthouse = true;
        const fans = it.price >= 100000 ? 5000 : it.price >= 10000 ? 300 : 25;
        R.followers = (R.followers || 0) + fans;
        if (fans >= 300) addLog(`📈 The flex went viral: +${fans.toLocaleString("en-US")} followers.`);
      }
      render();
    });
    $("#richLife").addEventListener("click", (e) => {
      const b = e.target.closest("[data-life]"); if (!b) return;
      const it = LIFE[+b.dataset.life];
      const total = totalOf(it);
      if (spend(total, `${it.icon} ${it.name}: −${fmt$(total)} incl. tax & fees. Mood up, photos glowing.`)) { R.mood += it.mood; R.followers = (R.followers || 0) + Math.round(it.mood * 4); }
      render();
    });
    richEls.assets.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sell]"); if (!b) return;
      const a = R.assets.splice(+b.dataset.sell, 1)[0];
      const got = sellFor(a);
      const profit = got - (a.costPaid || a.value);
      R.cash += got; R.flags.soldProfit = true;
      addLog(`👛 Sold the ${a.name} for ${fmt$(got)} — that's +${fmt$(profit)} profit, including your $1 margin 💵`);
      render();
    });
    $("#richDayBtn").addEventListener("click", () => {
      R.day += 1;
      let income = 150;
      R.assets.forEach((a) => { income += a.yield || 0; a.value = Math.max(10, a.value * (1 + (a.app || 0) * (0.4 + Math.random()) + (Math.random() - 0.5) * 0.004)); });
      const interest = R.cash > 0 ? Math.round(R.cash * 0.001) : 0;
      const n = netWorth();
      const tierIdx = n >= 1e7 ? 5 : n >= 1e6 ? 4 : n >= 1e5 ? 3 : n >= 1e4 ? 2 : n >= 1000 ? 1 : 0;
      const expenses = Math.round([40, 150, 600, 2500, 12000, 60000][tierIdx] * (0.9 + Math.random() * 0.2));
      let bizNet = 0;
      R.biz.forEach((b) => { bizNet += bizDaily(b); });
      R.cash += income + interest - expenses + bizNet;
      R.mood += (55 - R.mood) * 0.25;
      const ev = pick(EVENTS);
      if (ev[0] !== 0) R.assets.forEach((a) => { a.value *= 1 + ev[0] * 0.1; });
      addLog(`🌅 Day ${R.day}: +${fmt$(income)} salary & assets${interest ? `, +${fmt$(interest)} interest` : ""}, −${fmt$(expenses)} living costs. ${ev[1]}`);
      if (R.biz.length) addLog(`🏪 Your tiny businesses netted ${bizNet >= 0 ? "+" : "−"}${fmt$(Math.abs(bizNet))} today (after upkeep). ${bizNet > 0 ? "Small shops, big energy! 💵" : "Slow day on the high street. 🌧️"}`);
      if (!R.bizOffer && R.biz.length && Math.random() < 0.2) { const b = pick(R.biz); R.bizOffer = { uid: b.uid }; addLog(`💡 ${b.owner} wants to expand ${b.name}! Check the offer under Tiny local businesses.`); }
      if (R.day % 30 === 0) { const bill = Math.round(netWorth() * 0.02); R.cash -= bill; addLog(`🧾 Quarterly tax bill arrived: −${fmt$(bill)} (2% of net worth). The tax man thanks you.`); }
      if (R.cash < 0) addLog(`💳 You're in the red (${fmt$(R.cash)})! Sell something or hustle, darling.`);
      render();
    });
    $("#richReset").addEventListener("click", () => {
      R = { cash: 2500, day: 1, mood: 50, followers: 120, assets: [], biz: [], bizOffer: null, log: ["🌸 A brand-new life begins: $2,500 and a dream."], titles: [], quests: {}, flags: {} };
      render();
    });
    const bizShopEl = $("#richBizShop");
    if (bizShopEl) bizShopEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-biz]"); if (!b || b.disabled) return;
      const t = LOCAL_BIZ[+b.dataset.biz]; if (!t || R.biz.some((x) => x.tpl === +b.dataset.biz)) return;
      const total = totalOf({ price: t.price });
      if (!spend(total)) return;
      R.biz.push({ uid: Date.now() + Math.random(), tpl: +b.dataset.biz, icon: t.icon, name: t.name, owner: t.owner, price: t.price, profit: t.profit, upkeep: t.upkeep, level: 1, branches: 0, invested: total, hustleDay: 0 });
      addLog(`🏪 You bought ${t.name} from ${t.owner} for ${fmt$(total)} (incl. tax, fees & your $1). It earns about ${fmt$(t.profit)}/day before upkeep!`);
      render();
    });
    const bizOwnedEl = $("#richBizOwned");
    if (bizOwnedEl) bizOwnedEl.addEventListener("click", (e) => {
      const lv = e.target.closest("[data-blevel]"), hu = e.target.closest("[data-bhustle]"), se = e.target.closest("[data-bsell]");
      if (!lv && !hu && !se) return;
      const key = lv ? lv.dataset.blevel : hu ? hu.dataset.bhustle : se.dataset.bsell;
      const b = R.biz.find((x) => String(x.uid) === key); if (!b) return;
      if (lv) { const cost = levelCost(b); if (!spend(cost)) return; b.level += 1; b.invested += cost; addLog(`⬆️ ${b.name} levelled up to Lv${b.level}! ${b.owner} is thrilled.`); }
      else if (hu) { if (b.hustleDay === R.day) return; const lm = 1 + (b.level - 1) * 0.35; const pay = Math.max(25, Math.round(b.profit * lm * (1 + b.branches * 0.6) * 0.5)); b.hustleDay = R.day; R.cash += pay; R.mood += 3; R.followers += Math.max(1, Math.round(pay / 50)); addLog(`📣 You promoted ${b.name} all over your feed — +${fmt$(pay)} in sales today!`); }
      else { const got = Math.max(Math.round(b.invested * 0.9), b.invested + 1); R.biz.splice(R.biz.indexOf(b), 1); R.cash += got; addLog(`👛 Sold ${b.name} for ${fmt$(got)} — +${fmt$(got - b.invested)} profit, including your $1. ${b.owner} waves goodbye! 🧁`); }
      render();
    });
    const bizOfferEl = $("#richBizOffer");
    if (bizOfferEl) bizOfferEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-offer]"); if (!b) return;
      const biz = R.biz.find((x) => String(x.uid) === String((R.bizOffer || {}).uid));
      if (b.dataset.offer === "yes" && biz) { const cost = Math.round((biz.price || biz.invested) * 0.7); if (spend(cost)) { biz.branches += 1; biz.invested += cost; addLog(`🎉 Second location opened for ${biz.name}! ${biz.owner} is expanding — profit up about +60%.`); } }
      else if (b.dataset.offer === "no") addLog(`💡 You passed on the expansion for now. Maybe next time!`);
      R.bizOffer = null; render();
    });
    const bizAddBtn = $("#richBizAdd");
    if (bizAddBtn) bizAddBtn.addEventListener("click", () => {
      const nameInput = $("#bizName"), iconSel = $("#bizIcon"), cashSel = $("#bizCash");
      let nm = (((nameInput && nameInput.value) || "").trim().replace(/<[^>]*>/g, "")).slice(0, 28);
      if (!nm) nm = "Essa's Little Gem";
      const inv = +(cashSel ? cashSel.value : 15000);
      const total = totalOf({ price: inv });
      if (!spend(total)) return;
      R.biz.push({ uid: Date.now() + Math.random(), tpl: -1, icon: (iconSel && iconSel.value) || "🧁", name: nm, owner: "You 💖", price: inv, profit: Math.round(inv * 0.02), upkeep: Math.round(inv * 0.004), level: 1, branches: 0, invested: total, hustleDay: 0 });
      addLog(`🏪 Your new business ${nm} is OPEN! Investment ${fmt$(total)} incl. tax, fees & your $1.`);
      if (nameInput) nameInput.value = "";
      render();
    });
    const questBox = $("#richQuests");
    if (questBox) questBox.addEventListener("click", (e) => {
      const b = e.target.closest("[data-quest]"); if (!b) return;
      const q = QUESTS.find((x) => x.id === b.dataset.quest); if (!q || R.quests[q.id] || !q.done(R)) return;
      R.quests[q.id] = 1; R.cash += q.reward;
      addLog(`🎯 Goal smashed: ${q.name} — claimed ${fmt$(q.reward)}!`); render();
    });
    renderShop(); render();
  }
})();
