# Pag Vreme

Nekomercialni vremenski portal za Mandre, Novaljo, Pag, Kolan, Povljano in Lun. Statična stran brez strežnika, oglasa, prijave ali API ključa.

Napovedi se pridobivajo neposredno iz Open-Meteo Weather Forecast in Marine Weather API; primerjava ECMWF, GFS, ICON. Podatki so modelne ocene (CC BY 4.0) in niso nadomestilo za uradne pomorske ali vremenske napovedi. Uporaba je podvržena pogojem Open-Meteo za nekomercialni dostop.

Stran je namenjena objavi z GitHub Pages iz veje main in korenskega direktorija. Za lokalni pregled: `python3 -m http.server 8080`.

## Vizualna nadgradnja

Interaktivni zemljevid prikazuje modelne razmere za šest krajev (Leaflet 1.9.4 in OpenStreetMap), zgodovinske radarske posnetke RainViewer (brezplačni regionalni podatki), graf 14-dnevne napovedi, primerjavo modelov, tradicionalna jadranska imena vetrov, informativne pragove in svetlo/temno temo. Radarske slike prikazujejo preteklost, ne napovedi. Imena vetrov so približki glede na smer. Informativni pragovi niso uradna opozorila DHMZ.

Viri: [Open-Meteo](https://open-meteo.com/), [RainViewer API](https://www.rainviewer.com/api.html), [OpenStreetMap](https://www.openstreetmap.org/copyright), [DHMZ](https://meteo.hr/).
