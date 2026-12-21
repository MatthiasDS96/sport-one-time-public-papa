// Metingen: gewicht en omtrekken ingeven, trend, grafiek en hoe je consequent meet.
import { h, nl, toast, back, pageHead, tile, segmented, dateInput, numInput, decimal, WEEKDAYS } from '../ui.js';
import * as store from '../store.js';
import * as ms from '../measure-store.js';
import { bodyFat, weightTrend, signedKg, weekly, WEIGH_TIPS } from '../measure.js';
import { row } from './today.js';
import { fromBelgian, toBelgian, shortDate, dayName, today } from '../dates.js';

const kg = (x) => `${nl(x, 1)} kg`;

export function renderMeasure(rerender) {
  const p = store.get().profile;
  const list = ms.measurements();
  const trend = weightTrend(list, p);
  const last = trend?.last;
  const fat = last && bodyFat(p.sex, p.height, last);

  const page = h('div', { class: 'page' }, back(), pageHead('Metingen', 'Gewicht & lichaam'),
    h('div', { class: 'stats-row' },
      tile(last ? kg(last.weight) : '–', last?.n > 1 ? `gem. van ${last.n} metingen` : 'nu'),
      tile(signedKg(trend?.change), 'vorige week'),
      tile(signedKg(trend?.total), 'sinds start')),
    h('div', { class: 'stats-row' },
      tile(last?.waist ? `${nl(last.waist, 1)} cm` : '–', 'buikomtrek'),
      tile(fat ? `${nl(fat, 1)} %` : '–', 'vet (schatting)'),
      tile(p.targetWeight ? kg(p.targetWeight) : '–', 'doel')));
  page.append(form(p, last, rerender));
  if (trend) page.append(h('div', { class: 'card tip' }, h('p', {}, trend.advice)));
  const weeks = weekly(list);
  if (weeks.length >= 2) page.append(h('div', { class: 'card' }, h('h2', {}, 'Gewicht per week (gemiddelde)'), weightChart(weeks, p.targetWeight)));
  page.append(
    h('div', { class: 'card' }, h('h2', {}, 'Zo meet je consequent'),
      h('div', { class: 'label' }, 'Weegdag', segmented(WEEKDAYS, (d) => ms.weighDay() === d, (d) => { ms.setWeighDay(d); toast(`Weegdag: ${dayName(d).toLowerCase()}`); })),
      h('ul', { class: 'steps small' }, WEIGH_TIPS.map((t) => h('li', {}, t)))));
  if (list.length) {
    page.append(h('h2', { class: 'section' }, 'Alle metingen'), ...[...list].reverse().map((m) => {
      const f = bodyFat(p.sex, p.height, m);
      return row({ slot: shortDate(m.date), name: kg(m.weight), done: true,
        meta: [m.waist && `buik ${nl(m.waist, 1)} cm`, m.neck && `nek ${nl(m.neck, 1)} cm`, m.hip && `heup ${nl(m.hip, 1)} cm`, f && `vet ± ${nl(f, 1)} %`].filter(Boolean).join(' · '),
        target: { remove: () => { if (confirm(`Meting van ${shortDate(m.date)} wissen?`)) { ms.removeMeasurement(m.date); rerender(); } } } });
    }));
  }
  page.append(h('p', { class: 'hint' }, 'Het gemiddelde van je laatste week is ook het gewicht in je profiel: je dagdoel (kcal en eiwit) past zich vanzelf aan.'));
  return page;
}

/** Formulier voor een meting (vervangt een andere meting van dezelfde dag). */
function form(p, last, rerender) {
  const date = dateInput(toBelgian(today()));
  // leeg veld met je vorige waarde als voorbeeld
  const f = Object.fromEntries([['weight', 'kg'], ['waist', 'cm'], ['neck', 'optioneel'], ['hip', 'optioneel']]
    .map(([k, ph]) => [k, numInput('', last?.[k] ? nl(last[k], 1) : ph)]));
  const err = h('div', { class: 'error' });
  const save = () => {
    try {
      ms.saveMeasurement({ date: fromBelgian(date.value), ...Object.fromEntries(Object.entries(f).map(([k, el]) => [k, decimal(el.value)])) });
      toast('Meting bewaard, dagdoel aangepast');
      rerender();
    } catch (e) { err.textContent = e.message; }
  };
  return h('div', { class: 'card form' }, h('h2', {}, 'Meting ingeven'),
    h('div', { class: 'two' }, h('label', {}, 'Datum', date), h('label', {}, 'Gewicht (kg)', f.weight)),
    h('div', { class: 'two' }, h('label', {}, 'Buikomtrek (cm)', f.waist), h('label', {}, 'Nek (cm)', f.neck)),
    p.sex === 'v' ? h('label', {}, 'Heup (cm)', f.hip) : null,
    err, h('button', { class: 'btn primary wide', onclick: save }, 'Bewaren'));
}

/** Lijngrafiek van het gewicht (tijdas) met het doelgewicht als stippellijn; tik op een punt voor de waarde. */
function weightChart(list, target) {
  const W = 340, H = 170, L = 36, R = 14, T = 12, B = 22;
  const ws = list.map((m) => m.weight);
  const near = target && target > Math.min(...ws) - 3 && target < Math.max(...ws) + 3 ? target : null; // doel enkel tonen als het de lijn niet platdrukt
  const lo = Math.floor(Math.min(...ws, near ?? Infinity) - 0.5), hi = Math.ceil(Math.max(...ws, near ?? -Infinity) + 0.5);
  const t0 = new Date(list[0].date), span = Math.max(1, new Date(list[list.length - 1].date) - t0);
  const x = (d) => L + ((new Date(d) - t0) / span) * (W - L - R);
  const y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const ticks = [lo, (lo + hi) / 2, hi];
  const pts = list.map((m) => [x(m.date), y(m.weight)]);
  const info = h('div', { class: 'small muted center' }, `Laatste: ${shortDate(list[list.length - 1].date)} · ${kg(ws[ws.length - 1])}`);
  const svg = h('div', { class: 'chart', html: `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Gewicht per week">
    ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--border)"/>
      <text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${nl(v, v % 1 ? 1 : 0)}</text>`).join('')}
    ${near ? `<line x1="${L}" x2="${W - R}" y1="${y(near)}" y2="${y(near)}" stroke="var(--muted)" stroke-dasharray="4 4"/>
      <text x="${W - R}" y="${y(near) - 5}" text-anchor="end" font-size="11" fill="var(--muted)">doel ${nl(near, 1)}</text>` : ''}
    <text x="${L}" y="${H - 5}" font-size="11" fill="var(--muted)">${shortDate(list[0].date)}</text>
    <text x="${W - R}" y="${H - 5}" text-anchor="end" font-size="11" fill="var(--muted)">${shortDate(list[list.length - 1].date)}</text>
    <polyline points="${pts.map((q) => q.join(',')).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(([px, py], i) => `<circle cx="${px}" cy="${py}" r="4" fill="var(--accent)" stroke="var(--card)" stroke-width="2"/>
      <circle data-i="${i}" cx="${px}" cy="${py}" r="16" fill="transparent"/>`).join('')}
  </svg>` });
  svg.querySelectorAll('[data-i]').forEach((c) => c.addEventListener('click', () => {
    const m = list[c.dataset.i];
    info.textContent = `${shortDate(m.date)} · ${kg(m.weight)}${m.waist ? ` · buik ${nl(m.waist, 1)} cm` : ''}`;
  }));
  return [svg, info];
}
