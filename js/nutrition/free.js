// Vrije modus (zelf ingeven wat je at): pure logica, zonder DOM of opslag.
import { addDays } from '../dates.js';

export const MEALS = [['ontbijt', 'Ontbijt'], ['middag', 'Middag'], ['avond', 'Avond'], ['tussendoor', 'Tussendoor']];
export const SNACK_MAX = 1; // richtlijn: hoogstens 1 snoepje (snoep, chips, koek) per dag; goede tussendoortjes (ok) tellen niet

// goed tussendoortje: uit de lijst (ok), voorstel uit het weekmenu (from) of herkend aan de naam (zelf ingevuld of online gezocht); snoepwoorden gaan voor (fruitsap, appeltaart, eierkoek)
const GOOD = /\b(fruit|appel|peer|peren|banaan|bananen|mandarijn|clementine|sinaas|kiwi|druif|druiven|aardbei|framboz|bessen|ananas|mango|meloen|perzik|nectarine|pruim|kers|wortel|komkommer|paprika|yoghurt|skyr|kwark|noten|amandel|ei\b|eieren|melk|rijstwafel)/;
const BAD = /(snoep|gum|koek|taart|gebak|chips|sap\b|siroop|ijs\b|chocolade)/;
export const isGoodSnack = (x) => { const n = norm(x.name || ''); return !!(x.ok || x.from) || (GOOD.test(n) && !BAD.test(n)); };

/** Aantal tussendoortjes die geen goed tussendoortje zijn (snoep, chips, koeken, ...). */
export const treats = (items = []) => items.filter((x) => x.meal === 'tussendoor' && !isGoodSnack(x)).length;

/** Maaltijd die past bij het uur (voorkeuze bij het ingeven). */
export const mealAt = (hour) => (hour < 10.5 ? 'ontbijt' : hour < 14.5 ? 'middag' : hour < 17.5 ? 'tussendoor' : 'avond');

/**
 * Dagbudget: dagdoel + de helft van extra beweging (activiteiten die geen training vervangen; die zit al in het dagdoel).
 * De helft omdat verbranding vaak overschat wordt en het meeste naar het afvallen mag gaan.
 */
export function freeBudget(t, activities = []) {
  const extra = activities.filter((a) => !a.replaces).reduce((s, a) => s + a.kcal, 0);
  return { kcal: t.kcal + Math.round(extra / 2), bonus: Math.round(extra / 2), burned: extra };
}

/**
 * Dagbudget dat meeschuift met de week: wat je eerder deze week te veel (of te weinig) at, wordt verdeeld over
 * vandaag en de resterende dagen. Hoogstens 400 kcal minder (niet uithongeren) en 200 meer per dag.
 * @param rows freeWeek(...).rows; dagen zonder invoer tellen als "budget gehaald"
 */
export function dayAllowance(rows, date) {
  const i = rows.findIndex((r) => r.date === date);
  const adj = spread(rows, i, (r) => r.budget - r.eaten, -400, 200, 10);
  return { kcal: rows[i].budget + adj, adj };
}

/** Verschil van de ingevulde dagen vóór dag i, verdeeld over de dagen die overblijven (begrensd, afgerond op `step`). */
function spread(rows, i, diff, lo, hi, step) {
  const total = rows.slice(0, i).reduce((s, r) => s + (r.logged ? diff(r) : 0), 0);
  return Math.round(Math.max(lo, Math.min(hi, total / (rows.length - i))) / step) * step || 0;
}

/** Plan-slot → maaltijd in de vrije modus. */
const mealOfSlot = (slot) => (slot.startsWith('snack') ? 'tussendoor' : slot);

/**
 * Voorstel uit het weekmenu: weg zodra je het afvinkt (item met `from` = slot; oude items: zelfde naam), iets ingaf voor
 * die hoofdmaaltijd of het wegdoet (`skip`). Tussendoor laat de voorstellen staan; porties geschaald naar wat er overblijft.
 * @param planned [{ slot, name, kcal }] in menuvolgorde; @returns { slots, factor }
 */
export function suggest(planned, items, left, skip = []) {
  const rest = planned.filter((s) => !skip.includes(s.slot) && !items.some((x) => (x.from ? x.from === s.slot : x.name === s.name || (x.meal === s.slot && s.slot === mealOfSlot(s.slot)))));
  const kcal = rest.reduce((s, x) => s + x.kcal, 0);
  const factor = kcal ? Math.round(Math.max(0.6, Math.min(1.3, left / kcal)) * 20) / 20 : 1;
  return { slots: rest.map((s) => s.slot), factor };
}

/** Maaltijd bij het afvinken van een voorstel: later op de dag gegeten (middagmaal 's avonds) = die latere maaltijd. */
export function mealFor(slot, now) {
  const m = mealOfSlot(slot), order = MEALS.map(([k]) => k);
  return m !== 'tussendoor' && now !== 'tussendoor' && order.indexOf(now) > order.indexOf(m) ? now : m;
}

/** Totaal van wat ingegeven werd. */
export const freeTotals = (items = []) => items.reduce((s, x) => ({ kcal: s.kcal + x.kcal, p: s.p + (x.p || 0), c: s.c + (x.c || 0), f: s.f + (x.f || 0) }),
  { kcal: 0, p: 0, c: 0, f: 0 });

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''); // zonder accenten

/** Items waarvan alle woorden van de zoekterm in de tekst (standaard de naam) staan (lege zoekterm: alles). */
export function matchFoods(query, list, text = (x) => x.name) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  return list.filter((x) => words.every((w) => norm(text(x)).includes(w)));
}

/** Tekens buiten het Latijnse schrift (bv. cyrillisch, Chinees)? Leestekens zoals '–' en '…' mogen. */
const foreign = (s) => [...s].some((ch) => { const cp = ch.codePointAt(0); return cp > 0x24F && (cp < 0x2000 || cp > 0x206F); });

/** Product van Open Food Facts → { name, k, p, c, f per 100 g, g: voorgestelde portie in gram } of null zonder kcal. */
export function fromProduct(hit) {
  const n = hit.nutriments && typeof hit.nutriments === 'object' ? hit.nutriments : {};
  const num = (v) => (typeof v === 'number' && v >= 0 && v < 1000 ? v : 0);
  const k = n['energy-kcal_100g'];
  const name = typeof hit.product_name === 'string' ? hit.product_name.trim().slice(0, 80) : '';
  // zonder kcal, onmogelijke kcal (> 900 per 100 g = pure vetstof), ander schrift (bv. cyrillisch)
  // of macro's die samen veel meer zijn dan de kcal: overslaan
  if (typeof k !== 'number' || !(k >= 0 && k <= 900) || !name || foreign(name)) return null;
  const [p, c, f] = [n.proteins_100g, n.carbohydrates_100g, n.fat_100g].map(num);
  if (4 * p + 4 * c + 9 * f > k * 1.3 + 20) return null;
  const brand = (Array.isArray(hit.brands) ? hit.brands : []).filter((b) => typeof b === 'string').map((b) => b.replace(/^xx:/, '').slice(0, 40)).filter(Boolean)[0];
  const r = (v) => Math.round(v * 10) / 10;
  const g = Math.round(num(hit.serving_quantity));
  return { name: brand && !norm(name).includes(norm(brand)) ? `${name} (${brand})` : name,
    k: Math.round(k), p: r(p), c: r(c), f: r(f), per: 100, g: g >= 5 ? g : 100 };
}

/** Eenheden voor voedingsmiddelen per 100 g: [id, enkelvoud, meervoud, gram]. */
const UNITS = [['g', 'gram', 'gram', 1], ['sneetje', 'sneetje', 'sneetjes', 35], ['soeplepel', 'soeplepel', 'soeplepels', 15],
  ['koffielepel', 'koffielepel', 'koffielepels', 5]];

/** Fruit met schil: gram eetbaar per stuk (zonder schil/klokhuis). */
const PIECES = [[/\bsinaasappel(s|en)?\b|\bappelsien/, 140], [/\b(grapefruit|pompelmoes)/, 200], [/\b(mandarijn|clementine)(en|s)?\b/, 60],
  [/\b(banaan|bananen)\b/, 120], [/\bappels?\b/, 150], [/\b(peer|peren)\b/, 150], [/\bkiwi(s)?\b/, 75], [/\b(perzik|nectarine)(en|s)?\b/, 130],
  [/\bmango(s)?\b/, 250], [/\bavocado(s)?\b/, 140], [/\bpruim(en)?\b/, 55]];

/** Eenheden voor dit voedingsmiddel: UNITS, plus 'stuk' bij fruit met schil. */
export function unitsFor(food) {
  const hit = PIECES.find(([re]) => re.test(norm(food.name || '')));
  return hit ? [...UNITS, ['stuk', 'stuk', 'stuks', hit[1]]] : UNITS;
}

/**
 * Wat je at: portie × voedingsmiddel. Met `per` (100 g) is `amount` het aantal gram (of eenheden van `unit`:
 * sneetje, soeplepel, ...), anders het aantal porties.
 */
export function portion(food, amount, unit = 'g') {
  const u = unitsFor(food).find((x) => x[0] === unit) || UNITS[0];
  const n = String(amount).replace('.', ',');
  const x = food.per ? (amount * u[3]) / food.per : amount;
  const label = food.per ? `${food.name} · ${n} ${u[0] === 'g' ? 'g' : amount === 1 ? u[1] : u[2]}` : amount === 1 ? food.name : `${food.name} × ${n}`;
  return { name: label, kcal: Math.round(food.k * x), p: Math.round(food.p * x), c: Math.round(food.c * x), f: Math.round(food.f * x),
    ...(food.count ? { n: amount, count: food.count } : {}) };
}

/** Ander aantal (boterhammen): naam "… × n", kcal en eiwit schalen mee met `x.n` (huidig aantal). */
export function recount(x, n) {
  const base = x.name.replace(/ × [\d,.]+$/, ''), r = n / (x.n || 1);
  return { name: n === 1 ? base : `${base} × ${n}`, kcal: Math.round(x.kcal * r), p: Math.round((x.p || 0) * r), n };
}

/** Ingegeven eten controleren (komma mag): { name, kcal, p, c, f } als afgeronde getallen. */
export function eatenItem(item) {
  const raw = String(item.kcal ?? '').trim().replace(',', '.');
  const kcal = Number(raw);
  const name = typeof item.name === 'string' ? item.name.trim() : '';
  if (!name) throw new Error('Geef een naam in.');
  if (/\[object \w+\]/.test(name)) throw new Error('Deze naam klopt niet. Typ zelf wat je at.');
  if (!raw || !(kcal >= 0 && kcal < 5000)) throw new Error('Geef een geldig aantal kcal in.');
  const num = (v) => Math.max(0, Math.round(Number(String(v || 0).replace(',', '.')) || 0));
  return { name: name.slice(0, 120), kcal: Math.round(kcal), p: num(item.p), c: num(item.c), f: num(item.f) };
}

/** Tekort in kcal → gram vet (7 700 kcal ≈ 1 kg vet). */
export const fatGrams = (deficit) => Math.round((deficit / 7700) * 1000);

/**
 * Eén dag in de vrije modus: { logged, kcal, p, budget, burn, treats }; burn = wat je echt verbrandt
 * (onderhoud + alle extra beweging).
 */
export function freeDay(t, items = [], activities = []) {
  const m = freeTotals(items), b = freeBudget(t, activities);
  return { logged: items.length > 0, kcal: m.kcal, p: m.p, budget: b.kcal, burn: t.maintenance + b.burned, treats: treats(items) };
}

/**
 * Weekoverzicht: per dag gegeten en budget; tekort t.o.v. wat je echt verbrandt voor de dagen waarop je iets ingaf.
 * @param days [{ date, items, activities }]
 */
export function freeWeek(t, days) {
  const rows = days.map((d) => {
    const x = freeDay(t, d.items, d.activities);
    return { date: d.date, eaten: x.kcal, budget: x.budget, logged: x.logged, deficit: x.burn - x.kcal };
  });
  const logged = rows.filter((r) => r.logged);
  const deficit = logged.reduce((s, r) => s + r.deficit, 0);
  return { rows, avg: logged.length ? Math.round(logged.reduce((s, r) => s + r.eaten, 0) / logged.length) : 0,
    avgBudget: logged.length ? Math.round(logged.reduce((s, r) => s + r.budget, 0) / logged.length) : t.kcal,
    deficit, fatGrams: fatGrams(deficit) };
}

// Gevoelige maag: wat zuur kan uitlokken (herkend aan de naam). Nooit verboden, enkel een tip.
const STOMACH = [
  [/pikant|chili|curry|sambal|sriracha|piri-piri|harissa|jalape|taco|nacho|buffalo|hot wings|vindaloo/, 'Pikant eten kan zuur geven: neem gerust een mildere saus of iets yoghurt erbij.'],
  [/pizza|friet|frikandel|kebab|burger|lasagne|carbonara|fried|kfc|ribbetjes|croque|chips|stoemp|vol-au-vent|room|nacho|babi|fastfood/, 'Vettig eten blijft lang in je maag: eet rustig, liever een kleinere portie, en niet vlak voor je gaat liggen.'],
  [/tomaat|bolognese|passata|ketchup|pizza|lasagne/, 'Tomaat kan zuur uitlokken: groenten of wat kaas erbij maakt het zachter.'],
  [/\bpint|bier|wijn|cava|cocktail|\bgin\b|alcohol|aperol|\bshot/, 'Alcohol maakt zuur erger: drink er water tussendoor en eet iets bij.'],
];

/** Tips voor een gevoelige maag bij wat je vandaag at (hoogstens 2, verschillende soorten). */
export function stomachTips(items = []) {
  const names = items.map((x) => norm(x.name || '')).join(' | ');
  const tips = STOMACH.filter(([re]) => re.test(names)).map(([, tip]) => tip);
  if (items.some((x) => x.p >= 35)) tips.push('Veel eiwit in één keer is zwaar: verdeel het liever over twee momenten.');
  return [...new Set(tips)].slice(0, 2);
}

// ---------------------------------------------------------------- schatten (je weet niet wat erin zit)
/** Soorten eten met een gewone portie (k = kcal, p = eiwit): eerder ruim geschat, want buitenshuis is het vaak vetter. */
export const ESTIMATE_KINDS = {
  coffee: { title: 'Warme drank', sub: 'Latte, cappuccino, chocomelk', k: 180, p: 8 },
  drink: { title: 'Glas alcohol of frisdrank', sub: 'Glühwein, bier, cocktail, cola', k: 180, p: 1 },
  sweet: { title: 'Iets zoets', sub: 'Wafel, crêpe, smoutebollen, gebak, ijs', k: 380, p: 6 },
  snack: { title: 'Hartige snack', sub: 'Worst, kroket, frietjes, loempia', k: 420, p: 14 },
  bun: { title: 'Broodje of burger', sub: 'Hamburger, hotdog, kebab, wrap, croque', k: 620, p: 28 },
  plate: { title: 'Bord eten', sub: 'Pasta, schotel, curry, pizza (½), hoofdgerecht op restaurant', k: 750, p: 32 },
  feast: { title: 'Restaurant, feestmaal of buffet', sub: 'Alles samen: voorgerecht, hoofdgerecht, dessert', k: 1500, p: 60 },
};
export const ESTIMATE_SIZES = [[0.7, 'Klein'], [1, 'Gewoon'], [1.4, 'Groot']];
/** Wat erbij of erop zat: + kcal en eiwit. */
export const ESTIMATE_EXTRAS = {
  cream: { title: 'Slagroom', k: 110, p: 1 },
  choc: { title: 'Chocolade of siroop', k: 90, p: 1 },
  sauce: { title: 'Saus of mayonaise', k: 110, p: 0 },
  cheese: { title: 'Kaas of spek', k: 120, p: 7 },
  fries: { title: 'Frietjes erbij', k: 450, p: 5 },
};

/** Schatting → item { name, kcal, p } (afgerond op 10 kcal). */
export function estimate(kind, size = 1, extras = []) {
  const e = ESTIMATE_KINDS[kind];
  const add = extras.map((x) => ESTIMATE_EXTRAS[x]);
  const kcal = Math.round((e.k * size + add.reduce((s, x) => s + x.k, 0)) / 10) * 10;
  const p = Math.round(e.p * size + add.reduce((s, x) => s + x.p, 0));
  const sizeName = ESTIMATE_SIZES.find(([f]) => f === size)?.[1];
  const name = `${e.title}${size !== 1 && sizeName ? ` (${sizeName.toLowerCase()})` : ''}${add.length ? ` met ${add.map((x) => x.title.toLowerCase()).join(', ')}` : ''} (schatting)`;
  return { name, kcal, p };
}

// ---------------------------------------------------------------- snoep en frisdrank (ruimte per dag, rustig afbouwen)
/** Keuzes voor de ruimte per dag (kcal). */
export const TREAT_STEPS = [0, 150, 250, 350, 500];
const SWEET = /(snoep|gum|koek|taart|gebak|cake|frangipane|chips|cola|frisdrank|limonade|siroop|ijs\b|chocolade|praline)/;
/** Snoep of frisdrank (geen goed tussendoortje, geen ontbijtgranola of chocomelk). */
export const isTreat = (x) => { const n = norm(x.name || ''); return !x.ok && !x.from && SWEET.test(n) && !/granola|chocomelk|zero|light/.test(n); };
export const treatKcal = (items = []) => items.filter(isTreat).reduce((s, x) => s + (x.kcal || 0), 0);
/** Na 2 weken op hetzelfde niveau: het volgende (lagere) niveau voorstellen, anders null. Niet lager dan 150 (niet alles in één keer). */
export function treatNudge(treat, since, today) {
  const lower = TREAT_STEPS.filter((s) => s >= 150 && s < treat).at(-1);
  return lower && since && addDays(since, 14) <= today ? lower : null;
}
