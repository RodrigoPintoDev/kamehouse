// The online backup. Reading and saving both need the shelf's secret key.
import { isFull, read, shelfOf, write } from '../server/store.mjs';

const MAX_SIZE = 3_000_000;

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  const id = shelfOf(req);
  if (!id) return res.status(401).json({ error: 'No key' });
  try {
    const saved = await read(id, 'data');
    if (req.method === 'GET') {
      const { pops = {}, sales = {} } = await read(id, 'prices') ?? {};
      const { list: finds = [] } = await read(id, 'finds') ?? {};
      return res.status(200).json({ values: saved?.values ?? null, prices: pops, sales, finds });
    }
    if (req.method !== 'PUT') return res.status(405).json({ error: 'Not possible' });
    const { values } = req.body ?? {};
    if (!values || typeof values !== 'object' || JSON.stringify(values).length > MAX_SIZE) return res.status(400).json({ error: 'Not a shelf' });
    if (!saved && await isFull()) return res.status(403).json({ error: 'No room' });
    await write(id, 'data', { values });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: 'The store did not answer' });
  }
}
