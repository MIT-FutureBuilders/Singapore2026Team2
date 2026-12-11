const qs = [
  "ribbed tank top product photo white background",
  "ribbed tank top product photo",
  "tank top product photography",
  "ribbed tank top",
  "burgundy knit sweater product photo",
  "full body person wearing sweater",
  "sweater product photo",
];
for (const q of qs) {
  try {
    const r = await fetch("https://api.openverse.org/v1/images/?q=" + encodeURIComponent(q) + "&page_size=5&filter_dead=false&license_type=all");
    const j = await r.json();
    console.log("==", q, "count:", j.result_count);
    (j.results || []).slice(0, 3).forEach((x) => console.log("  ", x.title, "|", x.width + "x" + x.height));
  } catch (e) { console.log("==", q, "ERR", String(e).slice(0, 120)); }
}
