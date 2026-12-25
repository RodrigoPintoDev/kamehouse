// Follows the lowest price of wanted Pops and says when one gets cheaper.
import { lowestOf, MOST } from '../js/pops/prices.js';
import { delivered, farNote, offersFor } from './market.mjs';
import { shopOffers } from './shop-offers.mjs';

const DROP = 0.9; // at least ten percent less than before
const PAUSE_MS = 1500, KEPT = 60; // changes remembered per Pop
const euros = (n) => `€${n.toFixed(2)}`;

/**
 * Compares the cheapest offer with the last known one. The first look only remembers it, and so does the first one
 * that counts figures without a box. `boxed` is the lowest price with a box.
 */
export function priceNews(pop, best, known, boxed) {
  if (!best || !known?.price || (best.loose && known.loose == null) || delivered(best) > MOST || delivered(best) > known.price * DROP) return [];
  return [{ title: `${pop.name}${pop.number ? ` #${pop.number}` : ''} for ${euros(delivered(best))}`, text: `${best.site}, was ${euros(known.price)}. ${best.loose ? `No box${boxed ? `, with box from ${euros(boxed)}` : ''}. ` : ''}${best.shipping == null ? 'Shipping not included.' : 'Shipping included.'}${farNote(best)}`, link: best.url }];
}

/** Adds a price to the history, only when it changed. */
const withPrice = (past, price, today) => (past.at(-1)?.[1] === price ? past : [...past.filter(([day]) => day !== today), [today, price]].slice(-KEPT));

/** Looks at the Pops that were checked longest ago, until time is up. `prices` maps ids to { price, at, past }. */
export async function watchPrices(pops, prices, today, budgetMs, find = null) {
  const end = Date.now() + budgetMs, news = [];
  const inShops = find ? {} : await shopOffers();
  find ??= (pop) => offersFor(pop, 3, inShops[pop.id]);
  const next = Object.fromEntries(pops.filter((p) => prices[p.id]).map((p) => [p.id, prices[p.id]]));
  for (const pop of [...pops].sort((a, b) => (next[a.id]?.at ?? '').localeCompare(next[b.id]?.at ?? ''))) {
    if (Date.now() > end) break;
    try {
      const offers = (await find(pop)).filter((o) => !o.unsure), [best] = offers, lowest = lowestOf(offers);
      news.push(...priceNews(pop, best, next[pop.id], lowest?.boxed));
      const { price: last, at: when, past = last ? [[when, last]] : [] } = next[pop.id] ?? {};
      const { loose, boxed } = lowest ?? next[pop.id] ?? {}, price = lowest?.price ?? last ?? null;
      next[pop.id] = { price, loose, boxed, at: today, past: price ? withPrice(past, price, today) : past };
    } catch (err) { console.warn('prices:', err.message); }
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  }
  return { news, prices: next };
}
