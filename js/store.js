// Opslag op het toestel zelf (localStorage). Op een iPhone blijft dit bewaard zolang de app op het
// beginscherm staat. Gebruik Exporteren in Profiel als back-up.
import { addDays, mondayOf, today } from './dates.js';

const KEY = 'sport-papa-v1'; // eigen sleutel: de 3 versies staan op hetzelfde domein

const EMPTY = () => ({
  version: 1,
  profile: null,       // { name, sex, birth, height, weight, goal, trainingDays }
  food: {},            // eetschema-instellingen (zie DEFAULT_FOOD_SETTINGS)
  plans: {},           // maandag → weekplan
  log: {},             // datum → { eaten: { slot: true }, office: optionId, extras: [{ name, kcal, p }], steps }
  shopping: {},        // maandag → { id: true } (afgevinkt)
  prices: {},          // eigen prijzen: foodId → { winkel: euro }
  calm: [],            // rustmomenten [{ date, id, min }]
  pelvicRest: null,    // bekkenbodem: laatste rustdag (enkel ontspannen), zie PELVIC_COMPLAINTS
  measurements: [],    // metingen [{ date, weight, waist?, neck?, hip? }], 1 per dag (trend op weekgemiddelden)
  weighDay: 0,         // weegdag (0 = maandag)
  lastBackup: null,    // datum van de laatste export
});

let state = prune(load(), today());
let demoMode = false;
let saveError = () => {};

/** Wat er moet gebeuren als bewaren mislukt (bv. melding tonen). */
export function onSaveError(fn) { saveError = fn; }

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...EMPTY(), ...JSON.parse(raw) };
  } catch (e) {
    console.warn('Opslag niet leesbaar', e);
  }
  return EMPTY();
}

/** Bewaart de toestand; false als dat mislukt (opslag vol of geblokkeerd). */
function persist() {
  if (demoMode) return true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    console.warn('Opslaan mislukt', e);
    saveError();
    return false;
  }
}

export function get() {
  return state;
}

/** Past de toestand aan via een functie die het (kopie-)object wijzigt, en bewaart. */
export function update(fn) {
  const next = structuredClone(state);
  fn(next);
  state = next;
  persist();
}

export function exportJson() {
  return JSON.stringify({ app: 'sport-web', exported: new Date().toISOString(), ...state }, null, 2);
}

/** Back-uptekst controleren → gegevens; gooit een Error als het geen (geldige) back-up van deze app is. */
export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Dit bestand is geen geldige back-up.');
  }
  if (data?.app !== 'sport-web') throw new Error('Dit bestand is geen back-up van de Sport-app.');
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const bad = Object.entries(EMPTY()).some(([k, empty]) => k in data && data[k] !== null && (Array.isArray(empty)
    ? !Array.isArray(data[k]) : isObj(empty) ? !isObj(data[k]) : typeof empty === 'number' && typeof data[k] !== 'number'));
  if (bad || (data.profile != null && !isObj(data.profile))) throw new Error('Deze back-up is beschadigd en werd niet teruggezet.');
  return data;
}

/** Gegevens uit `parseBackup` in de plaats van alles op dit toestel zetten. */
export function importBackup(data) {
  const { app, exported, ...rest } = data;
  const old = state;
  state = { ...EMPTY(), ...rest };
  if (!persist()) { state = old; throw new Error('Terugzetten mislukt: de opslag op dit toestel is vol of niet beschikbaar.'); }
}

export function reset() {
  state = EMPTY();
  persist();
}

/** Enkel voor schermafbeeldingen/tests: vervangt de toestand zonder op te slaan. */
export function replaceForDemo(s) {
  demoMode = true;
  state = { ...EMPTY(), ...s };
}

/** Tijd voor een back-up? 14 dagen na de vorige, of na 7 dagen gebruik zonder back-up. */
export function backupDue(s, date) {
  const since = s.lastBackup || s.training?.plan?.created;
  return !!(s.profile && since) && addDays(since, s.lastBackup ? 14 : 7) <= date;
}

export const markBackup = () => update((s) => { s.lastBackup = today(); });

/** Grootte van de opgeslagen gegevens in kB. */
export const sizeKb = () => Math.round(JSON.stringify(state).length / 1024);

/** Weekmenu's, boodschappen en undo van meer dan 8 weken geleden weg; dagboek, trainingen en metingen blijven. */
export function prune(s, date) {
  const from = addDays(mondayOf(date), -56);
  const keep = (o) => Object.fromEntries(Object.entries(o || {}).filter(([monday]) => monday >= from));
  return { ...s, plans: keep(s.plans), shopping: keep(s.shopping), ...(s.undo ? { undo: keep(s.undo) } : {}) };
}
