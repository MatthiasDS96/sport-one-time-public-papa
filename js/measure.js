// Metingen (gewicht, buikomtrek, ...): vetpercentage, trend en advies. Pure logica, zonder DOM of opslag.
import { GOALS } from './nutrition/calc.js';
import { mondayOf } from './dates.js';

/** Hoe je consequent meet: elke week op dezelfde manier, anders vergelijk je appels met peren. */
export const WEIGH_TIPS = [
  'Minstens één keer per week, altijd op dezelfde dag. Weeg je vaker (bv. elke ochtend), dan rekent de app met je weekgemiddelde: dat schommelt veel minder.',
  '\'s Ochtends meteen na het opstaan en na het toilet, vóór je eet of drinkt.',
  'Zonder kleren (of altijd dezelfde), weegschaal op een harde vloer, altijd op dezelfde plek.',
  'Buikomtrek: rechtop, ontspannen uitademen, lintmeter horizontaal ter hoogte van je navel, niet aantrekken.',
  'Nek (optioneel, voor je vetpercentage): net onder je adamsappel, lintmeter licht schuin naar beneden.',
  'Je gewicht schommelt 1 à 2 kg van dag tot dag (water, zout, koolhydraten). Kijk naar de trend over enkele weken, niet naar één meting.',
];

/** Vetpercentage volgens de US Navy-methode (cm); vrouwen hebben ook de heupomtrek nodig. Null als iets ontbreekt. */
export function bodyFat(sex, height, { waist, neck, hip }) {
  const l = Math.log10;
  const v = sex === 'v'
    ? waist && neck && hip && waist + hip > neck && 495 / (1.29579 - 0.35004 * l(waist + hip - neck) + 0.221 * l(height)) - 450
    : waist && neck && waist > neck && 495 / (1.0324 - 0.19077 * l(waist - neck) + 0.15456 * l(height)) - 450;
  return v > 2 && v < 60 ? Math.round(v * 10) / 10 : null;
}

export const round1 = (x) => Math.round(x * 10) / 10;
const fmt = (x) => x.toLocaleString('nl-BE', { maximumFractionDigits: 1 });
/** Richting van het doel: −1 afvallen, 0 op gewicht, +1 bijkomen. */
export const goalSign = (profile) => Math.sign((GOALS[profile.goal] ?? GOALS.recomp).adjust);
const daysBetween = (a, b) => (new Date(b) - new Date(a)) / 86400000;

/** Metingen per week (maandag): gemiddeld gewicht, laatste omtrekken; { date (laatste meting), monday, weight, waist?, neck?, hip?, n }. */
export function weekly(list) {
  const weeks = new Map();
  for (const m of list) { const k = mondayOf(m.date); weeks.set(k, [...(weeks.get(k) || []), m]); }
  return [...weeks].sort(([a], [b]) => (a < b ? -1 : 1)).map(([monday, ms]) => ({
    ...Object.assign({}, ...ms), monday, n: ms.length, weight: round1(ms.reduce((s, m) => s + m.weight, 0) / ms.length) }));
}

/**
 * Trend uit de metingen (gesorteerd op datum) en advies t.o.v. het doel.
 * perWeek = gemiddelde verandering per week (weekgemiddelden) over de laatste 4 weken (min. 2 weken nodig).
 * @returns { last, change (t.o.v. vorige meting), total (sinds de eerste), perWeek, advice } of null zonder metingen
 */
export function weightTrend(all, profile) {
  if (!all.length) return null;
  const list = weekly(all);
  const last = list[list.length - 1];
  const prev = list[list.length - 2];
  const from = list.find((m) => daysBetween(m.monday, last.monday) <= 28) || list[0];
  const weeks = daysBetween(from.monday, last.monday) / 7;
  const perWeek = weeks >= 2 ? round1((last.weight - from.weight) / weeks) : null;
  const sign = goalSign(profile);
  const fast = last.weight * 0.01; // meer dan 1 % per week = te snel (spierverlies, niet vol te houden)
  const advice = perWeek == null ? 'Na twee weken meten zie je hier je trend.'
    : sign < 0 && perWeek < -fast ? `Je verliest ${fmt(-perWeek)} kg per week: dat is snel. Eet iets meer (vooral eiwit) zodat je spieren behoudt en het volhoudt.`
      : sign < 0 && perWeek <= -0.2 ? `Gemiddeld ${fmt(-perWeek)} kg per week eraf: mooi op schema.`
        : sign < 0 ? 'Je gewicht zakt nauwelijks. Kijk eerst of je eten klopt (ook sauzen, drankjes, tussendoortjes); zakt het na 2 weken nog niet, eet dan ± 150 kcal per dag minder of beweeg meer.'
          : sign > 0 && perWeek <= 0 ? 'Je komt niet bij: eet wat meer, vooral eiwit en koolhydraten rond je training.'
            : sign > 0 && perWeek > 0.5 ? 'Je komt snel bij: een deel is waarschijnlijk vet. Eet iets minder.'
              : Math.abs(perWeek) <= 0.3 ? 'Je gewicht blijft stabiel: precies de bedoeling.' : `Je gewicht verandert ${signedKg(perWeek)} per week.`;
  return { last, change: prev ? round1(last.weight - prev.weight) : null, total: round1(last.weight - list[0].weight), perWeek, advice };
}

/** Verandering in kg met teken: +0,4 kg / −1,2 kg / ±0 kg ('–' zonder waarde). */
export const signedKg = (x) => (x == null ? '–'
  : `${x > 0 ? '+' : x < 0 ? '−' : '±'}${fmt(Math.abs(x))} kg`);
