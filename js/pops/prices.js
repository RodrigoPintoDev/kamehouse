// The lowest price seen for each Pop, from the daily check of wanted Pops and from the Pops opened here.
import { KEYS, load, onSave, save } from '../lib/storage.js';

/** More than this is never worth telling about, whatever the Pop. */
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
const textOf = (id) => { const price = lowestPrice(id); return price ? `From ${euros(price)}` : ''; };
/** Only shows on wanted Pops (see pops.css). */
export const priceTag = (id) => `<p class="from">${textOf(id)}</p>`;

/** Takes { id: { price, at, past } }. The latest day wins, and what this device saw wins on the same day. */
export function keepPrices(prices, here = false) {
  const next = { ...load(KEYS.prices, {}) };
  for (const [id, p] of Object.entries(prices)) {
    if (!p?.price) continue;
    const { price, at } = here || !(next[id]?.at >= p.at) ? p : next[id];
    next[id] = { price, at, past: p.past ?? next[id]?.past };
  }
  save(KEYS.prices, next);
}

onSave((key) => {
  if (key !== KEYS.prices) return;
  known = load(KEYS.prices, {});
  document.querySelectorAll('.pop .from').forEach((el) => { el.textContent = textOf(el.closest('[data-id]').dataset.id); });
});
