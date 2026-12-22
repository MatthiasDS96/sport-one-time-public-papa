import { h, icon, nl, titleHead, dayStrip, actionTile, tileGrid, listRow, sheet, numInput, submit } from '../ui.js';
import * as fs from '../nutrition/food-store.js';
import * as ts from '../training/training-store.js';
import { ACTIVITIES } from '../training/library.js';
import { mondayOf, dayIndex, dayName, shortDate, longDate, addDays, today, holiday } from '../dates.js';
import { trainingHero, activitySheet, complaintsCard, complaintSheet } from './training.js';
import { freeFood, foodSheet, treatCard } from './free.js';
import { reviewMonday } from './review.js';
import * as ms from '../measure-store.js';
import * as store from '../store.js';

/** Rij voor een maaltijd of activiteit: [vinkje] tekst [kcal (`side`), pijltje of verwijderknop]. target = href, functie of { remove }; `remove` = ook verwijderknop naast een link */
export function row({ check, slot, name, meta, side, target, done, remove = target?.remove, action }) {
  const body = [slot ? h('div', { class: 'meal-slot' }, slot) : null, h('div', { class: 'meal-name' }, name), meta ? h('div', { class: 'meal-meta' }, meta) : null];
  return h('div', { class: `meal ${done ? 'done' : ''}` }, check,
    typeof target === 'string' ? h('a', { class: 'meal-body', href: target }, body)
      : typeof target === 'function' ? h('button', { class: 'meal-body', onclick: target }, body)
        : h('div', { class: 'meal-body' }, body),
    side != null ? h('span', { class: 'meal-side' }, side) : null, action, remove ? h('button', { class: 'icon-btn', 'aria-label': 'Verwijderen', onclick: remove }, icon('x')) : side == null && target ? icon('chevronR', 'muted') : null);
}

export function renderToday(rerender, dateParam) {
  const date = dateParam || today(), isToday = date === today();
  const redo = (fn) => () => { fn(); rerender(); };

  const page = h('div', { class: 'page' },
    titleHead(`${dayName(dayIndex(date))} ${shortDate(date)}`, holiday(date),
      h('button', { class: 'icon-btn plus', 'aria-label': 'Eten toevoegen', onclick: () => foodSheet(date, rerender) }, icon('plus'))),
    dayStrip('vandaag', date, (d) => { const st = ts.statusOn(d); return st ? `st-${st}` : ''; }));
  // in de kijker: back-up nodig, weegdag (nog niet gemeten) en weekevaluatie (zondag en maandag)
  const spot = isToday && [
    store.backupDue(store.get(), date) && listRow('#/profiel', 'Tijd voor een back-up', 'Je gegevens staan enkel op dit toestel. Profiel → Exporteren', icon('download', 'accent')),
    dayIndex(date) === ms.weighDay() && !ms.weekWeight(mondayOf(date)).measured
      && listRow('#/metingen', 'Weegdag', '\'s Ochtends na het toilet, vóór je eet of drinkt', icon('chart', 'accent')),
    [6, 0].includes(dayIndex(date)) && listRow(`#/evaluatie/${reviewMonday(date)}`, 'Weekevaluatie',
      dayIndex(date) === 0 ? 'Hoe ging vorige week? Wat kan beter?' : 'Hoe ging deze week? Wat kan beter?', icon('chart', 'accent')),
  ].filter(Boolean);
  if (spot?.length) page.append(h('div', { class: 'card list-card' }, spot));

  // --- training ---
  const complaints = isToday && complaintsCard(date, ts.dayOn(date), rerender);
  page.append(trainingHero(date, rerender), complaints || '',
    ...ts.activitiesOn(date).map((a) => row({ name: ACTIVITIES[a.type].label, done: true,
      meta: `${a.minutes} min · ± ${nl(a.kcal)} kcal verbrand${a.replaces ? ' · vervangt de training' : ''}`,
      target: { remove: redo(() => ts.removeActivity(a.id)) } })),
    tileGrid(
      date <= today() ? stepsTile(date, rerender) : null,
      actionTile('dumbbell', 'Sport gedaan', 'Telt mee in je week', () => activitySheet(date, rerender)),
      isToday && !complaints ? actionTile('info', 'Last van iets?', 'Pas training aan', () => complaintSheet(rerender)) : null));
  page.append(...freeFood(date, rerender), treatCard(date, rerender) || '');
  return page;
}

/** Stappen van die dag t.o.v. je doel, met het weekgemiddelde; tik = ingeven (uit de app Gezondheid). */
function stepsTile(date, rerender) {
  const goal = fs.stepGoal(), steps = fs.dayLog(date).steps;
  const week = [...Array(7)].map((_, i) => fs.dayLog(addDays(mondayOf(date), i)).steps).filter((n) => n != null);
  const avg = week.length > 1 ? `gemiddeld ${nl(week.reduce((a, b) => a + b, 0) / week.length)}` : '';
  return actionTile(steps >= goal ? 'check' : 'chart', steps == null ? 'Stappen' : `${nl(steps)} stappen`, avg || `doel ${nl(goal)}`, () => stepsSheet(date, steps, goal, rerender));
}

function stepsSheet(date, steps, goal, rerender) {
  const n = numInput(steps ?? '', 'bv. 7500'), g = numInput(goal);
  const int = (el) => (el.value.trim() ? Number(el.value.replace(/[.\s]/g, '')) : null); // 7.500 = 7500
  const err = h('div', { class: 'error' });
  const close = sheet('Stappen', h('div', { class: 'form' },
    h('label', {}, `Stappen op ${longDate(date)}`, n), h('label', {}, 'Doel per dag', g),
    h('p', { class: 'small muted' }, 'Neem het getal over uit de app Gezondheid (Bladeren → Activiteit → Stappen). Stappen helpen even goed als cardio om af te vallen en passen makkelijk in een kantoordag: trap in plaats van lift, wandeling tijdens de middagpauze, even rond na het eten.'),
    err, submit('Bewaren', err, () => { fs.setSteps(date, int(n), int(g)); close(); rerender(); })));
}
