// Pure berekeningen rond energie en macro's (zelfde formules als de desktopversie: BodyCalc).

export const GOALS = {
  recomp: { label: 'Rustig afvallen + fitter worden', short: 'Rustig', adjust: -300, protein: 1.6, fat: 0.9,
    info: '± 300 kcal per dag minder dan je verbruikt: ± 0,25 kg per week. Goed vol te houden zonder honger, je spieren blijven en je wordt fitter. Aangeraden.' },
  fatloss: { label: 'Sneller vet verliezen', short: 'Sneller', adjust: -500, protein: 1.8, fat: 0.8,
    info: '± 500 kcal per dag minder: ± 0,45 kg per week. Sneller resultaat, maar meer honger en minder energie voor de training. Extra eiwit om je spieren te sparen.' },
  maintain: { label: 'Op gewicht blijven', short: 'Op gewicht', adjust: 0, protein: 1.6, fat: 0.9,
    info: 'Evenveel eten als je verbruikt: je gewicht blijft gelijk. Haal je je doelgewicht, dan schakelt de app hier vanzelf naar over.' },
  muscle: { label: 'Spiermassa opbouwen', short: 'Spieren', adjust: 250, protein: 1.8, fat: 0.9,
    info: '± 250 kcal per dag meer dan je verbruikt: je komt langzaam bij (± 0,25 kg per week), vooral spieren als je goed traint. Niet als je wil afvallen.' },
};

/** Leeftijd in jaren op een bepaalde datum (ISO-strings 'yyyy-mm-dd'). */
export function ageOn(birthIso, todayIso) {
  const [by, bm, bd] = birthIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age--;
  return age;
}

/** Ruststofwisseling volgens Mifflin-St Jeor. */
export function bmr(sex, weightKg, heightCm, age) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'm' ? base + 5 : base - 161;
}

/** Stappen per dag buiten de trainingen (zittende job): basis van de activiteitsfactor. */
export const STEPS = {
  low: { short: 'Weinig', base: 1.2, info: 'Minder dan ± 5 000 stappen: thuiswerk, weinig wandelen.' },
  mid: { short: 'Gemiddeld', base: 1.3, info: '± 5 000 tot 8 000 stappen: kantoor, boodschappen te voet.' },
  high: { short: 'Veel', base: 1.4, info: 'Meer dan ± 8 000 stappen: veel te voet, rechtstaand werk.' },
};

/** Activiteitsfactor: stappen per dag + wat de trainingen er per week bij doen (± 350–400 kcal per training). */
function activityFactor(trainingDays, steps = 'mid') {
  const extra = trainingDays <= 1 ? 0 : trainingDays === 2 ? 0.05 : trainingDays === 3 ? 0.1 : trainingDays === 4 ? 0.15 : 0.25;
  return (STEPS[steps] ?? STEPS.mid).base + extra;
}

/**
 * Dagdoelen uit het profiel.
 * Eiwit per kg volgens het doel (bij vetverlies meer om spieren te sparen), bij afvallen per kg streefgewicht
 * (vetmassa heeft geen eiwit nodig). Vet per kg lichaamsgewicht, rest koolhydraten.
 * Nooit minder dan de ruststofwisseling. Doelgewicht bereikt bij afvallen → vanzelf op gewicht blijven.
 */
export function targets(profile, todayIso) {
  const age = ageOn(profile.birth, todayIso);
  const b = bmr(profile.sex, profile.weight, profile.height, age);
  const maintenance = b * activityFactor(profile.trainingDays ?? 3, profile.steps);
  const chosen = GOALS[profile.goal] ?? GOALS.recomp;
  const reached = chosen.adjust < 0 && profile.targetWeight > 0 && profile.weight <= profile.targetWeight;
  const goal = reached ? GOALS.maintain : chosen;
  const kcal = Math.round(Math.max(b, maintenance + goal.adjust) / 10) * 10;
  const ref = goal.adjust < 0 && profile.targetWeight > 0 ? Math.min(profile.weight, profile.targetWeight) : profile.weight;
  const protein = Math.round(ref * goal.protein);
  const fat = Math.round(profile.weight * goal.fat);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return {
    age,
    bmr: Math.round(b),
    maintenance: Math.round(maintenance),
    kcal,
    protein,
    proteinMin: Math.round(ref * 1.4),
    proteinMax: Math.round(ref * 2.2),
    fat,
    carbs,
    water: Math.round(profile.weight * 0.035 * 10) / 10,
    reached,
  };
}

/**
 * Hoe lang tot het doelgewicht bij dit doel (7 700 kcal ≈ 1 kg lichaamsvet).
 * @returns { kg, perWeek, weeks } of null als er geen (haalbaar) doelgewicht is
 */
export function goalEta(profile) {
  const goal = GOALS[profile.goal] ?? GOALS.recomp;
  const kg = Math.round((profile.targetWeight - profile.weight) * 10) / 10;
  if (!profile.targetWeight || !kg || Math.sign(kg) !== Math.sign(goal.adjust)) return null;
  const perWeek = Math.abs(goal.adjust * 7 / 7700);
  return { kg, perWeek: Math.round(perWeek * 100) / 100, weeks: Math.ceil(Math.abs(kg) / perWeek) };
}
