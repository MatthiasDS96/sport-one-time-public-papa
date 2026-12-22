// Hoofdscherm: router (hash-URL's), tabbalk onderaan en service worker.
import { h, icon, toast, closeSheets } from './ui.js';
import * as store from './store.js';
import { renderToday } from './views/today.js';
import { renderFreeWeek } from './views/free.js';
import { renderRecipes, renderRecipe } from './views/recipes.js';
import { renderProfile, renderWelcome } from './views/profile.js';
import { renderTrainingWeek, renderTrainingDay } from './views/training.js';
import { renderExercises, renderExercise } from './views/exercises.js';
import { renderWorkout, renderResult, leavingWorkout } from './views/workout.js';
import { renderReview } from './views/review.js';
import { renderMeasure } from './views/measure.js';
import { renderMyFoods } from './views/foods.js';
import { renderProgress } from './views/progress.js';
import { renderCalendar } from './views/calendar.js';
import { ensureTraining, DEFAULT_TRAINING } from './training/training-store.js';
import { applySwaps } from './nutrition/planner.js';
import { today } from './dates.js';

const TABS = [
  ['vandaag', 'Vandaag', 'today'],
  ['training', 'Training', 'dumbbell'],
  ['week', 'Eten', 'book'],
  ['profiel', 'Profiel', 'user'],
];

// routes die onder een tab horen
const TAB_OF = { recepten: 'week', recept: 'week', oefeningen: 'training', oefening: 'training', evaluatie: 'vandaag', metingen: 'profiel', producten: 'profiel', vooruitgang: 'training', kalender: 'training' };

const main = document.getElementById('main');
const nav = document.getElementById('tabs');

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { parts, query: new URLSearchParams(qs || '') };
}

let lastHash = null;
let shownDay = null; // dag waarop het scherm getekend werd

function render() {
  shownDay = today();
  const { parts, query } = parseHash();
  const [route = 'vandaag', arg, arg2] = parts;
  if (!(route === 'training' && arg === 'doe')) leavingWorkout();
  const hasProfile = !!store.get().profile;
  applySwaps(store.get().food?.swaps); // vervangen ingrediënten (Recept) gelden overal
  if (hasProfile) ensureTraining();
  let view;
  try {
    if (!hasProfile) view = renderWelcome(render);
    else if (route === 'week') view = renderFreeWeek(render, arg);
    else if (route === 'training' && arg === 'dag') view = renderTrainingDay(render, arg2);
    else if (route === 'training' && arg === 'doe') view = renderWorkout(render, arg2, query.has('kort'));
    else if (route === 'training' && arg === 'klaar') view = renderResult(render, arg2);
    else if (route === 'training') view = renderTrainingWeek(render, arg);
    else if (route === 'oefeningen') view = renderExercises(render);
    else if (route === 'oefening') view = renderExercise(render, arg);
    else if (route === 'recepten') view = renderRecipes(render);
    else if (route === 'recept') view = renderRecipe(render, arg, query);
    else if (route === 'profiel') view = renderProfile(render);
    else if (route === 'evaluatie') view = renderReview(render, arg);
    else if (route === 'metingen') view = renderMeasure(render);
    else if (route === 'producten') view = renderMyFoods(render);
    else if (route === 'vooruitgang') view = renderProgress();
    else if (route === 'kalender') view = renderCalendar(arg);
    else view = renderToday(render, arg);
  } catch (e) {
    console.error(e);
    view = h('div', { class: 'page' }, h('h1', {}, 'Er ging iets mis'), h('pre', { class: 'small' }, String(e.stack || e)));
  }
  const scroll = location.hash === lastHash ? window.scrollY : 0;
  main.replaceChildren(view);
  window.scrollTo(0, scroll);
  lastHash = location.hash;

  const active = TAB_OF[route] || (TABS.some((t) => t[0] === route) ? route : 'vandaag');
  nav.hidden = !hasProfile || (route === 'training' && arg === 'doe');
  nav.replaceChildren(...TABS.map(([key, label, ic]) => h('a', {
    href: `#/${key}`, class: key === active ? 'on' : '',
  }, icon(ic), h('span', {}, label))));
}

store.onSaveError(() => toast('Bewaren mislukt: de opslag op dit toestel is vol. Maak een back-up in Profiel.'));
window.addEventListener('hashchange', () => { closeSheets(); render(); });

/** Training bezig: niet hertekenen of herladen. */
const busy = () => /^#\/training\/doe\//.test(location.hash);
/** Nieuwe dag terwijl de app open bleef (of op de achtergrond stond): opnieuw tekenen, anders blijft "Vandaag" op gisteren. */
function newDay(force) {
  if (shownDay === today() || busy() || (!force && document.querySelector('.sheet-wrap'))) return;
  closeSheets();
  render();
}
setInterval(newDay, 30000, false);

// Demo-modus voor schermafbeeldingen: ?demo=1 vult een voorbeeldprofiel in (niet bewaard).
const params = new URLSearchParams(location.search);
if (params.has('demo')) {
  const demo = {
    profile: { name: 'Demo', sex: 'm', birth: '1995-06-15', height: 178, weight: 75, goal: 'recomp', trainingDays: 3 },
  };
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (params.get('demo') === 'thuis') demo.training = { ...DEFAULT_TRAINING, sport: null, sessions: {}, activities: [] }; // thuistraining (flowtest; standaard is hier zwemmen)
  if (params.get('demo') === 'zwemmen') { // enkel eigen sport, vandaag een zwemdag
    const i = (d.getDay() + 6) % 7;
    demo.training = { ...DEFAULT_TRAINING, days: [i, (i + 3) % 7].sort(), sport: 'SWIM', sessions: {}, activities: [] };
  }
  if (params.get('demo').startsWith('free')) { // free of free-done (dag afgesloten): ingegeven dag met snoepruimte
    demo.food = { treat: 250, treatSince: iso };
    demo.myFoods = [{ name: 'Kleine baguette met hesp', k: 350, p: 17, c: 55, f: 7 }, { name: 'Glas chocomelk (25 cl, halfvol)', k: 165, p: 9, c: 25, f: 4, ok: true }];
    demo.log = { [iso]: { food: [{ name: 'Witte boterham met Nutella × 3', kcal: 480, p: 12, meal: 'ontbijt', n: 3, count: ['boterham', 'boterhammen'] }, { name: 'Glas chocomelk (25 cl, halfvol)', kcal: 165, p: 9, meal: 'ontbijt', ok: true },
      { name: 'Kleine baguette met hesp', kcal: 350, p: 17, meal: 'middag' }, { name: 'Kleine baguette met kaas', kcal: 450, p: 19, meal: 'middag' },
      { name: 'Glas cola (25 cl)', kcal: 105, p: 0, meal: 'tussendoor' }] } };
    if (params.get('demo') === 'free-done') demo.log[iso].done = true;
  }
  store.replaceForDemo(demo);
}

render();

let reg = null;
if ('serviceWorker' in navigator && !params.has('demo') && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { reg = r; }).catch((e) => console.warn('Service worker', e));
  // nieuwe versie klaar → herladen, maar niet tijdens een training of terwijl je iets invult (dan bij het volgende openen)
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (had && !busy() && !document.querySelector('.sheet-wrap') && !document.activeElement?.matches('input')) location.reload();
    had = true;
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  newDay(true);
  reg?.update().catch(() => {}); // geen internet: later opnieuw
});
