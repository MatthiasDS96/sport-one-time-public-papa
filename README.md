# Sport – eenvoudige versie

Aparte versie (eigen repo `sport-one-time-public-papa`, eigen opslag): eenvoudige versie zonder weekmenu.
Je geeft zelf in wat je eet (snel toevoegen, eigen producten); de app houdt je dagbudget bij, met ruimte voor snoep
en frisdrank die stilaan afbouwt, en toont voorstellen uit een vaste lijst recepten. Sport: standaard zwemmen (eigen
sport), met een startdatum (Profiel → Sport). Geen rustsessies, kooklijst of boodschappenlijst. Verandert zelden;
wijzigingen uit de hoofdversie (`web/`) enkel op vraag overnemen.

Gewone HTML/CSS/JavaScript, zonder build-stap en zonder server: alle gegevens blijven op het toestel (localStorage).
Back-up via Profiel → Exporteren.

## Installeren op iPhone/iPad
1. Open de GitHub Pages-link in **Safari**.
2. Deel-icoon → **Zet op beginscherm** → Voeg toe.
3. Daarna werkt de app ook offline.

## Ontwikkelen (Windows)
- Op de pc: `start-web-papa.bat` in de hoofdmap van het project (opent de app in een Edge-venster, F5 = vernieuwen)
- Of handmatig: `jwebserver -p 8133 -d <deze map>` (zit in de JDK) → http://localhost:8133
- Tests: `bash run-tests.sh` (headless Chrome); volledige training doorklikken: `BUDGET=60000 bash run-tests.sh flow`, eten ingeven: `BUDGET=40000 bash run-tests.sh food`
- Oefeningen komen uit de desktopversie: na een wijziging in `src/main/resources/data/exercises.json` → `bash sync-data.sh`
- Schermafbeeldingen op iPhone-breedte: `bash shots.sh <map> vandaag week "recept/steak-boontjes"`
  (`DEMO=free` = ingegeven dag)
- Na een wijziging: `VERSION` in `sw.js` ophogen, anders blijft de telefoon de oude versie gebruiken.

## Structuur
- `js/data/foods.js` – voedingsmiddelen (per 100 g) + winkelafdeling
- `js/data/recipes.js` – recepten (1 portie): ontbijt, middag (`lunch`), warm eten, tussendoor
- `js/data/quick-foods.js` – veelgegeten dingen (snel toevoegen)
- `js/nutrition/calc.js` – BMR, onderhoud, dagdoelen
- `js/nutrition/planner.js` – voorstellen per dag, schalen, wisselen, dagtotalen (pure logica)
- `js/nutrition/food-store.js` – koppeling planner ↔ opslag
- `js/nutrition/free.js` + `off.js` – eten ingeven (budget, weekoverzicht) + online zoeken in Open Food Facts; scherm: `js/views/free.js`
- `js/data/exercises.js`, `videos.js` – 84 oefeningen (gegenereerd, niet met de hand aanpassen)
- `js/training/catalog.js` – oefeningen, ketens, materiaalregels
- `js/training/library.js` – schema (13 weken), sjablonen, omzetten, progressie, andere sporten (pure logica)
- `js/training/training-store.js` – koppeling schema ↔ opslag
- `js/review.js` – weekevaluatie (oordeel, wat goed ging, aandachtspunten; pure logica); scherm `js/views/review.js`
- `js/measure.js` – metingen (vetpercentage, trend, advies; pure logica); opslag `js/measure-store.js`, scherm `js/views/measure.js`
- `js/progress.js` – vooruitgang: trainingen per week, beste set per oefening (pure logica); scherm `js/views/progress.js`
- `js/views/foods.js` – Profiel → Mijn producten (eigen producten beheren)
- `js/calendar.js` – kalender: maandraster, totalen (pure logica); scherm `js/views/calendar.js` (tab Training → Kalender)
- `js/views/*` – schermen; `js/app.js` – router en tabbalk
