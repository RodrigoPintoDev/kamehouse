// The meter at the top. Each collection has its own set of orbs, and each orb is an equal share of it.
import { $ } from '../lib/dom.js';
import { currentPops } from './catalog.js';
import { currentFranchise } from './franchises.js';
import { markOf } from './marks.js';

const range = (n) => Array.from({ length: n }, (_, i) => i);
const at = (angle, distance) => [50 + Math.cos(angle) * distance, 50 + Math.sin(angle) * distance];

// Star positions for each Dragon Ball, in a 100 x 100 box.
const STARS = [
  [[50, 50]],
  [[37, 42], [63, 58]],
  [[50, 34], [34, 62], [66, 62]],
  [[37, 37], [63, 37], [37, 63], [63, 63]],
  [[50, 29], [29, 45], [71, 45], [37, 69], [63, 69]],
  [[36, 30], [64, 30], [25, 52], [75, 52], [37, 73], [63, 73]],
  [[50, 50], [50, 25], [28, 37], [72, 37], [28, 63], [72, 63], [50, 75]],
];
const star = ([x, y]) => `<path d="M${range(10).map((i) => {
  const angle = (Math.PI / 5) * i - Math.PI / 2, distance = i % 2 ? 3.8 : 9;
  return `${(x + Math.cos(angle) * distance).toFixed(1)} ${(y + Math.sin(angle) * distance).toFixed(1)}`;
}).join('L')}Z"/>`;

const STRAW_HAT = '<path d="M31 50C31 33 38 26 50 26S69 33 69 50Z"/><path d="M29 55H71L73 61C82 62 86 65 86 68C86 74 70 78 50 78S14 74 14 68C14 65 18 62 27 61Z"/>';

/** One tomoe per tailed beast, in a ring. */
const tomoe = (count) => range(count).map((i) => {
  const turn = (360 / count) * i;
  const [x, y] = count === 1 ? [50, 50] : at((turn - 90) * (Math.PI / 180), 27);
  return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn})" d="M-6 0A6 6 0 1 1 6 0C6 7 1 11 -6 12C-2 9 -1 7 -1 6A6 6 0 0 1 -6 0Z"/>`;
}).join('');

const METERS = {
  'Dragon Ball': { count: 7, emblem: (i) => STARS[i].map(star).join(''), start: 'Mark the Pops you have to start filling the Dragon Balls.' },
  'One Piece': { count: 10, emblem: () => STRAW_HAT, start: 'Mark the Pops you have to start gathering the ten Straw Hats.' },
  Naruto: { count: 9, emblem: (i) => tomoe(i + 1), start: 'Mark the Pops you have to start gathering the nine tailed beasts.' },
};

const orb = (emblem, i) => `<li><svg viewBox="0 0 100 100">
    <clipPath id="b${i}"><circle cx="50" cy="50" r="47"/></clipPath>
    <circle class="shell" cx="50" cy="50" r="48"/>
    <g clip-path="url(#b${i})"><rect class="fill level" width="100" height="100" style="transform:scaleY(0)"/></g>
    <g class="stars">${emblem}</g>
    <ellipse class="shine" cx="31" cy="22" rx="11" ry="6" transform="rotate(-38 31 22)"/></svg></li>`;

export function drawProgress() {
  const franchise = currentFranchise(), { count: orbs, emblem, start } = METERS[franchise];
  if ($('balls').dataset.franchise !== franchise) {
    $('balls').dataset.franchise = franchise;
    $('balls').innerHTML = range(orbs).map((i) => orb(emblem(i), i)).join('');
  }
  const pops = currentPops();
  // Count listed Pops only: a mark can outlive this copy of the list.
  const count = (mark) => pops.filter((p) => markOf(p.id) === mark).length;
  const have = count('have'), want = count('want');
  const filled = pops.length ? (have / pops.length) * orbs : 0;
  [...$('balls').children].forEach((ball, i) => {
    const level = Math.max(0, Math.min(1, filled - i));
    ball.classList.toggle('full', level > 0.999);
    ball.querySelector('.level').style.transform = `scaleY(${level})`;
  });
  $('tally').innerHTML = `<strong>${have} of ${pops.length}</strong>${have || want ? `on your shelf, ${want} on the want list` : start}`;
}
