// The shared want list. Anyone with its code can read it, only the owner can start or stop sharing.
import { isCode, shareOf, stopSharing, wantsOf } from '../server/shares.mjs';
import { read, shelfOf } from '../server/store.mjs';

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  try {
    if (req.method === 'GET') {
      const wants = isCode(req.query.code) ? await wantsOf(req.query.code) : null;
      return wants ? res.status(200).json(wants) : res.status(404).json({ error: 'Not shared' });
    }
    const id = shelfOf(req);
    if (!id || !await read(id, 'data')) return res.status(401).json({ error: 'No key' });
    if (req.method === 'POST') return res.status(200).json({ code: await shareOf(id) });
    if (req.method !== 'DELETE') return res.status(405).json({ error: 'Not possible' });
    await stopSharing(id);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: 'The store did not answer' });
  }
}
