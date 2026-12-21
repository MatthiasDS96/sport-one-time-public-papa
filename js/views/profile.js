import {
  h, icon, nl, toast, dateInput, pageHead, macroTiles, fact, segmented, choices, toggleIn, WEEKDAYS, decimal, numInput, listRow, sheet,
} from '../ui.js';
import * as store from '../store.js';
import * as fs from '../nutrition/food-store.js';
import * as ts from '../training/training-store.js';
import { GOALS, STEPS, goalEta } from '../nutrition/calc.js';
import { PREP_PRESETS } from '../nutrition/planner.js';
import { TREAT_STEPS } from '../nutrition/free.js';
import { FOODS, CATEGORIES } from '../data/foods.js';
import { RECIPES } from '../data/recipes.js';
import { EQUIPMENT } from '../training/catalog.js';
import { ACTIVITIES, OWN_SPORTS } from '../training/library.js';
import { fromBelgian, toBelgian, mondayOf, today } from '../dates.js';
import { rangeError } from '../measure-store.js';
import { round1 } from '../measure.js';


/** Formulier voor het profiel; gebruikt in Profiel en bij de eerste start. onSave(profiel, trainingsdagen, eigen sport of null) */
function profileForm(p, onSave, buttonText) {
  const name = h('input', { type: 'text', value: p?.name || '', placeholder: 'Je voornaam' });
  const birth = dateInput(p?.birth ? toBelgian(p.birth) : '');
  const height = numInput(p?.height, 'cm');
  const weight = numInput(p?.weight, 'kg');
  const target = numInput(p?.targetWeight, 'optioneel');
  const v = { sex: p?.sex || 'm', goal: p?.goal || 'recomp', steps: p?.steps || 'mid', days: [...(ts.training()?.days || ts.DEFAULT_TRAINING.days)], sport: ts.training() ? ts.training().sport || null : ts.DEFAULT_TRAINING.sport };
  const err = h('div', { class: 'error' });
  const goalInfo = h('div', { class: 'small muted' }, GOALS[v.goal]?.info);
  const stepInfo = h('div', { class: 'small muted' }, STEPS[v.steps]?.info);

  const save = () => {
    const b = fromBelgian(birth.value);
    const hgt = Number(height.value);
    const wgt = decimal(weight.value);
    const tgt = decimal(target.value);
    err.textContent = !b ? 'Geef je geboortedatum in als dd/mm/jjjj.'
      : !(hgt >= 120 && hgt <= 230) ? 'Geef een lengte tussen 120 en 230 cm in.'
        : rangeError('weight', wgt) || (tgt != null && rangeError('weight', tgt).replace('een gewicht', 'een doelgewicht'))
          || (!v.days.length || v.days.length > 6 ? 'Kies 1 tot 6 trainingsdagen.' : '');
    if (err.textContent) return;
    onSave({ name: name.value.trim(), sex: v.sex, birth: b, height: hgt, weight: round1(wgt),
      targetWeight: tgt != null ? round1(tgt) : undefined, goal: v.goal, steps: v.steps, trainingDays: v.days.length }, v.days, v.sport);
  };

  return h('div', { class: 'form' },
    h('label', {}, 'Naam', name),
    h('div', { class: 'label' }, 'Geslacht', segmented([['m', 'Man'], ['v', 'Vrouw']], (x) => v.sex === x, (x) => { v.sex = x; })),
    h('label', {}, 'Geboortedatum', birth),
    h('div', { class: 'two' }, h('label', {}, 'Lengte (cm)', height), h('label', {}, 'Gewicht (kg)', weight)),
    h('label', {}, 'Doelgewicht (kg)', target),
    h('div', { class: 'label' }, 'Doel', segmented(Object.entries(GOALS).map(([k, g]) => [k, g.short]), (x) => v.goal === x, (x) => { v.goal = x; goalInfo.textContent = GOALS[x].info; }), goalInfo),
    h('div', { class: 'label' }, 'Stappen per dag (zonder training)', segmented(Object.entries(STEPS).map(([k, x]) => [k, x.short]), (x) => v.steps === x, (x) => { v.steps = x; stepInfo.textContent = STEPS[x].info; }),
      stepInfo, h('div', { class: 'small muted' }, 'Kies wat je op een gewone dag haalt. Een extra wandeling geef je apart in bij Vandaag ("Wandeling of sport gedaan").')),
    h('div', { class: 'label' }, 'Training', segmented([[null, 'Thuistraining'], ...OWN_SPORTS.map((k) => [k, ACTIVITIES[k].label])], (x) => v.sport === x, (x) => { v.sport = x; }, true),
      h('div', { class: 'small muted' }, 'Thuistraining = schema van 13 weken met elastiek, bokszak en bank. Kies een sport als je enkel die doet (bv. zwemmen): je geeft ze dan in op je sportdagen.')),
    h('div', { class: 'label' }, 'Trainingsdagen (of sportdagen)', segmented(WEEKDAYS, (d) => v.days.includes(d), (d) => { v.days = toggleIn(v.days, d); })),
    err,
    h('button', { class: 'btn primary wide', onclick: save }, buttonText));
}

export function renderWelcome(rerender) {
  return h('div', { class: 'page welcome' },
    h('div', { class: 'logo' }, icon('dumbbell')),
    h('div', { class: 'eyebrow' }, 'Welkom'),
    h('h1', {}, 'Je persoonlijke coach'),
    h('p', { class: 'muted' }, 'Vul je gegevens in. De app maakt een trainingsschema van 13 weken voor thuis (elastiek, bokszak, bank) of volgt je eigen sport, en maakt een weekmenu met meal prep, recepten en een boodschappenlijst.'),
    h('div', { class: 'card' }, profileForm(null, (p, days, sport) => {
      store.update((s) => { s.profile = p; s.training = { ...ts.DEFAULT_TRAINING, days, sport, sessions: {}, activities: [] }; });
      ts.ensureTraining();
      location.hash = '#/vandaag';
      rerender();
    }, 'Maak mijn schema')),
    h('p', { class: 'hint' }, 'Alles blijft op dit toestel. Er wordt niets doorgestuurd.'));
}

export function renderProfile(rerender) {
  const s = store.get();
  const t = fs.currentTargets();
  const food = fs.foodSettings();
  const goal = GOALS[s.profile.goal];
  const eta = goalEta(s.profile);
  const monday = mondayOf(today());
  const done = (msg) => { fs.replanFromThisWeek(monday); toast(msg); rerender(); };
  const changeFood = (fn) => {
    store.update((st) => { st.food = { ...food }; fn(st.food); });
    done('Weekmenu aangepast');
  };

  const fileInput = h('input', {
    type: 'file', accept: 'application/json,.json', style: { display: 'none' },
    onchange: async () => {
      const file = fileInput.files[0];
      fileInput.value = ''; // zelfde bestand later opnieuw kunnen kiezen
      try {
        const data = store.parseBackup(await file.text());
        const when = typeof data.exported === 'string' ? ` van ${toBelgian(data.exported.slice(0, 10))}` : '';
        if (!confirm(`Back-up${when} terugzetten? Alles wat nu op dit toestel staat, wordt vervangen.`)) return;
        store.importBackup(data);
        toast('Back-up teruggezet');
        rerender();
      } catch (e) { alert(e.message); }
    },
  });

  return h('div', { class: 'page' },
    pageHead(s.profile.name || 'Profiel', 'Profiel & doelen'),

    h('div', { class: 'card' },
      h('h2', {}, 'Jouw dagdoel'),
      macroTiles({ kcal: t.kcal, p: t.protein, c: t.carbs, f: t.fat }),
      h('div', { class: 'facts' },
        fact('Ruststofwisseling', `${nl(t.bmr)} kcal`),
        fact('Onderhoud (met activiteit)', `${nl(t.maintenance)} kcal · ${STEPS[s.profile.steps ?? 'mid'].short.toLowerCase()} stappen + ${s.profile.trainingDays ?? 3} trainingen`),
        fact('Doel', t.reached ? 'Doelgewicht bereikt: op gewicht blijven' : `${goal.label} (${goal.adjust > 0 ? '+' : ''}${goal.adjust} kcal)`),
        eta ? fact('Doelgewicht', `${String(s.profile.targetWeight).replace('.', ',')} kg · ± ${eta.weeks} weken (${nl(eta.perWeek, 2)} kg/week)`) : null,
        fact('Eiwit (bereik)', `${t.proteinMin}–${t.proteinMax} g`),
        fact('Water', `± ${nl(t.water, 1)} liter`))),
    h('div', { class: 'card list-card' }, listRow('#/metingen', 'Metingen', 'Gewicht en buikomtrek per week, je trend en hoe je meet', icon('chart', 'accent')),
      listRow('#/producten', 'Mijn producten', 'Eigen producten aanpassen, verwijderen of toevoegen', icon('box', 'accent'))),

    h('div', { class: 'card' },
      h('h2', {}, 'Eetschema'),
      h('div', { class: 'label' }, 'Manier', choices([
        { title: 'Weekmenu met meal prep', sub: 'Recepten, meal prep en boodschappenlijst op maat van je dagdoel.', on: !fs.isFree(),
          onClick: () => { fs.setMode('menu'); toast('Weekmenu met meal prep'); rerender(); } },
        { title: 'Vrij: zelf ingeven', sub: 'Eet wat je wil binnen je dagbudget en geef in wat je at. Wandelen of extra sport geeft wat meer budget. Je weekmenu blijft bewaard.', on: fs.isFree(),
          onClick: () => { fs.setMode('free'); toast('Vrije modus'); rerender(); } },
      ])),
      h('div', { class: 'label' }, 'Gevoelige maag (snel zuur)', segmented([[false, 'Nee'], [true, 'Ja']],
        (x) => !!food.stomach === x, (x) => changeFood((f) => { f.stomach = x; }))),
      h('p', { class: 'small muted' }, 'Minder vaak tomaat, pikant of room in je weekmenu (met een mildere tip in het recept), 5 kleinere eetmomenten, kleinere eiwitporties en een tip als iets zuur kan geven. Niets is verboden.'),
      h('div', { class: 'label' }, 'Wat je eet', h('div', { class: 'card list-card' },
        pickRow('Eet ik niet', food.notEat, () => ingredientSheet('Eet ik niet', 'Recepten met deze ingrediënten worden nooit voorgesteld.', food.notEat,
          (ids) => changeFood((f) => { f.notEat = ids; }))),
        pickRow('Liever niet te vaak', food.less, () => ingredientSheet('Liever niet te vaak', 'Recepten hiermee komen minder vaak in je weekmenu, maar zijn niet verboden (bv. eieren).', food.less,
          (ids) => changeFood((f) => { f.less = ids; }))),
        pickRow('Eet ik graag', food.like, () => ingredientSheet('Eet ik graag', 'Recepten hiermee krijgen voorrang in je weekmenu.', food.like,
          (ids) => changeFood((f) => { f.like = ids; }))))),
      h('div', { class: 'label' }, 'Snoep en frisdrank per dag', segmented(TREAT_STEPS.map((k) => [k, k ? `± ${k}` : 'Geen']),
        (x) => (food.treat || 0) === x, (x) => { fs.setTreat(x); toast(x ? `± ${x} kcal per dag voor snoep en frisdrank` : 'Geen aparte ruimte'); rerender(); })),
      h('p', { class: 'small muted' }, 'Ruimte voor cola, chips of een cakeje, bovenop je maaltijden (die worden zoveel kleiner). 1 blikje cola ± 140 kcal, een frangipane ± 260, een zakje chips ± 215. Niet in één keer stoppen: na 2 weken stelt de app op Vandaag een stapje lager voor.'),
      fs.isFree() ? null : [
        h('div', { class: 'label' }, 'Kantoordagen', segmented(WEEKDAYS.slice(0, 5), (d) => food.officeDays.includes(d),
          (d) => changeFood((f) => { f.officeDays = toggleIn(f.officeDays, d); }))),
        h('div', { class: 'label' }, 'Lunch op kantoor', segmented([['out', 'Buiten eten'], ['prep', 'Meal prep mee']],
          (x) => food.officeLunch === x, (x) => changeFood((f) => { f.officeLunch = x; }))),
        h('div', { class: 'label' }, 'Tussendoortjes per dag', segmented([[0, 'Geen'], [1, '1'], [2, '2']],
          (x) => food.snacks === x, (x) => changeFood((f) => { f.snacks = x; }))),
        h('div', { class: 'label' }, 'Vrije maaltijden per week', segmented([[0, '0'], [1, '1'], [2, '2'], [3, '3']],
          (x) => food.freeMeals === x, (x) => changeFood((f) => { f.freeMeals = x; }))),
        h('p', { class: 'small muted' }, 'Vrij = eten wat je wil (pizza, restaurant, friet, ...). De andere maaltijden worden iets kleiner zodat je weekdoel klopt. Verplaatsen kan in het weekmenu.'),
        h('div', { class: 'label' }, 'Zondagavond bij familie', segmented([[false, 'Nee'], [true, 'Ja']],
          (x) => food.familyDinner === x, (x) => changeFood((f) => { f.familyDinner = x; }))),
        h('p', { class: 'small muted' }, 'Pannenkoeken of broodjes: telt mee als schatting, kies op die dag wat het was.'),
        h('div', { class: 'label' }, 'Tussendoortjes op kantoor', segmented([[false, 'Geen'], [true, 'Wel']],
          (x) => !!food.snacksAtOffice === x, (x) => changeFood((f) => { f.snacksAtOffice = x; }))),
        h('div', { class: 'label' }, 'Meal prep', choices(Object.entries(PREP_PRESETS).map(([k, p]) => ({
          title: p.label, sub: p.help, on: food.prep === k, onClick: () => changeFood((f) => { f.prep = k; }),
        })))),
        h('p', { class: 'hint' }, 'Een wijziging maakt het weekmenu vanaf deze week opnieuw.')]),

    h('div', { class: 'card' },
      h('h2', {}, 'Gegevens'),
      profileForm(s.profile, (p, days, sport) => {
        store.update((st) => { st.profile = p; });
        ts.updateTrainingSettings({ days, sport });
        fs.rescaleFrom(monday, t.kcal);
        toast('Profiel bewaard, porties aangepast');
        rerender();
      }, 'Bewaren')),

    trainingSettings(rerender, done),

    h('div', { class: 'card' },
      h('h2', {}, 'Back-up'),
      h('p', { class: 'small muted' }, 'Je gegevens staan enkel op dit toestel. Maak af en toe een back-up (bv. naar iCloud Drive) en zet die terug op je iPad of nieuwe telefoon.'),
      h('p', { class: 'small muted' }, `${s.lastBackup ? `Laatste back-up: ${toBelgian(s.lastBackup)}. ` : ''}Opslag: ± ${store.sizeKb()} kB. Weekmenu's van meer dan 8 weken geleden worden vanzelf opgeruimd, je dagboek, trainingen en metingen blijven.`),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn ghost', onclick: () => exportBackup(rerender) }, icon('download'), 'Exporteren'),
        h('button', { class: 'btn ghost', onclick: () => fileInput.click() }, icon('upload'), 'Terugzetten')),
      fileInput),

    h('div', { class: 'card' },
      h('h2', {}, 'Op je beginscherm zetten'),
      h('ol', { class: 'steps small' },
        h('li', {}, 'Open deze pagina in Safari (niet in een privévenster).'),
        h('li', {}, 'Tik op het deel-icoon (vierkant met pijl omhoog).'),
        h('li', {}, 'Kies "Zet op beginscherm" en tik op "Voeg toe".')),
      h('p', { class: 'small muted' }, 'Daarna werkt de app ook zonder internet.')),

    h('button', {
      class: 'btn danger wide',
      onclick: () => {
        if (!confirm('Alles wissen op dit toestel? Dit kan je niet ongedaan maken (tenzij je een back-up hebt).')) return;
        store.reset(); location.hash = '#/'; rerender();
      },
    }, 'Alles wissen'));
}

/** Niveau, materiaal en nieuw schema. */
function trainingSettings(rerender, done) {
  const t = ts.training();
  const change = (settings, msg) => {
    try { ts.updateTrainingSettings(settings); toast(msg); rerender(); } catch (e) { alert(e.message); }
  };
  const pelvic = [h('div', { class: 'label' }, 'Bekkenbodem elke dag', segmented([[true, 'Ja'], [false, 'Nee']], (x) => (t.pelvic !== false) === x,
      (x) => change({ pelvic: x }, x ? 'Bekkenbodem op Vandaag' : 'Bekkenbodem verborgen'))),
    h('p', { class: 'small muted' }, 'Een korte oefening van 3 à 5 minuten op Vandaag en in Rust.')];
  if (t.sport) {
    return h('div', { class: 'card' }, h('h2', {}, 'Training'),
      h('p', { class: 'small muted' }, `Geen thuistraining: je trainingsdagen zijn ${ACTIVITIES[t.sport].label.toLowerCase()}. Wijzigen of toch het thuisschema volgen kan hierboven bij Gegevens.`),
      pelvic);
  }
  return h('div', { class: 'card' },
    h('h2', {}, 'Training'),
    h('div', { class: 'label' }, 'Startniveau', segmented([['BEGINNER', 'Beginner'], ['INTERMEDIATE', 'Gevorderd']], (k) => t.level === k,
      (k) => { if (t.level !== k && confirm('Alle ketens terugzetten naar het startniveau?')) change({ level: k }, 'Niveau aangepast'); })),
    h('div', { class: 'label' }, 'Materiaal', h('div', { class: 'quick' }, Object.entries(EQUIPMENT).map(([k, l]) => h('button', {
      class: `pill-btn ${t.equipment.includes(k) ? 'on' : ''}`,
      onclick: () => change({ equipment: toggleIn(t.equipment, k) }, 'Materiaal aangepast'),
    }, l)))),
    h('div', { class: 'label' }, 'Cardiodagen', segmented(WEEKDAYS, (d) => t.cardio.includes(d),
      (d) => change({ cardio: toggleIn(t.cardio, d) }, 'Cardiodagen aangepast'))),
    h('p', { class: 'small muted' }, 'Crosstrainer of loopband op je rustdagen (optioneel). Standaard enkel zaterdag: op weekdagen telt je stappendoel (Vandaag), dat werkt even goed om af te vallen en past makkelijker in een kantoordag. Vanaf week 5 is de laatste cardiodag intervallen. Een dag die ook krachtdag is, telt niet. Heb je zwaardere elastieken (los of een set van 5), duid ze aan bij Materiaal: anders stelt de app ze nooit voor. Elastieken samen aan één handvat klikken geeft extra weerstand.'),
    pelvic,
    h('p', { class: 'small muted' }, `${t.plan.cycle > 1 ? `Cyclus ${t.plan.cycle}: ` : ''}schema tot week 13, week ${t.plan.firstWeek || 1} start op ${toBelgian(t.plan.start)}. Na week 13 ga je vanzelf verder in Opbouw. Trainingsdagen wijzig je hierboven bij Gegevens.`),
    h('button', {
      class: 'btn ghost wide',
      onclick: () => {
        if (!confirm('Een nieuw schema van 13 weken starten vanaf nu? Je gelogde trainingen blijven bewaard.')) return;
        ts.restartPlan();
        done('Nieuw schema gestart');
      },
    }, 'Nieuw schema starten'));
}

/** Back-up delen (iOS: bewaren in Bestanden, mailen, ...) of downloaden; daarna is de herinnering weg. */
function exportBackup(rerender) {
  const blob = new Blob([store.exportJson()], { type: 'application/json' });
  const file = new File([blob], `sport-backup-${today()}.json`, { type: 'application/json' });
  const done = () => { store.markBackup(); rerender(); };
  if (navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file], title: 'Sport back-up' }).then(done, () => {});
    return;
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  done();
}

/** Rij met gekozen ingrediënten (Eet ik niet, Liever niet te vaak). */
const pickRow = (title, ids, onclick) => h('button', { class: 'ex-row', onclick },
  h('div', { class: 'ex-main' }, h('div', { class: 'ex-name' }, title), h('div', { class: 'meal-meta' }, ids.length ? ids.map((id) => FOODS[id]?.n || id).join(', ') : 'Niets aangeduid')),
  icon('chevronR', 'muted'));

/** Ingrediënten uit de recepten kiezen, per winkelafdeling; onSave(ids) bij Bewaren. */
function ingredientSheet(title, help, current, onSave) {
  let picked = [...current];
  const used = new Set(RECIPES.flatMap((r) => (r.base || r.ingredients).map(([id]) => id)).filter((id) => !FOODS[id].free));
  const close = sheet(title, h('div', { class: 'form' },
    h('p', { class: 'small muted' }, help),
    CATEGORIES.map(([cat, label]) => {
      const ids = [...used].filter((id) => FOODS[id].cat === cat).sort((a, b) => FOODS[a].n.localeCompare(FOODS[b].n));
      return ids.length ? h('div', { class: 'label' }, label, segmented(ids.map((id) => [id, FOODS[id].n]), (id) => picked.includes(id), (id) => { picked = toggleIn(picked, id); }, true)) : null;
    }),
    h('button', { class: 'btn primary wide', onclick: () => { close(); onSave(picked); } }, 'Bewaren')));
}
