import { h, icon, chip, nl, kcalP, kindArt, KIND_ICONS, toast, backHead, macroTiles, toggleIn, infoBtn, stepper, sheet, segmented, choices, submit, numInput, decimal } from '../ui.js';
import * as store from '../store.js';
import { FOODS } from '../data/foods.js';
import { RECIPES } from '../data/recipes.js';
import { recipeById, recipeMacros, scaledIngredients, displayAmount, swapOptions, swapAmount } from '../nutrition/planner.js';
import * as fs from '../nutrition/food-store.js';
import { matchFoods } from '../nutrition/free.js';
import { row } from './today.js';
import { mondayOf, today } from '../dates.js';

export function recipeLink(id, factor = 1, portions = 1) {
  const q = [factor !== 1 && `f=${factor}`, portions !== 1 && `n=${portions}`].filter(Boolean);
  return `#/recept/${id}${q.length ? `?${q.join('&')}` : ''}`;
}

/** Soort recept voor kleur en icoon. */
const kindOf = (r) => (r.type !== 'hoofd' ? r.type : r.lunch ? 'prep' : 'vers');
const FILTERS = [ // [naam, filter, soort]
  ['Ontbijt', (r) => r.type === 'ontbijt', 'ontbijt'],
  ['Middag', (r) => r.lunch, 'prep'],
  ['Warm eten', (r) => r.type === 'hoofd' && !r.lunch, 'vers'],
  ['Snacks', (r) => r.type === 'snack', 'snack'],
];
let active = 0; // gekozen soort
let search = ''; // zoekterm (blijft staan bij terugkeren)
const recipeText = (r) => `${r.name} ${r.ingredients.map(([id]) => FOODS[id].n).join(' ')}`;
const excludedIds = () => store.get().food?.excluded || [];

/** Recepten per soort in één lijst; zoeken gaat door alle soorten. */
export function renderRecipes() {
  const excluded = excludedIds();
  const line = (r) => {
    const m = recipeMacros(r), off = excluded.includes(r.id);
    return row({ name: r.name, check: kindArt(kindOf(r)), meta: [`${kcalP(m)}${r.minutes ? ` · ${r.totalMinutes || r.minutes} min` : ''}`, off ? h('div', { class: 'warn' }, 'Wordt niet voorgesteld') : null],
      target: recipeLink(r.id), done: off });
  };
  // zoekveld blijft staan (anders sluit iOS bij elke letter het toetsenbord), enkel de lijst wisselt
  const list = h('div', { class: 'card day' });
  const chips = FILTERS.map(([label, , kind], i) => h('button', { class: `chip-btn k-${kind}`, onclick: () => { active = i; search = ''; input.value = ''; draw(); } }, icon(KIND_ICONS[kind]), label));
  const clear = h('button', { class: 'icon-btn small-btn search-clear', 'aria-label': 'Zoekterm wissen',
    onclick: () => { search = ''; input.value = ''; draw(); input.focus(); } }, icon('x'));
  const input = h('input', { type: 'search', autocomplete: 'off', placeholder: 'Zoek op naam of ingrediënt', enterkeyhint: 'search', value: search,
    oninput: () => { search = input.value; draw(); } });
  const draw = () => {
    const all = !!search.trim(), found = matchFoods(search, all ? RECIPES : RECIPES.filter(FILTERS[active][1]), recipeText);
    clear.hidden = !search;
    chips.forEach((c, i) => c.classList.toggle('on', !all && i === active));
    list.replaceChildren(h('div', { class: 'day-head' }, h('h2', { class: all ? '' : `k-${FILTERS[active][2]}` }, all ? 'Gevonden' : FILTERS[active][0]),
      h('span', { class: 'muted small' }, `${found.length} ${found.length === 1 ? 'recept' : 'recepten'}`)), ...found.map(line));
  };
  draw();
  return h('div', { class: 'page' }, backHead('Recepten', null, '#/week'),
    h('div', { class: 'search' }, icon('search'), input, clear),
    h('div', { class: 'chips scroll' }, chips),
    list);
}

/** Stap met de kookstand (inductie 1–14) in het vet. */
const stepText = (s) => s.split(/(stand \d+(?:–\d+)?)/).map((p, i) => (i % 2 ? h('b', { class: 'heat' }, p) : p));

/** "± 3 wortels" bij iets dat je in gram afweegt maar ook kan tellen. */
function pcHint(food, amount) {
  if (!food.pc || food.unit === 'stuk') return null;
  const n = Math.round((amount / food.pc[2]) * 2) / 2;
  return n >= 0.5 ? `± ${nl(n, n % 1 ? 1 : 0)} ${n > 1 ? food.pc[1] : food.pc[0]}` : null;
}

/** Onderblad bij een ingrediënt: zelf de hoeveelheid ingeven (gram of stuks) en/of vervangen door iets anders. */
function ingredientSheet(r, ing, i, factor, portions, done) {
  const { food } = ing;
  const units = [food.unit !== 'stuk' && ['g', food.unit === 'ml' ? 'ml' : 'gram'],
    (food.unit === 'stuk' || food.pc) && ['pc', food.unit === 'stuk' ? food.pieces || 'stuks' : food.pc[1]]].filter(Boolean);
  let unit = units[0][0];
  const per = () => (unit === 'pc' && food.unit !== 'stuk' ? food.pc[2] : 1); // ingegeven eenheid → gram/ml/stuks van het product
  const fmt = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
  const input = numInput(fmt(ing.amount));
  const planned = scaledIngredients({ ...r, exact: null }, factor, portions)[i].amount;
  const custom = fs.recipeAmounts(r.id)[ing.id] != null;
  const err = h('div', { class: 'error' });
  const finish = (msg) => { close(); if (msg) toast(msg); done(); };
  const base = r.base?.[i] || r.ingredients[i];
  const option = (x) => {
    const m = recipeMacros({ ...r, exact: null, ingredients: r.ingredients.map((e, j) => (j === i ? [x, swapAmount(base[0], x, base[1])] : e)) }, factor);
    return { title: FOODS[x].n, sub: `${x === ing.orig ? 'Origineel · ' : ''}${nl(m.kcal)} kcal · ${m.p} g eiwit per portie`,
      onClick: () => { fs.setSwap(r.id, ing.orig, ing.id, x); finish(`${FOODS[x].n} in de plaats van ${FOODS[ing.id].n}`); } };
  };
  const opts = [...(ing.orig !== ing.id ? [ing.orig] : []), ...swapOptions(ing.orig).filter((x) => x !== ing.id)];
  const best = opts.slice(0, ing.orig !== ing.id ? 4 : 3);
  const close = sheet(food.n, h('div', { class: 'form' },
    h('label', {}, `Hoeveel voor ${portions} ${portions === 1 ? 'portie' : 'porties'}?`, input),
    units.length > 1 ? segmented(units, (v) => v === unit, (v) => {
      const x = decimal(input.value);
      if (x > 0) input.value = fmt((x * per()) / (v === 'pc' && food.unit !== 'stuk' ? food.pc[2] : 1));
      unit = v;
    }) : null,
    h('p', { class: 'small muted' }, `Volgens het recept: ${displayAmount(ing.id, planned).qty}${pcHint(food, planned) ? ` (${pcHint(food, planned)})` : ''}. `,
      'Kcal en eiwit worden berekend met wat je ingeeft (bv. het hele pak van 235 g).'),
    err,
    submit('Bewaren', err, () => {
      const x = decimal(input.value);
      if (!(x > 0 && x < 10000)) throw new Error('Geef een hoeveelheid in.');
      fs.setAmount(r.id, ing.id, (x * per()) / portions);
      finish();
    }),
    custom ? h('button', { class: 'btn ghost wide', onclick: () => { fs.setAmount(r.id, ing.id, null); finish(); } }, 'Terug naar de hoeveelheid van het recept') : null,
    opts.length ? [h('h3', {}, ing.orig !== ing.id ? `Vervangt ${FOODS[ing.orig].n}` : 'Vervangen door'), choices(best.map(option)),
      opts.length > best.length ? h('details', { class: 'more' }, h('summary', {}, 'Meer keuze'), choices(opts.slice(best.length).map(option))) : null] : null));
}

export function renderRecipe(rerender, id, query) {
  const r = recipeById(id);
  if (!r) return h('div', { class: 'page' }, backHead('Recept niet gevonden'));
  const factor = Number(query.get('f')) || 1;
  let portions = Number(query.get('n')) || 1;
  const off = excludedIds().includes(r.id);
  const mine = fs.withAmounts(r), custom = mine !== r;

  const ingWrap = h('div');
  const portionLabel = h('b', {});
  const draw = () => {
    portionLabel.textContent = `${portions} ${portions === 1 ? 'portie' : 'porties'}`;
    ingWrap.replaceChildren(h('ul', { class: 'ingredients' }, scaledIngredients(mine, factor, portions).map((ing, i) => {
      const d = displayAmount(ing.id, ing.amount);
      const tip = FOODS[ing.id].tip;
      const own = mine.exact?.[ing.id] != null;
      const note = [r.optional?.includes(ing.id) && 'mag minder of weg', ing.orig !== ing.id && `i.p.v. ${FOODS[ing.orig].n}`, own && 'zelf ingegeven']
        .filter(Boolean).join(' · ');
      const body = [h('span', { class: 'qty' }, d.free ? 'naar smaak' : d.qty, pcHint(ing.food, ing.amount) ? h('span', { class: 'pc' }, pcHint(ing.food, ing.amount)) : null),
        h('span', { class: 'ing-name' }, d.name, note ? h('span', { class: `small ${own || ing.orig !== ing.id ? 'accent' : 'muted'}` }, ` (${note})`) : null)];
      return h('li', {}, d.free ? body : h('button', { class: 'ing-btn', onclick: () => ingredientSheet(mine, ing, i, factor, portions, rerender) },
        body, icon('chevronR', 'muted')), tip ? infoBtn(d.name, tip) : null);
    })));
  };
  const setPortions = (n) => { if (n >= 1 && n <= 8) { portions = n; draw(); } };
  draw();
  const source = r.source ? h('a', { class: 'btn ghost wide', href: r.source, target: '_blank', rel: 'noopener' }, icon('book'), `Origineel recept (${new URL(r.source).hostname.replace(/^www\./, '')})`)
    : h('a', { class: 'btn ghost wide', href: `https://www.google.com/search?q=${encodeURIComponent(`recept ${r.name}`)}`, target: '_blank', rel: 'noopener' }, icon('book'), 'Gelijkaardige recepten online');

  return h('div', { class: 'page recipe' }, backHead(r.name, { ontbijt: 'Ontbijt', hoofd: 'Hoofdgerecht', snack: 'Tussendoortje' }[r.type]),
    h('div', { class: 'chips' },
      r.minutes ? chip([icon('clock', 'tiny'), ` ${r.minutes} min${r.totalMinutes ? ` (totaal ${r.totalMinutes})` : ''}`]) : null,
      r.freezes ? chip([icon('snow', 'tiny'), ' kan in de vriezer']) : null,
      r.airfryer ? chip([icon('flame', 'tiny'), ' airfryer']) : null),
    h('div', { class: 'small muted' }, custom ? 'Per portie, met jouw hoeveelheden'
      : factor !== 1 ? `Per portie, aangepast aan jouw doel (× ${nl(factor, 2)})` : 'Per portie'),
    macroTiles(recipeMacros(mine, factor)),
    h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', {}, 'Ingrediënten'),
        stepper(portionLabel, (d) => setPortions(portions + d))),
      h('p', { class: 'small muted' }, 'Tik op een ingrediënt om zelf de hoeveelheid in te geven of het te vervangen.'),
      ingWrap,
      custom ? h('button', { class: 'btn ghost wide', onclick: () => { fs.resetAmounts(r.id); rerender(); } }, 'Hoeveelheden van het recept terugzetten') : null),
    h('div', { class: 'card' }, h('h2', {}, 'Bereiding'),
      h('p', { class: 'small muted' }, 'Stand = je inductievuur: 1 is het laagst, 14 het hoogst.'),
      h('ol', { class: 'steps' }, r.steps.map((s) => h('li', {}, stepText(s))))),
    r.tip ? h('div', { class: 'card tip' }, h('b', {}, 'Tip '), r.tip) : null,
    r.stomachTip && fs.foodSettings().stomach ? h('div', { class: 'card tip' }, r.stomachTip) : null,
    source,
    h('button', {
      class: 'btn ghost wide',
      onclick: () => {
        store.update((s) => { s.food = { ...s.food, excluded: toggleIn(s.food?.excluded || [], r.id) }; });
        fs.replanFromThisWeek(mondayOf(today()));
        toast(off ? 'Wordt terug voorgesteld' : 'Wordt niet meer voorgesteld');
        rerender();
      },
    }, off ? 'Terug voorstellen' : 'Niet meer voorstellen'));
}
