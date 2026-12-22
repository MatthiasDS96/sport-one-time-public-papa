// Eenvoudige tests zonder framework. Open tests/tests.html (via een lokale server) of headless Chrome.
import { FOODS } from '../js/data/foods.js';
import { RECIPES } from '../js/data/recipes.js';
import { targets, ageOn, goalEta } from '../js/nutrition/calc.js';
import { treats, isTreat, treatKcal, treatNudge, isGoodSnack, freeBudget, freeWeek, matchFoods, mealAt, fromProduct, portion, unitsFor, dayAllowance, suggest, mealFor, eatenItem, stomachTips, recount } from '../js/nutrition/free.js';
import { QUICK_FOODS } from '../js/data/quick-foods.js';
import {
  generateWeek, recipeMacros, factorFor, roundAmount, scaledIngredients, shoppingList, dayTotals,
  rescale,
  shoppingTrips, officeBreakfasts, swapMeal, displayAmount, piecesOf, eatenPortion, SLOTS, recipeById, prepSessions, prepPlan, PREP_MAX_MINUTES, setFree, movePost, freeCount, FREE_KCAL, recipeIds, familyDinner, firstPart,
  recipeFoods, applySwaps, swapAmount, swapOptions,
} from '../js/nutrition/planner.js';
import { fromBelgian, mondayOf, dayIndex, addDays } from '../js/dates.js';
import { muscleZones } from '../js/training/muscles.js';
import { weekReview } from '../js/review.js';
import { bodyFat, weightTrend, signedKg, weekly } from '../js/measure.js';
import { parseBackup, backupDue, prune } from '../js/store.js';
import { progressOf } from '../js/progress.js';
import { monthGrid, shiftMonth, foodMark, monthStats } from '../js/calendar.js';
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
// vaste testinstellingen zoals deze versie ze altijd gebruikt (foodSettings): geen kantoor, meal prep, vrije maaltijden of familie
const settings = { officeDays: [], prep: 'geen', freeMeals: 0, familyDinner: false, excluded: [], stomach: false, notEat: [], less: [], like: [] };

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


test('recepten hebben realistische kcal', () => {
  for (const r of RECIPES) {
    const m = recipeMacros(r);
    if (r.type === 'hoofd') ok(m.kcal >= (r.lunch ? 400 : 450) && m.kcal <= (r.lunch ? 750 : 700), `${r.id}: ${m.kcal} kcal`);
    if (r.type === 'ontbijt') ok(m.kcal >= 350 && m.kcal <= 650, `${r.id}: ${m.kcal} kcal`); // 3 boterhammen met Nutella en chocomelk ± 630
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


const plan = generateWeek('2026-11-09', settings, t, { seed: 1 });










test('gegeten telt enkel afgevinkte maaltijden + extra', () => {
  const log = { eaten: { ontbijt: true }, extras: [{ name: 'koekje', kcal: 100, p: 1 }] };
  const d = dayTotals(plan, '2026-11-09', log);
  const bf = plan.days['2026-11-09'].ontbijt;
  eq(d.eaten.kcal, recipeMacros(recipeById(bf.recipe), bf.factor).kcal + 100);
});


test('weinig stappen: lager onderhoud, trainingen tellen mee', () => {
  const low = targets({ ...profile, steps: 'low' }, '2026-11-08');
  ok(low.maintenance < t.maintenance - 150, `onderhoud ${low.maintenance}`);
  ok(targets({ ...profile, steps: 'low', trainingDays: 1 }, '2026-11-08').maintenance < low.maintenance, 'trainingen tellen niet');
});
test('vrije modus: budget krijgt de helft van extra beweging, vervangen training niet', () => {
  const b = freeBudget(t, [{ kcal: 300, replaces: null }, { kcal: 500, replaces: '2026-11-09' }]);
  eq(b.kcal, t.kcal + 150);
  eq(b.burned, 300);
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
test('vrije modus: voorstel weg na afvinken, eigen hoofdmaaltijd of wegdoen; porties geschaald', () => {
  const planned = [{ slot: 'ontbijt', name: 'Granola', kcal: 400 }, { slot: 'snack1', kcal: 150 }, { slot: 'middag', kcal: 600 }, { slot: 'snack2', kcal: 150 }, { slot: 'avond', kcal: 600 }];
  const s = suggest(planned, [{ meal: 'ontbijt', name: 'Granola' }, { meal: 'middag', name: 'Pizza' }, { meal: 'tussendoor', name: 'Koek', from: 'snack1' }], 1215, ['snack2']);
  eq(s.slots, ['avond']); // pizza vervangt het middagvoorstel, koek niet de snack
  eq(s.factor, 1.3);
  eq(suggest(planned, [], 100).factor, 0.6);
  eq([mealFor('middag', 'avond'), mealFor('avond', 'middag'), mealFor('snack1', 'avond'), mealFor('middag', null)], ['avond', 'avond', 'tussendoor', 'middag']);
});
test('online product: rare of onvolledige gegevens worden overgeslagen', () => {
  eq(fromProduct({ product_name: 'Олія', nutriments: { 'energy-kcal_100g': 800 } }), null);
  eq(fromProduct({ product_name: 'Olie', nutriments: { 'energy-kcal_100g': 1500 } }), null);
  eq(fromProduct({ product_name: 'Granola', nutriments: { 'energy-kcal_100g': 398, proteins_100g: 44, carbohydrates_100g: 70, fat_100g: 15 } }), null);
  eq(fromProduct({ product_name: 42, nutriments: { 'energy-kcal_100g': 100 } }), null);
  eq(fromProduct({ product_name: 'Crème brûlée', brands: [7, 'xx:Merk'], nutriments: { 'energy-kcal_100g': 250 } }).name, 'Crème brûlée (Merk)');
});



test('datums', () => {
  eq(fromBelgian('01/02/2000'), '2000-02-01');
  eq(fromBelgian('31/02/2020'), null);
  eq(mondayOf('2026-11-08'), '2026-11-02');
  eq(dayIndex('2026-11-09'), 0);
  eq(addDays('2026-12-31', 1), '2027-01-01');
});

// ================= training =================
import { generatePlan, createPlan, asSport, shortVersion, planEnd, swapUpperLower, resolve, startMonday, evaluate, applySuggestion, estimatedMinutes, replanFrom, keepSwaps, keepMoves, continueFrom, SWAP, cardioBurn, doneMainSets, plannedMainSets, itemTarget } from '../js/training/library.js';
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

test('verplaatste training blijft staan na herberekenen', () => {
  const plan = { start: '2026-11-09', days: generatePlan('2026-11-09', [0, 2, 4], [5]) };
  const move = (from, to) => ({ ...plan, days: plan.days.map((d) => (d.date === from ? { ...d, date: to, from } : d)) });
  const week = (p) => p.days.filter((d) => d.date <= '2026-11-15' && d.type !== 'CARDIO').map((d) => dayIndex(d.date));
  const redo = (old, now) => week(keepMoves(replanFrom(old, now, [0, 2, 4], [5]), old, now));
  eq(redo(move('2026-11-11', '2026-11-12'), '2026-11-12'), [0, 3, 4]); // wo → do, en het is do
  eq(redo(move('2026-11-13', '2026-11-12'), '2026-11-12'), [0, 2, 3]); // vr → do
  eq(redo(move('2026-11-13', '2026-11-12'), '2026-11-13'), [0, 2, 3]); // vr al op do gedaan
  eq(redo(plan, '2026-11-10'), [0, 2, 4]);
});

test('herstelsnack volgt een verschoven training', () => {
  const days = { a: { snack1: 1, snack2: { recipe: 'x', post: true } }, b: { snack2: { recipe: 'y' } }, c: {} };
  const p = movePost({ days }, ['b'], ['a', 'b', 'c']);
  eq([p.days.a.snack2.recipe, p.days.b.snack2.post], ['y', true]);
  eq(movePost({ days }, ['c'], ['a', 'b', 'c']).days.a, { snack1: 1 });
  const same = { days };
  ok(movePost(same, ['a'], ['a', 'b']) === same && movePost(same, ['b'], ['b']) === same, 'niets te doen of al gegeten');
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
test('vetverlies: meer eiwit, doelgewicht en duur', () => {
  const f = targets({ ...profile, goal: 'fatloss', weight: 82 }, '2026-11-28');
  eq(f.protein, 148);
  ok(f.kcal < t.kcal && f.kcal >= f.bmr, `kcal ${f.kcal}`);
  eq(goalEta({ ...profile, goal: 'fatloss', weight: 82, targetWeight: 76 }), { kg: -6, perWeek: 0.45, weeks: 14 });
  eq(goalEta({ ...profile, goal: 'muscle', targetWeight: 70 }), null);
});











test('spierkaart: hoofdspier en meehelpers', () => {
  const z = muscleZones('Borst, schouders, triceps');
  eq(z.chest, 2); eq(z.delts, 1); eq(z.rearDelts, 1); eq(z.triceps, 1); eq(z.quads, undefined);
  eq(muscleZones('Rug, biceps, achterste schouders').lats, 2);
  for (const e of EXERCISES) if (e.muscles && !/^(conditie|evenwicht)/i.test(e.muscles)) ok(Object.keys(muscleZones(e.muscles)).length, `${e.code} zonder spierkaart`);
});
test('weekevaluatie: oordeel zonder eiwit, overgeslagen oefeningen, vandaag half ingegeven telt niet (tenzij afgesloten)', () => {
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
  ok(!bad.tips.some((t) => /eiwit/i.test(t)) && !good.wins.some((t) => /eiwit/i.test(t)), 'geen eiwittips');
  eq(weekReview({ today: '2026-12-06', target, activities: [], trainings: [], food: [] }).verdict, 'leeg');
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
test('recepten: geen banaan, ananas, yoghurt of ei', () => {
  for (const r of RECIPES) for (const [id] of r.ingredients) ok(!['banaan', 'fruit', 'skyr', 'yoghurt', 'ei'].includes(id) && !/ananas/.test(FOODS[id].n), `${r.id}: ${id}`);
  ok(!QUICK_FOODS.some((x) => x.ok && /banaan|ananas|yoghurt|skyr/i.test(x.name)), 'goede tussendoortjes');
});

test('voorstellen: elke dag ontbijt, middag en avond; baguette of soep enkel \'s middags, niet 2 dagen na elkaar', () => {
  for (const seed of [1, 2, 3, 4]) {
    const p = generateWeek('2026-11-09', settings, t, { seed });
    const dates = Object.keys(p.days);
    let lunches = 0;
    ok(!p.batches.length, 'geen meal prep');
    dates.forEach((d, i) => {
      const day = p.days[d];
      for (const s of ['ontbijt', 'middag', 'avond']) ok(day[s]?.recipe, `${d} ${s}`);
      ok(!recipeById(day.avond.recipe).lunch, `${d}: baguette of soep 's avonds`);
      if (recipeById(day.middag.recipe).lunch) lunches++;
      if (i) ok(day.middag.recipe !== p.days[dates[i - 1]].middag.recipe, `seed ${seed}: ${day.middag.recipe} twee dagen na elkaar`);
      const kcal = dayTotals(p, d, {}).planned.kcal;
      ok(Math.abs(kcal - t.kcal) <= 200, `${d}: ${kcal} vs ${t.kcal}`);
    });
    ok(lunches >= 3, `seed ${seed}: maar ${lunches}× baguette of soep`);
    eq(p.days[dates[0]].ontbijt.recipe, 'boterhammen-chocomelk');
  }
  for (let i = 0; i < 10; i++) ok(!recipeById(swapMeal(plan, '2026-11-09', 'avond', settings, t).days['2026-11-09'].avond.recipe).lunch, 'ander voorstel \'s avonds');
});

test('recept aanpassen: schalen, eigen hoeveelheden en vervangen', () => {
  const r = recipeById('steak-boontjes');
  const f = factorFor(r, 600);
  ok(f >= 0.7 && f <= 1.6 && Math.abs(recipeMacros(r, f).kcal - 600) < 60, `factor ${f}`);
  const own = { ...r, exact: { biefstuk: 120 } };
  eq(scaledIngredients(own, 1.2, 2).find((i) => i.id === 'biefstuk').amount, 240);
  ok(recipeMacros(own, 1).kcal < recipeMacros(r, 1).kcal, 'minder vlees = minder kcal');
  eq(swapOptions('aardappel').slice(0, 2), ['krieltjes', 'ovenfriet']);
  ok(Math.abs(swapAmount('aardappel', 'ovenfriet', 250) * FOODS.ovenfriet.k - 250 * FOODS.aardappel.k) < 1, 'aardappel ↔ friet: zelfde kcal');
  applySwaps({ 'steak-boontjes': { aardappel: 'ovenfriet' } });
  ok(scaledIngredients(recipeById('steak-boontjes')).some((i) => i.id === 'ovenfriet' && i.orig === 'aardappel'), 'vervangen');
  applySwaps({});
  ok(recipeById('steak-boontjes').ingredients.some(([id]) => id === 'aardappel'), 'terugzetten');
});

test('zoeken: vaste dingen, gerechten van de app, portie, product per 100 g', () => {
  for (const q of ['baguette hesp', 'baguette kaas', 'soep', 'pudding vanille', 'chocomelk', 'witte boterham', 'nutella']) ok(matchFoods(q, QUICK_FOODS).length, q);
  ok(matchFoods('osso', recipeFoods()).length && matchFoods('witloof', recipeFoods()).length >= 2, 'gerechten van de app');
  eq(mealAt(8), 'ontbijt'); eq(mealAt(12.5), 'middag'); eq(mealAt(19), 'avond');
  const f = fromProduct({ product_name: 'Chips paprika', brands: ['xx:Lay\'s'], serving_quantity: 25, nutriments: { 'energy-kcal_100g': 540, proteins_100g: 6, carbohydrates_100g: 50, fat_100g: 34 } });
  eq([f.name, f.g, portion(f, 25).kcal], ['Chips paprika (Lay\'s)', 25, 135]);
  eq(portion(QUICK_FOODS[0], 2).kcal, QUICK_FOODS[0].k * 2);
  const mayo = QUICK_FOODS.find((x) => x.name === 'Mayonaise');
  eq([portion(mayo, 2, 'soeplepel').kcal, portion(mayo, 2, 'soeplepel').name], [204, 'Mayonaise · 2 soeplepels']);
  eq(fromProduct({ product_name: 'x', nutriments: {} }), null);
});

test('gevoelige maag: tips, minder zware gerechten, 5 eetmomenten', () => {
  const tips = stomachTips([{ name: 'Pizza salami (hele)', kcal: 1050, p: 45 }]);
  ok(tips.length === 2 && tips[0].startsWith('Vettig'), tips[0]);
  eq(stomachTips([{ name: 'Kom groentesoep', p: 4 }]), []);
  const heavy = (stomach) => [1, 2, 3, 4, 5, 6, 7, 8].reduce((n, seed) => n
    + Object.values(generateWeek('2026-11-09', { ...settings, stomach }, t, { seed }).days).filter((d) => recipeById(d.avond.recipe).heavy).length, 0);
  ok(heavy(true) < heavy(false), `zwaar: ${heavy(true)} vs ${heavy(false)}`);
  const p = generateWeek('2026-11-09', { ...settings, snacks: 1, stomach: true }, t, { seed: 1 });
  ok(p.days['2026-11-09'].snack1 && p.days['2026-11-09'].snack2, '2 tussendoortjes');
});

test('snoep en frisdrank: ruimte per dag, herkennen, stapje lager', () => {
  const week = (treat) => { const p = generateWeek('2026-11-09', { ...settings, treat }, t, { seed: 1 }); return Object.keys(p.days).reduce((s, d) => s + dayTotals(p, d, {}).planned.kcal, 0) / 7; };
  const diff = week(0) - week(350);
  ok(diff > 250 && diff < 450, `snoepruimte ${Math.round(diff)}`);
  ok(recipeIds(generateWeek('2026-11-09', { ...settings, notEat: ['brood', 'chocomelk', 'kipfilet'] }, t, { seed: 1 })).length > 0, 'alles weg: toch voorstellen');
  eq([isTreat({ name: 'Cola (33 cl)' }), isTreat({ name: 'Frangipane (per stuk)' }), isTreat({ name: 'Cola zero (33 cl)' }), isTreat({ name: 'Alpro dessert vanille (potje 125 g)', ok: true })],
    [true, true, false, false]);
  eq(treatKcal([{ name: 'Cola (33 cl)', kcal: 140 }, { name: 'Kom groentesoep', kcal: 120 }, { name: 'Zakje chips (40 g)', kcal: 215 }]), 355);
  eq([treatNudge(350, '2026-12-01', '2026-12-15'), treatNudge(350, '2026-12-02', '2026-12-15'), treatNudge(150, '2026-11-01', '2026-12-15'), treatNudge(0, null, '2026-12-15')], [250, null, null, null]);
  eq(treats([{ meal: 'tussendoor', ok: true }, { meal: 'tussendoor' }, { meal: 'tussendoor', from: 'snack1', name: 'Pudding' }, { meal: 'avond' }]), 1);
  ok(['Glas chocomelk (25 cl, halfvol)', 'HiPRO pudding vanille (pot 200 g)', 'Boterham met hesp'].every((n) => QUICK_FOODS.find((x) => x.name === n)?.ok), 'goede tussendoortjes');
  for (const name of ['Appel', 'Hardgekookt ei', 'Handje noten']) ok(isGoodSnack({ name }), name);
  for (const name of ['Fruitgum', 'Appeltaart', 'Melkchocolade', 'Chips paprika']) ok(!isGoodSnack({ name }), name);
});

test('klachten: overslaan of lichter per oefening, duur', () => {
  const sore = newComplaint('sore', 'legs', '2026-12-17');
  eq([sore.until, complaintName(sore)], ['2026-12-18', 'Spierpijn · benen of billen']);
  eq(activeComplaints([sore], '2026-12-19'), []);
  eq(activeComplaints([sore], '2026-12-18').map((c) => c.kind), ['sore']);
  const ex = (code) => exByCode(code);
  eq(adviceFor(ex('SQUAT'), [sore])?.effect, 'light');
  eq(adviceFor(ex('SQUAT_JUMP'), [newComplaint('strain', 'knee', '2026-12-17')])?.effect, 'skip');
  eq(adviceFor(ex('SQUAT'), [newComplaint('sick', null, '2026-12-17')])?.effect, 'skip');
  eq([lighter({ sets: 3 }).sets, lighter({ sets: 1 }).sets], [2, 1]);
  ok(REST_REASONS.includes('Ziek'), 'ziek = rust');
});

test('later beginnen: geen sportdagen vóór de startdatum', () => {
  const p = asSport(createPlan('2027-01-06', [0, 3]), 'SWIM', '2027-01-06');
  ok(p.days.length && p.days.every((d) => d.date >= '2027-01-06' && d.type === 'SPORT'), p.days[0]?.date);
  const r = replanFrom(p, '2027-01-06', [1, 4]);
  ok(r.days.every((d) => d.date >= '2027-01-06'), 'herplannen: niets vóór de start');
});
test('boterhammen per stuk: standaard 3, aantal aanpassen schaalt kcal en eiwit', () => {
  const b = QUICK_FOODS.find((x) => x.name === 'Witte boterham met Nutella');
  const x = portion(b, b.n);
  eq([x.name, x.kcal, x.p, x.n], ['Witte boterham met Nutella × 3', 480, 12, 3]);
  eq(recount(x, 4), { name: 'Witte boterham met Nutella × 4', kcal: 640, p: 16, n: 4 });
  eq(recount({ ...x, kcal: 450 }, 1).kcal, 150, 'eigen kcal blijft de basis');
  eq(recount(x, 1).name, 'Witte boterham met Nutella');
  ok(recipeById('boterhammen-chocomelk').ingredients.some(([id]) => id === 'nutella'), 'ontbijt met Nutella');
});
const failed = results.filter((r) => r.startsWith('FAIL')).length;
document.getElementById('out').textContent =
  `${results.join('\n')}\n\n${failed ? `${failed} MISLUKT` : `ALLE ${results.length} TESTS OK`}`;
