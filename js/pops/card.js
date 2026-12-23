// The Pop card, and the Have and Want buttons it shares with the detail dialog.
import { esc } from '../lib/dom.js';
import { exclusiveText, flagOf, labelOf, seriesAndYear, versionOf } from './catalog.js';
import { markOf, MARKS } from './marks.js';
import { photo, slidesOf } from './photo.js';

const MAX_DOTS = 5;
/** Dots say that there are more photos. */
const dots = (count) => (count > 1 ? `<span class="dots" aria-hidden="true">${'<i></i>'.repeat(Math.min(count, MAX_DOTS))}</span>` : '');

const when = (text, html) => (text ? html(esc(text)) : '');
export const paragraph = (text) => when(text, (t) => `<p>${t}</p>`);

export const markButtons = (p) => `<div class="marks">${Object.entries(MARKS).map(([mark, word]) =>
  `<button type="button" data-set="${mark}" aria-pressed="${markOf(p.id) === mark}" aria-label="${word} ${esc(labelOf(p))}">${word}</button>`).join('')}</div>`;

export const card = (p) => `<li class="pop" data-id="${esc(p.id)}" data-mark="${markOf(p.id)}">
  <button type="button" class="photo" aria-label="Details for ${esc(labelOf(p))}">${photo(p, 400, { lazy: true })}${when(p.number, (n) => `<span class="no">${n}</span>`)}${when(flagOf(p), (f) => `<span class="flag">${f}</span>`)}${dots(slidesOf(p).length)}</button>
  <div class="info"><h2>${esc(p.name)}</h2>${when(versionOf(p), (v) => `<p class="version">${v}</p>`)}<p>${esc(seriesAndYear(p))}</p>${paragraph(exclusiveText(p))}</div>
  ${markButtons(p)}</li>`;

/** Updates every card and dialog on the page in place, so nothing jumps or loses focus. */
export function refreshMarks() {
  document.querySelectorAll('[data-mark]').forEach((el) => {
    const mark = markOf(el.dataset.id);
    el.dataset.mark = mark;
    el.querySelectorAll('[data-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.set === mark));
  });
}
