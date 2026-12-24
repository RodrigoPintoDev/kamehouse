// The cheapest offers for one Pop right now, for the Pop dialog.
import { offersFor } from '../server/market.mjs';

const SHOWN = 3;
const text = (value) => String(value ?? '').replace(/[^\p{L}\p{N} .,:'()!&-]/gu, '').slice(0, 80);

export default async function handler(req, res) {
  const pop = { name: text(req.query.name), finish: text(req.query.finish), chaseFinish: text(req.query.look), onlyVersion: req.query.only === '1', number: /^\d{1,4}$/.test(req.query.number ?? '') ? Number(req.query.number) : null };
  if (!pop.name) return res.status(400).json({ error: 'Which Pop?' });
  try {
    const offers = await offersFor(pop);
    // The same answer for six hours, so the sites are asked as little as possible.
    res.setHeader('cache-control', 'public, s-maxage=21600');
    return res.status(200).json({ offers: offers.slice(0, SHOWN) });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: 'No site answered' });
  }
}
