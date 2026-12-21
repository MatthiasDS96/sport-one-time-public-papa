import {
  h, icon, nl, toast, dateInput, pageHead, macroTiles, fact, segmented, toggleIn, WEEKDAYS, decimal, numInput, listRow, submit,
} from '../ui.js';
import * as store from '../store.js';
import * as fs from '../nutrition/food-store.js';
import * as ts from '../training/training-store.js';
import { GOALS, STEPS, goalEta } from '../nutrition/calc.js';
import { TREAT_STEPS } from '../nutrition/free.js';
import { ACTIVITIES, OWN_SPORTS } from '../training/library.js';
import { fromBelgian, toBelgian, mondayOf, today } from '../dates.js';
import { rangeError } from '../measure-store.js';
import { round1 } from '../measure.js';


/** Formulier voor het profiel; gebruikt in Profiel en bij de eerste start. onSave(profiel, sportdagen, sport, startdatum of null) */
function profileForm(p, onSave, buttonText) {
  const name = h('input', { type: 'text', value: p?.name || '', placeholder: 'Je voornaam' });
  const birth = dateInput(p?.birth ? toBelgian(p.birth) : '');
  const height = numInput(p?.height, 'cm');
  const weight = numInput(p?.weight, 'kg');
  const target = numInput(p?.targetWeight, 'optioneel');
  const v = { sex: p?.sex || 'm', goal: p?.goal || 'recomp', steps: p?.steps || 'mid', days: [...(ts.training()?.days || ts.DEFAULT_TRAINING.days)], sport: ts.training()?.sport || ts.DEFAULT_TRAINING.sport };
  const start = p ? null : dateInput(''); // enkel bij de eerste start: later beginnen (bv. na Nieuwjaar)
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
          || (!v.days.length || v.days.length > 6 ? 'Kies 1 tot 6 sportdagen.' : '')
          || (start?.value.trim() && !fromBelgian(start.value) ? 'Geef de startdatum in als dd/mm/jjjj.' : '');
    if (err.textContent) return;
    onSave({ name: name.value.trim(), sex: v.sex, birth: b, height: hgt, weight: round1(wgt),
      targetWeight: tgt != null ? round1(tgt) : undefined, goal: v.goal, steps: v.steps, trainingDays: v.days.length }, v.days, v.sport,
      start?.value.trim() ? fromBelgian(start.value) : null);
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
    h('div', { class: 'label' }, 'Sport', segmented(OWN_SPORTS.map((k) => [k, ACTIVITIES[k].label]), (x) => v.sport === x, (x) => { v.sport = x; }, true),
      h('div', { class: 'small muted' }, 'Op je sportdagen geef je bij Vandaag in hoelang je sportte.')),
    h('div', { class: 'label' }, 'Sportdagen', segmented(WEEKDAYS, (d) => v.days.includes(d), (d) => { v.days = toggleIn(v.days, d); })),
    start ? h('label', {}, 'Beginnen met sporten op (leeg = vandaag)', start) : null,
    err,
    h('button', { class: 'btn primary wide', onclick: save }, buttonText));
}

export function renderWelcome(rerender) {
  return h('div', { class: 'page welcome' },
    h('div', { class: 'logo' }, icon('dumbbell')),
    h('div', { class: 'eyebrow' }, 'Welkom'),
    h('h1', {}, 'Je persoonlijke coach'),
    h('p', { class: 'muted' }, 'Vul je gegevens in. Je geeft in wat je eet en hoeveel je sport; de app houdt je dagbudget bij en geeft voorstellen voor je maaltijden.'),
    h('div', { class: 'card' }, profileForm(null, (p, days, sport, startOn) => {
      store.update((s) => { s.profile = p; s.training = { ...ts.DEFAULT_TRAINING, days, sport, startOn, sessions: {}, activities: [] }; });
      ts.ensureTraining();
      location.hash = '#/vandaag';
      rerender();
    }, 'Beginnen')),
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
    done('Aangepast');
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
        fact('Water', `± ${nl(t.water, 1)} liter`))),
    h('div', { class: 'card list-card' }, listRow('#/metingen', 'Metingen', 'Gewicht en buikomtrek per week, je trend en hoe je meet', icon('chart', 'accent')),
      listRow('#/producten', 'Mijn producten', 'Eigen producten aanpassen, verwijderen of toevoegen', icon('box', 'accent'))),

    h('div', { class: 'card' },
      h('h2', {}, 'Eten'),
      h('div', { class: 'label' }, 'Snoep en frisdrank per dag', segmented(TREAT_STEPS.map((k) => [k, k ? `± ${k}` : 'Geen']),
        (x) => (food.treat || 0) === x, (x) => { fs.setTreat(x); toast(x ? `± ${x} kcal per dag voor snoep en frisdrank` : 'Geen aparte ruimte'); rerender(); })),
      h('p', { class: 'small muted' }, 'Ruimte voor cola, chips of een cakeje, bovenop je maaltijden (die worden zoveel kleiner). 1 blikje cola ± 140 kcal, een frangipane ± 260, een zakje chips ± 215. Niet in één keer stoppen: na 2 weken stelt de app op Vandaag een stapje lager voor.'),
      h('div', { class: 'label' }, 'Gevoelige maag (snel zuur)', segmented([[false, 'Nee'], [true, 'Ja']],
        (x) => !!food.stomach === x, (x) => changeFood((f) => { f.stomach = x; }))),
      h('p', { class: 'small muted' }, 'Zware gerechten (tomaat, kaassaus) minder vaak bij de voorstellen, kleinere porties en een tip als iets zuur kan geven. Niets is verboden.')),

    h('div', { class: 'card' },
      h('h2', {}, 'Gegevens'),
      profileForm(s.profile, (p, days, sport) => {
        store.update((st) => { st.profile = p; });
        ts.updateTrainingSettings({ days, sport });
        fs.rescaleFrom(monday, t.kcal);
        toast('Profiel bewaard, porties aangepast');
        rerender();
      }, 'Bewaren')),

    trainingSettings(rerender),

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

/** Eigen sport: wanneer je begint (bv. na Nieuwjaar). Thuistraining staat in deze versie niet in het menu. */
function trainingSettings(rerender) {
  const t = ts.training();
  const start = dateInput(t.startOn > today() ? toBelgian(t.startOn) : '');
  const err = h('div', { class: 'error' });
  const sport = ACTIVITIES[t.sport || ts.DEFAULT_TRAINING.sport].label.toLowerCase();
  return h('div', { class: 'card' }, h('h2', {}, 'Sport'),
    h('p', { class: 'small muted' }, `Je sportdagen zijn ${sport}: je kiest ze hierboven bij Gegevens. Op een sportdag geef je bij Vandaag in hoelang je ${sport === 'zwemmen' ? 'zwom' : 'sportte'}.`),
    h('label', {}, 'Beginnen op (leeg = vanaf vandaag)', start),
    err,
    submit('Bewaren', err, () => {
      const iso = start.value.trim() ? fromBelgian(start.value) : null;
      if (start.value.trim() && !iso) throw new Error('Geef de datum in als dd/mm/jjjj.');
      ts.restartPlan(iso);
      toast(iso && iso > today() ? `Je sportdagen beginnen op ${toBelgian(iso)}` : 'Je sportdagen beginnen vandaag');
      rerender();
    }));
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
