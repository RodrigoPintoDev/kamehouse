// The collections, and which one is on screen. Names match the franchise field in data/pops.json.
import { $, chips, segments } from '../lib/dom.js';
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
  'Elder Scrolls': { Skyrim: ['Skyrim', 'Skyrim'], Online: ['Elder Scrolls Online', 'Online'] },
  'Elden Ring': { 'Elden Ring': ['Elden Ring', 'Elden Ring'] },
};
export const builtIn = Object.keys(FRANCHISES);
export const ALL = 'All'; // every collection together
const names = () => [ALL, ...builtIn, ...customCollections().map((c) => c.name)];
let current = names().includes(load(KEYS.franchise)) ? load(KEYS.franchise) : builtIn[0];

export const currentFranchise = () => current;
export const seriesName = (p) => FRANCHISES[p.franchise]?.[p.series]?.[0] ?? p.franchise;
/** The name inside its own collection: "Z", or "Original" for the first one. */
export const shortSeriesName = (p) => FRANCHISES[p.franchise]?.[p.series]?.[1] ?? 'Other';

function drawSeries() {
  const series = Object.entries(FRANCHISES[current] ?? {});
  $('series').innerHTML = chips('series', [['', 'All'], ...series.map(([value, [, short]]) => [value, short])]);
  $('series-block').hidden = series.length < 2;
}

/** Draws the switch and moves to a collection, or stays on this one while it still exists. */
export function drawFranchises(wanted = current) {
  current = names().includes(wanted) ? wanted : builtIn[0];
  save(KEYS.franchise, current);
  $('franchises').innerHTML = segments('franchise', names().map((n) => [n, n]), current);
  $('franchises').querySelector(':checked').parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  drawSeries();
}

/** Puts a dot on collections that got new Pops since they were last looked at. `lastAdded` maps names to dates. */
export function drawDots(lastAdded) {
  const looked = load(KEYS.looked, {});
  for (const input of $('franchises').querySelectorAll('input')) {
    const name = input.value;
    const added = lastAdded[name] ?? '';
    if (name === current || looked[name] == null) looked[name] = added;
    input.parentElement.classList.toggle('fresh', added > looked[name]);
  }
  save(KEYS.looked, looked);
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
