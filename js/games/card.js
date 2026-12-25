// Draws a game, on the list and among the search results.
import { esc, joined, plural } from '../lib/dom.js';
import { standIn } from '../lib/images.js';

export const hoursText = (hours) => (hours ? plural(hours, 'hour') : '');
export const isUpcoming = (g) => Boolean(g.released) && g.released > new Date().toISOString().slice(0, g.released.length);

/** "2017", or the whole date while a game is not out yet. */
export function releaseText(g) {
  if (!isUpcoming(g)) return g.released?.slice(0, 4) ?? '';
  const date = g.released.length > 4 ? new Date(`${g.released}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : g.released;
  const days = Math.ceil((Date.parse(g.released) - Date.now()) / 864e5);
  return g.released.length === 10 ? `${date}, ${days > 1 ? `in ${days} days` : 'tomorrow'}` : `${date}, not out yet`;
}

// The name stands in for a cover that is missing.
const noCover = (title) => `<span class="no-cover" aria-hidden="true">${esc(title)}</span>`;
// Box art of older games is large, so Vercel makes it small first.
const BOX_ART = 'https://raw.githubusercontent.com/libretro-thumbnails/';
export const coverAddress = (src) => (src?.startsWith(BOX_ART) ? `/_vercel/image?url=${encodeURIComponent(src)}&w=256&q=75` : src);
// Steam gives wide pictures. Nearly every game there also has a tall one, and the wide one stands in for the rest.
const tallCover = (g) => (g.id[0] === 's' ? `https://shared.steamstatic.com/store_item_assets/steam/apps/${g.id.slice(1)}/library_600x900.jpg` : null);
// Wikipedia's covers are asked for openly (crossorigin), which lets the app keep them for next time.
export const picture = (g) => (g.cover
  ? `<img src="${esc(tallCover(g) ?? coverAddress(g.cover))}" data-cover="${esc(g.title)}" alt="" loading="lazy" decoding="async"${{ s: ` data-wide="${esc(g.cover)}"`, c: ' class="landscape"' }[g.id[0]] ?? ' crossorigin="anonymous"'}>`
  : noCover(g.title));

/** Shows the name while a cover is missing. */
export const replaceBrokenCovers = () => document.addEventListener('error', ({ target }) => {
  const { wide } = target.dataset ?? {};
  if (wide) {
    delete target.dataset.wide;
    target.className = 'landscape';
    target.src = wide;
  } else if (target.dataset?.cover) standIn(target, noCover(target.dataset.cover));
}, true);

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** `label` says where it is on the list, when games from every part are shown together. */
export const gameCard = (g, label = '') => `<li><button type="button" class="open" data-game="${esc(g.id)}">
  ${picture(g)}
  <span class="name">${esc(g.title)}</span>
  ${label ? `<span>${label}</span>` : ''}<span>${esc(capital(joined([releaseText(g), g.platform])))}</span>
  ${g.hours || g.rating ? `<span>${joined([hoursText(g.hours), g.rating && `${g.rating}/10`])}</span>` : ''}
  ${g.reason && g.status === 'want' ? `<span class="next">${esc(g.reason)}</span>` : ''}</button></li>`;

export const resultRow = (g) => `<li><button type="button" data-result="${esc(g.id)}">
  ${picture(g)}
  <span><b>${esc(g.title)}</b>${esc(joined([releaseText(g), g.id[0] === 's' && 'Steam']))}</span></button></li>`;
