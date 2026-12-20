# Adria Vreme 5.3

**20. december 2026 · Lokalna veja `adria-vreme-5-local` · Izhodišče `a506336`**

Nadgradnja je shranjena v lokalnem Gitu. Veja `main` in javna stran sta ostali nespremenjeni. Končna različica statičnih datotek in predpomnilnika je 5.3. Za objavo ni potreben strežniški prevajalnik ali nov postopek GitHub Actions.

## Kaj se je spremenilo

- **Nebo in veter.** Barve sledijo času, sončnemu vzhodu in zahodu ter oznaki dneva. Koda WMO, oblačnost, padavine, veter in sunki določajo oblake, meglo, dež, sneg in bliske. Animacija je shematska. Na vrhu kartice je bližnjica do celotnega opozorila pred vetrom tik pod kartico. Tako pozno naloženo opozorilo ne odrine temperature z zaslona.
- **Morje in zemljevid.** Gladina uporablja višino in periodo valov ter temperaturo vode. Vetrovna roža sledi smeri, ob sunkih poudari središče. Na karti so temperaturna lestvica in pojemajoče sledi vetra, izpeljane iz bližnjih modelnih točk. Sledi so ponazoritev, ne meritev po celotni površini.
- **Interakcije.** Dodani so prehodi med kraji v podprtih brskalnikih, preštevanje spremenjenih vrednosti in prehodi razdelkov. Izris upošteva vidnost zavihka in elementa, zmanjšano gibanje, varčevanje s podatki in največ dvakratno gostoto slikovnih pik.
- **Tehnični SEO.** Sedem domačih strani in 105 krajevnih strani ima samostojne naslove, opise, H1, kanonične povezave, jezikovne alternative in x-default. Na voljo je sedem slik za deljenje velikosti 1200 × 630 s prevedenimi opisi. Zemljevid strani ima 112 naslovov. Meni ob preklopu jezika ohrani krajevno pot. Neposredna krajevna stran ima prednost pred prejšnjo izbiro v brskalniku.
- **Vsebine za iskalnike in bralce.** Vsaka stran v HTML vsebuje vodič po napovedi, osem vprašanj z odgovori, povezave do virov in graf dvanajstih mesecev. Na domačih straneh je za zgodovinski prikaz izrecno naveden primer Mander. Sprotna napoved potrebuje JavaScript. Podatki JSON-LD vključujejo WebSite, WebApplication, Organization, BreadcrumbList in FAQPage, na krajevnih straneh še Place z geografskimi koordinatami. Ocene in avtorji niso dodani.
- **Odkrivanje.** `llms.txt` navaja področje portala, jezike, kraje, vire in licence. `robots.txt` izrecno dopušča GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended in Bingbot. GitHub Pages obravnava projekt kot podpot. Pajki praviloma iščejo [robots.txt pri korenu gostitelja](https://matejslo1.github.io/robots.txt). Datoteka v podmapi projekta ne more določiti pravil za ves gostitelj. Enaka omejitev odkrivanja je možna pri `llms.txt`. Drugega repozitorija nisem spreminjal. Uvrstitev ali citiranje ni zagotovljeno.
- **Brez povezave.** Aplikacijske datoteke in domače strani so v predpomnilniku. Krajevne strani se shranjujejo ob obisku, da telefon ne prenaša vseh 105 strani ob prvem odprtju. Zemljevid, radar, satelit in sveže napovedi še vedno potrebujejo omrežje.

## Strani in iskalni nameni

Izbral sem 15 obalnih krajev z morsko referenčno točko. Mandre, Pag in Novalja omogočajo primerjavo različnih delov Paga. Krk, Rab in Mali Lošinj pokrivajo Kvarner. Pula, Rovinj in Poreč pokrivajo zahodno in južno Istro. Zadar, Split, Hvar in Dubrovnik pokrivajo pot proti jugu Dalmacije. Portorož in Piran dodajata slovensko obalo. To je uredniški izbor glede na namen obiska. Podatki o obsegu iskanja iz DataForSEO ali Search Console niso bili na voljo.

Vsak spodnji jezik ima vseh 15 končnic. Vrstni red povezav na strani se prilagodi trgu. Imena naselij ostanejo lokalna.

| Trg | Predpona | Primeri iskanj in prednostni kraji |
| --- | --- | --- |
| SI | `/` | vreme Pag, burja, vreme Mandre, temperatura morja Portorož, Piran, Istra |
| HR | `/hr/` | vrijeme Novalja, vremenska prognoza Pag, bura, jugo, prognoza za more |
| DE, AT, CH | `/de/` | Wetter Kroatien, Wetter Istrien 14 Tage, Segelwetter Adria, Bora, Wassertemperatur Krk, Pag, Zadar |
| IT | `/it/` | meteo Croazia, meteo Istria, bora, temperatura del mare, vela nel Quarnero e in Dalmazia |
| SE, NO, DK | `/sv/` | väder Split, väder Dubrovnik 14 dagar, vattentemperatur Kroatien, segling vid Hvar |
| HU | `/hu/` | Horvátország időjárása, Adria vízhőmérséklet, bóra, Isztria, Krk, Pag, Zadar |
| Drugi | `/en/` | Croatia weather, sailing weather Croatia, Adriatic sea temperature, bora wind, Dubrovnik, Split |

Švedščina je skupna različica za skandinavski trg. Ločenega norveškega in danskega prevoda ni.

| Območje | Končnice za vse jezike |
| --- | --- |
| Pag | `mandre/`, `pag/`, `novalja/` |
| Kvarner | `krk/`, `rab/`, `mali-losinj/` |
| Istra | `pula/`, `rovinj/`, `porec/` |
| Dalmacija | `zadar/`, `split/`, `hvar/`, `dubrovnik/` |
| Slovenija | `portoroz/`, `piran/` |

Primer polne poti po objavi je `https://matejslo1.github.io/pag-vreme/de/pag/`. Celoten seznam je v [sitemap.xml](sitemap.xml).

## Izračun temperature morja

Za vsak par koordinat `sea` v [places.js](places.js) je bil iz [Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api) zajet parameter `sea_surface_temperature` od 1. januarja do 31. decembra 2024 za časovni pas Europe/Zagreb in `cell_selection=sea`. Leto 2024 ima popolno serijo. Pri pregledu leta 2025 so bile vrzeli. Vsaka lokacija ima 8.784 veljavnih urnih vrednosti. Skupaj je bilo obdelanih 131.760 vrednosti, tudi tiste na skupni mrežni točki Pirana in Portoroža.

Za vsak mesec je izračunana aritmetična sredina urnih vrednosti, zaokrožena na desetinko °C. [sea-2024.json](tools/sea-2024.json) vsebuje rezultate in dejanske mrežne točke, pri grafu pa je povezava na izvorno poizvedbo. Gre za eno leto modelnih podatkov. Izračun ne predstavlja dolgoletne klime, sprotne meritve ali temperature posamezne plaže. Podatki so pridobljeni prek Open-Meteo z navedbo CC BY 4.0, Météo-France in EU Copernicus Marine Service.

Za razlago vetrov sta uporabljena članka [Bura](https://www.enciklopedija.hr/clanak/bura) in [Jugo](https://www.enciklopedija.hr/clanak/jugo). Drugi viri so [ECMWF](https://www.ecmwf.int/en/forecasts/documentation-and-support/medium-range-forecasts), [NOAA](https://forecast.weather.gov/glossary.php?word=wave+height), [DHMZ](https://meteo.hr/prognoze.php?param=jadran&section=prognoze_specp) in [ARSO](https://meteo.arso.gov.si/). Portal obiskovalce pred plovbo usmerja na uradna opozorila.

## Preizkusi

| Mobilni Lighthouse | Pred nadgradnjo | Po nadgradnji |
| --- | --- | --- |
| Performance | brez meritve | brez meritve |
| Accessibility | brez meritve | brez meritve |
| SEO | brez meritve | brez meritve |
| Best Practices | brez meritve | brez meritve |

Chrome se v omejenem okolju macOS ni zagnal. Sistem je zavrnil registracijo MachPortRendezvousServer z napako 1100. Samodejni pregled je zavrnil poskus zagona Lighthouse z višjimi dovoljenji. Mobilni Lighthouse zato ostaja odprto preverjanje. Za ponovitev zunaj te omejitve je izhodišče commit `a506336`. Obe različici je smiselno preizkusiti z enakim profilom, jezikom in praznim predpomnilnikom ter primerjati mediane več zagonov.

**Ločeno lokalno opazovanje.** PerformanceObserver v začasni kopiji domače strani za Mandre, širina 375 CSS pik, ogret predpomnilnik, brez omejevanja procesorja in povezave. Izhodiščni LCP je bil 492 ms, končni 140 ms, CLS pri obeh 0,000. Vmesna meritev pred popravkom glave je dosegla 900 ms. Posamezni zagoni in nastavitve povečave se razlikujejo, zato iz rezultatov ni mogoče sklepati na dejansko pospešitev. Pri namenskem zamiku podatkov za 1,4 sekunde po popravku je bil CLS 0,003. Mobilni 4G, terenski Core Web Vitals in INP niso potrjeni.

- `node tools/build-i18n.mjs --check` je potrdil 439 vrstic prevodov, 214 ključev JS, sedem jezikov in 112 usklajenih strani. Ponovna izdelava je idempotentna.
- `node tools/verify-v5.mjs` neodvisno prebere strani in preveri enoličnost naslovov, opisov in H1, 105 lokalnih uvodov, dolžine metapodatkov, 896 prikazov odgovorov, jezikovne povezave, datoteke ter razčlenljivost in vsebino JSON-LD. XML je bil preverjen posebej. Zunanji preizkus upravičenosti do obogatenih zadetkov ni bil opravljen.
- Preverjeni so bili skladnja JS, razlike Git in dimenzije vseh sedmih slik. Celoten skupek dodanih vrstic ročno pisanega JS glede na izhodišče, vključno s spremembami navigacije in delavca za predpomnilnik, meri 7.648 bajtov gzip. To je pod omejitvijo 15 KB za učinke. Prevodni slovarji in orodja za izdelavo niso del te meritve.
- Na lokalnem strežniku sem preveril SL, DE in HU pri 375 in 1440 pikah, svetlo in temno temo, prehod Mandre–Pag, odpiranje odgovora s tipkovnico ter povezavo na opozorilo. Pri simuliranem zmanjšanem gibanju je bilo aktivnih nič animacij, nebo je ostalo izrisano. Izračun za bel napis nad najšibkejšo zatemnitvijo 63 % in belo podlago je približno 5,54 : 1. Celovita presoja dostopnosti in ročni pregled vseh vremenskih scen še nista opravljena.
- Ob simuliranem izpadu vremenskega API se je prikazala shranjena napoved s starostjo. Po dejanski ustavitvi lokalnega strežnika sta se iz predpomnilnika odprli strani `hu/rovinj/` in `de/pag/`. Celotna omrežna povezava računalnika med testom ni bila izključena. Strežnik na vratih 8765 je ustavljen.

## Pred objavo in po njej

1. Materni govorci naj v [translations.mjs](tools/translations.mjs) pregledajo nove naslove in opise, krajevne sklone, izraze za burjo in jugo, razlikovanje med sunki in povprečjem ter pomorska varnostna pojasnila v vseh prevodih. Posebno pozornost priporočam madžarskim krajevnim priponam, švedskim navtičnim izrazom in hrvaškim sklanjatvam. Po popravkih zaženi `node tools/build-i18n.mjs`, nato oba zgornja preizkusa.
2. Pred javno objavo ponovi mobilni Lighthouse v okolju, ki dopušča zagon Chroma. Preveri še dejanski telefon in omejeno povezavo.
3. Po odobritvi objave in uspešni namestitvi GitHub Pages preveri dosegljivost jezikovnih strani in pravil pri korenu gostitelja. Nato oddaj [sitemap.xml](https://matejslo1.github.io/pag-vreme/sitemap.xml) v [Google Search Console](https://search.google.com/search-console/) in [Bing Webmaster Tools](https://www.bing.com/webmasters/). Do objave je na tem naslovu lahko prejšnja različica.

**Stroški nadgradnje so 0 €.** Ni novih naročnin, plačljivih klicev API, paketov npm, samodejnih opravil ali spremembe domene. Pri spremembi namena portala v komercialnega je treba ponovno preveriti pogoje virov podatkov.
