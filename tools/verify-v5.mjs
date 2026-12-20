// Neodvisno preberi ustvarjene strani in povezave. Brez omrežnih zahtev.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LANGS } from "./translations.mjs";
const root=new URL("../",import.meta.url), read=f=>readFileSync(new URL(f,root),"utf8");
const base="https://matejslo1.github.io/pag-vreme/", locales=["sl",...LANGS];
const xml=read("sitemap.xml"), blocks=Array.from(xml.matchAll(/<url>([\s\S]*?)<\/url>/g),m=>m[1]);
const urls=new Set(blocks.map(b=>b.match(/<loc>(.*?)<\/loc>/)[1]));
const version=read("sw.js").match(/const V="([\d.]+)"/)[1];
const sea=JSON.parse(read("tools/sea-2024.json"));
assert.equal(urls.size,112);assert.equal(blocks.length,urls.size);
const H=new Set(),T=new Set(),D=new Set(),notes=new Set();
for(const block of blocks){
  const url=block.match(/<loc>(.*?)<\/loc>/)[1];
  assert.ok(url.startsWith(base));
  const path=url.slice(base.length), html=read(path+"index.html");
  const lang=html.match(/<html lang="(\w+)"/)[1], id=html.match(/data-place="([^"]+)"/)?.[1];
  const slug=path.slice(lang==="sl"?0:3);
  assert.ok(locales.includes(lang));
  assert.equal(slug,id?(id==="losinj"?"mali-losinj":id)+"/":"");
  assert.equal(html.match(/<link rel="canonical"/g).length,1);
  assert.ok(html.includes(`rel="canonical" href="${url}"`));
  assert.equal(html.match(/<link rel="alternate"/g).length,8);
  assert.equal(block.match(/<xhtml:link /g).length,8);
  for(const l of [...locales,"x-default"]){
    const target=base+(l==="sl"||l==="x-default"?"":l+"/")+slug;
    const match=`hreflang="${l}" href="${target}"`;
    assert.ok(urls.has(target)&&block.includes(match)&&html.includes(match),url);
    if(l!=="x-default"){
      const href=html.match(new RegExp(`<a href="([^"]+)" hreflang="${l}"`))[1];
      assert.equal(new URL(href,url).href,target);
    }
  }
  for(const [,attr] of html.matchAll(/ (?:href|src)="([^"]+)"/g)){
    if(/^(?:https?:|#|mailto:|data:|tel:)/.test(attr))continue;
    const asset=new URL(attr,url);
    assert.ok(asset.href.startsWith(base),asset.href);
    const file=asset.pathname.slice(new URL(base).pathname.length);
    assert.ok(existsSync(fileURLToPath(new URL(file+(file.endsWith("/")?"index.html":""),root))),file);
    if(asset.searchParams.has("v"))assert.equal(asset.searchParams.get("v"),version);
  }
  const ld=Array.from(html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/g));
  assert.equal(ld.length,1);
  const doc=JSON.parse(ld[0][1]), graph=doc["@graph"];
  assert.equal(doc["@context"],"https://schema.org");
  for(const type of ["WebApplication","WebSite","FAQPage","Organization","BreadcrumbList"]){
    assert.equal(graph.filter(v=>v["@type"]===type).length,1);
  }
  const app=graph.find(v=>v["@type"]==="WebApplication");
  assert.equal(app.inLanguage,lang);assert.equal(app.url,url);
  if(id){
    assert.equal(app.about["@type"],"Place");assert.equal(sea[id].n,8784);
    assert.equal(sea[id].months.length,12);
    notes.add(html.match(/class="local-note">([^<]+)</)[1]);
  }
  assert.equal(html.match(/<h1>/g).length,1);
  H.add(html.match(/<h1>(.*)<\/h1>/)[1].replace(/<[^>]+>/g,""));
  const title=html.match(/<title>(.+?)<\/title>/)[1], desc=html.match(/name="description" content="(.+?)"/)[1];
  T.add(title);D.add(desc);assert.ok(title.length<=60&&desc.length>=140&&desc.length<=160);
  assert.ok(html.includes(`og:image" content="${base}icons/og-${lang}.jpg`));
  assert.equal(html.match(/<li style="--level:/g).length,12);
  assert.equal(html.match(/<a data-city=/g).length,15);
  const faqs=graph.find(v=>v["@type"]==="FAQPage").mainEntity;
  assert.equal(faqs.length,8);
  for(const [i,q] of faqs.entries()){
    const a=q.acceptedAnswer.text;
    assert.ok(html.includes(`<summary>${q.name}</summary><p>${a}</p>`),url);
    const words=a.split(/\s+/).length;
    if(i<4)assert.ok(words>=40&&words<=80,url);
  }
  assert.ok(!/\{\d\}/.test(html),url);
}
assert.equal(notes.size,105);
for(const set of [H,T,D])assert.equal(set.size,112);
console.log("V redu · 112 strani, 105 lokalnih uvodov, 896 odgovorov, JSON-LD, jezikovne povezave, sredstva in različica "+version);
