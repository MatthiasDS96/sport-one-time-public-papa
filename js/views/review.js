// Weekevaluatie: oordeel, cijfers, wat goed ging, aandachtspunten en per dag.
import { h, icon, nl, pageHead, tile, fact } from '../ui.js';
import * as ts from '../training/training-store.js';
import * as fs from '../nutrition/food-store.js';
import { skippedCard } from './training.js';
import { weekReview, OVER, UNDER } from '../review.js';
import { goalSign } from '../measure.js';
import * as ms from '../measure-store.js';
import * as store from '../store.js';
import { mondayOf, addDays, dayIndex, dayShort, shortDate, today, weekDates } from '../dates.js';

/** Standaard: op maandag de week die net voorbij is, anders deze week. */
export const reviewMonday = (date = today()) => mondayOf(dayIndex(date) === 0 ? addDays(date, -1) : date);

export function renderReview(rerender, mondayParam) {
  const now = today();
  const monday = mondayParam || reviewMonday(now);
  const dates = weekDates(monday).filter((d) => d <= now);
  const trainings = ts.weekDays(monday).map((d) => {
    const s = ts.sessionOn(d.date);
    return { date: d.date, status: ts.statusOn(d.date), rpe: s?.rpe, records: ts.recordsOn(d.date).length,
      skipped: s?.skipped };
  });
  const food = dates.map(fs.intake);
  // gewicht: pas na de weegdag van die week (een week die nog loopt kan nog gemeten worden)
  const wt = addDays(monday, ms.weighDay()) <= now ? { ...ms.weekWeight(monday), sign: goalSign(store.get().profile) } : null;
  const r = weekReview({ today: now, trainings, activities: dates.flatMap(ts.activitiesOn), food, target: fs.currentTargets(), weight: wt });
  const st = r.stats;
  const list = (items, ic, cls) => h('div', { class: 'card' }, items.map((t) => h('div', { class: 'review-item' }, icon(ic, cls), h('span', {}, t))));

  const page = h('div', { class: 'page' },
    pageHead(monday === mondayOf(now) ? 'Weekevaluatie · tot nu toe' : 'Weekevaluatie', `${shortDate(monday)} – ${shortDate(addDays(monday, 6))}`,
      `#/evaluatie/${addDays(monday, -7)}`, `#/evaluatie/${addDays(monday, 7)}`),
    h('div', { class: `card ${r.verdict === 'goed' ? 'tip' : r.verdict === 'beter' ? 'warn-card' : ''}` },
      h('h2', {}, r.title), h('p', { class: 'small muted' }, r.sub)),
    h('div', { class: 'stats-row' },
      tile(`${st.done}/${st.planned}`, st.upcoming ? `trainingen (+${st.upcoming})` : 'trainingen'),
      tile(st.logged ? `${st.proteinDays}/${st.logged}` : '–', 'dagen eiwit ok'),
      tile(st.logged ? `${st.onTarget}/${st.logged}` : '–', 'dagen kcal ok')),
    h('div', { class: 'stats-row' },
      tile(st.logged ? nl(st.kcal) : '–', `gem. kcal${st.logged ? ` (doel ${nl(st.budget)})` : ''}`),
      tile(st.logged ? `${st.p} g` : '–', 'gem. eiwit'),
      tile(st.fatGrams != null ? `± ${nl(Math.max(0, st.fatGrams))} g` : '–', 'vet verloren')));

  if (r.wins.length) page.append(h('h2', { class: 'section' }, 'Wat goed ging'), list(r.wins, 'check', 'accent'));
  if (r.tips.length) page.append(h('h2', { class: 'section' }, 'Aandachtspunten'), list(r.tips, 'info', 'warn'));
  if (r.skipped.length) page.append(skippedCard(r.skipped));
  if (food.some((d) => d.logged) || trainings.length) {
    const tOn = new Map(trainings.map((t) => [t.date, t.status]));
    page.append(h('h2', { class: 'section' }, 'Per dag'), h('div', { class: 'card facts' }, dates.map((d, i) => {
      const f = food[i];
      const cls = !f.logged ? 'muted' : f.kcal > f.budget * OVER ? 'warn' : f.kcal < f.budget * UNDER ? 'muted' : '';
      const tr = tOn.has(d) ? (ts.isDone(tOn.get(d)) ? ' · training' : tOn.get(d) === 'planned' ? '' : ' · training gemist') : '';
      return fact(`${dayShort(dayIndex(d))} ${shortDate(d)}${tr}`,
        h('span', { class: cls }, f.logged ? `${nl(f.kcal)} kcal · ${f.p} g eiwit` : 'niets ingegeven'));
    })));
  }
  page.append(h('p', { class: 'hint' }, `Kcal en eiwit zijn schattingen, zeker bij zelf opgezochte maaltijden. Daarom telt een dag tot ${Math.round((OVER - 1) * 100)} % boven je doel nog als "ok". Kijk vooral naar de trend over meerdere weken en naar je gewicht.`));
  return page;
}
