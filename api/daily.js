// Runs once a day (see vercel.json). Tells phones about new Dragon Ball Pops, wanted Pops that came out or got cheaper, offers and games
// that came out or got a date, then copies the photos of owned Pops.
import { detailsOf, needsDetails } from '../js/games/sources.js';
import { dealNews, firstState, gameNews, grouped, nextState, popNews, releaseNews, waitingFor } from '../js/notices/news.js';
import { currentId } from '../js/pops/renamed.js';
import { keepPhotos } from '../server/kept-photos.mjs';
import { withOnlyVersion } from '../server/market.mjs';
import { watchPrices } from '../server/price-watch.mjs';
import { notify } from '../server/push.mjs';
import { read, shelvesWith, write } from '../server/store.mjs';

const DATA = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/data`; // updated together with the site
const PHONE_COLLECTION = 'Dragon Ball'; // new Pops of the other collections only show up in the site's own history
const PHOTOS_MS = 15_000, PRICES_MS = 20_000;

/** Ids with this mark in a backup. */
const marked = (values, mark) => new Set(Object.entries(values.marks?.value ?? {}).filter(([, m]) => m === mark).map(([id]) => currentId(id)));

async function tell(id, values, pops, deals, today) {
  const push = await read(id, 'push');
  if (!push?.devices.length) return 0;
  const saved = values.games?.value ?? [];
  // Dates may have moved since the phone last looked.
  const fresh = await detailsOf(saved.filter(needsDetails)).catch(() => ({}));
  const games = saved.map((g) => ({ ...g, ...fresh[g.id] }));
  const wanted = marked(values, 'want'), isWanted = (pop) => wanted.has(pop);
  const forPhone = pops.filter((p) => p.franchise === PHONE_COLLECTION);
  const waiting = waitingFor(pops, isWanted);
  const state = push.state ?? firstState(forPhone, games, today, waiting);
  const told = state.deals ?? [];
  let { devices } = push;
  const news = [...releaseNews(pops, isWanted, state, today), ...grouped(popNews(forPhone, state)), ...gameNews(games, state, today), ...dealNews(deals, told, state.ran)];
  const cheaper = await watchPrices(withOnlyVersion(pops.filter((p) => isWanted(p.id) && !p.preorder), pops), state.prices ?? {}, today, PRICES_MS);
  news.push(...cheaper.news);
  for (const n of news) devices = await notify(devices, n);
  await write(id, 'push', { devices, state: { ...nextState(forPhone, games, state, today, waiting), deals: deals.map((d) => d.id), prices: cheaper.prices } });
  return news.length;
}

export default async function handler(req, res) {
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).json({ error: 'Not allowed' });
  const { items } = await (await fetch(`${DATA}/pops.json`)).json();
  const deals = await fetch(`${DATA}/deals.json`).then((r) => r.json()).catch(() => []);
  const today = new Date().toISOString().slice(0, 10);
  const sent = [], owned = new Map();
  for (const id of await shelvesWith('data')) {
    try {
      const values = (await read(id, 'data'))?.values ?? {};
      const pops = [...items, ...(values.collections?.value ?? []).flatMap((c) => c.items ?? [])];
      const have = marked(values, 'have');
      for (const p of pops) if (have.has(p.id)) owned.set(p.id, p);
      sent.push(await tell(id, values, pops, deals, today));
    } catch (err) { console.error(err); sent.push('failed'); }
  }
  const photos = await keepPhotos([...owned.values()], PHOTOS_MS).catch((err) => { console.error(err); return 'failed'; });
  return res.status(200).json({ sent, photos });
}
