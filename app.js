"use strict";
const $=id=>document.getElementById(id);
const weatherModels=[
 {id:"ecmwf_ifs",name:"ECMWF",desc:t("IFS · Evropa")},
 {id:"ncep_gfs_seamless",name:"GFS",desc:t("NOAA · ZDA")},
 {id:"icon_seamless",name:"ICON",desc:t("DWD · Nemčija")}
];
const forecastEndpoint="https://api.open-meteo.com/v1/forecast";
const marineEndpoint="https://marine-api.open-meteo.com/v1/marine";
const currentFields="temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,pressure_msl,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m";
const hourlyFields="temperature_2m,apparent_temperature,weather_code,precipitation,precipitation_probability,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,visibility,snow_depth,snowfall,uv_index";
const dailyFields="weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,sunrise,sunset,sunshine_duration,uv_index_max,snowfall_sum";
const modelFields="temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max";
const tz="Europe/Zagreb";
let unit="kmh", place="mandre", selectedDay=null, metric="temp", windowHours=24, forecast=null, marine=null, modelResults=[], requestId=0, controller=null, plotted=[], chartLayout=null;
const stored=(k)=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const landing=document.documentElement.dataset.place;
const initial=landing||new URLSearchParams(location.search).get("lokacija")||stored("pag-place");
if(Object.hasOwn(places,initial))place=initial;
if(stored("pag-unit")==="kn")unit="kn";
function isNum(v){return typeof v==="number"&&Number.isFinite(v)}
function number(v,digits=0){return isNum(v)?new Intl.NumberFormat(LOCALE,{maximumFractionDigits:digits,minimumFractionDigits:digits}).format(v):"—"}
function value(v,suffix,digits=0){return isNum(v)?number(v,digits)+suffix:"—"}
function speed(v){return isNum(v)?Math.round(v/(unit==="kn"?1.852:1)):null}
function wind(v){return number(speed(v))}
function unitLabel(){return unit==="kn"?"kn":"km/h"}
function time(s){return typeof s==="string"&&s.length>=16?s.slice(11,16):"—"}
function dateFormat(s,weekday=false){if(!s)return "—";const d=new Date(s.slice(0,10)+"T12:00:00Z");if(!Number.isFinite(d.getTime()))return "—";return new Intl.DateTimeFormat(LOCALE,{day:"numeric",month:"numeric",...(weekday?{weekday:"short"}:{}),timeZone:"UTC"}).format(d)}
function dayName(s){if(!s)return "—";return new Intl.DateTimeFormat(LOCALE,{weekday:"long",timeZone:"UTC"}).format(new Date(s.slice(0,10)+"T12:00:00Z"))}
function nowLabel(ms=Date.now()){return new Intl.DateTimeFormat(LOCALE,{timeZone:tz,day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(ms))}
// Inline weather symbols share a single silhouette from the map to the hero.
// Only fixed artwork is returned. API values select shapes, never SVG markup.
function wx(code,isDay=true){
 if(!isNum(code))return ["—",t("Ni podatka")];
 const fog=code===45||code===48,snow=(code>=71&&code<=77)||code===85||code===86;
 const storm=code>=95,wet=code>=51&&!snow,showSky=code<=2||(code>=80&&code<=82);
 const label=code===0?t("Jasno"):code===1?t("Pretežno jasno"):code===2?t("Delno oblačno"):code===3?t("Oblačno"):fog?t("Megla"):storm?t("Nevihte"):snow?(code>=85?t("Snežne plohe"):t("Sneg")):code>=80?t("Plohe"):code>=61?t("Dež"):wet?t("Rosenje"):t("Spremenljivo");
 const sky=isDay?'<circle r="9" fill="#ffbf47"/><path stroke="#f8a72b" stroke-width="2.7" d="M0-13v-3M0 13v3M-13 0h-3M13 0h3M9 9l2 2M-9-9l-2-2M9-9l2-2M-9 9l-2 2"/>':'<path d="M4-12A13 13 0 1 0 12 6 13 13 0 0 1 4-12Z" fill="#ffdb8d"/><path d="M7-10v7m-3.5-3.5h7" stroke="#f9bf5a" stroke-width="2"/>';
 let svg=showSky?'<g transform="'+(code===0?'translate(24 24) scale(1.33)':'translate(17 17) scale(.89)')+'">'+sky+'</g>':'';
 if(code!==0){
  svg+='<g transform="translate(0 '+(wet||snow||fog?-4:1)+')"><path d="M12 37a9 9 0 0 1-1-18 13 13 0 0 1 25 2 8 8 0 0 1 0 16Z" fill="'+(storm?'#86a7c3':'#cee6f3')+'" stroke="#7394af" stroke-width="1.4"/><path d="M6 28q0-6 7-6c2-12 17-13 21-1-8-4-13 1-15 6-5-3-10-2-13 1" fill="#ffffffb8"/></g>';
 }
 if(storm)svg+='<path d="M24 24h9l-7 10h5L17 47l5-12h-6Z" fill="#ffb932"/>';
 else if(wet)svg+='<path stroke="#37a9ef" stroke-width="3" d="M14 37l-2 5m12-5-3 8m13-8-2 5"/>';
 else if(snow)svg+='<path stroke="#60b6de" stroke-width="2.3" d="M13 36v7m-3.5-3.5h7M24 38v7m-3.5-3.5h7M35 36v7m-3.5-3.5h7"/>';
 else if(fog)svg+='<path stroke="#82a2b3" stroke-width="2.5" d="M6 36h27m-20 6h28"/>';
 return ['<svg class="wx-art" viewBox="0 0 48 48" stroke-linecap="round" aria-hidden="true">'+svg+'</svg>',label]
}
function afterDark(stamp){
 const d=forecast?.daily,i=d?.time?.indexOf(stamp.slice(0,10));
 return d?.sunrise?.[i]&&d?.sunset?.[i]&&(stamp<d.sunrise[i]||stamp>=d.sunset[i])
}
function bearing(deg){
 return isNum(deg)?'<i class="bearing" aria-hidden="true" style="transform:rotate('+deg+'deg)">↑</i>':""
}
function gustStrip(){
 const h=forecast?.hourly,now=forecast?.current?.time,strip=$("gust-strip");
 const i=now?h?.time?.findIndex(stamp=>stamp.slice(0,13)>=now.slice(0,13)):-1;
 if(!(i>=0)){strip.replaceChildren();return}
 const vals=h.wind_gusts_10m?.slice(i,i+12)??[],peak=Math.max(1,...vals.filter(isNum));
 if(!vals.some(isNum)){strip.replaceChildren();return}
 strip.innerHTML=vals.map((v,j)=>'<div class="gust-slot'+(v>=60?' elevated':'')+'"><b>'+wind(v)+'</b><i style="--pct:'+Math.max(0,(v||0)*100/peak)+'%"></i><small>'+time(h.time[i+j]).slice(0,2)+'</small></div>').join("")
}
const dirs=["smer|S","smer|SV","smer|V","smer|JV","smer|J","smer|JZ","smer|Z","smer|SZ"].map(k=>t(k));
const names=[t("Tramontana"),t("Burja"),t("Levant"),t("Jugo"),t("Oštro"),t("Lebič / Garbin"),t("Pulenat"),t("Maestral")];
function direction(deg){if(!isNum(deg))return ["—","—"];const i=Math.round(((deg%360+360)%360)/45)%8;return [dirs[i],names[i]]}
function setText(id,val){$(id).textContent=val}
function pagEvent(name,detail={}){window.dispatchEvent(new CustomEvent("pag:"+name,{detail}))}
function chartColor(name,fallback){return getComputedStyle(document.documentElement).getPropertyValue(name).trim()||fallback}
function setStatus(s,kind=""){$("status").className="data-status "+kind;setText("status",s)}
function validResponse(x){return x&&typeof x==="object"&&!x.error}
async function request(url,params,key,force,signal){
 const ck="adria-weather-v3:"+place+":"+key;let cache;
 try{cache=JSON.parse(stored(ck)||"null")}catch{}
 if(!force&&cache&&validResponse(cache.data)&&Date.now()-cache.at<15*60*1000)return {data:cache.data,at:cache.at,stale:false};
 const query=new URLSearchParams(params);
 try{
  const response=await fetch(url+"?"+query,{signal});
  if(!response.ok)throw new Error("HTTP "+response.status);
  const data=await response.json();if(!validResponse(data))throw new Error(t("Napaka vremenskega vira"));
  const at=Date.now();saveForecast(ck,JSON.stringify({data,at}));return {data,at,stale:false};
 }catch(err){
  if(err.name==="AbortError")throw err;
  if(cache&&validResponse(cache.data))return {data:cache.data,at:cache.at,stale:true};
  throw err;
 }
}
// Shranjene napovedi: največ CACHE_PLACES zadnjih krajev; ob polnem pomnilniku odstrani najstarejše.
const CACHE_PREFIX="adria-weather-v3:",CACHE_INDEX="adria-weather-index",CACHE_PLACES=15;
function cacheIndex(){try{return JSON.parse(stored(CACHE_INDEX)||"{}")||{}}catch{return {}}}
function pruneCache(keep){const idx=cacheIndex(),order=Object.keys(idx).sort((a,b)=>idx[b]-idx[a]),drop=new Set(order.slice(keep));
try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k?.startsWith(CACHE_PREFIX)&&(drop.has(k.split(":")[1])||!idx[k.split(":")[1]]&&k.split(":")[1]!==place))localStorage.removeItem(k)}}catch{}
drop.forEach(k=>delete idx[k]);save(CACHE_INDEX,JSON.stringify(idx))}
function saveForecast(ck,value){const idx=cacheIndex();idx[place]=Date.now();save(CACHE_INDEX,JSON.stringify(idx));
try{localStorage.setItem(ck,value)}catch{pruneCache(3);try{localStorage.setItem(ck,value)}catch{}}
if(Object.keys(idx).length>CACHE_PLACES)pruneCache(CACHE_PLACES)}
function savedPlaces(){const idx=cacheIndex();return Object.keys(idx).filter(k=>places[k]&&k!==place).sort((a,b)=>idx[b]-idx[a])}
// Shranjeno napoved poravna na trenutno uro: odreže pretekle ure in dneve, trenutne razmere vzame iz urne napovedi.
function zagrebHour(ms=Date.now()){return new Intl.DateTimeFormat("sv-SE",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).format(new Date(ms)).replace(" ","T")}
function sliceDaily(d,today){if(!d?.time)return d;const i=d.time.indexOf(today);if(i<=0)return d;const o={};for(const k in d)o[k]=Array.isArray(d[k])?d[k].slice(i):d[k];return o}
function alignForecast(data,nowKey=zagrebHour()){if(!data?.hourly?.time)return data;const h=data.hourly,hi=h.time.findIndex(t=>t.slice(0,13)>=nowKey);
const out={...data,daily:sliceDaily(data.daily,nowKey.slice(0,10))};if(hi<0)return out;
const hourly={};for(const k in h)hourly[k]=Array.isArray(h[k])?h[k].slice(hi):h[k];out.hourly=hourly;
const t=hourly.time[0],d=out.daily||{},rise=d.sunrise?.[0],set=d.sunset?.[0];
out.current={time:t,temperature_2m:hourly.temperature_2m?.[0],apparent_temperature:hourly.apparent_temperature?.[0],weather_code:hourly.weather_code?.[0],precipitation:hourly.precipitation?.[0],cloud_cover:hourly.cloud_cover?.[0],wind_speed_10m:hourly.wind_speed_10m?.[0],wind_direction_10m:hourly.wind_direction_10m?.[0],wind_gusts_10m:hourly.wind_gusts_10m?.[0],relative_humidity_2m:null,pressure_msl:null,is_day:rise&&set?(t>=rise&&t<set?1:0):data.current?.is_day};
return out}
function ageLabel(at){const m=Math.round((Date.now()-at)/60000);return m<60?t("pred {0} min",Math.max(1,m)):m<48*60?t("pred {0} h",Math.round(m/60)):t("pred {0} dnevi",Math.round(m/1440))}
let forecastSavedAt=null;
function forecastQuery(p){return {latitude:p.lat,longitude:p.lon,current:currentFields,hourly:hourlyFields,daily:dailyFields,forecast_days:14,timezone:tz,wind_speed_unit:"kmh"}}
function marineQuery(p){return {latitude:p.sea[0],longitude:p.sea[1],current:"sea_surface_temperature,wave_height,wave_period,wave_direction",daily:"wave_height_max,wave_period_max,wave_direction_dominant",forecast_days:7,timezone:tz,cell_selection:"sea"}}
function modelQuery(p){return {latitude:p.lat,longitude:p.lon,daily:modelFields,models:weatherModels.map(m=>m.id).join(","),forecast_days:7,timezone:tz,wind_speed_unit:"kmh"}}
// En klic za vse modele; odgovor ima ključe s pripono modela (npr. temperature_2m_max_ecmwf_ifs), razdelimo ga nazaj po modelih.
function splitModels(data){const d=data?.daily||{},fields=modelFields.split(",");return weatherModels.map(m=>{const daily={time:d.time||[]};let any=false;fields.forEach(f=>{const v=d[f+"_"+m.id];if(Array.isArray(v)){daily[f]=v;if(v.some(isNum))any=true}});return {...m,data:any?{daily}:null}})}
function populateLocation(){
 const select=$("location"), groups=["Pag","Otoki","Obala","Marine","Celina","Slovenska obala","Slovenija","Iskanje"];
 select.innerHTML=groups.map(g=>{const list=Object.entries(places).filter(([k,p])=>p.region===g);return list.length?'<optgroup label="'+esc(t(g))+'">'+list.map(([k,p])=>'<option value="'+esc(k)+'">'+esc(p.name)+'</option>').join("")+'</optgroup>':""}).join("");
 select.value=place;
}
function changePlace(){const p=places[place];populateLocation();setText("location-title",p.name);setText("crumb-place",p.name);setText("crumb-country",countryName(p));setText("crumb-region",t(p.region));setText("sea-location",p.seaReference?t("Morska referenca · {0}",p.seaReference):t("Morska točka ob kraju {0}",p.name));$("morje").hidden=!p.sea;if(!landing&&location.search.includes("lokacija="))document.title=p.name+" · Adria Vreme";save("pag-place",place)}
function selectLocation(id){
 if(!Object.hasOwn(places,id))return;
 if(landing){
   if(id===landing)return;
   const page=document.querySelector('.coast-links [data-city="'+CSS.escape(id)+'"]');
   if(page){location.assign(page.href);return}
   const target=new URL("../",location.href),p=places[id];
   target.searchParams.set("lokacija",id);
   if(p.custom)for(const [key,value] of Object.entries({lat:p.lat,lon:p.lon,ime:p.name,drzava:p.country}))target.searchParams.set(key,value);
   location.assign(target);return
 }
 if(document.startViewTransition&&!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
   document.startViewTransition(()=>{applyLocation(id)});return
 }
 applyLocation(id)
}
function applyLocation(id){place=id;const p=places[id],u=new URL(location.href);u.searchParams.set("lokacija",id);["lat","lon","ime","drzava"].forEach(k=>u.searchParams.delete(k));if(p.custom){u.searchParams.set("lat",p.lat);u.searchParams.set("lon",p.lon);u.searchParams.set("ime",p.name);u.searchParams.set("drzava",p.country)}history.replaceState(null,"",u);window.dispatchEvent(new Event("adria:url"));load(false,true)}
function blank(){
 forecast=null;$("wind-alert").hidden=$("wind-jump").hidden=true;marine=null;modelResults=[];selectedDay=null;plotted=[];
 ["current-temp","current-feels","current-minmax","current-time","current-wind","current-gust","current-humidity","current-pressure","current-direction","wind-indicator","sunrise","sunset","today-rain","today-sun","sea-temp","sea-height","sea-period","sea-direction","wind-name","wind-degrees","wind-desc"].forEach(x=>setText(x,"—"));
 setText("current-condition",t("Pridobivam napoved"));setText("current-icon","☁");gustStrip();
 $("forecast-body").innerHTML='<tr><td colspan="7">'+t("Nalagam vremenske podatke …")+'</td></tr>';
 $("model-body").innerHTML='<tr><td colspan="4">'+t("Nalagam modelne napovedi …")+'</td></tr>';
 $("sea-forecast").innerHTML='<p class="caption">'+t("Nalagam napoved morja …")+'</p>';
 $("hourly-cards").innerHTML='<div class="skeleton"></div>';setText("chart-summary","—");setText("model-note",t("Primerjava modelov pokaže razhajanja, ne zagotavlja statistične verjetnosti."));setText("model-date",t("Pridobivam podatke"));setText("hourly-subtitle",t("Izberi dan v spodnji napovedi."));drawChart();pagEvent("blank");
}
async function load(force=false,reset=false){
 if(controller)controller.abort();controller=new AbortController();const signal=controller.signal;const rid=++requestId;
 if(reset)blank();changePlace();pagEvent("load",{force,reset,place});$("refresh").disabled=true;setStatus(t("Pridobivam aktualne podatke …"));
 const p=places[place];
 const main=request(forecastEndpoint,forecastQuery(p),"main",force,signal).then(r=>{
  if(rid!==requestId)return;
  forecast=r.stale?alignForecast(r.data):r.data;forecastSavedAt=r.stale?r.at:null;
  if(!selectedDay||!forecast.daily?.time?.includes(selectedDay))selectedDay=forecast.daily?.time?.[0]||null;
  renderForecast();setStatus(r.stale?t("{0} · shranjena napoved z dne {1} ({2})",navigator.onLine===false?t("Brez povezave"):t("Vir ni dosegljiv"),nowLabel(r.at),ageLabel(r.at)):t("Podatki osveženi · {0}",nowLabel(r.at)),r.stale?"warn":"ok");
 }).catch(e=>{if(rid!==requestId||e.name==="AbortError")return;{const saved=savedPlaces().slice(0,5).map(k=>places[k].name);setStatus(navigator.onLine===false?t("Brez povezave in za ta kraj ni shranjene napovedi.")+(saved.length?" "+t("Shranjeno: {0}.",saved.join(", ")):""):t("Vremenski podatki trenutno niso dosegljivi. Poskusi osvežiti."),"warn")};if(!forecast){setText("current-condition",t("Podatki niso dosegljivi"));$("forecast-body").innerHTML='<tr><td colspan="7">'+t("Vremenski vir se ne odziva. Poskusi ponovno.")+'</td></tr>'}});
 const sea=p.sea?request(marineEndpoint,marineQuery(p),"marine",force,signal).then(r=>{if(rid!==requestId)return;marine=r.stale?{...r.data,daily:sliceDaily(r.data.daily,zagrebHour().slice(0,10))}:r.data;renderSea(r.stale)}).catch(e=>{if(rid!==requestId||e.name==="AbortError")return;$("sea-forecast").innerHTML='<p class="caption">'+t("Pomorski podatki trenutno niso dosegljivi.")+'</p>'}):Promise.resolve();
 const models=request(forecastEndpoint,modelQuery(p),"models",force,signal).then(r=>splitModels(r.data).map(m=>({...m,stale:r.stale})),e=>{if(e.name==="AbortError")throw e;return weatherModels.map(m=>({...m,data:null}))}).then(results=>{if(rid!==requestId)return;modelResults=results;renderModels()}).catch(()=>{});
 await Promise.allSettled([main,sea,models]);
 if(rid===requestId)$("refresh").disabled=false;
}
// Pasica ob močnem vetru v naslednjih 24 urah (modelni prag, ne uradno opozorilo).
const windAlertLevels=[{gust:90,mean:62,cls:"severe",title:t("Zelo močan veter")},{gust:60,mean:50,cls:"",title:t("Močan veter")}];
function windAlertLinks(p){const ma=c=>'<a href="https://meteoalarm.org/en/live/region/'+c+'" target="_blank" rel="noopener">Meteoalarm</a>';
const arso='<a href="https://meteo.arso.gov.si/met/sl/warning/" target="_blank" rel="noopener">'+t("ARSO opozorila")+'</a>',dhmz='<a href="https://meteo.hr/naslovnica-upozorenja.php?tab=upozorenja" target="_blank" rel="noopener">'+t("DHMZ upozorenja")+'</a>';
return p?.country==="SI"?t("{0} in {1}",arso,ma("SI")):p?.country==="HR"?t("{0} in {1}",dhmz,ma("HR")):t("{0}, {1} ali {2}",arso,dhmz,ma("HR"))}
function renderWindAlert(){const box=$("wind-alert");if(!box)return;const jump=$("wind-jump");jump.hidden=true;const h=forecast?.hourly,now=forecast?.current?.time;
if(!h?.time||!now){box.hidden=true;return}
const start=Math.max(0,h.time.findIndex(t=>t.slice(0,13)>=now.slice(0,13)));let peak=null,maxMean=null;
for(let i=start;i<Math.min(h.time.length,start+24);i++){const g=h.wind_gusts_10m?.[i],m=h.wind_speed_10m?.[i];if(isNum(g)&&(!peak||g>peak.g))peak={g,i};if(isNum(m)&&(maxMean===null||m>maxMean))maxMean=m}
const level=peak&&windAlertLevels.find(l=>peak.g>=l.gust||(isNum(maxMean)&&maxMean>=l.mean));
if(!level){box.hidden=true;return}
const [dir,name]=direction(h.wind_direction_10m?.[peak.i]),ht=h.time[peak.i],day=ht.slice(0,10)===now.slice(0,10)?t("danes"):dateFormat(ht);
box.className="wind-alert "+level.cls;setText("wind-alert-title",t(level.title));
setText("wind-alert-detail",t("Sunki do {0}, najmočneje {1} ob {2} ({3}).",wind(peak.g)+" "+unitLabel(),day,time(ht),dir+" · "+name)+(isNum(maxMean)?" "+t("Povprečni veter do {0}.",wind(maxMean)+" "+unitLabel()):""));
$("wind-alert-links").innerHTML=windAlertLinks(places[place]);jump.querySelector("b").textContent=t(level.title);jump.hidden=box.hidden=false}
function renderForecast(){if(!forecast)return;const c=forecast.current||{},d=forecast.daily||{};
 const [icon,condition]=wx(c.weather_code,c.is_day!==0);
 setText("current-temp",number(c.temperature_2m));$("current-icon").innerHTML=icon;gustStrip();setText("current-condition",condition);setText("current-feels",value(c.apparent_temperature," °C"));
 setText("current-minmax",value(d.temperature_2m_min?.[0],"°")+" / "+value(d.temperature_2m_max?.[0],"°"));
 setText("current-time",t(forecastSavedAt?"Iz shranjene napovedi · {0} ob {1}":"Modelna ocena · {0} ob {1}",dateFormat(c.time),time(c.time)));setText("current-wind",wind(c.wind_speed_10m));setText("current-gust",wind(c.wind_gusts_10m));setText("current-humidity",number(c.relative_humidity_2m));setText("current-pressure",number(c.pressure_msl));
 const [dir,name]=direction(c.wind_direction_10m);setText("current-direction",dir+" · "+name);
 setText("wind-indicator",!isNum(c.wind_gusts_10m)?"—":c.wind_gusts_10m>=60?t("Močni sunki"):c.wind_gusts_10m>=35?t("Sunkovit veter"):t("Modelna ocena"));
 setText("sunrise",time(d.sunrise?.[0]));setText("sunset",time(d.sunset?.[0]));setText("today-rain",value(d.precipitation_sum?.[0]," mm",1));setText("today-sun",value(isNum(d.sunshine_duration?.[0])?d.sunshine_duration[0]/3600:null," h",1));
 setText("wind-name",name);setText("wind-degrees",dir+" · "+value(c.wind_direction_10m,"°"));setText("wind-desc",wind(c.wind_speed_10m)+" "+unitLabel());
 renderWindAlert();renderDays();renderHourly();renderModels();pagEvent("forecast");
}
function renderDays(){const d=forecast?.daily;if(!d?.time)return;
 const temps=[...(d.temperature_2m_min||[]),...(d.temperature_2m_max||[])].filter(isNum);const tMin=Math.min(...temps)-1,tMax=Math.max(...temps)+1,scale=tMax-tMin||1;
 $("forecast-body").innerHTML=d.time.map((date,i)=>{
  const lo=d.temperature_2m_min?.[i],hi=d.temperature_2m_max?.[i],rain=d.precipitation_sum?.[i],prob=d.precipitation_probability_max?.[i],ws=d.wind_speed_10m_max?.[i],gust=d.wind_gusts_10m_max?.[i],sun=d.sunshine_duration?.[i],dir=direction(d.wind_direction_10m_dominant?.[i])[0],w=wx(d.weather_code?.[i]);
  const start=isNum(lo)?Math.round((lo-tMin)/scale*100):0,width=isNum(lo)&&isNum(hi)?Math.round((hi-lo)/scale*100):0;
  return '<tr class="'+(date===selectedDay?"selected":"")+'"><td><button class="day-btn" data-date="'+date+'" type="button" aria-pressed="'+(date===selectedDay)+'">'+dateFormat(date)+'<small>'+(i===0?t("Danes"):i===1?t("Jutri"):dayName(date))+'</small></button></td><td><span class="weather-cell"><span class="icon" aria-hidden="true">'+w[0]+'</span>'+w[1]+'</span></td><td class="temp-cell"><span class="min">'+value(lo,"°")+'</span> / '+value(hi,"°")+'<span class="temp-track"><span class="temp-range" style="left:'+start+'%;width:'+width+'%"></span></span></td><td class="'+(rain>0?"rain-value":"quiet")+'">'+value(rain," mm",1)+'<br><span class="quiet">'+value(prob,"%")+'</span></td><td>'+wind(ws)+' '+unitLabel()+'<br><span class="quiet">'+dir+'</span></td><td class="'+(gust>=60?"gust-high":"")+'">'+wind(gust)+' '+unitLabel()+'</td><td>'+value(isNum(sun)?sun/3600:null," h",1)+'</td></tr>'
 }).join("");pagEvent("days");
}
function hourlyRows(){const h=forecast?.hourly;if(!h?.time||!selectedDay)return[];
 let start=h.time.findIndex(t=>t.startsWith(selectedDay));
 if(selectedDay===forecast.daily?.time?.[0]&&forecast.current?.time){const now=forecast.current.time.slice(0,13);const si=h.time.findIndex(t=>t.slice(0,13)>=now);if(si>=0)start=si}
 if(start<0)return[];
 return h.time.slice(start,start+windowHours).map((t,j)=>{const i=start+j;return{time:t,temp:h.temperature_2m?.[i],feels:h.apparent_temperature?.[i],code:h.weather_code?.[i],wind:h.wind_speed_10m?.[i],gust:h.wind_gusts_10m?.[i],dir:h.wind_direction_10m?.[i],rain:h.precipitation?.[i],prob:h.precipitation_probability?.[i],cloud:h.cloud_cover?.[i]}});
}
function renderHourly(){
 plotted=hourlyRows();const rows=plotted;
 setText("hourly-subtitle",rows.length?t("{0} ob {1}",dateFormat(rows[0].time,true),time(rows[0].time))+" – "+t("{0} ob {1}",dateFormat(rows[rows.length-1].time),time(rows[rows.length-1].time)):t("Ni podatkov za izbrano obdobje"));
 $("hourly-cards").innerHTML=rows.length?rows.filter((_,i)=>i%3===0).map(r=>'<div class="hour-item"><span>'+dateFormat(r.time)+'</span><span>'+time(r.time)+'</span><span class="icon" aria-label="'+wx(r.code)[1]+'">'+wx(r.code,!afterDark(r.time))[0]+'</span><strong>'+value(r.temp,"°")+'</strong><span>'+bearing(r.dir)+wind(r.wind)+' '+unitLabel()+'</span><span class="hour-rain">☂ '+value(r.rain," mm",1)+'</span></div>').join(""):'<p class="caption">'+t("Urna napoved še ni razpoložljiva.")+'</p>';
 drawChart();
}
function chartSeries(rows){
 const windVal=v=>isNum(v)?v/(unit==="kn"?1.852:1):null;
 if(metric==="wind")return{series:[{name:t("Veter"),color:chartColor("--chart-1","#147fa2"),vals:rows.map(r=>windVal(r.wind))},{name:t("Sunki"),color:chartColor("--chart-2","#d48a34"),vals:rows.map(r=>windVal(r.gust))}],label:unitLabel(),baseZero:true};
 if(metric==="rain")return{series:[{name:t("Padavine"),color:chartColor("--chart-rain","#238ab2"),vals:rows.map(r=>r.rain)}],label:"mm",baseZero:true,bars:true};
 if(metric==="cloud")return{series:[{name:t("Oblačnost"),color:chartColor("--chart-low","#6b8999"),vals:rows.map(r=>r.cloud)}],label:"%",baseZero:true,max:100};
 return{series:[{name:t("Temperatura"),color:chartColor("--chart-1","#197c9d"),vals:rows.map(r=>r.temp)},{name:t("Občutek"),color:chartColor("--chart-low","#87a8b4"),vals:rows.map(r=>r.feels)}],label:"°C"};
}
function drawChart(){
 const canvas=$("chart"),rect=canvas.getBoundingClientRect();const w=rect.width,h=rect.height;if(w<40||h<80)return;
 const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
 ctx.font="11px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";ctx.textBaseline="middle";
 const rows=plotted;if(!rows.length){ctx.fillStyle=chartColor("--chart-ink","#72838d");ctx.textAlign="center";ctx.fillText(t("Čakam na podatke …"),w/2,h/2);chartLayout=null;return}
 const spec=chartSeries(rows),all=spec.series.flatMap(s=>s.vals).filter(isNum);
 if(!all.length){ctx.fillStyle=chartColor("--chart-ink","#72838d");ctx.textAlign="center";ctx.fillText(t("Ni podatkov za izbrano obdobje"),w/2,h/2);chartLayout=null;return}
 let min=spec.baseZero?0:Math.floor(Math.min(...all)-1),max=spec.max??Math.ceil(Math.max(...all)+1);if(max<=min)max=min+1;
 const left=44,right=12,top=23,bottom=29,pw=w-left-right,ph=h-top-bottom,x=i=>left+(rows.length===1?.5:i/(rows.length-1))*pw,y=v=>top+ph-(v-min)/(max-min)*ph;
 ctx.save();ctx.fillStyle=chartColor("--night-band","#e8edf7");
 rows.forEach((row,i)=>{
  if(afterDark(row.time)){
   const a=i?(x(i-1)+x(i))/2:left,b=i+1<rows.length?(x(i)+x(i+1))/2:left+pw;
   ctx.fillRect(a,top,b-a,ph)
  }
 });ctx.restore();
 ctx.lineWidth=1;ctx.strokeStyle=chartColor("--chart-grid","#e4edf1");ctx.fillStyle=chartColor("--chart-ink","#667b86");ctx.textAlign="right";
 for(let j=0;j<=4;j++){const v=min+(max-min)*j/4;const yy=y(v);ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(w-right,yy);ctx.stroke();ctx.fillText(number(v,spec.label==="mm"?1:0),left-7,yy)}
 ctx.textAlign="left";ctx.fillText(spec.label,3,7);
 const ticks=Math.min(w<450?4:7,rows.length);for(let n=0;n<ticks;n++){let i=Math.round(n*(rows.length-1)/Math.max(ticks-1,1));ctx.textAlign=n===0?"left":n===ticks-1?"right":"center";const text=(rows.length>24?dateFormat(rows[i].time)+" ":"")+time(rows[i].time);ctx.fillText(text,x(i),h-bottom+16)}
 spec.series.forEach((s,si)=>{ctx.strokeStyle=s.color;ctx.fillStyle=s.color;
  if(spec.bars){const bw=Math.max(2,pw/rows.length*.7);s.vals.forEach((v,i)=>{if(isNum(v)&&v>0)ctx.fillRect(x(i)-bw/2,y(v),bw,y(0)-y(v))})}
  else {ctx.beginPath();let started=false;s.vals.forEach((v,i)=>{if(!isNum(v)){started=false;return}if(!started){ctx.moveTo(x(i),y(v));started=true}else ctx.lineTo(x(i),y(v))});ctx.lineWidth=si===0?2.5:2;ctx.stroke();s.vals.forEach((v,i)=>{if(isNum(v)&&i%Math.max(1,Math.floor(rows.length/12))===0){ctx.beginPath();ctx.arc(x(i),y(v),2.5,0,Math.PI*2);ctx.fill()}})}
 });
 let lx=w-right;ctx.textAlign="right";spec.series.slice().reverse().forEach(s=>{ctx.fillStyle=chartColor("--chart-ink","#536976");ctx.fillText(s.name,lx,7);lx-=ctx.measureText(s.name).width+8;ctx.fillStyle=s.color;ctx.fillRect(lx-10,4,8,6);lx-=25});
 chartLayout={rows,spec,left,right,pw,w};
 canvas.setAttribute("aria-label",t("{0}, od {1} do {2} ({3})",spec.series.map(s=>s.name).join(", "),dateFormat(rows[0].time,true)+" "+time(rows[0].time),dateFormat(rows[rows.length-1].time,true)+" "+time(rows[rows.length-1].time),spec.label));
 setText("chart-summary",spec.series.map(s=>{const v=s.vals.filter(isNum);return v.length?s.name+": "+number(Math.min(...v),spec.label==="mm"?1:0)+"–"+number(Math.max(...v),spec.label==="mm"?1:0)+" "+spec.label:s.name+": ni podatka"}).join(" · "));
}
function renderSea(stale=false){if(!marine)return;const c=marine.current||{},d=marine.daily||{};
 setText("sea-temp",value(c.sea_surface_temperature," °C",1));setText("sea-height",value(c.wave_height," m",2));setText("sea-period",value(c.wave_period," s",1));setText("sea-direction",direction(c.wave_direction)[0]+" "+value(c.wave_direction,"°"));$("sea-direction").insertAdjacentHTML("afterbegin",bearing(c.wave_direction));
 const vals=(d.wave_height_max||[]).filter(isNum);const max=Math.max(1,...vals);
 $("sea-forecast").innerHTML=(d.time||[]).map((date,i)=>{const v=d.wave_height_max?.[i];return '<div class="sea-day"><span>'+dateFormat(date)+'<small>'+bearing(d.wave_direction_dominant?.[i])+direction(d.wave_direction_dominant?.[i])[0]+'</small></span><div class="sea-track"><span style="width:'+(isNum(v)?Math.max(0,Math.min(100,v/max*100)):0)+'%"></span></div><b>'+value(v," m",1)+'<small>'+value(d.wave_period_max?.[i]," s",1)+'</small></b></div>'}).join("")||'<p class="caption">'+t("Ni morskih podatkov za prihodnje dni.")+'</p>';
 setText("sea-note",(stale?t("Shranjeni podatki.")+" ":"")+t("Modelna napoved na bližnji morski mrežni točki. Ne prikazuje natančnih razmer v pristanišču."));pagEvent("sea");
}
function renderModels(){if(!modelResults.length)return;setText("model-date",selectedDay?dateFormat(selectedDay,true):t("Izberi datum"));
 const comp=[];$("model-body").innerHTML=modelResults.map(m=>{const d=m.data?.daily,idx=d?.time?.indexOf(selectedDay)??-1;if(idx<0)return '<tr><td><strong>'+m.name+'</strong><br><span class="caption">'+t(m.desc)+'</span></td><td colspan="3" class="quiet">'+t("Ni podatka")+'</td></tr>';
 const lo=d.temperature_2m_min?.[idx],hi=d.temperature_2m_max?.[idx],rain=d.precipitation_sum?.[idx],gust=d.wind_gusts_10m_max?.[idx];comp.push({hi,rain,gust});
 return '<tr><td><strong>'+m.name+'</strong><br><span class="caption">'+t(m.desc)+(m.stale?" · "+t("shranjeno"):"")+'</span></td><td>'+value(lo,"°")+" / "+value(hi,"°")+'</td><td class="rain-value">'+value(rain," mm",1)+'</td><td class="'+(gust>=60?"gust-high":"")+'">'+wind(gust)+' '+unitLabel()+'</td></tr>'
 }).join("");
 const range=(key,formatter)=>{const v=comp.map(x=>x[key]).filter(isNum);return v.length>1?formatter(Math.min(...v))+"–"+formatter(Math.max(...v)):null};
 const spread=[[t("najvišja temperatura"),range("hi",v=>value(v,"°"))],[t("padavine"),range("rain",v=>value(v," mm",1))],[t("sunki"),range("gust",v=>wind(v)+" "+unitLabel())]].filter(x=>x[1]).map(x=>x[0]+" "+x[1]).join(" · ");
 setText("model-note",spread?t("Razpon med modeli: {0}. Razpon ni interval statistične verjetnosti.",spread):t("Za izbrani datum ni dovolj ločenih modelnih podatkov. Največ 7 dni vnaprej."));pagEvent("models");
}
$("location").addEventListener("change",e=>selectLocation(e.target.value));
$("refresh").addEventListener("click",()=>load(true));
window.addEventListener("online",()=>load(true));
window.addEventListener("offline",()=>{if(forecast)setStatus(t("Brez povezave · prikazani so zadnji pridobljeni podatki"),"warn")});
function chooseDay(date,scroll=true){if(!forecast?.daily?.time?.includes(date))return;selectedDay=date;renderDays();renderHourly();renderModels();if(scroll)$("napoved").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});}
$("forecast-body").addEventListener("click",e=>{const b=e.target.closest("[data-date]");if(b)chooseDay(b.dataset.date)});
document.querySelectorAll("[data-unit]").forEach(b=>b.addEventListener("click",()=>{unit=b.dataset.unit;save("pag-unit",unit);document.querySelectorAll("[data-unit]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.unit===unit)));document.querySelectorAll(".wind-unit").forEach(x=>x.textContent=unitLabel());renderForecast();renderModels()}));
document.querySelectorAll("[data-metric]").forEach(b=>b.addEventListener("click",()=>{metric=b.dataset.metric;document.querySelectorAll("[data-metric]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.metric===metric)));drawChart()}));
document.querySelectorAll("[data-window]").forEach(b=>b.addEventListener("click",()=>{windowHours=Number(b.dataset.window);document.querySelectorAll("[data-window]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.window===String(windowHours))));renderHourly()}));
const canvas=$("chart"),tip=$("chart-tip");canvas.addEventListener("pointermove",e=>{if(!chartLayout)return;const {rows,spec,left,pw,w}=chartLayout;const box=canvas.getBoundingClientRect();const i=Math.max(0,Math.min(rows.length-1,Math.round((e.clientX-box.left-left)/pw*(rows.length-1))));tip.textContent=dateFormat(rows[i].time)+" "+time(rows[i].time)+" · "+spec.series.map(s=>s.name+" "+value(s.vals[i]," "+spec.label,spec.label==="mm"?1:0)).join(" · ");tip.hidden=false;tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,e.clientX-box.left+12))+"px"});canvas.addEventListener("pointerleave",()=>{tip.hidden=true});new ResizeObserver(drawChart).observe(canvas);
document.querySelectorAll("[data-unit]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.unit===unit)));document.querySelectorAll(".wind-unit").forEach(x=>x.textContent=unitLabel());
populateLocation();load(false,true);let refreshTimer;
function scheduleForecast(){
 clearTimeout(refreshTimer);
 if(!document.hidden)refreshTimer=setTimeout(()=>{load(false);scheduleForecast()},900000);
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)load(false);scheduleForecast()});
scheduleForecast();
