"use strict";
// A single visibility-aware canvas scheduler. Nothing ticks in the background.
const AdriaFX=(()=>{
 const motion=matchMedia("(prefers-reduced-motion: reduce)");
 const light=navigator.hardwareConcurrency<=4||navigator.connection?.saveData;
 const views=new Map(), listeners=new Set();
 const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
 const enabled=()=>!document.hidden&&!motion.matches;
 const io=new IntersectionObserver(entries=>{
   for(const e of entries){const v=views.get(e.target);v.visible=e.isIntersecting;refresh(v)}
 });
 const resize=new ResizeObserver(entries=>{for(const e of entries)refresh(views.get(e.target))});
 function refresh(v){
   if(!v)return;
   cancelAnimationFrame(v.frame);v.frame=0;
   const active=v.visible&&enabled();
   v.el.classList.toggle("fx-live",active);
   if(!active)v.stop?.();
   if(!v.visible||document.hidden)return;
   const w=v.el.clientWidth,h=v.el.clientHeight;if(!w||!h)return;
   const d=Math.min(devicePixelRatio||1,2),c=v.canvas;
   if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){
     c.width=Math.round(w*d);c.height=Math.round(h*d);v.ctx.setTransform(d,0,0,d,0,0);
   }
   const draw=v.prepare(v.ctx,w,h);
   let last=-1000;
   function tick(now){
     if(now-last>=(light?63:33)){
       last=now;
       if(!draw(now/1000)||!active){v.frame=0;return}
     }
     v.frame=requestAnimationFrame(tick);
   }
   if(active)v.frame=requestAnimationFrame(tick);else draw(0);
 }
 function watch(el,c,prepare,stop){
   const v={el,canvas:c,ctx:c.getContext("2d"),prepare,stop,visible:false};
   views.set(el,v);io.observe(el);resize.observe(el);return ()=>refresh(v);
 }
 function sync(){views.forEach(refresh);listeners.forEach(f=>f())}
 motion.addEventListener("change",sync);document.addEventListener("visibilitychange",sync);
 const hero=document.querySelector(".hero"),sky=hero.querySelector("canvas");
 const sea=document.querySelector(".sea-current");
 const minutes=s=>s?Number(s.slice(11,13))*60+Number(s.slice(14,16)):NaN;
 const palettes={
   night:["#081229","#233466","#536286"],blue:["#102651","#536db1","#ee9f88"],
   dawn:["#405588","#de8a83","#ffd19b"],day:["#12649c","#59b9db","#d7efed"],
   gold:["#224b83","#f18b58","#ffda8b"],storm:["#153046","#526c88","#a2b5b4"]
 };
 function gradient(ctx,h,colors){
   const g=ctx.createLinearGradient(0,0,0,h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
 }
 // Paint the static sky, island silhouettes and sun path only when conditions or size change.
 function atmosphere(ctx,w,h){
   const c=forecast?.current||{},d=forecast?.daily,code=c.weather_code;
   const now=minutes(c.time),rise=minutes(d?.sunrise?.[0]),set=minutes(d?.sunset?.[0]);
   const phase=now<rise&&now>=rise-40||now>set&&now<=set+40?"blue":c.is_day===0?"night":now<rise+55?"dawn":now>set-65?"gold":"day";
   const night=phase==="night",fog=[45,48].includes(code),snow=code>=71&&code<=77||code===85||code===86;
   const wet=code>=51,storm=code>=95,wind=c.wind_speed_10m||0,gust=c.wind_gusts_10m||0;
   const drift=-Math.sin((c.wind_direction_10m||0)*Math.PI/180)*wind;
   const cover=clamp((c.cloud_cover??(code===0?0:70))/100,0,1);
   const p=Number.isFinite((now-rise)/(set-rise))?clamp((now-rise)/(set-rise),0,1):.5;
   const orbX=w*(.36+.2*p),orbY=h*(night?.24:.63-.43*Math.sin(Math.PI*p));
   const b=document.createElement("canvas");b.width=ctx.canvas.width;b.height=ctx.canvas.height;
   const g=b.getContext("2d");g.scale(b.width/w,b.height/h);
   g.fillStyle=gradient(g,h,palettes[wet&&!night&&phase==="day"?"storm":phase]);g.fillRect(0,0,w,h);
   let seed=93;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
   if(night)for(let i=0;i<100;i++){
     g.fillStyle="rgba(226,245,255,"+rnd()*(1-cover)+")";g.beginPath();g.arc(w*rnd(),h*.72*rnd(),rnd()*1.3,0,7);g.fill()
   }
   if(!wet&&!fog&&isNum(code)){
     g.globalAlpha=1-cover*.87;
     const r=Math.min(w*.063,h*.114),glow=g.createRadialGradient(orbX,orbY,r*.4,orbX,orbY,r*4.5);
     glow.addColorStop(0,night?"#dceeffd4":"#fff7c0");glow.addColorStop(.24,night?"#dae8ff40":"#ffe6ac99");glow.addColorStop(1,"#fff2c000");
     g.fillStyle=glow;g.fillRect(0,0,w,h);g.fillStyle=night?"#e0efff":"#fff9de";g.beginPath();g.arc(orbX,orbY,r,0,7);g.fill();g.globalAlpha=1;
   }
   for(let j=0;j<3;j++){
     g.beginPath();g.moveTo(0,h);
     for(let i=0;i<=100;i++){const x=i/100;g.lineTo(x*w,h*(.78+j*.055+.038*Math.cos(x*13+j*3)+.025*Math.sin(x*27+j)+rnd()*.009))}
     g.lineTo(w,h);g.fillStyle=["#21466766","#173e5a99","#072f46cc"][j];g.fill();
   }
   if(places[place]?.sea){
     g.fillStyle=gradient(g,h,["#357186","#0a6380","#083752"]);g.fillRect(0,h*.87,w,h*.13);
     for(let j=0;j<115;j++){g.fillStyle="rgba(216,246,255,"+rnd()*.34+")";g.fillRect(rnd()*w,h*(.873+rnd()*.12),rnd()*w*.046,1)}
   }
   const n=Math.round((light?.47:1)*(16+clamp((c.precipitation||0)*51,0,105)+gust*.32));
   const drops=wet?Array.from({length:n},()=>[rnd(),rnd(),.5+rnd()]):[];
   const clouds=Array.from({length:light?6:11},()=>[rnd(),rnd(),.4+rnd()]);
   const animated=wet||(fog||cover>.1)&&Math.abs(drift)>.1;
   return sec=>{
     ctx.drawImage(b,0,0,w,h);
     if(cover>.1||fog||wet){
       for(const [a,y,z] of clouds){
         const x=((a*(w+400)+sec*drift*z*.62)%(w+400)+(w+400))%(w+400)-200;
         ctx.save();ctx.translate(x,h*(fog?.25+y*.68:.03+y*.55));ctx.scale(z*(fog?1.8:1.2),fog?.24:.48);
         const grad=ctx.createRadialGradient(0,0,0,0,0,210);
         grad.addColorStop(0,"rgba(213,226,240,"+(fog?.37:cover*.27)+")");grad.addColorStop(1,"#e7f2ff00");
         ctx.fillStyle=grad;ctx.fillRect(-210,-210,420,420);ctx.restore()
       }
     }
     if(storm&&enabled()&&sec%21<.44){ctx.fillStyle="rgba(211,226,255,"+(.16*Math.sin(Math.PI*(sec%21)/.44))+")";ctx.fillRect(0,0,w,h)}
     const dx=drift*2.9*(1+Math.min(.5,gust/180)*Math.sin(sec*2.2));
     ctx.fillStyle="#f1fbffbb";ctx.strokeStyle="#c7e9ff99";ctx.lineWidth=1.1;ctx.beginPath();
     for(const [a,v,z] of drops){
       const x=((a*w+sec*dx*z+(snow?Math.sin(sec+v*15)*10:0))%w+w)%w,y=(v*h+sec*(snow?30:300+gust)*z)%h;
       if(snow){ctx.moveTo(x+z*1.8,y);ctx.arc(x,y,z*1.8,0,7)}
       else{ctx.moveTo(x,y);ctx.lineTo(x-dx*z*.044,y-z*(13+gust*.075))}
     }
     if(snow)ctx.fill();else ctx.stroke();return animated&&isNum(code)
   };
 }
 const drawSky=watch(hero,sky,atmosphere,()=>{for(const finish of counts.values())finish()});
 const drawSea=watch(sea,sea.querySelector("canvas"),(ctx,w,h)=>{
   const m=marine?.current,period=m?.wave_period,amount=m?.wave_height;
   const hue=isNum(m?.sea_surface_temperature)?clamp(218-m.sea_surface_temperature*1.6,168,218):195;
   return sec=>{
     ctx.clearRect(0,0,w,h);if(!isNum(amount))return false;
     const amp=Math.min(11,amount*5),cycle=period>0?sec*Math.PI*2/period:0;
     for(let j=0;j<3;j++){
       ctx.beginPath();ctx.moveTo(0,h);
       for(let x=0;x<=w+3;x+=3){
         const phase=x/w*Math.PI*(3+j)+cycle+j*2;
         ctx.lineTo(x,h-18+j*4+amp*(Math.sin(phase)*.7+Math.sin(phase*2+j)*.26));
       }
       ctx.lineTo(w,h);ctx.fillStyle="hsla("+(hue+j*5)+",74%,"+(54-j*6)+"%,.55)";ctx.fill()
     }
     return amount>0&&period>0
   };
 });
 const needle=$("wind-needle"),rose=$("vetrovi");let heading=0;
 const numbers=new Map(),counts=new Map();
 function update(){
   drawSky();const c=forecast?.current;if(!c)return;
   if(isNum(c.wind_direction_10m)){
     heading+=((c.wind_direction_10m-heading)%360+540)%360-180;
     needle.style.transform="rotate("+heading+"deg)"
   }
   rose.classList.toggle("gusting",c.wind_gusts_10m>=35);
   for(const [id,val] of [["current-temp",c.temperature_2m],["current-wind",speed(c.wind_speed_10m)],["current-gust",speed(c.wind_gusts_10m)]]){
     const el=$(id),prev=numbers.get(id);numbers.set(id,val);
     if(!el||!isNum(val)||!isNum(prev)||Math.round(prev)===Math.round(val)||!enabled()||!views.get(hero).visible)continue;
     // Keep the accessible value correct and the text width fixed.
     counts.get(el)?.();
     const overlay=document.createElement("span");overlay.className="fx-number";overlay.setAttribute("aria-hidden","true");el.append(overlay);
     const start=performance.now();
     let frame;
     const finish=()=>{cancelAnimationFrame(frame);counts.delete(el);overlay.remove();el.classList.remove("counting")};counts.set(el,finish);
     el.classList.add("counting");
     function count(now){
       const k=clamp((now-start)/380,0,1);
       if(k>=1||!overlay.isConnected||!enabled()||!views.get(hero).visible){finish();return}
       overlay.textContent=number(prev+(val-prev)*(1-(1-k)**3));frame=requestAnimationFrame(count)
     }
     count(start)
   }
 }
 new IntersectionObserver(([e])=>rose.classList.toggle("fx-live",e.isIntersecting)).observe(rose);
 const reveals=new WeakMap();
 const reveal=new IntersectionObserver(es=>es.forEach(e=>{
   if(!e.isIntersecting){reveals.get(e.target)?.cancel();return}
   if(reveals.has(e.target))return;
   reveals.set(e.target,null);
   if(enabled()&&e.boundingClientRect.top>0)reveals.set(e.target,e.target.animate?.([{opacity:.7,transform:"translateY(7px)"},{opacity:1,transform:"none"}],{duration:280,easing:"ease-out"}));
 }));
 document.querySelectorAll(".layout .panel,.coast-guide .panel").forEach(el=>reveal.observe(el));
 const stopHidden=()=>{document.documentElement.classList.toggle("fx-paused",document.hidden);if(!enabled())document.getAnimations().filter(a=>a instanceof Animation&&a.constructor.name==="Animation").forEach(a=>a.cancel())};
 listeners.add(stopHidden);stopHidden();
 window.addEventListener("pag:forecast",update);window.addEventListener("pag:sea",drawSea);
 window.addEventListener("pag:blank",()=>{drawSky();drawSea();rose.classList.remove("gusting")});
 update();
 return {watch,light,enabled};
})();
