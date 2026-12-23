// What a Pop costs in shops right now, in whole euros.
const NOT_ONE_POP = /bundle|chance|guarantee|common (?:and|&)|set of|\bcase\b|mystery|\blot\b|\d\s?-?pack|signed|autograph|\bpsa\b|graded|gem mint|damaged|\bproto/i;

/** The price of a Shopify product that can be bought today, or null when it is not one ordinary Pop. */
export function priceOf(product, currency) {
  if (NOT_ONE_POP.test(product.title)) return null;
  const amounts = (product.variants ?? []).filter((v) => v.available).map((v) => Number(v.price)).filter((n) => n > 0);
  return amounts.length ? { amount: Math.min(...amounts), currency } : null;
}

const middle = (list) => { const sorted = [...list].sort((a, b) => a - b), half = sorted.length >> 1; return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2; };

/**
 * Gives every Pop that is for sale the middle of the asking prices. `rates` says how much of each currency one euro buys.
 * A Pop nobody sells today keeps its last price, and a change of one euro is only the exchange rate moving.
 */
export function applyPrices(items, offers, rates) {
  const found = new Map();
  for (const [item, { amount, currency }] of offers) {
    if (rates[currency]) found.set(item, [...(found.get(item) ?? []), amount / rates[currency]]);
  }
  for (const [item, prices] of found) {
    const price = Math.max(1, Math.round(middle(prices)));
    if (!item.price || Math.abs(item.price - price) > 1) item.price = price;
  }
  return items;
}
