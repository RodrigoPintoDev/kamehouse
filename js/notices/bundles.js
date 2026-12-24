// Draws the shops worth ordering several wanted Pops from.
import { esc, externalLink, plural } from '../lib/dom.js';
import { bundlesFor } from '../pops/bundles.js';
import { allPops, DATA, labelOf } from '../pops/catalog.js';
import { idsMarked } from '../pops/marks.js';
import { euros, lowestPrice, priceText } from '../pops/prices.js';

const SHOWN = 3;

function row({ id, offer }, pop) {
  const lowest = lowestPrice(id);
  return `<li>${externalLink(offer.url, `${pop.photos[0] ? `<img src="${esc(pop.photos[0])}" alt="" loading="lazy" referrerpolicy="origin">` : '<span class="no-image"></span>'}
    <span><b>${esc(labelOf(pop))}</b>${lowest && lowest < offer.total ? `Elsewhere ${priceText(id).replace(/^F/, 'f')}` : pop.number ? `#${pop.number}` : ''}</span><b class="cost">${euros(offer.total)}</b>`)}</li>`;
}

/** The shops worth ordering from, as HTML. Empty when there are none. */
export async function drawBundles() {
  const pops = new Map(allPops().map((p) => [p.id, p]));
  const wanted = idsMarked('want').filter((id) => pops.has(id));
  if (wanted.length < 2) return '';
  const res = await fetch(`${DATA}/offers.json`, { cache: 'no-cache' });
  if (!res.ok) return '';
  return bundlesFor(wanted, await res.json()).slice(0, SHOWN).map((b) => `<section class="bundle"><h2>${esc(b.site)}</h2>
    <p>${plural(b.rows.length, 'wanted Pop')} for ${euros(b.total)} delivered, ${euros(b.saved)} less than one by one</p>
    <ul class="notices">${b.rows.map((r) => row(r, pops.get(r.id))).join('')}</ul></section>`).join('');
}
