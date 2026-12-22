// The collections, and which one is on screen. Names match the franchise field in data/pops.json.
import { $, segments } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { customCollections } from './collections.js';

// Each series has its full name and the short one for the filter.
const FRANCHISES = {
  'Dragon Ball': {
    'Dragon Ball': ['Dragon Ball', 'Original'],
    Z: ['Dragon Ball Z', 'Z'],
    GT: ['Dragon Ball GT', 'GT'],
    Super: ['Dragon Ball Super', 'Super'],
    Daima: ['Dragon Ball Daima', 'Daima'],
  },
  'One Piece': { 'One Piece': ['One Piece', 'One Piece'] },
  Naruto: { Naruto: ['Naruto', 'Classic'], Shippuden: ['Naruto Shippuden', 'Shippuden'], Boruto: ['Boruto', 'Boruto'] },
};
export const builtIn = Object.keys(FRANCHISES);
const names = () => [...builtIn, ...customCollections().map((c) => c.name)];
let current = names().includes(load(KEYS.franchise)) ? load(KEYS.franchise) : builtIn[0];

export const currentFranchise = () => current;
export const seriesName = (p) => FRANCHISES[p.franchise]?.[p.series]?.[0] ?? p.franchise;

function drawSeries() {
  const series = Object.entries(FRANCHISES[current] ?? {});
  $('series').innerHTML = segments('series', [['', 'All series'], ...series.map(([value, [, short]]) => [value, short])], '');
  $('series').hidden = series.length < 2;
}

/** Draws the switch and moves to a collection, or stays on this one while it still exists. */
export function drawFranchises(wanted = current) {
  current = names().includes(wanted) ? wanted : builtIn[0];
  save(KEYS.franchise, current);
  $('franchises').innerHTML = segments('franchise', names().map((n) => [n, n]), current);
  $('franchises').querySelector(':checked').parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  drawSeries();
}

export function initFranchises(onChange) {
  drawFranchises();
  $('franchises').addEventListener('change', (e) => {
    current = e.target.value;
    save(KEYS.franchise, current);
    drawSeries();
    onChange();
  });
}
