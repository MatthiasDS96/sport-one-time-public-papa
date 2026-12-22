import {
  h, icon, chip, nl, sheet, toast, titleHead, backHead, dayStrip, weekName, SWIPE_HINT, tile, listRow, segmented, choiceSheet, fact, numInput,
} from '../ui.js';
import * as ts from '../training/training-store.js';
import {
  BLOCKS, DAY_TYPES, SWAP, workoutName, phaseName, itemTarget, bandText, estimatedMinutes, finisherText, ACTIVITIES, INTENSITIES, WEEKS, SKIP_REASONS, shortVersion,
} from '../training/library.js';
import { exName } from '../training/catalog.js';
import { COMPLAINTS, AREAS, complaintName } from '../training/complaints.js';
import { progressOf } from '../progress.js';
import { mondayOf, dayName, dayShort, shortDate, longDate, today, dayIndex, parse, holiday } from '../dates.js';
import { row } from './today.js';

const STATUS = {
  done: ['Gedaan', 'ok'], partial: ['Deels gedaan', 'ok'], skipped: ['Overgeslagen', 'warn'],
  substituted: ['Vervangen door andere sport', 'ok'], missed: ['Gemist', 'bad'], optional: ['Optioneel', ''], rested: ['Rust door klacht', ''], planned: ['Gepland', ''],
};
const statusChip = (st) => h('span', { class: `status ${STATUS[st][1]}` }, STATUS[st][0]);
/** Startknop, bij krachttraining ook de korte versie (± 20 min) voor drukke dagen; eigen sport = ingeven. */
const startButton = (day, w, rerender) => (day.type === 'SPORT'
  ? [h('button', { class: 'btn primary wide', onclick: () => activitySheet(day.date, rerender) }, icon('heart'), `${workoutName(day.workout)} ingeven`)]
  : [h('a', { class: 'btn primary wide', href: `#/training/doe/${day.date}` }, icon('play'), 'Start training'),
  day.type === 'STRENGTH' ? h('a', { class: 'btn ghost wide', href: `#/training/doe/${day.date}?kort` }, icon('clock'),
    `Weinig tijd? Korte versie (± ${estimatedMinutes(shortVersion(w))} min)`) : null]);
/** Eigen sport: wat je ingaf, of hoe het werkt. */
const sportInfo = (date) => {
  const a = ts.activityReplacing(date);
  return a ? `${a.minutes} min · ${INTENSITIES[a.intensity].toLowerCase()} · ± ${nl(a.kcal)} kcal` : 'Geef na het sporten in hoe lang en hoe zwaar';
};

/** Boven- en onderlichaam wisselen (enkel geplande dagen vanaf vandaag): { title, onClick } of null. */
function swapChoice(day, rerender) {
  if (day.date < today() || !SWAP[day.workout] || !ts.isOpen(ts.statusOn(day.date))) return null;
  return { title: `Wissel naar ${workoutName(SWAP[day.workout]).toLowerCase()}`, sub: 'De volgende trainingen schuiven mee',
    onClick: () => {
      try { ts.swapDay(day.date); toast('Gewisseld, de volgende trainingen schuiven mee'); rerender(); } catch (e) { toast(e.message); }
    } };
}
function swapButton(day, rerender) {
  const c = swapChoice(day, rerender);
  return c && h('button', { class: 'btn ghost wide', onclick: c.onClick }, icon('swap'), c.title);
}

/** Tweede keuzeblad openen nadat het eerste dicht is. */
const later = (fn) => () => setTimeout(fn, 300);

/** Klacht vragen: enkel vandaag en als er nog geen loopt (dan staat het op de klachtenkaart). */
const asksComplaint = (date) => date === today() && !ts.complaintsOn(date).length;

/** "…" bij de training op Vandaag: alles wat je minder vaak nodig hebt. */
function moreSheet(day, rerender) {
  const { date } = day, sport = day.type === 'SPORT';
  choiceSheet('Training aanpassen', [
    swapChoice(day, rerender),
    date >= today() && ts.freeDaysToMove(date).length ? { title: 'Verplaatsen', sub: 'Naar een andere dag', onClick: later(() => moveSheet(date)) } : null,
    sport ? null : { title: 'Andere sport of wandeling', sub: 'Een andere sport vervangt deze training, wandelen is extra', onClick: later(() => activitySheet(date, rerender)) },
    sport ? null : { title: 'Al gedaan', sub: 'Afvinken zonder sets in te geven', onClick: () => { ts.markDone(date); toast('Afgevinkt'); rerender(); } },
    ts.statusOn(date) === 'skipped' ? null : { title: 'Overslaan', onClick: later(() => skipSheet(date, rerender)) },
    { title: sport ? 'Details' : 'Oefeningen bekijken', onClick: () => { location.hash = `#/training/dag/${date}`; } },
    asksComplaint(date) ? { title: 'Last van iets?', sub: 'Past je training aan', onClick: later(() => complaintSheet(rerender)) } : null,
  ]);
}

/** Titel en één regel uitleg van een trainingsdag. */
function dayInfo(day, w) {
  if (!w) return [workoutName(day.workout), sportInfo(day.date)];
  const what = day.type === 'CARDIO' ? (day.workout === 'CARDIO_INTERVAL' ? '1× per week stevig, optioneel' : 'aan praattempo, optioneel') : `${w.items.filter((i) => i.block === 'MAIN').length} krachtoefeningen`;
  return [w.title, `${estimatedMinutes(w)} min, ${what}`];
}

/** Bolletje per dag in de dagenstrook. */
export const trainingMark = (d) => { const st = ts.statusOn(d); return st ? `st-${st}` : ''; };

/** Bovenaan Vandaag en Training: de training van die dag met Start, korte versie en "…"; afgerond of rustdag → grijs met sport ingeven. */
export function trainingHero(date, rerender) {
  const day = ts.dayOn(date), st = ts.statusOn(date), planned = st === 'planned';
  const open = day && ts.isOpen(st), w = open && day.type !== 'SPORT' && ts.resolveDay(day);
  const next = !day && ts.training().plan.days.find((d) => d.date > date);
  const [title, info] = day ? dayInfo(day, day.type === 'SPORT' ? null : w || ts.resolveDay(day))
    : [holiday(date) || 'Rustdag', next ? `Volgende training: ${dayName(dayIndex(next.date)).toLowerCase()} ${shortDate(next.date)}, ${workoutName(next.workout).toLowerCase()}` : 'Herstel is ook training.'];
  const eyebrow = !day ? 'Geen training' : planned && date === today() ? 'Vandaag op het programma' : STATUS[st][0];
  return h('div', { class: `hero ${planned ? '' : 'quiet'}` },
    h(day ? 'a' : 'div', { class: 'hero-top', href: day ? `#/training/dag/${date}` : null },
      h('div', {}, h('div', { class: 'hero-eyebrow' }, eyebrow), h('h2', {}, title), h('div', {}, info)),
      icon(!day ? 'leaf' : ts.isDone(st) ? 'check' : day.type === 'SPORT' ? 'heart' : 'dumbbell')),
    h('div', { class: 'hero-btns' }, open ? [
      w ? h('a', { class: 'btn hero-go', href: `#/training/doe/${date}` }, icon('play'), 'Start')
        : h('button', { class: 'btn hero-go', onclick: () => activitySheet(date, rerender) }, icon('check'), 'Ingeven'),
      day.type === 'STRENGTH' ? h('a', { class: 'btn', href: `#/training/doe/${date}?kort`, 'aria-label': 'Korte versie' }, icon('clock'), `${estimatedMinutes(shortVersion(w))} min`) : null,
      h('button', { class: 'btn hero-more', 'aria-label': 'Meer: wisselen, verplaatsen, overslaan', onclick: () => moreSheet(day, rerender) }, icon('more')),
    ] : [
      h('button', { class: 'btn', onclick: () => activitySheet(date, rerender) }, icon('plus'), 'Sport gedaan'),
      asksComplaint(date) ? h('button', { class: 'btn', onclick: () => complaintSheet(rerender) }, 'Last van iets?') : null,
    ]));
}

/** Overgeslagen oefeningen met reden (einde training, dagpagina, weekevaluatie met `s.date` = dag ervoor). */
export const skippedCard = (skipped = []) => (skipped.length ? h('div', { class: 'card warn-card' }, h('h2', {}, 'Overgeslagen oefeningen'),
  skipped.map((s) => fact(`${s.date ? `${dayShort(dayIndex(s.date))} · ` : ''}${exName(s.code)}`, SKIP_REASONS[s.reason] || s.reason))) : null);

/** Eerste 2 weken van een volgende cyclus: wat je bereikte (meeste vooruitgang) en kiezen hoe je verdergaat. */
function cycleCard(rerender) {
  const c = ts.newCycle();
  if (!c) return null;
  const best = progressOf(ts.training().sessions, today()).exercises.filter((e) => e.best > e.first).slice(0, 4);
  return h('div', { class: 'card tip' },
    h('h2', {}, `Cyclus ${c.cycle}: je gaat verder in Opbouw`),
    h('p', { class: 'small' }, 'Je 13 weken zitten erop. Je niveaus blijven, je begint meteen in fase 2 (9 weken) met wat meer sets en oefeningen.'),
    best.map((e) => fact(e.name, `${e.first} → ${e.best} ${e.unit}`)),
    h('button', { class: 'btn ghost wide', onclick: () => {
      if (confirm('Opnieuw 13 weken vanaf Basis (fase 1)? Je niveaus blijven.')) { ts.restartPlan(); toast('Nieuw schema vanaf Basis'); rerender(); }
    } }, 'Liever opnieuw vanaf Basis (13 weken)'));
}

/** Training: dag kiezen in de strook, die training bovenaan en daaronder de hele week. */
export function renderTrainingWeek(rerender, dateParam) {
  const t = ts.training();
  const date = dateParam || today(), monday = mondayOf(date);
  const days = ts.weekDays(monday);
  const first = t.plan.days.find((d) => d.date >= monday);

  return h('div', { class: 'page' },
    titleHead(weekName(monday, mondayOf(today())),
      t.sport ? workoutName(t.sport) : days.length ? `${t.plan.cycle > 1 ? `Cyclus ${t.plan.cycle}, week` : 'Week'} ${days.at(-1).week} van ${WEEKS}, ${phaseName(days.at(-1).phase).toLowerCase()}` : null,
      h('a', { class: 'icon-btn', href: '#/kalender', 'aria-label': 'Kalender' }, icon('week')),
      h('a', { class: 'icon-btn', href: '#/oefeningen', 'aria-label': 'Oefeningen' }, icon('book'))),
    dayStrip('training', date, trainingMark),
    t.sport ? null : cycleCard(rerender),
    trainingHero(date, rerender),
    h('div', { class: 'card day' }, days.length ? days.map(dayRow)
      : h('p', { class: 'muted' }, first ? `Je schema start op ${longDate(first.date)}.` : 'Deze week valt buiten je schema.')),
    h('div', { class: 'stats-row' },
      tile(`${days.filter((d) => ts.isDone(ts.statusOn(d.date))).length}/${days.filter(ts.counts).length}`, 'deze week'),
      tile(ts.streak(), 'trainingen op rij'),
      tile(Object.values(t.sessions).filter((s) => s.status !== 'SKIPPED').length, 'in totaal')),
    h('div', { class: 'btn-row' }, h('a', { class: 'btn ghost', href: `#/evaluatie/${monday}` }, icon('chart'), 'Weekevaluatie'),
      t.sport ? null : h('a', { class: 'btn ghost', href: '#/vooruitgang' }, icon('flame'), 'Vooruitgang')),
    h('p', { class: 'hint' }, `${SWIPE_HINT} ${t.sport ? 'Je sportdagen kies je in Profiel → Gegevens (Trainingsdagen).' : 'Cardiodagen kies je in Profiel → Training.'}`));
}

/** Eén trainingsdag als rij in de weeklijst. */
function dayRow(day) {
  const [name, meta] = dayInfo(day, day.type === 'SPORT' ? null : ts.resolveDay(day));
  return row({ slot: `${dayName(dayIndex(day.date))} ${parse(day.date).getDate()}, ${DAY_TYPES[day.type].toLowerCase()}${day.from ? `, verschoven van ${holiday(day.from) || longDate(day.from)}` : ''}`,
    name, meta, target: `#/training/dag/${day.date}`, action: [statusChip(ts.statusOn(day.date)), icon('chevronR', 'muted')] });
}

export function renderTrainingDay(rerender, date) {
  const day = ts.dayOn(date);
  if (!day) return h('div', { class: 'page' }, backHead('Rustdag'), h('p', { class: 'muted' }, `Op ${longDate(date)} staat geen training gepland.`));
  const sport = day.type === 'SPORT';
  const st = ts.statusOn(date);
  const open = ts.isOpen(st) && date >= today();
  const w = sport ? { title: workoutName(day.workout), items: [], description: 'Je eigen sport. Geef na afloop in hoe lang en hoe zwaar: dan zie je het in je week en je kalender. De verbranding zit al in je dagdoel.' }
    : open ? ts.withAdvice(ts.resolveDay(day), date) : ts.resolveDay(day);
  const session = ts.sessionOn(date);
  const sub = ts.activityReplacing(date);
  const act = (fn, msg) => () => { fn(); toast(msg); rerender(); };

  const page = h('div', { class: 'page' }, backHead(w.title, longDate(date)),
    h('div', { class: 'chips' }, chip(DAY_TYPES[day.type]), sport ? null : [chip([icon('clock', 'tiny'), ` ± ${estimatedMinutes(w)} min`]),
      chip(`Week ${day.week}, ${phaseName(day.phase).toLowerCase()}`)], statusChip(st)),
    h('p', { class: 'small muted' }, w.description));

  if (ts.isOpen(st)) {
    page.append(...startButton(day, w, rerender),
      sport ? '' : h('div', { class: 'btn-row' },
        h('button', { class: 'btn ghost', onclick: act(() => ts.markDone(date), 'Afgevinkt') }, icon('check'), 'Gedaan'),
        h('button', { class: 'btn ghost', onclick: () => activitySheet(date, rerender) }, icon('heart'), 'Andere sport')),
      h('div', { class: 'btn-row' },
        st !== 'skipped' ? h('button', { class: 'btn ghost', onclick: () => skipSheet(date, rerender) }, 'Overslaan') : null,
        date >= today() && ts.freeDaysToMove(date).length ? h('button', { class: 'btn ghost', onclick: () => moveSheet(date) }, 'Verplaatsen') : null),
      swapButton(day, rerender) || '',
      (open && (complaintsCard(date, day, rerender) || h('button', { class: 'btn ghost wide', onclick: () => complaintSheet(rerender) }, icon('heart'), 'Last van iets?'))) || '',
      sport ? '' : h('p', { class: 'hint' }, '"Gedaan" vinkt de training af zonder sets in te geven.'));
  } else {
    const info = sub ? (sport ? sportInfo(date) : `Vervangen door ${ACTIVITIES[sub.type].label.toLowerCase()} (${sub.minutes} min, ± ${nl(sub.kcal)} kcal).`)
      : session.kcal ? `${session.durationMin ? `${session.durationMin} min, ` : ''}± ${nl(session.kcal)} kcal verbrand.`
        : session.sets.length ? `${session.short ? 'Korte versie: ' : ''}${session.sets.filter((s) => s.block === 'MAIN').length} krachtsets gelogd${session.durationMin ? ` in ${session.durationMin} min` : ''}${session.rpe ? `, zwaarte ${session.rpe}/10` : ''}.`
        : session.notes || '';
    page.append(h('div', { class: 'card done-card' }, icon('check', 'accent'), h('div', {}, h('b', {}, STATUS[st][0]), h('div', { class: 'small muted' }, info))),
      skippedCard(session?.skipped),
      h('button', { class: 'btn ghost wide', onclick: act(() => { if (sub) ts.removeActivity(sub.id); ts.undo(date); }, 'Teruggezet naar gepland') }, 'Ongedaan maken'));
  }

  for (const [block, label] of Object.entries(BLOCKS)) {
    const items = w.items.filter((i) => i.block === block);
    if (items.length) {
      page.append(h('h2', { class: 'section' }, label), h('div', { class: 'card list-card' }, items.map((i) => listRow(`#/oefening/${i.exercise.code}`,
        i.exercise.name, [adviceText(i), itemTarget(i), i.note, i.band && bandText(i)].filter(Boolean).join(' · ')))));
    }
  }
  if (day.finisher?.rounds) page.append(h('p', { class: 'hint' }, `Afsluiter: ${finisherText(day.finisher)}`));
  if (!sport) page.append(h('p', { class: 'hint' }, 'Tik op een oefening voor de uitleg en een voorbeeldvideo.'));
  return page;
}

function skipSheet(date, rerender) {
  const rest = 'Telt als rust, niet als gemist';
  choiceSheet('Training overslaan', [['Ziek', rest], ['Spierpijn of blessure', rest], ['Andere klacht', rest], ['Geen tijd'], ['Op reis'], ['Andere reden']]
    .map(([r, sub]) => ({ title: r, sub, onClick: () => { ts.skip(date, r); rerender(); } })));
}

/** "Liever overslaan (reden)" of "Lichter (reden)" bij een oefening met advies door een klacht. */
export const adviceText = (item) => (item.advice ? `${item.advice.effect === 'skip' ? 'Liever overslaan' : 'Lichter'} (${item.advice.why})` : '');

/** Klacht aanduiden in 2 tikken: soort, dan plek. */
export function complaintSheet(rerender) {
  const save = (kind, area) => { ts.addComplaint(kind, area); toast('Je volgende training houdt hier rekening mee'); rerender(); };
  const areas = (kind) => later(() => choiceSheet(COMPLAINTS[kind].title,
    Object.entries(AREAS).map(([area, a]) => ({ title: a.title, onClick: () => save(kind, area) }))))();
  choiceSheet('Last van iets?', Object.entries(COMPLAINTS).map(([kind, c]) => ({ title: c.title, sub: c.sub, onClick: () => (kind === 'sick' ? save(kind) : areas(kind)) })));
}

/** Klachten op `date` (geen → null): wat de training aanpast, "Weer goed" per klacht, rustdag bij ziekte. day = trainingsdag of null. */
export function complaintsCard(date, day, rerender) {
  const cs = ts.complaintsOn(date);
  if (!cs.length) return null;
  const open = day && ts.isOpen(ts.statusOn(date));
  const items = open && day.type !== 'SPORT' ? ts.withAdvice(ts.resolveDay(day), date).items.filter((i) => i.advice) : [];
  const nSkip = items.filter((i) => i.advice.effect === 'skip').length, nLight = items.length - nSkip;
  const changed = [nSkip && `${nSkip} ${nSkip === 1 ? 'oefening' : 'oefeningen'} overslaan`, nLight && `${nLight} lichter`].filter(Boolean);
  const gone = (c) => h('button', {
    class: 'btn ghost small',
    onclick: () => { ts.endComplaint(c.id); toast('Fijn!'); rerender(); },
  }, icon('x'), 'Weer goed');
  return h('div', { class: 'card tip' },
    h('h2', {}, 'Rekening houden met'),
    cs.map((c) => h('div', { class: 'fact' }, h('span', {}, complaintName(c), c.until ? h('span', { class: 'muted small' }, ` · t.e.m. ${shortDate(c.until)}`) : null), gone(c))),
    changed.length ? h('p', { class: 'small' }, `Training aangepast: ${changed.join(', ')}. Je ziet het bij elke oefening.`) : null,
    open && cs.some((c) => c.kind === 'sick')
      ? h('button', { class: 'btn primary wide', onclick: () => { ts.skip(date, 'Ziek'); toast('Rustdag, beterschap!'); rerender(); } }, 'Rustdag nemen') : null,
    h('p', { class: 'small muted' }, 'Overslaan of lichter trainen door een klacht telt niet als gemist. Je eetbudget blijft gelijk: je trainingen zitten verspreid over de week in je dagdoel.'),
    h('button', { class: 'btn ghost wide', onclick: () => complaintSheet(rerender) }, icon('plus'), 'Nog iets'));
}

function moveSheet(date) {
  choiceSheet('Verplaatsen naar', ts.freeDaysToMove(date).map((d) => ({
    title: longDate(d), onClick: () => { ts.moveDay(date, d); location.hash = `#/training/dag/${d}`; toast('Verplaatst'); },
  })));
}

/** Andere sport registreren. */
function activitySheet(date, rerender) {
  const own = ts.training().sport;
  const v = { type: ts.dayOn(date)?.type === 'SPORT' && ts.isOpen(ts.statusOn(date)) ? own : 'WALK', intensity: 1 };
  const minutes = numInput(60);
  const err = h('div', { class: 'error' });
  const close = sheet(own ? 'Sport ingeven' : 'Andere sport', h('div', { class: 'form' },
    h('div', { class: 'label' }, 'Sport', segmented(Object.entries(ACTIVITIES).map(([k, a]) => [k, a.label]), (k) => v.type === k, (k) => { v.type = k; }, true)),
    h('div', { class: 'label' }, 'Intensiteit', segmented(INTENSITIES.map((l, i) => [i, l]), (i) => v.intensity === i, (i) => { v.intensity = i; })),
    h('label', {}, 'Duur (minuten)', minutes),
    h('p', { class: 'small muted' }, ts.isOpen(ts.statusOn(date))
      ? (own ? `Telt als je sportdag van ${longDate(date)}. Wandelen telt als extra.` : `Dit vervangt de training van ${longDate(date)}: de dag telt als voltooid. Wandelen telt als extra.`) : 'Telt mee als extra activiteit (minuten en kcal).'),
    err,
    h('button', {
      class: 'btn primary wide',
      onclick: () => {
        try {
          const r = ts.addActivity({ date, ...v, minutes: minutes.value, replace: v.type !== 'WALK' });
          close();
          toast(`± ${nl(r.kcal)} kcal verbrand${r.replaced ? ' · training vervangen' : ''}`);
          rerender();
        } catch (e) { err.textContent = e.message; }
      },
    }, 'Opslaan')));
}
