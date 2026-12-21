import { h, icon, nl, pageHead, listRow, progress, sheet, numInput, submit } from '../ui.js';
import * as fs from '../nutrition/food-store.js';
import * as ts from '../training/training-store.js';
import { ACTIVITIES, workoutName } from '../training/library.js';
import { mondayOf, dayIndex, longDate, addDays, today, holiday } from '../dates.js';
import { dayCard, activitySheet, complaintsCard } from './training.js';
import { freeFood, treatCard } from './free.js';
import { reviewMonday } from './review.js';
import * as ms from '../measure-store.js';
import * as store from '../store.js';

/** Rij voor een maaltijd of activiteit: [vinkje] tekst [pijltje of verwijderknop]. target = href, functie of { remove }; `remove` = ook verwijderknop naast een link */
export function row({ check, slot, name, meta, target, done, remove = target?.remove, action }) {
  const body = [slot ? h('div', { class: 'meal-slot' }, slot) : null, h('div', { class: 'meal-name' }, name), h('div', { class: 'meal-meta' }, meta)];
  return h('div', { class: `meal ${done ? 'done' : ''}` }, check,
    typeof target === 'string' ? h('a', { class: 'meal-body', href: target }, body)
      : typeof target === 'function' ? h('button', { class: 'meal-body', onclick: target }, body)
        : h('div', { class: 'meal-body' }, body),
    action, remove ? h('button', { class: 'icon-btn', 'aria-label': 'Verwijderen', onclick: remove }, icon('x')) : icon('chevronR', 'muted'));
}

export function renderToday(rerender, dateParam) {
  const date = dateParam || today();
  const redo = (fn) => () => { fn(); rerender(); };

  const page = h('div', { class: 'page' },
    pageHead(date === today() ? 'Vandaag' : 'Dag', [longDate(date), holiday(date)].filter(Boolean).join(' · '), `#/vandaag/${addDays(date, -1)}`, `#/vandaag/${addDays(date, 1)}`));
  // in de kijker: back-up nodig, weegdag (nog niet gemeten) en weekevaluatie (zondag en maandag)
  const spot = date === today() && [
    store.backupDue(store.get(), date) && listRow('#/profiel', 'Tijd voor een back-up', 'Je gegevens staan enkel op dit toestel. Profiel → Exporteren', icon('download', 'accent')),
    dayIndex(date) === ms.weighDay() && !ms.weekWeight(mondayOf(date)).measured
      && listRow('#/metingen', 'Weegdag', '\'s Ochtends na het toilet, vóór je eet of drinkt', icon('chart', 'accent')),
    [6, 0].includes(dayIndex(date)) && listRow(`#/evaluatie/${reviewMonday(date)}`, 'Weekevaluatie',
      dayIndex(date) === 0 ? 'Hoe ging vorige week? Wat kan beter?' : 'Hoe ging deze week? Wat kan beter?', icon('chart', 'accent')),
  ].filter(Boolean);
  if (spot?.length) page.append(h('div', { class: 'card list-card' }, spot));

  // --- training ---
  const tday = ts.dayOn(date);
  const next = ts.training().plan.days.find((d) => d.date > date);
  page.append(h('h2', { class: 'section first' }, 'Training'),
    tday ? dayCard(tday, true, rerender) : h('div', { class: 'card' }, h('div', { class: 'tc-title' }, holiday(date) ? `${holiday(date)}: geen training` : 'Rustdag'),
      h('div', { class: 'meal-meta' }, next ? `Volgende training: ${longDate(next.date)} · ${workoutName(next.workout)}` : 'Herstel is ook training.')),
    ...ts.activitiesOn(date).map((a) => row({ name: ACTIVITIES[a.type].label, done: true,
      meta: `${a.minutes} min · ± ${nl(a.kcal)} kcal verbrand${a.replaces ? ' · vervangt de training' : ''}`,
      target: { remove: redo(() => ts.removeActivity(a.id)) } })),
    actions(date, tday, rerender),
    date <= today() ? h('div', { class: 'card list-card' }, stepsRow(date, rerender)) : '');
  page.append(...freeFood(date, rerender), treatCard(date, rerender) || '');
  return page;
}

/** Klacht (vandaag) en andere sport: naast elkaar zolang er geen klacht is, anders de klachtenkaart. */
function actions(date, tday, rerender) {
  const sport = (cls) => h('button', { class: `btn ghost ${cls}`, onclick: () => activitySheet(date, rerender) }, icon('heart'), 'Sport gedaan');
  const c = date === today() ? complaintsCard(date, tday, rerender) : null;
  if (c?.tagName !== 'BUTTON') return h('div', {}, c, sport('wide'));
  c.classList.remove('wide');
  return h('div', { class: 'btn-row' }, c, sport(''));
}

/** Stappen van die dag t.o.v. je doel, met het weekgemiddelde; tik = ingeven (uit de app Gezondheid). */
function stepsRow(date, rerender) {
  const goal = fs.stepGoal(), steps = fs.dayLog(date).steps;
  const week = [...Array(7)].map((_, i) => fs.dayLog(addDays(mondayOf(date), i)).steps).filter((n) => n != null);
  const avg = week.length > 1 ? ` · gem. deze week ${nl(week.reduce((a, b) => a + b, 0) / week.length)}` : '';
  return h('button', { class: 'ex-row', onclick: () => stepsSheet(date, steps, goal, rerender) }, icon('chart', 'accent'),
    h('div', { class: 'ex-main' }, h('div', { class: 'ex-name' }, steps == null ? 'Stappen ingeven' : `${nl(steps)} stappen`),
      h('div', { class: 'meal-meta' }, `Doel ${nl(goal)}${avg}`), steps != null ? progress(steps / goal) : null),
    icon('chevronR', 'muted'));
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
