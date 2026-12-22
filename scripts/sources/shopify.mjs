// Reads any shop that runs on Shopify. Shops differ only by the options in index.mjs.
import { createRecord } from '../catalog/record.mjs';
import { decode, plain } from '../catalog/text.mjs';
import { cleanName, isNoise } from '../catalog/title.mjs';
import { exclusiveOf, finishOf, isDragonBall, lineOf, seriesOf } from '../catalog/traits.mjs';
import { getJson, pause } from './http.mjs';

const PAGE_SIZE = 250;
const MAX_PAGES = 20;
const MENTIONS = { Daima: /daima/gi, GT: /ball gt|\bGT\b/g, Super: /ball super/gi, Z: /ball z/gi };

function mostMentionedSeries(text) {
  const [series, count] = Object.entries(MENTIONS)
    .map(([name, pattern]) => [name, (text.match(pattern) ?? []).length])
    .sort((a, b) => b[1] - a[1])[0];
  return count ? series : null;
}

function boxNumber(title, body, shop) {
  const heading = body.match(/name:\s*(.{0,140})/i)?.[1] ?? '';
  const found = title.match(/#\s?(\d{1,4})\b/) ?? title.match(/\[(\d{1,4})\]/)
    ?? (shop.trailingNumber ? title.match(/Dragon Ball.*?\s(\d{2,4})\b/i) : null)
    ?? (shop.numberInBody ? heading.match(/#(\d{1,4})\b/) ?? body.match(/box number:\s*#(\d+)/i) : null);
  return found ? Number(found[1]) : null;
}

export function parseProduct(product, shop) {
  const title = decode(product.title);
  const tags = [].concat(product.tags ?? []).join(', ');
  const body = plain(product.body_html);
  const listing = `${title} ${tags}`;
  const about = `${listing} ${product.vendor} ${product.product_type}`;
  if (!isDragonBall(about) || !/funko|\bpop\b/i.test(about) || isNoise(title)) return null;
  const line = /pop! town/i.test(about) ? 'Pop Town' : lineOf(title);
  return createRecord({
    number: line === 'Keychain' ? null : boxNumber(title, body, shop),
    itemNo: body.match(/funko item number:\s*(\d{4,6})/i)?.[1] ?? null,
    name: cleanName(title),
    series: (shop.seriesInTitle ? seriesOf(title) : null) ?? (/ball gt/i.test(tags) ? 'GT' : mostMentionedSeries(body)),
    line,
    finish: finishOf(title),
    exclusive: exclusiveOf(listing),
    preorder: /pre-?order/i.test(listing),
    images: (product.images ?? []).slice(0, 1).map((i) => i.src),
    url: `https://${shop.host}/products/${product.handle}`,
  });
}

async function readCollection(shop, path) {
  const records = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { products } = await getJson(`https://${shop.host}${path}/products.json?limit=${PAGE_SIZE}&page=${page}`);
    records.push(...products.map((p) => parseProduct(p, shop)).filter(Boolean));
    if (products.length < PAGE_SIZE) break;
    await pause(400);
  }
  return records;
}

export const shopify = (shop) => ({
  name: shop.host,
  async read() {
    const paths = shop.collections?.map((c) => `/collections/${c}`) ?? ['']; // no collections: the whole shop
    const records = [];
    for (const path of paths) records.push(...await readCollection(shop, path));
    return records;
  },
});
