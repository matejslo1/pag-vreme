"use strict";
(() => {
  const ui=id=>document.getElementById(id);
  const css=(key,fallback)=>getComputedStyle(document.documentElement).getPropertyValue(key).trim()||fallback;
  let map=null, baseLayer=null, markers={}, dots={}, mapValues={}, mapStamp=null, mapStale=false, mapPending=null, layer="wind", radarLayer=null;
  let radarFrames=[],radarIndex=0,radarHost="",radarAt=0,radarTimer=null,radarPending=null,modelMetric="temp";
  let scope=scopeFor(places[place]), placesList=[],mapStep=0,mapPlay=null, mapGeneration=0, mapKey="",satLayer=null, pickPoint=false;
  const scopeNames={pag:"Pag",si:t("Slovenija"),hr:t("Hrvaška"),islands:t("Jadranski otoki"),all:t("Slovenija in Hrvaška")};
  const regionalHourly="temperature_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,cloud_cover";
  function scopePoints(){const p=places[place],ids=[...scopeIds[scope]];if(!ids.includes(place)&&(scope==="all"||scope===scopeFor(p)))ids.push(place);return ids}
  placesList=scopePoints();
  const mapField="temperature_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,cloud_cover";
  const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const modelColors=["--chart-1","--chart-2","--chart-3"];
  const fallbackColors=["#127d9e","#b98025","#7867b8"];
  const layoutByCanvas=new Map();
  function setText(id,val){const e=ui(id);if(e)e.textContent=val}
  function setTheme(theme){
    const dark=theme==="dark";
    document.documentElement.dataset.theme=dark?"dark":"light";
    ui("theme-toggle").setAttribute("aria-pressed",String(dark));ui("theme-toggle").setAttribute("aria-label",dark?t("Preklopi svetli način"):t("Preklopi temni način"));
    setText("theme-icon",dark?"☀":"☾");save("pag-theme",dark?"dark":"light");
    document.querySelector('meta[name="theme-color"]').setAttribute("content",dark?"#162a36":"#123c51");
    drawChart();drawDaily();drawModels();
  }
  const savedTheme=stored("pag-theme");
  setTheme(savedTheme==="dark"||savedTheme==="light"?savedTheme:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
  ui("theme-toggle").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));

  // Map: actual model output at six named locations, never interpolated into a fabricated grid.
  function choosePlace(key){
    if(!places[key]||key===place)return;
    selectLocation(key);
  }
  function arrowColor(kmh){return kmh>=50?"#c45b26":kmh>=30?"#ca8726":"#147d9a"}
  function arrow(deg,kmh){if(!isNum(deg))return '<span class="marker-symbol">—</span>';return '<span class="marker-arrow" aria-hidden="true" style="--rotation:'+((deg+180)%360)+'deg;--arrow-color:'+arrowColor(kmh)+'">↑</span>'}
  function mapValue(c){
    if(layer==="wind")return{v:wind(c?.wind_speed_10m)+" "+unitLabel(),short:wind(c?.wind_speed_10m),sub:direction(c?.wind_direction_10m)[0]+" · "+t("sunki {0}",wind(c?.wind_gusts_10m)),icon:arrow(c?.wind_direction_10m,c?.wind_speed_10m),warn:c?.wind_gusts_10m>=60};
    if(layer==="rain")return{v:value(c?.precipitation," mm",1),short:value(c?.precipitation," mm",1),sub:mapStep?t("Urna vsota"):t("15-min interval"),icon:'<span class="marker-symbol">☂</span>'};
    if(layer==="cloud")return{v:value(c?.cloud_cover,"%"),short:value(c?.cloud_cover,"%"),sub:t("Oblačnost"),icon:"☁"};
    if(layer==="sat")return{v:"—",short:"",sub:t("Satelitski posnetek"),icon:""};
    if(layer==="radar")return{v:value(c?.precipitation," mm",1),short:"",sub:t("Modelne padavine"),icon:'<span class="marker-symbol">☂</span>'};
    const w=wx(c?.weather_code,c?.is_day!==0);
    return{v:value(c?.temperature_2m,"°C"),short:value(c?.temperature_2m,"°"),sub:w[1],icon:'<span class="marker-symbol">'+w[0]+'</span>'};
  }
  function markerMarkup(key){
    const c=mapAt(key),p=places[key],v=mapValue(c);
    // Opposite label offsets keep two closely spaced towns legible; dots mark coordinates.
    const offs=key==="mandre"?[-38,5]:key==="kolan"?[38,-14]:key==="marina-simuni"?[45,20]:[0,-6];
    const main=["radar","sat"].includes(layer)?esc(p.name):v.short;
    return '<div class="marker-pill'+(key===place?" selected":"")+'" style="margin-left:'+offs[0]+'px;margin-top:'+offs[1]+'px" aria-label="'+esc(p.name)+' '+v.v+'">'+(["radar","sat"].includes(layer)?"":v.icon)+'<span><strong class="'+(v.warn?"marker-warn":"")+'">'+main+'</strong>'+(["radar","sat"].includes(layer)?"":'<small>'+esc(p.name)+'</small>')+'</span></div>';
  }
  function mapAt(key){
    const d=mapValues[key];if(!d)return null;if(!mapStep)return d.current;
    const h=d.hourly||{},now=d.current?.time?.slice(0,13);const i=h.time?.findIndex(t=>t.slice(0,13)>=now);
    if(i==null||i<0)return null;return Object.fromEntries([...regionalHourly.split(","),"time"].map(f=>[f,h[f]?.[i+mapStep]]));
  }
  function dotColor(c){if(layer==="temp"){const t=c?.temperature_2m;if(!isNum(t))return "#8796a2";return "hsl("+Math.max(0,Math.min(240,230-(t+5)*5.5))+" 80% 47%)"}
    if(layer==="rain")return isNum(c?.precipitation)&&c.precipitation>0?"hsl("+Math.max(185,230-c.precipitation*5)+" 85% 50%)":"#b9c9d2";
    if(layer==="cloud")return "hsl(220 13% "+(95-(c?.cloud_cover||0)*.55)+"%)";
    return arrowColor(c?.wind_speed_10m);
  }
  function fitScope(){if(map&&placesList.length)map.fitBounds(L.latLngBounds(placesList.map(k=>[places[k].lat,places[k].lon])),{padding:[35,35],animate:false,maxZoom:scope==="pag"?11:9})}
  function activateScope(next,force=false){if(!scopeIds[next])return;scope=next;placesList=scopePoints();mapStamp=null;mapValues={};mapGeneration++;mapKey=placesList.join(",");document.querySelectorAll("[data-scope]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.scope===scope)));setText("map-title",t("Vremenski zemljevid · {0}",scopeNames[scope]));renderMap();fitScope();loadMap(force)}
  function ensureScope(){
    const next=scopeFor(places[place]);if(next!==scope&&!placesList.includes(place)){activateScope(next);return}
    const desired=scopePoints();if(desired.join(",")!==placesList.join(",")){activateScope(scope);return}renderMap();
  }
  function drawMapMarkers(){
    if(!map)return;
    Object.keys(markers).filter(k=>!placesList.includes(k)).forEach(k=>{map.removeLayer(markers[k]);map.removeLayer(dots[k]);delete markers[k];delete dots[k]});
    placesList.forEach(key=>{
      const p=places[key],c=mapAt(key), val=mapValue(c);
      if(!dots[key]){
        dots[key]=L.circleMarker([p.lat,p.lon],{radius:layer==="temp"||layer==="rain"||layer==="cloud"?24:4,color:"#fff",weight:1,fillColor:dotColor(c),fillOpacity:.42,interactive:false}).addTo(map);
        markers[key]=L.marker([p.lat,p.lon],{icon:L.divIcon({className:"pag-marker",iconSize:[1,1],iconAnchor:[0,0],html:markerMarkup(key)}),title:p.name,keyboard:true,zIndexOffset:key===place?1000:0}).addTo(map).on("click",()=>choosePlace(key));
      }else{
        markers[key].setIcon(L.divIcon({className:"pag-marker",iconSize:[1,1],iconAnchor:[0,0],html:markerMarkup(key)}));
        markers[key].setZIndexOffset(key===place?1000:0);
        dots[key].setStyle({fillColor:dotColor(c),radius:["temp","rain","cloud"].includes(layer)?24:key===place?5:3.5,fillOpacity:["temp","rain","cloud"].includes(layer)?.63:1});
      }
      const el=markers[key].getElement();if(el)el.setAttribute("aria-label",p.name+": "+val.v+". "+t("Izberi kraj"));
    });
  }
  function renderMap(){
    ui("weather-map").classList.toggle("map-photo",["radar","sat"].includes(layer));
    const labels={wind:t("Veter"),temp:t("Temperatura"),rain:t("Padavine"),cloud:t("Oblaki"),radar:t("Radarske slike"),sat:t("Satelit")};
    setText("map-current-label",labels[layer]);
    setText("map-legend",layer==="wind"?t("Animirane črte: približek smeri in hitrosti vetra po najbližjih modelnih točkah. Kratice kažejo, od kod veter prihaja."):layer==="temp"?t("Obarvane točke: hladno (modro) → toplo (rdeče)."):layer==="rain"?t("Obarvane točke: modelne padavine; 15-min trenutna vrednost ali urna vsota napovedi."):layer==="cloud"?t("Obarvane točke: delež oblačnosti 0–100 %."):layer==="sat"?t("Satelitski dnevni posnetek; izberi datum."):t("Radar je pretekla padavinska slika. Krajevne vrednosti so ločene modelne ocene."));
    setText("map-scale",layer==="wind"?t("Animacija je shematska med modelnimi točkami, ne natančen vetrovni raster."):layer==="rain"?t("Svetlo: brez modelnih padavin · modro: padavine."):layer==="temp"?t("Modra: hladno · zelena/rumena: milejše · rdeča: toplo."):layer==="cloud"?t("Svetlo: malo oblakov · temno: več oblakov."):t("Modelne točke."));
    ui("step-back").disabled=mapStep===0;ui("step-next").disabled=mapStep===48;
    ui("map-time").style.setProperty("--progress",mapStep/48*100+"%");
    const sample=mapAt(placesList.find(k=>mapAt(k))||placesList[0]);setText("map-time-label",mapStep?(sample?.time?dateFormat(sample.time)+" "+time(sample.time):"+"+mapStep+" h"):t("Trenutno"));
    ui("map-locations").innerHTML=placesList.map(key=>{
      const c=mapAt(key), p=places[key],v=mapValue(c), w=wx(c?.weather_code,c?.is_day!==0);
      return '<button type="button" class="map-place'+(key===place?' active':'')+'" data-map-place="'+key+'" aria-pressed="'+(key===place)+'"><span class="map-place-name"><span class="map-wx" aria-hidden="true">'+(layer==="wind"?v.icon:w[0])+'</span>'+esc(p.name)+'</span><span class="map-place-value">'+v.v+'<small>'+v.sub+'</small></span></button>';
    }).join("");
    drawMapMarkers();scale.hidden=layer!=="temp";redrawWind();
    setText("map-status",mapStamp?t(mapStale?"Shranjeni podatki · {0}":"Modelne razmere · {0}",nowLabel(mapStamp)):t("Podatki za posamezne kraje se nalagajo …"));
  }
  function initializeMap(){
    if(typeof L==="undefined"){ui("map-unavailable").hidden=false;return}
    try{
      map=L.map("weather-map",{zoomAnimation:!reduceMotion.matches,fadeAnimation:!reduceMotion.matches,markerZoomAnimation:!reduceMotion.matches,scrollWheelZoom:false,zoomControl:true,attributionControl:true,minZoom:6,maxZoom:16,preferCanvas:true});
      const tileConfig={url:"https://tile.openstreetmap.org/{z}/{x}/{y}.png",options:{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',className:"base-map-tiles",updateWhenIdle:true}};
      let loaded=false;
      baseLayer=L.tileLayer(tileConfig.url,tileConfig.options).on("tileload",()=>{loaded=true;ui("map-unavailable").hidden=true}).on("tileerror",()=>{if(!loaded)ui("map-unavailable").hidden=false}).addTo(map);
      const points=placesList.map(key=>[places[key].lat,places[key].lon]);
      map.fitBounds(L.latLngBounds(points),{padding:[35,35],animate:false,maxZoom:11});
      map.on("click",e=>{if(!pickPoint)return;const id=registerPoint({name:t("Točka")+" "+e.latlng.lat.toFixed(3)+", "+e.latlng.lng.toFixed(3),lat:e.latlng.lat,lon:e.latlng.lng});pickPoint=false;ui("pick-point").setAttribute("aria-pressed","false");if(id)selectLocation(id);else setText("map-status",t("Izberi točko na območju Slovenije ali Hrvaške."))});
      map.attributionControl.setPrefix("Leaflet");
      const compact=()=>ui("weather-map").classList.toggle("compact-map",map.getZoom()<=8);map.on("zoomend",compact);map.on("moveend resize",redrawWind);compact();
      drawMapMarkers();
      new ResizeObserver(()=>map?.invalidateSize({pan:false})).observe(ui("weather-map"));
    }catch(e){ui("map-unavailable").hidden=false;map=null}
  }
  async function loadMap(force=false){
    const generation=mapGeneration,ids=[...placesList],key=ids.join(","),ck="adria-map-v3:"+scope+":"+key;
    if(mapPending?.key===key)return mapPending.promise;
    if(!force&&mapStamp&&Date.now()-mapStamp<15*60*1000&&!mapStale){renderMap();return}
    let cached=null;try{cached=JSON.parse(stored(ck)||"null")}catch{}
    if(!force&&cached?.at&&Date.now()-cached.at<15*60*1000&&cached.data){mapStamp=cached.at;mapValues=cached.data;mapStale=false;renderMap();return}
    const promise=(async()=>{
      try{
        const q=new URLSearchParams({latitude:ids.map(k=>places[k].lat).join(","),longitude:ids.map(k=>places[k].lon).join(","),current:mapField,hourly:regionalHourly,forecast_days:"3",timezone:tz,wind_speed_unit:"kmh"});
        const response=await fetch(forecastEndpoint+"?"+q);if(!response.ok)throw Error("map weather");const data=await response.json();if(!Array.isArray(data)||data.length!==ids.length)throw Error("map weather");
        const values=Object.fromEntries(ids.map((k,i)=>[k,data[i]])),at=Date.now();save(ck,JSON.stringify({data:values,at}));
        if(generation!==mapGeneration)return;mapValues=values;mapStamp=at;mapStale=false;
      }catch(e){if(generation!==mapGeneration)return;if(cached?.data){mapValues=cached.data;mapStamp=cached.at;mapStale=true}else{mapStamp=null;mapValues={}}}
      finally{if(mapPending?.key===key)mapPending=null;if(generation===mapGeneration){renderMap();if(!mapStamp)setText("map-status",t("Krajevni podatki trenutno niso dosegljivi."))}}
    })();
    mapPending={key,promise};return promise;
  }
  document.querySelectorAll("[data-scope]").forEach(b=>b.addEventListener("click",()=>activateScope(b.dataset.scope)));
  ui("map-fit").addEventListener("click",fitScope);
  const expand=ui("map-expand");
  function expandMap(on){
    ui("zemljevid").classList.toggle("wide-map",on);
    expand.setAttribute("aria-pressed",String(on));
    expand.title=on?t("Skrči zemljevid"):t("Razširi zemljevid");
    expand.setAttribute("aria-label",expand.title);
    expand.textContent=on?"×":"⛶";
    map?.invalidateSize({pan:false});
  }
  expand.addEventListener("click",()=>expandMap(expand.getAttribute("aria-pressed")!=="true"));
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&expand.getAttribute("aria-pressed")==="true")expandMap(false)});
  for(const [id,n] of [["step-back",-1],["step-next",1]])ui(id).addEventListener("click",()=>{stopMapPlay();setMapStep(mapStep+n)});
  ui("pick-point").addEventListener("click",()=>{pickPoint=!pickPoint;ui("pick-point").setAttribute("aria-pressed",String(pickPoint));setText("map-status",pickPoint?t("Klikni na zemljevid za vremensko napoved izbrane točke."):t("Izberi območje ali kraj."))});
  function stopMapPlay(){if(mapPlay)clearInterval(mapPlay);mapPlay=null;ui("map-play").setAttribute("aria-pressed","false");setText("map-play",t("▶ Predvajaj"))}
  function setMapStep(v){mapStep=Math.max(0,Math.min(48,Number(v)||0));ui("map-time").value=String(mapStep);renderMap()}
  ui("map-time").addEventListener("input",e=>{stopMapPlay();setMapStep(e.target.value)});
  ui("map-now").addEventListener("click",()=>{stopMapPlay();setMapStep(0)});
  ui("map-play").addEventListener("click",()=>{if(reduceMotion.matches){setMapStep((mapStep+1)%49);return}if(mapPlay){stopMapPlay();return}ui("map-play").setAttribute("aria-pressed","true");setText("map-play",t("Ⅱ Premor"));mapPlay=setInterval(()=>setMapStep((mapStep+1)%49),850)});
  // Sample the nearby model vectors once per view or forecast step.
  const windCanvas=document.createElement("canvas");
  windCanvas.className="wind-overlay";windCanvas.setAttribute("aria-hidden","true");
  const region=ui("weather-map").parentElement;region.appendChild(windCanvas);
  const redrawWind=AdriaFX.watch(region,windCanvas,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    if(!map||layer!=="wind")return ()=>false;
    const reach=Math.min(260,Math.max(100,w*.38));
    const pts=placesList.map(k=>{
      const c=mapAt(k),pt=map.latLngToContainerPoint([places[k].lat,places[k].lon]);
      const a=(c?.wind_direction_10m+180)*Math.PI/180,s=c?.wind_speed_10m;
      return {x:pt.x,y:pt.y,u:Math.sin(a)*s,v:-Math.cos(a)*s};
    }).filter(p=>isNum(p.u)&&isNum(p.v)&&p.x>-reach&&p.y>-reach&&p.x<w+reach&&p.y<h+reach);
    if(!pts.some(p=>Math.hypot(p.u,p.v)>.4))return ()=>false;
    const motes=Array.from({length:Math.min(160,Math.ceil(w*h/(AdriaFX.light?6000:2500)))},()=>({x:Math.random()*w,y:Math.random()*h,life:5+Math.random()*32}));
    let last=0;
    return time=>{
      const dt=last?Math.min(2,(time-last)*25):1;last=time;
      ctx.globalCompositeOperation="destination-out";ctx.fillStyle="rgba(0,0,0,.165)";ctx.fillRect(0,0,w,h);
      ctx.globalCompositeOperation="source-over";ctx.strokeStyle="rgba(6,103,145,.7)";ctx.lineWidth=1.5;ctx.lineCap="round";ctx.beginPath();
      for(const p of motes){
        let u=0,v=0,sum=0;
        for(const q of pts){const rr=(p.x-q.x)**2+(p.y-q.y)**2;if(rr>reach**2)continue;const a=1/(rr+450);sum+=a;u+=a*q.u;v+=a*q.v}
        if(!sum||(p.life-=dt)<0||p.x<0||p.x>w||p.y<0||p.y>h){const q=pts[Math.floor(Math.random()*pts.length)];p.x=q.x+(Math.random()-.5)*reach*1.6;p.y=q.y+(Math.random()-.5)*reach*1.6;p.life=25+Math.random()*40;continue}
        const step=(time===0?.37:dt*.104)/sum;
        ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+=u*step,p.y+=v*step);
      }
      ctx.stroke();return true
    };
  },()=>{stopMapPlay();radarStop()});
  const scale=document.createElement("div");scale.className="thermal-key";
  scale.innerHTML=[-5,5,15,25,35].map(n=>"<span>"+value(n,"°")+"</span>").join("");
  region.appendChild(scale);
  reduceMotion.addEventListener("change",()=>{if(reduceMotion.matches){radarStop();stopMapPlay()}});

  ui("map-locations").addEventListener("click",e=>{const b=e.target.closest("[data-map-place]");if(b)choosePlace(b.dataset.mapPlace)});

  // RainViewer: only published past radar frames. Free API is max native zoom 7; overscale above it.
  function radarStop(){if(radarTimer){clearInterval(radarTimer);radarTimer=null}ui("radar-play").setAttribute("aria-pressed","false");setText("radar-play",t("▶ Predvajaj"))}
  function removeRadar(){radarStop();if(radarLayer&&map){map.removeLayer(radarLayer);radarLayer=null}}
  function showRadarFrame(i){
    if(layer!=="radar"||!map||!radarFrames.length)return;
    radarIndex=Math.max(0,Math.min(radarFrames.length-1,Number(i)||0));
    const f=radarFrames[radarIndex];ui("radar-time").value=String(radarIndex);
    setText("radar-stamp",nowLabel(f.time*1000));
    if(radarLayer){map.removeLayer(radarLayer);radarLayer=null}
    const url=radarHost+f.path+"/256/{z}/{x}/{y}/2/1_1.png";
    radarLayer=L.tileLayer(url,{opacity:.78,maxNativeZoom:7,maxZoom:18,updateWhenIdle:true,keepBuffer:0,zIndex:400,attribution:'Radar: <a href="https://www.rainviewer.com/">RainViewer</a>'});
    let failed=false;
    radarLayer.on("tileerror",()=>{failed=true;setText("radar-status",t("Del radarske slike ni dosegljiv. To ne pomeni, da ni padavin; preveri uradni radar DHMZ."))});
    radarLayer.on("load",()=>{if(!failed)setText("radar-status",t("RainViewer · pretekli radarski posnetek; regionalna ločljivost. Čas označuje nastanek slike."))});
    radarLayer.addTo(map);
  }
  async function loadRadar(force=false){
    if(radarPending)return radarPending;
    if(!force&&radarFrames.length&&Date.now()-radarAt<5*60*1000){showRadarFrame(radarFrames.length-1);return}
    let cache=null;try{cache=JSON.parse(stored("pag-radar-v1")||"null")}catch{}
    function assign(d,at){if(!d||!/^https:\/\/tilecache\.rainviewer\.com\/?$/.test(d.host||""))throw Error("invalid radar host");const frames=(d.radar?.past||[]).filter(f=>isNum(f.time)&&/^\/v2\/radar\/[A-Za-z0-9_-]+$/.test(f.path));if(!frames.length)throw Error("no radar");radarHost=d.host.replace(/\/$/,"");radarFrames=frames;radarAt=at;ui("radar-time").max=String(frames.length-1);ui("radar-time").disabled=false;ui("radar-play").disabled=false;ui("radar-latest").disabled=false;showRadarFrame(frames.length-1)}
    if(!force&&cache?.data&&Date.now()-cache.at<5*60*1000){try{assign(cache.data,cache.at);return}catch{}}
    setText("radar-status",t("Pridobivam radarske posnetke …"));ui("radar-play").disabled=true;ui("radar-latest").disabled=true;ui("radar-time").disabled=true;
    radarPending=(async()=>{
      try{const response=await fetch("https://api.rainviewer.com/public/weather-maps.json");if(!response.ok)throw Error("radar");const d=await response.json();const at=Date.now();assign(d,at);save("pag-radar-v1",JSON.stringify({data:d,at}))}
      catch(e){if(cache?.data){try{assign(cache.data,cache.at);setText("radar-status",t("Uporabljam shranjene radarske posnetke. Preveri čas slike."))}catch{setText("radar-status",t("Radar trenutno ni dosegljiv. Uporabi povezavo na uradni DHMZ."))}}else setText("radar-status",t("Radar trenutno ni dosegljiv. Uporabi povezavo na uradni DHMZ."))}
      finally{radarPending=null}
    })();
    return radarPending;
  }
  function satDate(offset=2){const d=new Date();d.setUTCDate(d.getUTCDate()-offset);return d.toISOString().slice(0,10)}
  ui("sat-date").value=satDate();ui("sat-date").max=satDate(0);ui("sat-date").min="2018-01-01";
  function removeSat(){if(satLayer&&map){map.removeLayer(satLayer);satLayer=null}}
  function showSat(){if(!map||layer!=="sat")return;removeSat();const date=ui("sat-date").value;if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    setText("sat-status",t("Pridobivam posnetek {0} …",date));
    satLayer=L.tileLayer("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/"+date+"/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg",{maxNativeZoom:9,maxZoom:18,opacity:.88,zIndex:350,attribution:'<a href="https://worldview.earthdata.nasa.gov/">NASA GIBS · VIIRS NOAA-20</a>'});
    let failed=false;satLayer.on("tileerror",()=>{failed=true;setText("sat-status",t("Nekateri posnetki še niso na voljo. Izberi starejši datum."))}).on("load",()=>{if(!failed)setText("sat-status","NOAA-20 · "+date)}).addTo(map);
  }
  ui("sat-date").addEventListener("change",showSat);
  function setLayer(next){
    if(!["wind","temp","rain","cloud","radar","sat"].includes(next))return;
    if(layer==="radar"&&next!=="radar")removeRadar();if(layer==="sat"&&next!=="sat")removeSat();stopMapPlay();
    layer=next;document.querySelectorAll("[data-layer]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.layer===layer)));ui("radar-controls").hidden=layer!=="radar";ui("sat-controls").hidden=layer!=="sat";ui("forecast-map-controls").hidden=["radar","sat"].includes(layer);if(["radar","sat"].includes(layer)){mapStep=0;ui("map-time").value="0"}renderMap();
    if(layer==="radar"){if(map)loadRadar();else setText("radar-status",t("Interaktivni zemljevid ni dosegljiv. Odpri uradni radar DHMZ."))}if(layer==="sat")showSat();
  }
  document.querySelectorAll("[data-layer]").forEach(b=>b.addEventListener("click",()=>setLayer(b.dataset.layer)));
  ui("radar-time").addEventListener("input",e=>{radarStop();showRadarFrame(e.target.value)});
  ui("radar-latest").addEventListener("click",()=>{radarStop();showRadarFrame(radarFrames.length-1)});
  ui("radar-play").addEventListener("click",()=>{
    if(!radarFrames.length)return;if(reduceMotion.matches){showRadarFrame((radarIndex+1)%radarFrames.length);return}if(radarTimer){radarStop();return}
    if(radarIndex===radarFrames.length-1)showRadarFrame(0);
    ui("radar-play").setAttribute("aria-pressed","true");setText("radar-play",t("Ⅱ Premor"));
    radarTimer=setInterval(()=>showRadarFrame((radarIndex+1)%radarFrames.length),1800);
  });
  document.addEventListener("visibilitychange",()=>{if(document.hidden){radarStop();stopMapPlay()}});

  // Compact responsive, theme-aware charts rendered from the actual daily arrays.
  function plot(canvas,dates,series,opts={}){
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;if(w<40||h<70)return;
    const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
    canvas.nextElementSibling.hidden=true;
    const ink=css("--chart-ink","#617986"),grid=css("--chart-grid","#dce8ee");
    ctx.font="11px -apple-system,BlinkMacSystemFont,Arial,sans-serif";ctx.textBaseline="middle";
    const vals=series.flatMap(x=>x.values).filter(isNum);
    if(!dates.length||!vals.length){ctx.fillStyle=ink;ctx.textAlign="center";ctx.fillText(t("Podatki trenutno niso na voljo"),w/2,h/2);layoutByCanvas.delete(canvas);return}
    let min=opts.zero?0:Math.floor(Math.min(...vals)-1),max=Math.ceil(Math.max(...vals)+1);if(max<=min)max=min+1;
    const left=41,right=12,top=13,bottom=28,pw=w-left-right,ph=h-top-bottom,x=i=>left+(dates.length>1?i/(dates.length-1):.5)*pw,y=v=>top+ph-(v-min)/(max-min)*ph;
    // Fill only continuous high/low pairs, avoiding any gap in observations.
    if(canvas.id==="daily-chart"){
      const [high,low]=series.map(s=>s.values);
      const band=ctx.createLinearGradient(0,top,0,top+ph);
      band.addColorStop(0,css("--chart-high","#df9640"));band.addColorStop(1,css("--chart-low","#5c8ca7"));
      ctx.save();ctx.globalAlpha=.16;ctx.fillStyle=band;
      for(let i=1;i<dates.length;i++){
        if(![high[i-1],low[i-1],high[i],low[i]].every(isNum))continue;
        ctx.beginPath();ctx.moveTo(x(i-1),y(high[i-1]));ctx.lineTo(x(i),y(high[i]));ctx.lineTo(x(i),y(low[i]));ctx.lineTo(x(i-1),y(low[i-1]));ctx.closePath();ctx.fill()
      }
      ctx.restore()
    }
    const chosen=dates.indexOf(selectedDay);
    if(chosen>=0){ctx.fillStyle=css("--surface-accent","#e8f4f6");const bw=Math.min(34,pw/Math.max(1,dates.length-1)*.8);ctx.fillRect(Math.max(left,x(chosen)-bw/2),top,Math.min(bw,w-right-Math.max(left,x(chosen)-bw/2)),ph)}
    ctx.lineWidth=1;ctx.strokeStyle=grid;ctx.fillStyle=ink;ctx.textAlign="right";
    for(let i=0;i<5;i++){const v=min+(max-min)*i/4,yy=y(v);ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(w-right,yy);ctx.stroke();ctx.fillText(number(v,opts.label==="mm"?1:0),left-6,yy)}
    ctx.textAlign="left";ctx.fillText(opts.label||"°C",3,6);
    const ticks=Math.min(dates.length,w<420?4:7);for(let n=0;n<ticks;n++){const i=Math.round(n*(dates.length-1)/Math.max(ticks-1,1));ctx.textAlign=n===0?"left":n===ticks-1?"right":"center";ctx.fillText(dateFormat(dates[i]),x(i),h-bottom+16)}
    series.forEach(s=>{
      ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineWidth=2.2;ctx.setLineDash(s.stale?[6,4]:[]);
      let active=false;ctx.beginPath();s.values.forEach((v,i)=>{if(!isNum(v)){active=false;return}if(!active){ctx.moveTo(x(i),y(v));active=true}else ctx.lineTo(x(i),y(v))});ctx.stroke();ctx.setLineDash([]);
      s.values.forEach((v,i)=>{if(isNum(v)){ctx.beginPath();ctx.arc(x(i),y(v),i===chosen?4:2.6,0,Math.PI*2);ctx.fill()}});
    });
    canvas.setAttribute("aria-label",t("{0}, od {1} do {2} ({3})",series.map(s=>s.name).join(", "),dateFormat(dates[0]),dateFormat(dates[dates.length-1]),opts.label));
    layoutByCanvas.set(canvas,{dates,left,pw,series,label:opts.label});
  }
  function drawDaily(){
    const d=forecast?.daily,dates=d?.time||[];
    plot(ui("daily-chart"),dates,[{name:t("Najvišja temperatura"),values:d?.temperature_2m_max||[],color:css("--chart-high","#df9640")},{name:t("Najnižja temperatura"),values:d?.temperature_2m_min||[],color:css("--chart-low","#5c8ca7")}],{label:"°C"});
  }
  function renderDaily(){
    const d=forecast?.daily;if(!d?.time){ui("day-cards").innerHTML="";drawDaily();return}
    const el=ui("day-cards"),scroll=el.scrollLeft,focused=document.activeElement?.dataset?.cardDate;
    const lows=d.temperature_2m_min?.filter(isNum)||[],highs=d.temperature_2m_max?.filter(isNum)||[];
    const floor=Math.min(...lows),span=Math.max(1,Math.max(...highs)-floor);
    el.innerHTML=d.time.map((date,i)=>{
      const w=wx(d.weather_code?.[i]);const hi=d.temperature_2m_max?.[i],lo=d.temperature_2m_min?.[i],rain=d.precipitation_sum?.[i],gust=d.wind_gusts_10m_max?.[i],sun=d.sunshine_duration?.[i],dir=direction(d.wind_direction_10m_dominant?.[i])[0];
      const range=isNum(hi)&&isNum(lo)?'<span aria-hidden="true" class="day-band"><i style="left:'+100*(lo-floor)/span+'%;width:'+100*(hi-lo)/span+'%"></i></span>':"";
      return '<button type="button" class="day-card" data-card-date="'+date+'" aria-pressed="'+(date===selectedDay)+'"><span class="dc-date">'+(i===0?t("Danes"):i===1?t("Jutri"):dayName(date))+'<br>'+dateFormat(date)+'</span><span class="dc-main"><span class="dc-weather" aria-hidden="true">'+w[0]+'</span><span class="dc-temp">'+value(hi,"°")+'<small>'+value(lo,"°")+'</small></span></span>'+range+'<span class="dc-condition">'+w[1]+'</span><span class="dc-info"><span class="dc-icon-rain">☂</span>'+value(rain," mm",1)+'</span><span class="dc-info"><span class="dc-icon-wind">↝</span>'+wind(gust)+' '+unitLabel()+' <small>'+dir+'</small></span><span class="dc-info"><span class="dc-icon-sun">☀</span>'+value(isNum(sun)?sun/3600:null," h",1)+'</span></button>';
    }).join("");
    el.scrollLeft=scroll;if(focused){const b=[...el.querySelectorAll("[data-card-date]")].find(x=>x.dataset.cardDate===focused);b?.focus({preventScroll:true})}
    drawDaily();
  }
  ui("day-cards").addEventListener("click",e=>{const b=e.target.closest("[data-card-date]");if(b)chooseDay(b.dataset.cardDate)});
  function drawModels(){
    const dates=Array.from(new Set(modelResults.flatMap(m=>m.data?.daily?.time||[]))).sort();
    const key=modelMetric==="rain"?"precipitation_sum":modelMetric==="gust"?"wind_gusts_10m_max":"temperature_2m_max";
    const label=modelMetric==="rain"?"mm":modelMetric==="gust"?unitLabel():"°C";
    const series=modelResults.map((m,i)=>({name:m.name,color:css(modelColors[i],fallbackColors[i]),stale:m.stale,values:dates.map(date=>{const d=m.data?.daily,v=d?.[key]?.[d?.time?.indexOf(date)];return modelMetric==="gust"&&isNum(v)?v/(unit==="kn"?1.852:1):v})}));
    plot(ui("model-chart"),dates,series,{label,zero:modelMetric!=="temp"});
  }
  document.querySelectorAll("[data-model-metric]").forEach(b=>b.addEventListener("click",()=>{modelMetric=b.dataset.modelMetric;document.querySelectorAll("[data-model-metric]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.modelMetric===modelMetric)));drawModels()}));
  [ui("daily-chart"),ui("model-chart")].forEach(canvas=>{
    const tip=canvas.nextElementSibling;
    function inspect(e){
      const l=layoutByCanvas.get(canvas);if(!l)return;
      const box=canvas.getBoundingClientRect(),at=e.clientX-box.left;
      const i=Math.max(0,Math.min(l.dates.length-1,Math.round((at-l.left)/l.pw*(l.dates.length-1))));
      tip.textContent=[dateFormat(l.dates[i],true),...l.series.map(s=>s.name+" "+value(s.values[i]," "+l.label,l.label==="mm"?1:0))].join(" · ");
      tip.hidden=false;tip.style.left=Math.max(0,Math.min(at+8,box.width-tip.offsetWidth))+"px";
    }
    canvas.addEventListener("pointermove",inspect);
    canvas.addEventListener("pointerleave",()=>{tip.hidden=true});
    canvas.addEventListener("pointercancel",()=>{tip.hidden=true});
    new ResizeObserver(()=>canvas===ui("daily-chart")?drawDaily():drawModels()).observe(canvas);canvas.addEventListener("click",e=>{const l=layoutByCanvas.get(canvas);if(!l)return;const x=e.clientX-canvas.getBoundingClientRect().left;const i=Math.max(0,Math.min(l.dates.length-1,Math.round((x-l.left)/l.pw*(l.dates.length-1))));chooseDay(l.dates[i],false)})});

  function updateWindRose(){
    const c=forecast?.current;setText("rose-speed",wind(c?.wind_speed_10m));setText("rose-unit",unitLabel());const deg=c?.wind_direction_10m;
    const sector=isNum(deg)?Math.round(((deg%360+360)%360)/45)%8:-1;
    document.querySelectorAll("[data-sector]").forEach(e=>e.classList.toggle("active",Number(e.dataset.sector)===sector));
    const code=c?.weather_code;document.querySelector(".hero").dataset.weather=!isNum(code)?"cloud":code<2?"clear":code<51?"cloud":"rain";
  }
  function riskMax(times,values){const pairs=(times||[]).slice(0,3).map((date,i)=>({date,v:values?.[i]})).filter(x=>isNum(x.v));return pairs.reduce((a,b)=>!a||b.v>a.v?b:a,null)}
  function renderRisk(){
    const d=forecast?.daily,s=marine?.daily,windRisk=riskMax(d?.time,d?.wind_gusts_10m_max),rainRisk=riskMax(d?.time,d?.precipitation_sum),waveRisk=riskMax(s?.time,s?.wave_height_max);
    let list=[];
    if(windRisk&&windRisk.v>=60)list.push(["↝",t("Močni pričakovani sunki"),dateFormat(windRisk.date)+" · "+t("do {0}",wind(windRisk.v)+" "+unitLabel())]);
    if(rainRisk&&rainRisk.v>=25)list.push(["☂",t("Več padavin"),dateFormat(rainRisk.date)+" · "+value(rainRisk.v," mm",1)]);
    if(waveRisk&&waveRisk.v>=1.5)list.push(["≋",t("Višji valovi"),dateFormat(waveRisk.date)+" · "+t("do {0}",value(waveRisk.v," m",1))]);
    ui("risk-list").innerHTML=list.length?list.map(a=>'<div class="risk-item"><span aria-hidden="true">'+a[0]+'</span><div><strong>'+a[1]+'</strong>'+a[2]+'</div></div>').join(""):windRisk&&rainRisk&&(waveRisk||!places[place].sea)?'<div class="risk-item good"><span aria-hidden="true">✓</span><div><strong>'+t("Pod nastavljenimi pragi")+'</strong>'+t("V modelu ni presežen noben od razpoložljivih prikazanih pragov. To ni zagotovilo varnih razmer.")+'</div></div>':'<p class="caption">'+t("Čakam na podatke za informativne kazalnike.")+'</p>';
    if(list.length&&(!windRisk||!rainRisk||(places[place].sea&&!waveRisk)))ui("risk-list").insertAdjacentHTML("beforeend",'<p class="caption">'+t("Nekateri podatki še niso razpoložljivi.")+'</p>');
  }

  window.addEventListener("pag:load",e=>{if(e.detail.reset)ensureScope();renderMap();loadMap(!!e.detail.force);if(layer==="radar"&&e.detail.force){radarStop();loadRadar(true)}});
  window.addEventListener("pag:blank",()=>{renderDaily();drawModels();updateWindRose();renderRisk();renderMap()});
  window.addEventListener("pag:forecast",()=>{updateWindRose();renderRisk();renderMap()});
  window.addEventListener("pag:days",renderDaily);window.addEventListener("pag:models",drawModels);window.addEventListener("pag:sea",renderRisk);
  initializeMap();activateScope(scope);renderDaily();drawModels();updateWindRose();renderRisk();
})();
