import { h, icon, chip, nl, toast, foodTabs, back, pageHead, macroTiles, toggleIn, infoBtn, stepper, listRow, sheet, segmented, choices, submit, numInput, decimal } from '../ui.js';
import * as store from '../store.js';
import { FOODS } from '../data/foods.js';
import { RECIPES } from '../data/recipes.js';
import { recipeById, recipeMacros, scaledIngredients, displayAmount, prepSessions, prepPlan, swapOptions, swapAmount } from '../nutrition/planner.js';
import * as fs from '../nutrition/food-store.js';
import { matchFoods } from '../nutrition/free.js';

export function recipeLink(id, factor = 1, portions = 1) {
  const q = [factor !== 1 && `f=${factor}`, portions !== 1 && `n=${portions}`].filter(Boolean);
  return `#/recept/${id}${q.length ? `?${q.join('&')}` : ''}`;
}

/** Lijnen "recept · aantal porties" voor een meal-prepbeurt (Vandaag en Week). */
export const prepLines = (s, monday) => [...s.items.map((it) => h('a', { class: 'prep-line', href: recipeLink(it.recipe.id, it.batch.factor, it.portions) },
  h('span', {}, it.recipe.name), h('span', { class: 'pill' }, `${it.portions} porties`), icon('chevronR', 'muted'))),
  s.eggs ? h('div', { class: 'prep-line' }, h('span', {}, 'Eieren hard koken (8 min, laten schrikken)'), h('span', { class: 'pill' }, `${s.eggs} ${s.eggs === 1 ? 'stuk' : 'stuks'}`)) : null,
  h('a', { class: 'btn ghost prep-go', href: `#/mealprep/${monday}/${s.when}` }, icon('play', 'accent'), 'Werkwijze in één keer')];

const FILTERS = [
  ['alles', 'Alles', () => true],
  ['ontbijt', 'Ontbijt', (r) => r.type === 'ontbijt'],
  ['mealprep', 'Meal prep', (r) => r.type === 'hoofd' && r.mealprep],
  ['vers', 'Vers & weekend', (r) => r.type === 'hoofd' && r.fresh],
  ['snack', 'Tussendoor', (r) => r.type === 'snack'],
  ['kantoor', 'Meeneembaar', (r) => r.office],
];
let activeFilter = 'alles';
let search = ''; // zoekterm (blijft staan bij terugkeren)
const recipeText = (r) => `${r.name} ${r.ingredients.map(([id]) => FOODS[id].n).join(' ')}`;
const toggleCook = (id) => fs.setCook((c) => { c.ids = toggleIn(c.ids, id); });
const excludedIds = () => store.get().food?.excluded || [];

export function renderRecipes(rerender) {
  const excluded = excludedIds(), notEat = fs.foodSettings().notEat;
  const picked = fs.cookList().ids;
  const fn = FILTERS.find((f) => f[0] === activeFilter)[2];
  const card = (r) => {
    const m = recipeMacros(r);
    const off = excluded.includes(r.id), skip = !off && r.ingredients.find(([id]) => notEat.includes(id));
    const on = picked.includes(r.id);
    return h('div', { class: `recipe-card ${off || skip ? 'off' : ''}` },
      h('a', { class: 'recipe-link', href: recipeLink(r.id) },
        h('div', { class: `recipe-art t-${r.type}` }, icon(r.type === 'snack' ? 'heart' : r.mealprep ? 'box' : r.type === 'ontbijt' ? 'today' : 'flame')),
        h('div', {},
          h('div', { class: 'recipe-name' }, r.name),
          h('div', { class: 'meal-meta' }, `${nl(m.kcal)} kcal · ${m.p} g eiwit`, r.minutes ? ` · ${r.totalMinutes || r.minutes} min` : ''),
          off ? h('div', { class: 'small warn' }, 'Wordt niet voorgesteld') : skip ? h('div', { class: 'small warn' }, `Met ${FOODS[skip[0]].n}: eet je niet`) : null)),
      h('button', { class: `check ${on ? 'on' : ''}`, 'aria-label': on ? 'Van kooklijst halen' : 'Op kooklijst zetten',
        onclick: () => { toggleCook(r.id); rerender(); } }, icon('check')));
  };
  // zoekveld blijft staan (anders sluit iOS bij elke letter het toetsenbord), enkel de lijst wisselt
  const grid = h('div', { class: 'grid' });
  const clear = h('button', { class: 'icon-btn small-btn search-clear', 'aria-label': 'Zoekterm wissen', hidden: !search,
    onclick: () => { search = ''; input.value = ''; draw(); input.focus(); } }, icon('x'));
  const input = h('input', { type: 'search', autocomplete: 'off', placeholder: 'Zoek: scampi, pasta, rijst, ...', enterkeyhint: 'search', value: search,
    oninput: () => { search = input.value; draw(); } });
  const draw = () => {
    clear.hidden = !search;
    const found = matchFoods(search, RECIPES.filter(fn), recipeText);
    grid.replaceChildren(...(found.length ? found.map(card) : [h('p', { class: 'muted' }, 'Geen recepten gevonden.')]));
  };
  draw();
  return h('div', { class: 'page' },
    foodTabs('#/recepten'),
    pageHead(`${RECIPES.length} recepten`, 'Recepten'),
    h('div', { class: 'search' }, input, clear),
    h('div', { class: 'chips scroll' }, FILTERS.map(([key, label]) => h('button', {
      class: `chip-btn ${key === activeFilter ? 'on' : ''}`, onclick: () => { activeFilter = key; rerender(); },
    }, label))),
    picked.length ? h('div', { class: 'card' }, listRow('#/kooklijst', `${picked.length} ${picked.length === 1 ? 'recept' : 'recepten'} gekozen`,
      'Bekijk wat je moet kopen', icon('cart', 'accent')))
      : h('p', { class: 'small muted' }, 'Vink recepten aan om er een boodschappenlijst van te maken.'),
    grid);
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
  if (!r) return h('div', { class: 'page' }, back(), h('p', {}, 'Recept niet gevonden.'));
  const factor = Number(query.get('f')) || 1;
  let portions = Number(query.get('n')) || 1;
  const off = excludedIds().includes(r.id);
  const picked = fs.cookList().ids.includes(r.id);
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

  return h('div', { class: 'page recipe' }, back(),
    h('div', { class: `recipe-hero t-${r.type}` },
      h('div', { class: 'eyebrow' }, { ontbijt: 'Ontbijt', hoofd: 'Hoofdgerecht', snack: 'Tussendoortje' }[r.type]),
      h('h1', {}, r.name),
      h('div', { class: 'chips' },
        r.minutes ? chip([icon('clock', 'tiny'), ` ${r.minutes} min${r.totalMinutes ? ` (totaal ${r.totalMinutes})` : ''}`]) : null,
        r.mealprep ? chip([icon('box', 'tiny'), ` meal prep · ${r.keeps} dagen koelkast`], 'accent') : null,
        r.freezes ? chip([icon('snow', 'tiny'), ' kan in de vriezer']) : null,
        r.office ? chip([icon('office', 'tiny'), ' meeneembaar']) : null,
        r.airfryer ? chip([icon('flame', 'tiny'), ' airfryer']) : null,
        r.fresh ? chip('vers koken') : null)),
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
    h('button', { class: 'btn wide', onclick: () => { toggleCook(r.id); rerender(); } },
      icon(picked ? 'x' : 'cart'), picked ? 'Van kooklijst halen' : 'Op kooklijst zetten'),
    h('button', {
      class: 'btn ghost wide',
      onclick: () => {
        store.update((s) => { s.food = { ...s.food, excluded: toggleIn(s.food?.excluded || [], r.id) }; });
        toast(off ? 'Wordt terug voorgesteld' : 'Wordt niet meer voorgesteld in nieuwe weekmenu\'s');
        rerender();
      },
    }, off ? 'Terug voorstellen in weekmenu' : 'Niet meer voorstellen'));
}

/** Werkwijze voor een meal-prepbeurt: alle gerechten in één keer (#/mealprep/<maandag>/<zondag|woensdag>). */
export function renderPrep(monday, when) {
  const plan = fs.ensurePlan(monday);
  const session = plan && prepSessions(plan).find((s) => s.when === when);
  if (!session) return h('div', { class: 'page' }, back(), h('p', {}, 'Geen meal prep gevonden.'));
  const { shared, steps } = prepPlan(session);
  return h('div', { class: 'page recipe' }, back(),
    h('h1', {}, `Meal prep ${when}`),
    h('p', { class: 'muted' }, `${session.items.map((i) => i.recipe.name).join(' + ')}${session.minutes ? ` · ± ${session.minutes} min` : ''}`),
    shared.length ? h('div', { class: 'card' }, h('h2', {}, 'In één keer'), h('ul', { class: 'shared' }, shared.map((s) =>
      h('li', {}, h('b', {}, s.name), ` ${s.parts.join(' + ')}. `, h('span', { class: 'muted' }, s.hint))))) : null,
    h('div', { class: 'card' }, h('h2', {}, 'Werkwijze'), h('ol', { class: 'steps' }, steps.map((s) =>
      h('li', {}, h('div', { class: 'small muted' }, s.recipe), stepText(s.text))))));
}
