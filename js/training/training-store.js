// Koppeling tussen de trainingslogica en de opslag.
//
// state.training = {
//   sport: null of ACTIVITIES-code (enkel eigen sport, geen thuistraining: trainingsdagen = die sport, zie asSport),
//   startOn: ISO-datum waarop je begint (bv. na Nieuwjaar), daarvoor geen trainingsdagen; leeg = vandaag,
//   level: 'BEGINNER' | 'INTERMEDIATE', equipment: [...] (ook extra elastieken BAND_MEDIUM, ...), days: [0, 2, 4], cardio: [5] (cardiodagen),
//   plan: { start, firstWeek (1, of 5 = volgende cyclus), cycle, created, days: [{ date, week, phase, type, workout, finisher }] },
//   levels: { CHAIN: { code, band?, steps? } }, kept: { CHAIN: niveau } (bewaard toen materiaal wegviel, terug als het terugkomt),
//   replace: { code: andere code } (oefeningen die je altijd vervangt), gear: 3 = materiaal en cardio bijgewerkt (zie ensureTraining)
//   sessions: { datum: { workout, title, status, short?, started, ended, durationMin, rpe, notes, sets: [...], skipped?: [...], kcal? (cardio) } },
//   activities: [{ id, date, type, intensity, minutes, kcal, replaces }],
//   complaints: [{ id, kind, area?, date, until }] (spierpijn, verrekt, ziek; zie complaints.js)
// }
import * as store from '../store.js';
import { initialLevels, byCode, hasEquipment } from './catalog.js';
import {
  createPlan, replanFrom, keepSwaps, keepMoves, continueFrom, asSport, swapUpperLower, planEnd, LAYOUT, resolve, SWAP, plannedMainSets, doneMainSets, cardioBurn, evaluate, applySuggestion, workoutName, activityKcal,
} from './library.js';
import { today, addDays, mondayOf, holiday } from '../dates.js';
import { activeComplaints, adviceFor, lighter, newComplaint, REST_REASONS, EXCUSED } from './complaints.js';

const CARDIO_GEAR = ['CROSSTRAINER', 'TREADMILL', 'TRAMPOLINE'];
const HOME_GEAR = ['MINI_BAND', 'BACKPACK', 'BOTTLES'];

export const DEFAULT_TRAINING = {
  level: 'BEGINNER',
  equipment: ['BAND', 'DOOR_ANCHOR', 'PUNCHING_BAG', 'BENCH', ...HOME_GEAR, ...CARDIO_GEAR],
  days: [0, 2, 4],
  cardio: [5], // zaterdag (geldt enkel bij thuistraining)
  sport: 'SWIM', // enkel eigen sport (zwemmen), geen thuistraining
  gear: 3,
};

/** Plan met je eigen sport i.p.v. thuistraining (vanaf vandaag), als die gekozen is. */
const sportPlan = (t, plan) => asSport(plan, t.sport, today());
/** Eerste mogelijke trainingsdag: vandaag, of later als je pas later begint (startOn). */
const firstDay = (t) => (t.startOn > today() ? t.startOn : today());

/** Nieuw plan met de voorbije dagen van het vorige erbij (kalender, reeks), ook vandaag als die training al gedaan is. */
function withPast(t, plan) {
  const past = (t.plan?.days || []).filter((d) => d.date < today()
    || (d.date === today() && (t.sessions?.[d.date] || t.activities?.some((a) => a.replaces === d.date))));
  const dates = new Set(past.map((d) => d.date));
  return { ...plan, days: [...past, ...plan.days.filter((d) => !dates.has(d.date))] };
}

const DAYS_FOR_COUNT = { 1: [2], 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };

export function training() {
  return store.get().training || null;
}

/**
 * Eenmalige aanpassingen van bestaande gegevens: gear 2 = rugzak, flessen en lusbanden (13/12/2026);
 * gear 3 = elastieken die je al gebruikt als materiaal, cardio di/do/za (oude standaard) → enkel zaterdag (17/12/2026).
 */
function migrate(tr) {
  if (!tr.gear) tr.equipment = [...new Set([...tr.equipment, ...HOME_GEAR])];
  if ((tr.gear || 0) < 3) {
    const bands = Object.values(tr.levels || {}).map((l) => l.band).filter((b) => b && b !== 'LIGHT');
    tr.equipment = [...new Set([...tr.equipment, ...bands.map((b) => `BAND_${b}`)])];
    if (`${tr.cardio}` === '1,3,5') tr.cardio = DEFAULT_TRAINING.cardio;
    tr.gear = 3;
  }
}

/**
 * Zorgt dat er een trainingsplan is (ook voor wie al een profiel had van vóór het trainingsgedeelte).
 * Plan voorbij (13 weken) → volgende cyclus, meteen in Opbouw (week 5); je niveaus blijven. Zie `newCycle`.
 */
export function ensureTraining() {
  const s = store.get();
  if (!s.profile) return null;
  const t = s.training;
  const todayIso = today();
  if (t?.plan && planEnd(t.plan) >= todayIso) {
    if ((t.gear || 0) < 3) store.update((st) => migrate(st.training));
    if (t.plan.layout !== LAYOUT) {
      store.update((st) => {
        const tr = st.training;
        if (!tr.cardio) { tr.cardio = DEFAULT_TRAINING.cardio; tr.equipment = [...new Set([...tr.equipment, ...CARDIO_GEAR])]; } // van vóór de cardio
        tr.plan = sportPlan(tr, continueFrom(keepMoves(replanFrom(tr.plan, todayIso, tr.days, tr.cardio), tr.plan, todayIso), tr.sessions, todayIso, tr.days.length));
      });
    }
    return store.get().training;
  }
  store.update((st) => {
    const base = st.training || {
      ...DEFAULT_TRAINING,
      days: DAYS_FOR_COUNT[st.profile.trainingDays] || DEFAULT_TRAINING.days,
      sessions: {}, activities: [],
    };
    migrate(base);
    base.levels = initialLevels(base.level, base.equipment, base.levels || {});
    base.cardio ??= DEFAULT_TRAINING.cardio;
    const cycle = base.plan ? (base.plan.cycle || 1) + 1 : 1;
    base.plan = withPast(base, sportPlan(base, { ...createPlan(firstDay(base), base.days, base.cardio, cycle > 1 ? 5 : 1), cycle }));
    st.training = base;
  });
  return store.get().training;
}

/** Eerste 2 weken van een volgende cyclus: { cycle } om de kaart "Nieuwe cyclus" te tonen, anders null. */
export function newCycle(date = today()) {
  const p = training()?.plan;
  return p?.cycle > 1 && p.firstWeek > 1 && date < addDays(p.start, 14) ? { cycle: p.cycle } : null;
}

/** Instellingen wijzigen (dagen, niveau, materiaal, eigen sport). Dagen of sport gewijzigd → vanaf vandaag opnieuw plannen. */
export function updateTrainingSettings({ days, level, equipment, cardio, sport }) {
  store.update((st) => {
    const t = st.training;
    const daysChanged = days && JSON.stringify([...days].sort()) !== JSON.stringify([...t.days].sort());
    if (days) {
      if (!days.length || days.length > 6) throw new Error('Kies 1 tot 6 trainingsdagen.');
      t.days = [...days].sort((a, b) => a - b);
      st.profile.trainingDays = t.days.length;
    }
    if (level) t.level = level;
    if (equipment) t.equipment = equipment;
    // materiaal weg → niveau bewaren (kept), materiaal terug → dat niveau terug (bv. elastiek even kwijt)
    const before = t.levels, want = { ...before };
    for (const [c, l] of Object.entries(t.kept || {})) if (hasEquipment(byCode(l.code), t.equipment)) want[c] = l;
    t.levels = initialLevels(t.level, t.equipment, level ? {} : want);
    t.kept = level ? {} : Object.fromEntries(Object.entries({ ...before, ...t.kept })
      .filter(([c, l]) => JSON.stringify(t.levels[c]) !== JSON.stringify(l)));
    if (cardio) t.cardio = [...cardio].sort((a, b) => a - b);
    const sportChanged = sport !== undefined && sport !== (t.sport || null);
    if (sportChanged) t.sport = sport;
    if (daysChanged || cardio || sportChanged) {
      const plan = replanFrom(t.plan, firstDay(t), t.days, t.cardio);
      t.plan = sportPlan(t, daysChanged || sportChanged ? plan : keepSwaps(keepMoves(plan, t.plan, today()), t.plan, today()));
    }
  });
}

/** Nieuw schema van 13 weken vanaf nu (of vanaf `startOn`, bv. na Nieuwjaar), vanaf Basis (geschiedenis blijft bewaard). */
export function restartPlan(startOn) {
  store.update((st) => {
    const t = st.training;
    if (startOn !== undefined) t.startOn = startOn;
    t.plan = withPast(t, sportPlan(t, { ...createPlan(firstDay(t), t.days, t.cardio), cycle: t.plan?.cycle || 1 }));
  });
}

export function dayOn(date) {
  return training()?.plan.days.find((d) => d.date === date) || null;
}

export function weekDays(monday) {
  const end = addDays(monday, 6);
  return (training()?.plan.days || []).filter((d) => d.date >= monday && d.date <= end);
}

export function trainingDatesBetween(from, to) {
  return (training()?.plan.days || []).filter((d) => d.date >= from && d.date <= to && d.type !== 'CARDIO').map((d) => d.date);
}

/** Boven-/onderdagen wisselen af tussen A en B (andere oefeningen), geteld over het hele schema. */
export function variantOf(plan, day) {
  if (!SWAP[day.workout]) return null;
  return plan.days.filter((d) => d.workout === day.workout && d.date < day.date).length % 2 ? 'B' : 'A';
}

export function resolveDay(day) {
  const t = training();
  return resolve({ ...day, variant: variantOf(t.plan, day) }, t.levels, t.equipment, t.replace);
}

/** Oefening altijd vervangen door een andere (null = terug naar de oorspronkelijke). */
export const setReplace = (code, other) => store.update((st) => {
  const r = { ...st.training.replace };
  if (other) r[code] = other; else delete r[code];
  st.training.replace = r;
});

export function sessionOn(date) {
  return training()?.sessions?.[date] || null;
}

export function activityReplacing(date) {
  return (training()?.activities || []).find((a) => a.replaces === date) || null;
}

/**
 * 'done' | 'partial' | 'skipped' | 'substituted' | 'missed' | 'planned' | null (geen training)
 * | 'optional' (cardio gemist of overgeslagen: cardio is optioneel en telt dan niet mee)
 * | 'rested' (overgeslagen door ziekte of een klacht: telt niet als gemist)
 */
export function statusOn(date) {
  const day = dayOn(date);
  if (!day) return null;
  if (activityReplacing(date)) return day.type === 'SPORT' ? 'done' : 'substituted';
  const s = sessionOn(date);
  if (s?.status === 'SKIPPED' && REST_REASONS.includes(s.notes)) return 'rested';
  const st = s ? { COMPLETED: 'done', PARTIAL: 'partial', SKIPPED: 'skipped' }[s.status] || 'done' : date < today() ? 'missed' : 'planned';
  return day.type === 'CARDIO' && (st === 'missed' || st === 'skipped') ? 'optional' : st;
}

/** Training nog te doen (gepland, gemist, overgeslagen of optioneel)? */
export const isOpen = (status) => ['planned', 'missed', 'skipped', 'optional', 'rested'].includes(status);
/** Telt als gedaan (ook deels of vervangen door een andere sport)? */
export const isDone = (status) => status === 'done' || status === 'partial' || status === 'substituted';
/** Telt niet als gemist: cardio niet gedaan, of rust door ziekte of een klacht. */
const isExcused = (status) => EXCUSED.includes(status);
/** Telt mee in "x/y deze week": krachttrainingen (niet bij rust door een klacht), cardio enkel als je ze deed. */
export const counts = (day) => { const st = statusOn(day.date); return day.type === 'CARDIO' ? isDone(st) : st !== 'rested'; };

/**
 * Bewaart een uitgevoerde training.
 * Volledig = alle geplande hoofdsets, met het advies bij een klacht (lichter = 1 set minder, overslaan telt niet).
 * Korte versie = altijd deels. minutes = actieve tijd (zonder lange pauzes), anders einde − start.
 * @param r { date, workout, started, ended, minutes?, short?, rpe, notes, sets: [{ code, block, set, value, targetMax, band, steps, rir? }],
 *   skipped?: [{ code, block, reason, sets }] }  (reason = sleutel uit SKIP_REASONS)
 */
export function saveSession(r) {
  if (r.rpe != null && (r.rpe < 1 || r.rpe > 10)) throw new Error('Zwaarte moet tussen 1 en 10 liggen.');
  const day = dayOn(r.date);
  const w = day ? resolveDay(day) : null;
  const main = w ? doneMainSets(w, r.sets) : 0;
  const planned = w ? plannedMainSets({ items: withAdvice(w, r.date).items.filter((i) => i.advice?.effect !== 'skip') }) : 0;
  const durationMin = r.minutes || (r.started && r.ended ? Math.max(1, Math.round((new Date(r.ended) - new Date(r.started)) / 60000)) : 0);
  store.update((st) => {
    st.training.sessions[r.date] = {
      workout: r.workout, title: workoutName(r.workout), status: main >= planned && !r.short ? 'COMPLETED' : 'PARTIAL', ...(r.short ? { short: true } : {}),
      started: r.started, ended: r.ended, durationMin, rpe: r.rpe ?? null, notes: r.notes?.trim() || null, sets: r.sets,
      ...(r.skipped?.length ? { skipped: r.skipped } : {}), ...burn(day, w, r.sets),
    };
  });
  const t = training();
  return evaluate(r.date, t.sessions, t.levels, t.equipment);
}

/** Records van die training (vergeleken met de trainingen ervoor). */
export function recordsOn(date) {
  const t = training();
  if (!t.sessions[date]?.sets?.length) return [];
  const before = Object.fromEntries(Object.entries(t.sessions).filter(([d]) => d <= date));
  return evaluate(date, before, t.levels, t.equipment).records;
}

/** Training afsluiten zonder sets: afgevinkt of overgeslagen. */
function closeDay(date, status, notes) {
  const day = dayOn(date);
  const extra = status === 'COMPLETED' ? burn(day, resolveDay(day), null) : {};
  store.update((st) => { st.training.sessions[date] = { workout: day.workout, title: workoutName(day.workout), status, notes, sets: [], ...extra }; });
}
export const markDone = (date) => closeDay(date, 'COMPLETED', 'Afgevinkt zonder details');
export const skip = (date, reason) => closeDay(date, 'SKIPPED', reason || null);

export function undo(date) {
  store.update((st) => {
    delete st.training.sessions[date];
    st.training.activities = st.training.activities.map((a) => (a.replaces === date ? { ...a, replaces: null } : a));
  });
}

/** Vrije dagen in dezelfde week (vandaag of later, geen feestdag) om een training naartoe te verplaatsen. */
export function freeDaysToMove(date) {
  const monday = mondayOf(date);
  const taken = new Set(weekDays(monday).map((d) => d.date));
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i);
    if (d >= today() && !taken.has(d) && !holiday(d)) out.push(d);
  }
  return out;
}

export function moveDay(date, target) {
  if (!freeDaysToMove(date).includes(target)) {
    throw new Error('Je kan een training enkel verplaatsen naar een vrije dag van dezelfde week, vandaag of later.');
  }
  store.update((st) => {
    const d = st.training.plan.days.find((x) => x.date === date);
    d.from ??= date;
    d.date = target;
    if (d.from === target) delete d.from; // terug op de oorspronkelijke dag
    st.training.plan.days.sort((a, b) => (a.date < b.date ? -1 : 1));
  });
}

/** Boven- en onderlichaam wisselen (vandaag of later, nog niet gedaan); de trainingen erna schuiven mee. */
export function swapDay(date) {
  if (date < today() || !isOpen(statusOn(date))) throw new Error('Enkel een geplande training van vandaag of later kan je wisselen.');
  store.update((st) => { st.training.plan = swapUpperLower(st.training.plan, date, st.training.days.length); });
}

export function applyProgress(suggestion) {
  store.update((st) => { st.training.levels = applySuggestion(st.training.levels, suggestion); });
}

export function setLevel(code) {
  const ex = byCode(code);
  const t = training();
  if (!ex.chain) throw new Error(`${ex.name} hoort niet bij een progressieketen.`);
  if (!hasEquipment(ex, t.equipment)) throw new Error(`Je hebt niet het nodige materiaal voor ${ex.name}.`);
  store.update((st) => {
    const cur = st.training.levels[ex.chain] || {};
    st.training.levels[ex.chain] = ex.band ? { code, band: cur.band || 'LIGHT', steps: cur.steps ?? 1 } : { code };
  });
}

export function setBand(chain, band, steps) {
  if (steps < 0 || steps > 10) throw new Error('Aantal stappen van de deur moet tussen 0 en 10 liggen.');
  store.update((st) => { st.training.levels[chain] = { ...st.training.levels[chain], band, steps }; });
}

/** Andere sport. Op een geplande trainingsdag (nog niet gedaan) vervangt ze de training. */
export function addActivity({ date, type, intensity, minutes, replace = true }) {
  const min = Number(minutes);
  if (!(min > 0 && min <= 600)) throw new Error('Geef een duur tussen 1 en 600 minuten in.');
  const weight = store.get().profile.weight;
  const kcal = activityKcal(type, intensity, min, weight);
  const replaces = replace && isOpen(statusOn(date)) ? date : null;
  store.update((st) => {
    if (replaces) delete st.training.sessions[date];
    st.training.activities.push({ id: Date.now(), date, type, intensity, minutes: min, kcal, replaces });
  });
  return { kcal, replaced: !!replaces };
}

export function activitiesOn(date) {
  return (training()?.activities || []).filter((a) => a.date === date);
}

export function removeActivity(id) {
  store.update((st) => { st.training.activities = st.training.activities.filter((a) => a.id !== id); });
}

/** Reeks: aantal opeenvolgende geplande trainingen (tot vandaag) die gedaan of vervangen zijn. */
export function streak() {
  const t = training();
  if (!t) return 0;
  const past = t.plan.days.filter((d) => d.date <= today()).reverse();
  let n = 0;
  for (const d of past) {
    const s = statusOn(d.date);
    if (isDone(s)) n++;
    else if (s === 'planned' || isExcused(s)) continue; // vandaag nog niet gedaan, cardio niet gedaan of rust door klacht
    else break;
  }
  return n;
}

/** Verbranding van een cardiodag ({ kcal } om in de sessie te bewaren); sets = null → volledig gedaan. */
const burn = (day, w, sets) => (day?.type === 'CARDIO' ? { kcal: cardioBurn(w, sets, store.get().profile.weight).kcal } : {});

/** Extra beweging voor je eetbudget: andere sporten + cardiotrainingen. */
export function movementOn(date) {
  const kcal = sessionOn(date)?.kcal;
  return [...activitiesOn(date), ...(kcal ? [{ kcal, replaces: null }] : [])];
}

// ---------------------------------------------------------------- klachten
/** Klachten die op `date` gelden. */
export function complaintsOn(date = today()) {
  return activeComplaints(store.get().training?.complaints, date);
}

/** Klacht aanduiden (zelfde soort + plek vervangt de vorige). */
export function addComplaint(kind, area = null, date = today()) {
  const c = newComplaint(kind, area, date);
  store.update((st) => { st.training.complaints = [...(st.training.complaints || []).filter((x) => x.id !== c.id && x.until >= date), c]; });
}

/** "Weer goed": de klacht geldt niet meer vanaf vandaag. */
export const endComplaint = (id) => store.update((st) => {
  st.training.complaints = (st.training.complaints || []).filter((x) => x.id !== id);
});

/** Training met advies per oefening (item.advice); lichter = 1 set minder (enkel oefeningen met sets). */
export function withAdvice(w, date) {
  const cs = complaintsOn(date);
  if (!cs.length) return w;
  return { ...w, items: w.items.map((it) => {
    const advice = adviceFor(it.exercise, cs);
    if (!advice) return it;
    const light = advice.effect === 'light' && it.work == null && it.sets > 1;
    return { ...(light ? lighter(it) : it), advice };
  }) };
}
