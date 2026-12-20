# Adria Vreme (prej Pag Vreme)

Nekomercialni vremenski in navtični portal za Slovenijo, Hrvaško in Jadran. Obstoječi naslov GitHub Pages in povezave ?lokacija=mandre ostanejo veljavni. Statična aplikacija brez strežnika, oglasa, prijave in plačljivih ključev.

- 106 predizbranih krajev, marin, obalnih točk in otokov, geografsko iskanje Open-Meteo za SI/HR, ročno izbrane koordinate, geolokacija po dovoljenju in lokalni priljubljeni.
- Interaktivni regionalni zemljevid Leaflet + OSM; modelne točke, časovni drsnik za naslednjih 48 ur, shematska animacija vetra med točkami. To ni izvorni meteorološki raster. RainViewer pretekli regionalni radar; NASA GIBS VIIRS NOAA-20 dnevne satelitske slike (ne živi satelit).
- Aktualna modelna ocena, 14-dnevna napoved, urni grafi, primerjava ECMWF/GFS/ICON, dnevna primerjava treh krajev, UV, sneg, vidljivost, sončna pot in CAMS evropski AQI.
- Morska napoved na določenih referenčnih točkah, jadranska imena vetrov glede na smer, Beaufort, primerjava meteoroloških in morskih razmer za dve ali tri izbrane obalne točke ob istem času. To ni priporočilo za plovbo ali navigacijska pot, ampak primerjava modelnih vrednosti; upoštevaj uradne napovedi.
- ARSO/HAK povezave do kamer, uradne napovedi ARSO in DHMZ, svetla/temna tema in PWA. Offline se predpomni le lastna aplikacijska lupina; Modelni podatki so lahko nedosegljivi brez interneta.

Napovedi: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0, brezplačni dostop za nekomercialno uporabo), CAMS preko Open-Meteo; [RainViewer](https://www.rainviewer.com/api.html), [NASA GIBS](https://worldview.earthdata.nasa.gov/), [OpenStreetMap](https://www.openstreetmap.org/copyright), [ARSO](https://meteo.arso.gov.si/), [DHMZ](https://meteo.hr/). Viri niso jamstvo razpoložljivosti. Podatki lokacij so okvirne referenčne točke, morski podatki ne prikazujejo natančnih razmer v pristaniščih. Kamere se odprejo na uradnih straneh, ne prekopirajo se njihove vsebine.

GitHub Pages: veja main, korenski direktorij. Lokalno: `python3 -m http.server 8080`.

Referenčne lokacije marin: [ACI Šimuni](https://aci-marinas.com/marina/aci-simuni/), [Marina Punat](https://www.marina-punat.hr/en), [Dalmacija](https://www.d-marin.com/en/marinas/dalmacija/), [Mandalina](https://www.d-marin.com/en/marinas/mandalina/), [Borik](https://www.d-marin.com/hr/marine/borik/).
