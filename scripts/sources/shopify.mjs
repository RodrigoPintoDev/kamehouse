// Reads any shop that runs on Shopify. Shops differ only by the options in index.mjs.
import { franchiseOf } from '../catalog/franchises.mjs';
import { createRecord } from '../catalog/record.mjs';
import { decode, plain } from '../catalog/text.mjs';
import { figureName } from '../catalog/title.mjs';
import { exclusiveOf, finishOf, lineOf, separateLineOf, seriesOf } from '../catalog/traits.mjs';
import { getJson, pause } from './http.mjs';

const PAGE_SIZE = 250;
const MAX_PAGES = 20;
/** The series a description mentions most, for shops that leave it out of the title. */
function seriesFromText(text, franchise) {
  const { mentions } = franchise;
  if (!mentions) return seriesOf(text, franchise);
  const [series, count] = Object.entries(mentions)
    .map(([name, pattern]) => [name, (text.match(pattern) ?? []).length])
    .sort((a, b) => b[1] - a[1])[0];
  return count ? series : null;
}

/** Vendor and type are sometimes wrong, so the description has to agree when it names a franchise. */
function franchiseFromDetails(about, body) {
  const stated = franchiseOf(about);
  return !stated || stated.match.test(body) ? stated : franchiseOf(body) ?? stated;
}

const headingOf = (body) => body.match(/name:\s*(.{0,140})/i)?.[1] ?? '';

function boxNumber(title, body, shop) {
  const found = title.match(/#\s?(\d{1,4})\b/) ?? title.match(/\[(\d{1,4})\]/)
    ?? (shop.trailingNumber ? title.match(/(?:Dragon Ball|One Piece|Naruto|Boruto).*?\s(\d{2,4})\b/i) : null)
    ?? (shop.numberInBody ? headingOf(body).match(/#(\d{1,4})\b/) ?? body.match(/box number:\s*#(\d+)/i) : null);
  return found ? Number(found[1]) : null;
}

export function parseProduct(product, shop) {
  const title = decode(product.title);
  const tags = [].concat(product.tags ?? []).join(', ');
  const body = plain(product.body_html);
  const listing = `${title} ${tags}`;
  const about = `${listing} ${product.vendor} ${product.product_type}`;
  const franchise = franchiseOf(title) ?? franchiseOf(tags) ?? franchiseFromDetails(about, body);
  if (!franchise || !/funko|\bpop\b/i.test(about) || product.product_type === 'Apparel') return null;
  const name = figureName(title);
  if (!name) return null;
  const line = /bitty/i.test(title) ? 'Bitty Pop' : separateLineOf(`${about} ${headingOf(body).slice(0, 60)}`) ?? lineOf(title);
  return createRecord({
    franchise: franchise.name,
    number: line === 'Keychain' ? null : boxNumber(title, body, shop),
    itemNo: body.match(/funko item number:\s*(\d{4,6})/i)?.[1] ?? null,
    name,
    series: (shop.seriesInTitle ? seriesOf(title, franchise) : null) ?? (/ball gt/i.test(tags) ? 'GT' : seriesFromText(`${tags} ${body}`, franchise)),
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
