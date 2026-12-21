// Mijn producten: wat je eerder ingaf of online vond (Recent, Snel toevoegen) aanpassen, verwijderen of toevoegen.
import { h, icon, nl, toast, back, pageHead, sheet, segmented, submit } from '../ui.js';
import { foodFields } from './free.js';
import * as fs from '../nutrition/food-store.js';
import { row } from './today.js';

export function renderMyFoods(rerender) {
  const list = fs.recentFoods();
  return h('div', { class: 'page' }, back(), pageHead('Profiel', 'Mijn producten'),
    h('p', { class: 'small muted' }, 'Wat je eerder ingaf of online vond. Deze lijst verschijnt bij Recent en Snel toevoegen. Tik om aan te passen.'),
    h('button', { class: 'btn primary wide', onclick: () => editor(null, rerender) }, icon('plus'), 'Nieuw product'),
    list.length ? list.map((x, i) => row({ name: x.name,
      meta: `${nl(x.k)} kcal${x.p ? ` · ${x.p} g eiwit` : ''} ${x.per ? 'per 100 g' : 'per portie'}`,
      target: () => editor(i, rerender),
      remove: () => { if (confirm(`"${x.name}" verwijderen uit je producten? Wat je al at, blijft staan.`)) { fs.removeMyFood(i); rerender(); } } }))
      : h('p', { class: 'muted' }, 'Nog geen eigen producten. Ze komen er vanzelf bij als je eten ingeeft.'));
}

/** Onderblad om een product aan te passen (`index`) of toe te voegen (null). */
function editor(index, rerender) {
  const x = index == null ? {} : fs.recentFoods()[index];
  let per = !!x.per;
  const f = foodFields({ name: x.name, kcal: x.k, p: x.p }, 'Naam', 'bv. proteïnepudding');
  const err = h('div', { class: 'error' });
  const close = sheet(index == null ? 'Nieuw product' : 'Product aanpassen', h('div', { class: 'form' },
    f.fields,
    h('div', { class: 'label' }, 'Waarden', segmented([[false, 'per portie'], [true, 'per 100 g']], (v) => per === v, (v) => { per = v; })), err,
    submit('Bewaren', err, () => { fs.saveMyFood(index, { ...f.value(), per }); close(); toast('Bewaard'); rerender(); })));
}
