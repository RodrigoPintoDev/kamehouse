// The Pop card, and the Have and Want buttons it shares with the detail dialog.
import { esc } from '../lib/dom.js';
import { exclusiveText, flagOf, labelOf, seriesAndYear, versionOf } from './catalog.js';
import { markOf, MARKS } from './marks.js';
import { priceTag } from './prices.js';
import { fillStrip, MAX_SWIPES, slidesOf, strip } from './photo.js';

const WIDTH = 400;
/** Dots say that there are more photos, and which one shows. */
const dots = (count) => (count > 1 ? `<span class="dots" aria-hidden="true"><i class="on"></i>${'<i></i>'.repeat(Math.min(count, MAX_SWIPES) - 1)}</span>` : '');

const when = (text, html) => (text ? html(esc(text)) : '');
export const paragraph = (text) => when(text, (t) => `<p>${t}</p>`);

export const markButtons = (p) => `<div class="marks">${Object.entries(MARKS).map(([mark, word]) =>
  `<button type="button" data-set="${mark}" aria-pressed="${markOf(p.id) === mark}" aria-label="${word} ${esc(labelOf(p))}">${word}</button>`).join('')}</div>`;

/** Without `marks` it is only a picture with text, for a list that belongs to someone else. */
export const card = (p, { marks = true } = {}) => `<li class="pop" data-id="${esc(p.id)}" data-mark="${marks ? markOf(p.id) : ''}">
  ${marks ? `<button type="button" class="photo" aria-label="Details for ${esc(labelOf(p))}">` : '<div class="photo">'}${strip(p, WIDTH)}${when(p.number, (n) => `<span class="no">${n}</span>`)}${when(flagOf(p), (f) => `<span class="flag">${f}</span>`)}${dots(slidesOf(p).length)}</${marks ? 'button' : 'div'}>
  <div class="info"><h2>${esc(p.name)}</h2>${when(versionOf(p), (v) => `<p class="version">${v}</p>`)}<p>${esc(seriesAndYear(p))}</p>${paragraph(exclusiveText(p))}${marks ? priceTag(p.id) : ''}</div>
  ${marks ? markButtons(p) : ''}</li>`;

/** Lets the photos on the cards be swiped. */
export function initSwipes(grid, getPop) {
  const prepare = ({ target }) => {
    const el = target.closest?.('.strip');
    if (el) fillStrip(el, getPop(el.closest('[data-id]').dataset.id), WIDTH);
  };
  for (const type of ['pointerover', 'touchstart']) grid.addEventListener(type, prepare, { passive: true });
  grid.addEventListener('scroll', ({ target: el }) => {
    if (!el.classList?.contains('strip')) return;
    const at = Math.round(el.scrollLeft / el.clientWidth);
    el.parentElement.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('on', i === at));
  }, { capture: true, passive: true });
}

/** Updates every card and dialog on the page in place, so nothing jumps or loses focus. */
export function refreshMarks() {
  document.querySelectorAll('[data-mark]').forEach((el) => {
    const mark = markOf(el.dataset.id);
    el.dataset.mark = mark;
    el.querySelectorAll('[data-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.set === mark));
  });
}
