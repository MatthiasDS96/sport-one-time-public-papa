// Voedingsmiddelen met voedingswaarden per 100 g (of 100 ml). Gemiddelde waarden (NUBEL / etiketten),
// afgerond: goed genoeg om een dag te plannen, geen labo-precisie.
//
// k = kcal, p = eiwit, c = koolhydraten, f = vet (per 100 g/ml)
// unit: 'g' | 'ml' | 'stuk' (bij 'stuk' is pieceG het gewicht van één stuk; half = halve stuks toegestaan)
// count: [enkelvoud, meervoud] = gerecht eet je per stuk (wraps): bij het afvinken kies je hoeveel stuks
// cat: winkelafdeling voor de boodschappenlijst; pantry: staat meestal in de kast (aparte lijst)
// months: enkel in de winkel (seizoen) in deze maanden → recepten ermee worden enkel dan voorgesteld
// free: naar smaak, telt niet mee in kcal en wordt niet geschaald
// tip: welk product je best koopt (getoond bij de boodschappen en in het recept)
// pc: [enkelvoud, meervoud, gram per stuk] = ook in stuks in te geven op de receptpagina (wortels, schijfjes komkommer)

export const CATEGORIES = [
  ['groenten', 'Groenten & fruit'],
  ['vlees', 'Vlees, vis & beleg'],
  ['zuivel', 'Zuivel & eieren'],
  ['brood', 'Brood & ontbijt'],
  ['droog', 'Pasta, rijst & wereldkeuken'],
  ['conserven', 'Conserven & sauzen'],
  ['diepvries', 'Diepvries'],
  ['snacks', 'Snacks & noten'],
  ['dranken', 'Dranken'],
  ['kruiden', 'Kruiden, olie & voorraad'],
];

export const FOODS = {
  // ---------- vlees & vis ----------
  kipfilet:        { n: 'kipfilet', k: 110, p: 23, c: 0, f: 1.5, unit: 'g', cat: 'vlees', pc: ['filet', 'filets', 150] },
  kippendij:       { n: 'kippendijfilet (zonder vel)', k: 125, p: 19, c: 0, f: 5.5, unit: 'g', cat: 'vlees', pc: ['dijfilet', 'dijfilets', 110] },
  kipgehakt:       { n: 'kipgehakt', k: 130, p: 20, c: 0, f: 5.5, unit: 'g', cat: 'vlees' },
  rundgehakt:      { n: 'mager rundsgehakt (5% vet)', k: 135, p: 21, c: 0, f: 5.5, unit: 'g', cat: 'vlees' },
  biefstuk:        { n: 'biefstuk (mager)', k: 125, p: 22, c: 0, f: 4, unit: 'g', cat: 'vlees', pc: ['biefstuk', 'biefstukken', 180] },
  varkenshaas:     { n: 'varkenshaasje', k: 120, p: 22, c: 0, f: 3.5, unit: 'g', cat: 'vlees' },
  varkensreepjes:  { n: 'magere varkensreepjes (wok)', k: 130, p: 21, c: 0, f: 5, unit: 'g', cat: 'vlees' },
  scampi:          { n: 'scampi (gepeld, diepvries)', k: 75, p: 17, c: 0, f: 0.8, unit: 'g', cat: 'diepvries', pc: ['scampi', 'scampi', 12] },
  kalfsvlees:      { n: 'kalfsescalope', k: 110, p: 22, c: 0, f: 2, unit: 'g', cat: 'vlees', pc: ['escalope', 'escalopes', 130] },
  kalkoenrollade:  { n: 'kalkoenrollade (gebraad)', k: 120, p: 22, c: 0.5, f: 3.5, unit: 'g', cat: 'vlees',
    tip: 'Kant-en-klaar opgerolde kalkoenrollade bij de slager of in de koeling (± 600–800 g): 1 rollade = 4 à 5 porties.' },
  kabeljauw:       { n: 'kabeljauwfilet', k: 80, p: 18, c: 0, f: 0.7, unit: 'g', cat: 'vlees', pc: ['filet', 'filets', 150] },
  hambeleg:        { n: 'magere ham (beleg)', k: 110, p: 19, c: 1, f: 3.5, unit: 'g', cat: 'vlees' },
  kipbeleg:        { n: 'kipfilet (beleg)', k: 105, p: 20, c: 1.5, f: 2, unit: 'g', cat: 'vlees' },
  kalfsschenkel:   { n: 'kalfsschenkel (osso buco, met been)', k: 110, p: 18, c: 0, f: 4, unit: 'g', cat: 'vlees',
    tip: 'Schijven kalfsschenkel bij de slager of in de koeling (± 300 g per schijf met been = 1 portie).' },

  // ---------- zuivel & eieren ----------
  ei:              { n: 'ei', k: 143, p: 12.6, c: 0.7, f: 9.5, unit: 'stuk', pieceG: 60, cat: 'zuivel' },
  melk:            { n: 'halfvolle melk', k: 46, p: 3.4, c: 4.8, f: 1.6, unit: 'ml', cat: 'zuivel' },
  skyr:            { n: 'skyr / Griekse yoghurt 0%', k: 63, p: 11, c: 4, f: 0.2, unit: 'g', cat: 'zuivel',
    tip: 'Natuur, 0% vet, zonder suiker (bv. Arla Skyr natuur, Danone Skyr of Griekse yoghurt 0%). Geen versie met fruit of vanille: die zit vol suiker.' },
  yoghurt:         { n: 'magere yoghurt', k: 38, p: 4.3, c: 4.4, f: 0.1, unit: 'g', cat: 'zuivel' },
  kookroom:        { n: 'lichte kookroom', k: 150, p: 3, c: 4, f: 13, unit: 'ml', cat: 'zuivel',
    tip: 'Kleinste brikje (20 cl) volstaat. Te weinig? Gewoon minder gebruiken of weglaten, of aanvullen met een scheut melk. Overschot: 3 dagen in de koelkast of invriezen in een ijsblokjesvorm.' },
  boter:           { n: 'boter', k: 740, p: 0.7, c: 0.6, f: 82, unit: 'g', cat: 'zuivel' },
  chocomelk:       { n: 'chocomelk (halfvol)', k: 65, p: 3.5, c: 10, f: 1.5, unit: 'ml', cat: 'zuivel',
    tip: 'Kant-en-klare halfvolle chocomelk uit de koeling of in brik (bv. Cécémel of huismerk). Geen donkere chocolade of warme chocolademelk met room. Zelf maken mag ook: 300 ml halfvolle melk + 2 volle koffielepels cacaopoeder zoals Nesquik.' },
  pudding:         { n: 'HiPRO pudding vanille (pot 200 g)', k: 75, p: 10, c: 6.5, f: 1.3, unit: 'stuk', pieceG: 200, cat: 'zuivel',
    tip: 'Danone HiPRO pudding vanille (of Ehrmann High Protein): ± 20 g eiwit per pot, in de koeling bij de desserts.' },
  alprovanille:    { n: 'Alpro dessert vanille (potje 125 g)', k: 84, p: 3, c: 13, f: 2.2, unit: 'stuk', pieceG: 125, cat: 'zuivel' },
  kaas:            { n: 'jonge kaas (Gouda, sneden of geraspt)', k: 356, p: 25, c: 0, f: 28, unit: 'g', cat: 'zuivel' },

  // ---------- brood & ontbijt ----------
  brood:           { n: 'wit brood', k: 265, p: 8.5, c: 49, f: 3.2, unit: 'stuk', pieceG: 35, piece: 'snede', pieces: 'sneden', cat: 'brood', pantry: true },
  baguette:        { n: 'kleine baguette (± 100 g)', k: 270, p: 9, c: 54, f: 1.5, unit: 'stuk', pieceG: 100, half: true, cat: 'brood',
    tip: 'Een klein stokbroodje of een half stokbrood van de bakker of de supermarkt (± 100 g).' },
  havermout:       { n: 'havermout', k: 370, p: 13, c: 59, f: 7, unit: 'g', cat: 'brood' },
  chocogranola:    { n: 'granola met chocolade', k: 465, p: 8.5, c: 63, f: 18, unit: 'g', cat: 'brood' },
  granola:         { n: 'granola (weinig suiker)', k: 450, p: 9, c: 60, f: 18, unit: 'g', cat: 'brood',
    tip: 'Kijk op het etiket bij "koolhydraten, waarvan suikers": max. 10 g per 100 g (veel granola zit aan 20–25 g). Zoek "zonder toegevoegde suikers" of "no added sugar" (bv. Jordans of huismerk), liefst met noten en havervlokken. Niet: honing- of crunchy-varianten (chocoladegranola is apart, voor je ontbijt).' },
  rijstwafel:      { n: 'rijstwafel', k: 385, p: 8, c: 80, f: 3, unit: 'stuk', pieceG: 8, cat: 'brood' },
  wrap:            { n: 'tortillawrap (large)', k: 310, p: 8.5, c: 52, f: 7, unit: 'stuk', pieceG: 63, count: ['wrap', 'wraps'], cat: 'brood',
    tip: 'Large tortillawraps (± 63 g, ± 195 kcal per stuk). Merken verschillen: bij het afvinken kan je de kcal van de verpakking ingeven.' },

  // ---------- pasta, rijst & wereldkeuken ----------
  rijst:           { n: 'basmatirijst (droog)', k: 355, p: 8, c: 78, f: 0.6, unit: 'g', cat: 'droog' },
  pasta:           { n: 'volkoren pasta (droog)', k: 350, p: 13, c: 65, f: 2.5, unit: 'g', cat: 'droog' },
  pastawit:        { n: 'gewone pasta (droog)', k: 355, p: 12, c: 71, f: 1.5, unit: 'g', cat: 'droog' },
  risottorijst:    { n: 'risottorijst (arborio)', k: 350, p: 7, c: 78, f: 0.6, unit: 'g', cat: 'droog' },
  rijstnoedels:    { n: 'rijstnoedels (droog)', k: 360, p: 6, c: 80, f: 0.6, unit: 'g', cat: 'droog' },
  gnocchi:         { n: 'gnocchi (koeling)', k: 150, p: 3.5, c: 32, f: 0.4, unit: 'g', cat: 'droog',
    tip: 'Verse gnocchi uit de koeling (bij de verse pasta), bv. Delhaize of Rana. Kunnen rechtstreeks in de pan.' },
  mie:             { n: 'mie-noedels (droog)', k: 360, p: 11, c: 72, f: 2, unit: 'g', cat: 'droog' },
  kokosmelk:       { n: 'lichte kokosmelk', k: 75, p: 0.8, c: 2, f: 7, unit: 'ml', cat: 'droog' },
  currypasta:      { n: 'gele currypasta', k: 120, p: 2, c: 10, f: 8, unit: 'g', cat: 'droog',
    tip: 'Potje gele (of rode) Thaise currypasta, bv. Thai Heritage of Go-Tan, bij de wereldkeuken. Geen currypoeder of curryketchup.' },
  sojasaus:        { n: 'sojasaus (minder zout)', k: 60, p: 8, c: 5, f: 0, unit: 'ml', cat: 'droog', pantry: true },
  sesam:           { n: 'sesamzaad', k: 570, p: 18, c: 23, f: 50, unit: 'g', cat: 'droog', pantry: true },
  rijstazijn:      { n: 'rijstazijn', k: 20, p: 0, c: 5, f: 0, unit: 'ml', cat: 'droog', pantry: true },
  sriracha:        { n: 'sriracha', k: 100, p: 2, c: 20, f: 1, unit: 'g', cat: 'droog', pantry: true },

  // ---------- conserven & sauzen ----------
  kidneybonen:     { n: 'rode kidneybonen (blik, uitgelekt)', k: 100, p: 7, c: 14, f: 0.5, unit: 'g', cat: 'conserven' },
  mais:            { n: 'maïs (blik, uitgelekt)', k: 80, p: 2.5, c: 15, f: 1.2, unit: 'g', cat: 'conserven' },
  passata:         { n: 'tomatenpassata', k: 30, p: 1.4, c: 5, f: 0.2, unit: 'g', cat: 'conserven' },
  mosterd:         { n: 'mosterd', k: 100, p: 6, c: 4, f: 6, unit: 'g', cat: 'conserven', pantry: true },
  bouillon:        { n: 'bouillonblokje', k: 250, p: 10, c: 20, f: 15, unit: 'stuk', pieceG: 10, cat: 'conserven', pantry: true },
  honing:          { n: 'honing', k: 304, p: 0.3, c: 82, f: 0, unit: 'g', cat: 'conserven', pantry: true },
  pindakaas:       { n: 'pindakaas (100% pinda)', k: 600, p: 25, c: 16, f: 50, unit: 'g', cat: 'conserven' },
  nutella:         { n: 'Nutella', k: 539, p: 6.3, c: 57, f: 31, unit: 'g', cat: 'conserven', pantry: true },
  maizena:         { n: 'maizena', k: 380, p: 0.3, c: 91, f: 0.1, unit: 'g', cat: 'kruiden', pantry: true },
  bloem:           { n: 'bloem', k: 350, p: 10, c: 72, f: 1, unit: 'g', cat: 'kruiden', pantry: true },
  soep:            { n: 'groentesoep', k: 40, p: 1.5, c: 5, f: 1.5, unit: 'ml', cat: 'conserven',
    tip: 'Zelfgemaakt of uit de koeling of brik. Soep met room of balletjes telt zwaarder (± 70–100 kcal per kom extra).' },

  // ---------- groenten & fruit ----------
  broccoli:        { n: 'broccoli', k: 34, p: 2.8, c: 4, f: 0.4, unit: 'g', cat: 'groenten', pc: ['roosje', 'roosjes', 15] },
  bloemkool:       { n: 'bloemkool', k: 25, p: 1.9, c: 3, f: 0.3, unit: 'g', cat: 'groenten', pc: ['roosje', 'roosjes', 20] },
  wortel:          { n: 'wortelen', k: 41, p: 0.9, c: 7.6, f: 0.2, unit: 'g', cat: 'groenten', pc: ['wortel', 'wortels', 80] },
  witteasperges:   { n: 'witte asperges', k: 18, p: 1.9, c: 2, f: 0.1, unit: 'g', cat: 'groenten', months: [4, 5, 6], pc: ['asperge', 'asperges', 60] },
  butternut:       { n: 'butternut', k: 45, p: 1, c: 10, f: 0.1, unit: 'g', cat: 'groenten', months: [9, 10, 11, 12, 1, 2] },
  witloof:         { n: 'witloof', k: 17, p: 1.2, c: 2.5, f: 0.1, unit: 'g', cat: 'groenten', pc: ['stronk', 'stronken', 120] },
  sla:             { n: 'kropsla', k: 14, p: 1.3, c: 1.5, f: 0.2, unit: 'g', cat: 'groenten' },
  courgette:       { n: 'courgette', k: 17, p: 1.2, c: 2.2, f: 0.3, unit: 'g', cat: 'groenten', pc: ['courgette', 'courgettes', 250] },
  komkommer:       { n: 'komkommer', k: 15, p: 0.7, c: 2.6, f: 0.1, unit: 'g', cat: 'groenten', pc: ['schijfje', 'schijfjes', 8] },
  paprika:         { n: 'paprika (rood of geel)', k: 31, p: 1, c: 6, f: 0.3, unit: 'g', cat: 'groenten', pc: ['paprika', "paprika's", 160] },
  paksoi:          { n: 'paksoi', k: 13, p: 1.5, c: 2.2, f: 0.2, unit: 'g', cat: 'groenten', pc: ['kropje', 'kropjes', 150] },
  tauge:           { n: 'taugé (sojascheuten)', k: 30, p: 3, c: 4, f: 0.2, unit: 'g', cat: 'groenten' },
  champignons:     { n: 'champignons', k: 22, p: 3.1, c: 1.6, f: 0.3, unit: 'g', cat: 'groenten', pc: ['champignon', 'champignons', 20] },
  aardappel:       { n: 'aardappelen (vastkokend)', k: 77, p: 2, c: 17, f: 0.1, unit: 'g', cat: 'groenten', pc: ['aardappel', 'aardappelen', 150] },
  krieltjes:       { n: 'krieltjes', k: 77, p: 2, c: 17, f: 0.1, unit: 'g', cat: 'groenten', pc: ['krieltje', 'krieltjes', 30] },
  citroen:         { n: 'citroen', k: 29, p: 1, c: 9, f: 0.3, unit: 'stuk', pieceG: 100, half: true, cat: 'groenten' },
  lenteui:         { n: 'lente-ui', k: 32, p: 1.8, c: 7, f: 0.2, unit: 'g', cat: 'groenten' },
  banaan:          { n: 'banaan', k: 89, p: 1.1, c: 23, f: 0.3, unit: 'stuk', pieceG: 120, half: true, cat: 'groenten' },
  appel:           { n: 'appel', k: 52, p: 0.3, c: 14, f: 0.2, unit: 'stuk', pieceG: 150, cat: 'groenten' },
  mandarijn:       { n: 'mandarijn', k: 53, p: 0.8, c: 13, f: 0.3, unit: 'stuk', pieceG: 70, cat: 'groenten', months: [10, 11, 12, 1, 2, 3] },
  fruit:           { n: 'fruit naar keuze (banaan, appel, mandarijnen)', k: 65, p: 0.8, c: 16, f: 0.2, unit: 'stuk', pieceG: 130, piece: 'stuk', pieces: 'stuks', cat: 'groenten',
    tip: 'Wat je in huis hebt of in promo is, mag gemengd: 1 stuk = 1 banaan, 1 appel of 2 mandarijnen.' },
  aardbeien:       { n: 'aardbeien', k: 32, p: 0.7, c: 7.7, f: 0.3, unit: 'g', cat: 'groenten', pc: ['aardbei', 'aardbeien', 15] },

  // ---------- diepvries ----------
  spinazie:        { n: 'spinazie (diepvries)', k: 23, p: 2.9, c: 1.4, f: 0.4, unit: 'g', cat: 'diepvries' },
  erwten:          { n: 'erwtjes (diepvries)', k: 81, p: 5.4, c: 10, f: 0.4, unit: 'g', cat: 'diepvries' },
  ovenfriet:       { n: 'ovenfrietjes (diepvries)', k: 160, p: 2.5, c: 24, f: 5.5, unit: 'g', cat: 'diepvries',
    tip: 'Ovenfrietjes of airfryerfrietjes (bv. Aviko of McCain): veel lichter dan frietjes uit de frituur.' },
  boontjes:        { n: 'prinsessenboontjes (diepvries)', k: 31, p: 1.8, c: 4.7, f: 0.1, unit: 'g', cat: 'diepvries' },
  bessen:          { n: 'blauwe bessen (diepvries)', k: 57, p: 0.7, c: 14, f: 0.3, unit: 'g', cat: 'diepvries' },

  // ---------- snacks ----------
  noten:           { n: 'ongezouten gemengde noten', k: 620, p: 18, c: 12, f: 55, unit: 'g', cat: 'snacks' },
  cashew:          { n: 'ongezouten cashewnoten', k: 590, p: 18, c: 27, f: 46, unit: 'g', cat: 'snacks' },
  eiwitreep:       { n: 'proteïnereep (60 g)', k: 340, p: 33, c: 33, f: 12, unit: 'stuk', pieceG: 60, cat: 'snacks',
    tip: 'Minstens 15–20 g eiwit per reep en max. ± 250 kcal (bv. Barebells, Grenade of huismerk). Een gewone mueslireep is geen proteïnereep.' },

  // ---------- kruiden, olie & voorraad ----------
  olie:            { n: 'olijf- of zonnebloemolie', k: 884, p: 0, c: 0, f: 100, unit: 'ml', cat: 'kruiden', pantry: true },
  paprikapoeder:   { n: 'paprikapoeder', k: 0, p: 0, c: 0, f: 0, unit: 'g', cat: 'kruiden', pantry: true, free: true },
  kerrie:          { n: 'kerriepoeder', k: 0, p: 0, c: 0, f: 0, unit: 'g', cat: 'kruiden', pantry: true, free: true },
  oregano:         { n: 'Italiaanse kruiden', k: 0, p: 0, c: 0, f: 0, unit: 'g', cat: 'kruiden', pantry: true, free: true },
  kaneel:          { n: 'kaneel', k: 0, p: 0, c: 0, f: 0, unit: 'g', cat: 'kruiden', pantry: true, free: true },
  nootmuskaat:     { n: 'nootmuskaat', k: 0, p: 0, c: 0, f: 0, unit: 'g', cat: 'kruiden', pantry: true, free: true },
  tijm:            { n: 'tijm en laurier', k: 0, p: 0, c: 0, f: 0, unit: 'g', cat: 'kruiden', pantry: true, free: true },
  salie:           { n: 'salie (vers of gedroogd)', k: 0, p: 0, c: 0, f: 0, unit: 'g', cat: 'kruiden', pantry: true, free: true },
  peperzout:       { n: 'peper en zout', k: 0, p: 0, c: 0, f: 0, unit: 'g', cat: 'kruiden', pantry: true, free: true },
};

// Vervangen in een recept (receptpagina): ingrediënten die elkaars rol kunnen overnemen. kcal: zelfde kcal i.p.v.
// zelfde gewicht (rijst ↔ aardappelen). best: de beste voorstellen per ingrediënt (eerst getoond).
export const SWAPS = [
  { ids: ['kipfilet', 'kippendij', 'biefstuk', 'kalfsvlees', 'kalkoenrollade', 'kabeljauw'] },
  { ids: ['hambeleg', 'kipbeleg', 'kaas'] },
  { ids: ['aardappel', 'krieltjes', 'ovenfriet'], kcal: true },
  { ids: ['broccoli', 'bloemkool', 'boontjes', 'erwten', 'wortel', 'witloof', 'sla'] },
  { ids: ['brood', 'baguette'], kcal: true },
];
export const SWAP_BEST = {
  aardappel: ['krieltjes', 'ovenfriet'], krieltjes: ['aardappel', 'ovenfriet'], ovenfriet: ['aardappel', 'krieltjes'],
  broccoli: ['bloemkool', 'boontjes'], bloemkool: ['broccoli', 'boontjes'], erwten: ['wortel', 'boontjes'], wortel: ['erwten', 'boontjes'],
  kipfilet: ['kippendij', 'kalkoenrollade'], kabeljauw: ['kipfilet'],
};
