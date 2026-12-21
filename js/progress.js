// Vooruitgang over het hele schema: trainingen per week en beste prestatie per oefening (pure logica).
import { byCode } from './training/catalog.js';
import { addDays, mondayOf } from './dates.js';

const UNIT = { REPS: 'herh.', TIME: 's', ROUNDS: 'rondes' };

/**
 * @param sessions training.sessions ({ datum: { status, durationMin, sets: [{ code, block, value }] } })
 * @returns { trainings, minutes, records, weeks: [{ monday, n }] (laatste 8 vanaf de eerste training, oudste eerst),
 *   exercises: [{ code, name, unit, first, best, bestDate, times }] (meeste vooruitgang eerst) }
 */
export function progressOf(sessions, date, weeks = 8) {
  const done = Object.entries(sessions).filter(([d, s]) => d <= date && ['COMPLETED', 'PARTIAL'].includes(s.status))
    .sort(([a], [b]) => (a < b ? -1 : 1));
  const ex = new Map();
  for (const [d, s] of done) {
    const best = {};
    for (const x of s.sets || []) if (x.block === 'MAIN') best[x.code] = Math.max(best[x.code] ?? 0, x.value);
    for (const [code, v] of Object.entries(best)) {
      const e = ex.get(code) || { code, first: v, best: -1, times: 0 };
      if (v > e.best) Object.assign(e, { best: v, bestDate: d });
      e.times++;
      ex.set(code, e);
    }
  }
  const exercises = [...ex.values()].map((e) => ({ ...e, name: byCode(e.code)?.name || e.code, unit: UNIT[byCode(e.code)?.measure] || '' }))
    .sort((a, b) => (b.best - b.first) / (b.first || 1) - (a.best - a.first) / (a.first || 1) || b.times - a.times);
  const thisMonday = mondayOf(date);
  return {
    trainings: done.length,
    minutes: done.reduce((n, [, s]) => n + (s.durationMin || 0), 0),
    records: exercises.filter((e) => e.best > e.first).length,
    weeks: [...Array(weeks)].map((_, i) => addDays(thisMonday, (i - weeks + 1) * 7))
      .filter((monday) => done.length && monday >= mondayOf(done[0][0]))
      .map((monday) => ({ monday, n: done.filter(([d]) => mondayOf(d) === monday).length })),
    exercises,
  };
}
