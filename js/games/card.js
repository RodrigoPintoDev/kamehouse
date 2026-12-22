// Draws a game, on the list and among the search results.
import { esc, joined, plural } from '../lib/dom.js';
import { STATUSES } from './games.js';

export const hoursText = (hours) => (hours ? plural(hours, 'hour') : '');
export const isUpcoming = (g) => Boolean(g.released) && g.released > new Date().toISOString().slice(0, g.released.length);

/** "2017", or the whole date while a game is not out yet. */
export function releaseText(g) {
  if (!isUpcoming(g)) return g.released?.slice(0, 4) ?? '';
  const date = g.released.length > 4 ? new Date(`${g.released}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : g.released;
  return `out ${date}`;
}

// The name stands in for a cover that is missing.
const noCover = (title) => `<span class="no-cover" aria-hidden="true">${esc(title)}</span>`;
// Wikipedia's covers are asked for openly (crossorigin), which lets the app keep them for next time.
export const picture = (g) => (g.cover
  ? `<img src="${esc(g.cover)}" data-cover="${esc(g.title)}" alt="" loading="lazy" decoding="async"${g.id[0] === 's' ? ' class="landscape"' : ' crossorigin="anonymous"'}>`
  : noCover(g.title));

const RETRIES_MS = [12_000, 40_000]; // Wikipedia turns requests away for a moment when it is busy
/** Shows the name while a cover is missing, and tries it again a little later. */
export const replaceBrokenCovers = () => document.addEventListener('error', ({ target: image }) => {
  if (!image.dataset?.cover) return;
  const name = document.createElement('span');
  name.className = 'no-cover';
  name.ariaHidden = 'true';
  name.textContent = image.dataset.cover;
  image.replaceWith(name);
  const tried = Number(image.dataset.tried ?? 0);
  if (tried >= RETRIES_MS.length) return;
  setTimeout(() => {
    if (!name.isConnected) return;
    const again = image.cloneNode();
    again.dataset.tried = tried + 1;
    name.replaceWith(again);
  }, RETRIES_MS[tried]);
}, true);

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const gameCard = (g) => `<li><button type="button" class="open" data-game="${esc(g.id)}">
  ${picture(g)}
  <span class="name">${esc(g.title)}</span>
  <span>${esc(capital(joined([releaseText(g), g.platform])))}</span>
  ${g.hours || g.rating ? `<span>${joined([hoursText(g.hours), g.rating && `${g.rating}/10`])}</span>` : ''}
  ${g.reason && g.status === 'check' ? `<span class="next">${esc(g.reason)}</span>` : ''}</button></li>`;

export const resultRow = (g, saved) => `<li><button type="button" data-result="${esc(g.id)}">
  ${picture(g)}
  <span><b>${esc(g.title)}</b>${esc(joined([releaseText(g), saved ? STATUSES[saved.status] : g.id[0] === 's' && 'Steam']))}</span></button></li>`;
