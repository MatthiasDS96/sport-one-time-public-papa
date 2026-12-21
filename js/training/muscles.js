// Spiertekst van een oefening ("Borst, schouders, triceps") → zones op de spierkaart (pure logica).
// Eerste genoemde spier = hoofdspier, de rest = helpt mee.
const MAP = [
  [/bovenborst|borst/, ['chest']],
  [/voorste schouders/, ['delts']],
  [/achterste schouders|rotatorenmanchet/, ['rearDelts']],
  [/schouders/, ['delts', 'rearDelts']],
  [/biceps/, ['biceps']],
  [/triceps/, ['triceps']],
  [/brede rugspier/, ['lats']],
  [/bovenrug|trapezius|nek|schouderbladheffer/, ['traps']],
  [/onderrug|wervelkolom/, ['lowerBack']],
  [/^rug/, ['lats', 'traps']],
  [/schuine buik/, ['obliques']],
  [/buik/, ['abs']],
  [/core/, ['abs', 'obliques', 'lowerBack']],
  [/billen|heupen$/, ['glutes']],
  [/heupbuigers/, ['hipFlexors']],
  [/hamstrings/, ['hamstrings']],
  [/dijen/, ['quads']],
  [/kuiten/, ['calves']],
  [/grip/, ['forearms']],
];
const ZONES = ['chest', 'delts', 'rearDelts', 'biceps', 'triceps', 'forearms', 'lats', 'traps', 'lowerBack',
  'abs', 'obliques', 'hipFlexors', 'glutes', 'quads', 'hamstrings', 'calves'];

/** { zone: 2 (hoofdspier) | 1 (helpt mee) } */
export function muscleZones(text = '') {
  const out = {};
  const parts = text.toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.some((p) => p.startsWith('volledig lichaam'))) ZONES.forEach((z) => { out[z] = 1; });
  parts.forEach((p, i) => {
    const hit = MAP.find(([re]) => re.test(p));
    hit?.[1].forEach((z) => { out[z] = Math.max(out[z] || 0, i === 0 ? 2 : 1); });
  });
  return out;
}
