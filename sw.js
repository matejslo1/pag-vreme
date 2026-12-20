"use strict";
const V="5.1";
const CACHE="adria-shell-v"+V;
const SHELL=["./","./index.html","./i18n.js?v="+V,"./style.css?v="+V,"./upgrade.css?v="+V,"./adria.css?v="+V,"./places.js?v="+V,"./app.js?v="+V,"./weather-fx.js?v="+V,"./upgrade.js?v="+V,"./adria.js?v="+V,"./vendor/leaflet/leaflet.css","./vendor/leaflet/leaflet.js","./favicon.ico","./icons/icon-192.png","./icons/icon-512.png","./manifest.webmanifest","./vendor/fonts/bricolage-grotesque-latin-600.woff2","./vendor/fonts/bricolage-grotesque-latin-700.woff2","./vendor/fonts/bricolage-grotesque-latin-ext-600.woff2","./vendor/fonts/bricolage-grotesque-latin-ext-700.woff2"];
const LANGS=["hr","de","it","sv","hu","en"];
const scoped=p=>new URL(p,self.registration.scope).href;
SHELL.push(...LANGS.flatMap(l=>["./"+l+"/","./lang/"+l+".js?v="+V]),
  ...["sl",...LANGS].map(l=>"./icons/og-"+l+".jpg"),"./llms.txt");
const assets=new Set(SHELL.map(scoped));
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("adria-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Tudi prvi obisk krajevne strani pred namestitvijo delavca. Ne prenašamo
// vseh krajev ob prvem obisku in ne shranjujemo parametrov z lokacijo.
function pageKey(url){
  const u=new URL(url);
  if(!u.href.startsWith(self.registration.scope))return;
  const path=u.pathname.replace(/index\.html$/,"");
  if(path.endsWith("/"))return u.origin+path;
}
self.addEventListener("message",e=>{
  if(e.data!=="keep-city"||!e.source?.url)return;
  const key=pageKey(e.source.url);
  if(key)e.waitUntil(caches.open(CACHE).then(async c=>{
    if(!await c.match(key))await c.add(key);
  }).catch(()=>{}));
});
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET"||!r.url.startsWith(self.registration.scope))return;
  if(r.mode==="navigate"){
    const key=pageKey(r.url);
    if(!key)return;
    const response=fetch(r);
    e.waitUntil(response.then(res=>{
      if(!res.ok||!res.headers.get("content-type")?.includes("text/html"))return;
      const copy=res.clone();
      return caches.open(CACHE).then(c=>c.put(key,copy));
    }).catch(()=>{}));
    e.respondWith(response.catch(async()=>await caches.match(key)||Response.error()));
  }else if(assets.has(r.url)){
    e.respondWith(caches.match(r).then(hit=>hit||fetch(r)));
  }
});
