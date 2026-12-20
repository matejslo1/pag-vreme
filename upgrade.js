"use strict";
(() => {
  const ui=id=>document.getElementById(id);
  const css=(key,fallback)=>getComputedStyle(document.documentElement).getPropertyValue(key).trim()||fallback;
  let map=null, baseLayer=null, markers={}, dots={}, mapValues={}, mapStamp=null, mapStale=false, mapPending=null, layer="wind", radarLayer=null;
  let radarFrames=[],radarIndex=0,radarHost="",radarAt=0,radarTimer=null,radarPending=null,modelMetric="temp";
  const placesList=Object.keys(places);
  const mapField="temperature_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation";
  const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const modelColors=["--chart-1","--chart-2","--chart-3"];
  const fallbackColors=["#127d9e","#b98025","#7867b8"];
  const layoutByCanvas=new Map();
  function setText(id,val){const e=ui(id);if(e)e.textContent=val}
  function setTheme(theme){
    const dark=theme==="dark";
    document.documentElement.dataset.theme=dark?"dark":"light";
    ui("theme-toggle").setAttribute("aria-pressed",String(dark));ui("theme-toggle").setAttribute("aria-label",dark?"Preklopi svetli način":"Preklopi temni način");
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
    const select=ui("location");select.value=key;select.dispatchEvent(new Event("change",{bubbles:true}));
  }
  function arrowColor(kmh){return kmh>=50?"#c45b26":kmh>=30?"#ca8726":"#147d9a"}
  function arrow(deg,kmh){if(!isNum(deg))return '<span class="marker-symbol">—</span>';return '<span class="marker-arrow" aria-hidden="true" style="--rotation:'+((deg+180)%360)+'deg;--arrow-color:'+arrowColor(kmh)+'">↑</span>'}
  function mapValue(c){
    if(layer==="wind")return{v:wind(c?.wind_speed_10m)+" "+unitLabel(),short:wind(c?.wind_speed_10m),sub:direction(c?.wind_direction_10m)[0]+" · sunki "+wind(c?.wind_gusts_10m),icon:arrow(c?.wind_direction_10m,c?.wind_speed_10m),warn:c?.wind_gusts_10m>=60};
    if(layer==="rain")return{v:value(c?.precipitation," mm",1),short:value(c?.precipitation," mm",1),sub:"Trenutni interval",icon:'<span class="marker-symbol">☂</span>'};
    if(layer==="radar")return{v:value(c?.precipitation," mm",1),short:"",sub:"Modelne padavine",icon:'<span class="marker-symbol">☂</span>'};
    const w=wx(c?.weather_code,c?.is_day!==0);
    return{v:value(c?.temperature_2m,"°C"),short:value(c?.temperature_2m,"°"),sub:w[1],icon:'<span class="marker-symbol">'+w[0]+'</span>'};
  }
  function markerMarkup(key){
    const c=mapValues[key]?.current,p=places[key],v=mapValue(c);
    // Opposite label offsets keep two closely spaced towns legible; dots mark coordinates.
    const offs=key==="mandre"?[-37,9]:key==="kolan"?[37,-9]:[0,-6];
    const main=layer==="radar"?p.name:v.short;
    return '<div class="marker-pill'+(key===place?" selected":"")+'" style="margin-left:'+offs[0]+'px;margin-top:'+offs[1]+'px" aria-label="'+p.name+' '+v.v+'">'+(layer==="radar"?"":v.icon)+'<span><strong class="'+(v.warn?"marker-warn":"")+'">'+main+'</strong>'+(layer==="radar"?"":'<small>'+p.name+'</small>')+'</span></div>';
  }
  function drawMapMarkers(){
    if(!map)return;
    placesList.forEach(key=>{
      const p=places[key],c=mapValues[key]?.current, val=mapValue(c);
      if(!dots[key]){
        dots[key]=L.circleMarker([p.lat,p.lon],{radius:4,color:"#fff",weight:1.5,fillColor:"#146887",fillOpacity:1,interactive:false}).addTo(map);
        markers[key]=L.marker([p.lat,p.lon],{icon:L.divIcon({className:"pag-marker",iconSize:[1,1],iconAnchor:[0,0],html:markerMarkup(key)}),title:p.name,keyboard:true,zIndexOffset:key===place?1000:0}).addTo(map).on("click",()=>choosePlace(key));
      }else{
        markers[key].setIcon(L.divIcon({className:"pag-marker",iconSize:[1,1],iconAnchor:[0,0],html:markerMarkup(key)}));
        markers[key].setZIndexOffset(key===place?1000:0);
        dots[key].setStyle({fillColor:key===place?"#0a6893":"#408593",radius:key===place?5:3.5});
      }
      const el=markers[key].getElement();if(el)el.setAttribute("aria-label",p.name+": "+val.v+". Izberi kraj");
    });
  }
  function renderMap(){
    const labels={wind:"Veter",temp:"Temperatura",rain:"Padavine",radar:"Radarske slike"};
    setText("map-current-label",labels[layer]);
    setText("map-legend",layer==="wind"?"Puščica kaže, kam veter piha; kratica pove, od kod prihaja. Hitrosti so modelne ocene.":layer==="temp"?"Temperatura zraka na 2 m. Klikni kraj za podrobnosti.":layer==="rain"?"Količina padavin v trenutnem modelnem intervalu (15 min). Ne dnevna vsota.":"Radar je opazovana pretekla padavinska slika. Vrednosti ob krajih so ločene modelne ocene, ne radarske meritve.");
    ui("map-locations").innerHTML=placesList.map(key=>{
      const c=mapValues[key]?.current, p=places[key],v=mapValue(c), w=wx(c?.weather_code,c?.is_day!==0);
      return '<button type="button" class="map-place'+(key===place?' active':'')+'" data-map-place="'+key+'" aria-pressed="'+(key===place)+'"><span class="map-place-name"><span class="map-wx" aria-hidden="true">'+(layer==="wind"?v.icon:w[0])+'</span>'+p.name+'</span><span class="map-place-value">'+v.v+'<small>'+v.sub+'</small></span></button>';
    }).join("");
    drawMapMarkers();
    setText("map-status",mapStamp?(mapStale?"Shranjeni podatki · ":"Modelne razmere · ")+nowLabel(mapStamp):"Podatki za posamezne kraje se nalagajo …");
  }
  function initializeMap(){
    if(typeof L==="undefined"){ui("map-unavailable").hidden=false;return}
    try{
      map=L.map("weather-map",{scrollWheelZoom:false,zoomControl:true,attributionControl:true,minZoom:6,maxZoom:16,preferCanvas:true});
      const tileConfig={url:"https://tile.openstreetmap.org/{z}/{x}/{y}.png",options:{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',className:"base-map-tiles",updateWhenIdle:true}};
      let loaded=false;
      baseLayer=L.tileLayer(tileConfig.url,tileConfig.options).on("tileload",()=>{loaded=true;ui("map-unavailable").hidden=true}).on("tileerror",()=>{if(!loaded)ui("map-unavailable").hidden=false}).addTo(map);
      const points=placesList.map(key=>[places[key].lat,places[key].lon]);
      map.fitBounds(L.latLngBounds(points),{padding:[45,45],maxZoom:11});
      map.attributionControl.setPrefix("Leaflet");
      drawMapMarkers();
      new ResizeObserver(()=>map?.invalidateSize({pan:false})).observe(ui("weather-map"));
    }catch(e){ui("map-unavailable").hidden=false;map=null}
  }
  async function loadMap(force=false){
    if(mapPending)return mapPending;
    if(!force&&mapStamp&&Date.now()-mapStamp<15*60*1000&&!mapStale){renderMap();return}
    let cached=null;
    try{cached=JSON.parse(stored("pag-map-v1")||"null")}catch{}
    if(!force&&cached?.at&&Date.now()-cached.at<15*60*1000&&cached.data){mapStamp=cached.at;mapValues=cached.data;mapStale=false;renderMap();return}
    mapPending=(async()=>{
      try{
        const q=new URLSearchParams({latitude:placesList.map(k=>places[k].lat).join(","),longitude:placesList.map(k=>places[k].lon).join(","),current:mapField,forecast_days:"1",timezone:tz,wind_speed_unit:"kmh"});
        const response=await fetch(forecastEndpoint+"?"+q);if(!response.ok)throw Error("map weather");
        const data=await response.json();if(!Array.isArray(data)||data.length!==placesList.length)throw Error("map weather");
        mapValues=Object.fromEntries(placesList.map((key,i)=>[key,data[i]]));mapStamp=Date.now();mapStale=false;save("pag-map-v1",JSON.stringify({data:mapValues,at:mapStamp}));
      }catch(e){if(cached?.data){mapValues=cached.data;mapStamp=cached.at;mapStale=true}else{mapStamp=null;mapValues={}}}
      finally{mapPending=null;renderMap();if(!mapStamp)setText("map-status","Krajevni podatki trenutno niso dosegljivi. Izberi kraj za podrobno napoved.")}
    })();
    return mapPending;
  }
  ui("map-locations").addEventListener("click",e=>{const b=e.target.closest("[data-map-place]");if(b)choosePlace(b.dataset.mapPlace)});

  // RainViewer: only published past radar frames. Free API is max native zoom 7; overscale above it.
  function radarStop(){if(radarTimer){clearInterval(radarTimer);radarTimer=null}ui("radar-play").setAttribute("aria-pressed","false");setText("radar-play","▶ Predvajaj")}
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
    radarLayer.on("tileerror",()=>{failed=true;setText("radar-status","Del radarske slike ni dosegljiv. To ne pomeni, da ni padavin; preveri uradni radar DHMZ.")});
    radarLayer.on("load",()=>{if(!failed)setText("radar-status","RainViewer · pretekli radarski posnetek; regionalna ločljivost. Čas označuje nastanek slike.")});
    radarLayer.addTo(map);
  }
  async function loadRadar(force=false){
    if(radarPending)return radarPending;
    if(!force&&radarFrames.length&&Date.now()-radarAt<5*60*1000){showRadarFrame(radarFrames.length-1);return}
    let cache=null;try{cache=JSON.parse(stored("pag-radar-v1")||"null")}catch{}
    function assign(d,at){if(!d||!/^https:\/\/tilecache\.rainviewer\.com\/?$/.test(d.host||""))throw Error("invalid radar host");const frames=(d.radar?.past||[]).filter(f=>isNum(f.time)&&/^\/v2\/radar\/[A-Za-z0-9_-]+$/.test(f.path));if(!frames.length)throw Error("no radar");radarHost=d.host.replace(/\/$/,"");radarFrames=frames;radarAt=at;ui("radar-time").max=String(frames.length-1);ui("radar-time").disabled=false;ui("radar-play").disabled=false;ui("radar-latest").disabled=false;showRadarFrame(frames.length-1)}
    if(!force&&cache?.data&&Date.now()-cache.at<5*60*1000){try{assign(cache.data,cache.at);return}catch{}}
    setText("radar-status","Pridobivam radarske posnetke …");ui("radar-play").disabled=true;ui("radar-latest").disabled=true;ui("radar-time").disabled=true;
    radarPending=(async()=>{
      try{const response=await fetch("https://api.rainviewer.com/public/weather-maps.json");if(!response.ok)throw Error("radar");const d=await response.json();const at=Date.now();assign(d,at);save("pag-radar-v1",JSON.stringify({data:d,at}))}
      catch(e){if(cache?.data){try{assign(cache.data,cache.at);setText("radar-status","Uporabljam shranjene radarske posnetke. Preveri čas slike.")}catch{setText("radar-status","Radar trenutno ni dosegljiv. Uporabi povezavo na uradni DHMZ.")}}else setText("radar-status","Radar trenutno ni dosegljiv. Uporabi povezavo na uradni DHMZ.")}
      finally{radarPending=null}
    })();
    return radarPending;
  }
  function setLayer(next){
    if(!["wind","temp","rain","radar"].includes(next))return;
    if(layer==="radar"&&next!=="radar")removeRadar();
    layer=next;document.querySelectorAll("[data-layer]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.layer===layer)));ui("radar-controls").hidden=layer!=="radar";renderMap();
    if(layer==="radar"){if(map)loadRadar();else setText("radar-status","Interaktivni zemljevid ni dosegljiv. Odpri uradni radar DHMZ.")};
  }
  document.querySelectorAll("[data-layer]").forEach(b=>b.addEventListener("click",()=>setLayer(b.dataset.layer)));
  ui("radar-time").addEventListener("input",e=>{radarStop();showRadarFrame(e.target.value)});
  ui("radar-latest").addEventListener("click",()=>{radarStop();showRadarFrame(radarFrames.length-1)});
  ui("radar-play").addEventListener("click",()=>{
    if(!radarFrames.length)return;if(radarTimer){radarStop();return}
    if(radarIndex===radarFrames.length-1)showRadarFrame(0);
    ui("radar-play").setAttribute("aria-pressed","true");setText("radar-play","Ⅱ Premor");
    radarTimer=setInterval(()=>showRadarFrame((radarIndex+1)%radarFrames.length),1800);
  });
  document.addEventListener("visibilitychange",()=>{if(document.hidden)radarStop()});

  // Compact responsive, theme-aware charts rendered from the actual daily arrays.
  function plot(canvas,dates,series,opts={}){
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;if(w<40||h<70)return;
    const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
    const ink=css("--chart-ink","#617986"),grid=css("--chart-grid","#dce8ee");
    ctx.font="11px -apple-system,BlinkMacSystemFont,Arial,sans-serif";ctx.textBaseline="middle";
    const vals=series.flatMap(x=>x.values).filter(isNum);
    if(!dates.length||!vals.length){ctx.fillStyle=ink;ctx.textAlign="center";ctx.fillText("Podatki trenutno niso na voljo",w/2,h/2);layoutByCanvas.delete(canvas);return}
    let min=opts.zero?0:Math.floor(Math.min(...vals)-1),max=Math.ceil(Math.max(...vals)+1);if(max<=min)max=min+1;
    const left=41,right=12,top=13,bottom=28,pw=w-left-right,ph=h-top-bottom,x=i=>left+(dates.length>1?i/(dates.length-1):.5)*pw,y=v=>top+ph-(v-min)/(max-min)*ph;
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
    canvas.setAttribute("aria-label",series.map(s=>s.name).join(", ")+", "+dateFormat(dates[0])+" do "+dateFormat(dates[dates.length-1])+" "+opts.label);
    layoutByCanvas.set(canvas,{dates,left,pw});
  }
  function drawDaily(){
    const d=forecast?.daily,dates=d?.time||[];
    plot(ui("daily-chart"),dates,[{name:"Najvišja temperatura",values:d?.temperature_2m_max||[],color:css("--chart-high","#df9640")},{name:"Najnižja temperatura",values:d?.temperature_2m_min||[],color:css("--chart-low","#5c8ca7")}],{label:"°C"});
  }
  function renderDaily(){
    const d=forecast?.daily;if(!d?.time){ui("day-cards").innerHTML="";drawDaily();return}
    const el=ui("day-cards"),scroll=el.scrollLeft,focused=document.activeElement?.dataset?.cardDate;
    el.innerHTML=d.time.map((date,i)=>{
      const w=wx(d.weather_code?.[i]);const hi=d.temperature_2m_max?.[i],lo=d.temperature_2m_min?.[i],rain=d.precipitation_sum?.[i],gust=d.wind_gusts_10m_max?.[i],sun=d.sunshine_duration?.[i],dir=direction(d.wind_direction_10m_dominant?.[i])[0];
      return '<button type="button" class="day-card" data-card-date="'+date+'" aria-pressed="'+(date===selectedDay)+'"><span class="dc-date">'+(i===0?"Danes":i===1?"Jutri":dayName(date))+'<br>'+dateFormat(date)+'</span><span class="dc-main"><span class="dc-weather" aria-hidden="true">'+w[0]+'</span><span class="dc-temp">'+value(hi,"°")+'<small>'+value(lo,"°")+'</small></span></span><span class="dc-condition">'+w[1]+'</span><span class="dc-info"><span class="dc-icon-rain">☂</span>'+value(rain," mm",1)+'</span><span class="dc-info"><span class="dc-icon-wind">↝</span>'+wind(gust)+' '+unitLabel()+' <small>'+dir+'</small></span><span class="dc-info"><span class="dc-icon-sun">☀</span>'+value(isNum(sun)?sun/3600:null," h",1)+'</span></button>';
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
  [ui("daily-chart"),ui("model-chart")].forEach(canvas=>{new ResizeObserver(()=>canvas===ui("daily-chart")?drawDaily():drawModels()).observe(canvas);canvas.addEventListener("click",e=>{const l=layoutByCanvas.get(canvas);if(!l)return;const x=e.clientX-canvas.getBoundingClientRect().left;const i=Math.max(0,Math.min(l.dates.length-1,Math.round((x-l.left)/l.pw*(l.dates.length-1))));chooseDay(l.dates[i],false)})});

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
    if(windRisk&&windRisk.v>=60)list.push(["↝","Močni pričakovani sunki",dateFormat(windRisk.date)+" · do "+wind(windRisk.v)+" "+unitLabel()]);
    if(rainRisk&&rainRisk.v>=25)list.push(["☂","Več padavin",dateFormat(rainRisk.date)+" · "+value(rainRisk.v," mm",1)]);
    if(waveRisk&&waveRisk.v>=1.5)list.push(["≋","Višji valovi",dateFormat(waveRisk.date)+" · do "+value(waveRisk.v," m",1)]);
    ui("risk-list").innerHTML=list.length?list.map(a=>'<div class="risk-item"><span aria-hidden="true">'+a[0]+'</span><div><strong>'+a[1]+'</strong>'+a[2]+'</div></div>').join(""):windRisk&&rainRisk&&waveRisk?'<div class="risk-item good"><span aria-hidden="true">✓</span><div><strong>Pod nastavljenimi pragi</strong>V modelu ni presežen noben od treh prikazanih pragov. To ni zagotovilo varnih razmer.</div></div>':'<p class="caption">Čakam na podatke za informativne kazalnike.</p>';
    if(list.length&&(!windRisk||!rainRisk||!waveRisk))ui("risk-list").insertAdjacentHTML("beforeend",'<p class="caption">Nekateri podatki še niso razpoložljivi.</p>');
  }

  window.addEventListener("pag:load",e=>{renderMap();loadMap(!!e.detail.force);if(layer==="radar"&&e.detail.force){radarStop();loadRadar(true)}});
  window.addEventListener("pag:blank",()=>{renderDaily();drawModels();updateWindRose();renderRisk();renderMap()});
  window.addEventListener("pag:forecast",()=>{updateWindRose();renderRisk();renderMap()});
  window.addEventListener("pag:days",renderDaily);window.addEventListener("pag:models",drawModels);window.addEventListener("pag:sea",renderRisk);
  initializeMap();renderMap();loadMap();renderDaily();drawModels();updateWindRose();renderRisk();
})();
