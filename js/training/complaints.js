// Klachten (spierpijn, verrekt, ziek, bekkenbodem) → welke oefeningen je beter overslaat of lichter doet (pure logica).
import { muscleZones } from './muscles.js';
import { addDays } from '../dates.js';

/** Soorten klachten; days = hoe lang ze vanzelf meetellen (tenzij je eerder "Weer goed" tikt). */
export const COMPLAINTS = {
  sore: { title: 'Spierpijn', sub: 'Stijf of pijnlijk, 1 à 3 dagen na een training', days: 2,
    tip: 'Normaal na een nieuwe of zware training. Bewegen helpt; die spieren doen vandaag lichter.' },
  strain: { title: 'Geforceerd of verrekt', sub: 'Scherpe pijn, verdraaid of overbelast', days: 5,
    tip: 'Oefeningen die die plek zwaar belasten sla je over, de rest lichter. Pijn die na een week blijft: laat het nakijken.' },
  sick: { title: 'Ziek of uitgeput', sub: 'Koorts, verkouden, slecht geslapen', days: 2,
    tip: 'Rust telt niet als gemist. Enkel wat neusverkoudheid zonder koorts? Een rustige wandeling mag.' },
};

/** Lichaamsdelen → zones op de spierkaart (muscles.js). */
export const AREAS = {
  arms: { title: 'Armen, schouders of pols', zones: ['delts', 'rearDelts', 'biceps', 'triceps', 'forearms'] },
  chest: { title: 'Borst', zones: ['chest'] },
  back: { title: 'Bovenrug of nek', zones: ['lats', 'traps'] },
  lowerBack: { title: 'Onderrug', zones: ['lowerBack'] },
  core: { title: 'Buik of lies', zones: ['abs', 'obliques', 'hipFlexors'] },
  legs: { title: 'Benen of billen', zones: ['glutes', 'quads', 'hamstrings', 'calves'] },
  knee: { title: 'Knie of enkel', zones: ['quads', 'calves'], impact: true },
};

const IMPACT = ['SQUAT_JUMP', 'SPLIT_SQUAT_JUMP', 'BURPEE', 'JUMPING_JACKS', 'TRAMPOLINE'];
const BAG = /^BAG_/;

/** Nog geldende klachten op `date` (+ bekkenbodem als pelvic = { rest, gentle }). */
export function activeComplaints(list = [], date, pelvic = null) {
  return [...list.filter((c) => c.date <= date && date <= c.until),
    ...(pelvic?.rest || pelvic?.gentle ? [{ kind: 'pelvic' }] : [])];
}

/** Nieuwe klacht: { id, kind, area?, date, until }. */
export const newComplaint = (kind, area, date) =>
  ({ id: `${date}-${kind}-${area || ''}`, kind, ...(area ? { area } : {}), date, until: addDays(date, COMPLAINTS[kind].days - 1) });

/** Korte naam: "Spierpijn · benen of billen". */
export const complaintName = (c) => (c.kind === 'pelvic' ? 'Bekkenbodem'
  : `${COMPLAINTS[c.kind].title}${c.area ? ` · ${AREAS[c.area].title.toLowerCase()}` : ''}`);

/**
 * Wat te doen met een oefening gezien de klachten: null | { effect: 'skip' | 'light', why }.
 * Verrekt: hoofdspier op die plek → overslaan, meehelpend → lichter. Spierpijn: hoofdspier → lichter.
 * Bekkenbodem: springen overslaan, bokszak en buikspieren lichter (doorademen, niet persen).
 */
export function adviceFor(ex, complaints) {
  const zones = muscleZones(ex.muscles);
  const out = [];
  for (const c of complaints) {
    if (c.kind === 'sick') out.push({ effect: 'skip', why: 'Ziek: vandaag rust' });
    else if (c.kind === 'pelvic') {
      if (IMPACT.includes(ex.code)) out.push({ effect: 'skip', why: 'Bekkenbodem: niet springen' });
      else if (BAG.test(ex.code) || zones.abs === 2) out.push({ effect: 'light', why: 'Bekkenbodem: rustig, adem door en pers niet' });
    } else {
      const area = AREAS[c.area];
      const hit = Math.max(0, ...area.zones.map((z) => zones[z] || 0));
      const name = complaintName(c);
      if (area.impact && IMPACT.includes(ex.code)) out.push({ effect: 'skip', why: name });
      else if (c.kind === 'strain' && hit === 2) out.push({ effect: 'skip', why: name });
      else if (hit === 2 || (c.kind === 'strain' && hit === 1)) out.push({ effect: 'light', why: name });
    }
  }
  return out.find((a) => a.effect === 'skip') || out[0] || null;
}

/** Lichter = 1 set minder en niet tot je limiet. */
export const lighter = (item) => ({ ...item, sets: Math.max(1, (item.sets || 1) - 1) });

/** Training overslaan om deze redenen telt als rust, niet als gemist. */
export const REST_REASONS = ['Ziek', 'Spierpijn of blessure', 'Spierpijn / blessure', 'Andere klacht'];
/** Statussen die niet als gemist tellen: cardio niet gedaan, rust door ziekte of een klacht. */
export const EXCUSED = ['optional', 'rested'];
