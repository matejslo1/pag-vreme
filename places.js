"use strict";
// Curated reference locations. Each coordinate is an approximate town centre; marine points are offshore.
const catalog={};
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function addPlace(id,name,lat,lon,country,region,sea=null,locative=name){
 catalog[id]={name,lat,lon,country,region,sea,locative};
}
[
["mandre","Mandre",44.47763,14.92019,[44.465,14.897],"Mandrah"],["novalja","Novalja",44.5579,14.8868,[44.55,14.86],"Novalji"],["pag","Pag",44.441,15.057,[44.46,15.10],"Pagu"],["kolan","Kolan",44.494,14.961,[44.465,14.897],"Kolanu"],["povljana","Povljana",44.346,15.112,[44.33,15.09],"Povljani"],["lun","Lun",44.693,14.744,[44.69,14.72],"Lunu"]
].forEach(([id,n,a,b,s,l])=>addPlace(id,n,a,b,"HR","Pag",s,l));
[
["krk","Krk",45.025,14.575,44.992,14.56],["baska","Baška",44.970,14.755,44.946,14.77],["cres","Cres",44.961,14.409,44.95,14.37],["losinj","Mali Lošinj",44.530,14.469,44.50,14.43],["rab","Rab",44.756,14.760,44.73,14.73],["vir","Vir",44.303,15.086,44.30,15.025],["ugljan","Ugljan",44.129,15.102,44.15,15.07],["ddugi","Sali · Dugi otok",43.937,15.164,43.92,15.19],["pasman","Pašman",43.957,15.384,43.98,15.40],["murter","Murter",43.820,15.590,43.81,15.56],["brac","Supetar · Brač",43.385,16.554,43.41,16.55],["bol","Bol · Brač",43.262,16.655,43.24,16.65],["hvar","Hvar",43.172,16.442,43.15,16.42],["stari-grad","Stari Grad · Hvar",43.184,16.598,43.20,16.55],["vis","Vis",43.06,16.18,43.08,16.20],["komiza","Komiža · Vis",43.043,16.09,43.03,16.06],["korcula","Korčula",42.961,17.135,42.98,17.15],["vela-luka","Vela Luka",42.96,16.72,42.97,16.65],["lastovo","Lastovo",42.77,16.90,42.73,16.86],["mljet","Polače · Mljet",42.79,17.38,42.82,17.38],["solta","Rogač · Šolta",43.397,16.30,43.42,16.29],["lopud","Lopud",42.69,17.95,42.68,17.92],["ilovik","Ilovik",44.46,14.55,44.44,14.57],["silba","Silba",44.38,14.70,44.38,14.73],["premuda","Premuda",44.34,14.60,44.33,14.57],["susak","Susak",44.51,14.31,44.49,14.30],["iz","Veli Iž",44.05,15.11,44.07,15.14],["kornati","Kornati",43.815,15.292,43.79,15.27]
].forEach(([id,n,a,b,c,d])=>addPlace(id,n,a,b,"HR","Otoki",[c,d]));
[
["pula","Pula",44.867,13.85,44.85,13.80],["rovinj","Rovinj",45.082,13.638,45.08,13.60],["porec","Poreč",45.227,13.596,45.22,13.56],["umag","Umag",45.435,13.525,45.43,13.49],["rijeka","Rijeka",45.327,14.442,45.30,14.44],["opatija","Opatija",45.334,14.305,45.31,14.33],["crikvenica","Crikvenica",45.177,14.692,45.15,14.68],["senj","Senj",44.99,14.90,44.98,14.86],["karlobag","Karlobag",44.528,15.07,44.52,15.035],["zadar","Zadar",44.12,15.23,44.12,15.18],["biograd","Biograd na Moru",43.937,15.45,43.91,15.42],["sibenik","Šibenik",43.735,15.89,43.72,15.84],["vodice","Vodice",43.76,15.78,43.73,15.78],["primosten","Primošten",43.587,15.92,43.57,15.89],["split","Split",43.51,16.44,43.48,16.44],["trogir","Trogir",43.516,16.25,43.49,16.24],["makarska","Makarska",43.296,17.02,43.28,16.99],["dubrovnik","Dubrovnik",42.65,18.09,42.63,18.08],["cavtat","Cavtat",42.58,18.22,42.56,18.19]
].forEach(([id,n,a,b,c,d])=>addPlace(id,n,a,b,"HR","Obala",[c,d]));
[
["zagreb","Zagreb",45.815,15.982],["varazdin","Varaždin",46.305,16.337],["cakovec","Čakovec",46.388,16.44],["krapina","Krapina",46.16,15.87],["karlovac","Karlovac",45.49,15.55],["sisak","Sisak",45.49,16.38],["osijek","Osijek",45.55,18.69],["vukovar","Vukovar",45.35,19.00],["brod","Slavonski Brod",45.16,18.01],["pozega","Požega",45.33,17.68],["bjelovar","Bjelovar",45.90,16.84],["koprivnica","Koprivnica",46.16,16.83],["plitvice","Plitvička jezera",44.86,15.62],["gospic","Gospić",44.55,15.37],["knin","Knin",44.04,16.20],["sinj","Sinj",43.70,16.64],["imotski","Imotski",43.45,17.22]
].forEach(([id,n,a,b])=>addPlace(id,n,a,b,"HR","Celina"));
[
["ljubljana","Ljubljana",46.0569,14.5058],["maribor","Maribor",46.5547,15.6459],["celje","Celje",46.24,15.27],["kranj","Kranj",46.24,14.36],["ptuj","Ptuj",46.42,15.87],["murska-sobota","Murska Sobota",46.66,16.16],["novo-mesto","Novo mesto",45.80,15.17],["nova-gorica","Nova Gorica",45.96,13.65],["postojna","Postojna",45.77,14.21],["velenje","Velenje",46.36,15.11],["slovenj-gradec","Slovenj Gradec",46.51,15.08],["dravograd","Dravograd",46.59,15.02],["jesenice","Jesenice",46.43,14.07],["bled","Bled",46.37,14.11],["bohinj","Bohinj",46.28,13.89],["kranjska-gora","Kranjska Gora",46.48,13.78],["bovec","Bovec",46.34,13.55],["tolmin","Tolmin",46.18,13.73],["idrija","Idrija",46.00,14.03],["kocevje","Kočevje",45.64,14.86],["brezice","Brežice",45.90,15.59],["lasko","Laško",46.15,15.24],["rogaska","Rogaška Slatina",46.24,15.64],["pohorje","Mariborsko Pohorje",46.51,15.577],["kredarica","Kredarica",46.378,13.848],["ratece","Rateče",46.497,13.711],["logarska","Logarska dolina",46.40,14.63]
].forEach(([id,n,a,b])=>addPlace(id,n,a,b,"SI","Slovenija"));
[["koper","Koper",45.55,13.73,45.58,13.70],["izola","Izola",45.54,13.66,45.56,13.64],["piran","Piran",45.528,13.568,45.53,13.53],["portoroz","Portorož",45.51,13.59,45.50,13.55]].forEach(([id,n,a,b,c,d])=>addPlace(id,n,a,b,"SI","Slovenska obala",[c,d]));
// Marina reference coordinates verified against operator websites; offshore references are approximate model points.
[
 ["marina-simuni","ACI Marina Šimuni",44.46667,14.96667,"Pag",44.45,14.92],
 ["marina-punat","Marina Punat",45.02167,14.62667,"Marine",44.985,14.595],
 ["marina-dalmacija","Marina Dalmacija · Sukošan",44.05278,15.30111,"Marine",44.035,15.27],
 ["marina-mandalina","Marina Mandalina · Šibenik",43.71667,15.90083,"Marine",43.71,15.84],
 ["marina-borik","Marina Borik · Zadar",44.13167,15.21000,"Marine",44.13,15.17]
].forEach(([id,n,a,b,g,c,d])=>addPlace(id,n,a,b,"HR",g,[c,d]));
const places=catalog;
const scopeIds={
 pag:["lun","novalja","mandre","kolan","marina-simuni","pag","povljana"],
 si:["kranjska-gora","bovec","kranj","ljubljana","koper","novo-mesto","nova-gorica","celje","maribor","dravograd","murska-sobota","ptuj","kocevje","postojna"],
 hr:["pula","rijeka","zagreb","varazdin","karlovac","osijek","brod","gospic","zadar","sibenik","split","makarska","dubrovnik","hvar","korcula","novalja"],
 islands:["krk","cres","losinj","rab","novalja","mandre","vir","ugljan","ddugi","murter","brac","hvar","vis","korcula","lastovo","mljet"],
 all:["koper","nova-gorica","ljubljana","maribor","murska-sobota","zagreb","osijek","pula","rijeka","losinj","novalja","zadar","split","vis","korcula","dubrovnik"]
};
function countryName(p){return p.country==="SI"?t("Slovenija"):p.country==="HR"?t("Hrvaška"):t("Izbrana točka")}
function scopeFor(p){return p?.region==="Pag"?"pag":p?.country==="SI"?"si":p?.region==="Otoki"?"islands":p?.country==="HR"?"hr":"all"}
function readCustom(){try{const arr=JSON.parse(localStorage.getItem("adria-custom")||"[]");return Array.isArray(arr)?arr:[]}catch{return []}}
function registerPoint({name,lat,lon,country="",id=null},persist=true){
 lat=Number(lat);lon=Number(lon);
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<41.8||lat>47.2||lon<12.5||lon>19.9)return null;
 const key=id&&/^geo-[a-z0-9-]+$/.test(id)?id:"geo-"+(Math.round(lat*10000))+"-"+(Math.round(lon*10000));
 const clean=String(name||t("Izbrana točka")).replace(/[<>]/g,"").slice(0,90);
 const nearest=Object.values(catalog).filter(p=>Array.isArray(p.sea)&&!p.custom).map(p=>({p,d:Math.hypot((p.lat-lat)*111,(p.lon-lon)*78)})).sort((a,b)=>a.d-b.d)[0];
 catalog[key]={name:clean,locative:clean,lat,lon,country:["SI","HR"].includes(country)?country:"",region:"Iskanje",sea:nearest?.d<12?nearest.p.sea:null,seaReference:nearest?.d<12?nearest.p.name:null,custom:true};
 if(persist)try{const a=readCustom().filter(x=>x.id!==key);a.unshift({id:key,name:clean,lat,lon,country});localStorage.setItem("adria-custom",JSON.stringify(a.slice(0,40)))}catch{}
 return key;
}
readCustom().slice(0,40).forEach(x=>registerPoint(x,false));
const urlParams=new URLSearchParams(location.search);
if(urlParams.get("lat")&&urlParams.get("lon")) registerPoint({id:urlParams.get("lokacija"),name:urlParams.get("ime"),lat:urlParams.get("lat"),lon:urlParams.get("lon"),country:urlParams.get("drzava")},false);
