// Prices in Portugal of games on Steam and the Nintendo eShop.
import { fold } from '../js/lib/dom.js';

const HEADERS = { 'user-agent': 'kamehouse/1.0' }, TIMEOUT_MS = 10_000;
const nameKey = (title) => fold(title).replace(/[™®©]/g, '').match(/[\p{L}\p{N}]+/gu)?.join('') ?? '';

async function getJson(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${res.status} ${new URL(url).host}`);
  return res.json();
}

async function onSteam(title) {
  const { items } = await getJson(`https://store.steampowered.com/api/storesearch/?cc=pt&l=english&term=${encodeURIComponent(title)}`);
  const found = items.find((i) => i.price?.currency === 'EUR' && nameKey(i.name) === nameKey(title));
  return found && { store: 'Steam', price: found.price.final / 100, before: found.price.initial / 100, url: `https://store.steampowered.com/app/${found.id}/` };
}

async function onSwitch(title) {
  const words = fold(title).match(/[\p{L}\p{N}]+/gu)?.join(' ') ?? '';
  const { response } = await getJson(`https://searching.nintendo-europe.com/pt/select?fq=type:GAME&rows=20&wt=json&fl=title,price_regular_f,price_discounted_f,price_has_discount_b,url&q=${encodeURIComponent(words)}`);
  const found = response.docs.find((d) => d.price_regular_f > 0 && nameKey(d.title) === nameKey(title));
  return found && { store: 'Nintendo eShop', price: found.price_has_discount_b ? found.price_discounted_f : found.price_regular_f, before: found.price_regular_f, url: `https://www.nintendo.com${found.url}` };
}

const STORES = { PC: [onSteam], Switch: [onSwitch], 'Switch 2': [onSwitch], '': [onSteam, onSwitch] };

/** The lowest price right now, or null when no store has the game. Throws when no store answers. */
export async function priceOfGame({ title, platform }) {
  const answers = await Promise.allSettled((STORES[platform ?? ''] ?? []).map((ask) => ask(title)));
  if (answers.length && answers.every((a) => a.status === 'rejected')) throw answers[0].reason;
  return answers.map((a) => a.value).filter(Boolean).sort((a, b) => a.price - b.price)[0] ?? null;
}

/** `sales` maps game ids to the sale that is on. Returns the new ones apart, so each is told once. */
export async function watchSales(games, sales, today, find = priceOfGame) {
  const next = {}, fresh = {};
  for (const game of games) {
    const known = sales[game.id];
    try {
      const now = await find(game);
      if (!now || now.price >= now.before) continue;
      next[game.id] = known?.price === now.price && known.store === now.store ? known : { ...now, at: today };
      if (next[game.id] !== known) fresh[game.id] = next[game.id];
    } catch (err) { console.warn('games:', err.message); if (known) next[game.id] = known; }
  }
  return { sales: next, fresh };
}
