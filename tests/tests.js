// Eenvoudige tests zonder framework. Open tests/tests.html (via een lokale server) of headless Chrome.
import { FOODS } from '../js/data/foods.js';
import { RECIPES } from '../js/data/recipes.js';
import { targets, ageOn, goalEta } from '../js/nutrition/calc.js';
import { treats, isTreat, treatKcal, treatNudge, isGoodSnack, freeBudget, freeWeek, matchFoods, mealAt, fromProduct, portion, unitsFor, dayAllowance, suggest, mealFor, eatenItem, stomachTips } from '../js/nutrition/free.js';
import { QUICK_FOODS } from '../js/data/quick-foods.js';
import {
  generateWeek, recipeMacros, factorFor, roundAmount, scaledIngredients, shoppingList, dayTotals,
  rescale,
  shoppingTrips, recipeShopping, cookDays, cookMax, officeBreakfasts, swapMeal, displayAmount, piecesOf, eatenPortion, SLOTS, recipeById, prepSessions, prepPlan, PREP_MAX_MINUTES, setFree, freeCount, FREE_KCAL, recipeIds, familyDinner, firstPart,
  recipeFoods, applySwaps, swapAmount, swapOptions,
} from '../js/nutrition/planner.js';
import { fromBelgian, mondayOf, dayIndex, addDays } from '../js/dates.js';
import { muscleZones } from '../js/training/muscles.js';
import { weekReview, proteinIdea } from '../js/review.js';
import { bodyFat, weightTrend, signedKg, weekly } from '../js/measure.js';
import { parseBackup, backupDue, prune } from '../js/store.js';
import { progressOf } from '../js/progress.js';
import { monthGrid, shiftMonth, foodMark, monthStats } from '../js/calendar.js';
import { POSTURE_EXERCISES, DESK_TIPS } from '../js/posture.js';
import { byCode } from '../js/training/catalog.js';

const results = [];
function test(name, fn) {
  try {
    fn();
    results.push(`OK   ${name}`);
  } catch (e) {
    results.push(`FAIL ${name}: ${e.message}`);
  }
}
function eq(a, b, msg = '') {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} verwacht ${JSON.stringify(b)}, kreeg ${JSON.stringify(a)}`);
}
function throws(fn) {
  try { fn(); } catch { return; }
  throw new Error('verwacht een fout');
}
function ok(cond, msg) {
  if (!cond) throw new Error(msg);
}

const profile = { sex: 'm', birth: '1995-06-15', height: 178, weight: 75, goal: 'recomp', trainingDays: 3 };
const t = targets(profile, '2026-11-08');
// vaste testinstellingen, los van de standaard van deze versie (die is op papa afgestemd)
const settings = { officeDays: [1, 3], officeLunch: 'out', prep: 'zo-wo', excluded: [], familyDinner: true, stomach: false, notEat: [], less: [], like: [] };

test('leeftijd', () => {
  eq(ageOn('2000-02-01', '2026-11-08'), 26);
  eq(ageOn('2000-11-09', '2026-11-08'), 25);
});

test('doelen: BMR 1713, rustig afvallen ± 2100 kcal, eiwit 1,6 g per kg streefgewicht', () => {
  eq(t.bmr, 1713);
  eq(t.maintenance, 2398);
  eq(t.kcal, 2100);
  eq(t.protein, 120);
  eq(targets({ ...profile, targetWeight: 70 }, '2026-11-08').protein, 112); // vet heeft geen eiwit nodig
  eq(targets({ ...profile, goal: 'muscle', targetWeight: 70 }, '2026-11-08').protein, 135); // bijkomen: huidig gewicht
  ok(t.carbs > 150 && t.carbs < 260, `koolhydraten ${t.carbs}`);
});

test('alle ingrediënten bestaan', () => {
  for (const r of RECIPES) for (const [id] of r.ingredients) ok(FOODS[id], `${r.id}: ${id}`);
});

test('niets dat de gebruiker niet lust', () => {
  const banned = [/aubergine/, /olijven/, /geitenkaas/, /platte kaas/, /witte pens/, /(^| )kaas/, /mossel/, /stoofvlees/, /zalm/, /tonijn/, /peterselie/,
    /gember/, /^look/, /^ui$/, /lente-ui/];
  for (const r of RECIPES) {
    for (const [id] of r.ingredients) {
      const n = FOODS[id].n.toLowerCase();
      for (const b of banned) ok(!b.test(n), `${r.id} bevat ${n}`);
    }
  }
});

test('recepten hebben realistische kcal', () => {
  for (const r of RECIPES) {
    const m = recipeMacros(r);
    if (r.type === 'hoofd') ok(m.kcal >= 450 && m.kcal <= 700, `${r.id}: ${m.kcal} kcal`);
    if (r.type === 'ontbijt') ok(m.kcal >= 350 && m.kcal <= 550, `${r.id}: ${m.kcal} kcal`);
    if (r.type === 'snack') ok(m.kcal >= 100 && m.kcal <= 260, `${r.id}: ${m.kcal} kcal`);
    ok(r.steps.length >= 1, `${r.id} heeft geen stappen`);
  }
});

test('afronden', () => {
  eq(roundAmount(FOODS.kipfilet, 163), 160);
  eq(roundAmount(FOODS.kipfilet, 167), 170);
  eq(roundAmount(FOODS.rijst, 77), 75);
  eq(roundAmount(FOODS.sojasaus, 16.4), 16);
  eq(roundAmount(FOODS.ei, 3.4), 3);
  eq(roundAmount(FOODS.banaan, 0.6), 0.5);
  eq(roundAmount(FOODS.peperzout, 5), 0);
});

test('weergave hoeveelheden', () => {
  eq(displayAmount('brood', 3), { qty: '3 sneden', name: 'wit brood' });
  eq(displayAmount('ei', 7), { qty: '7', name: 'eieren' });
  eq(displayAmount('banaan', 0.5), { qty: '½', name: 'banaan' });
  eq(displayAmount('aardappel', 1000).qty, '1 kg');
  eq(displayAmount('kipfilet', 1450).qty, '1,5 kg');
});

test('schaalfactor binnen grenzen', () => {
  const r = recipeById('kip-teriyaki');
  const f = factorFor(r, 600);
  ok(f >= 0.7 && f <= 1.6, `factor ${f}`);
  ok(Math.abs(recipeMacros(r, f).kcal - 600) < 60, `kcal ${recipeMacros(r, f).kcal}`);
});

const plan = generateWeek('2026-11-09', settings, t, { seed: 1 });

test('weekplan heeft alle maaltijden', () => {
  const dates = Object.keys(plan.days);
  eq(dates.length, 7);
  for (const d of dates) for (const s of SLOTS) {
    const office = ['2026-11-10', '2026-11-12'].includes(d);
    if (!s.startsWith('snack')) ok(plan.days[d][s], `${d} ${s}`);
    ok(plan.days[d].snack1 && !plan.days[d].snack2, `${d}: één tussendoortje`);
    if (office) ok(recipeById(plan.days[d].snack1.recipe).office, `${d}: meeneembaar tussendoortje op kantoor`);
  }
});


test('gekookte eieren horen bij de meal prep', () => {
  const p = JSON.parse(JSON.stringify(plan));
  for (const day of Object.values(p.days)) for (const s of SLOTS) if (day[s] && recipeById(day[s].recipe || 'x')?.boiledEggs) delete day[s];
  p.days['2026-11-09'].ontbijt = { recipe: 'boterhammen-ham-ei', factor: 1 };
  p.days['2026-11-12'].ontbijt = { recipe: 'boterhammen-beleg', factor: 1 };
  p.days['2026-11-15'].snack1 = { recipe: 'snack-eieren', factor: 1 };
  const s = prepSessions(p);
  eq(s.map((x) => x.eggs), [2, 3]);
  ok(!prepSessions({ ...p, prep: 'geen' }).length, 'geen meal prep: vers koken');
});

test('recept aanpassen: eigen hoeveelheden en vervangen', () => {
  const r = recipeById('pasta-bolognese');
  const own = { ...r, exact: { rundgehakt: 117.5 } };
  eq(scaledIngredients(own, 1.2, 2).find((i) => i.id === 'rundgehakt').amount, 235);
  eq(displayAmount('rundgehakt', 235).qty, '235 g');
  ok(recipeMacros(own, 1).kcal < recipeMacros(r, 1).kcal, 'minder gehakt = minder kcal');
  eq(swapOptions('pasta')[0], 'pastawit');
  ok(swapOptions('komkommer').slice(0, 3).includes('appel'), 'komkommer → ook fruit');
  ok(Math.abs(swapAmount('rijst', 'aardappel', 75) * FOODS.aardappel.k - 75 * FOODS.rijst.k) < 1, 'rijst ↔ aardappel: zelfde kcal');
  eq(swapAmount('komkommer', 'paprika', 80), 80);
  applySwaps({ 'pasta-bolognese': { pasta: 'pastawit' } });
  const sw = scaledIngredients(recipeById('pasta-bolognese'));
  ok(sw.some((i) => i.id === 'pastawit' && i.orig === 'pasta') && !sw.some((i) => i.id === 'pasta'), 'vervangen');
  applySwaps({});
  ok(recipeById('pasta-bolognese').ingredients.some(([id]) => id === 'pasta'), 'terugzetten');
  for (const x of RECIPES) if (x.source) ok(/^https:\/\//.test(x.source), `${x.id}: bron`);
});

test('meal prep: werkwijze in één keer', () => {
  for (const r of RECIPES.filter((x) => x.type === 'hoofd' && x.mealprep)) {
    ok(r.phases && r.phases.length === r.steps.length && /^[OWSBPA]+$/.test(r.phases), `${r.id}: fases ${r.phases}`);
  }
  const item = (id) => ({ recipe: recipeById(id), batch: { factor: 1 }, portions: 2 });
  const pp = prepPlan({ items: [item('pasta-kip-champignons'), item('butternut-kip')], eggs: 4 });
  eq(pp.steps.length, 6 + 8 + 1 + 1);
  ok(pp.steps[0].text.includes('oven') && pp.steps[1].text.includes('bakplaat'), 'butternut eerst in de oven');
  ok(pp.steps.findIndex((s) => s.recipe === 'Eieren') < pp.steps.findIndex((s) => s.text.startsWith('Bak de kip')), 'eieren bij het water');
  eq(pp.steps.at(-1).recipe, 'Opbergen');
  const kip = pp.shared.find((s) => s.name === FOODS.kipfilet.n);
  ok(kip && kip.parts.length === 2 && kip.hint.includes('in één keer'), 'kipfilet in één keer');
  for (const r of [recipeById('pasta-kip-champignons'), recipeById('butternut-kip')]) {
    let last = -1;
    for (const st of r.steps) { const i = pp.steps.findIndex((s) => s.text === st); ok(i > last, `${r.id}: volgorde`); last = i; }
  }
});

test('kantoordagen: middag buiten de deur', () => {
  ok(plan.days['2026-11-10'].middag.office, 'dinsdag');
  ok(plan.days['2026-11-12'].middag.office, 'donderdag');
  ok(!plan.days['2026-11-11'].middag.office, 'woensdag');
});

test('meal prep zondag + woensdag, weekend vers', () => {
  const whens = [...new Set(plan.batches.map((b) => b.when))];
  eq(whens, ['zondag', 'woensdag']);
  const portions = plan.batches.reduce((s, b) => s + b.slots.length, 0);
  eq(portions, 8); // ma m+a, di a, wo m | wo a, do a, vr m, za m (vr- en za-avond vrij)
  for (const b of plan.batches) ok(recipeById(b.recipe).mealprep, `${b.recipe} is geen meal prep`);
  ok(plan.days['2026-11-13'].avond.free && plan.days['2026-11-14'].avond.free, 'vr- en za-avond vrij');
  ok(!plan.days['2026-11-15'].avond.batch, 'zondagavond vers');
  const sessions = prepSessions(plan);
  eq(sessions.length, 2);
});

test('geen hoofdgerecht dubbel buiten zijn batch', () => {
  const seen = new Map();
  for (const [d, day] of Object.entries(plan.days)) {
    for (const s of ['middag', 'avond']) {
      const e = day[s];
      if (!e.recipe) continue;
      const key = e.batch || `${d}${s}`;
      if (seen.has(e.recipe)) eq(seen.get(e.recipe), key, `${e.recipe} komt twee keer voor`);
      seen.set(e.recipe, key);
    }
  }
});

test('dagtotaal dicht bij het doel', () => {
  const d = dayTotals(plan, '2026-11-09', {}).planned;
  ok(Math.abs(d.kcal - t.kcal) <= 200, `maandag ${d.kcal} kcal vs ${t.kcal}`);
  ok(d.p >= t.proteinMin, `eiwit ${d.p} < ${t.proteinMin}`);
});

test('gegeten telt enkel afgevinkte maaltijden + extra', () => {
  const log = { eaten: { ontbijt: true }, extras: [{ name: 'koekje', kcal: 100, p: 1 }] };
  const d = dayTotals(plan, '2026-11-09', log);
  const bf = plan.days['2026-11-09'].ontbijt;
  eq(d.eaten.kcal, recipeMacros(recipeById(bf.recipe), bf.factor).kcal + 100);
});

test('kantoorlunch gebruikt gekozen optie', () => {
  const d1 = dayTotals(plan, '2026-11-10', { eaten: { middag: true }, office: 'kfc' });
  eq(d1.eaten.kcal, 1000);
});
test('kooklijst: porties per dag, zoeken op ingrediënt', () => {
  const r = RECIPES.find((x) => x.type === 'hoofd');
  const [id, base] = r.ingredients[0];
  const one = recipeShopping([[r.id, 1]]).groups.flatMap((g) => g.items).find((i) => i.id === id);
  const three = recipeShopping([[r.id, 3], ['bestaat-niet', 2]]).groups.flatMap((g) => g.items).find((i) => i.id === id);
  ok(one && three && three.amount >= one.amount * 2 && one.amount >= base, 'porties niet geschaald');
  const prep = RECIPES.find((x) => x.mealprep), fresh = RECIPES.find((x) => x.type === 'hoofd' && !x.mealprep), snack = RECIPES.find((x) => x.type === 'snack');
  eq(cookDays(fresh), 1); eq(cookDays(snack), 3); eq(cookDays(prep), 2); eq(cookMax(prep), prep.keeps);
  ok(matchFoods('scampi', RECIPES, (x) => x.name + x.ingredients.map(([i]) => FOODS[i].name).join(' ')).length > 0, 'scampi niet gevonden');
});

test('boodschappenlijst bevat meal-prepporties', () => {
  const list = shoppingList(plan);
  const all = list.groups.flatMap((g) => g.items);
  ok(all.length > 10, 'te weinig items');
  ok(list.pantry.length > 0, 'geen voorraad');
  const b = plan.batches[0];
  const r = recipeById(b.recipe);
  const main = r.ingredients[0][0];
  const perPortion = scaledIngredients(r, b.factor, 1)[0].perPortion;
  const item = all.find((i) => i.id === main);
  ok(item.amount >= perPortion * b.slots.length, `${main}: ${item.amount} < ${perPortion * b.slots.length}`);
  ok(!all.some((i) => FOODS[i.id].pantry), 'voorraad hoort apart');
});

test('boodschappen in twee keer: vers apart, houdbaar en voorraad in één keer', () => {
  const items = (l) => l.groups.flatMap((g) => g.items);
  const [a, b] = shoppingTrips(plan).map(items);
  ok(a.length > 5 && b.length > 0, 'lege beurt');
  ok(b.some((i) => ['vlees', 'groenten'].includes(FOODS[i.id].cat)), 'geen vers in 2e beurt');
  eq(shoppingTrips(plan)[1].pantry.length, 0);
  for (const w of items(shoppingList(plan))) {
    const both = [a, b].map((l) => l.find((i) => i.id === w.id));
    ok(both.some(Boolean), `${w.id} ontbreekt`);
    // tweede keer enkel wat de verpakking van de eerste keer niet dekt
    if (both[1] && w.amount <= (both[0]?.amount || 0)) ok(false, `${w.id} dubbel`);
  }
});
test('wissel meal prep wisselt de hele batch', () => {
  const b = plan.batches[0];
  const first = b.slots[0];
  const p2 = swapMeal(plan, first.date, first.slot, settings, t);
  const nb = p2.batches.find((x) => x.id === b.id);
  ok(nb.recipe !== b.recipe, 'zelfde recept');
  for (const sl of nb.slots) eq(p2.days[sl.date][sl.slot].recipe, nb.recipe);
  eq(plan.batches[0].recipe, b.recipe, 'origineel gewijzigd');
});
test('weinig stappen: lager onderhoud, trainingen tellen mee', () => {
  const low = targets({ ...profile, steps: 'low' }, '2026-11-08');
  ok(low.maintenance < t.maintenance - 150, `onderhoud ${low.maintenance}`);
  ok(targets({ ...profile, steps: 'low', trainingDays: 1 }, '2026-11-08').maintenance < low.maintenance, 'trainingen tellen niet');
});
test('nieuw dagdoel: zelfde menu, kleinere porties, batch samen', () => {
  const p2 = rescale(plan, 0.9);
  eq(recipeIds(p2), recipeIds(plan));
  const b = p2.batches[0];
  ok(b.factor < plan.batches[0].factor, 'batch niet kleiner');
  for (const sl of b.slots) eq(p2.days[sl.date][sl.slot].factor, b.factor);
});
test('wraps: 2 per portie (schalen niet mee), afvinken per stuk met eigen kcal per wrap', () => {
  const r = recipeById('kip-wraps');
  for (const f of [0.7, 1, 1.6]) eq(scaledIngredients(r, f).find((i) => i.id === 'wrap').perPortion, 2, `factor ${f}`);
  eq(displayAmount('wrap', 2).qty, '2');
  const pc = piecesOf(r, 1.5);
  eq([pc.n, pc.one, pc.many, pc.kcal], [2, 'wrap', 'wraps', 195]);
  eq(piecesOf(recipeById('kip-teriyaki')), null);
  const m = recipeMacros(r, 1.5), two = eatenPortion(r, 1.5, { n: 2 });
  ok(Math.abs(two.kcal - m.kcal) <= 1 && Math.abs(two.p - m.p) <= 1, `2 wraps = 1 portie (${two.kcal} vs ${m.kcal})`);
  const three = eatenPortion(r, 1.5, { n: 3 });
  ok(Math.abs(three.kcal - two.kcal - 195) <= 1, 'extra wrap = enkel de wrap, zelfde vulling');
  eq(three.name, 'Wraps met kip, komkommer en yoghurtsaus · 3 wraps');
  eq(eatenPortion(r, 1.5, { n: 3, kcal: 151 }).kcal - three.kcal, -132); // lichtere wraps: 3 × −44 kcal
  // grootte: hoofdmaaltijd zonder stuks schaalt helemaal, met stuks enkel de vulling
  const sp = recipeById('kip-teriyaki'), plain = recipeMacros(sp, 1);
  eq(eatenPortion(sp, 1).kcal, plain.kcal);
  ok(Math.abs(eatenPortion(sp, 1, { size: 1.5 }).kcal - plain.kcal * 1.5) <= 1, 'groter bord');
  eq(eatenPortion(sp, 1, { size: 0.75 }).name, `${sp.name} · kleiner`);
  ok(Math.abs(eatenPortion(r, 1.5, { n: 2, size: 1.5 }).kcal - two.kcal - (m.kcal - 2 * 195) / 2) <= 1, 'meer vulling');
  const oil = scaledIngredients(r, 1.5).find((i) => i.id === 'olie').perPortion;
  ok(Math.abs(two.kcal - eatenPortion(r, 1.5, { n: 2, airfryer: true }).kcal - oil * 8.84) <= 1, 'airfryer: olie telt niet');
  eq(eatenPortion(sp, 1, { airfryer: true }).kcal, plain.kcal); // enkel bij recepten met orAirfryer
  // afgevinkt met een eigen hoeveelheid telt i.p.v. de geplande portie
  const date = plan.monday, slot = SLOTS.find((sl) => plan.days[date][sl] && !plan.days[date][sl].office);
  const base = dayTotals(plan, date, { eaten: { [slot]: true } }).eaten.kcal;
  eq(dayTotals(plan, date, { eaten: { [slot]: { name: 'x', kcal: 123, p: 4, c: 0, f: 0 } } }).eaten, { kcal: 123, p: 4, c: 0, f: 0 });
  ok(base > 0, 'gewoon afvinken telt de portie');
});
test('vrije modus: budget krijgt de helft van extra beweging, vervangen training niet', () => {
  const b = freeBudget(t, [{ kcal: 300, replaces: null }, { kcal: 500, replaces: '2026-11-09' }]);
  eq(b.kcal, t.kcal + 150);
  eq(b.burned, 300);
});
test('vrije modus: zoeken, portie, product per 100 g', () => {
  ok(matchFoods('choco boterham', QUICK_FOODS).some((x) => x.name === '3 boterhammen met choco'), 'choco niet gevonden');
  const scampi = matchFoods('scampi', recipeFoods());
  ok(scampi.length > 0 && scampi.every((x) => x.k > 0 && x.name), 'gerechten van de app niet te zoeken');
  eq(mealAt(8), 'ontbijt'); eq(mealAt(12.5), 'middag'); eq(mealAt(19), 'avond');
  const f = fromProduct({ product_name: 'Granola chocolade', brands: ['xx:Delhaize'], serving_quantity: 50, nutriments: { 'energy-kcal_100g': 430, proteins_100g: 9, carbohydrates_100g: 60, fat_100g: 15 } });
  eq(f.name, 'Granola chocolade (Delhaize)'); eq(f.g, 50);
  eq(portion(f, 50).kcal, 215);
  eq(portion(QUICK_FOODS[0], 2).kcal, QUICK_FOODS[0].k * 2);
  const mayo = QUICK_FOODS.find((x) => x.name === 'Mayonaise');
  eq([portion(mayo, 2, 'soeplepel').kcal, portion(mayo, 2, 'soeplepel').name], [204, 'Mayonaise · 2 soeplepels']);
  eq(portion(f, 1, 'sneetje').name, 'Granola chocolade (Delhaize) · 1 sneetje');
  const orange = { name: 'Sinaasappel (Delhaize)', k: 47, p: 1, c: 12, f: 0, per: 100, g: 100 };
  eq([portion(orange, 2, 'stuk').kcal, portion(orange, 2, 'stuk').name], [132, 'Sinaasappel (Delhaize) · 2 stuks']);
  eq([unitsFor(orange).at(-1)[0], unitsFor({ name: 'Appelsap' }).some(([id]) => id === 'stuk')], ['stuk', false]);
  eq(fromProduct({ product_name: 'x', nutriments: {} }), null);
});
test('vrije modus: ingegeven eten controleren', () => {
  eq(eatenItem({ name: ' Pizza ', kcal: '850,4', p: '30' }), { name: 'Pizza', kcal: 850, p: 30, c: 0, f: 0 });
  throws(() => eatenItem({ name: '[object HTMLInputElement]', kcal: 100 }));
  throws(() => eatenItem({ name: { value: 'x' }, kcal: 100 }));
  throws(() => eatenItem({ name: '', kcal: 100 }));
  throws(() => eatenItem({ name: 'Choco', kcal: '' }));
});
test('back-up: structuur controleren vóór terugzetten', () => {
  const b = (x) => JSON.stringify({ app: 'sport-web', exported: '2026-12-06T10:00:00Z', ...x });
  eq(parseBackup(b({ profile: { name: 'Voorbeeld' }, plans: {}, calm: [], weighDay: 2 })).weighDay, 2);
  eq(parseBackup(b({ profile: null })).profile, null);
  throws(() => parseBackup('{kapot'));
  throws(() => parseBackup(JSON.stringify({ app: 'iets anders' })));
  throws(() => parseBackup('null'));
  throws(() => parseBackup(b({ plans: [] })));
  throws(() => parseBackup(b({ measurements: {} })));
  throws(() => parseBackup(b({ profile: 'x' })));
  throws(() => parseBackup(b({ weighDay: 'ma' })));
});
test('back-up: herinnering en oude weekmenu\'s opruimen', () => {
  const s = { profile: {}, training: { plan: { created: '2026-11-01' } } };
  eq([backupDue(s, '2026-11-07'), backupDue(s, '2026-11-08')], [false, true]);
  eq([backupDue({ ...s, lastBackup: '2026-11-08' }, '2026-11-21'), backupDue({ ...s, lastBackup: '2026-11-08' }, '2026-11-22')], [false, true]);
  eq(backupDue({ profile: null }, '2026-12-01'), false);
  const p = prune({ plans: { '2026-10-12': 1, '2026-10-19': 2 }, shopping: { '2026-10-12': {} }, log: { '2026-01-01': {} } }, '2026-12-16');
  eq([Object.keys(p.plans), Object.keys(p.shopping), Object.keys(p.log), 'undo' in p], [['2026-10-19'], [], ['2026-01-01'], false]);
});
test('vooruitgang: trainingen per week en beste set per oefening', () => {
  const set = (value) => ({ code: 'WALL_PUSHUP', block: 'MAIN', value });
  const p = progressOf({
    '2026-11-23': { status: 'COMPLETED', durationMin: 40, sets: [set(8), set(7), { code: 'WALL_PUSHUP', block: 'WARMUP', value: 20 }] },
    '2026-11-25': { status: 'PARTIAL', durationMin: 20, sets: [set(10)] },
    '2026-11-27': { status: 'SKIPPED', sets: [] },
    '2026-12-02': { status: 'COMPLETED', durationMin: 45, sets: [set(9)] },
    '2026-12-09': { status: 'COMPLETED', sets: [set(15)] }, // nog niet gebeurd
  }, '2026-12-06', 3);
  eq([p.trainings, p.minutes, p.records], [3, 105, 1]);
  eq(p.weeks, [{ monday: '2026-11-23', n: 2 }, { monday: '2026-11-30', n: 1 }]);
  const e = p.exercises[0];
  eq([e.code, e.first, e.best, e.bestDate, e.times, e.unit], ['WALL_PUSHUP', 8, 10, '2026-11-25', 3, 'herh.']);
});
test('gevoelige maag: tips, minder zware gerechten, 5 eetmomenten', () => {
  const tips = stomachTips([{ name: 'Pizza salami (hele)', kcal: 1050, p: 45 }]);
  eq(tips.length, 2);
  ok(tips[0].startsWith('Vettig'), tips[0]);
  eq(stomachTips([{ name: 'Skyr met fruit', p: 15 }, { name: 'Origineel broodje', p: 10 }]), []);
  ok(stomachTips([{ name: 'Pintje (25 cl)' }])[0].startsWith('Alcohol'));
  const pool = ['pasta-bolognese', 'chili-con-carne', 'kip-curry', 'balletjes-tomatensaus', 'wok-varken-noedels', 'nasi-goreng', 'burrito-bowl', 'kabeljauw-spinazie', 'scampi-wok'];
  const excluded = RECIPES.filter((r) => r.type === 'hoofd' && !pool.includes(r.id)).map((r) => r.id);
  const heavy = (stomach) => [1, 2, 3, 4, 5, 6].reduce((n, seed) => n
    + recipeIds(generateWeek('2026-11-09', { ...settings, excluded, stomach }, t, { seed })).filter((id) => recipeById(id).heavy).length, 0);
  ok(heavy(true) < heavy(false), `zwaar: ${heavy(true)} vs ${heavy(false)}`);
  const p = generateWeek('2026-11-09', { ...settings, snacks: 1, stomach: true }, t, { seed: 1 });
  ok(p.days['2026-11-09'].snack1 && p.days['2026-11-09'].snack2, '2 tussendoortjes op een thuisdag');
});
test('eet ik niet, liever niet te vaak en ruimte voor snoep', () => {
  const prefs = { ...settings, officeDays: [], familyDinner: false, stomach: true, notEat: ['champignons', 'paprika', 'pindakaas'] };
  const ids = (s, seed) => recipeIds(generateWeek('2026-11-09', s, t, { seed }));
  const eggs = (less) => [1, 2, 3, 4, 5, 6].reduce((n, seed) => n + ids({ ...prefs, less }, seed).filter((id) => recipeById(id).ingredients.some(([f]) => f === 'ei')).length, 0);
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const bad = ids({ ...prefs, less: ['ei'] }, seed).filter((id) => recipeById(id).ingredients.some(([f]) => prefs.notEat.includes(f)));
    eq(bad, [], `seed ${seed}`);
  }
  ok(eggs(['ei']) < eggs([]), `eieren: ${eggs(['ei'])} vs ${eggs([])}`);
  const like = ['kipfilet', 'biefstuk', 'kalfsvlees', 'kalkoenrollade', 'erwten', 'wortel', 'sla', 'boontjes', 'witloof', 'broccoli', 'bloemkool', 'kabeljauw'];
  const fav = (l) => [1, 2, 3, 4, 5, 6].reduce((n, seed) => n + ids({ ...prefs, like: l }, seed).filter((id) => recipeById(id).type === 'hoofd' && recipeById(id).ingredients.some(([f]) => like.includes(f))).length, 0);
  ok(fav(like) > fav([]), `graag: ${fav(like)} vs ${fav([])}`);
  const week = (treat) => { const p = generateWeek('2026-11-09', { ...prefs, treat }, t, { seed: 1 }); return Object.keys(p.days).reduce((s, d) => s + dayTotals(p, d, {}).planned.kcal, 0) / 7; };
  const diff = week(0) - week(350);
  ok(diff > 250 && diff < 450, `snoepruimte ${Math.round(diff)}`);
  ok(recipeIds(generateWeek('2026-11-09', { ...prefs, notEat: ['brood', 'chocogranola', 'havermout', 'ei', 'melk'] }, t, { seed: 1 })).length > 0, 'alles weg: toch een menu');
  eq([isTreat({ name: 'Cola (33 cl)' }), isTreat({ name: 'Frangipane (per stuk)' }), isTreat({ name: 'Cola zero (33 cl)' }), isTreat({ name: 'Granola met chocolade en melk (kom)' }), isTreat({ name: 'Rijstwafel', ok: true })],
    [true, true, false, false, false]);
  eq(treatKcal([{ name: 'Cola (33 cl)', kcal: 140 }, { name: 'Appel', kcal: 80 }, { name: 'Zakje chips (40 g)', kcal: 215 }]), 355);
  eq([treatNudge(350, '2026-12-01', '2026-12-15'), treatNudge(350, '2026-12-02', '2026-12-15'), treatNudge(150, '2026-11-01', '2026-12-15'), treatNudge(0, null, '2026-12-15')], [250, null, null, null]);
});
test('kalender: weken van de maand, maand verschuiven, totalen', () => {
  const g = monthGrid('2026-12');
  eq([g.length, g[0][0], g.at(-1)[6]], [5, '2026-11-30', '2027-01-03']);
  eq([shiftMonth('2026-12', 1), shiftMonth('2026-01', -1), shiftMonth('2026-05', 0)], ['2027-01', '2025-12', '2026-05']);
  eq([foodMark({ logged: true, kcal: 2150, budget: 2000 }), foodMark({ logged: true, kcal: 2300, budget: 2000 }), foodMark({ logged: false })], ['ok', 'over', null]);
  const st = monthStats([
    { date: '2026-12-01', training: 'done', sport: 0, food: 'ok', weight: 75.4 },
    { date: '2026-12-03', training: 'missed', sport: 1, food: 'over', weight: null },
    { date: '2026-12-04', training: 'optional', sport: 0, food: null, weight: null },
    { date: '2026-12-05', training: 'substituted', sport: 1, food: null, weight: 74.8 },
    { date: '2026-12-09', training: 'planned', sport: 0, food: null, weight: null },
  ], '2026-12-06');
  eq(st, { done: 2, planned: 3, sport: 2, ok: 1, logged: 2, weight: -0.6 });
});
test('vrije modus: weekoverzicht en tekort', () => {
  const w = freeWeek(t, [{ date: '2026-11-09', items: [{ kcal: 1800 }], activities: [] }, { date: '2026-11-10', items: [], activities: [] }]);
  eq(w.avg, 1800);
  eq(w.deficit, t.maintenance - 1800);
  ok(w.rows[1].logged === false, 'lege dag telt mee');
});
test('vrije modus: dagbudget schuift mee met de week (pizza op maandag → rest iets minder)', () => {
  const rows = ['09', '10', '11', '12', '13', '14', '15'].map((d) => ({ date: `2026-11-${d}`, budget: 2000, eaten: 0, logged: false }));
  rows[0] = { ...rows[0], eaten: 2600, logged: true };
  eq(dayAllowance(rows, '2026-11-10'), { kcal: 1900, adj: -100 });
  eq(dayAllowance(rows, '2026-11-09').adj, 0);
  rows[1] = { ...rows[1], eaten: 5000, logged: true };
  eq(dayAllowance(rows, '2026-11-11').adj, -400); // nooit meer dan 400 minder
});
test('vrije modus: voorstel blijft tot je het afvinkt of wegdoet, porties geschaald', () => {
  const planned = [{ slot: 'ontbijt', name: 'Granola', kcal: 400 }, { slot: 'snack1', kcal: 150 }, { slot: 'middag', kcal: 600 }, { slot: 'snack2', kcal: 150 }, { slot: 'avond', kcal: 600 }];
  const s = suggest(planned, [{ meal: 'ontbijt', name: 'Granola' }, { meal: 'middag', name: 'Pizza' }, { meal: 'tussendoor', name: 'Koek', from: 'snack1' }], 1215, ['snack2']);
  eq(s.slots, ['middag', 'avond']); // pizza laat het middagvoorstel staan
  eq(s.factor, 1);
  eq(suggest(planned, [], 100).factor, 0.6);
  eq([mealFor('middag', 'avond'), mealFor('avond', 'middag'), mealFor('snack1', 'avond'), mealFor('middag', null)], ['avond', 'avond', 'tussendoor', 'middag']);
});
test('vrije modus: goede tussendoortjes tellen niet als snoepen', () => {
  eq(treats([{ meal: 'tussendoor', ok: true }, { meal: 'tussendoor' }, { meal: 'tussendoor', from: 'snack1', name: 'Skyr' }, { meal: 'avond' }]), 1);
  ok(QUICK_FOODS.find((x) => x.name === 'Chocomelk (25 cl)').ok, 'chocomelk');
  // zelf ingevuld of online gezocht: herkend aan de naam, snoepwoorden gaan voor
  for (const name of ['Appel', 'banaan', '2 Kiwi\'s', 'Griekse yoghurt', 'Hardgekookt ei', 'Handje noten']) ok(isGoodSnack({ name }), name);
  for (const name of ['Fruitgum', 'Appeltaart', 'Fruitsap', 'Eierkoek', 'Melkchocolade', 'Chips paprika']) ok(!isGoodSnack({ name }), name);
});
test('online product: rare of onvolledige gegevens worden overgeslagen', () => {
  eq(fromProduct({ product_name: 'Олія', nutriments: { 'energy-kcal_100g': 800 } }), null);
  eq(fromProduct({ product_name: 'Olie', nutriments: { 'energy-kcal_100g': 1500 } }), null);
  eq(fromProduct({ product_name: 'Granola', nutriments: { 'energy-kcal_100g': 398, proteins_100g: 44, carbohydrates_100g: 70, fat_100g: 15 } }), null);
  eq(fromProduct({ product_name: 42, nutriments: { 'energy-kcal_100g': 100 } }), null);
  eq(fromProduct({ product_name: 'Crème brûlée', brands: [7, 'xx:Merk'], nutriments: { 'energy-kcal_100g': 250 } }).name, 'Crème brûlée (Merk)');
});
test('zelf gekozen gerecht voor meal prep', () => {
  const b = plan.batches[0], sl = b.slots[0];
  const id = b.recipe === 'butternut-kip' ? 'pasta-kip-champignons' : 'butternut-kip';
  const p2 = swapMeal(plan, sl.date, sl.slot, settings, t, id);
  eq(p2.batches.find((x) => x.id === b.id).recipe, id);
  for (const s of b.slots) eq(p2.days[s.date][s.slot].recipe, id);
});

test('seizoen: geen asperges in november', () => {
  for (let seed = 0; seed < 20; seed++) {
    const p = generateWeek('2026-11-09', settings, t, { seed });
    for (const day of Object.values(p.days)) ok(day.avond.recipe !== 'asperges-vlaamse-wijze', `seed ${seed}`);
  }
});

test('andere voorkeuren: geen meal prep, meal prep mee naar kantoor', () => {
  const p = generateWeek('2026-11-09', { ...settings, prep: 'geen', officeLunch: 'prep' }, t, { seed: 3 });
  eq(p.batches.length, 0);
  ok(!p.days['2026-11-10'].middag.office, 'geen kantoorlunch');
  const p2 = generateWeek('2026-11-09', { ...settings, prep: 'zo' }, t, { seed: 3 });
  eq(new Set(p2.batches.map((b) => b.when)).size, 1);
});

test('datums', () => {
  eq(fromBelgian('01/02/2000'), '2000-02-01');
  eq(fromBelgian('31/02/2020'), null);
  eq(mondayOf('2026-11-08'), '2026-11-02');
  eq(dayIndex('2026-11-09'), 0);
  eq(addDays('2026-12-31', 1), '2027-01-01');
});

// ================= training =================
import { generatePlan, createPlan, asSport, shortVersion, planEnd, swapUpperLower, resolve, startMonday, evaluate, applySuggestion, estimatedMinutes, replanFrom, keepSwaps, continueFrom, SWAP, cardioBurn, doneMainSets, plannedMainSets, itemTarget } from '../js/training/library.js';
import { initialLevels, EXERCISES, byCode as exByCode, hasEquipment, alternatives } from '../js/training/catalog.js';

const EQ = ['BAND', 'DOOR_ANCHOR', 'PUNCHING_BAG', 'BENCH'];

test('schema: 13 weken, 3 dagen, fases en afsluiters zoals desktop', () => {
  const days = generatePlan('2026-11-09', [0, 2, 4]);
  eq(days.length, 39);
  eq(days.slice(0, 6).map((d) => d.workout), ['UPPER', 'LOWER', 'UPPER', 'LOWER', 'UPPER', 'LOWER']);
  eq(days[0].finisher, { rounds: 3, workSec: 120, restSec: 60 });
  eq(days[3 * 4].phase, 2);
  eq(days[3 * 4 + 2].finisher, { rounds: 8, workSec: 30, restSec: 30 }); // fase 2 laatste dag HIIT
  eq(days[3 * 8 + 2].workout, 'UPPER');
  eq(days[3 * 8 + 1].finisher, { rounds: 8, workSec: 30, restSec: 30 }); // fase 3 HIIT op onderlichaamdag
  eq(days[36].workout, 'TEST');
  eq(days[36].phase, 4);
});

test('feestdagen: geen training, krachtdag schuift naar de volgende vrije dag, cardio vervalt', () => {
  const days = generatePlan('2026-11-09', [0, 2, 4], [5]);
  const on = (d) => days.filter((x) => x.date === d).map((x) => x.type === 'CARDIO' ? 'CARDIO' : x.from);
  eq([on('2026-12-24'), on('2026-12-25'), on('2026-12-31'), on('2027-01-01')], [[], [], [], []]);
  eq(on('2026-12-26'), ['2026-12-25']); // vr Kerstdag → za, cardio van za vervalt
  eq(on('2027-01-02'), ['2027-01-01']);
  eq(days.filter((d) => d.type !== 'CARDIO').length, 39);
});

test('enkel eigen sport: trainingsdagen worden die sport vanaf de gekozen dag, geen cardio', () => {
  const plan = { days: generatePlan('2026-11-09', [1, 4], [5]) };
  const p = asSport(plan, 'SWIM', '2026-11-16');
  const before = p.days.filter((d) => d.date < '2026-11-16'), after = p.days.filter((d) => d.date >= '2026-11-16');
  eq(before, plan.days.filter((d) => d.date < '2026-11-16'));
  eq([...new Set(after.map((d) => `${d.type} ${d.workout}`))], ['SPORT SWIM']);
  eq(after.length, plan.days.filter((d) => d.date >= '2026-11-16' && d.type !== 'CARDIO').length);
  eq(asSport(plan, null, '2026-11-16'), plan);
});

test('boven/onder wisselen: de trainingen erna schuiven mee, nooit 2× hetzelfde na elkaar', () => {
  const plan = { days: generatePlan('2026-11-09', [0, 2, 4]) };
  const r = swapUpperLower(plan, '2026-11-13', 3); // vr boven → onder, daarna om beurt
  eq(r.days.slice(0, 6).map((d) => d.workout), ['UPPER', 'LOWER', 'LOWER', 'UPPER', 'LOWER', 'UPPER']);
  const ul = r.days.filter((d) => d.date >= '2026-11-13' && SWAP[d.workout]).map((d) => d.workout);
  ok(ul.every((w, i) => !i || w !== ul[i - 1]), 'afwisselend');
  eq(plan.days[2].workout, 'UPPER'); // origineel ongewijzigd
  const p3 = swapUpperLower(plan, plan.days[25].date, 3).days[25]; // fase 3: onderlichaam → bovenlichaam
  eq([p3.workout, p3.finisher.rounds], ['UPPER', 3]);
  throws(() => swapUpperLower(plan, plan.days[36].date, 3));
});

test('schema start: zondag → volgende maandag, geen dagen in het verleden; volgende cyclus start in Opbouw', () => {
  const c2 = createPlan('2027-02-08', [0, 2, 4], [5], 5);
  eq([c2.days[0].week, c2.days[0].phase, c2.days.length, planEnd(c2)], [5, 2, 9 * 4, '2027-04-11']); // 9 weken × (3 kracht + 1 cardio)

  eq(startMonday('2026-11-08', [0, 2, 4]), '2026-11-09');
  eq(startMonday('2026-11-11', [0, 2, 4]), '2026-11-09');
  eq(startMonday('2026-11-14', [0, 2, 4]), '2026-11-16');
  const p = createPlan('2026-11-11', [0, 2, 4]);
  eq(p.days[0].date, '2026-11-11');
});

test('niveaus met eigen materiaal: geen rekstok of tafel', () => {
  const levels = initialLevels('BEGINNER', EQ);
  eq(levels.PUSH_H.code, 'INCLINE_PUSHUP_BENCH');
  eq(levels.PULL_H.code, 'BAND_ROW_SEATED');
  ok(levels.PULL_H.band === 'LIGHT' && levels.PULL_H.steps === 1, 'elastiek start licht');
  for (const l of Object.values(levels)) ok(hasEquipment(exByCode(l.code), EQ), l.code);
  const days = generatePlan('2026-11-09', [0, 2, 4]);
  for (const d of days) {
    for (const i of resolve(d, levels, EQ).items) {
      ok(!i.exercise.equipment.includes('PULLUP_BAR') && !i.exercise.equipment.includes('TABLE'), `: `);
    }
  }
});

test('training omzetten + duur', () => {
  const levels = initialLevels('BEGINNER', EQ);
  const w = resolve(generatePlan('2026-11-09', [0, 2, 4])[0], levels, EQ);
  eq(w.items.filter((i) => i.block === 'MAIN').length, 6); // fase 1 zonder extra oefeningen
  ok(w.items.every((i) => i.block !== 'MAIN' || (i.sets <= 3 && i.rest <= 60)), 'fase 1: max. 3 sets, 60 s rust');
  ok(w.items.some((i) => i.block === 'FINISHER' && i.exercise.code === 'BAG_ROUNDS'), 'bokszak-afsluiter');
  const min = estimatedMinutes(w);
  ok(min >= 30 && min <= 50, `duur fase 1 ${min}`);
  const s = shortVersion(w);
  eq([s.items.filter((i) => i.block === 'MAIN').length, s.items.some((i) => i.block === 'FINISHER')], [4, false]);
  ok(estimatedMinutes(s) <= 25, `korte versie ${estimatedMinutes(s)}`);
  const plan = generatePlan('2026-11-09', [0, 2, 4]);
  for (const d of [plan[1], plan[25], plan[26]]) { const m = estimatedMinutes(resolve(d, levels, EQ)); ok(m >= 30 && m <= 70, `duur ${d.workout} ${m}`); }
});

test('progressie: elastiek verder van de deur, zwaarder enkel als je het hebt, niet als het al tot het uiterste was', () => {
  let levels = initialLevels('BEGINNER', EQ);
  const ex = exByCode(levels.PULL_H.code);
  const sets = [1, 2, 3].map((n) => ({ code: ex.code, block: 'MAIN', set: n, value: ex.max, targetMax: ex.max }));
  const sessions = { '2026-11-09': { sets } };
  let r = evaluate('2026-11-09', sessions, levels, EQ);
  eq(r.suggestions[0].kind, 'BAND_STEP');
  eq(r.suggestions[0].steps, 2);
  levels = applySuggestion(levels, r.suggestions[0]);
  levels.PULL_H.steps = 3;
  eq(evaluate('2026-11-09', sessions, levels, EQ).suggestions[0].steps, 4); // maar één elastiek: verder van de deur
  r = evaluate('2026-11-09', sessions, levels, [...EQ, 'BAND_HEAVY']);
  eq([r.suggestions[0].kind, r.suggestions[0].band], ['HEAVIER_BAND', 'HEAVY']); // enkel een elastiek dat je hebt
  eq(evaluate('2026-11-09', sessions, levels, [...EQ, 'BAND_SET']).suggestions[0].band, 'MEDIUM'); // set van 5 = alle
  eq(evaluate('2026-11-09', sessions, { PULL_H: { ...levels.PULL_H, band: 'EXTRA_HEAVY' } }, [...EQ, 'BAND_SET']).suggestions[0].band, 'MAX');
  levels.PULL_H.steps = 5;
  eq(evaluate('2026-11-09', sessions, levels, EQ).suggestions[0].kind, 'NEXT_EXERCISE');
  const tooHard = { '2026-11-09': { sets: sets.map((s, i) => (i === 2 ? { ...s, rir: 0 } : s)) } };
  eq(evaluate('2026-11-09', tooHard, levels, EQ).suggestions, []); // niets meer over: nog even op dit niveau
});

test('progressie: volgende oefening en record', () => {
  const levels = initialLevels('BEGINNER', EQ);
  const ex = exByCode(levels.PUSH_H.code);
  const s = (v) => [1, 2, 3].map((n) => ({ code: ex.code, block: 'MAIN', set: n, value: v, targetMax: ex.max }));
  const sessions = { '2026-11-09': { sets: s(ex.max - 2) }, '2026-11-11': { sets: s(ex.max) } };
  const r = evaluate('2026-11-11', sessions, levels, EQ);
  eq(r.suggestions[0].kind, 'NEXT_EXERCISE');
  eq(r.suggestions[0].to, 'KNEE_PUSHUP');
  eq(r.records[0].value, ex.max);
});

test('cardio op rustdagen: opbouw 2 → 3 dagen, intervallen vanaf week 5', () => {
  const days = generatePlan('2026-11-09', [0, 2, 4], [1, 3, 5, 4]);
  const cardio = (w) => days.filter((d) => d.week === w && d.type === 'CARDIO').map((d) => `${dayIndex(d.date)}:${d.workout}`);
  eq(cardio(1), ['1:CARDIO_EASY', '5:CARDIO_LONG']);
  eq(cardio(3), ['1:CARDIO_EASY', '3:CARDIO_WALK', '5:CARDIO_LONG']);
  eq(cardio(5), ['1:CARDIO_EASY', '3:CARDIO_WALK', '5:CARDIO_INTERVAL']);
  eq(days.filter((d) => d.type !== 'CARDIO').length, 39);
  ok(days.every((d, i) => !i || days[i - 1].date < d.date), 'gesorteerd, geen dubbele dagen');
  const p = { days };
  eq(swapUpperLower(p, '2026-12-11', 3).days.find((d) => d.date === '2026-12-11').finisher, { rounds: 8, workSec: 30, restSec: 30 }); // laatste krachtdag blijft laatste
});

test('herberekenen: wissels blijven, boven/onder gaat verder op de laatst gedane training', () => {
  const base = { start: '2026-11-09', days: generatePlan('2026-11-09', [0, 2, 4]) };
  const week = (p, w = 2) => p.days.filter((d) => d.week === w && SWAP[d.workout]).map((d) => d.workout);
  eq(week(base), ['LOWER', 'UPPER', 'LOWER']);
  const swapped = swapUpperLower(base, '2026-11-16', 3); // ma onder → boven
  eq(week(swapped), ['UPPER', 'LOWER', 'UPPER']);
  const re = replanFrom(swapped, '2026-11-16', [0, 2, 4], [1, 3, 5]);
  eq(week(re), ['LOWER', 'UPPER', 'LOWER']); // zonder meer: wissel weg
  eq(week(keepSwaps(re, swapped, '2026-11-16')), ['UPPER', 'LOWER', 'UPPER']);
  const cont = continueFrom(re, { '2026-11-09': { workout: 'UPPER' }, '2026-11-16': { workout: 'UPPER' } }, '2026-11-16', 3);
  eq([week(cont), week(cont, 3)], [['UPPER', 'LOWER', 'UPPER'], ['LOWER', 'UPPER', 'LOWER']]);
  eq(continueFrom(re, {}, '2026-11-16', 3), re);
});

test('cardio omzetten: minuten, verbranding en volledig gedaan', () => {
  const levels = initialLevels('BEGINNER', EQ);
  const eq2 = [...EQ, 'CROSSTRAINER', 'TREADMILL', 'TRAMPOLINE'];
  const days = generatePlan('2026-11-09', [0, 2, 4], [1, 3, 5]);
  const easy = resolve(days.find((d) => d.workout === 'CARDIO_EASY'), levels, eq2);
  const main = easy.items.find((i) => i.block === 'CONDITIONING');
  eq([main.exercise.code, itemTarget(main)], ['CARDIO_CROSS', '20 min']);
  eq(cardioBurn(easy, null, 75).minutes, 23); // 20 min + 3 min trampoline
  ok(cardioBurn(easy, null, 75).kcal > 150 && cardioBurn(easy, null, 75).kcal < 200, '± 170 kcal');
  eq(cardioBurn(easy, [], 75).minutes, 3); // niets gelogd: enkel opwarming
  const walk = resolve(days.find((d) => d.workout === 'CARDIO_WALK'), levels, EQ.concat('CROSSTRAINER')); // geen loopband → crosstrainer
  eq(walk.items.find((i) => i.block === 'CONDITIONING').exercise.code, 'CARDIO_CROSS');
  const iv = resolve(days.find((d) => d.workout === 'CARDIO_INTERVAL'), levels, eq2);
  const sets = [{ code: 'CARDIO_CROSS_INTERVAL', block: 'CONDITIONING', value: 6 }];
  eq([doneMainSets(iv, sets), plannedMainSets(iv)], [6, 6]);
  const m = estimatedMinutes(iv);
  ok(m >= 25 && m <= 35, `duur ${m}`);
});

test('dagen wijzigen houdt het verleden', () => {
  const p = { start: '2026-11-09', days: generatePlan('2026-11-09', [0, 2, 4]) };
  const n = replanFrom(p, '2026-11-16', [1, 3, 5]);
  eq(n.days.filter((d) => d.date < '2026-11-16').map((d) => d.date), ['2026-11-09', '2026-11-11', '2026-11-13']);
  eq(n.days.find((d) => d.date >= '2026-11-16').date, '2026-11-17');
});

test('voeding: herstelsnack op trainingsdagen', () => {
  const p = generateWeek('2026-11-09', settings, t, { seed: 1, trainingDates: ['2026-11-09', '2026-11-11', '2026-11-13'] });
  ok(recipeById(p.days['2026-11-09'].snack2.recipe).postWorkout, 'na de training');
  ok(!p.days['2026-11-14'].snack2, 'niet op rustdag');
  ok(!p.days['2026-11-10'].snack2, 'geen herstelsnack op een rustdag');
  ok(!generateWeek('2026-11-09', { ...settings, snacksAtOffice: false }, t, { seed: 1 }).days['2026-11-10'].snack1, 'kantoor zonder tussendoortje (instelling)');
});

test('tussendoortjes: twee verschillende duos per week', () => {
  for (const seed of [1, 2, 3]) {
    const ids = Object.values(generateWeek('2026-11-09', settings, t, { seed }).days).map((d) => d.snack1?.recipe).filter(Boolean);
    ok(new Set(ids).size >= 4, `seed ${seed}: ${[...new Set(ids)]}`);
  }
});

test('voeding: tussendoortjes met fruit naar keuze krijgen voorrang', () => {
  for (const seed of [1, 2, 3]) {
    const p = generateWeek('2026-11-09', settings, t, { seed });
    const ids = Object.values(p.days).flatMap((d) => [d.snack1, d.snack2]).filter((e) => e && !e.post).map((e) => e.recipe);
    ok(ids.some((id) => recipeById(id).prefer), `seed ${seed}: ${[...new Set(ids)]}`);
  }
});

test('alle oefeningen hebben uitleg', () => {
  for (const e of EXERCISES) ok(e.description.length > 20, e.code);
});

// ================= prijzen =================
import { PRICES, storeCost, compareStores, packPrice } from '../js/nutrition/prices.js';

test('elk ingrediënt dat je koopt heeft een richtprijs', () => {
  for (const r of RECIPES) for (const [id] of r.ingredients) ok(PRICES[id] || (FOODS[id].free && FOODS[id].pantry), `geen prijs: ${id}`);
});

test('kost: volle verpakkingen, eigen prijs, ontbrekend bij Aldi', () => {
  const c = storeCost([{ id: 'kipfilet', amount: 950 }, { id: 'ei', amount: 7 }], 'delhaize');
  eq(c.lines.kipfilet, { packs: 2, pack: 500, price: 6.99, cost: 13.98 });
  eq(c.lines.ei.packs, 1);
  eq(c.total, 17.97);
  eq(packPrice('kipfilet', 'aldi'), 5.73);
  eq(packPrice('kipfilet', 'aldi', { kipfilet: { aldi: 5 } }), 5);
  eq(storeCost([{ id: 'sriracha', amount: 5 }], 'aldi').missing, ['sriracha']);
  const rank = compareStores(shoppingList(plan).groups.flatMap((g) => g.items));
  ok(rank[0].total > 30 && rank[0].total < 150, `weektotaal ${rank[0].total}`);
});

test('extra gegeten telt ook koolhydraten en vet', () => {
  const d = dayTotals(plan, '2026-11-09', { extras: [{ name: 'Pizza', kcal: 850, p: 35, c: 110, f: 28 }] });
  eq([d.eaten.kcal, d.eaten.p, d.eaten.c, d.eaten.f], [850, 35, 110, 28]);
});

// ================= rust =================
import { BREATHS, GUIDED, DESK, timeline, totalSeconds, positionAt, calmStats, exerciseById, pelvicExercise, pelvicStatus, calmOnly, PELVIC, PELVIC_RELAX, PELVIC_RELAXER, PELVIC_COMPLAINTS } from '../js/calm/calm.js';

test('rust: tijdlijn vult de gekozen duur', () => {
  for (const b of BREATHS) for (const m of b.minutes) ok(Math.abs(totalSeconds(timeline(b, m)) - m * 60) <= 10, `${b.id} ${m}`);
  for (const m of exerciseById('adem').minutes) ok(Math.abs(totalSeconds(timeline(exerciseById('adem'), m)) - m * 60) <= 5, `adem ${m}`);
  for (const g of GUIDED) ok(timeline(g, g.minutes?.[0]).every((s) => s.text && s.sec > 0), g.id);
});

test('rust: nek, schouders en rug', () => {
  eq(DESK.map((d) => [d.id, Math.round(totalSeconds(timeline(exerciseById(d.id))) / 60)]), [['nek', 3], ['schouders', 5], ['rug', 8]]);
  for (const d of DESK) ok(d.items.every((s) => s.name && s.text && s.sec >= 20 && [undefined, 2].includes(s.sides)), d.id);
  ok(DESK.every((d) => d.items.filter((s) => !s.video).length <= 1), 'voorbeeldvideo bij (bijna) elke oefening');
  eq(timeline(exerciseById('nek'))[1].sec, 50); // per kant: 2 × 25 s
});

test('rust: positie en statistiek', () => {
  const tl = timeline(exerciseById('kalm'), 1);
  eq(positionAt(tl, 0), { i: 0, left: 4 });
  eq(positionAt(tl, 5), { i: 1, left: 5 });
  eq(positionAt(tl, 999).i, tl.length);
  const log = [{ date: '2026-11-08', min: 5 }, { date: '2026-11-09', min: 10 }, { date: '2026-11-10', min: 3 }, { date: '2026-11-05', min: 4 }];
  eq(calmStats(log, '2026-11-11'), { week: 13, streak: 3, total: 22 });
  eq(calmStats(log, '2026-11-12').streak, 0);
});

test('bekkenbodem: opbouw, man/vrouw, eigen reeks', () => {
  const start = pelvicExercise('m', 0);
  ok(start.steps[1][3].includes('penis') && pelvicExercise('v', 0).steps[1][3].includes('vagina'), 'uitleg per geslacht');
  const min = (e) => totalSeconds(timeline(e)) / 60;
  ok(min(start) >= 2.5 && min(start) <= 3.5, `start ${min(start)} min`);
  ok(min(pelvicExercise('m', 30)) <= 5, 'max. 5 min');
  eq([pelvicExercise('m', 13).sub, pelvicExercise('m', 14).sub, pelvicExercise('m', 28).sub],
    ['Liggend · 5 s vasthouden', 'Zittend · 7 s vasthouden', 'Staand · 10 s vasthouden']);
  eq(timeline(start)[2], { text: 'Knijp', sec: 5, kind: 'out', say: 'Adem uit en hou vast · 1/10' });
  const log = [{ date: '2026-11-09', id: PELVIC, min: 3 }, { date: '2026-11-10', id: PELVIC, min: 3 }, { date: '2026-11-10', id: 'kalm', min: 5 }];
  eq(pelvicStatus(log, '2026-11-10'), { done: true, streak: 2, days: 2, level: pelvicStatus([], '2026-11-10').level, rest: false, gentle: false });
  eq(calmStats(calmOnly(log), '2026-11-10').total, 5);
  // klachten: ontspannen telt voor de reeks, niet voor de opbouw; na de rustdagen even zachter
  const relax = [...log, { date: '2026-11-11', id: PELVIC_RELAX, min: 4 }];
  eq(pelvicStatus(relax, '2026-11-11', '2026-11-12'), { done: true, streak: 3, days: 2, level: pelvicStatus([], '2026-11-10').level, rest: true, gentle: false });
  eq([pelvicStatus(relax, '2026-11-13', '2026-11-12').gentle, pelvicStatus(relax, '2026-11-17', '2026-11-12').gentle], [true, false]);
  eq(calmOnly(relax).length, 1);
  const soft = pelvicExercise('m', 30, true);
  ok(min(soft) < 2.5 && soft.sub.includes('5 s'), 'zachter na klachten');
  ok(min(PELVIC_RELAXER) >= 3 && min(PELVIC_RELAXER) <= 5, 'ontspannen 3-5 min');
  ok(PELVIC_COMPLAINTS.every((c) => c.advice && c.rest >= 0), 'klachten met advies');
});

test('vetverlies: meer eiwit, doelgewicht en duur', () => {
  const f = targets({ ...profile, goal: 'fatloss', weight: 82 }, '2026-11-28');
  eq(f.protein, 148);
  ok(f.kcal < t.kcal && f.kcal >= f.bmr, `kcal ${f.kcal}`);
  eq(goalEta({ ...profile, goal: 'fatloss', weight: 82, targetWeight: 76 }), { kg: -6, perWeek: 0.45, weeks: 14 });
  eq(goalEta({ ...profile, goal: 'muscle', targetWeight: 70 }), null);
});

test('meal prep: max. 1 uur per beurt, tussendoortjes op kantoor instelbaar', () => {
  for (const seed of [0, 1, 2, 3, 4]) {
    for (const prep of ['zo-wo', 'zo']) {
      for (const s of prepSessions(generateWeek('2026-11-30', { ...settings, prep }, t, { seed }))) ok(s.minutes <= PREP_MAX_MINUTES, `${prep} ${s.when}: ${s.minutes} min`);
    }
  }
  ok(generateWeek('2026-11-30', { ...settings, snacksAtOffice: true }, t, { seed: 1 }).days['2026-12-01'].snack1, 'met tussendoortje');
});

test('boterhammen enkel op kantoordagen, anders vaak chocoladegranola', () => {
  for (const [date, day] of Object.entries(plan.days)) {
    const r = recipeById(day.ontbijt.recipe), office = ['2026-11-10', '2026-11-12'].includes(date);
    ok(office ? r.lunchbox : !r.ingredients.some(([id]) => id === 'brood'), `${date}: ${r.id}`);
  }
  for (const date of ['2026-11-09', '2026-11-11', '2026-11-13']) eq(plan.days[date].ontbijt.recipe, 'granola-choco');
});

test('kantoordag: 3 boterhammen mee als ontbijt, dag dicht bij het doel', () => {
  const ids = ['2026-11-10', '2026-11-12'].map((date) => {
    const e = plan.days[date].ontbijt;
    const r = recipeById(e.recipe);
    ok(r.lunchbox, `${date}: ${r.id}`);
    eq(scaledIngredients(r, e.factor).find((i) => i.id === 'brood').amount, 3);
    const d = dayTotals(plan, date, { office: 'wrap' }).planned;
    const goal = t.kcal - (freeCount(plan) * (FREE_KCAL - t.kcal * 0.33)) / 7; // min. wat gespaard wordt voor vrije maaltijden
    ok(Math.abs(d.kcal - goal) <= 250, `${date}: ${d.kcal} vs ${Math.round(goal)}`);
    return r.id;
  });
  ok(ids[0] !== ids[1], 'afwisselen');
  // bestaand plan: enkel het ontbijt op kantoordagen verandert
  const old = structuredClone(plan);
  delete old.lunchbox;
  old.days['2026-11-10'].ontbijt = { recipe: 'proteine-havermout', factor: 1.2 };
  const p = officeBreakfasts(old, settings);
  ok(recipeById(p.days['2026-11-10'].ontbijt.recipe).lunchbox, 'niet aangepast');
  eq(JSON.stringify(p.days['2026-11-10'].avond), JSON.stringify(old.days['2026-11-10'].avond));
});

test('boodschappen: kort en betaalbaar', () => {
  for (const seed of [0, 1, 2, 3]) {
    const p = generateWeek('2026-11-30', settings, t, { seed, trainingDates: ['2026-11-30', '2026-12-02', '2026-12-04'] });
    const items = shoppingList(p).groups.flatMap((g) => g.items);
    const cost = compareStores(items).find((r) => r.store === 'delhaize').total;
    ok(items.length <= 32, `${items.length} producten`);
    ok(cost <= 125, `€ ${cost}`);
  }
});

test('vrije maaltijden: verplaatsen, portie terug in de batch, gegeten telt het ingevulde', () => {
  eq(freeCount(plan), 2);
  const b = plan.batches.find((x) => x.slots.some((sl) => sl.date === '2026-11-09' && sl.slot === 'avond'));
  const p1 = setFree(plan, '2026-11-09', 'avond', true, settings);
  ok(p1.days['2026-11-09'].avond.free, 'maandagavond vrij');
  eq(p1.batches.find((x) => x.id === b.id)?.slots.length ?? 0, b.slots.length - 1);
  const p2 = setFree(p1, '2026-11-09', 'avond', false, settings);
  eq(p2.days['2026-11-09'].avond, plan.days['2026-11-09'].avond);
  eq(p2.batches.find((x) => x.id === b.id).slots.length, b.slots.length);
  const p3 = setFree(plan, '2026-11-14', 'avond', false, settings);
  ok(recipeById(p3.days['2026-11-14'].avond.recipe), 'zaterdag terug in het menu');
  eq(dayTotals(plan, '2026-11-14', { eaten: { avond: true } }).eaten.kcal, FREE_KCAL);
  eq(dayTotals(plan, '2026-11-14', { eaten: { avond: true }, extras: [{ name: 'pizza', kcal: 850, slot: 'avond' }] }).eaten.kcal, 850);
  const week = Object.keys(plan.days).reduce((s, d) => s + dayTotals(plan, d, {}).planned.kcal, 0);
  ok(Math.abs(week - 7 * t.kcal) <= 7 * 120, `week ${week} vs ${7 * t.kcal}`);
});

test('afwisseling: niet twee keer na elkaar hetzelfde, weinig kip en skyr', () => {
  for (const seed of [0, 1, 2, 3, 4, 5]) {
    const p = generateWeek('2026-11-30', settings, t, { seed, trainingDates: ['2026-11-30', '2026-12-02', '2026-12-04'] });
    const mains = Object.values(p.days).flatMap((d) => [d.middag, d.avond]).filter((e) => e?.recipe).map((e) => recipeById(e.recipe));
    for (let i = 1; i < mains.length; i++) ok(mains[i] !== mains[i - 1], `${seed}: ${mains[i].id} twee keer na elkaar`);
    const kip = mains.filter((r) => r.ingredients.some(([id]) => id.startsWith('kip'))).length;
    ok(kip <= mains.length / 2, `${seed}: ${kip}/${mains.length} keer kip`);
    const skyr = Object.values(p.days).flatMap((d) => Object.values(d)).filter((e) => e.recipe && recipeById(e.recipe).ingredients.some(([id]) => id === 'skyr')).length;
    ok(skyr <= 7, `${seed}: ${skyr} keer skyr`);
  }
});

test('tussendoortjes per dag instelbaar', () => {
  const n = (snacks) => Object.values(generateWeek('2026-11-30', { ...settings, snacks }, t, { seed: 1 }).days)
    .reduce((s, d) => s + (d.snack1 ? 1 : 0) + (d.snack2 ? 1 : 0), 0);
  eq([n(0), n(1), n(2)], [0, 7, 14]);
});

test('seizoen: butternut en asperges enkel als ze in de winkel liggen', () => {
  const ids = (monday) => [0, 1, 2, 3, 4, 5].flatMap((seed) => recipeIds(generateWeek(monday, { ...settings, prep: 'geen' }, t, { seed })));
  const june = ids('2026-06-01');
  ok(!june.includes('butternut-kip'), 'geen butternut in juni');
  ok(!ids('2026-11-30').includes('asperges-vlaamse-wijze'), 'geen asperges in december');
  ok(june.length > 0, 'juni heeft een menu');
});


test('zondagavond bij familie: geen recept, telt als schatting, niet op de boodschappenlijst', () => {
  const p = generateWeek('2026-11-30', settings, t, { seed: 1 });
  eq(p.days['2026-12-06'].avond, { family: true });
  eq(freeCount(p), 2);
  eq(dayTotals(p, '2026-12-06', { eaten: { avond: true }, family: 'broodjes' }).eaten.kcal, 700);
  eq(swapMeal(p, '2026-12-06', 'avond', settings, t).days['2026-12-06'].avond, { family: true });
  ok(!generateWeek('2026-11-30', { ...settings, familyDinner: false }, t, { seed: 1 }).days['2026-12-06'].avond.family, 'uit te zetten');
  // bestaand plan: enkel zondagavond verandert
  const old = structuredClone(p);
  delete old.family;
  old.days['2026-12-06'].avond = { recipe: 'kip-teriyaki', factor: 1 };
  const m = familyDinner(old, settings);
  eq(m.days['2026-12-06'].avond, { family: true });
  eq(JSON.stringify(m.days['2026-12-05']), JSON.stringify(old.days['2026-12-05']));
});

test('ander menu enkel do–zo: ma–wo, meal prep zondag en eerste boodschappen blijven', () => {
  const old = setFree(generateWeek('2026-11-30', settings, t, { seed: 1 }), '2026-12-01', 'avond', true, settings);
  const p = generateWeek('2026-11-30', settings, t, { seed: 2, keep: old });
  for (const [date, day] of Object.entries(old.days)) {
    for (const [slot, e] of Object.entries(day)) if (firstPart(old, date, e) && !e.family) eq(JSON.stringify(p.days[date][slot]), JSON.stringify(e), `${date} ${slot}`);
  }
  const items = (trip) => trip.groups.flatMap((g) => g.items).map((i) => i.id);
  for (const id of items(shoppingTrips(p)[0])) ok(items(shoppingTrips(old)[0]).includes(id), `${id} nieuw op de eerste lijst`);
  ok(shoppingTrips(p)[1].pantry.every((i) => !shoppingTrips(old)[0].pantry.some((x) => x.id === i.id)), 'voorraad dubbel');
  eq(JSON.stringify(p.batches.filter((b) => b.when === 'zondag')), JSON.stringify(old.batches.filter((b) => b.when === 'zondag')));
  ok(p.batches.some((b) => b.when === 'woensdag'), 'nieuwe meal prep woensdag');
  const first = new Set(Object.entries(p.days).flatMap(([d, day]) => ['middag', 'avond'].filter((sl) => day[sl]?.recipe && firstPart(p, d, day[sl])).map((sl) => day[sl].recipe)));
  for (const b of p.batches.filter((x) => x.when === 'woensdag')) ok(!first.has(b.recipe), `${b.recipe} al in ma–wo`);
  eq(freeCount(p), freeCount(old));
});
test('spierkaart: hoofdspier en meehelpers', () => {
  const z = muscleZones('Borst, schouders, triceps');
  eq(z.chest, 2); eq(z.delts, 1); eq(z.rearDelts, 1); eq(z.triceps, 1); eq(z.quads, undefined);
  eq(muscleZones('Rug, biceps, achterste schouders').lats, 2);
  for (const e of EXERCISES) if (e.muscles && !/^(conditie|evenwicht)/i.test(e.muscles)) ok(Object.keys(muscleZones(e.muscles)).length, `${e.code} zonder spierkaart`);
});
test('weekevaluatie: oordeel, eiwit, overgeslagen oefeningen, vandaag half ingegeven telt niet (tenzij afgesloten)', () => {
  const day = (date, kcal, p, logged = true) => ({ date, logged, kcal, p, budget: 2000, burn: 2300, treats: null });
  const target = { protein: 130, proteinMin: 115 };
  const good = weekReview({ today: '2026-12-06', target, activities: [{ minutes: 90, kcal: 300, replaces: null }],
    trainings: [{ date: '2026-11-30', status: 'done', rpe: 7, records: 1 }, { date: '2026-12-02', status: 'partial', rpe: 8,
      skipped: [{ code: 'WALL_PUSHUP', reason: 'pain' }] }, { date: '2026-12-04', status: 'substituted' }, { date: '2026-12-05', status: 'optional' }],
    food: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'].map((d) => day(d, 2050, 120)).concat(day('2026-12-06', 600, 30)) });
  eq([good.verdict, good.stats.done, good.stats.logged, good.stats.onTarget, good.stats.fatGrams], ['goed', 3, 6, 6, 195]);
  ok(good.tips.some((t) => t.includes('Muur-opdrukken') && t.includes('last')), 'tip bij pijn');
  eq(good.skipped[0], { code: 'WALL_PUSHUP', reason: 'pain', date: '2026-12-02' });
  eq(weekReview({ today: '2026-12-06', target, activities: [], trainings: [], food: [{ ...day('2026-12-06', 600, 30), done: true }] }).stats.logged, 1, 'afgesloten dag telt mee');
  const bad = weekReview({ today: '2026-12-06', target, activities: [],
    trainings: [{ date: '2026-11-30', status: 'missed' }, { date: '2026-12-02', status: 'skipped' }, { date: '2026-12-07', status: 'planned' }],
    food: [day('2026-11-30', 2600, 80), day('2026-12-01', 2500, 90), day('2026-12-02', 0, 0, false)] });
  eq([bad.verdict, bad.stats.planned, bad.stats.upcoming, bad.stats.over], ['beter', 2, 1, 2]);
  ok(bad.tips.some((t) => t.startsWith('Eiwit') && t.includes('30 g extra')), 'eiwittip met tekort');
  eq(weekReview({ today: '2026-12-06', target, activities: [], trainings: [], food: [] }).verdict, 'leeg');
  ok(!/kip|skyr/i.test(proteinIdea(10) + proteinIdea(25) + proteinIdea(50)), 'geen kip of skyr als eiwittip');
});

test('metingen: vetpercentage, trend en advies', () => {
  eq(bodyFat('m', 178, { waist: 90, neck: 38 }), 20.1);
  eq(bodyFat('m', 178, { waist: 90 }), null);
  eq(bodyFat('v', 165, { waist: 75, neck: 32 }), null); // vrouw: heup nodig
  const list = [['2026-11-02', 76], ['2026-11-09', 75.6], ['2026-11-16', 75.5], ['2026-11-23', 75], ['2026-11-30', 74.8]].map(([date, weight]) => ({ date, weight }));
  const tr = weightTrend(list, { goal: 'recomp' });
  eq([tr.change, tr.total, tr.perWeek], [-0.2, -1.2, -0.3]);
  ok(tr.advice.includes('op schema'), tr.advice);
  ok(weightTrend(list.slice(0, 2), { goal: 'recomp' }).advice.includes('twee weken'), 'te weinig metingen');
  ok(weightTrend([{ date: '2026-11-02', weight: 80 }, { date: '2026-11-23', weight: 76 }], { goal: 'recomp' }).advice.includes('snel'), 'te snel');
  eq(weightTrend([], {}), null);
  const daily = [['2026-11-02', 76.4], ['2026-11-04', 75.6], ['2026-11-06', 76.2], ['2026-11-09', 75.2], ['2026-11-11', 75.6]].map(([date, weight]) => ({ date, weight }));
  eq(weekly(daily).map((w) => [w.monday, w.weight, w.n]), [['2026-11-02', 76.1, 3], ['2026-11-09', 75.4, 2]]); // vaker wegen = weekgemiddelde
  eq(weightTrend(daily, { goal: 'recomp' }).change, -0.7);
  eq([signedKg(-0.4), signedKg(1.25), signedKg(0), signedKg(null)], ['−0,4 kg', '+1,3 kg', '±0 kg', '–']);
  const r = (weight) => weekReview({ today: '2026-12-06', target: { protein: 130, proteinMin: 115 }, activities: [], trainings: [], food: [], weight });
  ok(r({ measured: true, change: -0.4, sign: -1 }).wins.some((x) => x.startsWith('−0,4 kg')), 'afgevallen = goed');
  ok(r({ measured: true, change: 0.6, sign: -1 }).tips.some((x) => x.startsWith('+0,6 kg')), 'bijgekomen = aandachtspunt');
  ok(r({ measured: false, change: null }).tips.some((x) => x.startsWith('Geen meting')), 'meting vergeten');
});
test('houding: oefeningen bestaan, met dosis, niets aan een deur hangen of met rekstok/tafel', () => {
  ok(DESK_TIPS.length >= 5, 'tips');
  for (const e of POSTURE_EXERCISES) {
    ok(e.dose && (e.code ? byCode(e.code) : e.how), `oefening ${e.code || e.name}`);
    const ex = e.code && byCode(e.code);
    ok(!ex || !ex.equipment.some((x) => /BAR|TABLE/.test(x)), `materiaal ${e.code}`);
    ok(!/hang|rekstok|tafel|deurkader/i.test(`${e.how || ''} ${ex?.name || ''}`), `geen hangen: ${e.code || e.name}`);
  }
});

test('training: boven/onder A en B, alternatieven, vast vervangen', () => {
  const gear = ['BAND', 'DOOR_ANCHOR', 'PUNCHING_BAG', 'BENCH', 'MINI_BAND', 'BACKPACK', 'BOTTLES'];
  const levels = initialLevels('BEGINNER', gear);
  const day = (workout, variant) => ({ date: '2026-12-14', week: 2, phase: 2, type: 'STRENGTH', workout, variant, finisher: { rounds: 0 } });
  const codes = (w) => w.items.filter((i) => i.block === 'MAIN').map((i) => i.exercise.code);
  for (const wo of ['UPPER', 'LOWER']) {
    const a = codes(resolve(day(wo, 'A'), levels, gear)), b = codes(resolve(day(wo, 'B'), levels, gear));
    ok(b.filter((c) => !a.includes(c)).length >= 5, `${wo}: B heeft andere oefeningen (${b})`);
    eq(resolve(day(wo, 'B'), levels, gear).title.endsWith(' B'), true);
  }
  ok(!EXERCISES.some((e) => e.code === 'BAND_GOOD_MORNING' && e.role), 'good morning (elastiek rond de nek) wordt niet voorgesteld');
  const push = resolve(day('UPPER', 'B'), levels, gear).items.find((i) => i.exercise.role === 'PUSH_H').exercise;
  ok(push.variantOf === levels.PUSH_H.code, `B-dag: andere pomp van hetzelfde niveau (${push.code})`);
  ok(alternatives(exByCode('INCLINE_PUSHUP_BENCH'), gear, levels).every((e) => !e.variantOf || e.variantOf !== 'DECLINE_PUSHUP'), 'geen veel zwaardere pompen');
  for (const wo of ['UPPER', 'LOWER', 'FULL_B']) ok(!codes(resolve(day(wo, 'A'), levels, gear)).includes('BAND_GOOD_MORNING'), `${wo}: geen elastiek rond de nek`);
  // zonder rugzak: de oefening van je niveau
  const noBag = gear.filter((g) => g !== 'BACKPACK');
  ok(codes(resolve(day('UPPER', 'B'), initialLevels('BEGINNER', noBag), noBag)).includes(levels.PULL_H.code), 'zonder rugzak terug naar je keten');
  const alt = alternatives(exByCode(levels.PULL_H.code), gear, levels).map((e) => e.code);
  ok(alt.includes('BACKPACK_ROW') && !alt.includes(levels.PULL_H.code), `alternatieven roeien: ${alt}`);
  ok(alternatives(exByCode(levels.PULL_H.code), ['BAND', 'DOOR_ANCHOR'], levels).every((e) => hasEquipment(e, ['BAND', 'DOOR_ANCHOR'])), 'enkel met je materiaal');
  for (const e of EXERCISES.filter((x) => x.role && x.category === 'ACCESSORY')) {
    ok(!e.equipment.includes('PULLUP_BAR') && !e.equipment.includes('TABLE'), `${e.code}: geen rekstok/tafel`);
  }
  const w = resolve(day('UPPER', 'A'), levels, gear, { [levels.PUSH_H.code]: 'BAND_CHEST_PRESS' });
  const it = w.items.find((i) => i.exercise.code === 'BAND_CHEST_PRESS');
  ok(it && it.replaced === levels.PUSH_H.code && it.min === exByCode('BAND_CHEST_PRESS').min, 'altijd vervangen');
});

import { activeComplaints, adviceFor, newComplaint, lighter, complaintName, REST_REASONS } from '../js/training/complaints.js';
import { estimate, ESTIMATE_KINDS } from '../js/nutrition/free.js';
test('klachten: overslaan of lichter per oefening, bekkenbodem, duur', () => {
  const sore = newComplaint('sore', 'legs', '2026-12-17');
  eq([sore.until, complaintName(sore)], ['2026-12-18', 'Spierpijn · benen of billen']);
  eq(activeComplaints([sore], '2026-12-19'), []);
  eq(activeComplaints([sore], '2026-12-18', { rest: false, gentle: true }).map((c) => c.kind), ['sore', 'pelvic']);
  const ex = (code) => exByCode(code);
  eq(adviceFor(ex('SQUAT'), [sore])?.effect, 'light');
  eq(adviceFor(ex('INCLINE_PUSHUP_BENCH'), [sore]), null);
  const strain = newComplaint('strain', 'arms', '2026-12-17');
  eq(adviceFor(ex('BAND_ROW_SEATED'), [strain])?.effect, 'light', 'rug als hoofdspier, armen helpen');
  ok(EXERCISES.some((e) => e.chain === 'TRICEPS' && adviceFor(e, [strain])?.effect === 'skip'), 'triceps overslaan bij verrekte arm');
  eq(adviceFor(ex('SQUAT_JUMP'), [newComplaint('strain', 'knee', '2026-12-17')])?.effect, 'skip');
  const pelvic = [{ kind: 'pelvic' }];
  eq([adviceFor(ex('JUMPING_JACKS'), pelvic)?.effect, adviceFor(ex('BAG_ROUNDS'), pelvic)?.effect, adviceFor(ex('SQUAT'), pelvic)], ['skip', 'light', null]);
  eq(adviceFor(ex('SQUAT'), [newComplaint('sick', null, '2026-12-17')])?.effect, 'skip');
  eq([lighter({ sets: 3 }).sets, lighter({ sets: 1 }).sets], [2, 1]);
  ok(REST_REASONS.includes('Ziek'), 'ziek = rust');
});

test('weekevaluatie en kalender: rust door klacht telt niet als gemist', () => {
  const r = weekReview({ today: '2026-12-06', target: { protein: 130, proteinMin: 115 }, activities: [], food: [],
    trainings: [{ date: '2026-11-30', status: 'done' }, { date: '2026-12-02', status: 'rested' }, { date: '2026-12-04', status: 'done' }] });
  eq([r.stats.done, r.stats.planned], [2, 2]);
  ok(r.wins.some((w) => w.includes('rustdag')) && !r.tips.some((t) => t.includes('gemist')), 'geen gemist-tip');
  eq(monthStats([{ date: '2026-12-02', training: 'rested' }], '2026-12-06').planned, 0);
});

test('evaluatie: lichtere sets door een klacht geven geen stap terug', () => {
  const sets = (light) => [1, 2].map((set) => ({ code: 'SQUAT', block: 'MAIN', set, value: 2, targetMax: 15, ...(light ? { light: true } : {}) }));
  const sessions = { '2026-12-01': { sets: sets(false) }, '2026-12-03': { sets: sets(true) } };
  const levels = { SQUAT: { code: 'SQUAT' } };
  eq(evaluate('2026-12-03', sessions, levels, ['BAND']).suggestions, []);
});

test('eten schatten: soort, grootte en extra', () => {
  eq(estimate('coffee'), { name: 'Warme drank (schatting)', kcal: 180, p: 8 });
  const latte = estimate('coffee', 1, ['cream', 'choc']);
  ok(latte.kcal >= 350 && latte.kcal <= 420 && latte.name.includes('slagroom'), latte.name);
  const burger = estimate('bun', 1.4, ['sauce']);
  ok(burger.kcal > 900 && burger.p >= 35 && burger.name.includes('groot'), burger.name);
  ok(Object.values(ESTIMATE_KINDS).every((k) => k.k > 0 && k.title), 'alle soorten');
  ok(['Hamburger van een kraam', 'Gourmet: vleesmix', 'Dennenappeltje', 'Glas rode wijn'].every((n) => QUICK_FOODS.some((f) => f.name.startsWith(n))), 'kerstmarkt en feestdagen in de lijst');
});
const failed = results.filter((r) => r.startsWith('FAIL')).length;
document.getElementById('out').textContent =
  `${results.join('\n')}\n\n${failed ? `${failed} MISLUKT` : `ALLE ${results.length} TESTS OK`}`;
