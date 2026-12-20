"use strict";
// Prevodi: slovenščina je izvorni jezik (ključi). Druge jezikovne strani (hr/, de/, it/, sv/, hu/)
// pred to datoteko naložijo lang/<jezik>.js, ki nastavi window.I18N_DICT.
// Ključ ima lahko kontekst "kontekst|besedilo"; brez prevoda se prikaže del za "|".
const LANGS={sl:"sl-SI",hr:"hr-HR",de:"de-DE",it:"it-IT",sv:"sv-SE",hu:"hu-HU",en:"en-GB"};
const LANG=LANGS[document.documentElement.lang]?document.documentElement.lang:"sl";
const LOCALE=LANGS[LANG];
const APP_ROOT=document.documentElement.dataset.root||"./";
const I18N=window.I18N_DICT||{};
function t(key,...args){
  let s=I18N[key];
  if(s==null){const i=key.indexOf("|");s=i>=0?key.slice(i+1):key}
  return args.length?s.replace(/\{(\d)\}/g,(_,n)=>args[n]??""):s;
}
// Izbira jezika: povezave ohranijo izbrani kraj (?lokacija=…) in razdelek; izbira se zapomni.
(()=>{
  const menu=document.getElementById("lang-menu");if(!menu)return;
  menu.querySelectorAll("a[hreflang]").forEach(a=>{
    a.addEventListener("click",()=>{try{localStorage.setItem("adria-lang",a.hreflang)}catch{}});
    const u=new URL(a.getAttribute("href"),location.href);u.search=location.search;a.href=u.href;
  });
  window.addEventListener("adria:url",()=>menu.querySelectorAll("a[hreflang]").forEach(a=>{const u=new URL(a.href);u.search=location.search;a.href=u.href}));
  // Seznam se odpre proti strani, kjer je prostor (na telefonu je gumb lahko levo)
  menu.addEventListener("toggle",()=>{if(!menu.open)return;const r=menu.getBoundingClientRect();menu.classList.toggle("lang-menu--left",r.right<200)});
  document.addEventListener("click",e=>{if(menu.open&&!menu.contains(e.target))menu.open=false});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&menu.open){menu.open=false;menu.querySelector("summary").focus()}});
})();
