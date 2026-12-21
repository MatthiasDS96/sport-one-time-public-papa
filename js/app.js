// Hoofdscherm: router (hash-URL's), tabbalk onderaan en service worker.
import { h, icon, toast } from './ui.js';
import * as store from './store.js';
import { renderToday } from './views/today.js';
import { renderWeek } from './views/week.js';
import { renderRecipes, renderRecipe, renderPrep } from './views/recipes.js';
import { renderShopping, renderCookList } from './views/shopping.js';
import { renderProfile, renderWelcome } from './views/profile.js';
import { renderTrainingWeek, renderTrainingDay } from './views/training.js';
import { renderExercises, renderExercise } from './views/exercises.js';
import { renderWorkout, renderResult, leavingWorkout } from './views/workout.js';
import { renderCalm, renderCalmSession, renderPelvicInfo, leavingCalm } from './views/calm.js';
import { renderReview } from './views/review.js';
import { renderMeasure } from './views/measure.js';
import { renderMyFoods } from './views/foods.js';
import { renderProgress } from './views/progress.js';
import { renderCalendar } from './views/calendar.js';
import { renderPosture } from './views/posture.js';
import { ensureTraining, DEFAULT_TRAINING } from './training/training-store.js';
import { applySwaps } from './nutrition/planner.js';

const TABS = [
  ['vandaag', 'Vandaag', 'today'],
  ['training', 'Training', 'dumbbell'],
  ['rust', 'Rust', 'leaf'],
  ['week', 'Eten', 'book'],
  ['profiel', 'Profiel', 'user'],
];

// routes die onder een tab horen
const TAB_OF = { boodschappen: 'week', recepten: 'week', kooklijst: 'week', recept: 'week', mealprep: 'week', oefeningen: 'training', oefening: 'training', evaluatie: 'vandaag', metingen: 'profiel', producten: 'profiel', vooruitgang: 'training', kalender: 'training', houding: 'rust', bekkenbodem: 'rust' };

const main = document.getElementById('main');
const nav = document.getElementById('tabs');

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { parts, query: new URLSearchParams(qs || '') };
}

let lastHash = null;

function render() {
  const { parts, query } = parseHash();
  const [route = 'vandaag', arg, arg2] = parts;
  if (!(route === 'training' && arg === 'doe')) leavingWorkout();
  leavingCalm();
  const hasProfile = !!store.get().profile;
  applySwaps(store.get().food?.swaps); // vervangen ingrediënten (Recept) gelden overal
  if (hasProfile) ensureTraining();
  let view;
  try {
    if (!hasProfile) view = renderWelcome(render);
    else if (route === 'week') view = renderWeek(render, arg);
    else if (route === 'training' && arg === 'dag') view = renderTrainingDay(render, arg2);
    else if (route === 'training' && arg === 'doe') view = renderWorkout(render, arg2, query.has('kort'));
    else if (route === 'training' && arg === 'klaar') view = renderResult(render, arg2);
    else if (route === 'training') view = renderTrainingWeek(render, arg);
    else if (route === 'oefeningen') view = renderExercises(render);
    else if (route === 'oefening') view = renderExercise(render, arg);
    else if (route === 'recepten') view = renderRecipes(render);
    else if (route === 'recept') view = renderRecipe(render, arg, query);
    else if (route === 'mealprep') view = renderPrep(arg, arg2);
    else if (route === 'boodschappen') view = renderShopping(render, arg);
    else if (route === 'kooklijst') view = renderCookList(render);
    else if (route === 'rust') view = arg ? renderCalmSession(render, arg) : renderCalm();
    else if (route === 'profiel') view = renderProfile(render);
    else if (route === 'evaluatie') view = renderReview(render, arg);
    else if (route === 'metingen') view = renderMeasure(render);
    else if (route === 'producten') view = renderMyFoods(render);
    else if (route === 'vooruitgang') view = renderProgress();
    else if (route === 'kalender') view = renderCalendar(arg);
    else if (route === 'houding') view = renderPosture();
    else if (route === 'bekkenbodem') view = renderPelvicInfo();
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
window.addEventListener('hashchange', render);

// Demo-modus voor schermafbeeldingen: ?demo=1 vult een voorbeeldprofiel in (niet bewaard).
const params = new URLSearchParams(location.search);
if (params.has('demo')) {
  const demo = {
    profile: { name: 'Demo', sex: 'm', birth: '1995-06-15', height: 178, weight: 75, goal: 'recomp', trainingDays: 3 },
  };
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (params.get('demo') === 'eaten') demo.log = { [iso]: { eaten: { ontbijt: true, snack1: true } } };
  if (params.get('demo') === 'klacht') demo.pelvicRest = iso; // bekkenbodem: rustdag → training aangepast
  if (params.get('demo') === 'thuis') demo.training = { ...DEFAULT_TRAINING, sport: null, sessions: {}, activities: [] }; // thuistraining (flowtest; standaard is hier zwemmen)
  if (params.get('demo') === 'zwemmen') { // enkel eigen sport, vandaag een zwemdag
    const i = (d.getDay() + 6) % 7;
    demo.training = { ...DEFAULT_TRAINING, days: [i, (i + 3) % 7].sort(), sport: 'SWIM', sessions: {}, activities: [] };
  }
  if (params.get('demo').startsWith('free')) { // free of free-done (dag afgesloten)
    demo.food = { mode: 'free', stomach: true };
    demo.myFoods = [{ name: 'Banaan', k: 105, p: 1, c: 27, f: 0 }, { name: 'Skyr naturel', k: 90, p: 15, c: 6, f: 0 }, { name: 'Granola', k: 450, p: 9, c: 60, f: 18, per: 100, g: 50 }];
    demo.log = { [iso]: { food: [{ name: '3 boterhammen met choco', kcal: 500, p: 13, meal: 'ontbijt' }, { name: 'Belegd broodje kaas-hesp', kcal: 480, p: 26, meal: 'middag' },
      { name: 'Koekje × 2', kcal: 120, p: 2, meal: 'tussendoor' }, { name: 'Zakje chips', kcal: 240, p: 3, meal: 'tussendoor' }, { name: 'Halve pizza margherita', kcal: 425, p: 18, meal: 'avond' }] } };
    if (params.get('demo') === 'free-done') demo.log[iso].done = true;
  }
  store.replaceForDemo(demo);
}

render();

if ('serviceWorker' in navigator && !params.has('demo') && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker', e));
}
