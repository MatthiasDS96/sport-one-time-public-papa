// Houding: werkhouding aan je bureau, houdingsoefeningen en begeleide routines in Rust.
import { h, icon, back, pageHead, listRow, sheet } from '../ui.js';
import { DESK_TIPS, POSTURE_EXERCISES } from '../posture.js';
import { byCode } from '../training/catalog.js';
import { DESK } from '../calm/calm.js';
import { duration } from './calm.js';

const lead = (ic) => h('span', { class: 'lvl' }, icon(ic, 'tiny'));

/** Oefening uit de catalogus → oefeningpagina; eigen oefening → uitleg in een onderblad. */
const exerciseRow = (e) => (e.code ? listRow(`#/oefening/${e.code}`, byCode(e.code).name, e.dose, lead('dumbbell'))
  : h('button', { class: 'ex-row', onclick: () => sheet(e.name, h('p', { class: 'sheet-text' }, `${e.how} (${e.dose})`)) },
    lead('dumbbell'), h('div', { class: 'ex-main' }, h('div', { class: 'ex-name' }, e.name), h('div', { class: 'meal-meta' }, e.dose)), icon('chevronR', 'muted')));

export function renderPosture() {
  return h('div', { class: 'page' }, back(), pageHead('Houding', 'Rechtop & los'),
    h('h2', { class: 'section' }, 'Aan je bureau'),
    h('div', { class: 'card' }, h('ul', { class: 'bullets small' }, DESK_TIPS.map((t) => h('li', {}, t)))),
    h('h2', { class: 'section' }, 'Oefeningen'),
    h('div', { class: 'card list-card' }, POSTURE_EXERCISES.map(exerciseRow)),
    h('p', { class: 'hint' }, 'Een paar keer per week, of een paar ervan als pauze tussendoor. Pijn of tintelingen? Stop en vraag raad aan een kinesitherapeut.'),
    h('h2', { class: 'section' }, 'Begeleid in Rust'),
    h('div', { class: 'card list-card' }, DESK.map((e) => listRow(`#/rust/${e.id}`, e.name, `${e.sub} · ${duration(e)}`, lead('leaf')))));
}
