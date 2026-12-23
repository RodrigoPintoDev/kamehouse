// Runs once a day (see vercel.json). Tells phones about new Dragon Ball Pops and about games that came out or got a date.
import { detailsOf, needsDetails } from '../js/games/sources.js';
import { firstState, gameNews, grouped, nextState, popNews } from '../js/notices/news.js';
import { notify } from '../server/push.mjs';
import { read, shelvesWith, write } from '../server/store.mjs';

const LIST = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/data/pops.json`; // updated together with the site
const PHONE_COLLECTION = 'Dragon Ball'; // the other collections only show up in the site's own history

async function tell(id, pops, today) {
  const push = await read(id, 'push');
  if (!push?.devices.length) return 0;
  const saved = (await read(id, 'data'))?.values.games?.value ?? [];
  // Dates may have moved since the phone last looked.
  const fresh = await detailsOf(saved.filter(needsDetails)).catch(() => ({}));
  const games = saved.map((g) => ({ ...g, ...fresh[g.id] }));
  const state = push.state ?? firstState(pops, games, today);
  let { devices } = push;
  const news = [...grouped(popNews(pops, state)), ...gameNews(games, state, today)];
  for (const n of news) devices = await notify(devices, n);
  await write(id, 'push', { devices, state: nextState(pops, games, state, today) });
  return news.length;
}

export default async function handler(req, res) {
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).json({ error: 'Not allowed' });
  const { items } = await (await fetch(LIST)).json();
  const pops = items.filter((p) => p.franchise === PHONE_COLLECTION);
  const today = new Date().toISOString().slice(0, 10);
  const sent = [];
  for (const id of await shelvesWith('push')) sent.push(await tell(id, pops, today).catch((err) => { console.error(err); return 'failed'; }));
  return res.status(200).json({ sent });
}
