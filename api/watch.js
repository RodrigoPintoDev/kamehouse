// Runs once a day (see vercel.json). Follows the prices of wanted Pops and of the games to hear about, and tells phones what got cheaper.
import { saleNews } from '../js/notices/news.js';
import { isCron, sitePops, tellPhones } from '../server/cron.mjs';
import { watchSales } from '../server/game-sales.mjs';
import { withOnlyVersion } from '../server/market.mjs';
import { watchPrices } from '../server/price-watch.mjs';
import { marked, popsOf } from '../server/shelf-values.mjs';
import { read, shelvesWith, write } from '../server/store.mjs';

const PRICES_MS = 38_000; // for all shelves together

async function watch(id, items, today, budgetMs) {
  const { values = {} } = await read(id, 'data') ?? {};
  const push = await read(id, 'push');
  const saved = await read(id, 'prices') ?? { pops: push?.state?.prices ?? {}, sales: {} };
  const pops = popsOf(values, items), wanted = marked(values, 'want');
  const games = (values.games?.value ?? []).filter((g) => g.sale);
  const { sales, fresh } = await watchSales(games, saved.sales, today);
  const prices = await watchPrices(withOnlyVersion(pops.filter((p) => wanted.has(p.id) && !p.preorder), pops), saved.pops, today, budgetMs);
  await write(id, 'prices', { pops: prices.prices, sales });
  const news = [...prices.news, ...saleNews(games, fresh)];
  await tellPhones(id, push, news);
  return { checked: Object.values(prices.prices).filter((p) => p.at === today).length, wanted: wanted.size, games: games.length, news: news.length };
}

export default async function handler(req, res) {
  if (!isCron(req)) return res.status(401).json({ error: 'Not allowed' });
  const items = await sitePops();
  const today = new Date().toISOString().slice(0, 10);
  const shelves = await shelvesWith('data'), done = [];
  for (const id of shelves) done.push(await watch(id, items, today, PRICES_MS / shelves.length).catch((err) => { console.error(err); return 'failed'; }));
  console.log('watch:', JSON.stringify(done));
  return res.status(200).json({ done });
}
