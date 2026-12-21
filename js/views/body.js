// Spierkaart zoals op fitnesstoestellen: voor- en achteraanzicht, hoofdspier fel, meehelpende spieren gedempt.
import { h } from '../ui.js';
import { muscleZones } from '../training/muscles.js';

// Linkerhelft (x < 50), wordt gespiegeld. Silhouet + zones per aanzicht.
const BODY = 'M50 25 L45 26 L45 32 C37 33 29 35 25 40 C21 46 21 56 22 64 C21 76 19 90 18 101 C17 108 21 112 24 109 L27 101 C30 91 32 80 33 70 L34 74 C34 81 33 88 32 95 C29 110 29 126 31 145 C30 160 30 176 33 191 C32 197 35 203 42 203 C45 199 44 194 44 190 C46 176 47 161 45 148 C47 132 49 118 50 110 Z';
const FRONT = {
  delts: 'M39 35 C31 36 25 41 25 50 L31 52 C32 46 35 42 40 39 Z',
  chest: 'M49 39 L41 38 C35 42 32 47 32 54 C36 60 44 61 49 59 Z',
  biceps: 'M31 55 C26 57 24 64 24 73 L29 75 C32 68 33 62 32 56 Z',
  forearms: 'M24 77 C21 85 20 93 20 100 L24 101 C27 93 29 85 29 78 Z',
  abs: 'M49 62 L42 62 C41 72 41 83 42 93 L49 97 Z',
  obliques: 'M40 62 C35 64 34 72 35 82 C36 88 38 92 41 94 C40 84 40 72 40 62 Z',
  hipFlexors: 'M41 97 L48 100 L48 110 C45 106 42 102 41 97 Z',
  quads: 'M35 93 C31 106 31 124 34 142 L44 144 C47 130 47 118 46 109 C42 104 38 99 35 93 Z',
  calves: 'M34 152 C32 163 33 178 36 190 L41 190 C43 178 44 163 42 152 Z',
};
const BACK = {
  traps: 'M49 28 L45 32 C42 35 40 37 38 39 C43 42 47 48 49 55 Z',
  rearDelts: 'M37 35 C30 36 25 41 25 50 L31 52 C32 46 34 42 37 40 Z',
  triceps: 'M31 55 C26 57 24 64 24 73 L29 75 C32 68 33 62 32 56 Z',
  forearms: 'M24 77 C21 85 20 93 20 100 L24 101 C27 93 29 85 29 78 Z',
  lats: 'M36 43 C33 52 34 63 39 74 L48 79 L48 59 C44 52 40 46 36 43 Z',
  lowerBack: 'M48 81 L40 77 C40 83 41 88 42 92 L48 93 Z',
  glutes: 'M49 95 L41 94 C35 98 33 108 36 116 C41 119 46 118 49 114 Z',
  hamstrings: 'M35 119 C33 128 34 138 36 145 L45 145 C47 136 48 127 47 119 C43 121 39 121 35 119 Z',
  calves: 'M34 151 C31 160 32 170 35 178 C37 184 41 186 43 180 C45 170 45 160 42 151 Z',
};
const FILL = ['#3B3F4B', 'rgba(198,255,61,.42)', 'var(--accent)'];

function figure(zones, parts, label) {
  const half = `<path d="${BODY}" fill="#2A2D36"/>${Object.entries(parts)
    .map(([z, d]) => `<path d="${d}" fill="${FILL[zones[z] || 0]}"/>`).join('')}`;
  return `<figure><svg viewBox="12 0 76 208" aria-hidden="true"><circle cx="50" cy="14" r="10" fill="#2A2D36"/>
    <g>${half}</g><g transform="translate(100 0) scale(-1 1)">${half}</g></svg><figcaption>${label}</figcaption></figure>`;
}

/** Spierkaart voor een oefening (null als de tekst geen gekende spieren noemt). */
export function bodyMap(muscles, { small = false } = {}) {
  const z = muscleZones(muscles);
  if (!Object.keys(z).length) return null;
  return h('div', { class: `bodymap${small ? ' small' : ''}`, html: figure(z, FRONT, 'Voor') + figure(z, BACK, 'Achter') });
}

export const bodyLegend = () => h('div', { class: 'bodymap-legend small muted' },
  h('span', {}, h('i', { class: 'dot main' }), 'Hoofdspier'), h('span', {}, h('i', { class: 'dot help' }), 'Helpt mee'));
