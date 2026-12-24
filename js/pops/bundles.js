// Wanted Pops that cost less when they come from one shop together, because the shipping is paid once.
import { delivered, MOST } from './prices.js';

const cheapest = (offers) => [...offers].sort((a, b) => delivered(a) - delivered(b))[0];

/**
 * `offers` maps Pop ids to shop offers. Compares each shop with buying every Pop alone where it is cheapest.
 * Returns { site, rows: [{ id, offer }], total, saved }, the largest saving first.
 */
export function bundlesFor(ids, offers) {
  const usable = Object.fromEntries(ids.map((id) => [id, (offers[id] ?? []).filter((o) => !o.preorder && o.total <= MOST)]));
  const sites = [...new Set(Object.values(usable).flat().map((o) => o.site))];
  return sites.map((site) => {
    const rows = ids.flatMap((id) => {
      const here = cheapest(usable[id].filter((o) => o.site === site)), alone = cheapest(usable[id]);
      // Left out when another shop is cheaper even with its own shipping.
      return here && here.total <= delivered(alone) ? [{ id, offer: here, alone: delivered(alone) }] : [];
    });
    const sum = rows.reduce((s, r) => s + r.offer.total, 0), { shipping = 0, freeFrom } = rows[0]?.offer ?? {};
    const total = sum + (freeFrom && sum >= freeFrom ? 0 : shipping);
    return { site, rows, total, saved: rows.reduce((s, r) => s + r.alone, 0) - total };
  }).filter((b) => b.rows.length > 1 && b.saved > 0.5).sort((a, b) => b.saved - a.saved);
}
