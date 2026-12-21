// Rust: overzicht van adem- en begeleide oefeningen, en de speler (cirkel of stappen met tekst).
import { h, icon, ring, pageHead, back, tile, listRow, segmented, choices, toast, progress } from '../ui.js';
import { timedHelper, stopTimer } from './workout.js';
import { youtube } from '../training/catalog.js';
import * as store from '../store.js';
import { today, addDays, longDate } from '../dates.js';
import {
  BREATHS, GUIDED, DESK, DESK_START, exerciseById, timeline, totalSeconds, positionAt, calmStats, PELVIC, pelvicExercise, pelvicStatus, calmOnly,
  PELVIC_RELAX, PELVIC_RELAXER, PELVIC_COMPLAINTS, PELVIC_TIPS,
} from '../calm/calm.js';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lead = (ic) => h('span', { class: 'lvl' }, icon(ic, 'tiny'));
export const duration = (e) => (e.minutes ? `${e.minutes[0]}–${e.minutes.at(-1)} min` : `± ${Math.round(totalSeconds(timeline(e)) / 60)} min`);

function statTiles() {
  const s = calmStats(calmOnly(store.get().calm || []), today());
  return h('div', { class: 'stats-row' }, tile(`${s.week} min`, 'deze week'), tile(s.streak, 'dagen op rij'), tile(`${s.total} min`, 'in totaal'));
}

// ---------------------------------------------------------------- bekkenbodem
const pelvicNow = () => { const s = store.get(); return pelvicStatus(s.calm || [], today(), s.pelvicRest); };
const pelvicFor = (id) => (id === PELVIC_RELAX ? PELVIC_RELAXER
  : (({ days, gentle }) => pelvicExercise(store.get().profile.sex, days, gentle))(pelvicNow()));
const dagen = (n) => `${n} ${n === 1 ? 'dag' : 'dagen'}`;

/** Bekkenbodem: dagelijkse oefening met opbouw (ook op Vandaag); tijdens rustdagen enkel ontspannen. */
export function pelvicRow() {
  const st = pelvicNow();
  const id = st.rest ? PELVIC_RELAX : PELVIC;
  const sub = st.done ? 'Vandaag gedaan' : st.rest ? `Rustdagen: enkel ontspannen · ${duration(PELVIC_RELAXER)}` : `${pelvicFor(id).sub} · ${duration(pelvicFor(id))}`;
  return listRow(`#/rust/${id}`, st.rest ? PELVIC_RELAXER.name : 'Bekkenbodem', `${sub} · ${dagen(st.streak)} op rij`, lead(st.done ? 'check' : 'heart'));
}

const pelvicTiles = (st = pelvicNow()) => h('div', { class: 'stats-row' },
  tile(st.streak, 'dagen op rij'), tile(st.days, 'dagen geoefend'), tile(st.rest ? 'Rust' : st.level.pose, 'niveau'));

/** "Hoe voelde het?" → advies; bij klachten rustdagen (enkel ontspannen) en daarna rustig heropbouwen. */
function complaintChoices(out) {
  const pick = (c) => {
    store.update((s) => { s.pelvicRest = c.rest ? addDays(today(), c.rest) : null; });
    out.replaceChildren(h('div', { class: 'card' }, h('b', {}, c.title), h('p', { class: 'small' }, c.advice),
      c.rest ? h('p', { class: 'small muted' }, `Tot en met ${longDate(addDays(today(), c.rest))} enkel ontspannen, daarna een paar dagen de helft.`) : null));
  };
  out.replaceChildren(choices(PELVIC_COMPLAINTS.map((c) => ({ title: c.title, sub: c.sub, onClick: () => pick(c) }))));
  return out;
}

const pelvicCard = () => [h('h2', { class: 'section' }, 'Bekkenbodem'), h('div', { class: 'card list-card' }, pelvicRow(),
  listRow('#/bekkenbodem', 'Klachten en tips', 'Wat is normaal, wanneer rusten of stoppen', lead('info')),
  listRow(`#/rust/${PELVIC_RELAX}`, PELVIC_RELAXER.name, `${PELVIC_RELAXER.sub} · ${duration(PELVIC_RELAXER)}`, lead('leaf'))),
  h('p', { class: 'hint' }, 'Voor man en vrouw, 1 keer per dag. Eerst liggend, na 2 weken zittend, na 4 weken staand en telkens langer vasthouden. Span ook kort aan vlak voor je hoest, niest, springt of iets tilt.')];

/** Klachten en tips (route #/bekkenbodem). */
export function renderPelvicInfo() {
  const st = pelvicNow();
  return h('div', { class: 'page' }, back(), pageHead('Bekkenbodem', 'Klachten en tips'),
    pelvicTiles(st),
    st.rest || st.gentle ? h('div', { class: 'card' }, h('b', {}, st.rest ? 'Rustdagen' : 'Rustig heropbouwen'),
      h('p', { class: 'small' }, st.rest ? `Tot en met ${longDate(store.get().pelvicRest)} niet knijpen, enkel ontspannen.`
        : 'De oefening is een paar dagen korter en zachter. Voel je weer druk of steken, kies dan opnieuw hieronder.')) : null,
    h('h2', { class: 'section' }, 'Hoe voel je je na het oefenen?'),
    complaintChoices(h('div')),
    PELVIC_TIPS.map(([title, list]) => [h('h2', { class: 'section' }, title),
      h('div', { class: 'card' }, h('ul', { class: 'bullets small' }, list.map((t) => h('li', {}, t))))]),
    h('p', { class: 'hint' }, 'Algemene richtlijnen, geen diagnose. Twijfel je, of blijven de klachten? Een bekkenbodemkinesitherapeut kan je bekkenbodem onderzoeken; je hebt een voorschrift van je huisarts nodig voor terugbetaling.'));
}

export function renderCalm() {
  const rows = (list, ic) => h('div', { class: 'card list-card' },
    list.map((e) => listRow(`#/rust/${e.id}`, e.name, `${e.sub} · ${duration(e)}`, lead(ic))));
  return h('div', { class: 'page' },
    pageHead('Rust', 'Tot rust komen'),
    statTiles(),
    pelvicCard(),
    h('h2', { class: 'section' }, 'Ademhaling'), rows(BREATHS, 'wind'),
    h('h2', { class: 'section' }, 'Begeleid'), rows(GUIDED, 'leaf'),
    h('h2', { class: 'section' }, 'Nek, schouders en rug'), rows(DESK, 'refresh'),
    h('p', { class: 'hint' }, 'Zittend of staand aan je bureau, zonder materiaal. Rustig en zonder pijn. Tintelingen of uitstraling in je arm, of blijft de pijn? Stop en ga langs bij je huisarts of kinesitherapeut.'),
    h('div', { class: 'card list-card' }, listRow('#/houding', 'Houding', 'Werkhouding aan je bureau en oefeningen om rechter te staan', lead('user'))),
    h('p', { class: 'hint' }, 'Tip: na een training of voor het slapengaan helpt 5 minuten al.'));
}
// ---------------------------------------------------------------- speler
let ses = null;   // lopende sessie: { timer, wake, save }

const SCALE = { in: 1, top: 1.1, out: 0.55 };   // cirkelgrootte per ademfase (hold/rest: blijft)
const tabbar = (show) => { const n = document.getElementById('tabs'); if (n) n.hidden = !show; };

/** Stopt een lopende sessie en bewaart de minuten; geeft het aantal bewaarde minuten terug. */
export function leavingCalm() {
  if (!ses) return 0;
  const s = ses;
  ses = null;
  clearInterval(s.timer);
  s.wake?.release().catch(() => {});
  return s.save();
}

function save(id, sec) {
  const min = Math.round(sec / 60);
  if (min < 1) return 0;
  store.update((s) => { s.calm = [...(s.calm || []), { date: today(), id, min }]; });
  return min;
}

export function renderCalmSession(rerender, id) {
  const pelvic = id === PELVIC || id === PELVIC_RELAX;
  const ex = pelvic ? pelvicFor(id) : exerciseById(id);
  if (!ex) return h('div', { class: 'page' }, h('p', {}, 'Oefening niet gevonden.'));
  if (ex.items) return deskSession(ex);
  const breath = !!ex.pattern || pelvic; // cirkel (bekkenbodem: klein = aanspannen)
  let minutes = ex.minutes?.[1];   // gekozen duur (enkel ademhaling en stille meditatie)
  let tl = timeline(ex, minutes);

  // ---- elementen
  const orb = h('div', { class: 'orb' });
  const orbText = h('div', { class: 'orb-text' });
  const orbCount = h('div', { class: 'orb-count' });
  const visual = breath
    ? h('div', { class: 'orb-wrap' }, orb, h('div', { class: 'orb-label' }, orbText, orbCount))
    : h('div', { class: 'center-box' });
  const stepText = h('p', { class: 'calm-step' });
  const timeLeft = h('div', { class: 'center muted small' });
  const durationRow = ex.minutes ? h('div', { class: 'calm-row' }, h('span', { class: 'muted small' }, 'Duur'),
    segmented(ex.minutes.map((m) => [m, `${m} min`]), (m) => m === minutes,
      (m) => { minutes = m; tl = timeline(ex, m); drawIdle(); }, true)) : null;
  const startBtn = h('button', { class: 'btn primary wide big-btn' }, icon('play'), 'START');
  const stopBtn = h('button', { class: 'btn ghost wide', hidden: true }, 'Stoppen');
  const page = h('div', { class: 'page workout calm' },
    h('div', { class: 'wo-top' },
      h('button', { class: 'icon-btn', 'aria-label': 'Sluiten', onclick: () => stop(true) }, icon('x')),
      h('div', { class: 'wo-title' }, h('b', {}, ex.name), h('span', { class: 'muted small' }, pelvic ? ex.sub : breath ? 'Ademhaling' : 'Begeleid')),
      h('span')),
    visual, stepText, timeLeft, durationRow, startBtn, stopBtn);

  // ---- toestand
  let elapsed = 0;       // seconden vóór de laatste (her)start
  let startedAt = null;  // Date.now() bij (her)start, null = gepauzeerd
  let idx = -1;          // huidige fase/stap
  const now = () => elapsed + (startedAt ? (Date.now() - startedAt) / 1000 : 0);

  function drawIdle() {
    const total = totalSeconds(tl);
    timeLeft.textContent = breath ? `${mmss(total)} min` : `${tl.length} stappen`;
    if (breath) { orbText.textContent = 'Klaar?'; orbCount.textContent = ''; }
    else visual.replaceChildren(ring(0, 1, { size: 200, stroke: 12, label: mmss(total), sub: 'min', color: 'var(--blue)' }));
    stepText.textContent = ex.why || ex.sub;
  }

  function tick() {
    const t = now();
    const total = totalSeconds(tl);
    const pos = positionAt(tl, t);
    if (pos.i >= tl.length) { finish(); return; }
    const ph = tl[pos.i];
    if (pos.i !== idx) {
      idx = pos.i;
      if (!breath) stepText.textContent = ph.text;
      else {
        orbText.textContent = ph.text;
        stepText.textContent = ph.say || '';
        if (ph.kind in SCALE) {
          orb.style.transition = `transform ${pos.left}s ease-in-out`;
          orb.style.transform = `scale(${SCALE[ph.kind]})`;
        }
      }
    }
    if (breath) orbCount.textContent = Math.ceil(pos.left);
    else visual.replaceChildren(ring(t, total, { size: 200, stroke: 12, label: mmss(total - t), sub: 'nog', color: 'var(--blue)' }));
    timeLeft.textContent = breath ? `nog ${mmss(total - t)}` : `Stap ${idx + 1} van ${tl.length}`;
  }

  function run() {
    startedAt = Date.now();
    idx = -1;   // huidige fase opnieuw instellen, zodat de cirkel verder loopt na een pauze
    tick();
    ses.timer = setInterval(tick, 250);
    startBtn.replaceChildren('Pauze');
  }

  function pause() {
    elapsed = now(); startedAt = null;
    clearInterval(ses.timer);
    orb.style.transform = getComputedStyle(orb).transform;   // cirkel bevriezen
    orb.style.transition = 'none';
    startBtn.replaceChildren(icon('play'), 'Verder');
  }

  function start() {
    const s = ses = { timer: null, wake: null, save: () => save(id, now()) };
    navigator.wakeLock?.request('screen').then((w) => { s.wake = w; }).catch(() => {});
    if (durationRow) durationRow.hidden = true;
    stopBtn.hidden = false;
    if (breath) stepText.textContent = '';
    tabbar(false);
    run();
  }

  function stop(leave) {
    const min = leavingCalm();
    tabbar(true);
    if (min) toast(`${min} min bewaard`);
    if (leave) history.length > 1 ? history.back() : (location.hash = '#/rust');
    else rerender();
  }

  function finish() {
    elapsed = totalSeconds(tl); startedAt = null;
    const min = leavingCalm();
    tabbar(true);
    page.replaceChildren(
      h('div', { class: 'center-box done-hero' }, h('div', { class: 'logo' }, icon('check')), h('h1', {}, 'Mooi zo'),
        h('p', { class: 'muted' }, `${ex.name} · ${min} min`)),
      ...(pelvic ? [pelvicTiles(), ...(id === PELVIC ? [h('h2', { class: 'section' }, 'Hoe voelde het?'), complaintChoices(h('div'))] : []),
        h('a', { class: 'btn ghost wide', href: '#/bekkenbodem' }, 'Klachten en tips')]
        : [statTiles(), h('p', { class: 'hint' }, 'Sta rustig op en neem het gevoel mee in je dag.')]),
      h('a', { class: 'btn ghost wide', href: '#/rust' }, 'Naar Rust'),
      h('a', { class: 'btn ghost wide', href: '#/vandaag' }, 'Naar vandaag'));
  }

  startBtn.addEventListener('click', () => (!ses ? start() : startedAt ? pause() : run()));
  stopBtn.addEventListener('click', () => stop(false));
  drawIdle();
  return page;
}

/**
 * Bureauroutine (nek, schouders, rug) stap per stap zoals een training: oefening, uitleg, voorbeeldvideo, klok die je
 * zelf start (per kant), vorige/volgende. Minuten = tijd van start tot klaar.
 */
function deskSession(ex) {
  const page = h('div', { class: 'page workout calm' });
  let i = -1, started = 0;
  const top = (sub) => h('div', { class: 'wo-top' },
    h('button', { class: 'icon-btn', 'aria-label': 'Sluiten', onclick: () => { const min = leavingCalm(); tabbar(true); if (min) toast(`${min} min bewaard`); history.length > 1 ? history.back() : (location.hash = '#/rust'); } }, icon('x')),
    h('div', { class: 'wo-title' }, h('b', {}, ex.name), h('span', { class: 'muted small' }, sub)), h('span'));
  const go = (to) => {
    stopTimer();
    i = to;
    if (i >= ex.items.length) return finish();
    if (i < 0) return page.replaceChildren(top('Begeleid'), h('h1', { class: 'center' }, ex.name), h('p', { class: 'calm-step' }, DESK_START),
      h('div', { class: 'center muted small' }, `${ex.items.length} oefeningen · ${duration(ex)}`),
      h('div', { class: 'card' }, h('ol', { class: 'bullets small' }, ex.items.map((s) => h('li', {}, s.sides ? `${s.name} (links en rechts)` : s.name)))),
      h('button', { class: 'btn primary wide big-btn', onclick: () => {
        started = Date.now();
        ses = { timer: null, wake: null, save: () => save(ex.id, (Date.now() - started) / 1000) };
        navigator.wakeLock?.request('screen').then((w) => { if (ses) ses.wake = w; }).catch(() => {});
        tabbar(false); go(0);
      } }, icon('play'), 'START'));
    const s = ex.items[i];
    page.replaceChildren(...[top(`Oefening ${i + 1} van ${ex.items.length}`), progress(i / ex.items.length, 'var(--blue)'),
      h('div', { class: 'wo-name' }, s.name),
      h('p', { class: 'calm-step' }, s.text),
      s.sides ? h('div', { class: 'center muted small' }, 'Links en rechts') : null,
      s.hold ? timedHelper(s.hold, null, s.sides || 1) : h('div', { class: 'center muted wo-simple' }, 'In je eigen tempo'),
      h('button', { class: 'btn primary wide big-btn', onclick: () => go(i + 1) }, icon('check'), i === ex.items.length - 1 ? 'KLAAR' : 'VOLGENDE'),
      s.video ? h('a', { class: 'btn ghost wide', href: youtube(s.video), target: '_blank', rel: 'noopener' }, icon('play'), 'Voorbeeldvideo') : null,
      i > 0 ? h('button', { class: 'btn ghost wide', onclick: () => go(i - 1) }, icon('back'), 'Vorige oefening') : null].filter(Boolean));
  };
  const finish = () => {
    const min = leavingCalm();
    tabbar(true);
    page.replaceChildren(
      h('div', { class: 'center-box done-hero' }, h('div', { class: 'logo' }, icon('check')), h('h1', {}, 'Mooi zo'),
        h('p', { class: 'muted' }, `${ex.name}${min ? ` · ${min} min` : ''}`)),
      statTiles(),
      h('p', { class: 'hint' }, 'Schouders laag, adem diep uit. Tip: sta elk uur even op en beweeg.'),
      h('a', { class: 'btn ghost wide', href: '#/rust' }, 'Naar Rust'),
      h('a', { class: 'btn ghost wide', href: '#/vandaag' }, 'Naar vandaag'));
  };
  go(-1);
  return page;
}
