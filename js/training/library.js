// Trainingsschema: 13 weken (3 fases van 4 weken + testweek), sjablonen, omzetten naar concrete oefeningen
// en dubbele progressie. Rechtstreeks overgezet van de desktopversie (PlanGenerator, WorkoutLibrary,
// PlanService.resolve, ProgressionService). Pure logica: geen DOM, geen opslag.
import { byCode, hasEquipment, availableLadder, variantFor, BANDS, BAND_LABELS } from './catalog.js';
import { addDays, dayIndex, mondayOf, holiday, weekDates } from '../dates.js';

export const WEEKS = 13;
const DELOAD_PHASE = 4;
/** Ophogen als de indeling van het schema wijzigt: bestaande plannen worden dan vanaf vandaag herberekend. */
export const LAYOUT = 6;

export const BLOCKS = {
  WARMUP: 'Opwarming', MAIN: 'Kracht', CONDITIONING: 'Conditie', FINISHER: 'Bokszak-afsluiter', COOLDOWN: 'Cooldown',
};
export const DAY_TYPES = {
  STRENGTH: 'Kracht', CONDITIONING: 'Conditie', ACTIVE_RECOVERY: 'Actief herstel', TEST: 'Testdag', CARDIO: 'Cardio', SPORT: 'Eigen sport',
};

const NAMES = {
  FULL_A: 'Full body A', FULL_B: 'Full body B', FULL_C: 'Full body C – explosief', UPPER: 'Bovenlichaam',
  LOWER: 'Onderlichaam', BAG: 'Bokszak rondes', BAG_HIIT: 'Bokszak HIIT', RECOVERY: 'Actief herstel', TEST: 'Maxtest',
  CARDIO_EASY: 'Crosstrainer rustig', CARDIO_WALK: 'Loopband op helling', CARDIO_LONG: 'Crosstrainer lang', CARDIO_INTERVAL: 'Crosstrainer intervallen',
};
export const workoutName = (code) => NAMES[code] || ACTIVITIES[code]?.label || code;

export function phaseName(phase) {
  return { 1: 'Basis', 2: 'Opbouw', 3: 'Kracht & power' }[phase] || 'Testweek';
}

function phaseOfWeek(week) {
  if (week <= 4) return 1;
  if (week <= 8) return 2;
  if (week <= 12) return 3;
  return DELOAD_PHASE;
}

// ---------------------------------------------------------------- afsluiter
const NONE = { rounds: 0, workSec: 0, restSec: 0 };
const rounds = (r, min) => ({ rounds: r, workSec: min * 60, restSec: 60 });
const hiit = (r) => ({ rounds: r, workSec: 30, restSec: 30 });
const isHiit = (f) => f.rounds > 0 && f.workSec <= 30;

export function finisherText(f) {
  if (!f || !f.rounds) return '';
  if (isHiit(f)) return `${f.rounds} × 30 s alles geven / 30 s rust`;
  return `${f.rounds} rondes × ${f.workSec / 60} min / ${f.restSec} s rust`;
}

// ---------------------------------------------------------------- generator
function typeOf(workout) {
  if (workout === 'BAG' || workout === 'BAG_HIIT') return 'CONDITIONING';
  if (workout === 'RECOVERY') return 'ACTIVE_RECOVERY';
  if (workout === 'TEST') return 'TEST';
  if (workout.startsWith('CARDIO')) return 'CARDIO';
  return 'STRENGTH';
}

function pattern(n, phase) {
  const p3 = phase === 3;
  switch (n) {
    case 1: return ['AB'];
    case 2: return ['AB', 'AB'];
    case 3: return ['UL', 'UL', 'UL']; // boven/onder afwisselen: elke spiergroep 4-5 dagen rust
    case 4: return p3 ? ['UPPER', 'LOWER', 'UPPER', 'LOWER'] : ['AB', 'BAG', 'AB', 'AB'];
    case 5: return { 1: ['AB', 'BAG', 'AB', 'RECOVERY', 'AB'], 2: ['AB', 'BAG', 'AB', 'BAG_HIIT', 'AB'],
      3: ['UPPER', 'LOWER', 'BAG', 'UPPER', 'LOWER'] }[phase] || ['AB', 'BAG', 'AB', 'RECOVERY', 'AB'];
    default: return { 1: ['AB', 'BAG', 'AB', 'RECOVERY', 'AB', 'BAG'], 2: ['AB', 'BAG', 'AB', 'BAG_HIIT', 'AB', 'RECOVERY'],
      3: ['UPPER', 'LOWER', 'BAG', 'UPPER', 'LOWER', 'RECOVERY'] }[phase] || ['AB', 'BAG', 'AB', 'RECOVERY', 'AB', 'RECOVERY'];
  }
}

function finisherFor(workout, phase, n, lastDay) {
  if (typeOf(workout) !== 'STRENGTH' || phase === DELOAD_PHASE) return NONE;
  if (n >= 4) return phase === 3 ? hiit(6) : NONE;
  if (phase === 1) return rounds(3, 2);
  if (phase === 2) return lastDay ? hiit(8) : rounds(3, 3);
  if (workout === 'UPPER') return rounds(3, 3);
  return workout === 'FULL_A' || workout === 'LOWER' ? hiit(8) : rounds(4, 3);
}

/**
 * Cardio op de rustdagen: week 1–2 enkel de eerste en laatste dag (opbouwen), daarna allemaal. Laatste dag = lang,
 * vanaf fase 2 intervallen (1× per week); de andere dagen afwisselend crosstrainer en loopband.
 */
function cardioWeek(week, phase, list) {
  const use = week <= 2 && list.length > 2 ? [list[0], list.at(-1)] : list;
  return use.map((d, i) => [d, i === use.length - 1 ? (phase === 2 || phase === 3 ? 'CARDIO_INTERVAL' : 'CARDIO_LONG')
    : i % 2 ? 'CARDIO_WALK' : 'CARDIO_EASY']);
}

/**
 * @param start  maandag van week 1 (ISO)
 * @param days   trainingsdagen als index (0 = maandag … 6 = zondag)
 * @param cardio cardiodagen (dagen die ook krachtdag zijn, vallen weg)
 * @param firstWeek eerste week (5 = volgende cyclus begint in fase 2, Opbouw); start = maandag van die week
 */
export function generatePlan(start, days, cardio = [], firstWeek = 1) {
  if (dayIndex(start) !== 0) throw new Error('Een schema start op maandag.');
  if (!days.length || days.length > 6) throw new Error('Kies 1 tot 6 trainingsdagen.');
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  const n = sorted.length;
  const cardioList = [...new Set(cardio)].filter((d) => !sorted.includes(d)).sort((a, b) => a - b);
  const out = [];
  let ab = 0;
  let ul = 0;
  for (let week = firstWeek; week <= WEEKS; week++) {
    const phase = phaseOfWeek(week);
    const monday = addDays(start, (week - firstWeek) * 7);
    const pat = pattern(n, phase);
    const wk = [];
    sorted.forEach((d, i) => {
      let workout = pat[i] === 'AB' ? (ab++ % 2 === 0 ? 'FULL_A' : 'FULL_B')
        : pat[i] === 'UL' ? (ul++ % 2 === 0 ? 'UPPER' : 'LOWER') : pat[i];
      if (phase === DELOAD_PHASE) {
        if (i === 0) workout = 'TEST';
        else if (workout.startsWith('BAG')) workout = 'RECOVERY';
      }
      wk.push({
        date: addDays(monday, d), week, phase, type: typeOf(workout), workout,
        finisher: finisherFor(workout, phase, n, i === n - 1),
      });
    });
    for (const [d, workout] of cardioWeek(week, phase, cardioList)) {
      wk.push({ date: addDays(monday, d), week, phase, type: 'CARDIO', workout, finisher: NONE });
    }
    out.push(...avoidHolidays(wk, monday));
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/**
 * Geen training op een feestdag: krachttraining → eerstvolgende vrije dag van die week (anders de laatste ervoor),
 * met `from` = oorspronkelijke datum; cardio op een feestdag of op die vrije dag vervalt.
 */
function avoidHolidays(week, monday) {
  const dates = weekDates(monday);
  const strength = week.filter((d) => d.type !== 'CARDIO');
  const free = (x) => !holiday(x) && !strength.some((s) => s.date === x);
  for (const d of strength.filter((x) => holiday(x.date))) {
    const to = dates.find((x) => x > d.date && free(x)) || dates.findLast((x) => x < d.date && free(x));
    if (to) Object.assign(d, { from: d.date, date: to });
  }
  return week.filter((d) => d.type !== 'CARDIO' || free(d.date));
}

/** Deze maandag als er vandaag of later deze week nog een trainingsdag is, anders volgende maandag. */
export function startMonday(today, days) {
  const left = days.some((d) => d >= dayIndex(today));
  const monday = mondayOf(today);
  return left ? monday : addDays(monday, 7);
}

/** Nieuw plan vanaf vandaag (geen dagen in het verleden); firstWeek 5 = volgende cyclus, meteen in Opbouw. */
export function createPlan(today, days, cardio = [], firstWeek = 1) {
  const start = startMonday(today, days);
  return { start, firstWeek, created: today, layout: LAYOUT, days: generatePlan(start, days, cardio, firstWeek).filter((d) => d.date >= today) };
}

/** Trainingsdagen gewijzigd: voorbije dagen blijven, vanaf vandaag opnieuw (zelfde weeknummers). */
export function replanFrom(plan, today, days, cardio = []) {
  const past = plan.days.filter((d) => d.date < today);
  const future = generatePlan(plan.start, days, cardio, plan.firstWeek).filter((d) => d.date >= today);
  return { ...plan, layout: LAYOUT, days: [...past, ...future] };
}

/** Enkel eigen sport (bv. zwemmen): vanaf `from` wordt elke trainingsdag die sport, zonder cardio. sport = null → plan blijft. */
export function asSport(plan, sport, from) {
  if (!sport) return plan;
  return { ...plan, days: plan.days.filter((d) => d.date < from || d.type !== 'CARDIO').map((d) => (d.date < from ? d
    : { date: d.date, week: d.week, phase: d.phase, type: 'SPORT', workout: sport, finisher: NONE, ...(d.from ? { from: d.from } : {}) })) };
}

export function planEnd(plan) {
  return addDays(plan.start, (WEEKS - (plan.firstWeek || 1) + 1) * 7 - 1);
}

export const SWAP = { UPPER: 'LOWER', LOWER: 'UPPER' };

/**
 * Boven/onder opnieuw laten afwisselen vanaf `from`: de eerste krachtdag wordt `first`, daarna om beurt
 * (nooit 2× hetzelfde na elkaar). Andere trainingen (cardio, testdag, ...) blijven.
 * @param n trainingsdagen per week
 */
function realign(plan, from, first, n) {
  let next = first;
  return { ...plan, days: plan.days.map((d) => {
    if (d.date < from || !SWAP[d.workout]) return d;
    const workout = next;
    next = SWAP[next];
    const week = plan.days.filter((x) => mondayOf(x.date) === mondayOf(d.date) && x.type !== 'CARDIO');
    return { ...d, workout, finisher: finisherFor(workout, d.phase, n, week.at(-1).date === d.date) };
  }) };
}

/** Wisselt boven- en onderlichaam op deze dag; de trainingen erna schuiven mee. */
export function swapUpperLower(plan, date, n) {
  const day = plan.days.find((d) => d.date === date);
  if (!day || !SWAP[day.workout]) throw new Error('Deze training kan je niet wisselen.');
  return realign(plan, date, SWAP[day.workout], n);
}

/** Na herberekenen (zelfde trainingsdagen): krachtdagen vanaf `from` die je zelf wisselde, blijven gewisseld. */
export function keepSwaps(plan, old, from) {
  const before = new Map(old.days.filter((d) => d.date >= from).map((d) => [d.date, d]));
  return { ...plan, days: plan.days.map((d) => {
    const o = before.get(d.date);
    return o && SWAP[d.workout] === o.workout ? { ...d, workout: o.workout, finisher: o.finisher } : d;
  }) };
}

/**
 * Na herberekenen (zelfde trainingsdagen): trainingen die verplaatst zijn (`from` = oorspronkelijke datum) blijven op hun
 * nieuwe dag staan, ook als ze naar vóór `today` verplaatst waren (dan niet nog eens op de oude dag).
 */
export function keepMoves(plan, old, today) {
  const moved = old.days.filter((d) => d.from && (d.date >= today || d.from >= today));
  if (!moved.length) return plan;
  const keep = moved.filter((d) => d.date >= today), gone = new Set(moved.map((d) => d.from)), taken = new Set(keep.map((d) => d.date));
  const rest = plan.days.filter((d) => d.date < today || !(taken.has(d.date) || (d.type !== 'CARDIO' && (gone.has(d.date) || gone.has(d.from)))));
  return { ...plan, days: [...rest, ...keep].sort((a, b) => (a.date < b.date ? -1 : 1)) };
}

/** Na herberekenen: boven/onder gaat verder op je laatst gedane training (t.e.m. `today`). */
export function continueFrom(plan, sessions, today, n) {
  const last = Object.entries(sessions).filter(([d, s]) => d <= today && SWAP[s.workout] && s.status !== 'SKIPPED').sort().at(-1);
  return last ? realign(plan, last[0], last[1].workout, n) : plan;
}

// ---------------------------------------------------------------- sjablonen
const S = {
  chain: (chain, sets, rest) => ({ block: 'MAIN', chain, sets, rest }),
  ex: (block, code, sets, rest, fallback = null) => ({ block, code, fallback, sets, rest }),
  intervals: (block, code, fallback, r, work, rest) => ({ block, code, fallback, sets: r, rest, work }),
  /** Andere oefening voor dezelfde spieren (B-dag); zonder het materiaal: de oefening van je niveau in `chain`. */
  alt: (code, chain, sets, rest, fallback = null) => ({ block: 'MAIN', code, fallback, altChain: chain, sets, rest }),
  /** Aanvullende oefening: valt weg in fase 1 (kortere training voor beginners). */
  extra: (slot) => ({ ...slot, extra: true }),
};

function warmup(list) {
  list.push(S.ex('WARMUP', 'JUMPING_JACKS', 1, 0), S.ex('WARMUP', 'ARM_CIRCLES', 1, 0), S.ex('WARMUP', 'HIP_CIRCLES', 1, 0),
    S.ex('WARMUP', 'BAND_PULL_APART', 1, 0, 'REVERSE_SNOW_ANGEL'), S.ex('WARMUP', 'NECK_MOBILITY', 1, 0), S.ex('WARMUP', 'CAT_COW', 1, 0),
    S.ex('WARMUP', 'BAND_DISLOCATE', 1, 0, 'ARM_CIRCLES'));
}
function cooldown(list) {
  list.push(S.ex('COOLDOWN', 'HIP_FLEXOR_STRETCH', 1, 0), S.ex('COOLDOWN', 'HAMSTRING_STRETCH', 1, 0),
    S.ex('COOLDOWN', 'CHEST_STRETCH', 1, 0), S.ex('COOLDOWN', 'NECK_STRETCH', 1, 0), S.ex('COOLDOWN', 'CHILD_POSE', 1, 0));
}
function addFinisher(list, f) {
  if (!f || !f.rounds) return;
  list.push(S.intervals('FINISHER', isHiit(f) ? 'BAG_HIIT' : 'BAG_ROUNDS', 'BURPEE', f.rounds, f.workSec, f.restSec));
}
function heavierInPhase3(list, phase) {
  if (phase !== 3) return;
  list.forEach((s) => { if (s.chain && s.chain !== 'CORE') s.sets += 1; });
}

/** Boven/onder binnen ± 45 min (fase 1) à 60 min: fase 1 zonder de extra oefeningen (`extra`), hoogstens 3 sets en 60 s rust, daarna 75 s. */
function compact(list, phase) {
  const p1 = phase === 1;
  const keep = list.filter((s) => !(p1 && s.extra)).map((s) => (s.block === 'MAIN'
    ? { ...s, sets: p1 ? Math.min(s.sets, 3) : s.sets, rest: Math.min(s.rest, p1 ? 60 : 75) } : s));
  list.splice(0, list.length, ...keep);
}

/** @param variant 'B' = tweede boven-/onderdag: andere oefeningen voor dezelfde spieren (opdrukken en squat blijven voor de progressie). */
function buildWorkout(code, phase, finisher, variant) {
  const s = [];
  let description;
  switch (code) {
    case 'FULL_A':
      description = 'Volledig lichaam: duwen, roeien, squat, heup, schouders en core.';
      warmup(s);
      s.push(S.chain('PUSH_H', 3, 90), S.chain('PULL_H', 3, 90), S.chain('SQUAT', 3, 90), S.chain('HINGE', 3, 60),
        S.chain('PUSH_V', 3, 90), S.chain('CORE', 3, 45));
      heavierInPhase3(s, phase); addFinisher(s, finisher); cooldown(s);
      break;
    case 'FULL_B':
      description = 'Volledig lichaam: duwen, verticaal trekken, eenbenig, hamstrings, dips en core.';
      warmup(s);
      s.push(S.chain('PUSH_H', 3, 90), S.chain('PULL_V', 3, 90), S.ex('MAIN', 'BAND_FACE_PULL', 2, 60),
        S.ex('MAIN', phase >= 2 ? 'BULGARIAN_SPLIT_SQUAT' : 'SPLIT_SQUAT', 3, 90, 'SPLIT_SQUAT'),
        S.ex('MAIN', 'BACKPACK_RDL', 3, 60, 'SINGLE_LEG_GLUTE_BRIDGE'), S.chain('TRICEPS', 3, 60),
        S.ex('MAIN', 'SIDE_PLANK', 2, 45), S.ex('MAIN', 'BAND_CURL', 2, 45));
      heavierInPhase3(s, phase); addFinisher(s, finisher); cooldown(s);
      break;
    case 'FULL_C':
      description = 'Explosieve varianten voor kracht en power, 2 min rust.';
      warmup(s);
      s.push(S.ex('MAIN', 'EXPLOSIVE_PUSHUP', 4, 120), { ...S.chain('PULL_H', 4, 90), note: '2 s pauze bovenaan' },
        S.ex('MAIN', 'SQUAT_JUMP', 4, 120), S.ex('MAIN', 'SINGLE_LEG_HIP_THRUST', 3, 90, 'SINGLE_LEG_GLUTE_BRIDGE'),
        S.chain('PUSH_V', 3, 90), S.ex('MAIN', 'HOLLOW_ROCK', 3, 45));
      addFinisher(s, finisher); cooldown(s);
      break;
    case 'UPPER':
      warmup(s);
      if (variant === 'B') {
        description = 'Bovenlichaam B: andere oefeningen voor dezelfde spieren (rugzak, flessen, elastiek) en een andere pomp van hetzelfde niveau.';
        s.push({ ...S.chain('PUSH_H', 4, 90), variant: true }, S.alt('BACKPACK_ROW', 'PULL_H', 4, 90, 'BACKPACK_ROW_SINGLE'),
          S.alt('BACKPACK_OVERHEAD_PRESS', 'PUSH_V', 3, 90, 'BOTTLE_LATERAL_RAISE'), S.alt('BAND_STRAIGHT_ARM_PULLDOWN', 'PULL_V', 3, 60, 'TOWEL_PULLDOWN'),
          S.ex('MAIN', 'BAND_REVERSE_FLY', 3, 60, 'REVERSE_SNOW_ANGEL'), S.alt('BACKPACK_TRICEPS_OVERHEAD', 'TRICEPS', 3, 60, 'BAND_TRICEPS_KICKBACK'),
          S.extra(S.ex('MAIN', 'BOTTLE_HAMMER_CURL', 2, 45, 'BACKPACK_CURL')), S.extra(S.ex('MAIN', 'PALLOF_PRESS', 2, 45, 'BIRD_DOG')));
      } else {
        description = 'Bovenlichaam: duwen, trekken, schouders en armen. Je benen rusten vandaag.';
        s.push(S.chain('PUSH_H', 4, 90), S.chain('PULL_H', 4, 90), S.chain('PUSH_V', 3, 90), S.chain('PULL_V', 3, 90),
          S.ex('MAIN', 'BAND_FACE_PULL', 3, 60), S.chain('TRICEPS', 3, 60), S.extra(S.ex('MAIN', 'BAND_CURL', 2, 45)),
          S.extra(S.ex('MAIN', 'SIDE_PLANK', 2, 45)));
      }
      compact(s, phase); addFinisher(s, finisher); cooldown(s);
      break;
    case 'LOWER':
      warmup(s);
      if (variant === 'B') {
        description = 'Onderlichaam B: andere oefeningen voor dezelfde spieren (rugzak, weerstandsband). De squat blijft voor je progressie.';
        s.push(S.chain('SQUAT', 4, 90), S.ex('MAIN', 'BACKPACK_REVERSE_LUNGE', 3, 90, 'STEP_UP'),
          S.alt('MINI_BAND_GLUTE_BRIDGE', 'HINGE', 3, 90), S.ex('MAIN', 'SINGLE_LEG_RDL', 3, 60, 'SINGLE_LEG_GLUTE_BRIDGE'),
          S.extra(S.ex('MAIN', 'MINI_BAND_SIDE_WALK', 2, 45, 'MINI_BAND_CLAMSHELL')), S.extra(S.alt('BACKPACK_CALF_RAISE', 'CALF', 3, 45)),
          S.alt('BIRD_DOG', 'CORE', 3, 45));
      } else {
        description = 'Onderlichaam en core. Je armen rusten vandaag.';
        s.push(S.chain('SQUAT', 4, 90), S.ex('MAIN', phase >= 2 ? 'BULGARIAN_SPLIT_SQUAT' : 'SPLIT_SQUAT', 3, 90, 'SPLIT_SQUAT'),
          S.chain('HINGE', 3, 90), S.ex('MAIN', 'BACKPACK_RDL', 3, 60, 'SINGLE_LEG_GLUTE_BRIDGE'), S.extra(S.chain('CALF', 3, 45)),
          S.chain('CORE', 3, 45), S.extra(S.ex('MAIN', 'SIDE_PLANK', 2, 45)));
      }
      compact(s, phase); addFinisher(s, finisher); cooldown(s);
      break;
    case 'BAG':
    case 'BAG_HIIT': {
      description = code === 'BAG' ? 'Rondes op de bokszak zoals bij boksen: combinaties en blijven bewegen.'
        : 'Korte, harde intervallen op de bokszak.';
      s.push(S.ex('WARMUP', 'JUMPING_JACKS', 1, 0), S.ex('WARMUP', 'SHADOW_BOXING', 1, 30));
      const f = code === 'BAG_HIIT' ? hiit(10) : ({ 1: rounds(6, 2), 2: rounds(8, 3) }[phase] || rounds(10, 3));
      s.push(S.intervals('CONDITIONING', isHiit(f) ? 'BAG_HIIT' : 'BAG_ROUNDS', 'BURPEE', f.rounds, f.workSec, f.restSec));
      if (phase >= 3 && code === 'BAG') {
        s.push({ ...S.ex('CONDITIONING', 'BURPEE', 3, 60), min: 10, max: 10, note: 'tussen de laatste rondes' });
      }
      s.push(S.chain('CORE', 2, 45));
      cooldown(s);
      break;
    }
    case 'RECOVERY':
      description = '30–45 min stevig wandelen of fietsen + 10 min mobiliteit. Telt mee voor je reeks.';
      s.push(S.ex('WARMUP', 'CAT_COW', 1, 0), S.ex('COOLDOWN', 'THORACIC_ROTATION', 1, 0),
        S.ex('COOLDOWN', 'HIP_FLEXOR_STRETCH', 1, 0), S.ex('COOLDOWN', 'HAMSTRING_STRETCH', 1, 0), S.ex('COOLDOWN', 'NECK_STRETCH', 1, 0), S.ex('COOLDOWN', 'CHILD_POSE', 1, 0));
      break;
    case 'CARDIO_EASY':
    case 'CARDIO_WALK':
    case 'CARDIO_LONG': {
      const min = code === 'CARDIO_LONG' ? { 1: 35, 2: 40, 3: 40 }[phase] || 30 : { 1: 20, 2: 25, 3: 30 }[phase] || 20;
      const walk = code === 'CARDIO_WALK';
      description = `${min} min ${walk ? 'stevig wandelen op een helling' : 'rustig op de crosstrainer'} aan praattempo: je ademt sneller, maar je kan nog praten. Verbrandt vet en helpt je benen herstellen van de krachttraining.`;
      s.push(S.ex('WARMUP', 'TRAMPOLINE', 1, 0, 'JUMPING_JACKS'),
        { ...S.intervals('CONDITIONING', walk ? 'CARDIO_TREADMILL' : 'CARDIO_CROSS', walk ? 'CARDIO_CROSS' : 'CARDIO_TREADMILL', 1, min * 60, 0), note: 'praattempo' },
        S.ex('COOLDOWN', 'HIP_FLEXOR_STRETCH', 1, 0), S.ex('COOLDOWN', 'HAMSTRING_STRETCH', 1, 0));
      break;
    }
    case 'CARDIO_INTERVAL': {
      const r = phase === 3 ? 8 : 6;
      description = `Rustig opwarmen, dan ${r} × 30 s stevig doortrappen met telkens 90 s rustig trappen, en rustig uitbollen. Eén keer per week is genoeg.`;
      const easy = (block, note) => ({ ...S.intervals(block, 'CARDIO_CROSS', 'CARDIO_TREADMILL', 1, 300, 0), note });
      s.push(S.ex('WARMUP', 'TRAMPOLINE', 1, 0, 'JUMPING_JACKS'), easy('WARMUP', 'rustig opbouwen'),
        { ...S.intervals('CONDITIONING', 'CARDIO_CROSS_INTERVAL', 'CARDIO_TREADMILL', r, 30, 90), note: 'rust = rustig verder trappen' },
        easy('COOLDOWN', 'rustig uitbollen'), S.ex('COOLDOWN', 'HIP_FLEXOR_STRETCH', 1, 0), S.ex('COOLDOWN', 'HAMSTRING_STRETCH', 1, 0));
      break;
    }
    case 'TEST':
      description = 'Meet je vooruitgang: telkens 1 set zo veel mogelijk met goede techniek. Vul daarna ook je metingen in.';
      warmup(s);
      s.push({ ...S.chain('PUSH_H', 1, 180), note: 'zo veel mogelijk herhalingen' },
        { ...S.chain('PULL_H', 1, 180), note: 'zo veel mogelijk herhalingen' },
        { ...S.ex('MAIN', 'SQUAT', 1, 180), note: 'zo veel mogelijk in 60 s' },
        { ...S.ex('MAIN', 'PLANK', 1, 0), note: 'zo lang mogelijk' });
      cooldown(s);
      break;
    default:
      throw new Error(`Onbekende training: ${code}`);
  }
  if (phase === DELOAD_PHASE && code !== 'TEST') {
    s.forEach((x) => { if (x.block === 'MAIN' || x.block === 'CONDITIONING') x.sets = Math.max(1, Math.floor((x.sets + 1) / 2)); });
  }
  const name = variant && SWAP[code] ? `${workoutName(code)} ${variant}` : workoutName(code);
  return { code, name, description, slots: s };
}

// ---------------------------------------------------------------- omzetten
/** Andere oefening op de plaats van een item (zelfde sets en rust; band/stappen van je niveau als het je keten is). */
export function replaceItem(item, exercise, levels = {}) {
  const level = exercise.chain && levels[exercise.chain];
  const band = exercise.band && level ? { band: level.band, steps: level.steps } : { band: undefined, steps: undefined };
  return { ...item, exercise, min: exercise.min, max: exercise.max, chain: exercise.chain || null, ...band };
}

/**
 * Zet een geplande dag om naar concrete oefeningen.
 * @param levels { CHAIN: { code, band, steps } }
 * @param replace { code: andere code } = oefeningen die je altijd vervangt (bv. geen materiaal of last)
 */
export function resolve(day, levels, equipment, replace = {}) {
  const t = buildWorkout(day.workout, day.phase, day.finisher, day.variant);
  const items = [];
  for (const s of t.slots) {
    let exercise = null;
    let level = null;
    if (s.chain) {
      level = levels[s.chain];
      exercise = level && ((s.variant && variantFor(level.code, equipment)) || byCode(level.code));
    } else {
      const main = byCode(s.code);
      const fb = s.fallback && byCode(s.fallback);
      exercise = (main && hasEquipment(main, equipment) && main) || (fb && hasEquipment(fb, equipment) && fb) || null;
      if (!exercise && s.altChain) { level = levels[s.altChain]; exercise = level && byCode(level.code); }
    }
    if (!exercise) continue;
    const band = exercise.band && level ? { band: level.band, steps: level.steps } : null;
    let item = {
      block: s.block, exercise, sets: s.sets, min: s.min ?? exercise.min, max: s.max ?? exercise.max,
      rest: s.rest, work: s.work ?? null, note: s.note ?? null, chain: level?.code === exercise.code ? exercise.chain : null, ...band,
    };
    const other = byCode(replace[exercise.code]);
    if (other && hasEquipment(other, equipment)) item = { ...replaceItem(item, other, levels), replaced: exercise.code };
    items.push(item);
  }
  return { date: day.date, code: t.code, title: t.name, description: t.description, type: day.type,
    week: day.week, phase: day.phase, items };
}

export function itemTarget(i) {
  if (i.work != null) {
    const work = i.work >= 60 ? `${i.work / 60} min` : `${i.work} s`;
    return i.sets === 1 && !i.rest ? work : `${i.sets} × ${work} / ${i.rest} s rust`;
  }
  const range = i.min === i.max ? `${i.min}` : `${i.min}–${i.max}`;
  const unit = i.exercise.measure === 'TIME' ? ' s' : '';
  return `${i.sets > 1 ? `${i.sets} × ` : ''}${range}${unit}${i.exercise.perSide ? ' per kant' : ''}`;
}

export function bandText(i) {
  if (!i.band) return '';
  return `Elastiek ${BAND_LABELS[i.band].toLowerCase()} · ${i.steps ?? 0} ${i.steps === 1 ? 'stap' : 'stappen'} van de deur`;
}

/** Ruwe schatting in minuten (afgerond op 5). */
export function estimatedMinutes(w) {
  let sec = 0;
  for (const i of w.items) {
    const timed = i.exercise.measure === 'TIME';
    if (i.work != null) sec += i.sets * (i.work + i.rest);
    else if (i.block === 'WARMUP' || i.block === 'COOLDOWN') sec += timed ? i.max * (i.exercise.perSide ? 2 : 1) : 40;
    else {
      let work = timed ? i.max : i.max * 3;
      if (i.exercise.perSide) work *= 2;
      sec += i.sets * (work + i.rest);
    }
  }
  if (w.type === 'ACTIVE_RECOVERY') sec += 35 * 60;
  return Math.round(sec / 300) * 5;
}

/**
 * Korte versie (± 20 min) voor drukke dagen: 3 opwarmoefeningen, de eerste 4 krachtoefeningen (de belangrijkste)
 * × 2 sets met 60 s rust, 2 stretches. Geen afsluiter. Enkel voor krachttrainingen.
 */
export function shortVersion(w) {
  const pick = (block, n) => w.items.filter((i) => i.block === block).slice(0, n);
  return { ...w, short: true, items: [...pick('WARMUP', 3),
    ...pick('MAIN', 4).map((i) => ({ ...i, sets: Math.min(i.sets, 2), rest: Math.min(i.rest, 60) })), ...pick('COOLDOWN', 2)] };
}

/** Aantal hoofdsets (kracht + conditie) om te bepalen of een training volledig is. */
export function plannedMainSets(w) {
  return w.items.filter((i) => i.block === 'MAIN' || i.block === 'CONDITIONING').reduce((s, i) => s + i.sets, 0);
}

/** Gedane hoofdsets: een intervalblok (bokszak, cardio) telt per gedane ronde. */
export function doneMainSets(w, sets) {
  return sets.filter((s) => s.block === 'MAIN' || s.block === 'CONDITIONING')
    .reduce((n, s) => n + (w.items.find((i) => i.exercise.code === s.code && i.block === s.block)?.work != null ? s.value : 1), 0);
}

// ---------------------------------------------------------------- progressie

/** Alle MAIN-sets van een oefening uit vorige sessies, nieuwste sessie eerst: [{ date, sets }] */
function historyOf(code, sessions, exceptDate = null) {
  return Object.entries(sessions)
    .filter(([d, s]) => d !== exceptDate && s.sets?.some((x) => x.code === code && x.block === 'MAIN'))
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, s]) => ({ date, sets: s.sets.filter((x) => x.code === code && x.block === 'MAIN') }));
}

/** Sets van de laatste keer dat je deze oefening deed (voor "vorige keer"). */
export function previousSets(code, sessions, exceptDate = null) {
  return historyOf(code, sessions, exceptDate)[0]?.sets || [];
}

/**
 * Evalueert een opgeslagen sessie: voorstellen per keten + nieuwe records.
 * @returns { suggestions: [{ chain, kind, from, to, band, steps, message }], records: [{ code, value }] }
 */
export function evaluate(date, sessions, levels, equipment) {
  const session = sessions[date];
  const byCodeMap = new Map();
  for (const s of session.sets || []) {
    if (s.block !== 'MAIN') continue;
    if (!byCodeMap.has(s.code)) byCodeMap.set(s.code, []);
    byCodeMap.get(s.code).push(s);
  }
  const suggestions = [];
  const records = [];
  for (const [code, sets] of byCodeMap) {
    const ex = byCode(code);
    const best = Math.max(...sets.map((s) => s.value));
    const prevBest = Math.max(-1, ...historyOf(code, sessions, date).flatMap((h) => h.sets.map((s) => s.value)));
    if (prevBest >= 0 && best > prevBest) records.push({ code, name: ex.name, value: best, measure: ex.measure });
    if (!ex.chain || sets.some((s) => s.light)) continue;   // lichter door een klacht: geen voorstel
    const level = levels[ex.chain];
    if (!level || level.code !== code) continue;
    const s = suggest(ex, level, sets, sessions, date, equipment);
    if (s) suggestions.push(s);
  }
  return { suggestions, records };
}

function suggest(ex, level, sets, sessions, date, equipment) {
  const allTop = sets.length >= 2 && sets.every((s) => s.value >= Math.max(s.targetMax, 1));
  // bovengrens gehaald maar niets meer over (rir 0 = tot het uiterste): nog één keer op dit niveau
  if (allTop) return sets.at(-1).rir === 0 ? null : up(ex, level, equipment);
  const allLow = sets.every((s) => s.value < ex.min);
  if (allLow) {
    const prev = historyOf(ex.code, sessions, date)[0];
    if (prev && !prev.sets.some((s) => s.light) && prev.sets.every((s) => s.value < ex.min)) {
      const l = availableLadder(ex.chain, equipment);
      const i = l.findIndex((e) => e.code === ex.code);
      if (i > 0) {
        return { chain: ex.chain, kind: 'PREVIOUS_EXERCISE', from: ex.code, to: l[i - 1].code,
          message: `Twee keer op rij onder ${ex.min} bij ${ex.name}. Even een stap terug naar ${l[i - 1].name} om sterker te worden?` };
      }
    }
  }
  return null;
}

function up(ex, level, equipment) {
  if (ex.band) {
    const steps = level.steps ?? 0;
    // enkel een zwaarder elastiek dat je hebt (Profiel → Materiaal, een set van 5 = alle); anders verder van de deur tot 5 stappen, dan de volgende oefening
    const heavier = BANDS.slice(BANDS.indexOf(level.band || 'LIGHT') + 1).find((b) => equipment.includes(`BAND_${b}`) || equipment.includes('BAND_SET'));
    if (steps < (heavier ? 3 : 5)) {
      return { chain: ex.chain, kind: 'BAND_STEP', from: ex.code, to: ex.code, band: level.band, steps: steps + 1,
        message: `Alle sets van ${ex.name} op de bovengrens! Volgende keer één stap verder van de deur (${steps + 1} stappen) voor meer spanning.` };
    }
    if (heavier) {
      return { chain: ex.chain, kind: 'HEAVIER_BAND', from: ex.code, to: ex.code, band: heavier, steps: 1,
        message: `Sterk! Tijd voor een zwaarder elastiek (${BAND_LABELS[heavier].toLowerCase()}), terug op 1 stap van de deur.` };
    }
  }
  const l = availableLadder(ex.chain, equipment);
  const i = l.findIndex((e) => e.code === ex.code);
  if (i >= 0 && i < l.length - 1) {
    const next = l[i + 1];
    return { chain: ex.chain, kind: 'NEXT_EXERCISE', from: ex.code, to: next.code,
      band: next.band ? 'LIGHT' : null, steps: next.band ? 1 : null,
      message: `Alle sets van ${ex.name} op de bovengrens – klaar voor ${next.name}!` };
  }
  return null;
}

/** Past een voorstel toe op de niveaus (geeft nieuwe niveaus terug). */
export function applySuggestion(levels, s) {
  const out = { ...levels };
  const cur = out[s.chain] || {};
  if (s.kind === 'BAND_STEP' || s.kind === 'HEAVIER_BAND') out[s.chain] = { ...cur, band: s.band, steps: s.steps };
  else {
    const to = byCode(s.to);
    out[s.chain] = to.band ? { code: to.code, band: s.band || cur.band || 'LIGHT', steps: s.steps ?? 1 } : { code: to.code };
  }
  return out;
}

/** Redenen om een oefening tijdens de training over te slaan (bewaard in session.skipped). */
export const SKIP_REASONS = { pain: 'Last of pijn', hard: 'Te moeilijk', mood: 'Zie ik niet zitten', other: 'Andere reden' };

// ---------------------------------------------------------------- andere sporten
export const ACTIVITIES = {
  SWIM: { label: 'Zwemmen', met: [6.0, 8.0, 10.0] },
  PADEL: { label: 'Padel', met: [5.0, 6.0, 8.0] },
  RUN: { label: 'Lopen', met: [7.0, 9.8, 11.5] },
  BIKE: { label: 'Fietsen', met: [4.0, 6.8, 10.0] },
  WALK: { label: 'Wandelen', met: [3.0, 3.5, 4.3] },
  FOOTBALL: { label: 'Voetbal', met: [5.0, 7.0, 10.0] },
  TENNIS: { label: 'Tennis', met: [5.0, 7.3, 8.0] },
  BOXING: { label: 'Boksen (club)', met: [5.5, 7.8, 12.0] },
  CROSS: { label: 'Crosstrainer', met: [4.5, 5.5, 7.5] },
  TREADMILL: { label: 'Loopband', met: [3.5, 5.3, 8.0] },
  TRAMPOLINE: { label: 'Trampoline', met: [3.5, 4.5, 6.0] },
  OTHER: { label: 'Andere sport', met: [4.0, 6.0, 8.0] },
};
/** Te kiezen als enige sport (Profiel: geen thuistraining). */
export const OWN_SPORTS = ['SWIM', 'RUN', 'BIKE', 'PADEL', 'TENNIS', 'FOOTBALL', 'BOXING', 'OTHER'];
export const INTENSITIES = ['Rustig', 'Matig', 'Zwaar'];

/** kcal = MET × gewicht × uren */
export function activityKcal(type, intensity, minutes, weight) {
  return Math.round(ACTIVITIES[type].met[intensity] * weight * (minutes / 60));
}

const GEAR = { CARDIO_CROSS: 'CROSS', CARDIO_CROSS_INTERVAL: 'CROSS', CARDIO_TREADMILL: 'TREADMILL', TRAMPOLINE: 'TRAMPOLINE' };

/**
 * Verbranding van een cardiotraining { minutes, kcal }: rustig = matig, intervallen = zwaar met rustige rust.
 * @param sets gelogde sets (null = volledig gedaan, bv. afgevinkt)
 */
export function cardioBurn(w, sets, weight) {
  let sec = 0, kcal = 0;
  for (const i of w.items) {
    const type = GEAR[i.exercise.code];
    if (!type) continue;
    const met = ACTIVITIES[type].met;
    const done = i.work == null ? 1 : sets ? sets.find((s) => s.code === i.exercise.code && s.block === i.block)?.value ?? 0 : i.sets;
    const work = i.work ?? i.max;
    sec += done * (work + i.rest);
    kcal += done * (work * met[i.rest ? 2 : 1] + i.rest * met[0]);
  }
  return { minutes: Math.round(sec / 60), kcal: Math.round((kcal * weight) / 3600) };
}
