"use strict";
const CACHE="adria-shell-v3.5";
const SHELL=["./","./index.html","./style.css?v=3.5","./upgrade.css?v=3.5","./adria.css?v=3.5","./places.js?v=3.5","./app.js?v=3.5","./upgrade.js?v=3.5","./adria.js?v=3.5","./vendor/leaflet/leaflet.css","./vendor/leaflet/leaflet.js","./favicon.ico","./icons/icon-192.png","./icons/icon-512.png","./manifest.webmanifest","./vendor/fonts/bricolage-grotesque-latin-600.woff2","./vendor/fonts/bricolage-grotesque-latin-700.woff2","./vendor/fonts/bricolage-grotesque-latin-ext-600.woff2","./vendor/fonts/bricolage-grotesque-latin-ext-700.woff2"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("adria-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
  if(r.mode==="navigate"){e.respondWith(fetch(r).catch(()=>caches.match("./index.html")));return}
  if(!SHELL.some(p=>new URL(p,self.registration.scope).href===u.href))return;
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r)));
});
