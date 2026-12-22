// Refreshes data/pops.json. Runs on a schedule in GitHub Actions: node scripts/update-catalog.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { fromFunkoPage, fromShopify, fromWiki } from './parse.mjs';
import { merge } from './merge.mjs';

const FILE = new URL('../data/pops.json', import.meta.url);
const HEADERS = { 'user-agent': 'pop-shelf-catalog/1.0' };

// An empty collection means the whole shop, only for small ones.
const SHOPS = [
  { host: 'www.popcollectibles.ca', collections: ['dragon-ball'], numberInBody: true },
  { host: 'chalicecollectibles.com', collections: [''], seriesInTitle: true },
  { host: 'www.thetoytemple.com', collections: ['dragon-ball-items'], seriesInTitle: true },
  { host: 'www.fugitivetoys.com', collections: ['anime'], seriesInTitle: true },
  { host: '7bucksapop.com', collections: ['anime', 'animation-1'], seriesInTitle: true, trailingNumber: true },
];

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return res;
    } catch (err) {
      if (attempt === 2) throw err;
      await pause(3000);
    }
  }
}

async function readShop(shop) {
  const found = [];
  for (const c of shop.collections) {
    for (let page = 1; page <= 20; page++) {
      const { products } = await (await get(`https://${shop.host}${c && `/collections/${c}`}/products.json?limit=250&page=${page}`)).json();
      found.push(...products.map((p) => fromShopify(p, shop)).filter(Boolean));
      if (products.length < 250) break;
      await pause(400);
    }
  }
  return found;
}
const readFunkoPage = async () => fromFunkoPage(await (await get('https://funko.com/fandoms/anime-manga/dragon-ball/')).text());

const WIKI = 'https://funko.fandom.com/api.php?format=json&';
// Text only: the wiki's image server does not let other sites use its photos.
const readWiki = async () => fromWiki((await (await get(`${WIKI}action=parse&page=Pop!_Animation&prop=wikitext`)).json()).parse.wikitext['*']);

// Order matters: the wiki comes first because it knows every version of a box number.
const sources = [['Funko Wiki', readWiki], ['funko.com', readFunkoPage], ...SHOPS.map((s) => [s.host, () => readShop(s)])];
const results = await Promise.allSettled(sources.map(([, read]) => read()));

const incoming = [];
results.forEach((r, i) => {
  if (r.status === 'fulfilled') { console.log(`${sources[i][0]}: ${r.value.length}`); incoming.push(...r.value); }
  else console.warn(`${sources[i][0]}: failed, keeping what we have (${r.reason.message})`);
});
if (!incoming.length) { console.error('Every source failed.'); process.exit(1); }

const saved = JSON.parse(await readFile(FILE, 'utf8').catch(() => '{"items":[]}'));
const today = new Date().toISOString().slice(0, 10);
const { items, ignored } = merge(saved.items, incoming, today);
const changed = JSON.stringify(items) !== JSON.stringify(saved.items);
const stale = !saved.checked || Date.parse(today) - Date.parse(saved.checked) >= 7 * 864e5;
console.log(`${items.length} Pops, ${items.length - saved.items.length} new, ${items.filter((i) => !i.images.length).length} without a photo, ${ignored.length} vague listings ignored`);
if (process.env.VERBOSE) ignored.forEach((s) => console.log('  ignored:', s.name, s.finish ?? '', s.url));
if (changed || stale) await writeFile(FILE, JSON.stringify({ checked: today, items }, null, 1) + '\n');
