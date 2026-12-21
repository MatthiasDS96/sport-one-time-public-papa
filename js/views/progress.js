// Vooruitgang: totalen, trainingen per week, gewicht en beste prestatie per oefening.
import { h, nl, back, pageHead, tile, progress, listRow } from '../ui.js';
import * as store from '../store.js';
import * as ts from '../training/training-store.js';
import * as ms from '../measure-store.js';
import { progressOf } from '../progress.js';
import { weightTrend, signedKg } from '../measure.js';
import { shortDate, today } from '../dates.js';

export function renderProgress() {
  const p = progressOf(ts.training().sessions, today());
  const trend = weightTrend(ms.measurements(), store.get().profile);
  const max = Math.max(3, ...p.weeks.map((w) => w.n));
  return h('div', { class: 'page' }, back(), pageHead('Training', 'Vooruitgang'),
    h('div', { class: 'stats-row' }, tile(p.trainings, 'trainingen'), tile(`${nl(p.minutes / 60, 1)} u`, 'getraind'), tile(ts.streak(), 'op rij')),
    h('div', { class: 'stats-row' }, tile(p.records, 'oefeningen beter'), tile(signedKg(trend?.total), 'gewicht sinds start'),
      tile(p.exercises.length, 'oefeningen gedaan')),
    p.weeks.length ? h('div', { class: 'card' }, h('h2', {}, 'Trainingen per week'),
      p.weeks.map((w) => h('div', { class: 'wk-row' }, h('span', { class: 'small muted' }, shortDate(w.monday)), progress(w.n / max), h('b', {}, w.n)))) : null,
    p.exercises.length ? h('div', { class: 'card list-card' }, h('h2', {}, 'Per oefening'),
      p.exercises.map((e) => listRow(`#/oefening/${e.code}`, e.name,
        `${e.best > e.first ? `${e.first} → ${e.best} ${e.unit} (record ${shortDate(e.bestDate)})` : `beste ${e.best} ${e.unit}`} · ${e.times}× gedaan`)))
      : h('p', { class: 'muted' }, 'Nog geen trainingen met sets. Na je eerste training zie je hier je vooruitgang per oefening.'),
    h('p', { class: 'hint' }, 'Beste set per training (herhalingen, seconden of rondes). Met een zwaarder elastiek of een moeilijkere variant beginnen de cijfers opnieuw lager: dat is ook vooruitgang.'));
}
