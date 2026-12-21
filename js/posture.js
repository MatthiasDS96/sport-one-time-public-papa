// Houding: werkhouding aan je bureau en houdingsoefeningen (data, geen DOM).

/** Werkhouding aan je bureau. */
export const DESK_TIPS = [
  'Scherm op armlengte, bovenrand op of net onder ooghoogte.',
  'Laptop op een standaard of stapel boeken, met een los toetsenbord en muis.',
  'Voeten plat op de grond (of op een voetsteun), knieën ± 90°.',
  'Ellebogen ± 90° naast je lichaam, schouders laag en los, polsen recht.',
  'Rug tegen de rugleuning; een kussentje onder in je rug steunt de holte.',
  'Heupen iets hoger dan je knieën, zit achteraan op je stoel.',
  'Telefoon op ooghoogte houden i.p.v. naar beneden te kijken.',
  '20-20-20: elke 20 minuten 20 seconden naar iets op 6 meter kijken.',
  'De beste houding is de volgende: wissel geregeld, sta op en wandel even rond.',
];

/**
 * Houdingsoefeningen (elastiek met deuranker, bank, muur; niets aan een deur hangen).
 * Met `code` = oefening uit de catalogus (uitleg op de oefeningpagina), anders korte uitleg hier.
 */
export const POSTURE_EXERCISES = [
  { name: 'Kin intrekken', dose: '10× 5 s', how: 'Zit of sta rechtop, kijk recht vooruit en schuif je hoofd naar achteren (dubbele kin) zonder te knikken. Voel de rek achteraan in je nek.' },
  { name: 'Wall angels', dose: '2× 8', how: 'Sta met je hielen een voet van de muur, billen, rug en achterhoofd tegen de muur. Armen in een W tegen de muur en traag omhoog schuiven tot een Y, zonder dat je onderrug loskomt.' },
  { name: 'Borst openen', dose: '5 ademhalingen', how: 'Zit of sta rechtop, handen achter je hoofd. Duw je ellebogen open en naar achteren, borst omhoog, en adem 5 keer rustig in en uit.' },
  { code: 'BAND_PULL_APART', dose: '2× 15' },
  { code: 'BAND_FACE_PULL', dose: '2× 12' },
  { code: 'THORACIC_ROTATION', dose: '8× per kant' },
  { code: 'CAT_COW', dose: '8×' },
  { code: 'HIP_FLEXOR_STRETCH', dose: '30 s per kant' },
  { code: 'GLUTE_BRIDGE', dose: '2× 12' },
];
