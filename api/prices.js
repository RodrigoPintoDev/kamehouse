// The cheapest offers for one Pop right now, for the Pop dialog.
import { franchises } from '../catalog/franchises.mjs';
import { liveOffers } from '../sources/offers.mjs';
import { offersFor } from '../server/market.mjs';
import { shopOffers } from '../server/shop-offers.mjs';

const text = (value) => String(value ?? '').replace(/[^\p{L}\p{N} .,:'()!&-]/gu, '').slice(0, 80);

export default async function handler(req, res) {
  const pop = { name: text(req.query.name), franchise: text(req.query.from), finish: text(req.query.finish), chaseFinish: text(req.query.look), onlyVersion: req.query.only === '1', number: /^\d{1,4}$/.test(req.query.number ?? '') ? Number(req.query.number) : null };
  if (!pop.name) return res.status(400).json({ error: 'Which Pop?' });
  try {
    const isAdded = pop.number && !franchises.some((f) => f.name === pop.franchise);
    const inShops = isAdded ? await liveOffers(pop).catch(() => []) : (await shopOffers())[req.query.id];
    const offers = await offersFor(pop, undefined, inShops);
    // The same answer for an hour, so the sites are not asked more than needed.
    res.setHeader('cache-control', 'public, s-maxage=3600');
    return res.status(200).json({ offers });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: 'No site answered' });
  }
}
