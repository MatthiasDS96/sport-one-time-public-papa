// Kalender: maandoverzicht van trainingen, andere sport, eten en metingen (pure logica).
import { addDays, mondayOf, weekDates } from './dates.js';
import { OVER } from './review.js';
import { EXCUSED } from './training/complaints.js';

/** Weken (ma–zo) die maand `ym` ('2026-12') raken: [[iso × 7], ...]. */
export function monthGrid(ym) {
  const weeks = [];
  for (let d = mondayOf(`${ym}-01`); d.slice(0, 7) <= ym; d = addDays(d, 7)) weeks.push(weekDates(d));
  return weeks;
}

/** Maand verschuiven: shiftMonth('2026-12', 1) = '2027-01'. */
export function shiftMonth(ym, n) {
  const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

/** Eten van een dag: 'ok' (tot 10 % boven het budget), 'over' of null (niets ingegeven). */
export const foodMark = (d) => (!d?.logged ? null : d.kcal > d.budget * OVER ? 'over' : 'ok');

/**
 * Totalen van de dagen van één maand.
 * @param days [{ date, training (statusOn), sport (aantal activiteiten), food (foodMark), weight }]
 * @returns { done, planned (t.e.m. vandaag), sport, ok, logged, weight (verschil eerste → laatste meting of null) }
 */
export function monthStats(days, today) {
  const past = days.filter((d) => d.training && d.training !== 'planned' && !EXCUSED.includes(d.training) && d.date <= today);
  const w = days.filter((d) => d.weight != null);
  return {
    done: past.filter((d) => ['done', 'partial', 'substituted'].includes(d.training)).length, planned: past.length,
    sport: days.reduce((n, d) => n + (d.sport || 0), 0),
    ok: days.filter((d) => d.food === 'ok').length, logged: days.filter((d) => d.food).length,
    weight: w.length >= 2 ? Math.round((w.at(-1).weight - w[0].weight) * 10) / 10 : null,
  };
}
