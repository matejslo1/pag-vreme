"use strict";
const V="5.0";
const CACHE="adria-shell-v"+V;
const SHELL=["./","./index.html","./i18n.js?v="+V,"./style.css?v="+V,"./upgrade.css?v="+V,"./adria.css?v="+V,"./places.js?v="+V,"./app.js?v="+V,"./weather-fx.js?v="+V,"./upgrade.js?v="+V,"./adria.js?v="+V,"./vendor/leaflet/leaflet.css","./vendor/leaflet/leaflet.js","./favicon.ico","./icons/icon-192.png","./icons/icon-512.png","./manifest.webmanifest","./vendor/fonts/bricolage-grotesque-latin-600.woff2","./vendor/fonts/bricolage-grotesque-latin-700.woff2","./vendor/fonts/bricolage-grotesque-latin-ext-600.woff2","./vendor/fonts/bricolage-grotesque-latin-ext-700.woff2"];
const LANGS=["hr","de","it","sv","hu","en"];
const scoped=p=>new URL(p,self.registration.scope).href;
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("adria-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Jezikovna stran za dani naslov: /pag-vreme/de/... → "de/"
function langDir(u){const rest=u.pathname.slice(new URL(self.registration.scope).pathname.length);const l=rest.split("/")[0];return LANGS.includes(l)?l+"/":""}
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
  if(r.mode==="navigate"){
    // Najprej omrežje; zadnjo uspešno stran shrani, da deluje tudi brez povezave
    const page=scoped(langDir(u));
    e.respondWith(fetch(r).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(page,copy))}return res})
      .catch(()=>caches.match(page,{ignoreSearch:true}).then(hit=>hit||caches.match("./index.html"))));
    return;
  }
  const lang=/\/lang\/[a-z]{2}\.js$/.test(u.pathname)&&u.searchParams.get("v")===V;
  if(!lang&&!SHELL.some(p=>scoped(p)===u.href))return;
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(lang&&res.ok){const c=res.clone();caches.open(CACHE).then(cc=>cc.put(r,c))}return res})));
});
