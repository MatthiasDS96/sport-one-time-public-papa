// Recepten voor deze versie: een korte lijst met eenvoudige Belgische kost (kip, biefstuk, kalfsvlees, kalkoenrollade,
// kabeljauw; erwtjes en wortelen, boontjes, witloof, broccoli, bloemkool, sla; boterhammen, baguette, soep, puree of friet).
// Geen banaan, ananas of yoghurt; weinig ei.
//
// Hoeveelheden zijn voor 1 portie; de planner schaalt ze naar het kcal-doel.
// ingredients: [foodId, hoeveelheid] (gram/ml, of aantal stuks bij 'stuk'-voeding)
// type: 'ontbijt' | 'hoofd' | 'snack'; lunch: enkel 's middags (baguette, soep), mag vaker terugkomen
// fresh: liefst in het weekend (langer werk); fixed: ingrediënten die niet geschaald worden
// favorite: vaste keuze als ontbijt; quick: snel klaar; protein: tussendoortje met veel eiwit; postWorkout: na het sporten
// heavy: kan maagzuur uitlokken (tomaat, kaassaus): bij "gevoelige maag" minder vaak; stomachTip: mildere aanpak
// orAirfryer: pan met olie of airfryer zonder olie; kiezen bij het afvinken (olie telt dan niet mee)
//
// Vuur als inductiestand 1 (laagst) – 14 (hoogst): 14 water aan de kook, 12–13 aanbraden, 10–11 bakken, 8–9 middelhoog,
// 6–7 middel, 4–5 zachtjes pruttelen, 2–3 warm houden.

const PUREE = 'Giet de aardappelen af en stamp ze fijn met de warme melk, de boter, nootmuskaat, peper en zout.';
const AARDAPPELEN = 'Schil de aardappelen, snijd ze in stukken van 4 cm, zet ze onder in koud water met zout, breng aan de kook (stand 14) en kook 20 minuten op stand 8.';

export const RECIPES = [
  // =========================== ONTBIJT ===========================
  {
    id: 'boterhammen-chocomelk', name: '3 witte boterhammen met Nutella en een glas chocomelk', type: 'ontbijt',
    minutes: 3, quick: true, favorite: true, fixed: ['brood'],
    ingredients: [['brood', 3], ['nutella', 36], ['chocomelk', 250]],
    steps: ['Smeer een dun laagje Nutella op de boterhammen (± 12 g per boterham).', 'Schenk er een glas (25 cl) chocomelk bij.'],
    tip: 'Dun smeren scheelt: een dikke laag Nutella is al snel 120 kcal per boterham. Meer of minder boterhammen? Pas het aantal aan bij Vandaag.',
  },
  {
    id: 'boterhammen-hesp-kaas', name: 'Boterhammen met hesp en kaas', type: 'ontbijt',
    minutes: 3, quick: true, fixed: ['brood'],
    ingredients: [['brood', 3], ['boter', 10], ['hambeleg', 30], ['kaas', 20]],
    steps: ['Besmeer de boterhammen dun met boter.', 'Beleg 2 boterhammen met hesp en 1 met een sneetje kaas.'],
  },

  // =========================== MIDDAG (baguette of soep) ===========================
  {
    id: 'baguettes-hesp-kaas', name: 'Kleine baguettes: 1 met hesp, 1 met kaas', type: 'hoofd', lunch: true,
    minutes: 5,
    ingredients: [['baguette', 2], ['boter', 6], ['hambeleg', 40], ['kaas', 30], ['sla', 20]],
    steps: ['Snijd de baguettes open en besmeer ze dun met boter.', 'Beleg de ene met hesp, de andere met kaas; een blaadje sla erbij mag.'],
    tip: 'Liever iets lichter? Neem 1 baguette en een kom soep, of laat de boter weg (± 70 kcal minder).',
  },
  {
    id: 'soep-boterhammen-hesp', name: 'Kom soep met 3 boterhammen met hesp', type: 'hoofd', lunch: true,
    minutes: 5, fixed: ['soep'],
    ingredients: [['soep', 300], ['brood', 3], ['boter', 8], ['hambeleg', 60]],
    steps: ['Warm de soep op (pannetje op stand 7 of 2–3 minuten in de microgolf).', 'Besmeer de boterhammen dun met boter en beleg ze met hesp.'],
    tip: 'Groentesoep vult goed voor weinig kcal. Soep met balletjes of room telt zwaarder.',
  },
  {
    id: 'soep-baguette-kaas', name: 'Kom soep met een kleine baguette met kaas', type: 'hoofd', lunch: true,
    minutes: 5, fixed: ['soep'],
    ingredients: [['soep', 300], ['baguette', 1], ['boter', 6], ['kaas', 35]],
    steps: ['Warm de soep op (pannetje op stand 7 of 2–3 minuten in de microgolf).', 'Snijd de baguette open, besmeer dun met boter en beleg met kaas.'],
  },

  // =========================== WARM ETEN ===========================
  {
    id: 'kip-frietjes-sla', name: 'Kipfilet met frietjes en sla', type: 'hoofd',
    minutes: 25,
    ingredients: [['kipfilet', 150], ['ovenfriet', 200], ['sla', 80], ['olie', 5], ['mosterd', 5], ['peperzout', 0]],
    steps: [
      'Bak de ovenfrietjes volgens de verpakking (oven op 220 °C, ± 20 minuten, of airfryer 15–18 minuten op 200 °C; halverwege schudden).',
      'Bak de kipfilet in de olie op stand 10, 5–6 minuten per kant, tot hij gaar is; kruid met peper en zout.',
      'Was de sla. Een klein beetje mosterd of een scheutje vinaigrette erbij mag.',
    ],
    tip: 'Ovenfrietjes zijn veel lichter dan frietjes uit de frituur. Mayonaise? Eén koffielepel is ± 35 kcal, een soeplepel ± 100.',
  },
  {
    id: 'kip-frietjes-boontjes', name: 'Kipfilet met frietjes en boontjes', type: 'hoofd',
    minutes: 25,
    ingredients: [['kipfilet', 150], ['ovenfriet', 200], ['boontjes', 150], ['olie', 5], ['boter', 5], ['peperzout', 0]],
    steps: [
      'Bak de ovenfrietjes volgens de verpakking (oven op 220 °C, ± 20 minuten, of airfryer 15–18 minuten op 200 °C).',
      'Kook de boontjes 8 minuten op stand 9, giet af en meng met de boter.',
      'Bak de kipfilet in de olie op stand 10, 5–6 minuten per kant, tot hij gaar is; kruid met peper en zout.',
    ],
  },
  {
    id: 'kip-erwten-wortelen', name: 'Kipfilet met erwtjes, wortelen en aardappelen', type: 'hoofd',
    minutes: 30,
    ingredients: [['kipfilet', 150], ['aardappel', 250], ['erwten', 80], ['wortel', 100], ['boter', 10], ['olie', 5], ['peperzout', 0]],
    steps: [
      AARDAPPELEN,
      'Schil de wortelen en snijd ze in blokjes van 1 cm. Kook ze 8 minuten op stand 9; doe de laatste 4 minuten de erwtjes erbij, giet af en meng met de helft van de boter.',
      'Bak de kipfilet in de olie en de rest van de boter op stand 10, 5–6 minuten per kant, tot hij gaar is.',
    ],
    tip: 'Erwtjes en wortelen uit blik of diepvries mogen ook: enkel even opwarmen.',
  },
  {
    id: 'kip-broccoli-bloemkool', name: 'Kip uit de oven met broccoli, bloemkool en krieltjes', type: 'hoofd',
    minutes: 15, totalMinutes: 45,
    ingredients: [['kipfilet', 150], ['krieltjes', 250], ['broccoli', 120], ['bloemkool', 120], ['olie', 10],
      ['paprikapoeder', 0], ['peperzout', 0]],
    steps: [
      'Verwarm de oven voor op 200 °C.',
      'Halveer de krieltjes. Snijd broccoli en bloemkool in roosjes en de kipfilet in blokjes van 3 cm.',
      'Meng krieltjes en bloemkool op een bakplaat met bakpapier met de helft van de olie, peper en zout en bak 15 minuten.',
      'Meng kip en broccoli met de rest van de olie, paprikapoeder, peper en zout, leg ze erbij en bak nog 18–20 minuten tot de kip gaar is.',
    ],
    tip: 'Alles op één plaat, zonder saus: licht voor de maag.',
  },
  {
    id: 'airfryer-kip-krieltjes', name: 'Kippendij met krieltjes en broccoli uit de airfryer', type: 'hoofd',
    minutes: 10, totalMinutes: 30, airfryer: true,
    ingredients: [['kippendij', 170], ['krieltjes', 250], ['broccoli', 150], ['olie', 10], ['paprikapoeder', 0], ['peperzout', 0]],
    steps: [
      'Was de krieltjes en halveer ze in de lengte. Meng met de helft van de olie, peper en zout en bak 10 minuten op 200 °C.',
      'Wrijf de kippendijen in met de rest van de olie, paprikapoeder, peper en zout. Snijd de broccoli in roosjes van 3–4 cm.',
      'Schud de krieltjes, leg de kip erbovenop en bak 12 minuten verder.',
      'Doe de broccoliroosjes erbij en bak nog 6–8 minuten tot de kip gaar is (geen roze meer vanbinnen).',
    ],
  },
  {
    id: 'kip-witloof-krieltjes', name: 'Kipfilet met gebakken witloof en krieltjes', type: 'hoofd',
    minutes: 30,
    ingredients: [['kipfilet', 150], ['witloof', 250], ['krieltjes', 250], ['olie', 10], ['honing', 3], ['nootmuskaat', 0], ['peperzout', 0]],
    steps: [
      'Halveer de krieltjes en kook ze 12 minuten in water met zout op stand 9; giet af.',
      'Halveer het witloof in de lengte en snijd het harde stuk onderaan weg.',
      'Bak het witloof in een derde van de olie op stand 8, 4 minuten per kant. Doe de honing erbij, zet op stand 4 en laat met het deksel 10 minuten zacht garen; kruid met nootmuskaat, peper en zout.',
      'Bak de kipfilet in een derde van de olie op stand 10, 5–6 minuten per kant, tot hij gaar is.',
      'Bak de krieltjes in de rest van de olie 5 minuten goudbruin op stand 10.',
    ],
    tip: 'Een beetje honing haalt het bittere van het witloof weg.',
  },
  {
    id: 'bloemkool-kaassaus-kip', name: 'Bloemkool in kaassaus met kipfilet en aardappelen', type: 'hoofd',
    minutes: 35, heavy: true,
    ingredients: [['kipfilet', 140], ['bloemkool', 250], ['aardappel', 200], ['melk', 150], ['boter', 10], ['bloem', 10], ['kaas', 25],
      ['olie', 5], ['nootmuskaat', 0], ['peperzout', 0]],
    steps: [
      AARDAPPELEN,
      'Snijd de bloemkool in roosjes en kook ze 8 minuten op stand 9; giet af.',
      'Kaassaus: smelt de boter op stand 6, roer de bloem erdoor en laat 1 minuut garen. Giet er al roerend (garde) beetje bij beetje de melk bij tot een gladde saus. Laat 2 minuten zacht koken, neem van het vuur en roer de kaas, nootmuskaat, peper en zout erdoor.',
      'Bak de kipfilet in de olie op stand 10, 5–6 minuten per kant. Schep de saus over de bloemkool.',
    ],
    stomachTip: 'Gevoelige maag: maak de kaassaus met halfvolle melk en weinig kaas, en neem een kleinere portie saus.',
  },
  {
    id: 'kalkoenrollade-erwten-wortelen', name: 'Kalkoenrollade met erwtjes, wortelen en puree', type: 'hoofd',
    minutes: 25, totalMinutes: 60, fresh: true, freezes: true,
    ingredients: [['kalkoenrollade', 150], ['aardappel', 250], ['erwten', 80], ['wortel', 100], ['melk', 40], ['boter', 5],
      ['olie', 3], ['tijm', 0], ['nootmuskaat', 0], ['peperzout', 0]],
    steps: [
      'Verwarm de oven voor op 180 °C. Leg de rollade in een ovenschaal, wrijf in met olie, tijm, peper en zout en bak 55–60 minuten (vanbinnen helemaal gaar, ± 75 °C); begiet halverwege met het vocht uit de schaal.',
      AARDAPPELEN,
      'Schil de wortelen en snijd ze in blokjes van 1 cm. Kook ze 8 minuten op stand 9; doe de laatste 4 minuten de erwtjes erbij en giet af.',
      PUREE,
      'Laat de rollade 10 minuten rusten onder aluminiumfolie en snijd hem in plakken van 1 cm; het braadvocht is je saus.',
    ],
    tip: 'Een rollade (± 700 g) is genoeg voor 4 à 5 porties: de rest is lekker de dag erna, of vries in porties in.',
  },
  {
    id: 'steak-boontjes', name: 'Biefstuk met boontjes en gekookte aardappelen', type: 'hoofd',
    minutes: 30,
    ingredients: [['biefstuk', 160], ['aardappel', 250], ['boontjes', 150], ['boter', 5], ['olie', 5], ['mosterd', 5], ['peperzout', 0]],
    steps: [
      'Haal de biefstuk 20 minuten op voorhand uit de koelkast.',
      AARDAPPELEN,
      'Kook de boontjes 8 minuten op stand 9, giet af en meng met de boter.',
      'Verhit de olie op stand 12 (de pan moet echt heet zijn). Bak de biefstuk 2–3 minuten per kant, zonder hem tussendoor te verleggen.',
      'Laat 3 minuten rusten, kruid met peper en zout en eet met een beetje mosterd.',
    ],
  },
  {
    id: 'biefstuk-frietjes-sla', name: 'Biefstuk met frietjes en sla', type: 'hoofd',
    minutes: 25,
    ingredients: [['biefstuk', 160], ['ovenfriet', 200], ['sla', 80], ['olie', 5], ['mosterd', 5], ['peperzout', 0]],
    steps: [
      'Haal de biefstuk 20 minuten op voorhand uit de koelkast. Bak de ovenfrietjes volgens de verpakking (oven op 220 °C of airfryer op 200 °C).',
      'Verhit de olie op stand 12. Bak de biefstuk 2–3 minuten per kant, laat 3 minuten rusten en kruid met peper en zout.',
      'Was de sla en eet met een beetje mosterd.',
    ],
    tip: 'Steak-friet zonder friteuse. Saus (béarnaise, peper) is ± 150 kcal per portie: neem gerust een klein beetje.',
  },
  {
    id: 'biefstuk-witloof-puree', name: 'Steak met witloof en puree', type: 'hoofd',
    minutes: 30,
    ingredients: [['biefstuk', 160], ['witloof', 250], ['aardappel', 250], ['melk', 40], ['boter', 10], ['olie', 5], ['honing', 3], ['nootmuskaat', 0], ['peperzout', 0]],
    steps: [
      AARDAPPELEN,
      'Halveer het witloof in de lengte, bak het in de olie op stand 8, 4 minuten per kant, doe de honing erbij en laat met het deksel 10 minuten garen op stand 4.',
      PUREE,
      'Bak de steak 2–3 minuten per kant in een hete pan (stand 12), laat rusten en kruid.',
    ],
  },
  {
    id: 'kalfsescalope-erwten-wortelen', name: 'Kalfsescalope met erwtjes, wortelen en puree', type: 'hoofd',
    minutes: 30,
    ingredients: [['kalfsvlees', 150], ['aardappel', 250], ['erwten', 80], ['wortel', 100], ['melk', 40], ['boter', 10],
      ['nootmuskaat', 0], ['peperzout', 0]],
    steps: [
      AARDAPPELEN,
      'Schil de wortelen en snijd ze in blokjes van 1 cm. Kook ze 8 minuten op stand 9; doe de laatste 4 minuten de erwtjes erbij en giet af.',
      PUREE,
      'Bak de escalope in een klontje boter op stand 10, 2 minuten per kant (dun vlees is snel gaar), en kruid met peper en zout.',
    ],
    tip: 'Kalfsvlees is mager en zacht. Niet te lang bakken, anders wordt het taai.',
  },
  {
    id: 'osso-buco', name: 'Osso buco met puree', type: 'hoofd',
    minutes: 30, totalMinutes: 120, fresh: true, freezes: true, heavy: true,
    ingredients: [['kalfsschenkel', 250], ['wortel', 100], ['passata', 150], ['bouillon', 0.5], ['bloem', 5], ['olie', 5],
      ['aardappel', 250], ['melk', 40], ['boter', 5], ['tijm', 0], ['nootmuskaat', 0], ['peperzout', 0]],
    steps: [
      'Bestuif de kalfsschenkels met bloem, peper en zout. Bak ze in de olie in een stoofpot op stand 11, 3 minuten per kant, en haal ze eruit.',
      'Schil de wortelen en snijd ze in blokjes van 1 cm; bak ze 3 minuten in dezelfde pot op stand 8.',
      'Doe de passata, het bouillonblokje, 250 ml water en de tijm erbij, leg het vlees terug en laat met het deksel 1,5 uur zacht stoven op stand 4 (af en toe omdraaien), tot het vlees van het been valt.',
      AARDAPPELEN,
      PUREE,
    ],
    tip: 'Klassieker voor het weekend: maak meteen 2 à 3 porties en vries de rest in.',
    stomachTip: 'Gevoelige maag: neem wat minder saus (tomaat) en wat meer puree.',
  },
  {
    id: 'witloof-hespenrolletjes', name: 'Witloof in hespenrolletjes met kaassaus en puree', type: 'hoofd',
    minutes: 30, totalMinutes: 55, fresh: true, heavy: true,
    ingredients: [['witloof', 250], ['hambeleg', 60], ['melk', 190], ['boter', 15], ['bloem', 10], ['kaas', 25],
      ['aardappel', 250], ['nootmuskaat', 0], ['peperzout', 0]],
    steps: [
      'Verwarm de oven voor op 200 °C. Snijd het harde stuk onderaan het witloof weg en kook de stronken 15 minuten op stand 7; laat goed uitlekken en knijp ze zacht uit.',
      AARDAPPELEN,
      'Kaassaus: smelt 10 g boter op stand 6, roer de bloem erdoor en laat 1 minuut garen. Giet er al roerend beetje bij beetje 150 ml melk bij tot een gladde saus. Laat 2 minuten zacht koken en roer de helft van de kaas, nootmuskaat, peper en zout erdoor.',
      'Rol elke stronk in een sneetje hesp, leg ze in een ovenschaal, giet de saus erover en strooi de rest van de kaas erop. Bak 20 minuten tot het goudbruin is.',
      'Stamp de aardappelen fijn met de rest van de melk en de boter, nootmuskaat, peper en zout.',
    ],
    tip: 'Goed uitlekken is het geheim: anders wordt de saus waterig.',
    stomachTip: 'Gevoelige maag: wat minder kaas in de saus en een kleinere portie.',
  },
  {
    id: 'kabeljauw-broccoli-puree', name: 'Kabeljauw met broccoli en puree', type: 'hoofd',
    minutes: 30,
    ingredients: [['kabeljauw', 180], ['aardappel', 250], ['broccoli', 150], ['melk', 40], ['boter', 10], ['citroen', 0.25],
      ['nootmuskaat', 0], ['peperzout', 0]],
    steps: [
      'Snijd de broccoli in roosjes.',
      AARDAPPELEN + ' Kook de laatste 6 minuten de broccoli in een ander potje kokend water.',
      'Dep de kabeljauw droog. Bak hem in de helft van de boter op stand 8, 3–4 minuten per kant, tot hij net uit elkaar valt; besprenkel met citroensap.',
      PUREE,
    ],
    tip: 'Diepvrieskabeljauw: een nacht in de koelkast laten ontdooien.',
  },
  {
    id: 'kabeljauw-erwten-wortelen', name: 'Kabeljauw met erwtjes, wortelen en aardappelen', type: 'hoofd',
    minutes: 30,
    ingredients: [['kabeljauw', 180], ['aardappel', 250], ['erwten', 80], ['wortel', 100], ['boter', 10], ['peperzout', 0]],
    steps: [
      AARDAPPELEN,
      'Schil de wortelen en snijd ze in blokjes van 1 cm. Kook ze 8 minuten op stand 9; doe de laatste 4 minuten de erwtjes erbij en giet af.',
      'Dep de kabeljauw droog en bak hem in de boter op stand 8, 3–4 minuten per kant; kruid met peper en zout.',
    ],
  },

  // =========================== TUSSENDOOR ===========================
  {
    id: 'snack-hipro-vanille', name: 'HiPRO pudding vanille', type: 'snack', protein: true, minutes: 0,
    ingredients: [['pudding', 1]],
    steps: ['Pot open, lepel erin.'],
    tip: 'Bij de yoghurts en puddings in de koeling. Veel eiwit: vult goed en houdt lang verzadigd.',
  },
  {
    id: 'snack-alpro-vanille', name: 'Alpro dessert vanille', type: 'snack', minutes: 0,
    ingredients: [['alprovanille', 1]],
    steps: ['Potje open, lepel erin.'],
    tip: 'Een lichter alternatief voor een cakeje of frangipane.',
  },
  {
    id: 'snack-boterham-hesp', name: 'Boterham met hesp', type: 'snack', minutes: 1, fixed: ['brood'],
    ingredients: [['brood', 1], ['boter', 5], ['hambeleg', 30]],
    steps: ['Een boterham met een dun laagje boter en hesp.'],
  },
  {
    id: 'herstel-chocomelk', name: 'Glas chocomelk (na het zwemmen)', type: 'snack', protein: true,
    postWorkout: true, minutes: 0,
    ingredients: [['chocomelk', 250]],
    steps: ['Een glas (25 cl) kant-en-klare halfvolle chocomelk.'],
    tip: 'Na het sporten: eiwit en suiker om te herstellen. Halfvolle chocomelk is lichter dan volle.',
  },
];


/** Opties voor de lunch op kantoor (buiten de deur), met een realistische schatting. */
export const OFFICE_OPTIONS = [
  { id: 'broodje-kip', name: 'Broodje kip (zonder mayo)', k: 450, p: 30, tip: 'Vraag volkoren en saus apart.' },
  { id: 'broodje-smos', name: 'Broodje smos / martino met saus', k: 650, p: 25, tip: 'Saus maakt het verschil: vraag weinig of light.' },
  { id: 'poke', name: 'Pokébowl met kip', k: 650, p: 35, tip: 'Neem extra eiwit en saus apart; laat tempura en extra mayo weg.' },
  { id: 'wrap', name: 'Wrap met kip', k: 550, p: 30, tip: 'Gegrilde kip i.p.v. krokant.' },
  { id: 'kfc', name: 'Korean Fried Chicken met rijst', k: 1000, p: 45, tip: 'Deel een portie of neem 4 stuks; eet die avond lichter.' },
  { id: 'mealprep', name: 'Eigen meal prep meegenomen', k: null, p: null, tip: 'Telt als één portie van je meal prep.' },
];

/** Zondagavond bij familie: schattingen (kcal k, eiwit p, koolhydraten c, vet f); de eerste is de standaard. */
export const FAMILY_OPTIONS = [
  { id: 'pannenkoeken', name: 'Pannenkoeken', k: 750, p: 20, c: 110, f: 25, tip: '3 pannenkoeken met suiker of choco. Neem er gerust een minder als je de dag al veel at.' },
  { id: 'broodjes', name: 'Broodjes', k: 700, p: 30, c: 90, f: 22, tip: '3 broodjes met beleg (vlees, kaas, choco).' },
];

/** "Iets anders gegeten": schattingen per stuk/portie (kcal, eiwit p, koolhydraten c, vet f). */
export const EXTRA_FOODS = [
  { name: 'Pizza margherita (hele)', k: 850, p: 35, c: 110, f: 28 },
  { name: 'Pizza salami (hele)', k: 1050, p: 45, c: 110, f: 45 },
  { name: 'Pizza 4 kazen (hele)', k: 1100, p: 48, c: 105, f: 52 },
  { name: 'Frietjes (middel)', k: 620, p: 7, c: 75, f: 32 },
  { name: 'Mayonaise (portie)', k: 210, p: 0, c: 1, f: 23 },
  { name: 'Frikandel', k: 230, p: 9, c: 10, f: 17 },
  { name: 'Hamburger', k: 550, p: 28, c: 42, f: 28 },
  { name: 'Korean fried chicken burger', k: 750, p: 35, c: 60, f: 40 },
  { name: 'Friet met ribbetjes', k: 1300, p: 60, c: 90, f: 75 },
  { name: 'Spaghetti bolognese (thuis, groot bord)', k: 750, p: 38, c: 90, f: 25 },
  { name: 'Restaurant: hoofdgerecht', k: 900, p: 45, c: 70, f: 45 },
  { name: 'Kebab in brood', k: 750, p: 35, c: 70, f: 35 },
  { name: 'Spaghetti bolognese (restaurant)', k: 800, p: 35, c: 95, f: 28 },
  { name: 'Croque monsieur', k: 450, p: 25, c: 35, f: 23 },
  { name: 'Sushi (8 stuks)', k: 350, p: 14, c: 60, f: 6 },
  { name: 'Pintje (25 cl)', k: 105, p: 1, c: 9, f: 0 },
  { name: 'Glas wijn', k: 120, p: 0, c: 4, f: 0 },
  { name: 'Stuk taart', k: 350, p: 5, c: 45, f: 17 },
  { name: 'Koffiekoek', k: 300, p: 6, c: 35, f: 15 },
  { name: 'Zakje chips', k: 240, p: 3, c: 24, f: 15 },
  { name: 'Chocoladereep', k: 270, p: 4, c: 28, f: 15 },
];
