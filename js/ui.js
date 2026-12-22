// Kleine DOM-hulpjes, iconen en herbruikbare componenten.
import { addDays, longDate, dayShort, parse, today, mondayOf, weekDates, holiday } from './dates.js';

/** h('div', { class: 'card', onclick: fn }, 'tekst', kindElement, [lijst]) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

const PATHS = {
  today: 'M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  week: 'M4 6h16M4 6v13a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6M4 6V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v1M8 2v4M16 2v4M8 11h2M14 11h2M8 15h2M14 15h2',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5ZM4 19a2 2 0 0 1 2-2h13M9 7h6',
  cart: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2M9 20a1 1 0 1 0 0 .1M18 20a1 1 0 1 0 0 .1',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0',
  check: 'M5 12.5 10 17 19 7',
  swap: 'M7 7h11l-3-3M17 17H6l3 3',
  clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
  box: 'M4 8l8-4 8 4v8l-8 4-8-4V8ZM4 8l8 4 8-4M12 12v8',
  flame: 'M12 21c4 0 7-2.7 7-6.6 0-3-1.8-5.2-3.6-7-.4 1.8-1.4 3-2.6 3.4.3-3-1.2-5.8-3.8-7.8-.3 3.3-2 5.3-3.6 7.2A7.3 7.3 0 0 0 5 14.4C5 18.3 8 21 12 21Z',
  chevronL: 'M15 5l-7 7 7 7',
  chevronR: 'M9 5l7 7-7 7',
  back: 'M19 12H5M11 6l-6 6 6 6',
  plus: 'M12 5v14M5 12h14',
  office: 'M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M3 21h18M8 8h3M8 12h3M8 16h3',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  snow: 'M12 2v20M4.9 7l14.2 10M4.9 17 19.1 7',
  x: 'M6 6l12 12M18 6 6 18',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM21 21l-4.3-4.3',
  play: 'M8 5v14l11-7L8 5Z',
  dumbbell: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  leaf: 'M5 21c0-9 5-15 15-16 0 10-5 15-14 15M5 21l8-8',
  wind: 'M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7',
  chart: 'M4 20h16M7 16v-4M12 16V7M17 16v-6',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};

export function icon(name, cls = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `icon ${cls}`);
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', PATHS[name] || '');
  svg.append(p);
  return svg;
}

/** Voortgangsring met groot getal in het midden. */
export function ring(value, max, { size = 168, stroke = 14, label = '', sub = '', color = 'var(--accent)' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  const over = max > 0 && value > max * 1.05;
  const svg = `
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${over ? 'var(--orange)' : color}"
        stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"
        transform="rotate(-90 ${size / 2} ${size / 2})"/>
    </svg>`;
  return h('div', { class: 'ring', style: { width: `${size}px`, height: `${size}px` } },
    h('div', { html: svg }),
    h('div', { class: 'ring-center' }, h('div', { class: 'ring-value' }, label), h('div', { class: 'ring-sub' }, sub)));
}

/**
 * Wat je nog mag eten: groot getal, balk en kolommen per macro ([naam, gegeten, doel, kleur]); daaronder `rest` (maaltijden, uitleg).
 */
export function energyCard(eaten, goal, macros, ...rest) {
  const left = goal - eaten;
  return h('div', { class: 'card energy' },
    h('div', { class: 'en-head' },
      h('div', { class: left < 0 ? 'warn' : 'muted' }, h('b', {}, nl(Math.abs(left))), left < 0 ? ' kcal boven je doel' : ' kcal te gaan'),
      h('span', { class: 'muted small' }, `doel ${nl(goal)}`)),
    progress(eaten / goal, left < 0 ? 'var(--orange)' : 'var(--accent)'),
    h('div', { class: 'macros' }, macros.map(([name, v, max, color]) => h('div', {},
      h('div', { class: 'small muted' }, name), h('div', {}, h('b', {}, v), h('span', { class: 'muted small' }, ` / ${max} g`)), progress(v / max, color)))),
    rest);
}

export function chip(text, cls = '') {
  return h('span', { class: `chip ${cls}` }, text);
}

export function nl(n, digits = 0) {
  return Number(n).toLocaleString('nl-BE', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

/** "480 kcal · 12 g eiwit" (eiwit enkel als het gekend is). */
export const kcalP = (m) => `${nl(m.kcal)} kcal${m.p ? ` · ${m.p} g eiwit` : ''}`;

/** Soort eten → icoon; elke soort heeft een eigen kleur (`k-…` in app.css). */
export const KIND_ICONS = { ontbijt: 'today', prep: 'box', vers: 'flame', snack: 'heart', buiten: 'office' };
export const kindArt = (kind, ic = KIND_ICONS[kind]) => h('span', { class: `art k-${kind}` }, icon(ic));

/** Onderaan verschijnend meldingetje. */
export function toast(text) {
  const t = h('div', { class: 'toast' }, text);
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2200);
}

/** Onderblad (bottom sheet) met inhoud; geeft een functie terug om te sluiten. */
export function sheet(title, content) {
  const close = () => { wrap.classList.remove('open'); setTimeout(() => wrap.remove(), 250); };
  const wrap = h('div', { class: 'sheet-wrap', onclick: (e) => { if (e.target === wrap) close(); } },
    h('div', { class: 'sheet' },
      h('div', { class: 'sheet-grip' }),
      h('div', { class: 'sheet-head' }, h('h3', {}, title),
        h('button', { class: 'icon-btn', 'aria-label': 'Sluiten', onclick: close }, icon('x'))),
      content));
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  return close;
}

/** Open onderbladen weg (bij het navigeren, bv. terugvegen). */
export const closeSheets = () => document.querySelectorAll('.sheet-wrap').forEach((x) => x.remove());

/** Info-knopje dat een uitleg in een onderblad toont (bv. welk product je koopt). */
export function infoBtn(title, text) {
  return h('button', { type: 'button', class: 'icon-btn small-btn', 'aria-label': `Info over ${title}`,
    onclick: (e) => { e.stopPropagation(); sheet(title, h('p', { class: 'sheet-text' }, text)); } }, icon('info'));
}

/** Tekstveld voor datums dat automatisch '/' invoegt: 01022000 → 01/02/2000. */
export function dateInput(value = '', attrs = {}) {
  const input = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'dd/mm/jjjj', maxlength: 10, value, ...attrs });
  input.addEventListener('input', () => {
    const digits = input.value.replace(/\D/g, '').slice(0, 8);
    let out = digits.slice(0, 2);
    if (digits.length > 2) out += `/${digits.slice(2, 4)}`;
    if (digits.length > 4) out += `/${digits.slice(4)}`;
    input.value = out;
  });
  return input;
}

/** Min/plus-knoppen rond een label; change(-1 of +1). */
export const stepper = (label, change) => h('div', { class: 'stepper' },
  h('button', { class: 'icon-btn', 'aria-label': 'Minder', onclick: () => change(-1) }, '−'), label,
  h('button', { class: 'icon-btn', 'aria-label': 'Meer', onclick: () => change(1) }, '+'));

// ---------------------------------------------------------------- bouwstenen voor schermen

/** Paginakop: titel met klein ondertiteltje, `lead` links en ronde knoppen rechts. */
const head = (lead, title, sub, actions) => h('div', { class: 'page-head' }, lead,
  h('div', { class: 'head-main' }, h('h1', {}, title), sub ? h('div', { class: 'muted small' }, sub) : null),
  actions.length ? h('div', { class: 'head-nav' }, actions) : null);
export const titleHead = (title, sub, ...actions) => head(null, title, sub, actions);
/** Kop van een scherm onder een ander: met ronde terugknop (naar `href`, of het vorige scherm). */
export const backHead = (title, sub, href, ...actions) => head(h(href ? 'a' : 'button', {
  class: 'icon-btn', href, 'aria-label': 'Terug', onclick: href ? null : () => history.back() }, icon('back')), title, sub, actions);
/** Ronde pijltjes voor vorige/volgende (hrefs). */
export const arrows = (prev, next) => [h('a', { class: 'icon-btn', href: prev, 'aria-label': 'Vorige' }, icon('chevronL')),
  h('a', { class: 'icon-btn', href: next, 'aria-label': 'Volgende' }, icon('chevronR'))];

/** De 7 dagen van de week van `date` (gekozen dag in het wit); opzij vegen = andere week. mark(datum) → klasse van het bolletje of ''. */
export function dayStrip(route, date, mark) {
  let x = null;
  return h('div', { class: 'day-strip', onpointerdown: (e) => { x = e.clientX; }, onpointerup: (e) => {
    const dx = x == null ? 0 : e.clientX - x;
    x = null;
    if (Math.abs(dx) > 40) location.hash = `#/${route}/${addDays(date, dx < 0 ? 7 : -7)}`;
  } }, weekDates(mondayOf(date)).map((d, i) => h('a', {
    class: `ds-day ${d === date ? 'on' : ''} ${d === today() ? 'today' : ''} ${holiday(d) ? 'holiday' : ''}`, draggable: 'false',
    href: `#/${route}/${d}`, 'aria-label': longDate(d), 'aria-current': d === date ? 'date' : null,
  }, h('span', {}, dayShort(i)), h('b', {}, parse(d).getDate()), h('i', { class: `ds-dot ${mark(d)}` }))));
}
export const SWIPE_HINT = 'Veeg over de dagen voor een andere week.';

/** Knop of link als tegel; action = href of functie. */
const tapTile = (cls, action, ...body) => (typeof action === 'string' ? h('a', { class: `atile ${cls}`, href: action }, body)
  : h('button', { class: `atile ${cls}`, onclick: action }, body));
/** Gekleurde tegel (cls = 'lime' of 'blue') met icoon, titel en subtekst. */
export const actionTile = (ic, title, sub, action, cls) => tapTile(cls, action, icon(ic), h('b', {}, title), h('span', {}, sub));
/** Kleine tegel: label met daaronder een waarde en wat uitleg. */
export const statTile = (label, value, sub, action) => tapTile('stat', action, h('span', {}, label), h('div', {}, h('b', {}, value), ' ', h('span', {}, sub)));
export const tileGrid = (...tiles) => (tiles.some(Boolean) ? h('div', { class: 'tile-grid' }, tiles) : '');

export const tile = (value, label) => h('div', { class: 'tile' }, h('div', { class: 'tile-value' }, value), h('div', { class: 'tile-label' }, label));
export const fact = (label, value) => h('div', { class: 'fact' }, h('span', { class: 'muted' }, label), h('b', {}, value));

/**
 * Knoppenbalk waarvan één of meer knoppen 'aan' staan.
 * @param options [[waarde, label], ...]  @param isOn (waarde) → bool  @param onPick (waarde) → void
 * Tekent zichzelf opnieuw na een keuze (handig voor lokale formulierwaarden). pills = losse bolletjes i.p.v. balk.
 */
export function segmented(options, isOn, onPick, pills = false) {
  const wrap = h('div', { class: pills ? 'quick' : 'segmented' });
  const draw = () => wrap.replaceChildren(...options.map(([v, label]) => h('button', {
    type: 'button', class: `${pills ? 'pill-btn' : ''} ${isOn(v) ? 'on' : ''}`, onclick: () => { onPick(v); draw(); },
  }, label)));
  draw();
  return wrap;
}

/** Rij in een lijstkaart met titel, subtekst en pijltje. */
export const listRow = (href, title, sub, lead = null, cls = '') => h('a', { class: `ex-row ${cls}`, href },
  lead, h('div', { class: 'ex-main' }, h('div', { class: 'ex-name' }, title), sub ? h('div', { class: 'meal-meta' }, sub) : null),
  icon('chevronR', 'muted'));

/** Lijst grote keuzeknoppen: [{ title, sub, on, onClick }] */
export function choices(items) {
  return h('div', { class: 'options' }, items.filter(Boolean).map((c) => h('button', { class: `option ${c.on ? 'on' : ''}`, onclick: c.onClick },
    h('b', {}, c.title), c.sub ? h('div', { class: 'small muted' }, c.sub) : null)));
}

/** Onderblad met keuzeknoppen dat sluit zodra je kiest: choiceSheet(titel, [{ title, sub, on, onClick }]) */
export function choiceSheet(title, items) {
  const close = sheet(title, choices(items.filter(Boolean).map((c) => ({ ...c, onClick: () => { close(); c.onClick(); } }))));
}

/** Nieuwe lijst met `v` erbij of eruit (gesorteerd). */
export const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v].sort((a, b) => (a < b ? -1 : 1)));

/** Vier tegels: kcal, eiwit, koolhydraten, vet ({ kcal, p, c, f }). */
export const macroTiles = (m) => h('div', { class: 'macro-tiles' },
  tile(nl(m.kcal), 'kcal'), tile(`${m.p} g`, 'eiwit'), tile(`${m.c} g`, 'koolh.'), tile(`${m.f} g`, 'vet'));

/** Voortgangsbalk (0–1). */
export const progress = (fraction, color = 'var(--accent)') => h('div', { class: 'bar-track' },
  h('div', { class: 'bar-fill', style: { width: `${Math.min(100, Math.max(0, fraction * 100))}%`, background: color } }));

/** 'Deze week', 'Volgende week', 'Over 3 weken', '2 weken geleden' */
export function weekName(monday, thisMonday) {
  const n = Math.round((parse(monday) - parse(thisMonday)) / 604800000);
  return { 0: 'Deze week', 1: 'Volgende week', [-1]: 'Vorige week' }[n] ?? (n > 0 ? `Over ${n} weken` : `${-n} weken geleden`);
}

/** Weekdagen voor `segmented`: [[0, 'ma'], ...]. */
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6].map((d) => [d, dayShort(d)]);

/** Getal uit een tekstveld ('75,4' → 75.4); leeg → null, onleesbaar → NaN. */
export const decimal = (text) => (String(text ?? '').trim() ? Number(String(text).trim().replace(',', '.')) : null);

/** Tekstveld voor getallen (numeriek toetsenbord, komma als decimaalteken). */
export const numInput = (value = '', placeholder = '') => h('input', { type: 'text', inputmode: 'decimal', placeholder,
  value: value == null ? '' : String(value).replace('.', ',') });

/** Hoofdknop die `fn` uitvoert en een fout (Error met Nederlandse boodschap) in `err` toont. */
export const submit = (label, err, fn) => h('button', { class: 'btn primary wide', onclick: () => {
  err.textContent = '';
  try { fn(); } catch (e) { err.textContent = e.message; }
} }, label);
