// Uitvoermodus: stap voor stap door de training, sets loggen, rusttimer en intervaltimer.
import { h, icon, ring, progress, choiceSheet, segmented } from '../ui.js';
import * as ts from '../training/training-store.js';
import { BLOCKS, itemTarget, bandText, previousSets, SKIP_REASONS, replaceItem, shortVersion } from '../training/library.js';
import { addDays } from '../dates.js';
import { alternatives, byCode, exName, targetText } from '../training/catalog.js';
import { skippedCard, adviceText, complaintSheet } from './training.js';
import { bodyMap } from './body.js';

const DRAFT_KEY = 'sport-web-draft'; // + '-' + datum: één klad per training
let run = null;          // lopende training
let timer = null;        // setInterval-id
let wakeLock = null;

function saveDraft() {
  try { localStorage.setItem(`${DRAFT_KEY}-${run.date}`, JSON.stringify({ ...run, steps: undefined })); } catch { /* geen opslag */ }
}
function loadDraft(date) {
  try {
    const d = JSON.parse(localStorage.getItem(`${DRAFT_KEY}-${date}`) || localStorage.getItem(DRAFT_KEY) || 'null'); // zonder datum: van vóór v70
    return d && d.date === date ? d : null;
  } catch { return null; }
}
/** Klad van deze training weg, en kladden van meer dan een week oud. */
function clearDraft(date) {
  try {
    const old = `${DRAFT_KEY}-${addDays(date, -7)}`;
    for (const k of Object.keys(localStorage)) if (k === DRAFT_KEY || k === `${DRAFT_KEY}-${date}` || (k.startsWith(`${DRAFT_KEY}-`) && k < old)) localStorage.removeItem(k);
  } catch { /* geen opslag */ }
}

/** Zet de training om naar stappen: één per set, per opwarmoefening of per intervalblok. */
function buildSteps(w) {
  const steps = [];
  w.items.forEach((item, idx) => {
    if (item.work != null) steps.push({ kind: 'interval', idx, sec: item.sets * (item.work + item.rest) });
    else if (item.block === 'WARMUP' || item.block === 'COOLDOWN') steps.push({ kind: 'simple', idx });
    else for (let s = 1; s <= item.sets; s++) steps.push({ kind: 'set', idx, set: s });
  });
  return steps;
}

// ---------------------------------------------------------------- geluid
let audio = null;
// 'ambient' = mengen met Spotify e.d. i.p.v. de muziek te pauzeren (iOS 16.4+). Telkens opnieuw zetten: na een video
// (YouTube) of terug uit de achtergrond kan iOS het terugzetten. Op de achtergrond de geluidscontext sluiten, zodat
// de app bij terugkeren de muziek niet onderbreekt; de volgende piep maakt een nieuwe.
const ambient = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* */ } };
ambient();
document.addEventListener('visibilitychange', () => {
  ambient();
  if (document.hidden) { try { audio?.close(); } catch { /* */ } audio = null; } else if (run) keepAwake();
});
function beep(freq = 880, ms = 180) {
  try {
    ambient();
    if (audio && audio.state !== 'running') { try { audio.close(); } catch { /* */ } audio = null; }
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = freq;
    g.gain.value = 0.15;
    o.connect(g); g.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + ms / 1000);
    navigator.vibrate?.(ms);
  } catch { /* geen geluid */ }
}

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* niet ondersteund */ }
}

export function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

// ---------------------------------------------------------------- scherm
/** @param short korte versie (± 20 min), zie shortVersion */
export function renderWorkout(rerender, date, short = false) {
  stopTimer();
  const day = ts.dayOn(date);
  if (!day) return h('div', { class: 'page' }, h('p', {}, 'Geen training op deze dag.'));
  if (!run || run.date !== date) {
    const draft = loadDraft(date);
    run = draft || { date, workout: day.workout, started: new Date().toISOString(), pos: 0, sets: [], values: {},
      phase: 'work', restUntil: null, finished: false, short, active: 0, last: Date.now() };
  }
  const w = withToday(ts.resolveDay(day));
  run.steps = buildSteps(w);
  keepAwake();

  if (run.finished || run.pos >= run.steps.length) return finishScreen(w, rerender);
  const step = run.steps[run.pos];
  const item = w.items[step.idx];
  if (run.phase === 'rest') return restScreen(w, rerender);
  if (step.kind === 'interval') return intervalScreen(w, item, rerender);
  return workScreen(w, step, item, rerender);
}

function shell(w, content, rerender) {
  return h('div', { class: 'page workout' },
    h('div', { class: 'wo-top' },
      h('button', {
        class: 'icon-btn', 'aria-label': 'Stoppen',
        onclick: () => {
          const any = run.sets.length || run.skipped?.length;
          if (any && confirm('Training stoppen en opslaan wat je al deed?')) { run.finished = true; saveDraft(); rerender(); return; }
          if (!any && confirm('Training stoppen zonder op te slaan?')) {
            stopTimer(); clearDraft(run.date); const d = run.date; run = null; location.hash = `#/training/dag/${d}`;
          }
        },
      }, icon('x')),
      h('div', { class: 'wo-title' }, h('b', {}, run.short ? `${w.title} · kort` : w.title), h('span', { class: 'muted small' }, `Stap ${Math.min(run.pos + 1, run.steps.length)} van ${run.steps.length}`)),
      h('span')),
    progress(run.pos / run.steps.length),
    content, backBtn(rerender));
}

/** Keuzeblad: de rest van deze oefening overslaan met een reden (komt mee in de resultaten). */
function skipSheet(item, rerender) {
  choiceSheet(`${item.exercise.name} overslaan`, Object.entries(SKIP_REASONS).map(([reason, title]) => ({
    title, onClick: () => skipItem(item, reason, rerender),
  })));
}

/** Advies door een klacht: overslaan met 1 tik, of lichter (1 set minder, telt niet voor de progressie). */
const adviceCard = (item, rerender) => (item.advice ? h('div', { class: 'card warn-card' },
  h('b', {}, adviceText(item)),
  item.advice.effect === 'skip'
    ? h('button', { class: 'btn primary wide', onclick: () => skipItem(item, 'pain', rerender) }, 'Overslaan')
    : h('div', { class: 'small muted' }, 'Rustig tempo, stop 3 à 4 herhalingen vóór je limiet. Pijn? Overslaan. Telt niet mee voor je niveau.')) : null);

function skipItem(item, reason, rerender) {
  mark();
  const { idx } = run.steps[run.pos];
  let sets = 0;
  while (run.pos < run.steps.length && run.steps[run.pos].idx === idx) { run.pos++; sets++; }
  run.skipped = [...(run.skipped || []), { code: item.exercise.code, block: item.block, reason, sets }];
  stopTimer();
  run.interval = null;
  run.phase = 'work';
  saveDraft();
  rerender();
}

/** Onthoudt waar je stond vóór je een stap afrondt of overslaat, zodat "Vorige stap" alles terugzet. */
function mark() {
  countActive(run.steps[run.pos]?.sec);
  (run.history ||= []).push({ pos: run.pos, sets: run.sets.length, skipped: run.skipped?.length || 0 });
}

/** Actieve tijd: een pauze van meer dan 15 min (plus de duur van een lang blok, bv. crosstrainer) telt niet mee. */
function countActive(sec = 0) {
  const now = Date.now();
  run.active = (run.active || 0) + Math.min(now - (run.last || Date.parse(run.started)), (15 * 60 + sec) * 1000);
  run.last = now;
}

/** Terug naar de vorige stap (per ongeluk op klaar getikt): wat je in die stap bewaarde, vervalt. */
const backBtn = (rerender) => (run.history?.length ? h('button', {
  class: 'btn ghost wide',
  onclick: () => {
    const p = run.history.pop();
    stopTimer();
    Object.assign(run, { pos: p.pos, phase: 'work', interval: null, finished: false });
    run.sets.length = p.sets;
    if (run.skipped) run.skipped.length = p.skipped;
    saveDraft(); rerender();
  },
}, icon('back'), 'Vorige stap') : null);

function next(rerender, restSec = 0) {
  run.pos++;
  if (restSec > 0 && run.pos < run.steps.length) {
    run.phase = 'rest';
    run.restUntil = Date.now() + restSec * 1000;
  } else {
    run.phase = 'work';
  }
  saveDraft();
  rerender();
}

function workScreen(w, step, item, rerender) {
  const ex = item.exercise;
  const isSet = step.kind === 'set';
  const key = `${step.idx}`;
  const timed = ex.measure === 'TIME';
  const prev = isSet ? previousSets(ex.code, ts.training().sessions, run.date) : [];
  // start op je vorige resultaat voor deze set, anders op wat je net deed, anders de ondergrens
  const setKey = `${key}-${step.set}`;
  let value = run.values[setKey] ?? prev[step.set - 1]?.value ?? run.values[key] ?? (isSet ? item.min : 0);
  const valueEl = h('div', { class: 'wo-value' }, value);
  const setValue = (v) => { value = Math.max(0, v); valueEl.textContent = value; run.values[key] = value; run.values[setKey] = value; };

  const content = [
    ...exHead(item),
    adviceCard(item, rerender),
    h('div', { class: 'wo-target' }, isSet ? `Set ${step.set} van ${item.sets} · doel ${item.min === item.max ? item.min : `${item.min}–${item.max}`}${timed ? ' s' : ''}${ex.perSide ? ' per kant' : ''}` : itemTarget(item)),
    item.note ? h('div', { class: 'small muted center' }, item.note) : null,
    item.band ? h('div', { class: 'chip accent wo-band' }, bandText(item)) : null,
    isSet ? bodyMap(ex.muscles, { small: true }) : null,
  ];

  if (isSet) {
    content.push(
      h('div', { class: 'wo-stepper' },
        h('button', { class: 'round-btn', onclick: () => setValue(value - (timed ? 5 : 1)) }, '−'),
        valueEl,
        h('button', { class: 'round-btn', onclick: () => setValue(value + (timed ? 5 : 1)) }, '+')),
      h('div', { class: 'center muted small' }, timed ? 'seconden volgehouden' : 'herhalingen gedaan'),
      prev.length ? h('div', { class: 'center small prev' }, `Vorige keer: ${prev.map((s) => s.value).join(' · ')}`) : null,
      timed ? timedHelper(item.max, setValue, ex.perSide ? 2 : 1) : null,
      h('button', {
        class: 'btn primary wide big-btn',
        onclick: () => {
          mark();
          run.sets.push({ code: ex.code, block: item.block, set: step.set, value, targetMax: item.max,
            band: item.band || null, steps: item.steps ?? null, ...(item.advice?.effect === 'light' ? { light: true } : {}) });
          beep(660, 120);
          const lastOfItem = step.set === item.sets;
          next(rerender, lastOfItem ? Math.min(item.rest, 90) : item.rest);
        },
      }, icon('check'), 'SET KLAAR'));
  } else {
    content.push(
      timed ? timedHelper(item.max, null, ex.perSide ? 2 : 1) : h('div', { class: 'center muted wo-simple' }, ex.perSide ? 'Beide kanten' : 'Rustig en gecontroleerd'),
      h('button', { class: 'btn primary wide big-btn', onclick: () => { mark(); next(rerender, item.rest); } }, icon('check'), 'KLAAR'));
  }
  content.push(h('a', { class: 'btn ghost wide', href: `#/oefening/${ex.code}` }, 'Uitleg en video'),
    isSet && alternatives(ex, ts.training().equipment, ts.training().levels).length
      ? h('button', { class: 'btn ghost wide', onclick: () => swapSheet(step.idx, item, rerender) }, icon('swap'), 'Andere oefening') : null,
    h('button', { class: 'btn ghost wide', onclick: () => skipSheet(item, rerender) }, 'Oefening overslaan'));
  return shell(w, content, rerender);
}

/** Aftelklok voor tijdsoefeningen (plank, opwarming, stretches); start altijd zelf. Per kant: de klok per kant. */
export function timedHelper(seconds, onDone, sides = 1) {
  let left = seconds;
  let side = 1;
  let running = false;
  const start = () => (sides > 1 ? `Start kant ${side}` : 'Start klok');
  const label = h('div', { class: 'ring-value' }, `${left}`);
  const sideEl = h('span', { class: 'muted small' }, sides > 1 ? `seconden · kant 1 van ${sides}` : 'seconden');
  const btn = h('button', { class: 'btn ghost wide' }, start());
  const wrap = h('div', { class: 'timed' }, h('div', { class: 'timed-clock' }, label, sideEl), btn);
  const tick = () => {
    left--;
    label.textContent = `${Math.max(0, left)}`;
    if (left === 3 || left === 2 || left === 1) beep(520, 80);
    if (left > 0) return;
    stopTimer(); running = false; beep(990, 400);
    left = seconds;
    if (side < sides) side++;
    else { side = 1; onDone?.(seconds); }
    label.textContent = `${left}`;
    if (sides > 1) sideEl.textContent = `seconden · kant ${side} van ${sides}`;
    btn.textContent = side > 1 ? start() : 'Opnieuw';
  };
  btn.addEventListener('click', () => {
    if (running) { stopTimer(); running = false; btn.textContent = 'Verder'; return; }
    stopTimer();
    running = true;
    btn.textContent = 'Pauze';
    timer = setInterval(tick, 1000);
  });
  return wrap;
}

/** Grote aftelklok (m:ss) voor rust en intervallen. */
const clock = (left, total, sub, color) => ring(left, total, { size: 220, stroke: 16, label: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, sub, color });

/** Blok (opwarming, kern, ...) en naam van de oefening met link naar de uitleg. */
const exHead = (item) => [h('div', { class: 'eyebrow wo-block' }, BLOCKS[item.block]),
  h('a', { class: 'wo-name', href: `#/oefening/${item.exercise.code}` }, item.exercise.name, icon('chevronR', 'muted'))];

function restScreen(w, rerender) {
  const step = run.steps[run.pos];
  const item = w.items[step.idx];
  const total = Math.max(1, Math.round((run.restUntil - Date.now()) / 1000));
  const ringWrap = h('div', { class: 'center-box' });
  const draw = () => {
    const left = Math.max(0, Math.ceil((run.restUntil - Date.now()) / 1000));
    ringWrap.replaceChildren(clock(left, total, 'rust', 'var(--blue)'));
    if (left <= 3 && left > 0) beep(520, 80);
    if (left <= 0) { stopTimer(); beep(990, 400); run.phase = 'work'; saveDraft(); rerender(); }
  };
  draw();
  timer = setInterval(draw, 1000);
  return shell(w, [
    h('div', { class: 'eyebrow wo-block' }, 'Rust'),
    ringWrap, rirCard(w),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn ghost', onclick: () => { run.restUntil += 30000; saveDraft(); rerender(); } }, '+30 s'),
      h('button', { class: 'btn primary', onclick: () => { stopTimer(); run.phase = 'work'; saveDraft(); rerender(); } }, 'Overslaan')),
    h('div', { class: 'card next-up' }, h('div', { class: 'small muted' }, 'Hierna'),
      h('b', {}, item.exercise.name), h('div', { class: 'small muted' }, step.kind === 'set' ? `Set ${step.set} van ${item.sets}` : itemTarget(item))),
  ], rerender);
}

/**
 * Na de laatste set van een krachtoefening: hoeveel herhalingen had je nog over? (rir op die set: 0, 1 = 1–2, 3 = 3+).
 * 0 = tot het uiterste → de progressie wacht nog een keer (zie suggest in library.js).
 */
function rirCard(w) {
  const prev = run.steps[run.pos - 1], last = run.sets.at(-1);
  const item = prev?.kind === 'set' && w.items[prev.idx];
  if (!item || item.block !== 'MAIN' || prev.set !== item.sets || last?.code !== item.exercise.code) return null;
  return h('div', { class: 'card' }, h('div', { class: 'small muted' }, `${item.exercise.name}: hoeveel herhalingen had je nog over?`),
    segmented([[0, '0'], [1, '1–2'], [3, '3 of meer']], (v) => last.rir === v, (v) => { last.rir = v; saveDraft(); }));
}

function intervalScreen(w, item, rerender) {
  const ex = item.exercise;
  const one = item.sets === 1; // één blok (cardio): geen rondes
  const st = run.interval && run.interval.idx === run.steps[run.pos].idx ? run.interval
    : (run.interval = { idx: run.steps[run.pos].idx, round: 1, phase: 'ready', until: null, done: 0 });
  const ringWrap = h('div', { class: 'center-box' });
  const info = h('div', { class: 'center wo-target' });
  const btn = h('button', { class: 'btn primary wide big-btn' });
  const stop = h('button', { class: 'btn ghost wide' });

  const finishIntervals = () => {
    stopTimer();
    mark();
    run.sets.push({ code: ex.code, block: item.block, set: 1, value: st.done, targetMax: item.sets, band: null, steps: null });
    run.interval = null;
    next(rerender, 0);
  };
  // ronde gedaan (klok op 0 of zelf "Ronde klaar"): laatste → bewaren, anders rust; daarna start je zelf de volgende
  const roundDone = () => {
    st.done++;
    if (st.round >= item.sets) { beep(990, 600); finishIntervals(); return true; }
    st.phase = 'rest'; st.until = Date.now() + item.rest * 1000; beep(440, 300);
    saveDraft(); return false;
  };
  const startRound = () => {
    if (st.phase === 'rest') st.round++;
    st.phase = 'work'; st.until = Date.now() + item.work * 1000; beep(990, 300); saveDraft();
  };
  const draw = () => {
    const left = st.until ? Math.max(0, Math.ceil((st.until - Date.now()) / 1000)) : item.work;
    const total = st.phase === 'rest' ? item.rest : item.work;
    ringWrap.replaceChildren(clock(left, total, st.phase === 'rest' ? 'rust' : st.phase === 'work' ? 'werk!' : 'klaar?', st.phase === 'rest' ? 'var(--blue)' : 'var(--accent)'));
    info.textContent = one ? '' : `Ronde ${st.round} van ${item.sets}${st.done ? ` · ${st.done} gedaan` : ''}`;
    btn.replaceChildren(st.phase === 'work' ? (one ? 'KLAAR' : 'RONDE KLAAR') : one ? 'START' : `START RONDE ${st.phase === 'rest' ? st.round + 1 : st.round}`);
    stop.replaceChildren(st.done ? `Stoppen en ${st.done} ${st.done === 1 ? 'ronde' : 'rondes'} bewaren` : 'Oefening overslaan');
    if (st.until && left <= 3 && left > 0) beep(520, 80);
    if (st.until && left <= 0) {
      if (st.phase === 'work') { if (roundDone()) return; } else {
        // rust voorbij: wachten tot je zelf start
        st.round++; st.phase = 'ready'; st.until = null; beep(990, 300); stopTimer(); saveDraft(); draw();
      }
    }
  };
  btn.addEventListener('click', () => {
    if (st.phase === 'work') { if (roundDone()) return; } else startRound();
    stopTimer(); timer = setInterval(draw, 250); draw();
  });
  stop.addEventListener('click', () => {
    if (!st.done) skipSheet(item, rerender);
    else if (confirm(`Stoppen met ${ex.name}? Je ${st.done === 1 ? 'ronde wordt' : `${st.done} rondes worden`} bewaard.`)) finishIntervals();
  });
  draw();
  if (st.phase !== 'ready') timer = setInterval(draw, 250);
  return shell(w, [
    ...exHead(item),
    h('div', { class: 'wo-target' }, itemTarget(item)),
    item.note ? h('div', { class: 'small muted center' }, item.note) : null,
    adviceCard(item, rerender),
    ringWrap, info, btn, stop,
    h('p', { class: 'hint' }, ex.code.startsWith('BAG') ? 'Combinaties: 1-2, 1-2-3, 1-2-3-2. Handen terug naar je gezicht, blijf bewegen.' : ex.tips[0] || ''),
  ], rerender);
}

function finishScreen(w, rerender) {
  stopTimer();
  let rpe = null; // optioneel: enkel als je zelf iets aantikt
  const notes = h('input', { type: 'text', placeholder: 'Notitie (mag leeg)' });
  const rpeWrap = h('div', { class: 'rpe' });
  const drawRpe = () => rpeWrap.replaceChildren(...[...Array(10)].map((_, i) => h('button', {
    class: rpe === i + 1 ? 'on' : '', onclick: () => { rpe = i + 1; drawRpe(); },
  }, i + 1)));
  drawRpe();
  const mainSets = run.sets.filter((s) => s.block === 'MAIN').length;
  countActive();
  const minutes = Math.max(1, Math.round(run.active / 60000));
  return h('div', { class: 'page workout' },
    h('div', { class: 'center-box done-hero' }, h('div', { class: 'logo' }, icon('check')), h('h1', {}, 'Goed gedaan!'),
      h('p', { class: 'muted' }, `${w.title} · ${minutes} min${mainSets ? ` · ${mainSets} krachtsets` : ''}`)),
    h('div', { class: 'card' }, h('h2', {}, 'Hoe zwaar was het? (mag leeg)'), rpeWrap,
      h('div', { class: 'small muted', style: { marginTop: '8px' } }, '1 = heel licht · 7 = stevig, nog 2–3 herhalingen over · 10 = alles gegeven')),
    skippedCard(run.skipped),
    h('div', { class: 'card' }, notes),
    h('button', { class: 'btn ghost wide', onclick: () => complaintSheet(() => {}) }, icon('heart'), 'Geforceerd, spierpijn of iets anders?'),
    h('button', {
      class: 'btn primary wide big-btn',
      onclick: () => {
        try {
          const result = ts.saveSession({ date: run.date, workout: run.workout, started: run.started, minutes, short: run.short,
            ended: new Date().toISOString(), rpe, notes: notes.value, sets: run.sets, skipped: run.skipped });
          const date = run.date;
          clearDraft(date); run = null;
          try { wakeLock?.release(); } catch { /* */ }
          showResult(result, date);
        } catch (e) { alert(e.message); }
      },
    }, 'OPSLAAN'),
    backBtn(rerender));
}

function showResult(result, date) {
  sessionStorage.setItem('sport-result', JSON.stringify(result));
  location.hash = `#/training/klaar/${date}`;
}

export function renderResult(rerender, date) {
  let result;
  try { result = JSON.parse(sessionStorage.getItem('sport-result') || 'null'); } catch { result = null; }
  const page = h('div', { class: 'page' },
    h('div', { class: 'center-box done-hero' }, h('div', { class: 'logo' }, icon('check')), h('h1', {}, 'Opgeslagen')));
  if (result?.records?.length) {
    page.append(h('div', { class: 'card' }, h('h2', {}, 'Nieuwe records'),
      result.records.map((r) => h('div', { class: 'fact' }, h('span', {}, r.name), h('b', {}, `${r.value}${r.measure === 'TIME' ? ' s' : ''}`)))));
  }
  for (const s of result?.suggestions || []) {
    const card = h('div', { class: 'card tip' }, h('p', {}, s.message));
    card.append(h('div', { class: 'btn-row' },
      h('button', { class: 'btn primary', onclick: () => { ts.applyProgress(s); card.replaceChildren(h('p', { class: 'muted' }, 'Toegepast. Volgende training gebruikt dit niveau.')); } }, 'Doen'),
      h('button', { class: 'btn ghost', onclick: () => card.remove() }, 'Nog niet')));
    page.append(card);
  }
  if (!result?.suggestions?.length && !result?.records?.length) {
    page.append(h('p', { class: 'muted center' }, 'Blijf zo doorgaan. Haal je in alle sets de bovengrens, dan stelt de app een zwaardere variant voor.'));
  }
  page.append(h('a', { class: 'btn ghost wide', href: `#/training/dag/${date}` }, 'Naar de training'),
    h('a', { class: 'btn ghost wide', href: '#/vandaag' }, 'Naar vandaag'));
  return page;
}

export function leavingWorkout() {
  stopTimer();
}

/** Korte versie (run.short), vandaag vervangen oefeningen (run.replace = { itemIndex: code }) toepassen, plus advies bij klachten (overslaan of lichter). */
function withToday(full) {
  const t = ts.training(), w = run.short ? shortVersion(full) : full;
  return ts.withAdvice({ ...w, items: w.items.map((it, i) => (run.replace?.[i] ? replaceItem(it, byCode(run.replace[i]), t.levels) : it)) }, run.date);
}

/**
 * Andere oefening voor dezelfde spieren: kies er een, daarna enkel vandaag of altijd (bv. geen materiaal of last).
 * Altijd = training.replace; een eerder vast vervangen oefening kan je hier ook terugzetten.
 */
function swapSheet(idx, item, rerender) {
  const t = ts.training();
  const use = (code, always) => {
    if (always) { ts.setReplace(item.replaced || item.exercise.code, code === item.replaced ? null : code); delete run.replace?.[idx]; }
    else run.replace = { ...run.replace, [idx]: code };
    run.values = {};
    saveDraft(); rerender();
  };
  const ask = (ex) => choiceSheet(ex.name, [
    { title: 'Enkel vandaag', sub: 'Volgende keer krijg je weer de gewone oefening.', onClick: () => use(ex.code, false) },
    { title: 'Altijd vervangen', sub: `Voortaan ${ex.name} in de plaats van ${exName(item.replaced || item.exercise.code)}.`, onClick: () => use(ex.code, true) },
  ]);
  const back = item.replaced && byCode(item.replaced);
  choiceSheet('Andere oefening', [
    back ? { title: `Terug naar ${back.name}`, sub: 'Je vaste vervanging ongedaan maken.', onClick: () => use(back.code, true) } : null,
    ...alternatives(item.exercise, t.equipment, t.levels).map((ex) => ({
      title: ex.name, sub: `${targetText(ex)} · ${ex.muscles}`, onClick: () => setTimeout(() => ask(ex), 300),
    })),
  ]);
}
