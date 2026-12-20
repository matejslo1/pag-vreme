"use strict";
(()=>{
 const ui=id=>document.getElementById(id);
 const txt=(id,val)=>{const e=ui(id);if(e)e.textContent=val};
 let favorites=[];try{favorites=JSON.parse(stored("adria-favorites")||"[]").filter(k=>places[k]).slice(0,12)}catch{}
 const search=ui("place-search"),results=ui("search-results");let searchTimer,searchId=0,searchCandidates=[];
 const normalized=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 function showFavorites(){
  ui("favorites").innerHTML=favorites.map(k=>'<button type="button" class="favorite-chip" data-fav="'+esc(k)+'"><span>★</span> '+esc(places[k].name)+'</button>').join("");
  const active=favorites.includes(place);ui("fav-btn").textContent=active?"★":"☆";ui("fav-btn").setAttribute("aria-pressed",String(active));ui("fav-btn").setAttribute("aria-label",active?t("Odstrani iz priljubljenih"):t("Dodaj med priljubljene"));
 }
 ui("fav-btn").addEventListener("click",()=>{favorites=favorites.includes(place)?favorites.filter(x=>x!==place):[place,...favorites].slice(0,12);save("adria-favorites",JSON.stringify(favorites));showFavorites()});
 ui("favorites").addEventListener("click",e=>{const b=e.target.closest("[data-fav]");if(b)selectLocation(b.dataset.fav)});
 function hideSearch(){results.hidden=true;search.setAttribute("aria-expanded","false")}
 function renderSearch(items,loading=false){
  searchCandidates=items;results.innerHTML=items.map((x,i)=>'<button type="button" data-search-index="'+i+'"><strong>'+esc(x.name)+'</strong><small>'+esc(x.subtitle||"")+'</small></button>').join("")+(loading?'<p>'+t("Iskanje drugih krajev …")+'</p>':items.length?"":'<p>'+t("Ni zadetkov. Poskusi drugo ime ali izberi točko na zemljevidu.")+'</p>');
  results.hidden=false;search.setAttribute("aria-expanded","true");
 }
 async function searchPlaces(){
  const q=search.value.trim(),id=++searchId;if(q.length<2){hideSearch();return}
  const n=normalized(q),local=Object.entries(places).filter(([k,p])=>normalized(p.name).includes(n)).sort((a,b)=>Number(!normalized(a[1].name).startsWith(n))-Number(!normalized(b[1].name).startsWith(n))).slice(0,7).map(([k,p])=>({key:k,name:p.name,subtitle:countryName(p)+" · "+p.region}));
  renderSearch(local,q.length>=3);if(q.length<3)return;
  try{
   const responses=await Promise.allSettled(["SI","HR"].map(code=>fetch("https://geocoding-api.open-meteo.com/v1/search?"+new URLSearchParams({name:q,countryCode:code,count:"7",language:LANG,format:"json"})).then(r=>{if(!r.ok)throw Error();return r.json()})));
   if(id!==searchId||search.value.trim()!==q)return;
   const remote=responses.flatMap(r=>r.status==="fulfilled"?r.value.results||[]:[]).filter(p=>["SI","HR"].includes(p.country_code)&&isNum(p.latitude)&&isNum(p.longitude)&&!local.some(x=>normalized(x.name)===normalized(p.name))).map(p=>({name:p.name,lat:p.latitude,lon:p.longitude,country:p.country_code,subtitle:(p.admin1?p.admin1+" · ":"")+(p.country_code==="SI"?t("Slovenija"):t("Hrvaška"))}));
   renderSearch([...local,...remote].slice(0,12));
  }catch{if(id===searchId)renderSearch(local)}
 }
 search.addEventListener("input",()=>{searchId++;clearTimeout(searchTimer);searchTimer=setTimeout(searchPlaces,350)});
 search.addEventListener("keydown",e=>{if(e.key==="Escape"){hideSearch();return}if(e.key==="Enter"&&!results.hidden&&searchCandidates.length){e.preventDefault();selectCandidate(0)}if(e.key==="ArrowDown"&&!results.hidden){e.preventDefault();results.querySelector("button")?.focus()}});
 function selectCandidate(i){const p=searchCandidates[i];if(!p)return;const id=p.key||registerPoint(p);if(!id){txt("place-feedback",t("Kraj je zunaj območja portala."));return}search.value="";hideSearch();selectLocation(id)}
 results.addEventListener("click",e=>{const b=e.target.closest("[data-search-index]");if(b)selectCandidate(Number(b.dataset.searchIndex))});
 document.addEventListener("click",e=>{if(!e.target.closest(".search-wrap"))hideSearch()});
 ui("geo-btn").addEventListener("click",()=>{
  if(!navigator.geolocation){txt("place-feedback",t("Brskalnik ne podpira določanja lokacije."));return}
  txt("place-feedback",t("Pridobivam lokacijo z dovoljenjem brskalnika …"));navigator.geolocation.getCurrentPosition(pos=>{
   const id=registerPoint({name:t("Moja lokacija"),lat:pos.coords.latitude,lon:pos.coords.longitude});if(id){txt("place-feedback",t("Lokacija je nastavljena."));selectLocation(id)}else txt("place-feedback",t("Lokacija je zunaj območja portala."));
  },()=>txt("place-feedback",t("Lokacije ni bilo mogoče pridobiti. Uporabi iskalnik.")),{enableHighAccuracy:false,timeout:12000,maximumAge:60000})
 });

 // Weather extensions; use the model's actual timestamp and explicit units.
 function localDate(offset=0){const d=new Date();d.setDate(d.getDate()+offset);return new Intl.DateTimeFormat("sv-SE",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"}).format(d)}
 const bThresholds=[1,6,12,20,29,39,50,62,75,89,103,118];
 const bNames=[t("Brezvetrje"),t("Sapica"),t("Lahek veter"),t("Šibak veter"),t("Zmeren veter"),t("Svež veter"),t("Močan veter"),t("Zelo močan veter"),t("Viharni veter"),t("Močan vihar"),t("Hud vihar"),t("Orkanski vihar"),t("Orkan")];
 function beaufort(kmh){if(!isNum(kmh))return null;return bThresholds.filter(t=>kmh>=t).length}
 function gauge(id,v,limits){
  const el=document.querySelector("."+id+"-gauge i");el.hidden=!isNum(v);
  if(!el.hidden)el.style.left=((limits.filter(x=>v>=x).length+.5)*100/(limits.length+1))+"%"
 }
 function renderExtra(){
  const f=forecast,c=f?.current,d=f?.daily,h=f?.hourly;if(!c||!h){gauge("uv",null,[]);["daylight-hours","sun-progress-label","visibility-now","uv-now","uv-label","snow-now","snow-today","beaufort-now"].forEach(id=>txt(id,"—"));return}
  const idx=h.time?.findIndex(t=>t.slice(0,13)===c.time?.slice(0,13))??-1,vis=h.visibility?.[idx],snow=h.snow_depth?.[idx],uv=d.uv_index_max?.[0];
  txt("visibility-now",value(isNum(vis)?vis/1000:null," km",1));txt("snow-now",value(isNum(snow)?snow*100:null," cm",0));txt("snow-today",t("Novi sneg danes: {0}",value(d.snowfall_sum?.[0]," cm",1)));
  gauge("uv",uv,[3,6,8,11]);txt("uv-now",value(uv,"",1));txt("uv-label",!isNum(uv)?t("Ni podatka"):uv<3?t("Nizek"):uv<6?t("Zmeren"):uv<8?t("Visok"):uv<11?t("Zelo visok"):t("Ekstremen"));
  const mins=s=>{const m=String(s||"").match(/T(\d{2}):(\d{2})/);return m?Number(m[1])*60+Number(m[2]):null};
  const rise=mins(d.sunrise?.[0]),set=mins(d.sunset?.[0]),n=mins(c.time);
  if(isNum(rise)&&isNum(set)&&set>rise&&isNum(n)){const span=set-rise,p=Math.min(1,Math.max(0,(n-rise)/span));txt("daylight-hours",Math.floor(span/60)+" h "+span%60+" min");txt("sun-progress-label",time(d.sunrise[0])+" → "+time(d.sunset[0]));ui("sun-dot").hidden=n<rise||n>=set;document.querySelector(".sunpath").style.setProperty("--day",p*100+"%");ui("sun-dot").style.left=(5+90*p)+"%";ui("sun-dot").style.bottom=(4+67*Math.sin(p*Math.PI))+"%"}else{txt("daylight-hours","—");txt("sun-progress-label",t("Ni podatka"))}
  const b=beaufort(c.wind_speed_10m);txt("beaufort-now",b===null?"—":"Bft "+b+" · "+bNames[b]);ui("beaufort-fill").style.setProperty("--scale",(b===null?100:1300/(b+1))+"%");ui("beaufort-fill").style.width=(b===null?0:(b+1)/13*100)+"%";
  const hero=document.querySelector(".hero");hero.dataset.night=String(c.is_day===0);hero.dataset.scene=c.weather_code>=71&&c.weather_code<=77||[85,86].includes(c.weather_code)?"snow":c.weather_code>=51?"rain":c.weather_code<=1?"clear":"cloud";
 }
 let aqGeneration=0,aqAt=0,aqPlace="",aqPending=false;
 async function loadAQ(force=false){
  const key=place,p=places[key];if(aqPending&&aqPlace===key)return;if(!force&&aqPlace===key&&Date.now()-aqAt<30*60*1000)return;
  aqPlace=key;aqPending=true;const gen=++aqGeneration;gauge("air",null,[]);txt("aqi-now","—");txt("aqi-detail",t("Pridobivam model CAMS …"));
  try{
   const res=await fetch("https://air-quality-api.open-meteo.com/v1/air-quality?"+new URLSearchParams({latitude:p.lat,longitude:p.lon,current:"european_aqi,pm2_5,pm10",forecast_days:"1",timezone:tz}));if(!res.ok)throw Error();const data=await res.json();if(gen!==aqGeneration)return;
   const c=data.current||{},a=c.european_aqi;aqAt=Date.now();gauge("air",isNum(a)?Math.ceil(a):null,[21,41,61,81,101]);txt("aqi-now",value(a,""));txt("aqi-detail",isNum(a)?(a<=20?t("Zelo dobra"):a<=40?t("Dobra"):a<=60?t("Zmerna"):a<=80?t("Slaba"):a<=100?t("Zelo slaba"):t("Izjemno slaba"))+" · PM₂.₅ "+value(c.pm2_5," µg/m³",1):t("Ni podatka"));
  }catch{if(gen===aqGeneration)txt("aqi-detail",t("Vir trenutno ni dosegljiv"))}finally{if(gen===aqGeneration)aqPending=false}
 }
 function buildSelect(el,seaOnly=false,optional=false,def){
  const old=el.value;
  el.innerHTML=(optional?'<option value="">'+t("Brez vmesne točke")+'</option>':"")+Object.entries(places).filter(([k,p])=>!seaOnly||p.sea).sort((a,b)=>a[1].name.localeCompare(b[1].name,LANG)).map(([k,p])=>'<option value="'+esc(k)+'">'+esc(p.name)+' · '+esc(p.country||t("TOČKA"))+'</option>').join("");
  if(old&&places[old]&&(!seaOnly||places[old].sea))el.value=old;else if(def&&places[def]&&(!seaOnly||places[def].sea))el.value=def;else if(optional)el.value="";
 }
 function populateComparisons(first=false){
  buildSelect(ui("compare-a"),false,false,place);buildSelect(ui("compare-b"),false,false,"ljubljana");buildSelect(ui("compare-c"),false,false,"split");
  buildSelect(ui("route-a"),true,false,places[place]?.sea?place:"mandre");buildSelect(ui("route-mid"),true,true);buildSelect(ui("route-b"),true,false,place==="zadar"?"mandre":"zadar");
  if(first){chooseDefaults();ui("compare-date").value=localDate();ui("route-time").value=new Intl.DateTimeFormat("sv-SE",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(Date.now()+3600000)).replace(" ","T").slice(0,13)+":00"}
  ui("compare-date").min=localDate();ui("compare-date").max=localDate(13);
  ui("route-time").min=localDate()+"T00:00";ui("route-time").max=localDate(6)+"T23:00";
 }
 const memory=new Map();
 async function multi(endpoint,coords,params,signal){
  const url=endpoint+"?"+new URLSearchParams({latitude:coords.map(x=>x[0]).join(","),longitude:coords.map(x=>x[1]).join(","),timezone:tz,...params});
  const old=memory.get(url);if(old&&Date.now()-old.at<10*60*1000)return old.data;
  const r=await fetch(url,{signal});if(!r.ok)throw Error("HTTP "+r.status);const j=await r.json();if(j.error)throw Error();const data=Array.isArray(j)?j:[j];if(data.length!==coords.length)throw Error("Neujemanje lokacij");memory.set(url,{data,at:Date.now()});if(memory.size>40)memory.delete(memory.keys().next().value);return data
 }
 // Load a useful first comparison only near the section. Changes to the
 // selected towns stay local until the user presses the comparison button.
 let compareController=null;
 function chooseDefaults(){
  const used=new Set([place]);ui("compare-a").value=place;
  for(const field of ["compare-b","compare-c"]){
   const el=ui(field);
   if(used.has(el.value))el.value=["mandre","ljubljana","split","zadar"].find(k=>!used.has(k));
   used.add(el.value);
  }
 }
 const preview=new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting){preview.disconnect();compareTowns()}
 },{rootMargin:"240px 0px"});
 function pendingCards(){
  const nodes=["compare-a","compare-b","compare-c"].map(id=>{
   const card=document.createElement("article"),name=document.createElement("h3");
   name.textContent=places[ui(id).value]?.name||"";
   card.className="compare-card pending";card.setAttribute("aria-hidden","true");card.append(name);
   return card
  });
  ui("compare-results").replaceChildren(...nodes);
 }
 function preparePreview(){
  pendingCards();preview.observe(ui("primerjava"));
 }
 function clearComparison(){
  preview.disconnect();compareController?.abort();compareController=null;
  ui("compare-results").replaceChildren();ui("compare-run").disabled=false;
  txt("compare-status",t("Izberi kraje in datum."));
 }
 ui("compare-run").addEventListener("click",compareTowns);
 document.querySelectorAll(".compare-selects select").forEach(el=>el.addEventListener("change",clearComparison));
 ui("compare-date").addEventListener("input",clearComparison);
 ui("compare-date").addEventListener("change",()=>{if(ui("compare-date").checkValidity())compareTowns()});
 async function compareTowns(){
  preview.disconnect();
  if(!ui("compare-date").reportValidity())return;
  const keys=[ui("compare-a").value,ui("compare-b").value,ui("compare-c").value].filter(k=>places[k]);const date=ui("compare-date").value;if(!date||!keys.length)return;
  compareController?.abort();compareController=new AbortController();const ctr=compareController;ui("compare-run").disabled=true;txt("compare-status",t("Pridobivam primerjavo …"));pendingCards();
  try{
   const list=keys.map(k=>places[k]),data=await multi(forecastEndpoint,list.map(p=>[p.lat,p.lon]),{daily:"weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max,sunshine_duration",forecast_days:"14",wind_speed_unit:"kmh"},ctr.signal);
   if(ctr!==compareController)return;
   const highs=["precipitation_sum","wind_gusts_10m_max","sunshine_duration"].map(field=>Math.max(0,...data.map(r=>r.daily?.[field]?.[r.daily?.time?.indexOf(date)]).filter(isNum)));
   ui("compare-results").innerHTML=data.map((r,i)=>{
    const d=r.daily||{},j=d.time?.indexOf(date)??-1,hi=d.temperature_2m_max?.[j],lo=d.temperature_2m_min?.[j],w=wx(d.weather_code?.[j]);return '<article class="compare-card"><h3>'+esc(list[i].name)+'</h3><div class="compare-weather"><span>'+w[0]+'</span><strong>'+value(hi,"°")+' <small>'+value(lo,"°")+'</small></strong></div><p>'+w[1]+'</p><dl><div><dt>'+t("Padavine")+'</dt><dd>'+value(d.precipitation_sum?.[j]," mm",1)+'</dd></div><div><dt>'+t("Sunki")+'</dt><dd>'+wind(d.wind_gusts_10m_max?.[j])+' '+unitLabel()+'</dd></div><div><dt>'+t("Sonce")+'</dt><dd>'+value(isNum(d.sunshine_duration?.[j])?d.sunshine_duration[j]/3600:null," h",1)+'</dd></div></dl></article>'
   }).join("");
   ui("compare-results").querySelectorAll(".compare-card").forEach((el,i)=>{
    const d=data[i].daily,j=d?.time?.indexOf(date);
    [d?.precipitation_sum?.[j],d?.wind_gusts_10m_max?.[j],d?.sunshine_duration?.[j]].forEach((v,k)=>{
     if(isNum(v)&&highs[k]>0)el.querySelectorAll("dl div")[k].style.setProperty("--amount",100*v/highs[k]+"%");
    })
   });
   txt("compare-status",t("Modelna dnevna napoved · {0}",dateFormat(date,true)));
  }catch(e){if(e.name!=="AbortError"&&ctr===compareController){ui("compare-results").replaceChildren();txt("compare-status",t("Primerjava trenutno ni dosegljiva."))}}finally{if(ctr===compareController)ui("compare-run").disabled=false}
 }
 let routeController=null;
 function clearRoute(){
  routeController?.abort();routeController=null;ui("route-run").disabled=false;
  ui("route-results").replaceChildren();
  txt("route-status",t("Izberi vsaj dve obalni točki in čas."));
 }
 document.querySelectorAll(".route-fields select,.route-fields input").forEach(el=>el.addEventListener("input",clearRoute));
 ui("route-run").addEventListener("click",async()=>{
  if(!ui("route-time").reportValidity())return;
  const keys=[ui("route-a").value,ui("route-mid").value,ui("route-b").value].filter(k=>places[k]?.sea),at=ui("route-time").value;if(keys.length<2||!at){txt("route-status",t("Izberi vsaj dve obalni točki in čas."));return}
  const hour=at.slice(0,13)+":00";routeController?.abort();routeController=new AbortController();const ctr=routeController;ui("route-run").disabled=true;ui("route-results").innerHTML="";txt("route-status",t("Pridobivam meteorološke in morske modele …"));
  try{
   const list=keys.map(k=>places[k]),results=await Promise.allSettled([
    multi(forecastEndpoint,list.map(p=>p.sea),{hourly:"wind_speed_10m,wind_gusts_10m,wind_direction_10m,visibility,weather_code",forecast_days:"7",wind_speed_unit:"kmh",cell_selection:"sea"},ctr.signal),
    multi(marineEndpoint,list.map(p=>p.sea),{hourly:"wave_height,wave_period,wave_direction",forecast_days:"7",cell_selection:"sea"},ctr.signal)
   ]);if(ctr!==routeController)return;
   if(results.every(r=>r.status==="rejected"))throw Error();
   const land=results[0].status==="fulfilled"?results[0].value:[],sea=results[1].status==="fulfilled"?results[1].value:[];
   ui("route-results").innerHTML=list.map((p,i)=>{
    const h=land[i]?.hourly||{},m=sea[i]?.hourly||{},j=h.time?.indexOf(hour)??-1,k=m.time?.indexOf(hour)??-1,b=beaufort(h.wind_speed_10m?.[j]);return '<article class="route-card"><h3>'+esc(p.name)+'</h3><dl><div><dt>'+t("Veter")+'</dt><dd>'+value(isNum(h.wind_speed_10m?.[j])?h.wind_speed_10m[j]/1.852:null," kn",1)+' · '+direction(h.wind_direction_10m?.[j])[1]+'</dd></div><div><dt>'+t("Sunki")+'</dt><dd>'+value(isNum(h.wind_gusts_10m?.[j])?h.wind_gusts_10m[j]/1.852:null," kn",1)+'</dd></div><div><dt>Beaufort</dt><dd>'+(b===null?"—":"Bft "+b)+'</dd></div><div><dt>'+t("Valovi")+'</dt><dd>'+value(m.wave_height?.[k]," m",1)+' · '+direction(m.wave_direction?.[k])[0]+'</dd></div><div><dt>'+t("Perioda")+'</dt><dd>'+value(m.wave_period?.[k]," s",1)+'</dd></div><div><dt>'+t("Vidljivost")+'</dt><dd>'+value(isNum(h.visibility?.[j])?h.visibility[j]/1000:null," km",1)+'</dd></div></dl></article>'
   }).join("");txt("route-status",dateFormat(hour,true)+" · "+time(hour)+" · "+t("modelne vrednosti")+(results.some(r=>r.status==="rejected")?" "+t("(del podatkov ni dosegljiv)"):""));
  }catch{if(ctr===routeController)txt("route-status",t("Modelni viri trenutno niso na voljo."))}finally{if(ctr===routeController)ui("route-run").disabled=false}
 });
 // Keep state synchronized with the existing forecast core.
 window.addEventListener("pag:load",e=>{
  showFavorites();populateComparisons();loadAQ(!!e.detail.force);
  if(e.detail.reset){
   chooseDefaults();clearComparison();preparePreview();
   clearRoute();ui("route-a").value=places[place].sea?place:"mandre";
   if(ui("route-b").value===ui("route-a").value)ui("route-b").value=place==="zadar"?"mandre":"zadar";
  }
 });
 window.addEventListener("pag:forecast",renderExtra);window.addEventListener("pag:blank",renderExtra);
 document.querySelectorAll("[data-unit]").forEach(b=>b.addEventListener("click",()=>{
  if(ui("compare-results").querySelector(".compare-card:not(.pending)"))compareTowns();
 }));
 let installPrompt=null;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;txt("install-info",t("Na voljo je namestitev v tem brskalniku."))});
 ui("install-btn").addEventListener("click",async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;txt("install-info",t("Namestitev upravlja tvoj brskalnik."))}else txt("install-info",t("Če namestitev ni ponujena: na iPhonu Safari → Deli → Na začetni zaslon; na Androidu ali računalniku meni brskalnika → Namesti ali Dodaj na začetni zaslon."))});
// Označi trenutni razdelek v navigaciji (na telefonu vidno kot lepljiva vrstica).
 (()=>{const nav=document.querySelector(".topbar nav");if(!nav||!("IntersectionObserver"in window))return;const links=[...nav.querySelectorAll('a[href^="#"]')];const vis=new Set();
 const mark=()=>{let best=null;links.forEach(a=>{const t=vis.has(a.hash)&&document.querySelector(a.hash),r=t&&t.getBoundingClientRect().top;if(t&&(best===null||r<best.r))best={a,r}});links.forEach(a=>a.toggleAttribute("aria-current",false));if(best){best.a.setAttribute("aria-current","true");if(nav.scrollWidth>nav.clientWidth){const l=best.a.offsetLeft-nav.offsetLeft-12;if(l<nav.scrollLeft||l+best.a.offsetWidth>nav.scrollLeft+nav.clientWidth)nav.scrollTo({left:l,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}}};
 const io=new IntersectionObserver(es=>{es.forEach(e=>{const h="#"+e.target.id;if(e.isIntersecting)vis.add(h);else vis.delete(h)});mark()},{rootMargin:"-120px 0px -55% 0px"});
 links.forEach(a=>{const t=document.querySelector(a.hash);if(t)io.observe(t)})})();
 if("serviceWorker"in navigator)navigator.serviceWorker.register(APP_ROOT+"sw.js",{scope:APP_ROOT}).then(()=>navigator.serviceWorker.ready).then(reg=>{if(landing)reg.active?.postMessage("keep-city")}).catch(e=>console.warn("Service worker ni registriran:",e));
 showFavorites();populateComparisons(true);preparePreview();renderExtra();loadAQ();
})();
