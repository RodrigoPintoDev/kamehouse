// Seven Dragon Balls, each worth a seventh of the collection.
import { $ } from '../lib/dom.js';
import { allPops } from './catalog.js';
import { markOf } from './marks.js';

// Star positions for each ball, in a 100 x 100 box.
const STARS = [
  [[50, 50]],
  [[37, 42], [63, 58]],
  [[50, 34], [34, 62], [66, 62]],
  [[37, 37], [63, 37], [37, 63], [63, 63]],
  [[50, 29], [29, 45], [71, 45], [37, 69], [63, 69]],
  [[36, 30], [64, 30], [25, 52], [75, 52], [37, 73], [63, 73]],
  [[50, 50], [50, 25], [28, 37], [72, 37], [28, 63], [72, 63], [50, 75]],
];
const STAR_RADIUS = 9;

const starPath = ([x, y]) => `M${Array.from({ length: 10 }, (_, i) => {
  const angle = (Math.PI / 5) * i - Math.PI / 2;
  const distance = i % 2 ? STAR_RADIUS * 0.42 : STAR_RADIUS;
  return `${(x + Math.cos(angle) * distance).toFixed(1)} ${(y + Math.sin(angle) * distance).toFixed(1)}`;
}).join('L')}Z`;

export function initProgress() {
  $('balls').innerHTML = STARS.map((stars, i) => `<li><svg viewBox="0 0 100 100">
    <clipPath id="b${i}"><circle cx="50" cy="50" r="47"/></clipPath>
    <circle class="shell" cx="50" cy="50" r="48"/>
    <g clip-path="url(#b${i})"><rect class="fill level" width="100" height="100" style="transform:scaleY(0)"/></g>
    <path class="stars" d="${stars.map(starPath).join('')}"/>
    <ellipse class="shine" cx="31" cy="22" rx="11" ry="6" transform="rotate(-38 31 22)"/></svg></li>`).join('');
}

export function drawProgress() {
  const pops = allPops();
  // Count listed Pops only: a mark can outlive this copy of the list.
  const count = (mark) => pops.filter((p) => markOf(p.id) === mark).length;
  const have = count('have'), want = count('want');
  const filled = pops.length ? (have / pops.length) * STARS.length : 0;
  [...$('balls').children].forEach((ball, i) => {
    const level = Math.max(0, Math.min(1, filled - i));
    ball.classList.toggle('full', level === 1);
    ball.querySelector('.level').style.transform = `scaleY(${level})`;
  });
  $('tally').innerHTML = `<strong>${have} of ${pops.length}</strong>${have || want ? `on your shelf, ${want} on the want list` : 'Mark the Pops you have to start filling the Dragon Balls.'}`;
}
