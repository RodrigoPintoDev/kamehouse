// What European shops ask for each Pop today. Only shops that send to Portugal and let their lists be read.
import { franchises, searchesFor } from '../catalog/franchises.mjs';
import { priceOf } from '../catalog/prices.mjs';
import { decode } from '../catalog/text.mjs';
import { isSamePop } from '../server/market.mjs';
import { getJson, getText, pause } from './http.mjs';

const BETWEEN_MS = 1500, SHOPIFY_BETWEEN_MS = 12_000, MAX_PAGES = 12;
const OURS = [...franchises.flatMap((f) => searchesFor(f.name)), 'boruto'];
const isPop = (text) => /funko|\bpop\b/i.test(text);
const isPreorder = (text) => /pre-?\s?(?:order|pedido|venta|venda|reserva)|\breserva\b|fecha estimada/i.test(text);

/** Shopify shops: only the sections with our Pops, slowly, because they soon ask to wait. */
async function shopify({ host, sections }) {
  const found = new Map();
  for (const section of sections) for (let page = 1; page <= MAX_PAGES; page++) {
    const { products } = await getJson(`https://${host}/collections/${section}/products.json?limit=250&page=${page}&country=PT`);
    await pause(SHOPIFY_BETWEEN_MS);
    for (const p of products) {
      const price = isPop(`${p.title} ${p.vendor} ${p.product_type}`) && priceOf(p, 'EUR');
      if (price) found.set(p.id, { title: p.title, price: price.amount, preorder: isPreorder(`${p.title} ${p.tags}`), url: `https://${host}/products/${p.handle}` });
    }
    if (products.length < 250) break;
  }
  return [...found.values()];
}

/** WooCommerce shops: a search for each series. */
async function woocommerce({ host, searches = OURS }) {
  const found = [];
  for (const words of searches) {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const products = await getJson(`https://${host}/wp-json/wc/store/v1/products?search=${encodeURIComponent(words)}&per_page=100&page=${page}`);
      for (const p of products) {
        const amount = Number(p.prices.price) / 10 ** p.prices.currency_minor_unit;
        const title = decode(p.name);
        if (p.is_in_stock && p.prices.currency_code === 'EUR' && isPop(title) && priceOf({ title, variants: [{ price: amount, available: true }] }, 'EUR')) found.push({ title, price: amount, preorder: isPreorder(`${title} ${p.short_description}`), url: p.permalink, image: p.images?.[0]?.src });
      }
      if (products.length < 100 && words === searches.at(-1)) break;
      await pause(BETWEEN_MS);
      if (products.length < 100) break;
    }
  }
  return found;
}

const ECWID_PAGE = 60, EMPTY_AGAIN_MS = 8000;
/** The product cards on a page of an Ecwid shop. Only what can be bought has the button. */
export function ecwidCards(html) {
  return html.split('class="grid-product grid-product--id-').slice(1).flatMap((card) => {
    const title = decode(card.match(/grid-product__title-inner">([^<]+)/)?.[1] ?? '').trim();
    const price = Number(card.match(/price-value[^>]*>(?:<!--[^>]*-->)*€([\d.]+)/)?.[1]);
    const url = card.match(/href="(https:[^"]+)"/)?.[1];
    if (!url || !price || !/Añadir a la cesta/.test(card) || !isPop(title) || !priceOf({ title, variants: [{ price, available: true }] }, 'EUR')) return [];
    return [{ title, price, preorder: isPreorder(title), url }];
  });
}

const cardsOn = (html) => html.split('class="grid-product grid-product--id-').length - 1;
/** The shop sometimes answers with a page without products. That is not the same as having none. */
async function ecwidPage(url, needsCards) {
  const html = await getText(url);
  if (!needsCards || cardsOn(html)) return html;
  await pause(EMPTY_AGAIN_MS);
  const again = await getText(url);
  if (!cardsOn(again)) throw new Error(`no products on ${url}`);
  return again;
}

async function ecwid({ host, sections }) {
  const found = [];
  for (const section of sections) for (let page = 0; page < MAX_PAGES; page++) {
    const html = await ecwidPage(`https://${host}/products/${section}${page ? `?offset=${page * ECWID_PAGE}` : ''}`, page === 0);
    found.push(...ecwidCards(html));
    await pause(BETWEEN_MS);
    if (cardsOn(html) < ECWID_PAGE) break;
  }
  return found;
}

// `shipping` is what one Pop costs to send to mainland Portugal, from the shop's own page, and `freeFrom` the order that ships free.
export const SHOPS = [
  { site: 'Grail Empire', read: shopify, host: 'grailempireshop.com', sections: ['dragon-ball', 'one-piece', 'naruto', 'funko-pop-boruto'], shipping: 4.5, freeFrom: 75 },
  { site: 'Versus', read: shopify, host: 'versusgamecenter.pt', sections: ['funko-pop'], shipping: 5.9, freeFrom: 100 },
  { site: 'Yumbipop', read: ecwid, host: 'yumbipop.com', sections: ['dragon-ball', 'one-piece', 'naruto', 'videojuegos'], shipping: 6.9, freeFrom: 90 },
  { site: 'FanCity', read: shopify, host: 'fancity.es', sections: ['funkos-dragon-ball', 'funko-one-piece', 'funko-naruto'], shipping: 8.99 },
  { site: 'Dreamspop', read: woocommerce, host: 'dreamspop.com', shipping: 12.29 },
];

/** Puts every listing with the Pop it belongs to. Listings without a box number are left out, and shops always name the finish. */
export function matchOffers(listings, pops) {
  const byNumber = Map.groupBy(pops.filter((p) => p.number), (p) => String(p.number));
  const offers = {};
  for (const { site, shipping, freeFrom, title, price, preorder, url } of listings) {
    const numbers = new Set(title.match(/\d{2,4}/g) ?? []);
    const pop = [...numbers].flatMap((n) => byNumber.get(n) ?? []).find((p) => isSamePop(title, p));
    if (pop) (offers[pop.id] ??= []).push({ site, title, total: price, shipping, ...(freeFrom && { freeFrom }), ...(preorder && { preorder }), url });
  }
  return offers;
}

const LIVE = SHOPS.find((s) => s.read === woocommerce);
export const listingsOf = (name) => woocommerce({ ...LIVE, searches: [name] });
/** Shop offers for one Pop of a collection that the daily reading does not know. */
export async function liveOffers(pop) {
  const { site, shipping } = LIVE;
  return matchOffers((await listingsOf(pop.franchise)).map((l) => ({ ...l, site, shipping })), [{ ...pop, id: 'it' }]).it ?? [];
}

/** Reads every shop. One that fails keeps what it had yesterday. */
export async function readOffers(pops, saved) {
  // Shopify counts the visits to all its shops together, so those take turns.
  let turn = Promise.resolve();
  const results = await Promise.allSettled(SHOPS.map((shop) => (shop.read === shopify ? (turn = turn.catch(() => {}).then(() => shopify(shop))) : shop.read(shop))));
  const listings = [], failed = new Set();
  results.forEach((result, i) => {
    const { site, shipping, freeFrom } = SHOPS[i];
    if (result.status === 'fulfilled') { console.log(`${site}: ${result.value.length}`); listings.push(...result.value.map((l) => ({ ...l, site, shipping, freeFrom }))); return; }
    console.warn(`${site}: failed (${result.reason.message})`);
    failed.add(site);
  });
  const offers = matchOffers(listings, pops);
  for (const [id, list] of Object.entries(saved)) for (const o of list) if (failed.has(o.site)) (offers[id] ??= []).push(o);
  return offers;
}
