// Koppeling tussen de planner (pure logica) en de opslag.
import * as store from '../store.js';
import { targets } from './calc.js';
import { cookDays, rescale, generateWeek, recipeIds, swapMeal, setFree, recipeById, officeBreakfasts, familyDinner, firstPart, DEFAULT_FOOD_SETTINGS, PLAN_VERSION, dayTotals } from './planner.js';
import { addDays, mondayOf, today } from '../dates.js';
import { trainingDatesBetween, movementOn } from '../training/training-store.js';
import { freeWeek, freeTotals, freeDay, eatenItem } from './free.js';

function trainingDates(monday) {
  return trainingDatesBetween(monday, addDays(monday, 6));
}

export function foodSettings() {
  return { ...DEFAULT_FOOD_SETTINGS, ...store.get().food };
}

export function currentTargets() {
  const p = store.get().profile;
  return p ? targets(p, today()) : null;
}

function planFor(monday) {
  return store.get().plans[monday] || null;
}

/** Recepten van de twee vorige weken (komen minder snel terug). */
const recent = (monday) => [-7, -14].flatMap((d) => { const p = planFor(addDays(monday, d)); return p ? recipeIds(p) : []; });

/** Verwijst het plan enkel naar recepten die nog bestaan? */
const valid = (plan) => Object.values(plan.days).every((d) => Object.values(d).every((e) => e.office || e.free || e.family || recipeById(e.recipe)));

/**
 * Geeft het plan van die week; maakt het aan als het nog niet bestaat. Plannen van volgende weken van een oudere
 * plannerversie (en plannen met verwijderde recepten) worden opnieuw gemaakt; de lopende week blijft zoals ze is.
 * Voorbije week zonder plan → null.
 */
export function ensurePlan(monday) {
  const existing = planFor(monday);
  const now = mondayOf(today());
  if (existing && valid(existing) && (monday < now || (monday === now && existing.v !== PLAN_VERSION))) return existing;
  if (existing && valid(existing) && existing.v === PLAN_VERSION) {
    if (existing.lunchbox && existing.family) return existing;
    // eenmalige aanpassingen, de rest blijft: boterhammen op kantoordagen, zondagavond bij familie
    let plan = existing.lunchbox ? existing : officeBreakfasts(existing, foodSettings());
    if (!plan.family) plan = familyDinner(plan, foodSettings());
    store.update((s) => { s.plans[monday] = plan; });
    return plan;
  }
  if (!existing && monday < now) return null; // voorbije week zonder menu: niets achteraf aanmaken
  const t = currentTargets();
  if (!t) return null;
  const avoid = recent(monday);
  const plan = generateWeek(monday, foodSettings(), t, { avoid, trainingDates: trainingDates(monday) });
  store.update((s) => {
    s.plans[monday] = plan;
    if (existing) delete s.shopping[monday];
  });
  return plan;
}

/**
 * Maakt een nieuw plan voor die week (andere recepten). Met `rest`: enkel do–zo + meal prep woensdag, het eerste deel
 * (ma–wo, meal prep zondag, eerste boodschappen) blijft. Afgevinkte maaltijden blijven gelogd.
 */
export function regeneratePlan(monday, rest = false) {
  const t = currentTargets();
  const old = planFor(monday);
  backup(monday);
  const part2 = old && rest ? recipeIds({ days: Object.fromEntries(Object.entries(old.days).map(([d, day]) =>
    [d, Object.fromEntries(Object.entries(day).filter(([, e]) => !firstPart(old, d, e)))])) }) : [];
  const avoid = [...recent(monday), ...(old ? (rest ? part2 : recipeIds(old)) : [])];
  const plan = generateWeek(monday, foodSettings(), t, { seed: (old?.seed ?? 0) + 1, avoid, trainingDates: trainingDates(monday), keep: rest ? old : null });
  store.update((s) => {
    s.plans[monday] = plan;
    if (!rest) delete s.shopping[monday];
    else for (const k of Object.keys(s.shopping[monday] || {})) if (k.startsWith('2:')) delete s.shopping[monday][k];
  });
  return plan;
}

/** Bewaart het huidige plan (en de boodschappen) zodat de laatste wijziging ongedaan kan worden. */
function backup(monday) {
  store.update((s) => { s.undo = { ...s.undo, [monday]: { plan: s.plans[monday], shopping: s.shopping[monday] } }; });
}

export const canUndo = (monday) => !!store.get().undo?.[monday]?.plan;

/** Zet het plan terug zoals het was voor de laatste wijziging (ander menu, ander gerecht). */
export function undoPlan(monday) {
  store.update((s) => {
    const u = s.undo[monday];
    s.plans[monday] = u.plan;
    if (u.shopping) s.shopping[monday] = u.shopping; else delete s.shopping[monday];
    delete s.undo[monday];
  });
}

/** Maaltijd vrij maken of terug in het menu zetten. */
export function toggleFree(monday, date, slot, free) {
  store.update((s) => { s.plans[monday] = setFree(planFor(monday), date, slot, free, foodSettings()); });
}

export function swap(monday, date, slot, recipeId) {
  const plan = planFor(monday);
  backup(monday);
  const next = swapMeal(plan, date, slot, foodSettings(), currentTargets(), recipeId);
  store.update((s) => { s.plans[monday] = next; });
  return next;
}

export function dayLog(date) {
  return store.get().log[date] || {};
}

function withLog(date, fn) {
  store.update((s) => {
    const l = s.log[date] || {};
    fn(l);
    s.log[date] = l;
  });
}

export function toggleEaten(date, slot) {
  withLog(date, (l) => {
    l.eaten = l.eaten || {};
    if (l.eaten[slot]) delete l.eaten[slot]; else l.eaten[slot] = true;
  });
}

/** Afvinken met een eigen hoeveelheid (bv. 2 van de 3 wraps): `item` = { name, kcal, p, c, f } telt i.p.v. de portie. */
export const eatPortion = (date, slot, item) => withLog(date, (l) => { l.eaten = { ...(l.eaten || {}), [slot]: eatenItem(item) }; });

/** Eigen kcal van één stuk (wrap volgens je verpakking), anders null; onthouden voor de volgende keer. */
export const pieceKcal = (id) => foodSettings().pieceKcal?.[id] ?? null;
export const setPieceKcal = (id, kcal) => store.update((s) => { s.food = { ...s.food, pieceKcal: { ...s.food?.pieceKcal, [id]: kcal } }; });

export function setOffice(date, optionId) {
  withLog(date, (l) => {
    l.office = optionId;
    l.eaten = { ...(l.eaten || {}), middag: true };
  });
}

/** Standaard stappendoel per dag (aan te passen bij het ingeven). */
const STEP_GOAL = 8000;
export const stepGoal = () => store.get().profile?.stepGoal || STEP_GOAL;

/** Stappen van die dag (uit de app Gezondheid overgenomen) en eventueel een nieuw dagdoel; leeg = weg. */
export function setSteps(date, steps, goal) {
  for (const v of [steps, goal]) if (v != null && !(Number.isInteger(v) && v >= 0 && v <= 100000)) throw new Error('Geef een aantal stappen tussen 0 en 100 000 in.');
  if (goal) store.update((s) => { s.profile.stepGoal = goal; });
  withLog(date, (l) => { if (steps != null) l.steps = steps; else delete l.steps; });
}

/** Iets anders gegeten; met `slot` hoort het bij een vrije maaltijd (die dan afgevinkt wordt). */
export function addExtra(date, extra, slot, food) {
  const x = eatenItem(extra);
  withLog(date, (l) => {
    l.extras = [...(l.extras || []), slot ? { ...x, slot } : x];
    if (slot) l.eaten = { ...(l.eaten || {}), [slot]: true };
  });
  remember(x, food);
}

export function removeExtra(date, index) {
  withLog(date, (l) => {
    const { slot } = l.extras?.[index] || {};
    l.extras = (l.extras || []).filter((_, i) => i !== index);
    if (slot && !l.extras.some((x) => x.slot === slot)) delete l.eaten?.[slot];
  });
}

export function toggleShopping(monday, key) {
  store.update((s) => {
    const m = s.shopping[monday] || {};
    if (m[key]) delete m[key]; else m[key] = true;
    s.shopping[monday] = m;
  });
}

/** Plannen vanaf deze week opnieuw maken (na het wijzigen van profiel of voorkeuren). */
export function replanFromThisWeek(monday) {
  store.update((s) => {
    for (const key of Object.keys(s.plans)) if (key >= monday) delete s.plans[key];
  });
  ensurePlan(monday);
}

/** Menu's vanaf `monday` blijven, enkel de porties schalen (× ratio). */
const rescalePlans = (s, monday, ratio) => { for (const k of Object.keys(s.plans || {})) if (k >= monday) s.plans[k] = rescale(s.plans[k], ratio); };

/** Na een nieuw dagdoel (profiel): menu's vanaf deze week blijven, enkel de porties schalen mee. */
export function rescaleFrom(monday, oldKcal) {
  const t = currentTargets();
  if (!oldKcal || !t || t.kcal === oldKcal) return;
  store.update((s) => rescalePlans(s, monday, t.kcal / oldKcal));
}

/** Ruimte voor snoep en frisdrank (kcal per dag): zelfde menu, de maaltijden schalen mee; afbouwen telt vanaf vandaag. */
export function setTreat(kcal) {
  const old = foodSettings().treat || 0, t = currentTargets().kcal;
  store.update((s) => {
    s.food = { ...s.food, treat: kcal, treatSince: today() };
    rescalePlans(s, mondayOf(today()), (t - kcal) / (t - old));
  });
}

/** Zondagavond bij familie: wat er gegeten werd (pannenkoeken, broodjes); vinkt de maaltijd af. */
export function setFamily(date, optionId) {
  withLog(date, (l) => {
    l.family = optionId;
    l.eaten = { ...(l.eaten || {}), avond: true };
  });
}

// ---------------------------------------------------------------- vrije modus (zelf ingeven)

export const isFree = () => foodSettings().mode === 'free';

/** Wisselen tussen weekmenu en vrije modus; het weekmenu blijft bewaard. */
export function setMode(mode) {
  store.update((s) => { s.food = { ...s.food, mode }; });
}

/** Wat je at toevoegen (`item` = { name, kcal, p, c, f }); `food` (het voedingsmiddel zelf) komt bij Recent. */
export function addFood(date, item, meal, food, from) {
  const x = { ...eatenItem(item), meal, ...(food?.ok ? { ok: true } : {}), ...(from ? { from } : {}) };
  withLog(date, (l) => { l.food = [...(l.food || []), x]; });
  remember(x, food);
}

/** Onthouden voor "Recent" bij het zoeken (beide modi). */
function remember(x, food) {
  const f = food || { name: x.name, k: x.kcal, p: x.p, c: x.c, f: x.f };
  store.update((s) => { s.myFoods = [f, ...(s.myFoods || []).filter((y) => y.name !== f.name)].slice(0, 40); });
}

/** Dag afsluiten (alles ingegeven): telt dan mee in de weekevaluatie, ook al is het vandaag. */
export const setDayDone = (date, done) => withLog(date, (l) => { if (done) l.done = true; else delete l.done; });

/** Voorstel (slot uit het weekmenu) voor die dag wegdoen in de vrije modus. */
export function skipSuggestion(date, slot) {
  withLog(date, (l) => { l.skip = [...(l.skip || []), slot]; });
}

/**
 * Ingegeven eten aanpassen (naam, kcal, eiwit; in de vrije modus ook de maaltijd). `list` = 'food' of 'extras'.
 * Koolhydraten en vet schalen mee met de kcal.
 */
export function updateEaten(date, list, index, item, meal) {
  withLog(date, (l) => {
    const old = l[list]?.[index];
    if (!old) return;
    const x = eatenItem({ ...old, ...item });
    const r = old.kcal ? x.kcal / old.kcal : 0;
    l[list][index] = { ...old, ...x, c: Math.round((old.c || 0) * r), f: Math.round((old.f || 0) * r), ...(meal ? { meal } : {}) };
  });
}

export function removeFood(date, index) {
  withLog(date, (l) => { l.food = (l.food || []).filter((_, i) => i !== index); });
}

export const recentFoods = () => store.get().myFoods || [];

/**
 * Eigen product bewaren (Profiel → Mijn producten): nieuw (`index` null, bovenaan) of aangepast (zelfde plaats).
 * `per` = kcal en eiwit per 100 g; koolhydraten en vet schalen mee met de kcal.
 */
export function saveMyFood(index, { name, kcal, p, per }) {
  const x = eatenItem({ name, kcal, p });
  store.update((s) => {
    const list = s.myFoods || [];
    const { per: _, g, u, ...old } = list[index] || {};
    const r = old.k ? x.kcal / old.k : 0;
    const f = { ...old, name: x.name, k: x.kcal, p: x.p, c: Math.round((old.c || 0) * r), f: Math.round((old.f || 0) * r),
      ...(per ? { per: 100, g: g || 100, ...(u ? { u } : {}) } : {}) };
    const rest = list.filter((y, i) => i !== index && y.name !== f.name);
    rest.splice(Math.min(index ?? 0, rest.length), 0, f);
    s.myFoods = rest;
  });
}

export const removeMyFood = (index) => store.update((s) => { s.myFoods = (s.myFoods || []).filter((_, i) => i !== index); });

export function freeWeekOf(monday) {
  return freeWeek(currentTargets(), [...Array(7)].map((_, i) => {
    const date = addDays(monday, i);
    return { date, items: dayLog(date).food || [], activities: movementOn(date) };
  }));
}

/**
 * Wat je die dag at (voor de weekevaluatie): { date, logged, kcal, p, budget, burn, treats }.
 * burn = onderhoud + extra beweging; treats enkel in de vrije modus (anders null).
 */
export function intake(date) {
  const t = currentTargets(), log = dayLog(date);
  const free = freeDay(t, log.food, movementOn(date));
  if (isFree()) return { date, done: !!log.done, ...free };
  const plan = planFor(mondayOf(date));
  const m = plan ? dayTotals(plan, date, log).eaten : freeTotals(log.extras);
  return { date, done: !!log.done, logged: !!(Object.keys(log.eaten || {}).length || log.extras?.length), kcal: m.kcal, p: m.p,
    budget: t.kcal, burn: free.burn, treats: null };
}

/** Laatste keuze pan of airfryer bij gerechten met `orAirfryer` (afvinken). */
export const usesAirfryer = () => !!foodSettings().airfryer;
export const setAirfryer = (on) => store.update((s) => { s.food = { ...s.food, airfryer: on }; });

// Kooklijst: zelf gekozen recepten → boodschappenlijst ({ ids, n: { id → dagen }, checked })
export const cookList = () => ({ ids: [], n: {}, checked: {}, ...store.get().cook });
export const cookCount = (c, r) => c.n[r.id] ?? cookDays(r);
export const setCook = (fn) => store.update((s) => { s.cook = cookList(); fn(s.cook); });

// ---- recept aanpassen: vervangen ingrediënten (gelden overal) en eigen hoeveelheden per portie (receptpagina + afvinken)
const tweak = (key, rid) => store.get().food?.[key]?.[rid] || {};
export const recipeAmounts = (rid) => tweak('amounts', rid);
const setTweak = (key, rid, fn) => store.update((s) => {
  const all = { ...s.food?.[key] }, cur = { ...all[rid] };
  fn(cur);
  if (Object.keys(cur).length) all[rid] = cur; else delete all[rid];
  s.food = { ...s.food, [key]: all };
});
/** Eigen hoeveelheid per portie (null = terug naar het recept). */
export const setAmount = (rid, id, perPortion) => setTweak('amounts', rid, (a) => { if (perPortion == null) delete a[id]; else a[id] = perPortion; });
export const resetAmounts = (rid) => setTweak('amounts', rid, (a) => { for (const k in a) delete a[k]; });
/** `orig` vervangen door `to` (null of orig = terug naar het origineel); eigen hoeveelheden van beide vervallen. */
export function setSwap(rid, orig, cur, to) {
  setTweak('amounts', rid, (a) => { delete a[cur]; delete a[to]; });
  setTweak('swaps', rid, (sw) => { if (!to || to === orig) delete sw[orig]; else sw[orig] = to; });
}
/** Recept met je eigen hoeveelheden (voor de voedingswaarden). */
export const withAmounts = (r) => { const a = recipeAmounts(r.id); return Object.keys(a).length ? { ...r, exact: a } : r; };
