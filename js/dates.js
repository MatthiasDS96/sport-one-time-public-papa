// Datums als ISO-strings 'yyyy-mm-dd' (lokale tijd). Weken starten op maandag.

const DAYS = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const DAYS_SHORT = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september',
  'oktober', 'november', 'december'];

const pad = (n) => String(n).padStart(2, '0');

export function iso(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parse(isoStr) {
  const [y, m, d] = isoStr.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function today() {
  return iso(new Date());
}

export function addDays(isoStr, n) {
  const d = parse(isoStr);
  d.setDate(d.getDate() + n);
  return iso(d);
}

/** 0 = maandag … 6 = zondag */
export function dayIndex(isoStr) {
  return (parse(isoStr).getDay() + 6) % 7;
}

export function mondayOf(isoStr) {
  return addDays(isoStr, -dayIndex(isoStr));
}

export function month(isoStr) {
  return Number(isoStr.split('-')[1]);
}

export const dayName = (i) => DAYS[i];
export const dayShort = (i) => DAYS_SHORT[i];

/** 'maandag 9 november' */
export function longDate(isoStr) {
  const d = parse(isoStr);
  return `${DAYS[dayIndex(isoStr)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** '9 nov' */
export function shortDate(isoStr) {
  const d = parse(isoStr);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

/** 'dd/mm/jjjj' → ISO, of null als ongeldig. */
export function fromBelgian(text) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((text || '').trim());
  if (!m) return null;
  const [, d, mo, y] = m.map(Number);
  const date = new Date(y, mo - 1, d, 12);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return iso(date);
}

export function toBelgian(isoStr) {
  if (!isoStr) return '';
  const [y, m, d] = isoStr.split('-');
  return `${d}/${m}/${y}`;
}

/** '2026-12' → 'december 2026' */
export const monthTitle = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

/** Feestdagen zonder training (vaste datums): 'Kerstdag' of null. */
const HOLIDAYS = { '12-24': 'Kerstavond', '12-25': 'Kerstdag', '12-31': 'Oudejaarsavond', '01-01': 'Nieuwjaar' };
export const holiday = (isoStr) => HOLIDAYS[isoStr.slice(5)] || null;

/** De 7 datums (ma–zo) van de week die op `monday` start. */
export const weekDates = (monday) => [...Array(7)].map((_, i) => addDays(monday, i));
