// Ustvari jezikovne različice portala iz slovenskega index.html.
//   node tools/build-i18n.mjs          → zapiše xx/index.html, lang/xx.js, sitemap.xml, robots.txt
//   node tools/build-i18n.mjs --check  → samo preveri, ali manjka kakšen prevod (izhod 1 ob napaki)
// Brez odvisnosti; potreben je Node 18+.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LANGS, rows } from "./translations.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://matejslo1.github.io/pag-vreme/";
const NAMES = { sl: "Slovenščina", hr: "Hrvatski", de: "Deutsch", it: "Italiano", sv: "Svenska", hu: "Magyar", en: "English" };
const OG_LOCALE = { sl: "sl_SI", hr: "hr_HR", de: "de_DE", it: "it_IT", sv: "sv_SE", hu: "hu_HU", en: "en_GB" };
const CHECK = process.argv.includes("--check");

const problems = [];
const dict = Object.fromEntries(LANGS.map(l => [l, new Map()]));
for (const row of rows) {
  if (row.length !== LANGS.length + 1) { problems.push(`Vrstica nima ${LANGS.length + 1} stolpcev: ${row[0]}`); continue; }
  const holes = s => (s.match(/\{\d\}/g) || []).sort().join();
  LANGS.forEach((l, i) => {
    const v = row[i + 1];
    if (holes(v) !== holes(row[0])) problems.push(`${l}: mesta {n} se ne ujemajo: ${row[0]}`);
    dict[l].set(row[0], v);
  });
}

// Ključi, ki jih JS kliče s t("…")
const jsKeys = new Set();
for (const f of ["app.js", "upgrade.js", "adria.js", "places.js"]) {
  const src = readFileSync(join(ROOT, f), "utf8");
  for (const m of src.matchAll(/(?<![\w$.])t\("((?:[^"\\]|\\.)*)"/g)) jsKeys.add(JSON.parse(`"${m[1]}"`));
  // Tudi ključi, ki jih JS poda posredno (ternarni izrazi, polja, smer|…)
  for (const m of src.matchAll(/"((?:[^"\\\n]|\\.)+)"/g)) { const k = JSON.parse(`"${m[1]}"`); if (dict.hr.has(k)) jsKeys.add(k); }
}
// Ključi, ki jih JS prevaja posredno (imena regij v places.js)
for (const k of ["Otoki", "Obala", "Marine", "Celina", "Slovenska obala", "Iskanje", "Slovenija", "Hrvaška"]) jsKeys.add(k);
for (const k of jsKeys) if (!dict.hr.has(k)) problems.push(`JS ključ brez prevoda: ${k}`);

const decode = s => s.replace(/&nbsp;/g, "\u00a0").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const encText = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const encAttr = s => encText(s).replace(/"/g, "&quot;");
// Besedila, ki ostanejo enaka v vseh jezikih (imena, kratice, števila)
const KEEP = /^(?:[\d\s.,:·–—%°+/-]*|adria|vreme|SL|HR|DE|IT|SV|HU|EN|km\/h|m\/s|kn|Bft|hPa|mm|cm|m|s|h|UV|EU|AQI|ECMWF|GFS|ICON|ARSO|DHMZ|HAK|HAK\.hr|Open-Meteo|RainViewer|OpenStreetMap|Leaflet|NASA GIBS.*|Jadrolinija|Radar|Model|ECMWF · GFS · ICON|Tramontana|Levant|Jugo|Maestral|Oštro|Pulenat|Bled|Dubrovnik|Mandre|Pag|Adria Vreme|Slovenščina|Hrvatski|Deutsch|Italiano|Svenska|Magyar|English|[☀◐☂⌖▶Ⅱ↻★☆🌐✕×›‹←→↑↓↗↝]|Jezik · Language|—|–|·)$/u;

function translate(lang, html) {
  const d = dict[lang];
  const missing = new Set();
  const tr = raw => {
    const key = decode(raw).trim().replace(/\s+/g, " ");
    if (!key || KEEP.test(key) || !/\p{L}{2}/u.test(key) || /^\d+ ?(h|°C)$/.test(key)) return null;
    if (d.has(key)) return d.get(key);
    missing.add(key);
    return null;
  };
  // Skripte in slogi ostanejo nedotaknjeni
  const parts = html.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->)/);
  const out = parts.map((part, i) => {
    if (i % 2) return part;
    part = part.replace(/>([^<]+)</g, (all, text) => {
      const v = tr(text);
      if (v == null) return all;
      const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
      return ">" + lead + encText(v) + trail + "<";
    });
    part = part.replace(/\s(placeholder|aria-label|title|alt|label|content)="([^"]*)"/g, (all, attr, val) => {
      if (attr === "content" && !/[a-zčšž]{3}/i.test(val)) return all;
      if (attr === "content" && /^(https?:|width=|#|summary|website)/.test(val)) return all;
      const v = tr(val);
      return v == null ? all : ` ${attr}="${encAttr(v)}"`;
    });
    return part;
  }).join("");
  return { out, missing };
}

function page(lang, src) {
  let h = src;
  const sub = (re, to) => {
    const before = h;
    h = h.replace(re, to);
    if (h === before) problems.push(`${lang}: zamenjava ni uspela: ${re}`);
  };
  sub(/<html lang="sl">/, `<html lang="${lang}" data-root="../">`);
  sub(/\s*<script id="lang-redirect">[\s\S]*?<\/script>/, "");
  sub(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${BASE}${lang}/">`);
  sub(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${BASE}${lang}/">`);
  sub(/<meta property="og:locale" content="sl_SI">/, `<meta property="og:locale" content="${OG_LOCALE[lang]}">`);
  // Jezikovni meni
  sub(/<span class="lang-code">SL<\/span>/, `<span class="lang-code">${lang.toUpperCase()}</span>`);
  sub(/ aria-current="true"><b>SL<\/b>/, "><b>SL</b>");
  sub(new RegExp(`(hreflang="${lang}" lang="${lang}")>`), '$1 aria-current="true">');
  // Povezava na logotip ostane v istem jeziku; ostale relativne poti gredo en nivo višje
  sub(/<a class="brand" href="\.\/"/, '<a class="brand" href="@@SELF@@"');
  h = h.replace(/\s(href|src)="(?!#|https?:|data:|mailto:|tel:|\/|@@)([^"]*)"/g, (all, attr, url) =>
    ` ${attr}="${url === "./" ? "../" : "../" + url}"`);
  h = h.replace('href="@@SELF@@"', 'href="./"');
  const v = (h.match(/i18n\.js\?v=([\d.]+)/) || [])[1] || "1";
  sub(/(\s*)<script defer src="\.\.\/i18n\.js/, `$1<script defer src="../lang/${lang}.js?v=${v}"></script>$1<script defer src="../i18n.js`);
  const { out, missing } = translate(lang, h);
  for (const m of missing) problems.push(`${lang}: HTML brez prevoda: ${m}`);
  return out;
}

function langFile(lang) {
  const obj = {};
  for (const k of jsKeys) if (dict[lang].has(k)) obj[k] = dict[lang].get(k);
  return `// Ustvarjeno s tools/build-i18n.mjs, ne urejaj ročno.\nwindow.I18N_DICT=${JSON.stringify(obj)};\n`;
}

const src = readFileSync(join(ROOT, "index.html"), "utf8");
const pages = Object.fromEntries(LANGS.map(l => [l, page(l, src)]));
const langs = Object.fromEntries(LANGS.map(l => [l, langFile(l)]));

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} težav.`);
  process.exit(1);
}
if (CHECK) { console.log(`V redu: ${rows.length} prevodov, ${jsKeys.size} JS ključev, ${LANGS.length} jezikov.`); process.exit(0); }

mkdirSync(join(ROOT, "lang"), { recursive: true });
for (const l of LANGS) {
  mkdirSync(join(ROOT, l), { recursive: true });
  writeFileSync(join(ROOT, l, "index.html"), pages[l]);
  writeFileSync(join(ROOT, "lang", `${l}.js`), langs[l]);
}
const all = ["sl", ...LANGS];
const loc = l => BASE + (l === "sl" ? "" : l + "/");
const alts = all.map(l => `    <xhtml:link rel="alternate" hreflang="${l}" href="${loc(l)}"/>`).join("\n") +
  `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE}"/>`;
writeFileSync(join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  all.map(l => `  <url>\n    <loc>${loc(l)}</loc>\n${alts}\n  </url>`).join("\n") + "\n</urlset>\n");
writeFileSync(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
console.log(`Zapisano: ${LANGS.map(l => l + "/index.html").join(", ")}, lang/*.js, sitemap.xml, robots.txt`);
