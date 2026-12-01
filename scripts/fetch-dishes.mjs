// Downloads openly licensed dish photos from Wikimedia Commons into public/dishes (+ CREDITS.md).
import fs from "node:fs";
import sharp from "sharp";
const UA = { "User-Agent": "RestoFlow-dev/1.0 (restaurant app; local development)" };
const DISHES = {
  "assiette-de-patisseries": ["Moroccan pastries", "Moroccan cookies", "Gazelle horns"],
  "briouates-au-fromage": ["Briouat", "Briouats"],
  "brochettes-de-boeuf": ["Beef skewers", "Beef kebab grilled"],
  "cafe-noir": ["Black coffee cup", "Cup of coffee espresso"],
  "couscous-aux-legumes": ["Vegetable couscous", "Couscous vegetables"],
  "couscous-royal": ["Couscous royal", "Moroccan couscous"],
  "eau-minerale": ["Glass of water", "Drinking water glass", "Plastic water bottle"],
  "harira": ["Harira soup", "Harira"],
  "jus-d-orange": ["Orange juice glass", "Fresh orange juice"],
  "kefta-grillee": ["Kefta grilled", "Kofta kebab"],
  "limonade-menthe": ["Mint lemonade", "Lemonade glass mint"],
  "merguez-maison": ["Merguez", "Merguez grilled"],
  "pastilla-au-lait": ["Moroccan pastilla dessert", "Moroccan dessert almonds", "Moroccan sweets"],
  "pastilla-au-poulet": ["Chicken pastilla", "Pastilla", "Bastilla"],
  "poulet-roti": ["Roast chicken", "Roasted chicken"],
  "salade-d-oranges": ["Orange salad", "Sliced oranges plate", "Orange slices cinnamon"],
  "salade-marocaine": ["Moroccan salad", "Tomato cucumber salad"],
  "tajine-d-agneau": ["Lamb tagine prunes", "Lamb tajine", "Tagine lamb"],
  "tajine-de-poulet": ["Chicken tagine olives", "Chicken tajine", "Tagine"],
  "the-a-la-menthe": ["Moroccan mint tea", "Mint tea"],
  "zaalouk": ["Zaalouk", "Eggplant tomato salad"],
};
const strip = (h) => (h ?? "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
let credits = "# Dish photo credits (Wikimedia Commons)\n\nCheck each licence before commercial use / redistribution.\n\n";
const ONLY = process.argv.slice(2);
const NL = String.fromCharCode(10);
const old = fs.existsSync("public/dishes/CREDITS.md") ? fs.readFileSync("public/dishes/CREDITS.md", "utf8").split(NL).filter((l) => l.startsWith("- **")) : [];
credits += old.filter((l) => !ONLY.some((o) => l.startsWith(`- **${o}.jpg`))).join(NL) + NL;
for (const [slug, queries] of Object.entries(DISHES).filter(([k]) => !ONLY.length || ONLY.includes(k))) {
  let done = false;
  for (const q of queries) {
    const u = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", format: "json", generator: "search", gsrsearch: `filetype:bitmap ${q}`, gsrnamespace: "6", gsrlimit: "12", prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "1000" });
    let j; for (let a = 0; a < 6; a++) { const rr = await fetch(u, { headers: UA }); const tx = await rr.text(); try { j = JSON.parse(tx); break; } catch { await new Promise((r) => setTimeout(r, 6000)); } } if (!j) continue;
    const pages = Object.values(j.query?.pages ?? {}).sort((a, b) => a.index - b.index);
    for (const p of pages) {
      const ii = p.imageinfo?.[0];
      if (!ii || ii.mime !== "image/jpeg" || ii.width < 900 || ii.height < 600) continue;
      const lic = ii.extmetadata?.LicenseShortName?.value ?? "";
      if (!/^(CC|Public|PD)/i.test(lic)) continue;
      try {
        const r = await fetch(ii.thumburl, { headers: UA });
        if (!r.ok) continue;
        await sharp(Buffer.from(await r.arrayBuffer())).resize(720, 540, { fit: "cover", position: "attention" }).jpeg({ quality: 78, mozjpeg: true }).toFile(`public/dishes/${slug}.jpg`);
        credits += `- **${slug}.jpg** — ${p.title.replace("File:", "")} · ${strip(ii.extmetadata?.Artist?.value)} · ${lic} · ${ii.descriptionurl}\n`;
        console.log("OK ", slug, "<-", p.title.slice(0, 60), lic);
        done = true; break;
      } catch { /* try next */ }
    }
    if (done) break;
    await new Promise((r) => setTimeout(r, 2500));
  }
  if (!done) console.log("MISS", slug);
}
fs.writeFileSync("public/dishes/CREDITS.md", credits);
