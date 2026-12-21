// Kalender: per dag bolletjes voor training, andere sport en eten, plus je gewicht op weegdagen. Tik = die dag.
import { h, nl, pageHead, tile, WEEKDAYS } from '../ui.js';
import * as ts from '../training/training-store.js';
import * as fs from '../nutrition/food-store.js';
import * as ms from '../measure-store.js';
import { monthGrid, shiftMonth, foodMark, monthStats } from '../calendar.js';
import { signedKg } from '../measure.js';
import { parse, monthTitle, today, holiday } from '../dates.js';
import { trainingTabs } from './training.js';

export function renderCalendar(ymParam) {
  const now = today();
  const ym = ymParam || now.slice(0, 7);
  const weights = new Map(ms.measurements().map((m) => [m.date, m.weight]));
  const info = (date) => ({ date, training: ts.statusOn(date), sport: ts.activitiesOn(date).filter((a) => !a.replaces).length,
    food: date <= now ? foodMark(fs.intake(date)) : null, weight: weights.get(date) ?? null });
  const weeks = monthGrid(ym).map((w) => w.map(info));
  const st = monthStats(weeks.flat().filter((d) => d.date.startsWith(ym)), now);
  const dot = (cls) => h('span', { class: `cal-dot ${cls}` });

  return h('div', { class: 'page' },
    trainingTabs('#/kalender'),
    pageHead('Kalender', monthTitle(ym), `#/kalender/${shiftMonth(ym, -1)}`, `#/kalender/${shiftMonth(ym, 1)}`),
    h('div', { class: 'stats-row' },
      tile(`${st.done}/${st.planned}`, 'trainingen'),
      tile(`${st.ok}/${st.logged}`, 'dagen binnen budget'),
      tile(st.weight == null ? (st.sport ? st.sport : '–') : signedKg(st.weight), st.weight == null ? 'keer gesport' : 'gewicht')),
    h('div', { class: 'card cal' },
      WEEKDAYS.map(([, l]) => h('div', { class: 'cal-head' }, l)),
      weeks.flat().map((d) => h('a', { class: `cal-day ${d.date.startsWith(ym) ? '' : 'out'} ${d.date === now ? 'today' : ''} ${holiday(d.date) ? 'holiday' : ''}`, href: `#/vandaag/${d.date}`, title: holiday(d.date) || null },
        h('span', { class: 'cal-num' }, parse(d.date).getDate()),
        h('span', { class: 'cal-dots' },
          d.training && d.training !== 'planned' ? dot(`st-${d.training}`) : d.training ? dot('st-planned') : null,
          d.sport ? dot('sport') : null,
          d.food ? dot(`food-${d.food}`) : null),
        d.weight != null ? h('span', { class: 'cal-kg' }, nl(d.weight, 1)) : null))),
    h('div', { class: 'card cal-legend small muted' },
      h('span', {}, dot('st-done'), 'training gedaan'), h('span', {}, dot('st-missed'), 'gemist'), h('span', {}, dot('st-planned'), 'gepland'),
      h('span', {}, dot('sport'), 'andere sport'), h('span', {}, dot('food-ok'), 'eten binnen budget'), h('span', {}, dot('food-over'), 'erboven'),
      h('span', {}, h('b', {}, '75,0'), ' gewicht (kg)'), h('span', {}, h('span', { class: 'cal-feast' }), 'feestdag (geen training)')),
    h('p', { class: 'hint' }, 'Tik op een dag om te zien wat je die dag trainde en at.'));
}
