// Vrije modus: eten zelf ingeven t.o.v. een dagbudget; het weekmenu blijft als voorstel.
import { h, icon, kcalP, kindArt, energyCard, progress, nl, sheet, toast, titleHead, dayStrip, weekName, SWIPE_HINT, actionTile, tileGrid, choices, segmented, decimal, numInput, submit, toggleIn } from '../ui.js';
import * as fs from '../nutrition/food-store.js';
import * as ts from '../training/training-store.js';
import { MEALS, unitsFor, SNACK_MAX, recount, treats, treatKcal, treatNudge, mealAt, freeBudget, freeTotals, matchFoods, portion, dayAllowance, suggest, mealFor, stomachTips, estimate, ESTIMATE_KINDS, ESTIMATE_SIZES, ESTIMATE_EXTRAS } from '../nutrition/free.js';
import { SLOTS, SLOT_LABELS, recipeById, entryMacros, recipeMacros, available, piecesOf, eatenPortion, PORTION_SIZES, recipeFoods } from '../nutrition/planner.js';
import { recipeLink } from './recipes.js';
import { searchProducts } from '../nutrition/off.js';
import { QUICK_FOODS } from '../data/quick-foods.js';
import { mondayOf, dayName, today, dayIndex, shortDate } from '../dates.js';
import { row } from './today.js';

const MEAL_KIND = { ontbijt: 'ontbijt', middag: 'prep', avond: 'vers', tussendoor: 'snack' }; // kleur en icoon per maaltijd

/** Wat je die dag at als rijen (tik = aanpassen), per maaltijd. */
function eatenRows(date, rerender) {
  const items = fs.dayLog(date).food || [];
  const rows = MEALS.flatMap(([key, label]) => items.map((x, i) => [x, i]).filter(([x]) => (x.meal || 'tussendoor') === key)
    .map(([x, i]) => row({ check: kindArt(MEAL_KIND[key]), slot: label, name: x.name, done: true, meta: kcalP(x),
      target: () => editSheet(date, i, rerender), remove: () => { fs.removeFood(date, i); rerender(); } })));
  return rows;
}

/** Deel "Voeding" van Vandaag in de vrije modus. */
export function freeFood(date, rerender, tiles) {
  const t = fs.currentTargets();
  const items = fs.dayLog(date).food || [];
  const b = freeBudget(t, ts.movementOn(date));
  const a = dayAllowance(fs.freeWeekOf(mondayOf(date)).rows, date);
  const tot = freeTotals(items);
  const left = a.kcal - tot.kcal;
  const snacks = treats(items);
  const done = !!fs.dayLog(date).done;
  const meal = date === today() ? mealNow() : 'avond';
  return [
    energyCard(tot.kcal, a.kcal, [['Eiwit', tot.p, t.protein, 'var(--purple)']], // koolhydraten en vet zijn niet altijd gekend
      b.bonus ? h('div', { class: 'small muted' }, `Inclusief +${nl(b.bonus)} kcal voor extra beweging (de helft van ${nl(b.burned)}).`) : null,
      a.adj ? h('div', { class: 'small muted' }, `${a.adj < 0 ? '−' : '+'}${nl(Math.abs(a.adj))} kcal omdat je eerder deze week ${a.adj < 0 ? 'meer' : 'minder'} at dan je budget.`) : null,
      snacks > SNACK_MAX && !fs.foodSettings().treat ? h('div', { class: 'small warn' }, `${snacks} keer snoep, chips of koek vandaag: probeer hoogstens ${SNACK_MAX}. Een pudding, een boterham met hesp of een glas chocomelk mag gerust.`) : null,
      eatenRows(date, rerender)),
    tiles,
    stomachCard(items),
    done ? dayDone(date, left, rerender) : quickCard(date, meal, rerender),
    h('button', { class: 'btn primary wide', onclick: () => foodSheet(date, rerender) }, icon('plus'), 'Eten toevoegen'),
    items.length && !done ? h('button', { class: 'btn ghost wide', onclick: () => { fs.setDayDone(date, true); toast('Dag afgesloten'); rerender(); } },
      icon('check'), 'Dag volledig ingegeven') : null,
    done ? null : suggestions(date, items, left, rerender),
    h('p', { class: 'hint' }, items.length ? 'Een uitschieter is geen ramp: de rest van de week schuift je budget een beetje mee.' : 'Geef in wat je eet: zoek in de lijst, online, of vul zelf in.'),
  ].flat(Infinity).filter(Boolean);
}

/** Getal vet in een voorbeeldvak. */
const showKcal = (el, m) => el.replaceChildren(h('b', {}, nl(m.kcal)), ` kcal · ${m.p || 0} g eiwit`);

/** Maaltijd die past bij het huidige uur. */
const mealNow = () => { const n = new Date(); return mealAt(n.getHours() + n.getMinutes() / 60); };

/** Voedingsmiddel met één tik toevoegen (standaardportie, zoals in het zoekblad); beide modi. */
function quickAdd(date, x, meal, rerender) {
  const unit = x.u || 'g';
  const item = portion(x, x.per && unit === 'g' ? x.g || 100 : x.n || 1, unit);
  fs.addFood(date, item, meal, x);
  toast(`Toegevoegd: ${item.name}`); rerender();
}

/** Alles om in te zoeken: recent, veelgegeten en de gerechten van de app (zonder dubbels). */
function searchable() {
  const recent = fs.recentFoods();
  return [...recent, ...[...QUICK_FOODS, ...recipeFoods()].filter((x) => !recent.some((r) => r.name === x.name))];
}

/** Snel toevoegen: wat je onlangs at of zoekt (ook gerechten van de app), met één tik. */
function quickCard(date, meal, rerender) {
  const recent = fs.recentFoods().slice(0, 8);
  const pills = h('div', { class: 'quick' });
  const show = (q) => {
    const list = q ? matchFoods(q, searchable()).slice(0, 12) : recent;
    pills.replaceChildren(...list.length ? list.map((x) => h('button', { class: 'pill-btn', onclick: () => quickAdd(date, x, meal, rerender) }, x.name))
      : [h('span', { class: 'small muted' }, q ? 'Niets gevonden. Probeer "Eten toevoegen" hieronder.' : 'Zoek iets of tik op "Eten toevoegen".')]);
  };
  // zoekveld blijft staan (iOS-toetsenbord), enkel de knoppen wisselen
  const search = h('input', { type: 'search', autocomplete: 'off', placeholder: 'Zoek: baguette, soep, kip, ...', enterkeyhint: 'search', oninput: () => show(search.value.trim()) });
  show('');
  return h('div', { class: 'card' },
    h('div', { class: 'row-title' }, icon('plus', 'accent'), h('b', {}, 'Snel toevoegen')),
    h('p', { class: 'small muted' }, `Eén tik = je gewone portie bij ${MEALS.find(([k]) => k === meal)[1].toLowerCase()}. Tik daarna op de rij om aan te passen.`),
    search, pills);
}

/** Gevoelige maag: korte tip als iets van vandaag zuur kan geven (nooit een verbod). */
function stomachCard(items) {
  const tips = fs.foodSettings().stomach ? stomachTips(items) : [];
  return tips.length ? h('div', { class: 'card tip' }, h('b', {}, 'Voor je maag '), tips.join(' ')) : null;
}

/** Afgesloten dag: kort resultaat en terug openen. */
function dayDone(date, left, rerender) {
  return h('div', { class: 'card' },
    h('div', { class: 'row-title' }, icon('check', 'accent'), h('b', {}, 'Dag afgesloten')),
    h('p', { class: 'small muted' }, left > 500 ? `${nl(left)} kcal onder je budget: veel te weinig eten houd je niet lang vol, eet gerust wat meer.` : left >= 0 ? `Binnen je budget (${nl(left)} kcal over).` : `${nl(-left)} kcal boven je budget: de komende dagen schuift je budget een beetje mee.`),
    h('button', { class: 'btn ghost', onclick: () => { fs.setDayDone(date, false); rerender(); } }, 'Dag weer openen'));
}

/** Voorstel uit het weekmenu voor wat nog niet gegeten is; afvinken = ingeven. */
function suggestions(date, items, left, rerender) {
  const plan = fs.ensurePlan(mondayOf(date));
  if (!plan) return null;
  const day = plan.days[date] || {};
  const log = fs.dayLog(date);
  const planned = SLOTS.filter((sl) => day[sl]).map((sl) => ({ slot: sl, name: !day[sl].free && recipeById(day[sl].recipe)?.name, kcal: entryMacros(plan, day[sl], log).kcal }));
  const s = suggest(planned, items, left, log.skip);
  const meal = (sl) => mealFor(sl, date === today() ? mealNow() : null);
  if (!s.slots.length) return null;
  const x = String(s.factor).replace('.', ',');
  return [h('h2', { class: 'section' }, 'Voorstel'),
    h('p', { class: 'small muted' }, `Enkel een idee, op maat van je budget: eet gerust iets anders of op een ander moment. Vink af wat je at, het kruisje haalt een voorstel weg. ${left <= 0 ? 'Je budget is op: neem enkel nog iets als je honger hebt, liefst iets lichts (pudding, boterham met hesp).'
      : s.factor < 1 ? `Porties iets kleiner (× ${x}) zodat je binnen je budget blijft.` : s.factor > 1 ? `Porties iets groter (× ${x}): je hebt nog ruimte.` : ''}`),
    h('div', { class: 'card' }, s.slots.map((sl) => {
      const e = day[sl];
      const r = e.recipe && !e.free && recipeById(e.recipe);
      const remove = () => { fs.skipSuggestion(date, sl); rerender(); };
      const label = [e.post ? 'Na de training' : SLOT_LABELS[sl], e.batch ? h('span', { class: 'tag' }, 'meal prep') : null];
      if (!r) return row({ slot: label, name: 'Vrij te kiezen', meta: `± ${nl(entryMacros(plan, e, log).kcal)} kcal`, target: () => foodSheet(date, rerender), remove });
      const m = entryMacros(plan, e, log);
      const k = (v) => Math.round(v * s.factor);
      const eat = (item) => { fs.addFood(date, item, meal(sl), null, sl); toast('Toegevoegd'); rerender(); };
      const sized = r.type === 'hoofd' || piecesOf(r, e.factor);
      const check = h('button', { class: 'check', 'aria-label': 'Gegeten', onclick: () => (sized ? portionSheet(r, (e.factor || 1) * s.factor, eat)
        : eat({ name: r.name, kcal: k(m.kcal), p: k(m.p), c: k(m.c), f: k(m.f) })) }, icon('check'));
      return row({ check, slot: label, name: r.name, meta: kcalP({ kcal: k(m.kcal), p: k(m.p) }),
        target: recipeLink(r.id, Math.round((e.factor || 1) * s.factor * 100) / 100), remove,
        action: h('button', { class: 'icon-btn', 'aria-label': 'Iets anders kiezen', onclick: () => recipeSheet(plan, date, sl, rerender) }, icon('swap')) });
    }))];
}

/** Ander voorstel kiezen voor een maaltijd (zelfde soort, favorieten bovenaan; baguette en soep enkel 's middags). */
function recipeSheet(plan, date, slot, rerender) {
  const e = plan.days[date][slot];
  const cur = recipeById(e.recipe);
  const list = available(fs.foodSettings(), date).filter((r) => r.type === cur.type && r.id !== cur.id
    && (e.post || !r.postWorkout) && (slot === 'middag' || !r.lunch))
    .sort((a, b) => !!b.prefer - !!a.prefer || !!b.postWorkout - !!a.postWorkout || a.name.localeCompare(b.name, 'nl'));
  const pick = (id) => () => { fs.swap(plan.monday, date, slot, id); close(); toast(e.batch ? 'Meal prep aangepast (alle porties)' : 'Aangepast'); rerender(); };
  const close = sheet(`Kies ${SLOT_LABELS[slot].toLowerCase()}`, h('div', {},
    e.batch ? h('p', { class: 'small muted' }, 'Dit is meal prep: alle porties van dit gerecht wisselen mee.') : null,
    choices([{ title: 'Verras me', sub: 'De app kiest iets anders.', onClick: pick(undefined) },
      ...list.map((r) => ({ title: r.name, sub: [cur.type === 'snack' ? `± ${nl(recipeMacros(r).kcal)} kcal` : r.minutes ? `± ${r.minutes} min` : '', r.prefer ? 'favoriet' : ''].filter(Boolean).join(' · '), onClick: pick(r.id) }))])));
}

/** − aantal +; `step(d)` past het aantal aan en geeft de tekst terug. */
function stepper(step, d) {
  const label = h('b', {}, step(0));
  const btn = (x, t) => h('button', { class: 'icon-btn', onclick: () => { label.textContent = step(x); } }, t);
  return h('div', { class: 'stepper' }, btn(-d, '−'), label, btn(d, '+'));
}

/**
 * Hoofdmaaltijd afvinken: hoeveel je at t.o.v. de geplande portie en, bij een gerecht per stuk (wraps), het aantal
 * stuks + kcal van één stuk volgens je verpakking (onthouden). `add(item)` bewaart; vrije modus (voorstel) en weekmenu.
 */
function portionSheet(r, factor, add) {
  const pc = piecesOf(r, factor);
  let size = 1, n = pc?.n, kcal = pc && (fs.pieceKcal(pc.id) ?? pc.kcal), airfryer = fs.usesAirfryer();
  const item = () => eatenPortion(fs.withAmounts(r), factor, { size, n, kcal, airfryer }); // eigen hoeveelheden (Recept) tellen mee
  const preview = h('div', { class: 'big-note' }), err = h('div', { class: 'error' });
  const show = () => showKcal(preview, item());
  const num = pc && numInput(kcal, 'kcal');
  num?.addEventListener('input', () => { kcal = decimal(num.value) || 0; show(); });
  show();
  const close = sheet(r.name, h('div', { class: 'form' },
    h('div', { class: 'label' }, pc ? 'Hoeveel vulling?' : 'Hoeveel at je?', segmented(PORTION_SIZES, (v) => v === size, (v) => { size = v; show(); })),
    pc ? [h('div', { class: 'label' }, `Aantal ${pc.many}`, stepper((d) => { n = Math.max(1, n + d); show(); return `${n} ${n === 1 ? pc.one : pc.many}`; }, 1)),
      h('label', {}, `Kcal per ${pc.one} (zie verpakking)`, num)] : null,
    r.orAirfryer ? h('div', { class: 'label' }, 'Gebakken in', segmented([[false, 'Pan (olie)'], [true, 'Airfryer']], (v) => v === airfryer, (v) => { airfryer = v; show(); })) : null,
    h('p', { class: 'small muted' }, factor === 1 ? 'Gepland = een gewone portie.'
      : `Gepland = ${factor < 1 ? 'iets kleiner' : 'iets groter'} dan een gewone portie (× ${String(Math.round(factor * 100) / 100).replace('.', ',')}), passend bij je dagdoel.`),
    preview, err,
    submit('Gegeten', err, () => {
      if (pc && !(kcal > 0 && kcal < 1000)) throw new Error(`Geef de kcal van één ${pc.one} in.`);
      if (pc) fs.setPieceKcal(pc.id, kcal);
      if (r.orAirfryer) fs.setAirfryer(airfryer);
      close(); add(item());
    })));
}

/** Ingegeven eten aanpassen: naam, kcal, eiwit, de maaltijd en bij iets per stuk (boterhammen) het aantal: kcal en eiwit rekenen mee. */
function editSheet(date, index, rerender) {
  const x = fs.dayLog(date).food?.[index];
  if (!x) return;
  let meal = x.meal || 'tussendoor', n = x.n;
  const f = foodFields(x);
  const count = x.count && n ? h('div', { class: 'label' }, `Aantal ${x.count[1]}`, stepper((d) => {
    if (d && n + d >= 1) {
      const y = recount({ name: f.inputs.name.value, kcal: decimal(f.inputs.kcal.value) || 0, p: decimal(f.inputs.p.value) || 0, n }, n + d);
      n = y.n; f.inputs.name.value = y.name; f.inputs.kcal.value = String(y.kcal); f.inputs.p.value = y.p ? String(y.p) : '';
    }
    return `${n} ${n === 1 ? x.count[0] : x.count[1]}`;
  }, 1)) : null;
  const err = h('div', { class: 'error' });
  const close = sheet('Aanpassen', h('div', { class: 'form' },
    h('div', { class: 'label' }, 'Maaltijd', segmented(MEALS, (m) => meal === m, (m) => { meal = m; })),
    count, f.fields, err,
    submit('Bewaren', err, () => { fs.updateEaten(date, index, { ...f.value(), ...(n ? { n } : {}) }, meal); close(); toast('Aangepast'); rerender(); })));
}

/** Velden naam, kcal en eiwit (zelf invullen, aanpassen, eigen product); `value()` = { name, kcal, p } zoals ingetypt. */
export function foodFields(x = {}, label = 'Wat', placeholder = '') {
  const name = h('input', { type: 'text', placeholder, value: typeof x.name === 'string' ? x.name : '' });
  const kcal = numInput(x.kcal ?? '', 'kcal'), p = numInput(x.p || '', 'optioneel');
  return { fields: [h('label', {}, label, name), h('div', { class: 'two' }, h('label', {}, 'Kcal', kcal), h('label', {}, 'Eiwit (g)', p))],
    inputs: { name, kcal, p }, value: () => ({ name: name.value, kcal: kcal.value, p: p.value }) };
}

/**
 * Onderblad: zoeken (recent + lijst), online zoeken, portie kiezen of zelf invullen.
 */
export function foodSheet(date, rerender) {
  const v = { meal: date === today() ? mealNow() : 'avond' };
  const body = h('div');
  // zoekveld blijft in de pagina staan (anders sluit iOS bij elke letter het toetsenbord), enkel de resultaten wisselen
  const search = h('input', { type: 'search', autocomplete: 'off', placeholder: 'Zoek: chips, cola, friet, ...', enterkeyhint: 'search', oninput: () => list() });
  const results = h('div', { class: 'food-results' });
  const close = sheet('Eten toevoegen', h('div', { class: 'form' },
    h('div', { class: 'label' }, 'Maaltijd', segmented(MEALS, (m) => v.meal === m, (m) => { v.meal = m; if (body.contains(search)) list(); })), body));
  const add = (item, food) => {
    fs.addFood(date, item, v.meal, food);
    close(); toast('Toegevoegd'); rerender();
  };
  const sub = (x) => `${nl(x.k)} kcal${x.per ? ' per 100 g' : ''}${x.p ? ` · ${String(x.p).replace('.', ',')} g eiwit` : ''}`;
  const option = (x) => ({ title: x.name, sub: sub(x), onClick: () => amount(x) });
  const backBtn = () => h('button', { class: 'btn ghost', onclick: () => list() }, icon('back'), 'Terug');

  function list() {
    const q = search.value.trim();
    const recent = fs.recentFoods();
    const found = q ? matchFoods(q, searchable()).slice(0, 30) : null;
    if (!body.contains(search)) body.replaceChildren(search, results);
    results.replaceChildren(...[
      q || v.meal !== 'tussendoor' ? null : h('div', { class: 'label' }, 'Goede tussendoortjes', choices(QUICK_FOODS.filter((x) => x.ok).sort((a, b) => !!b.top - !!a.top).map(option))),
      q ? null : recent.length ? h('div', { class: 'label' }, 'Recent', choices(recent.slice(0, 8).map(option))) : null,
      h('div', { class: 'label' }, q ? `${found.length ? '' : 'Niets gevonden in de lijst. '}` : 'Veel gegeten', choices((found || QUICK_FOODS).map(option))),
      h('div', { class: 'btn-row' },
        q.length >= 2 ? h('button', { class: 'btn ghost', onclick: () => online(q) }, icon('search'), 'Online zoeken') : null,
        h('button', { class: 'btn ghost', onclick: () => manual(q) }, icon('plus'), 'Zelf invullen')),
      h('button', { class: 'btn ghost wide', onclick: () => guess() }, 'Weet niet wat erin zit? Schatten')].filter(Boolean));
  }

  async function online(q) {
    const status = h('p', { class: 'small muted' }, `Zoeken naar "${q}" ...`);
    body.replaceChildren(backBtn(), status);
    try {
      const hits = await searchProducts(q);
      if (!body.contains(status)) return; // intussen terug of gesloten
      status.textContent = hits.length ? 'Waarden per 100 g, bij de volgende stap kies je hoeveel gram.' : 'Niets gevonden. Probeer een ander woord of vul zelf in.';
      body.append(choices(hits.map(option)), h('button', { class: 'btn ghost wide', onclick: () => manual(q) }, icon('plus'), 'Zelf invullen'));
    } catch (e) { status.textContent = e.message; }
  }

  const amount = (food) => body.replaceChildren(backBtn(), ...amountForm(food, add));
  const manual = (q) => body.replaceChildren(backBtn(), ...manualForm(q, add));
  const guess = () => body.replaceChildren(backBtn(), h('p', { class: 'small muted' }, 'Wat was het ongeveer?'),
    choices(Object.entries(ESTIMATE_KINDS).map(([kind, e]) => ({ title: e.title, sub: e.sub, onClick: () => body.replaceChildren(backBtn(), ...estimateForm(kind, add)) }))));
  list();
}

/** Hoeveelheid kiezen: gram of eenheid (per 100 g) of porties met − en + (per halve portie, bv. ½ pizza; per stuk bij `count`, bv. wraps). */
function amountForm(food, add) {
  const preview = h('div', { class: 'big-note' });
  const err = h('div', { class: 'error' });
  const units = unitsFor(food), piece = units.find(([id]) => id === 'stuk');
  let unit = food.u || (piece ? 'stuk' : 'g');
  let n = food.per ? (unit === 'g' ? food.g : 1) : food.n || 1;
  const show = () => showKcal(preview, portion(food, n, unit));
  const num = numInput(n);
  num.addEventListener('input', () => { n = decimal(num.value) || 0; show(); });
  const d = food.count ? 1 : 0.5; // per stuk (wraps) of per halve portie
  const [one, many] = food.count || ['portie', 'porties'];
  const step = (x) => { n = Math.max(d, n + x); show(); return `${String(n).replace('.', ',')} ${n > 1 ? many : one}`; };
  return [h('h3', {}, food.name),
    food.per ? [h('div', { class: 'label' }, 'Eenheid', segmented(units.map(([id, one]) => [id, id === 'g' ? 'gram' : one]), (x) => unit === x,
      (x) => { unit = x; n = x === 'g' ? food.g : 1; num.value = String(n); show(); }, !!piece)),
    h('label', {}, 'Hoeveel', num),
    h('p', { class: 'small muted' }, `Sneetje ± 35 g, soeplepel ± 15 g, koffielepel ± 5 g${piece ? `, stuk ± ${piece[3]} g (zonder schil)` : ''}.`)]
      : stepper(step, d),
    preview, err,
    submit('Toevoegen', err, () => {
      if (!(n > 0)) throw new Error('Geef een hoeveelheid in.');
      add(portion(food, n, unit), food);
    })].flat();
}

/** Zelf invullen; de zoekterm is de voorlopige naam. */
/** Schatten zonder te weten wat erin zat: grootte + wat erbij zat → kcal en eiwit (naam en cijfers nog aan te passen). */
function estimateForm(kind, add) {
  const v = { size: 1, extras: [] };
  const preview = h('div', { class: 'big-note' });
  const show = () => showKcal(preview, estimate(kind, v.size, v.extras));
  const extra = (id) => {
    const b = h('button', { type: 'button', class: 'chip-btn', onclick: () => { v.extras = toggleIn(v.extras, id); b.classList.toggle('on'); show(); } }, ESTIMATE_EXTRAS[id].title);
    return b;
  };
  show();
  return [h('h3', {}, ESTIMATE_KINDS[kind].title),
    h('div', { class: 'label' }, 'Grootte', segmented(ESTIMATE_SIZES, (f) => v.size === f, (f) => { v.size = f; show(); })),
    h('div', { class: 'label' }, 'Erbij of erop', h('div', { class: 'chips' }, Object.keys(ESTIMATE_EXTRAS).map(extra))),
    preview,
    h('p', { class: 'small muted' }, 'Een schatting is goed genoeg: buitenshuis eten is meestal wat vetter, daarom eerder ruim geteld.'),
    h('button', { class: 'btn primary wide', onclick: () => add(estimate(kind, v.size, v.extras)) }, 'Toevoegen')];
}

function manualForm(q, add) {
  const f = foodFields({ name: q }, 'Wat', 'bv. broodje smos');
  const err = h('div', { class: 'error' });
  return [...f.fields, h('p', { class: 'small muted' }, 'Kcal staan op de verpakking. Twijfel je, schat dan iets hoger.'), err,
    submit('Toevoegen', err, () => add(f.value()))];
}

/** Eten-tab in de vrije modus: één dag met wat je at, en de week t.o.v. het budget; `dateParam` = maandag of een dag. */
export function renderFreeWeek(rerender, dateParam) {
  const thisMonday = mondayOf(today());
  const date = dateParam || today(), monday = mondayOf(date);
  const w = fs.freeWeekOf(monday);
  const logged = w.rows.filter((r) => r.logged).length;
  const day = w.rows.find((r) => r.date === date), eaten = eatenRows(date, rerender);
  return h('div', { class: 'page' },
    titleHead(weekName(monday, thisMonday)),
    dayStrip('week', date, (d) => (w.rows.find((r) => r.date === d).logged ? 'st-done' : '')),
    h('div', { class: 'card day' },
      h('a', { class: 'day-head', href: `#/vandaag/${date}` }, h('h2', {}, `${dayName(dayIndex(date))} ${shortDate(date)}`),
        h('span', { class: 'muted small' }, `${nl(day.eaten || 0)} / ${nl(day.budget)} kcal`)),
      eaten.length ? eaten : h('p', { class: 'muted' }, 'Nog niets ingegeven.')),
    tileGrid(actionTile('plus', 'Eten toevoegen', 'Wat at je?', () => foodSheet(date, rerender), 'lime'),
      actionTile('book', 'Recepten', 'Ideeën om te koken', '#/recepten', 'blue')),
    h('div', { class: 'card' }, h('h2', {}, 'De week'),
      logged ? [
        h('div', { class: 'big-note' }, 'Gemiddeld ', h('b', {}, nl(w.avg)), ` kcal per dag (budget ${nl(w.avgBudget)})`),
        h('p', { class: 'small muted' }, w.deficit > 0
          ? `Tekort deze week: ± ${nl(w.deficit)} kcal, dat is ± ${nl(w.fatGrams)} g vet (op ${logged} ingevulde ${logged === 1 ? 'dag' : 'dagen'}).`
          : 'Deze week at je gemiddeld meer dan je verbrandt. Geen ramp: een paar dagen iets minder en het komt goed.'),
        monday === thisMonday ? h('p', { class: 'small muted' }, `Om je weekdoel te halen: ± ${nl(dayAllowance(w.rows, today()).kcal)} kcal per dag vanaf vandaag (de voorstellen bij Vandaag passen zich aan).`) : null,
      ] : h('p', { class: 'muted' }, 'Nog niets ingegeven deze week.')),
    h('div', { class: 'card' }, w.rows.map((r, i) => h('a', { href: `#/vandaag/${r.date}`, style: { display: 'block' } },
      h('div', { class: 'bar' }, h('div', { class: 'bar-head' }, h('span', {}, dayName(i)),
        h('span', { class: 'muted' }, h('b', {}, r.logged ? nl(r.eaten) : '–'), ` / ${nl(r.budget)} kcal`)),
      progress(r.eaten / r.budget, r.eaten > r.budget ? 'var(--orange)' : 'var(--accent)'))))),
    h('p', { class: 'hint' }, `${SWIPE_HINT} Je eet wat je wil binnen je dagbudget. Extra sport of wandelen (bij Vandaag, "Sport gedaan") geeft je de helft extra.`));
}

/** Snoep en frisdrank (Profiel: ruimte per dag): wat je vandaag al nam, snelknoppen en na 2 weken een stapje lager. Beide modi. */
export function treatCard(date, rerender) {
  const s = fs.foodSettings();
  if (!s.treat) return null;
  const log = fs.dayLog(date);
  const used = treatKcal(log.food);
  const lower = date === today() ? treatNudge(s.treat, s.treatSince, date) : null;
  return h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Snoep en frisdrank'),
      h('span', { class: used > s.treat ? 'warn' : 'muted' }, `${nl(used)} / ${nl(s.treat)} kcal`)),
    progress(used / s.treat, used > s.treat ? 'var(--orange)' : 'var(--accent)'),
    h('p', { class: 'small muted' }, used > s.treat ? 'Meer dan je ruimte vandaag: geen probleem, morgen gewoon verder. Een glas water tussendoor helpt.'
      : 'Mag gerust, het zit in je dagdoel. Tik op wat je nam:'),
    h('div', { class: 'quick' }, QUICK_FOODS.filter((x) => x.sweet).map((x) => h('button', { class: 'pill-btn', onclick: () => quickAdd(date, x, 'tussendoor', rerender) }, x.name))),
    lower ? h('div', { class: 'tip' }, h('p', { class: 'small' }, `Al 2 weken aan ± ${nl(s.treat)} kcal. Klaar voor een stapje lager (± ${nl(lower)})? Rustig aan, niets moet.`),
      h('button', { class: 'btn ghost wide', onclick: () => { fs.setTreat(lower); toast('Stapje lager, goed bezig'); rerender(); } }, `Naar ± ${nl(lower)} kcal`)) : null);
}
