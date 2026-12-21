import { h, icon, nl, toast, foodTabs, weekHead, choiceSheet } from '../ui.js';
import * as fs from '../nutrition/food-store.js';
import { SLOTS, SLOT_LABELS, recipeById, dayTotals, prepSessions, entryMacros, freeCount, familyOption, FREE_KCAL } from '../nutrition/planner.js';
import { mondayOf, addDays, dayName, dayIndex, shortDate, parse, today } from '../dates.js';
import { recipeLink, prepLines } from './recipes.js';
import { RECIPES } from '../data/recipes.js';
import { renderFreeWeek, recipeSheet } from './free.js';

/** Voorbije week waarvoor nooit een menu gemaakt werd. */
export const noMenu = () => h('div', { class: 'card muted' }, 'Geen weekmenu voor deze week.');

export function renderWeek(rerender, mondayParam) {
  if (fs.isFree()) return renderFreeWeek(rerender, mondayParam);
  const todayIso = today();
  const thisMonday = mondayOf(todayIso);
  const monday = mondayParam || thisMonday;
  const plan = fs.ensurePlan(monday);
  if (!plan) return h('div', { class: 'page' }, foodTabs('#/week'), weekHead(monday, thisMonday), noMenu());
  const t = fs.currentTargets();
  const sessions = prepSessions(plan);

  const page = h('div', { class: 'page' },
    foodTabs('#/week'),
    weekHead(monday, thisMonday),
    sessions.length ? h('div', { class: 'card prep-card' },
      h('div', { class: 'row-title' }, icon('box', 'accent'), h('b', {}, 'Meal prep')),
      sessions.map((s) => h('div', { class: 'prep-group' },
        h('div', { class: 'small muted' }, s.when === 'zondag'
          ? `Zondag ${shortDate(addDays(monday, -1))} koken voor ma–wo${s.minutes ? ` · ± ${s.minutes} min` : ''}` : `Woensdag ${shortDate(addDays(monday, 2))} koken voor wo–za${s.minutes ? ` · ± ${s.minutes} min` : ''}`),
        prepLines(s, monday)))) : null,
    h('div', { class: 'btn-row' },
      h('a', { class: 'btn primary', href: `#/boodschappen/${monday}` }, icon('cart'), 'Boodschappen'),
      h('button', {
        class: 'btn ghost',
        onclick: () => {
          const act = (rest, msg) => () => { fs.regeneratePlan(monday, rest); toast(msg); rerender(); };
          choiceSheet('Ander menu', [
            { title: 'Enkel donderdag – zondag', sub: 'Maandag–woensdag, de meal prep van zondag en je eerste boodschappen blijven. Nieuw: meal prep woensdag, do–zo en de boodschappen "Di / wo".', onClick: act(true, 'Do–zo vernieuwd') },
            { title: 'Hele week', sub: 'Alles nieuw, ook de boodschappenlijst. Afgevinkte maaltijden blijven bewaard.', onClick: act(false, 'Nieuw weekmenu gemaakt') },
            fs.canUndo(monday) ? { title: 'Vorige versie terugzetten', sub: 'Maakt de laatste wijziging (ander menu of ander gerecht) ongedaan, ook de boodschappenlijst.',
              onClick: () => { fs.undoPlan(monday); toast('Vorige versie teruggezet'); rerender(); } } : null,
          ]);
        },
      }, icon('refresh'), 'Ander menu')));

  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    const log = fs.dayLog(date);
    const tot = dayTotals(plan, date, log).planned;
    page.append(h('div', { class: `card day ${date === todayIso ? 'is-today' : ''}` },
      h('a', { class: 'day-head', href: `#/vandaag/${date}` },
        h('div', {}, h('b', {}, dayName(i)), h('span', { class: 'muted' }, ` ${parse(date).getDate()}`)),
        h('span', { class: 'muted small' }, `${nl(tot.kcal)} kcal · ${tot.p} g eiwit`)),
      SLOTS.filter((slot) => plan.days[date][slot]).map((slot) => line(plan, date, slot, log, rerender))));
  }
  page.append(h('p', { class: 'hint' },
    `Doel: ${nl(t.kcal)} kcal en ${t.protein} g eiwit per dag. Met de pijltjes wissel je een maaltijd of maak je ze vrij (pizza, restaurant, ...). ${freeCount(plan)} vrije maaltijden deze week.`));
  return page;
}

function line(plan, date, slot, log, rerender) {
  const e = plan.days[date][slot];
  const label = h('span', { class: 'slot' }, slot.startsWith('snack') ? 'Snack' : SLOT_LABELS[slot]);
  if (e.family) {
    return h('div', { class: `day-line ${log.eaten?.[slot] ? 'eaten' : ''}` }, label, h('a', { class: 'name', href: `#/vandaag/${date}` },
      icon('heart', 'tiny'), ` Bij familie: ${familyOption(log.family).name.toLowerCase()}`, h('span', { class: 'muted small' }, ` ± ${nl(entryMacros(plan, e, log).kcal)}`)), h('span'));
  }
  if (e.office) return h('div', { class: 'day-line' }, label, h('span', { class: 'name muted' }, icon('office', 'tiny'), ' Kantoor: buiten de deur'), h('span'));
  const eaten = !!log.eaten?.[slot];
  const btn = h('button', { class: 'icon-btn small-btn', 'aria-label': 'Wijzig', onclick: () => mealSheet(plan, date, slot, rerender) }, icon('swap'));
  if (e.free) {
    return h('div', { class: `day-line ${eaten ? 'eaten' : ''}` }, label,
      h('a', { class: 'name', href: `#/vandaag/${date}` }, eaten ? icon('check', 'tiny accent') : null, 'Vrije maaltijd',
        h('span', { class: 'tag' }, 'vrij'), h('span', { class: 'muted small' }, ` ± ${nl(FREE_KCAL)}`)), btn);
  }
  const r = recipeById(e.recipe);
  return h('div', { class: `day-line ${eaten ? 'eaten' : ''}` }, label,
    h('a', { class: 'name', href: recipeLink(r.id, e.factor) },
      eaten ? icon('check', 'tiny accent') : null, r.name, e.batch ? h('span', { class: 'tag' }, 'prep') : null,
      h('span', { class: 'muted small' }, ` ${nl(entryMacros(plan, e, log).kcal)}`)),
    slot.startsWith('snack') || slot === 'ontbijt'
      ? h('button', { class: 'icon-btn small-btn', 'aria-label': 'Wissel', onclick: () => recipeSheet(plan, date, slot, rerender) }, icon('swap'))
      : btn);
}

/** Keuze bij een hoofdmaaltijd: ander gerecht, vrije maaltijd of terug in het menu. */
function mealSheet(plan, date, slot, rerender) {
  const e = plan.days[date][slot];
  const act = (fn, msg) => () => { fn(); toast(msg); rerender(); };
  const free = freeCount(plan);
  choiceSheet(`${dayName(dayIndex(date))} ${SLOT_LABELS[slot].toLowerCase()}`, e.free ? [
    { title: 'Terug in het menu', sub: 'Je eet hier toch het geplande gerecht.', onClick: act(() => fs.toggleFree(plan.monday, date, slot, false), 'Terug in het menu') },
  ] : [
    { title: 'Ander gerecht', sub: e.batch ? 'Alle porties van deze meal prep wisselen mee.' : 'Een ander recept voor deze maaltijd.',
      onClick: act(() => fs.swap(plan.monday, date, slot), e.batch ? 'Meal prep gewisseld (alle porties)' : 'Gewisseld') },
    { title: 'Zelf kiezen', sub: e.batch ? 'Kies welk gerecht je kookt; alle porties en de boodschappen passen zich aan.' : 'Kies zelf welk gerecht je hier eet.',
      onClick: () => pickSheet(plan, date, slot, rerender) },
    { title: 'Vrije maaltijd', sub: `Pizza, restaurant, friet, ... Deze week al ${free} vrij${e.batch ? '; je kookt één portie minder' : ''}.`,
      onClick: act(() => fs.toggleFree(plan.monday, date, slot, true), 'Vrije maaltijd gepland') },
  ]);
}

/** Zelf een gerecht kiezen (bij meal prep enkel gerechten die zich lenen tot voorkoken). */
function pickSheet(plan, date, slot, rerender) {
  const e = plan.days[date][slot];
  const list = RECIPES.filter((r) => r.type === 'hoofd' && r.id !== e.recipe && (!e.batch || r.mealprep))
    .sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  choiceSheet(e.batch ? 'Meal prep: kies gerecht' : 'Kies gerecht', list.map((r) => ({
    title: r.name, sub: r.minutes ? `± ${r.minutes} min` : '',
    onClick: () => { fs.swap(plan.monday, date, slot, r.id); toast(e.batch ? 'Meal prep aangepast (alle porties)' : 'Gerecht aangepast'); rerender(); },
  })));
}
