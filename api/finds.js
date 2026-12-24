// Runs twice a day (see vercel.json). Looks for very cheap Pops and good packs in the collections of a shelf.
import { isCron, sitePops, tellPhones } from '../server/cron.mjs';
import { findCheap, usualPrices } from '../server/finds.mjs';
import { withOnlyVersion } from '../server/market.mjs';
import { shopOffers } from '../server/shop-offers.mjs';
import { marked, popsOf } from '../server/shelf-values.mjs';
import { read, shelvesWith, write } from '../server/store.mjs';

const SEARCH_MS = 42_000, KEEP_DAYS = 14, ONE_BY_ONE = 3;

/** More than a few at once become one notification. */
const forPhone = (news) => (news.length > ONE_BY_ONE ? [{ title: `${news.length} very cheap Pops and packs`, text: news.map((n) => n.title).join(' · ').slice(0, 300), link: '#notices' }] : news);

async function look(id, items, inShops, today, budgetMs) {
  const { values = {} } = await read(id, 'data') ?? {};
  const { list = [], seen = [] } = await read(id, 'finds') ?? {};
  const pops = popsOf(values, items);
  const marks = { have: marked(values, 'have'), want: marked(values, 'want'), usual: usualPrices(pops, inShops), strict: Boolean(values.alerts?.value?.strict) };
  const found = await findCheap(withOnlyVersion(pops, pops), marks, seen, today, budgetMs);
  const news = found.news.filter((n) => !list.some((old) => old.id === n.id));
  const oldest = new Date(Date.parse(today) - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  await write(id, 'finds', { list: [...news, ...list.filter((n) => n.at >= oldest)], seen: found.seen });
  await tellPhones(id, await read(id, 'push'), forPhone(news));
  return { news: news.length, seen: found.seen.length };
}

export default async function handler(req, res) {
  if (!isCron(req)) return res.status(401).json({ error: 'Not allowed' });
  const [items, inShops, shelves] = await Promise.all([sitePops(), shopOffers(), shelvesWith('data')]);
  const today = new Date().toISOString().slice(0, 10), done = [];
  for (const id of shelves) done.push(await look(id, items, inShops, today, SEARCH_MS / shelves.length).catch((err) => { console.error(err); return 'failed'; }));
  console.log('finds:', JSON.stringify(done));
  return res.status(200).json({ done });
}
