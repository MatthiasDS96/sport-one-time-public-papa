// Weekevaluatie: wat ging goed en wat kan beter (pure logica, zonder DOM of opslag).
import { SNACK_MAX, fatGrams } from './nutrition/free.js';
import { exName } from './training/catalog.js';
import { EXCUSED } from './training/complaints.js';
import { signedKg } from './measure.js';

export const OVER = 1.1;   // tot 10 % boven het doel telt nog als "rond je doel" (kcal zijn schattingen)
export const UNDER = 0.8;  // meer dan 20 % eronder = te weinig (of iets vergeten in te geven)
const VERDICTS = {
  goed: ['Goed bezig', 'Je zit op schema. Zo doorgaan.'],
  ok: ['Op de goede weg', 'Een paar dingen kunnen beter, kijk naar de aandachtspunten.'],
  beter: ['Tandje bijsteken', 'Deze week liep het minder. Kies één aandachtspunt en focus daarop.'],
  leeg: ['Nog te weinig gegevens', 'Doe een training of geef je eten in, dan volgt de evaluatie.'],
};
const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const n = (k, one, more) => `${k} ${k === 1 ? one : more}`;

/** Wat je extra kan eten om `gap` g eiwit bij te krijgen (zonder kip of skyr). */
export function proteinIdea(gap) {
  if (gap <= 15) return '2 eieren of een groot glas melk extra';
  if (gap <= 30) return 'een portie scampi of kabeljauw bij het avondeten, of 2 eieren en een glas melk';
  return 'eiwit bij elke maaltijd: eieren of hesp bij het ontbijt, vis of vlees bij middag en avond, een eiwitpudding als tussendoortje';
}

/**
 * @param w { today,
 *   trainings: [{ date, status (statusOn), rpe, skipped: session.skipped, records }],
 *   activities: [{ minutes, kcal, replaces }],
 *   food: [{ date, done, logged, kcal, p, budget, burn, treats }]  (dagen van de week t.e.m. vandaag),
 *   target: { protein, proteinMin },
 *   weight: { change (t.o.v. vorige meting of null), measured, sign (−1 afvallen, 0, +1 bijkomen) } }
 * Vandaag telt voor eten enkel mee als de dag afgesloten is of je al ± genoeg ingaf (anders lijkt de dag te weinig).
 * @returns { verdict, title, sub, score, stats, wins: [tekst], tips: [tekst], skipped: [{ code, reason, date }] }
 */
export function weekReview(w) {
  const wins = [], tips = [];
  // ---- training
  const past = w.trainings.filter((t) => t.status !== 'planned' && !EXCUSED.includes(t.status));   // cardio niet gedaan of rust door klacht telt niet
  const done = past.filter((t) => ['done', 'partial', 'substituted'].includes(t.status)).length;
  const missed = past.length - done;
  const skipped = w.trainings.flatMap((t) => (t.skipped || []).map((s) => ({ ...s, date: t.date })));
  const rpes = w.trainings.map((t) => t.rpe).filter(Boolean);
  const rpe = rpes.length ? Math.round(avg(rpes) * 10) / 10 : null;
  const records = w.trainings.reduce((s, t) => s + (t.records || 0), 0);
  const extraMin = w.activities.filter((a) => !a.replaces).reduce((s, a) => s + a.minutes, 0);

  if (past.length && done === past.length) wins.push(`Alle ${n(done, 'training', 'trainingen')} gedaan.`);
  else if (done) wins.push(`${done} van ${n(past.length, 'training', 'trainingen')} gedaan.`);
  const rested = w.trainings.filter((t) => t.status === 'rested').length;
  if (rested) wins.push(`${n(rested, 'rustdag', 'rustdagen')} door een klacht: goed dat je naar je lichaam luisterde. Telt niet als gemist en je eetbudget blijft gelijk.`);
  if (missed) tips.push(`${n(missed, 'training', 'trainingen')} gemist of overgeslagen. Kies een vast moment (bv. meteen na het werk) en verplaats een training liever dan ze te laten vallen.`);
  if (records) wins.push(`${n(records, 'nieuw record', 'nieuwe records')}: je wordt sterker.`);
  if (extraMin >= 60) wins.push(`${extraMin} minuten extra bewogen (wandelen, sport).`);
  const names = (rs) => [...new Set(skipped.filter((s) => rs.includes(s.reason)).map((s) => exName(s.code)))].join(', ');
  if (names(['pain'])) tips.push(`Overgeslagen door last: ${names(['pain'])}. Forceer niets: kies een lichtere variant (Training → Oefeningen). Blijft de pijn langer dan een week, laat het nakijken.`);
  if (names(['hard', 'mood', 'other'])) tips.push(`Overgeslagen: ${names(['hard', 'mood', 'other'])}. Kies een makkelijkere variant of doe minder herhalingen: een beetje is beter dan niets.`);
  if (rpe >= 9) tips.push(`Gemiddelde zwaarte ${rpe}/10: pittig. Neem wat langer rust tussen de sets en blijf nog even op dit niveau.`);
  else if (rpe && rpe <= 5 && rpes.length >= 2) tips.push(`Gemiddelde zwaarte ${rpe}/10: dat mag steviger. Ga tot 2 à 3 herhalingen voor je limiet, dan stelt de app sneller een zwaardere variant voor.`);

  // ---- gewicht (één meting per week; één week zegt weinig, de trend wel)
  const wt = w.weight;
  if (wt && !wt.measured) tips.push('Geen meting deze week. Weeg je op je weegdag \'s ochtends na het toilet, vóór je eet of drinkt (Profiel → Metingen).');
  else if (wt?.change != null) {
    const txt = `${signedKg(wt.change)} t.o.v. je vorige meting`;
    if (wt.sign * wt.change > 0 || (!wt.sign && Math.abs(wt.change) <= 0.5)) wins.push(`${txt}.`);
    else if (wt.sign && wt.change * wt.sign < 0) tips.push(`${txt}. Eén week zegt weinig (water, zout, koolhydraten); gaat het twee weken de verkeerde kant op, kijk dan naar je eten.`);
  }

  // ---- eten
  const days = w.food.filter((d) => d.date < w.today || (d.date === w.today && d.logged && (d.done || d.kcal >= d.budget * 0.7)));
  const logged = days.filter((d) => d.logged);
  const k = logged.length;
  const kcal = Math.round(avg(logged.map((d) => d.kcal)));
  const budget = Math.round(avg(logged.map((d) => d.budget)));
  const p = Math.round(avg(logged.map((d) => d.p)));
  const proteinDays = logged.filter((d) => d.p >= w.target.proteinMin).length;
  const over = logged.filter((d) => d.kcal > d.budget * OVER).length;
  const under = logged.filter((d) => d.kcal < d.budget * UNDER).length;
  const onTarget = k - over - under;
  const deficit = logged.reduce((s, d) => s + d.burn - d.kcal, 0);
  const fat = k >= 3 ? fatGrams(deficit) : null;
  const treatDays = logged.filter((d) => d.treats != null);
  const treatCount = treatDays.reduce((s, d) => s + d.treats, 0);

  if (!k && days.length) tips.push('Geen eten ingegeven. Vink je maaltijden af of geef ze in (een ruwe schatting is goed genoeg), dan beoordeelt de evaluatie ook je voeding.');
  else if (k && k < days.length && k < 5) tips.push(`Eten ingegeven op ${k} van ${days.length} dagen. Hoe meer dagen, hoe juister het beeld.`);
  if (k >= 5) wins.push(`${k} dagen je eten bijgehouden: zo weet je waar je staat.`);
  if (fat >= 100) wins.push(`Geschat ± ${fat} g vet verloren (${Math.round(deficit / k)} kcal per dag onder je verbruik).`);
  if (k) {
    if (proteinDays === k) wins.push(`Elke dag genoeg eiwit (minstens ${w.target.proteinMin} g).`);
    else if (p >= w.target.proteinMin) wins.push(`Gemiddeld ${p} g eiwit per dag: goed (${proteinDays} van ${k} dagen boven ${w.target.proteinMin} g).`);
    else {
      const gap = Math.ceil((w.target.proteinMin - p) / 5) * 5;
      tips.push(`Eiwit: gemiddeld ${p} g, minimum ${w.target.proteinMin} g (doel ${w.target.protein} g). Gehaald op ${proteinDays} van ${k} dagen. Zo'n ${gap} g extra per dag is bv. ${proteinIdea(gap)}.`);
    }
    if (onTarget / k >= 0.7) wins.push(`Op ${onTarget} van ${n(k, 'dag', 'dagen')} rond je doel gegeten (gemiddeld ${kcal} kcal, doel ${budget}).`);
    if (over >= 2) tips.push(`${n(over, 'dag', 'dagen')} duidelijk boven je doel (meer dan 10 %). Eén uitschieter is geen probleem; hou vrije maaltijden op vaste momenten en eet de rest van die dag wat lichter.`);
    if (under >= 2) tips.push(`${n(under, 'dag', 'dagen')} ver onder je doel. Vergat je iets in te geven? Te weinig eten hou je niet vol en kost spiermassa: eet gerust tot aan je doel.`);
    if (treatDays.length >= 3) {
      if (treatCount > SNACK_MAX * treatDays.length) tips.push(`${n(treatCount, 'snoepje', 'snoepjes')} (snoep, chips, koek) op ${n(treatDays.length, 'dag', 'dagen')}; richtlijn: hoogstens ${SNACK_MAX} per dag. Kies vaker een goed tussendoortje (fruit, rijstwafel, yoghurt).`);
      else wins.push('Snoep binnen de perken.');
    }
  }

  // ---- oordeel: gemiddelde van training, eiwit en kcal (enkel wat er is)
  const parts = [past.length ? done / past.length : null, k ? proteinDays / k : null, k ? onTarget / k : null].filter((x) => x != null);
  const score = parts.length ? Math.round(avg(parts) * 100) : null;
  const verdict = score == null ? 'leeg' : score >= 75 ? 'goed' : score >= 50 ? 'ok' : 'beter';
  return {
    verdict, title: VERDICTS[verdict][0], sub: VERDICTS[verdict][1], score, wins, tips,
    skipped,
    stats: { done, planned: past.length, upcoming: w.trainings.filter((t) => t.status === 'planned').length, rpe, records, extraMin,
      days: days.length, logged: k, kcal, budget, p, proteinDays, over, under, onTarget,
      fatGrams: fat },
  };
}
