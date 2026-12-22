// Weekplanner voor maaltijden: kiest recepten, schaalt porties naar het kcal-doel, verdeelt meal prep
// over de week en maakt de boodschappenlijst. Pure logica (geen DOM, geen opslag) zodat ze testbaar is.

import { FOODS, CATEGORIES, SWAPS, SWAP_BEST } from '../data/foods.js';
import { RECIPES, OFFICE_OPTIONS, FAMILY_OPTIONS } from '../data/recipes.js';
import { PRICES } from './prices.js';
import { addDays, dayIndex, month, weekDates } from '../dates.js';

export const SLOTS = ['ontbijt', 'snack1', 'middag', 'snack2', 'avond'];
export const SLOT_LABELS = {
  ontbijt: 'Ontbijt', snack1: 'Tussendoortje', middag: 'Middag', snack2: 'Tussendoortje', avond: 'Avond',
};


/** Standaardinstellingen voor het eetschema. */
export const DEFAULT_FOOD_SETTINGS = {
  officeDays: [],            // geen kantoordagen
  officeLunch: 'out',        // 'out' = buiten eten, 'prep' = meal prep meenemen
  prep: 'geen',              // geen meal prep: de voorstellen zijn elke dag vers
  snacksAtOffice: true,      // tussendoortjes op kantoordagen, enkel meeneembare (was officeSnacks, standaard uit)
  snacks: 1,                 // tussendoortjes per dag (0–2), herstelsnack na de training komt erbij
  freeMeals: 0,              // vrije maaltijden per week (pizza, restaurant, ...)
  familyDinner: false,       // zondagavond bij familie (pannenkoeken of broodjes)
  excluded: [],              // recept-id's die je niet wil
  notEat: [],                // ingrediënten die je niet eet (foodId): recepten ermee worden nooit voorgesteld
  less: [],                  // ingrediënten liever niet te vaak (bv. ei): recepten ermee minder vaak
  like: [],                  // ingrediënten die je graag eet: recepten ermee krijgen voorrang
  treat: 0,                  // kcal per dag voor snoep en frisdrank (cola, chips, koek): de maaltijden worden zoveel kleiner
  stomach: false,            // gevoelige maag: zware gerechten (heavy) minder vaak, 5 eetmomenten, kleinere eiwitporties
};

const PLURAL = {
  ei: 'eieren', banaan: 'bananen', appel: 'appels', wrap: 'tortillawraps (large)', rijstwafel: 'rijstwafels',
  citroen: 'citroenen', bouillon: 'bouillonblokjes', pudding: 'HiPRO puddings', alprovanille: 'Alpro desserts', baguette: 'kleine baguettes', eiwitreep: 'proteïnerepen', mandarijn: 'mandarijnen',
};

export const recipeById = (id) => RECIPES.find((r) => r.id === id);
const officeOption = (id) => OFFICE_OPTIONS.find((o) => o.id === id);
const familyOption = (id) => FAMILY_OPTIONS.find((o) => o.id === id) || FAMILY_OPTIONS[0];
/** Vaste maaltijd buiten het menu (kantoor, vrij, familie): geen recept, niets te koken of te kopen. */
const outside = (e) => e.office || e.free || e.family;

// ---------------------------------------------------------------------------
// Schalen en voedingswaarden
// ---------------------------------------------------------------------------

/** Rondt een hoeveelheid af tot iets dat je in de keuken kan afwegen of tellen. */
export function roundAmount(food, x) {
  if (food.free || x <= 0) return 0;
  if (food.unit === 'stuk') {
    const step = food.half ? 0.5 : (x < 1 ? 0.25 : 1);
    return Math.max(step, Math.round(x / step) * step);
  }
  if (x <= 20) return Math.max(1, Math.round(x));
  if (x <= 100) return Math.round(x / 5) * 5;
  return Math.round(x / 10) * 10;
}

function gramsOf(food, amount) {
  return food.unit === 'stuk' ? amount * food.pieceG : amount;
}

function addMacros(sum, food, amount) {
  const g = gramsOf(food, amount) / 100;
  sum.kcal += food.k * g;
  sum.p += food.p * g;
  sum.c += food.c * g;
  sum.f += food.f * g;
  return sum;
}

const emptyMacros = () => ({ kcal: 0, p: 0, c: 0, f: 0 });

function roundMacros(m) {
  return { kcal: Math.round(m.kcal), p: Math.round(m.p), c: Math.round(m.c), f: Math.round(m.f) };
}

/**
 * Ingrediënten van een recept voor `portions` porties, elke portie geschaald met `factor`.
 * Elke portie wordt apart afgerond (zo klopt wat je afweegt met wat er geteld wordt).
 * `recipe.exact` = { foodId: hoeveelheid per portie } die je zelf ingaf: niet geschaald of afgerond.
 * `orig` = het ingrediënt uit het oorspronkelijke recept (anders dan `id` als het vervangen is).
 */
export function scaledIngredients(recipe, factor = 1, portions = 1) {
  return recipe.ingredients.map(([id, base], i) => {
    const food = FOODS[id];
    if (!food) throw new Error(`Onbekend ingrediënt '${id}' in ${recipe.id}`);
    const perPortion = recipe.exact?.[id] ?? roundAmount(food, base * (recipe.fixed?.includes(id) ? 1 : factor));
    return { id, food, amount: perPortion * portions, perPortion, orig: recipe.base?.[i]?.[0] ?? id };
  });
}

const swapGroup = (id) => SWAPS.find((g) => g.ids.includes(id));

/** Hoeveelheid van `to` die `amount` van `from` vervangt: zelfde gewicht, of zelfde kcal bij rijst/pasta/aardappelen. */
export function swapAmount(from, to, amount) {
  const a = FOODS[from], b = FOODS[to];
  const g = gramsOf(a, amount) * (swapGroup(from)?.kcal && b.k ? a.k / b.k : 1);
  return b.unit === 'stuk' ? g / b.pieceG : g;
}

/** Waarmee je een ingrediënt kan vervangen: eerst de beste voorstellen, dan de rest van de groep. */
export const swapOptions = (id) => [...new Set([...(SWAP_BEST[id] || []), ...(swapGroup(id)?.ids || [])])].filter((x) => x !== id && FOODS[x]);

/** Vervangingen gelden overal (weekmenu, boodschappen, kcal): swaps = { receptId: { origineel: vervanging } }. */
export function applySwaps(swaps = {}) {
  for (const r of RECIPES) {
    r.base ??= r.ingredients;
    const sw = swaps[r.id] || {};
    r.ingredients = r.base.map(([id, a]) => (FOODS[sw[id]] ? [sw[id], swapAmount(id, sw[id], a)] : [id, a]));
  }
}

/** Voedingswaarden van één portie. */
export function recipeMacros(recipe, factor = 1) {
  const sum = emptyMacros();
  for (const ing of scaledIngredients(recipe, factor, 1)) addMacros(sum, ing.food, ing.perPortion);
  return roundMacros(sum);
}

/** Gerechten van de app als product om zelf in te geven (1 gewone portie); tussendoortjes tellen als goed tussendoortje. */
export const recipeFoods = () => RECIPES.map((r) => {
  const m = recipeMacros(r);
  return { name: r.name, k: m.kcal, p: m.p, c: m.c, f: m.f, ...(r.type === 'snack' ? { ok: true } : {}) };
});

/** Gerecht dat je per stuk eet (wraps): { id, n: stuks per portie, one, many, kcal: kcal van één stuk } of null. */
export function piecesOf(recipe, factor = 1) {
  const ing = scaledIngredients(recipe, factor).find((i) => i.food.count);
  if (!ing) return null;
  const [one, many] = ing.food.count;
  return { id: ing.id, n: ing.perPortion, one, many, kcal: Math.round(addMacros(emptyMacros(), ing.food, 1).kcal) };
}

/** Hoeveel je at t.o.v. de geplande portie (afvinken van een hoofdmaaltijd). */
export const PORTION_SIZES = [[0.75, 'Kleiner'], [1, 'Zoals gepland'], [1.25, 'Groter'], [1.5, 'Veel groter']];

/**
 * Wat je at: de portie zonder de stuks × `size`, plus bij een gerecht per stuk (wraps) `n` stuks van `kcal` elk
 * (eiwit, koolhydraten en vet van het stuk schalen mee). De vulling hangt niet af van het aantal wraps.
 * `airfryer` bij een recept met `orAirfryer`: de olie telt niet mee.
 */
export function eatenPortion(recipe, factor, { size = 1, n, kcal, airfryer } = {}) {
  const pc = piecesOf(recipe, factor), m = emptyMacros(), noOil = airfryer && recipe.orAirfryer;
  for (const ing of scaledIngredients(recipe, factor, 1)) if (!(noOil && ing.id === 'olie')) addMacros(m, ing.food, ing.perPortion);
  const one = pc && addMacros(emptyMacros(), FOODS[pc.id], 1), r = pc && (kcal ?? pc.kcal) / one.kcal;
  n ??= pc?.n;
  const x = {};
  for (const k of ['kcal', 'p', 'c', 'f']) x[k] = pc ? (m[k] - pc.n * one[k]) * size + one[k] * r * n : m[k] * size;
  const label = size !== 1 && PORTION_SIZES.find(([v]) => v === size)?.[1].toLowerCase();
  return { name: [recipe.name, label, pc && `${n} ${n === 1 ? pc.one : pc.many}`].filter(Boolean).join(' · '), ...roundMacros(x) };
}

/** Schaalfactor (0,7–1,6, stappen van 0,05) waarbij één afgeronde portie het dichtst bij `targetKcal` ligt; vaste ingrediënten (bv. 3 boterhammen) schalen niet mee. */
export function factorFor(recipe, targetKcal) {
  if (!recipeMacros(recipe, 1).kcal) return 1;
  let best = 1, diff = Infinity;
  for (let i = 14; i <= 32; i++) {
    const d = Math.abs(recipeMacros(recipe, i / 20).kcal - targetKcal);
    if (d < diff - 1e-9) { best = i / 20; diff = d; }
  }
  return best;
}

/** Leesbare hoeveelheid: { qty: '3 sneden', name: 'wit brood' } of { qty: '150 g', name: 'kipfilet' }. */
export function displayAmount(id, amount) {
  const food = FOODS[id];
  if (food.free) return { qty: '', name: food.n, free: true };
  if (food.unit === 'stuk') {
    const q = fraction(amount);
    if (food.piece) return { qty: `${q} ${amount > 1 ? food.pieces : food.piece}`, name: food.n };
    return { qty: q, name: amount > 1 && PLURAL[id] ? PLURAL[id] : food.n };
  }
  const unit = food.unit === 'ml' ? 'ml' : 'g';
  if (amount >= 1000) {
    const big = (Math.round(amount / 100) / 10).toLocaleString('nl-BE');
    return { qty: `${big} ${unit === 'ml' ? 'l' : 'kg'}`, name: food.n };
  }
  return { qty: `${Math.round(amount)} ${unit}`, name: food.n };
}

function fraction(x) {
  const whole = Math.floor(x + 1e-9);
  const rest = Math.round((x - whole) * 4) / 4;
  const sym = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[rest] || '';
  if (!whole) return sym || '0';
  return `${whole}${sym}`;
}

// ---------------------------------------------------------------------------
// Doelen per maaltijd
// ---------------------------------------------------------------------------

/**
 * Doel voor ontbijt en elke hoofdmaaltijd op een dag; zonder tussendoortjes worden ze groter.
 * Bij een lunch buiten de deur (± lunchOut kcal) vangen ontbijt en avondmaal de rest op.
 */
function mealTargets(t, snackKcal, lunchOut = 0) {
  const rest = t.kcal - snackKcal - lunchOut;
  if (lunchOut) return { breakfast: Math.round(rest * 0.41), main: Math.round(rest * 0.59) };
  return { breakfast: Math.round(rest * 0.26), main: Math.round(rest * 0.37) };
}

/** Meal prep: maximaal zoveel minuten koken per beurt (ovengerechten lopen parallel). */
export const PREP_MAX_MINUTES = 60;
/** Gemiddelde kantoorlunch buiten de deur. */
const OFFICE_KCAL = 600;
/** Schatting van een vrije maaltijd (pizza, burger, restaurant). */
export const FREE_KCAL = 1000;

/** Eiwitbronnen die niet te vaak mogen terugkomen in één week. */
const GROUPS = { kipfilet: 'kip', kippendij: 'kip', kipgehakt: 'kip', skyr: 'skyr' };
const groupsOf = (r) => [...new Set(r.ingredients.map(([id]) => GROUPS[id]).filter(Boolean))];
const prepMinutes = (recipes) =>
  Math.max(recipes.reduce((s, r) => s + r.minutes, 0), ...recipes.map((r) => r.totalMinutes ?? r.minutes));

/** Te kopen ingrediënten (geen voorraadkast, niet 'naar smaak'). */
const buyIds = (r) => r.ingredients.map(([id]) => id).filter((id) => !FOODS[id].pantry && !FOODS[id].free);

/** Richtprijs van één portie (Delhaize), om goedkope recepten te verkiezen. */
const portionCost = (r) => r.ingredients.reduce((s, [id, a]) => {
  const pr = PRICES[id];
  return pr && !FOODS[id].pantry ? s + (a / pr[0]) * pr[1] : s;
}, 0);

// ---------------------------------------------------------------------------
// Weekplan maken
// ---------------------------------------------------------------------------

/** Kleine, voorspelbare random-generator (zelfde seed → zelfde plan). */
function rng(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function inSeason(recipe, iso) {
  const m = month(iso);
  return (!recipe.months || recipe.months.includes(m)) && recipe.ingredients.every(([id]) => !FOODS[id].months || FOODS[id].months.includes(m));
}

/** Recepten die je mag voorstellen; blijft er van een soort (ontbijt, hoofd, tussendoortje) niets over, dan die soort zonder filters. */
export function available(settings, iso) {
  const excluded = new Set(settings.excluded || []), notEat = new Set(settings.notEat || []);
  const all = RECIPES.filter((r) => inSeason(r, iso));
  const ok = all.filter((r) => !excluded.has(r.id) && !r.ingredients.some(([id]) => notEat.has(id)));
  return all.filter((r) => ok.includes(r) || !ok.some((x) => x.type === r.type));
}

/** Kiest het eerste recept dat aan `ok` voldoet, anders het eerste dat aan `fallback` voldoet. */
function pick(candidates, ok, fallback = () => true) {
  return candidates.find(ok) || candidates.find(fallback) || null;
}

/** Hoofdmaaltijd-slots als index: maandag middag = 0, maandag avond = 1, … zondag avond = 13. */
const slotOf = (index) => ({ day: Math.floor(index / 2), slot: index % 2 ? 'avond' : 'middag' });

/** Bereiken (inclusief) van hoofdmaaltijden die uit één meal-prepbeurt komen. */
function prepRanges(prep) {
  if (prep === 'zo-wo') return [{ id: 'b1', when: 'zondag', from: 0, to: 4 }, { id: 'b2', when: 'woensdag', from: 5, to: 10 }];
  if (prep === 'zo') return [{ id: 'b1', when: 'zondag', from: 0, to: 10 }];
  return [];
}

/** Verhoog als de regels van de planner veranderen: bestaande weekmenu's worden dan opnieuw gemaakt. */
export const PLAN_VERSION = 4;

/**
 * Maakt een weekplan.
 * @param monday   ISO-datum van de maandag
 * @param settings eetschema-instellingen (DEFAULT_FOOD_SETTINGS)
 * @param t        dagdoelen (calc.targets)
 * @param opts     { seed, avoid: [recept-id's van vorige week], trainingDates,
 *                   keep: bestaand plan waarvan het eerste deel (firstPart) blijft; enkel do–zo + prep wo is nieuw }
 */
export function generateWeek(monday, settings, t, opts = {}) {
  const s = { ...DEFAULT_FOOD_SETTINGS, ...settings };
  if (s.stomach) s.snacks = Math.max(s.snacks, 2); // 5 kleinere eetmomenten
  const random = rng(`${monday}#${opts.seed ?? 0}`);
  const avoid = new Set(opts.avoid || []);
  const pool = shuffle(available(s, monday), random);
  const dates = weekDates(monday);
  const isOffice = (day) => s.officeDays.includes(day);
  const officeOut = (day) => isOffice(day) && s.officeLunch === 'out';
  const trainingDates = new Set(opts.trainingDates || []);
  const days = Object.fromEntries(dates.map((d) => [d, {}]));
  if (s.familyDinner) days[dates[6]].avond = { family: true };

  // Zuinig kiezen: recepten die al gekochte ingrediënten hergebruiken en goedkoop zijn krijgen voorrang
  // (kortere, goedkopere boodschappenlijst). Afwisseling: toeval, straf voor vorige week en voor een
  // eiwitbron (kip, skyr) die deze week al gekozen is, bij een gevoelige maag voor een tweede zwaar gerecht (heavy) en voor
  // ingrediënten die je liever niet te vaak eet (less); wat je graag eet (like) krijgt voorrang.
  const basket = new Set();
  const groupUse = new Map();
  const less = (r) => r.ingredients.some(([id]) => s.less.includes(id));
  const groups = (r) => [...groupsOf(r), ...(s.stomach && r.heavy ? ['maag'] : []), ...(less(r) ? ['minder'] : []), ...(r.lunch ? [r.id] : [])];
  const liked = (r) => Math.min(3, new Set(r.ingredients.map(([id]) => id).filter((id) => s.like.includes(id))).size);
  const jitter = new Map(pool.map((r) => [r.id, random() * 2 + (avoid.has(r.id) ? 2 : 0) + (less(r) ? 3 : 0) - 1.5 * liked(r)]));
  const take = (r) => {
    buyIds(r).forEach((id) => basket.add(id));
    groups(r).forEach((g) => groupUse.set(g, (groupUse.get(g) || 0) + 1));
    return r;
  };
  const cheapest = (list, bonus = () => 0) => {
    const score = (r) => buyIds(r).filter((id) => !basket.has(id)).length + portionCost(r) / 2 + jitter.get(r.id)
      + groups(r).reduce((sum, g) => sum + 4 * (groupUse.get(g) || 0), 0) + bonus(r);
    return list.reduce((best, r) => (!best || score(r) < score(best) ? r : best), null);
  };
  const used = new Set();

  // enkel do–zo opnieuw: het eerste deel (al gekocht/gekookt) en de vrije maaltijden blijven
  const keep = opts.keep, wed = dates[2];
  const keptDay = (date) => !!keep && date <= wed;
  if (keep) {
    for (const [date, day] of Object.entries(keep.days)) {
      for (const [slot, e] of Object.entries(day)) {
        if (e.family || !(e.free || firstPart(keep, date, e))) continue;
        days[date][slot] = e.free && !(date <= wed && firstPart(keep, date, e.was || {})) ? { free: true } : e;
        const r = e.recipe && recipeById(e.recipe);
        if (r) { take(r); if (r.type === 'hoofd') used.add(r.id); }
      }
    }
  }

  // --- ontbijt: vaste keuze (favorite) op gewone weekdagen, een tweede snel ontbijt, in het weekend iets anders mag.
  // Boterhammen (lunchbox) enkel op kantoordagen (officeBreakfasts). ---
  const breakfasts = pool.filter((r) => r.type === 'ontbijt' && !r.lunchbox);
  const quick = breakfasts.filter((r) => r.quick || r.minutes <= 10);
  const bA = take(breakfasts.find((r) => r.favorite) || cheapest(quick) || breakfasts[0]);
  const bB = take(cheapest(quick.filter((r) => r !== bA)) || bA);
  const bW = take(cheapest(breakfasts.filter((r) => r !== bA && r !== bB)) || bA);

  // --- tussendoortjes: 0, 1 of 2 per dag + herstel na de training. Afwisseling: een duo (eiwit + iets anders) voor ma–wo
  // en een ander duo voor do–zo; op kantoordagen (instelbaar) enkel iets meeneembaars (office). ---
  const snacks = pool.filter((r) => r.type === 'snack' && !r.postWorkout);
  const post = cheapest(pool.filter((r) => r.postWorkout));
  if (post && trainingDates.size) take(post);
  const fav = (r) => (r.prefer ? -6 : 0); // favorieten (skyr/rijstwafels met fruit) voorrang
  const picked = new Set();
  const pickSnack = (ok) => {
    const r = cheapest(snacks.filter((x) => ok(x) && !picked.has(x)), fav) || cheapest(snacks.filter(ok), fav);
    if (r) { picked.add(r); take(r); }
    return r;
  };
  const duos = s.snacks ? [0, 1].map(() => [pickSnack((r) => r.protein), pickSnack((r) => !r.protein)].filter(Boolean)) : [];
  let officeSnack = null;
  const snackOn = (r, day) => (!isOffice(day) || r.office ? r : (officeSnack ??= pickSnack((x) => x.office)));

  // vrije maaltijden: standaard avonden (za, vr, zo, wo, ...); de andere maaltijden worden iets kleiner (ook bij familie)
  if (!keep) [5, 4, 6, 2, 0, 1, 3].filter((day) => !days[dates[day]].avond).slice(0, Math.min(7, s.freeMeals || 0))
    .forEach((day) => { days[dates[day]].avond = { free: true }; });
  const fixed = Object.values(days).reduce((sum, d) => sum + (d.avond?.free ? FREE_KCAL : d.avond?.family ? familyOption().k : 0)
    + (d.middag?.free ? FREE_KCAL : 0) - (d.avond?.free || d.avond?.family ? t.kcal * 0.33 : 0) - (d.middag?.free ? t.kcal * 0.33 : 0), 0);
  const week = { ...t, kcal: t.kcal - fixed / 7 - (s.treat || 0) };

  const mt = {};
  let snackDays = 0;
  dates.forEach((date, day) => {
    const d = days[date], k = keptDay(date);
    if (!k && duos[0]?.length && (!isOffice(day) || s.snacksAtOffice)) {
      const duo = duos[day <= 2 ? 0 : 1];
      const list = s.snacks === 1 ? [duo[snackDays++ % duo.length]] : duo;
      list.forEach((r, i) => { const x = snackOn(r, day); if (x) d[`snack${i + 1}`] = { recipe: x.id, factor: 1 }; });
    }
    if (!k && post && trainingDates.has(date)) d.snack2 = { recipe: post.id, factor: 1, post: true };
    const kcal = ['snack1', 'snack2'].reduce((sum, k) => sum + (d[k] ? recipeMacros(recipeById(d[k].recipe)).kcal : 0), 0);
    mt[date] = mealTargets(week, kcal, officeOut(day) ? OFFICE_KCAL : 0);
    if (k) return;
    const b = day >= 5 ? bW : day % 2 ? bB : bA;
    d.ontbijt = { recipe: b.id, factor: factorFor(b, mt[date].breakfast) };
    if (officeOut(day)) d.middag = { office: true };
  });

  // --- hoofdmaaltijden ---
  const mains = pool.filter((r) => r.type === 'hoofd');
  const nextMain = (ok, bonus) => {
    const fresh = mains.filter((x) => !used.has(x.id) && ok(x));
    const r = cheapest(fresh.filter((x) => !avoid.has(x.id)), bonus) || cheapest(fresh, bonus)
      || cheapest(mains.filter(ok), bonus) || cheapest(mains, bonus);
    if (!r.lunch) used.add(r.id); // baguette en soep mogen vaker terugkomen (afwisseling via groups)
    return take(r);
  };
  const avgMain = (slots) => slots.reduce((sum, sl) => sum + mt[sl.date].main, 0) / slots.length;

  // meal prep: twee gerechten die elkaar afwisselen (samen binnen het uur), anders één
  const covered = new Set();
  const batches = keep ? keep.batches.filter((b) => b.when !== 'woensdag') : [];
  const prepOk = (r) => r.mealprep && (s.prep !== 'zo' || r.freezes || r.keeps >= 4);
  for (const range of prepRanges(s.prep)) {
    const slots = [];
    for (let i = range.from; i <= range.to; i++) {
      const { day, slot } = slotOf(i);
      covered.add(i);
      if (!days[dates[day]][slot]) slots.push({ date: dates[day], slot });
    }
    if (!slots.length) continue;
    const recipes = [nextMain((r) => prepOk(r) && prepMinutes([r]) <= PREP_MAX_MINUTES, (r) => prepMinutes([r]) / 20)];
    const fits = (r) => prepOk(r) && prepMinutes([recipes[0], r]) <= PREP_MAX_MINUTES;
    if (slots.length > 1 && mains.some((r) => !used.has(r.id) && fits(r))) recipes.push(nextMain(fits));
    recipes.forEach((r, ri) => {
      const mine = slots.filter((_, si) => si % recipes.length === ri);
      const batch = { id: `${range.id}-${ri}`, when: range.when, recipe: r.id, factor: factorFor(r, avgMain(mine)), slots: mine };
      batches.push(batch);
      for (const sl of mine) days[sl.date][sl.slot] = { recipe: r.id, factor: batch.factor, batch: batch.id };
    });
  }

  // vers: alles wat nog leeg is; weekend liefst een vers gerecht, 's middags vaak baguette of soep (lunch), 's avonds nooit
  for (let i = 0; i < 14; i++) {
    const { day, slot } = slotOf(i);
    const date = dates[day];
    if (covered.has(i) || days[date][slot]) continue;
    const weekend = day >= 5;
    const prev = slot === 'middag' && day ? days[dates[day - 1]].middag?.recipe : null; // niet 2 dagen na elkaar dezelfde middag
    const r = nextMain((x) => x.id !== prev && (slot === 'middag' || !x.lunch) && (weekend || (x.totalMinutes ?? x.minutes ?? 30) <= 35),
      (x) => (weekend && x.fresh ? -1 : 0) + (slot === 'middag' && x.lunch ? -3 : 0));
    days[date][slot] = { recipe: r.id, factor: factorFor(r, mt[date].main) };
  }

  const p = officeBreakfasts({ v: PLAN_VERSION, monday, prep: s.prep, created: new Date().toISOString(), seed: opts.seed ?? 0, family: true, rest: keep ? shoppingTrips(keep)[0].pantry.map((i) => i.id) : undefined, batches, days }, s, mt);
  for (const date of dates.filter(keptDay)) if (keep.days[date]?.ontbijt) p.days[date].ontbijt = keep.days[date].ontbijt;
  return p;
}

/**
 * Herstelsnack mee met een verschoven training: staat hij op een dag zonder training, dan wisselt hij van plaats met het
 * tussendoortje van de trainingsdag zonder herstelsnack. Enkel `dates` (vanaf vandaag, nog niet gegeten); niets te doen → zelfde plan.
 */
export function movePost(plan, trainingDates, dates) {
  const post = (d) => !!plan.days[d]?.snack2?.post;
  const from = dates.filter((d) => post(d) && !trainingDates.includes(d)), to = dates.filter((d) => plan.days[d] && !post(d) && trainingDates.includes(d));
  if (!from.length || !to.length) return plan;
  const p = structuredClone(plan);
  to.slice(0, from.length).forEach((d, i) => {
    const a = p.days[from[i]], b = p.days[d], old = b.snack2;
    b.snack2 = a.snack2;
    if (old) a.snack2 = old; else delete a.snack2;
  });
  return p;
}

/** Hoort een maaltijd bij het eerste deel (ma–wo + meal prep zondag = eerste boodschappen) of bij do–zo + meal prep woensdag? */
export function firstPart(plan, date, e) {
  const batch = e?.batch && plan.batches.find((b) => b.id === e.batch);
  return batch ? batch.when !== 'woensdag' : date <= addDays(plan.monday, 2);
}

/** Zondagavond bij familie (eenmalig voor bestaande plannen, de rest blijft); een meal-prepportie blijft staan. */
export function familyDinner(plan, settings) {
  const p = structuredClone(plan);
  p.family = true;
  const e = p.days[addDays(p.monday, 6)]?.avond;
  if ({ ...DEFAULT_FOOD_SETTINGS, ...settings }.familyDinner && e && !e.batch && !e.office) p.days[addDays(p.monday, 6)].avond = { family: true };
  return p;
}

/** Alle recept-id's uit een plan (om volgende week minder te herhalen). */
export const recipeIds = (plan) => [...new Set(Object.values(plan.days).flatMap((d) => Object.values(d).map((e) => e.recipe)).filter(Boolean))];

/** Alle hoofdgerecht-id's uit een plan (om volgende week te vermijden). */
function mainRecipeIds(plan) {
  const ids = new Set();
  for (const day of Object.values(plan.days)) {
    for (const slot of ['middag', 'avond']) if (day[slot]?.recipe) ids.add(day[slot].recipe);
  }
  return [...ids];
}

/**
 * Ontbijt op kantoordagen: 3 boterhammen om mee te nemen (recepten met `lunchbox`, afwisselend).
 * Kcal: het ontbijtdoel van die dag (`targets`), anders ongeveer evenveel als het ontbijt dat er stond. Gebeurt één keer per plan (plan.lunchbox), daarna mag je wisselen.
 */
export function officeBreakfasts(plan, settings, targets = {}) {
  const s = { ...DEFAULT_FOOD_SETTINGS, ...settings };
  const p = structuredClone(plan);
  p.lunchbox = true;
  const boxes = available(s, p.monday).filter((r) => r.lunchbox);
  if (!boxes.length) return p;
  let n = 0;
  for (const [date, day] of Object.entries(p.days).sort()) {
    const e = day.ontbijt;
    if (!s.officeDays.includes(dayIndex(date)) || !e?.recipe) continue;
    const r = boxes[n++ % boxes.length];
    const tg = targets[date], kcalOf = (x) => recipeMacros(recipeById(x.recipe), x.factor).kcal;
    // doel van de dag: ook wat het (meal-prep)avondmaal te weinig of te veel heeft, vangt het ontbijt op
    const kcal = tg ? tg.breakfast + ['middag', 'avond'].reduce((s, k) => s + (day[k]?.recipe ? tg.main - kcalOf(day[k]) : 0), 0) : kcalOf(e);
    if (e.recipe !== r.id) day.ontbijt = { recipe: r.id, factor: factorFor(r, kcal) };
  }
  return p;
}

/**
 * Wisselt een maaltijd voor een ander recept van hetzelfde soort. Bij meal prep wisselt de hele batch.
 * Met `nextId` wordt dat recept gekozen i.p.v. een willekeurig. Geeft een nieuw plan terug (het origineel blijft ongewijzigd).
 */
export function swapMeal(plan, date, slot, settings, t, nextId) {
  const p = structuredClone(plan);
  const entry = p.days[date]?.[slot];
  if (!entry || outside(entry)) return p;
  const current = recipeById(entry.recipe);
  const s = { ...DEFAULT_FOOD_SETTINGS, ...settings };
  const inPlan = new Set(mainRecipeIds(p));
  const random = rng(`${date}${slot}${Date.now()}`);
  const pool = shuffle(available(s, date), random).filter((r) => r.type === current.type && r.id !== current.id && !r.postWorkout && (slot === 'middag' || !r.lunch));
  const office = s.officeDays.includes(dayIndex(date));
  let next = nextId && recipeById(nextId);
  if (next) { /* zelf gekozen */
  } else if (entry.batch) {
    next = pick(pool, (r) => r.mealprep && !inPlan.has(r.id), (r) => r.mealprep);
  } else if (current.type === 'hoofd') {
    next = pick(pool, (r) => !inPlan.has(r.id) && !!r.lunch === !!current.lunch, (r) => !inPlan.has(r.id));
  } else if (current.type === 'snack') {
    next = pick(pool, (r) => !!r.protein === !!current.protein && (!office || r.office), () => true);
  } else {
    next = pick(pool, (r) => (office ? r.lunchbox : !r.lunchbox), () => true);
  }
  if (!next) return p;
  const factor = current.type === 'snack' ? 1
    : factorFor(next, recipeMacros(current, entry.factor).kcal);
  if (entry.batch) {
    const batch = p.batches.find((b) => b.id === entry.batch);
    batch.recipe = next.id;
    batch.factor = factor;
    for (const sl of batch.slots) p.days[sl.date][sl.slot] = { recipe: next.id, factor, batch: batch.id };
  } else {
    p.days[date][slot] = { recipe: next.id, factor, ...(entry.post ? { post: true } : {}) };
  }
  return p;
}

/**
 * Maakt een hoofdmaaltijd vrij (pizza, restaurant, ...) of zet ze terug in het menu. Een vrijgemaakte meal-prepportie
 * verdwijnt uit de batch (één portie minder koken) en komt terug als je de maaltijd weer in het menu zet.
 * Geeft een nieuw plan terug.
 */
export function setFree(plan, date, slot, free, settings) {
  const p = structuredClone(plan);
  const e = p.days[date]?.[slot];
  if (!e || e.office || e.family || !!e.free === free || !['middag', 'avond'].includes(slot)) return p;
  if (free) {
    const b = p.batches.find((x) => x.id === e.batch);
    if (b) b.slots = b.slots.filter((sl) => sl.date !== date || sl.slot !== slot);
    p.batches = p.batches.filter((x) => x.slots.length);
    p.days[date][slot] = { free: true, was: e };
    return p;
  }
  const b = p.batches.find((x) => x.id === e.was?.batch && x.recipe === e.was.recipe);
  if (b) b.slots.push({ date, slot });
  if (e.was?.recipe && recipeById(e.was.recipe)) {
    p.days[date][slot] = b ? e.was : { recipe: e.was.recipe, factor: e.was.factor };
    return p;
  }
  // was standaard vrij: kies een vers gerecht dat nog niet in het plan zit, even groot als de andere hoofdmaaltijden
  const s = { ...DEFAULT_FOOD_SETTINGS, ...settings };
  const inPlan = new Set(mainRecipeIds(p));
  const pool = shuffle(available(s, date), rng(`${date}${slot}${Date.now()}`)).filter((r) => r.type === 'hoofd');
  const weekend = dayIndex(date) >= 5;
  const r = pick(pool, (x) => !inPlan.has(x.id) && (weekend ? x.fresh : (x.totalMinutes ?? x.minutes) <= 35), (x) => !inPlan.has(x.id));
  const mains = Object.values(p.days).flatMap((d) => [d.middag, d.avond]).filter((x) => x?.recipe);
  const kcal = mains.length ? mains.reduce((sum, x) => sum + recipeMacros(recipeById(x.recipe), x.factor).kcal, 0) / mains.length : 600;
  p.days[date][slot] = { recipe: r.id, factor: factorFor(r, kcal) };
  return p;
}

/** Aantal vrije maaltijden in een plan. */
export const freeCount = (plan) => Object.values(plan.days).reduce((n, d) => n + ['middag', 'avond'].filter((sl) => d[sl]?.free).length, 0);

// ---------------------------------------------------------------------------
// Dagtotalen
// ---------------------------------------------------------------------------

/** Schatting van een kantoorlunch (gekozen optie of een gemiddelde). */
function officeMacros(plan, optionId) {
  const opt = officeOption(optionId);
  if (opt && opt.k != null) return { kcal: opt.k, p: opt.p, c: 0, f: 0, estimate: true };
  const b = plan.batches[0];
  if (b) return { ...recipeMacros(recipeById(b.recipe), b.factor), estimate: true };
  return { kcal: OFFICE_KCAL, p: 30, c: 0, f: 0, estimate: true };
}

export function entryMacros(plan, entry, dayLog) {
  if (!entry) return emptyMacros();
  if (entry.office) return officeMacros(plan, dayLog?.office);
  if (entry.free) return { kcal: FREE_KCAL, p: 40, c: 100, f: 45, estimate: true };
  if (entry.family) { const o = familyOption(dayLog?.family); return { kcal: o.k, p: o.p, c: o.c, f: o.f, estimate: true }; }
  return recipeMacros(recipeById(entry.recipe), entry.factor);
}

/** { planned, eaten } voor één dag; extra's uit het logboek tellen mee bij gegeten. */
export function dayTotals(plan, date, dayLog = {}) {
  const planned = emptyMacros();
  const eaten = emptyMacros();
  const day = plan.days[date] || {};
  for (const slot of SLOTS) {
    const m = entryMacros(plan, day[slot], dayLog);
    for (const k of ['kcal', 'p', 'c', 'f']) planned[k] += m[k];
    // vrije maaltijd: wat je via 'Iets anders gegeten' bij die maaltijd invulde telt i.p.v. de schatting
    const logged = day[slot]?.free && (dayLog.extras || []).some((x) => x.slot === slot);
    // afgevinkt met een eigen hoeveelheid (bv. 2 van de 3 wraps): { name, kcal, p, c, f } i.p.v. true
    const got = dayLog.eaten?.[slot];
    if (got && !logged) for (const k of ['kcal', 'p', 'c', 'f']) eaten[k] += got === true ? m[k] : got[k] || 0;
  }
  for (const x of dayLog.extras || []) {
    eaten.kcal += Number(x.kcal) || 0;
    for (const k of ['p', 'c', 'f']) eaten[k] += Number(x[k]) || 0;
  }
  return { planned: roundMacros(planned), eaten: roundMacros(eaten) };
}

// ---------------------------------------------------------------------------
// Boodschappenlijst
// ---------------------------------------------------------------------------

const addRecipe = (totals, r, factor, portions = 1) => {
  for (const ing of scaledIngredients(r, factor, portions)) totals.set(ing.id, (totals.get(ing.id) || 0) + ing.amount);
};
const addEntry = (totals, e) => { if (e && !outside(e)) addRecipe(totals, recipeById(e.recipe), e.factor); };

/** totalen { id → hoeveelheid } → { groups: [{ cat, label, items: [{ id, qty, name, amount, tip }] }], pantry: [...] } */
function formatList(totals) {
  const groups = [];
  const pantry = [];
  for (const [cat, label] of CATEGORIES) {
    const items = [];
    for (const [id, amount] of totals) {
      const food = FOODS[id];
      if (food.cat !== cat) continue;
      const rounded = food.unit === 'stuk' ? Math.ceil(amount - 1e-9)
        : amount >= 100 ? Math.ceil(amount / 50) * 50 : Math.ceil(amount / 10) * 10;
      const item = { id, amount: rounded, ...displayAmount(id, rounded), tip: food.tip };
      if (food.free && food.buy) item.qty = food.buy;
      (food.pantry ? pantry : items).push(item);
    }
    items.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
    if (items.length) groups.push({ cat, label, items });
  }
  pantry.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  return { groups, pantry };
}

/** Boodschappen voor de dagen `fromDate` t.e.m. `toDate` (standaard de hele week). */
export function shoppingList(plan, fromDate = plan.monday, toDate = addDays(plan.monday, 6)) {
  const totals = new Map();
  for (const [date, day] of Object.entries(plan.days)) {
    if (date >= fromDate && date <= toDate) for (const slot of SLOTS) addEntry(totals, day[slot]);
  }
  return formatList(totals);
}

/** Vers (vlees, vis, groenten, brood): niet op zaterdag kopen voor vrijdag. De rest mag in één keer. */
const LONG_FRESH = ['aardappel', 'krieltjes', 'wortel', 'citroen', 'appel'];
const isFresh = (id) => id === 'brood' || (['vlees', 'groenten'].includes(FOODS[id].cat) && !LONG_FRESH.includes(id));

/**
 * Boodschappen in twee keer: [weekend (ma–wo + meal prep zondag), di/wo (do–zo + meal prep woensdag)].
 * Houdbare producten en de voorraadkast koop je in één keer als de verpakking van de eerste keer volstaat;
 * wat overblijft van een verpakking telt mee voor de tweede keer. Na "enkel do–zo vernieuwen" komt enkel voorraad die niet al gekocht was (plan.rest) op de tweede lijst.
 */
export function shoppingTrips(plan) {
  const trips = [new Map(), new Map()];
  for (const [date, day] of Object.entries(plan.days)) {
    for (const slot of SLOTS) {
      const e = day[slot];
      addEntry(trips[firstPart(plan, date, e) ? 0 : 1], e);
    }
  }
  const [t1, t2] = trips;
  for (const [id, a2] of t2) {
    const food = FOODS[id];
    const a1 = t1.get(id) || 0;
    if (food.pantry && (!plan.rest || a1 || plan.rest.includes(id))) { t1.set(id, a1 + a2); t2.delete(id); continue; }
    const pack = PRICES[id]?.[0];
    if (!a1 || !pack || isFresh(id)) continue;
    const left = Math.ceil(a1 / pack - 1e-9) * pack - a1;
    if (left >= a2 - 1e-9) { t1.set(id, a1 + a2); t2.delete(id); } else t2.set(id, a2 - left);
  }
  return trips.map(formatList);
}

/** Hardgekookte eieren (recepten met `boiledEggs`) in het weekplan, per dagindex (ma = 0). */
function boiledEggs(plan, from, to) {
  let n = 0;
  Object.keys(plan.days).sort().slice(from, to + 1).forEach((date) => {
    for (const slot of SLOTS) {
      const e = plan.days[date][slot];
      const r = e?.recipe && !e.free && recipeById(e.recipe);
      if (r?.boiledEggs) n += scaledIngredients(r, e.factor, 1).find((i) => i.id === 'ei')?.perPortion || 0;
    }
  });
  return n;
}

/**
 * Wat moet je bij een meal-prepbeurt koken: [{ when, minutes, eggs, items: [{ batch, recipe, portions, macros }] }].
 * Eieren voor ontbijt/snacks worden mee gekookt: zondag voor ma–wo, woensdag voor do–zo.
 */
export function prepSessions(plan) {
  const ranges = { 'zo-wo': [['zondag', 0, 2], ['woensdag', 3, 6]], zo: [['zondag', 0, 6]] }[plan.prep] || [];
  return ranges.map(([when, from, to]) => {
    const items = plan.batches.filter((b) => b.when === when).map((b) => {
      const recipe = recipeById(b.recipe);
      return { batch: b, recipe, portions: b.slots.length, macros: recipeMacros(recipe, b.factor) };
    });
    return { when, items, eggs: boiledEggs(plan, from, to), minutes: prepMinutes(items.map((i) => i.recipe)) };
  }).filter((s) => s.items.length || s.eggs);
}

/** Volgorde van de fases: oven/airfryer, water (pasta, rijst, aardappelen), snijden, bakken, pan, afwerken. */
const PHASES = 'OWSBPA';
const SHARED_HINT = { vlees: 'Snijd en bak alles in één keer, verdeel daarna.', droog: 'Kook alles in één pot, verdeel daarna.' };

/**
 * Eén werkwijze voor een meal-prepbeurt: de stappen van alle gerechten samengevoegd. Wat lang duurt (oven, water)
 * eerst; binnen een recept blijft de volgorde. Ingrediënten die in meer gerechten zitten: in één keer.
 * → { shared: [{ name, parts, hint }], steps: [{ recipe, text }] }
 */
export function prepPlan(session) {
  const items = [...session.items].sort((a, b) => (b.recipe.totalMinutes ?? b.recipe.minutes) - (a.recipe.totalMinutes ?? a.recipe.minutes));
  const uses = new Map();
  for (const it of items) {
    for (const ing of scaledIngredients(it.recipe, it.batch.factor, it.portions)) {
      if (ing.food.pantry || ing.food.free) continue;
      uses.set(ing.id, [...(uses.get(ing.id) || []), displayAmount(ing.id, ing.amount).qty]);
    }
  }
  const shared = [...uses].filter(([, parts]) => parts.length > 1).map(([id, parts]) => ({
    name: FOODS[id].n, parts, hint: SHARED_HINT[FOODS[id].cat] || 'Snijd alles in één keer, verdeel daarna.' }));
  const queues = items.map((it) => it.recipe.steps.map((text, i) => ({ recipe: it.recipe.name, text, phase: it.recipe.phases?.[i] || 'P' })));
  if (session.eggs) queues.push([{ recipe: 'Eieren', text: `Kook ${session.eggs} ${session.eggs === 1 ? 'ei' : 'eieren'} 8 minuten, laat schrikken onder koud water en bewaar in de koelkast.`, phase: 'W' }]);
  const steps = [];
  for (;;) {
    const open = queues.filter((q) => q.length);
    if (!open.length) break;
    const next = open.reduce((best, q) => (PHASES.indexOf(q[0].phase) < PHASES.indexOf(best[0].phase) ? q : best));
    const { recipe, text } = next.shift();
    steps.push({ recipe, text });
  }
  steps.push({ recipe: 'Opbergen', text: 'Laat alles afkoelen, verdeel over de doosjes en zet ze in de koelkast.' });
  return { shared, steps };
}

/** Zelfde menu, porties van ontbijt en hoofdmaaltijden × `ratio` (nieuw dagdoel / oud). Meal prep: hele batch mee. */
export function rescale(plan, ratio) {
  const p = structuredClone(plan);
  const scaled = (e) => { const r = recipeById(e.recipe); return factorFor(r, recipeMacros(r, e.factor).kcal * ratio); };
  for (const b of p.batches) b.factor = scaled(b);
  for (const day of Object.values(p.days)) {
    for (const e of Object.values(day)) {
      if (!e.recipe || recipeById(e.recipe)?.type === 'snack') continue;
      e.factor = e.batch ? p.batches.find((b) => b.id === e.batch)?.factor ?? scaled(e) : scaled(e);
    }
  }
  return p;
}
