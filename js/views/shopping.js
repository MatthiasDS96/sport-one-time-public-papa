import { h, icon, pageHead, progress, segmented, tile, infoBtn, decimal, foodTabs, stepper } from '../ui.js';
import * as store from '../store.js';
import * as fs from '../nutrition/food-store.js';
import { shoppingList, shoppingTrips, recipeShopping, recipeById, cookMax } from '../nutrition/planner.js';
import { recipeLink } from './recipes.js';
import { noMenu } from './week.js';
import { STORES, storeCost, compareStores, euro, searchUrl } from '../nutrition/prices.js';
import { mondayOf, addDays, shortDate, dayIndex, today } from '../dates.js';

const TRIPS = [['0', 'Weekend'], ['1', 'Di / wo'], ['2', 'Hele week']];
let trip = null; // gekozen boodschappenbeurt (null = vanzelf volgens de dag)

const itemsOf = (list) => [...list.groups.flatMap((g) => g.items), ...list.pantry];

/** Afvinklijst per afdeling + voorraad, met voortgang. row(item) → element. */
function checkList(list, isOn, row) {
  const all = itemsOf(list);
  const done = all.filter(isOn).length;
  const group = (title, items, sub) => h('div', { class: 'card shop-group' }, h('h2', {}, title), sub ? h('div', { class: 'small muted' }, sub) : null, items.map(row));
  return { all, done, nodes: [
    all.length ? h('div', { class: 'card progress-card' },
      h('div', {}, h('b', {}, `${done} / ${all.length}`), h('span', { class: 'muted' }, ' in je kar')),
      progress(done / all.length)) : h('div', { class: 'card muted' }, 'Niets te halen voor deze beurt.'),
    list.groups.map((g) => group(g.label, g.items)),
    list.pantry.length ? group('Check je voorraad', list.pantry, 'Meestal heb je dit al in huis.') : null] };
}

/** Rij met vinkje, naam + hoeveelheid, info-knop en eventueel extra knoppen. */
const shopRow = (item, on, toggle, qty = item.qty, ...extra) => h('div', { class: `shop-item ${on ? 'on' : ''}` },
  h('button', { class: 'shop-main', onclick: toggle },
    h('span', { class: 'check' }, icon('check')),
    h('span', { class: 'shop-name' }, item.name, h('span', { class: 'shop-qty' }, qty))),
  item.tip ? infoBtn(item.name, item.tip) : null, ...extra);

export function renderShopping(rerender, mondayParam) {
  // in het weekend shop je voor volgende week (meal prep op zondag)
  const monday = mondayParam || addDays(mondayOf(today()), dayIndex(today()) >= 5 ? 7 : 0);
  const plan = fs.ensurePlan(monday);
  if (!plan) return h('div', { class: 'page' }, foodTabs('#/boodschappen'), pageHead('Voorbije week', 'Boodschappen', `#/boodschappen/${addDays(monday, -7)}`, `#/boodschappen/${addDays(monday, 7)}`), noMenu());
  const week = shoppingList(plan);
  const t = trip ?? (monday === mondayOf(today()) && dayIndex(today()) <= 2 ? '1' : '0');
  const list = t === '2' ? week : shoppingTrips(plan)[Number(t)];
  const key = (id) => (t === '1' ? `2:${id}` : id);
  const s = store.get();
  const checked = s.shopping[monday] || {};
  const overrides = s.prices || {};
  const shop = s.food?.store || 'delhaize';
  const buy = list.groups.flatMap((g) => g.items);
  const cost = storeCost(itemsOf(list), shop, overrides).lines;
  const ranking = compareStores(buy, overrides);
  const used = storeCost(week.groups.flatMap((g) => g.items), shop, overrides).used;
  const prepWed = plan.prep === 'zo-wo';
  const when = [
    `Zaterdag of zondag: voor maandag t.e.m. woensdag${plan.prep ? ' + meal prep zondag' : ''}. Houdbare producten koop je meteen voor de hele week.`,
    `Dinsdag of woensdag: verse producten voor donderdag t.e.m. zondag${prepWed ? ' + meal prep woensdag' : ''}.`,
    'Alles voor de hele week in één keer.',
  ][t];

  const editPrice = (item) => {
    const line = cost[item.id];
    const text = prompt(`Prijs per verpakking voor ${item.name} bij ${STORES[shop].label} (leeg = richtprijs)`, line ? String(line.price).replace('.', ',') : '');
    if (text == null) return;
    const value = decimal(text);
    if (text.trim() && !(value >= 0 && value < 1000)) { alert('Geef een geldige prijs in, bv. 3,49.'); return; }
    store.update((st) => {
      st.prices = st.prices || {};
      st.prices[item.id] = { ...st.prices[item.id], [shop]: text.trim() ? value : undefined };
    });
    rerender();
  };
  const row = (item) => {
    const line = cost[item.id];
    return shopRow(item, checked[key(item.id)], () => { fs.toggleShopping(monday, key(item.id)); rerender(); },
      [item.qty, line?.packs > 1 && line.pack > 1 ? ` · ${line.packs} verpakkingen` : ''],
      h('button', { class: `shop-price ${overrides[item.id]?.[shop] != null ? 'own' : ''}`, onclick: () => editPrice(item) },
        line ? euro(line.cost) : `niet bij ${STORES[shop].label}`),
      h('a', { class: 'icon-btn small-btn', href: searchUrl(shop, item.name), target: '_blank', rel: 'noopener', 'aria-label': `Zoek bij ${STORES[shop].label}` }, icon('search')));
  };
  const { all, done, nodes } = checkList(list, (i) => checked[key(i.id)], row);

  return h('div', { class: 'page' }, foodTabs('#/boodschappen'),
    pageHead(`Week ${shortDate(monday)} – ${shortDate(addDays(monday, 6))}`, 'Boodschappen',
      `#/boodschappen/${addDays(monday, -7)}`, `#/boodschappen/${addDays(monday, 7)}`),
    h('div', { class: 'card' },
      segmented(TRIPS, (k) => k === t, (k) => { trip = k; rerender(); }),
      h('p', { class: 'small muted' }, when)),
    h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', {}, 'Kostprijs'), h('span', { class: 'muted small' }, `verbruik ± ${euro(used)} / week · ${euro(used / 7)} / dag`)),
      segmented(Object.entries(STORES).map(([k, v]) => [k, v.label]), (k) => k === shop,
        (k) => { store.update((st) => { st.food = { ...st.food, store: k }; }); rerender(); }),
      h('div', { class: 'stats-row shop-totals' }, ranking.map((r, i) => tile(euro(r.total),
        `${STORES[r.store].label}${i === 0 ? ' · goedkoopst' : ''}${r.missing.length ? ` · ${r.missing.length} niet` : ''}`))),
      h('p', { class: 'small muted' }, 'Aan de kassa voor deze lijst (volle verpakkingen, richtprijzen). Wat overblijft (rijst, havermout, ...) gebruik je later verder. Tik op een prijs om je eigen prijs in te geven, op het vergrootglas om het product in de winkel op te zoeken, op de i voor welk product je best kiest. Voorraadkast telt niet mee.')),
    nodes,
    done ? h('button', {
      class: 'btn ghost wide',
      onclick: () => { store.update((st) => { for (const i of all) delete st.shopping[monday]?.[key(i.id)]; }); rerender(); },
    }, 'Alles terug afvinken') : null);
}

/** Kooklijst: zelf gekozen recepten (vrije keuze) → wat je moet kopen, porties = aantal dagen. */
export function renderCookList(rerender) {
  const c = fs.cookList();
  const recipes = c.ids.map(recipeById).filter(Boolean);
  const head = [foodTabs('#/kooklijst'), pageHead('Zelf koken', 'Kooklijst')];
  if (!recipes.length) {
    return h('div', { class: 'page' }, ...head, h('div', { class: 'card muted' }, 'Vink bij Recepten aan wat je wilt klaarmaken.'),
      h('a', { class: 'btn wide', href: '#/recepten' }, 'Naar recepten'));
  }
  const change = (fn) => { fs.setCook(fn); rerender(); };
  const days = (r) => fs.cookCount(c, r);
  const setDays = (r, n) => { if (n >= 1 && n <= cookMax(r)) change((x) => { x.n = { ...x.n, [r.id]: n }; }); };
  const kind = (r) => (r.mealprep ? `meal prep · max. ${cookMax(r)} dagen` : r.type === 'snack' ? 'tussendoortje' : r.type === 'ontbijt' ? 'ontbijt' : 'vers klaarmaken');
  const row = (item) => shopRow(item, c.checked[item.id], () => change((x) => { x.checked = { ...x.checked, [item.id]: !x.checked[item.id] }; }));
  const { nodes } = checkList(recipeShopping(recipes.map((r) => [r.id, days(r)])), (i) => c.checked[i.id], row);
  return h('div', { class: 'page' }, ...head,
    h('div', { class: 'card' },
      h('h2', {}, 'Voor hoeveel dagen?'),
      h('p', { class: 'small muted' }, 'Eén portie per dag. Meal prep zolang het goed blijft in de koelkast, vers koken voor 1 dag, tussendoortjes mogen langer.'),
      recipes.map((r) => h('div', { class: 'shop-item' },
        h('a', { class: 'shop-main', href: recipeLink(r.id, 1, days(r)) }, h('span', { class: 'shop-name' }, r.name, h('span', { class: 'shop-qty' }, kind(r)))),
        stepper(h('b', {}, `${days(r)} ${days(r) === 1 ? 'dag' : 'dagen'}`), (d) => setDays(r, days(r) + d)),
        h('button', { class: 'icon-btn small-btn', 'aria-label': `${r.name} weghalen`, onclick: () => change((x) => { x.ids = x.ids.filter((id) => id !== r.id); }) }, icon('x'))))),
    nodes,
    h('button', {
      class: 'btn ghost wide',
      onclick: () => { if (confirm('Kooklijst leegmaken?')) { store.update((st) => { delete st.cook; }); location.hash = '#/recepten'; } },
    }, 'Kooklijst leegmaken'));
}
