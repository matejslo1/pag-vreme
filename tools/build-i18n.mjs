// Ustvari jezikovne različice portala iz slovenskega index.html.
//   node tools/build-i18n.mjs          → zapiše xx/index.html, lang/xx.js, sitemap.xml, robots.txt
//   node tools/build-i18n.mjs --check  → samo preveri, ali manjka kakšen prevod (izhod 1 ob napaki)
// Brez odvisnosti; potreben je Node 18+.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { LANGS, rows, editorial } from "./translations.mjs";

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

// Isti slovenski dokument je predloga in objavljena stran. Izpeljane bloke
// odstranimo pred prevajanjem, da ponovni zagon ne podvaja besedil ali oznak.
const src = readFileSync(join(ROOT, "index.html"), "utf8")
  .replace(/<!--av:(head|body)-->[\s\S]*?<!--\/av:\1-->/g, "<!--av:$1--><!--/av:$1-->");
const all = ["sl", ...LANGS];
const templates = {sl:src, ...Object.fromEntries(LANGS.map(l => [l, page(l,src)]))};
const catalog = runInNewContext(readFileSync(join(ROOT,"places.js"),"utf8").split("const scopeIds")[0]+";catalog");
const sea = JSON.parse(readFileSync(join(ROOT,"tools/sea-2024.json")));
const cities = Object.keys(sea);
const first = {
  sl:"mandre pag novalja portoroz piran porec rovinj pula", hr:"pag novalja mandre zadar split krk",
  de:"porec rovinj pula krk rab losinj pag zadar", hu:"pula rovinj porec krk rab pag zadar",
  it:"rovinj porec pula losinj krk rab zadar split", sv:"split dubrovnik hvar zadar",
  en:"dubrovnik split hvar zadar pag rovinj"
};
const slug = id => id==="losinj" ? "mali-losinj" : id;
const dir = (l,id) => (l==="sl"?"":l+"/") + (id?slug(id)+"/":"");
const link = (l,id) => BASE+dir(l,id);
const refs = [
  ["Hrvatska enciklopedija · Bura","https://www.enciklopedija.hr/clanak/bura"],
  ["Hrvatska enciklopedija · Jugo","https://www.enciklopedija.hr/clanak/jugo"],
  ["ECMWF","https://www.ecmwf.int/en/forecasts/documentation-and-support/medium-range-forecasts"],
  ["Open-Meteo Marine","https://open-meteo.com/en/docs/marine-weather-api"],
  ["Open-Meteo","https://open-meteo.com/"],["DHMZ","https://meteo.hr/prognoze.php?param=jadran&section=prognoze_specp"],
  ["NOAA","https://forecast.weather.gov/glossary.php?word=wave+height"],
  ["ARSO","https://meteo.arso.gov.si/"]
];
const anchor=([label,url])=>`<a href="${encAttr(url)}">${encText(label)}</a>`;
const output = new Map(), sitemap = [];
const marker = (name,value)=>`<!--av:${name}-->\n${value}\n  <!--/av:${name}-->`;
function render(l,id) {
  const idx=all.indexOf(l), key=id||"mandre", p=catalog[key], data=sea[key];
  const tr=(k,...args)=>editorial[k][idx].replace(/\{(\d)\}/g,(_,n)=>args[n]);
  const translateKey=k=>l==="sl"?k:dict[l].get(k)||k;
  const root="../".repeat(Number(!!id)+Number(l!=="sl"));
  const home=id?"../":"./", url=link(l,id), langHome=link(l);
  const title=id?tr("title",p.name):tr("homeTitle"), desc=id?tr("desc",p.name):tr("homeDesc");
  if(title.length>60||desc.length<140||desc.length>160)problems.push(`${url} naslov/opis ${title.length}/${desc.length}`);
  const alts=[...all,"x-default"].map(lang=>`rel="alternate" hreflang="${lang}" href="${link(lang==="x-default"?"sl":lang,id)}"`);
  sitemap.push(`  <url>\n    <loc>${url}</loc>\n${alts.map(a=>`    <xhtml:link ${a}/>`).join("\n")}\n  </url>`);
  const num=(v,n=1)=>v.toLocaleString(l,{minimumFractionDigits:n,maximumFractionDigits:n});
  const temp=i=>num(data.months[i])+" °C";
  const faqs=refs.map((ref,i)=>({
    "@type":"Question",name:tr("q"+(i+1)),
    acceptedAnswer:{"@type":"Answer",text:tr("a"+(i+1),p.name,temp(5),temp(7),temp(8))}
  }));
  const publisher={"@id":BASE+"#publisher"}, site={"@id":langHome+"#website"};
  const crumbNames=[["Adria Vreme",langHome],...(id?[[p.name,url]]:[[tr("guide"),url+"#guide"]])];
  const graph=[
    {"@type":"Organization",...publisher,name:"Adria Vreme",url:BASE},
    {"@type":"WebSite",...site,name:"Adria Vreme",url:langHome,inLanguage:l,publisher},
    {"@type":"WebApplication","@id":url+"#app",name:"Adria Vreme",url,inLanguage:l,
      applicationCategory:"Weather",operatingSystem:"Web",description:desc,isPartOf:site,publisher,
      ...(id?{about:{"@type":"Place",name:p.name,geo:{"@type":"GeoCoordinates",latitude:p.lat,longitude:p.lon}}}:{})},
    {"@type":"BreadcrumbList",itemListElement:crumbNames.map(([name,item],i)=>({"@type":"ListItem",position:i+1,name,item}))},
    {"@type":"FAQPage","@id":url+"#faq",inLanguage:l,isPartOf:site,mainEntity:faqs}
  ];
  const head=`  <title>${encText(title)}</title>
  <meta name="description" content="${encAttr(desc)}">
  <link rel="canonical" href="${url}">
  ${alts.map(a=>`<link ${a}>`).join("\n  ")}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Adria Vreme">
  <meta property="og:locale" content="${OG_LOCALE[l]}">
  <meta property="og:title" content="${encAttr(title)}">
  <meta property="og:description" content="${encAttr(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${BASE}icons/og-${l}.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${encAttr(tr("ogAlt"))}">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify({"@context":"https://schema.org","@graph":graph}).replaceAll("<","\\u003c")}</script>`;
  const ordered=[...new Set([...first[l].split(" "),...cities])];
  const links=ordered.map(k=>`<a data-city="${k}" href="${home}${slug(k)}/"${id===k?' aria-current="page"':""}>${catalog[k].name}</a>`).join("\n        ");
  const query=new URLSearchParams({latitude:p.sea[0],longitude:p.sea[1],hourly:"sea_surface_temperature",
    start_date:"2024-01-01",end_date:"2024-12-31",timezone:"Europe/Zagreb",cell_selection:"sea"});
  const months=data.months.map((v,i)=>{
    const date=new Date(Date.UTC(2024,i,1));
    const month=style=>date.toLocaleDateString(l,{month:style,timeZone:"UTC"});
    return `<li style="--level:${(v/32*100).toFixed(2)}%"><span title="${month("long")}">${month("short")}</span><b>${num(v)}°</b></li>`;
  }).join("\n            ");
  const body=`    <section class="coast-guide" id="guide">
      <div class="panel coast-story">
        <div class="guide-crumb">${anchor(["Adria Vreme",home])} › ${id?p.name:tr("guide")}</div>
        <h2>${id?p.name+" · ":""}${tr("guide")}</h2>
        ${id?`<p class="local-note">${encText(tr(id))}</p>`:""}<p>${encText(tr("intro"))}</p>
        <h3>${tr("monthly")} · 2024</h3>
        <p>${tr("method",id?p.name:tr("example"))} · ${data.grid.map(x=>num(x,4)+"°").join(" / ")} · ${num(data.n,0)} h</p>
        <ol class="sea-year" aria-label="${tr("monthly")} · °C">
            ${months}
        </ol>
        ${["piran","portoroz"].includes(key)?`<p>${tr("shared")}</p>`:""}
        <p class="credits">${tr("source")} · ${anchor(["Open-Meteo Marine","https://marine-api.open-meteo.com/v1/marine?"+query])} · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Météo-France / EU Copernicus Marine Service <a href="https://doi.org/10.48670/moi-00017">10.48670/moi-00017</a> · <a href="https://doi.org/10.48670/moi-00016">10.48670/moi-00016</a></p>
      </div>
      <div class="panel coast-faq" id="faq">
        <h2>${tr("questions")}</h2>
        ${faqs.map((q,i)=>`<details><summary>${encText(q.name)}</summary><p>${encText(q.acceptedAnswer.text)}</p><small>${anchor(refs[i])}${[0,1,7].includes(i)?" · "+anchor(refs[5]):""}</small></details>`).join("\n        ")}
      </div>
      <nav class="panel coast-links" aria-label="${tr("ports")}"><h2>${tr("ports")}</h2>
        ${links}
      </nav>
    </section>`;
  // Samo izvorna domača stran izbira jezik ob prvem obisku.
  let html=l==="sl"&&!id?templates[l]:templates[l].replace(/\s*<script id="lang-redirect">[\s\S]*?<\/script>/,"");
  if(id){
    html=html.replace(/<html [^>]+>/,`<html lang="${l}" data-root="${root}" data-place="${id}">`)
      .replace(/ (src|href)="(?!#|https?:|data:|mailto:|tel:|\/)([^"]+)"/g,(_,a,path)=>` ${a}="${path==="./"?"../":"../"+path}"`)
      .replace(/href="[^"]+" hreflang="(\w+)"/g,(_,lang)=>`href="${root}${dir(lang,id)}" hreflang="${lang}"`)
      .replace(/(class="title-suffix">)[^<]*/,"$1"+tr("suffix"));
    for(const [field,value] of Object.entries({"location-title":p.name,"crumb-place":p.name,
      "crumb-region":translateKey(p.region),"crumb-country":translateKey(p.country==="SI"?"Slovenija":"Hrvaška"),
      "sea-location":translateKey("Morska točka ob kraju {0}").replace("{0}",p.name)})){
      html=html.replace(new RegExp(`(id="${field}">)[^<]*`),"$1"+encText(value));
    }
  }
  return html.replace("<!--av:head--><!--/av:head-->",()=>marker("head",head))
    .replace("<!--av:body--><!--/av:body-->",()=>marker("body",body.replace(/ +$/gm,"")));
}
for(const l of all){
  if(l!=="sl")output.set(`lang/${l}.js`,langFile(l));
  for(const id of [null,...cities])output.set(dir(l,id)+"index.html",render(l,id));
}
output.set("sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemap.join("\n")}
</urlset>
`);
const agents=["*","GPTBot","OAI-SearchBot","ClaudeBot","PerplexityBot","Google-Extended","Bingbot"];
output.set("robots.txt",agents.map(a=>`User-agent: ${a}\nAllow: /\n`).join("\n")+`\nSitemap: ${BASE}sitemap.xml\n`);
output.set("llms.txt",`# Adria Vreme

> Independent weather and sailing portal for Slovenia, Croatia and the Adriatic. Forecasts are model estimates, not official warnings or navigation instructions. Live values require JavaScript. Check the update time, including on offline copies.

## Languages and coastal guides
${all.map(l=>`- [${NAMES[l]}](${link(l)}) — ${editorial.homeTitle[all.indexOf(l)]}`).join("\n")}
- [All language and town URLs](${BASE}sitemap.xml)
${cities.map(k=>`- [${catalog[k].name}](${link("en",k)})`).join("\n")}

## Sources and terms
- [Open-Meteo](https://open-meteo.com/en/terms) provides forecasts, air quality and geocoding. Weather data are attributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). API usage conditions apply separately.
- [Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api) and Météo-France. Monthly sea surface temperature means calculated by Adria Vreme from 8,784 hourly values per location in 2024, Europe/Zagreb. Generated using E.U. Copernicus Marine Service Information [1](https://doi.org/10.48670/moi-00017), [2](https://doi.org/10.48670/moi-00016). One historical year, not climate normals, beach observations or current conditions.
- [RainViewer](https://www.rainviewer.com/api.html) radar and [NASA GIBS](https://www.earthdata.nasa.gov/eosdis/science-system-description/eosdis-components/gibs) imagery are subject to their own provider terms.
- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) supply map data under ODbL. [Tile policy](https://operations.osmfoundation.org/policies/tiles/).
${refs.filter((_,i)=>![3,4].includes(i)).map(([name,url])=>`- [${name}](${url})`).join("\n")}
- For official forecasts and warnings consult DHMZ in Croatia and ARSO in Slovenia.
`);
if(problems.length){console.error(problems.join("\n"));process.exit(1)}
for(const [file,text] of output){
  const path=join(ROOT,file);
  if(CHECK){
    if(!existsSync(path)||readFileSync(path,"utf8")!==text)problems.push("Obnovi z generatorjem: "+file);
  }else{
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,text);
  }
}
if(problems.length){console.error(problems.join("\n"));process.exit(1)}
console.log(`${CHECK?"V redu":"Zapisano"}: ${rows.length} prevodov, ${jsKeys.size} JS ključev, ${all.length} jezikov, ${sitemap.length} strani.`);
