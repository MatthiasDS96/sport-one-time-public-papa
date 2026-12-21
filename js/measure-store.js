// Koppeling tussen de metingen en de opslag. Het gemiddelde van de laatste week met metingen is ook het gewicht in je
// profiel (dagdoel schaalt mee).
import * as store from './store.js';
import { currentTargets, rescaleFrom } from './nutrition/food-store.js';
import { mondayOf, today } from './dates.js';
import { round1, weekly } from './measure.js';

export const measurements = () => store.get().measurements || [];
export const weighDay = () => store.get().weighDay ?? 0;
export const setWeighDay = (d) => store.update((s) => { s.weighDay = d; });

/** Gewicht van die week: { measured, change t.o.v. de week ervoor met metingen (of null) } (weekgemiddelden). */
export function weekWeight(monday) {
  const list = weekly(measurements()), i = list.findIndex((m) => m.monday === monday);
  return { measured: i >= 0, change: i > 0 ? round1(list[i].weight - list[i - 1].weight) : null };
}

const RANGES = { weight: [35, 250, 'gewicht', 'kg'], waist: [40, 200, 'buikomtrek', 'cm'], neck: [20, 70, 'nekomtrek', 'cm'], hip: [50, 200, 'heupomtrek', 'cm'] };

/** Foutboodschap als een waarde buiten het bereik valt, anders lege tekst (ook gebruikt in het profiel). */
export function rangeError(key, v) {
  const [lo, hi, label, unit] = RANGES[key];
  return v >= lo && v <= hi ? '' : `Geef een ${label} tussen ${lo} en ${hi} ${unit} in.`;
}

/** Metingen wijzigen; daarna = gemiddelde van de laatste week in het profiel, porties schalen mee. */
function change(fn) {
  const oldKcal = currentTargets().kcal;
  store.update((s) => {
    s.measurements = fn(s.measurements || []).sort((a, b) => (a.date < b.date ? -1 : 1));
    const last = weekly(s.measurements).at(-1);
    if (last) s.profile.weight = last.weight;
  });
  rescaleFrom(mondayOf(today()), oldKcal);
}

/** Bewaart een meting (getallen of null); vervangt een andere meting van dezelfde dag. */
export function saveMeasurement({ date, ...values }) {
  if (!date || date > today()) throw new Error('Kies een datum vandaag of vroeger.');
  if (values.weight == null) throw new Error('Geef je gewicht in.');
  const m = { date };
  for (const k of Object.keys(RANGES)) {
    const v = values[k];
    if (v == null) continue;
    if (rangeError(k, v)) throw new Error(rangeError(k, v));
    m[k] = round1(v);
  }
  change((list) => [...list.filter((x) => x.date !== date), m]);
}

export const removeMeasurement = (date) => change((list) => list.filter((m) => m.date !== date));
