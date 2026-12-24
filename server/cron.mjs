// What the daily jobs have in common.
import { notify } from './push.mjs';
import { write } from './store.mjs';

const POPS = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/data/pops.json`;

export const isCron = (req) => Boolean(process.env.CRON_SECRET) && req.headers.authorization === `Bearer ${process.env.CRON_SECRET}`;
export const sitePops = async () => (await (await fetch(POPS)).json()).items;

/** Sends news to every phone of a shelf, and forgets the phones that are gone. */
export async function tellPhones(id, push, news) {
  if (!news.length || !push?.devices.length) return;
  let { devices } = push;
  for (const n of news) devices = await notify(devices, n);
  if (devices.length < push.devices.length) await write(id, 'push', { ...push, devices });
}
