// The collections, and which one is on screen. Names match the franchise field in data/pops.json.
import { $, esc, segments } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';

const FRANCHISES = {
  'Dragon Ball': { 'Dragon Ball': 'Dragon Ball', Z: 'Dragon Ball Z', GT: 'Dragon Ball GT', Super: 'Dragon Ball Super', Daima: 'Dragon Ball Daima' },
  'One Piece': { 'One Piece': 'One Piece' },
  Naruto: { Naruto: 'Naruto', Shippuden: 'Naruto Shippuden', Boruto: 'Boruto' },
};
const names = Object.keys(FRANCHISES);
let current = names.includes(load(KEYS.franchise)) ? load(KEYS.franchise) : names[0];

export const currentFranchise = () => current;
export const seriesName = (p) => FRANCHISES[p.franchise]?.[p.series] ?? p.franchise;

function drawSeries() {
  const series = Object.entries(FRANCHISES[current]);
  $('series').innerHTML = [['', 'Every series'], ...series].map(([value, label]) => `<option value="${esc(value)}">${esc(label)}</option>`).join('');
  $('series').parentElement.hidden = series.length < 2;
}

export function initFranchises(onChange) {
  $('franchises').innerHTML = segments('franchise', names.map((n) => [n, n]), current);
  drawSeries();
  $('franchises').addEventListener('change', (e) => {
    current = e.target.value;
    save(KEYS.franchise, current);
    drawSeries();
    onChange();
  });
}
