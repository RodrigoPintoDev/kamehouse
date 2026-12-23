// Turns phone notifications on and off for a device.
import { isSubscription, notify } from '../server/push.mjs';
import { read, shelfOf, write } from '../server/store.mjs';

const MAX_DEVICES = 5;

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  const id = shelfOf(req);
  if (!id) return res.status(401).json({ error: 'No key' });
  const device = req.body?.device;
  if (!isSubscription(device)) return res.status(400).json({ error: 'Not a device' });
  try {
    if (!await read(id, 'data')) return res.status(404).json({ error: 'No shelf' });
    const saved = await read(id, 'push') ?? { devices: [], state: null };
    const others = saved.devices.filter((d) => d.endpoint !== device.endpoint);
    if (req.method === 'POST') {
      const working = await notify([device], { title: 'Notifications are on', text: 'New Dragon Ball Pops and game releases will show up here.', link: '#notices' });
      if (!working.length) return res.status(410).json({ error: 'That device is gone' });
      await write(id, 'push', { ...saved, devices: [device, ...others].slice(0, MAX_DEVICES) });
    } else if (req.method === 'DELETE') await write(id, 'push', { ...saved, devices: others });
    else return res.status(405).json({ error: 'Not possible' });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: 'That did not work' });
  }
}
