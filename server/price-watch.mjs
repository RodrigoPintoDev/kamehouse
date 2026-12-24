// Follows the lowest price of wanted Pops and says when one gets cheaper.
import { offersFor } from './market.mjs';

const DROP = 0.9; // at least ten percent less than before
const PAUSE_MS = 1500;
const euros = (n) => `€${n.toFixed(2)}`;

/** Compares the cheapest offer with the last known one. The first look only remembers it. */
export function priceNews(pop, best, known) {
  if (!best || !known?.price || best.total > known.price * DROP) return [];
  return [{ title: `${pop.name}${pop.number ? ` #${pop.number}` : ''} for ${euros(best.total)}`, text: `${best.site}, was ${euros(known.price)}. Shipping not included.`, link: best.url }];
}

/** Looks at the Pops that were checked longest ago, until time is up. `prices` maps ids to { price, at }. */
export async function watchPrices(pops, prices, today, budgetMs, find = (pop) => offersFor(pop, 1)) {
  const end = Date.now() + budgetMs, news = [];
  const next = Object.fromEntries(pops.filter((p) => prices[p.id]).map((p) => [p.id, prices[p.id]]));
  for (const pop of [...pops].sort((a, b) => (next[a.id]?.at ?? '').localeCompare(next[b.id]?.at ?? ''))) {
    if (Date.now() > end) break;
    try {
      const [best] = await find(pop);
      news.push(...priceNews(pop, best, next[pop.id]));
      next[pop.id] = { price: best?.total ?? next[pop.id]?.price ?? null, at: today };
    } catch (err) { console.warn('prices:', err.message); }
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  }
  return { news, prices: next };
}
