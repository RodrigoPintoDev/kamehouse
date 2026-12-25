// The lowest price seen for each Pop, from the daily check of wanted Pops and from the Pops opened here.
import { KEYS, load, onSave, save } from '../lib/storage.js';

/** Price drops of a wanted Pop above this are not worth telling about. */
export const MOST = 50;
const KEEP_MS = 14 * 864e5; // offers do not last
let known = load(KEYS.prices, {});

export const euros = (n) => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(n);
export const delivered = (o) => o.total + (o.shipping ?? 0);

export function lowestPrice(id) {
  const { price, at } = known[id] ?? {};
  return price && Date.now() - Date.parse(at) < KEEP_MS ? price : null;
}
/** [[day, price], ...] from the daily check, oldest first. */
export const pastPrices = (id) => known[id]?.past ?? [];
/** What to remember of the offers: the lowest price, and the lowest with a box when that one has none. */
export function lowestOf(all) {
  const offers = all.filter((o) => !o.unsure);
  const lowest = (list) => [...list].sort((a, b) => delivered(a) - delivered(b))[0];
  const best = lowest(offers), boxed = lowest(offers.filter((o) => !o.loose));
  return best && { price: delivered(best), loose: Boolean(best.loose), boxed: best.loose && boxed ? delivered(boxed) : null };
}

export function priceText(id) {
  const price = lowestPrice(id), { loose, boxed } = known[id] ?? {};
  if (!price) return '';
  return `From ${euros(price)}${loose ? ` no box${boxed ? `, ${euros(boxed)} with box` : ''}` : ''}`;
}
/** Only shows on wanted Pops (see pops.css). */
export const priceTag = (id) => `<p class="from">${priceText(id)}</p>`;

/** Takes { id: { price, at, past } }. The latest day wins, and what this device saw wins on the same day. */
export function keepPrices(prices, here = false) {
  const next = { ...load(KEYS.prices, {}) };
  for (const [id, p] of Object.entries(prices)) {
    if (!p?.price) continue;
    const { price, at, loose, boxed } = here || !(next[id]?.at >= p.at) ? p : next[id];
    next[id] = { price, at, loose, boxed, past: p.past ?? next[id]?.past };
  }
  save(KEYS.prices, next);
}

onSave((key) => {
  if (key !== KEYS.prices) return;
  known = load(KEYS.prices, {});
  document.querySelectorAll('.pop .from').forEach((el) => { el.textContent = priceText(el.closest('[data-id]').dataset.id); });
});
