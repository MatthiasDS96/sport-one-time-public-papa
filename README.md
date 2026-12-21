# Sport – versie papa

Aparte versie (eigen repo `sport-one-time-public-papa`, eigen opslag `sport-papa-v1`): standaard eigen sport (zwemmen) i.p.v. thuistraining; smaak en maag vul je in op de gsm (Profiel → Eetschema). Verandert zelden; wijzigingen uit de hoofdversie (`web/`) enkel op vraag overnemen.


Persoonlijke coach op je iPhone of iPad: trainingsschema van 13 weken voor thuis (elastiek, bokszak, bank)
met uitvoermodus, timers, uitleg per oefening en progressie, plus een eetschema met dagdoel, weekmenu,
meal prep, recepten en boodschappenlijst. Gewone HTML/CSS/JavaScript, zonder build-stap en zonder server: alle gegevens
blijven op het toestel (localStorage). Back-up via Profiel → Exporteren.

## Installeren op iPhone/iPad
1. Open de GitHub Pages-link in **Safari**.
2. Deel-icoon → **Zet op beginscherm** → Voeg toe.
3. Daarna werkt de app ook offline.

## Ontwikkelen (Windows)
- Op de pc: `start-web.bat` in de hoofdmap van het project (opent de app in een Edge-venster, F5 = vernieuwen)
- Of handmatig: `jwebserver -p 8123 -d <deze map>` (zit in de JDK) → http://localhost:8123
- Tests: `bash run-tests.sh` (headless Chrome); volledige training doorklikken: `BUDGET=60000 bash run-tests.sh flow`, rustsessie: `BUDGET=150000 bash run-tests.sh calm`
- Oefeningen komen uit de desktopversie: na een wijziging in `src/main/resources/data/exercises.json` → `bash sync-data.sh`
- Schermafbeeldingen op iPhone-breedte: `bash shots.sh <map> vandaag week "recept/kip-teriyaki?f=0.95"`
  (`DEMO=eaten` = dag met afgevinkte maaltijden)
- Na een wijziging: `VERSION` in `sw.js` ophogen, anders blijft de telefoon de oude versie gebruiken.

## Structuur
- `js/data/foods.js` – voedingsmiddelen (per 100 g) + winkelafdeling
- `js/data/recipes.js` – recepten (1 portie), kantoorlunch-opties
- `js/data/quick-foods.js` – veelgegeten dingen (vrije modus)
- `js/nutrition/calc.js` – BMR, onderhoud, dagdoelen
- `js/nutrition/planner.js` – weekmenu, schalen, wisselen, dagtotalen, boodschappenlijst (pure logica)
- `js/nutrition/food-store.js` – koppeling planner ↔ opslag
- `js/nutrition/free.js` + `off.js` – vrije modus (budget, weekoverzicht) + online zoeken in Open Food Facts; scherm: `js/views/free.js`
- `js/data/exercises.js`, `videos.js` – 84 oefeningen (gegenereerd, niet met de hand aanpassen)
- `js/training/catalog.js` – oefeningen, ketens, materiaalregels
- `js/training/library.js` – schema (13 weken), sjablonen, omzetten, progressie, andere sporten (pure logica)
- `js/training/training-store.js` – koppeling schema ↔ opslag
- `js/review.js` – weekevaluatie (oordeel, wat goed ging, aandachtspunten; pure logica); scherm `js/views/review.js`
- `js/measure.js` – metingen (vetpercentage, trend, advies; pure logica); opslag `js/measure-store.js`, scherm `js/views/measure.js`
- `js/progress.js` – vooruitgang: trainingen per week, beste set per oefening (pure logica); scherm `js/views/progress.js`
- `js/views/foods.js` – Profiel → Mijn producten (eigen producten beheren)
- `js/calendar.js` – kalender: maandraster, totalen (pure logica); scherm `js/views/calendar.js` (tab Training → Kalender)
- `js/posture.js` – houding: werkhouding aan het bureau + houdingsoefeningen (data); scherm `js/views/posture.js` (Rust → Houding)
- `js/calm/calm.js` – rust: adem- en begeleide oefeningen, tijdlijn, statistiek (pure logica)
- `js/views/*` – schermen; `js/app.js` – router en tabbalk
