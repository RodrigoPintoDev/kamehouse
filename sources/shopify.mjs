// Reads any shop that runs on Shopify. Shops differ only by the options in index.mjs.
import { franchiseOf } from '../catalog/franchises.mjs';
import { createRecord } from '../catalog/record.mjs';
import { decode, plain } from '../catalog/text.mjs';
import { figureName } from '../catalog/title.mjs';
import { CHASE, chaseFinishOf, exclusiveOf, finishOf, lineOf, separateLineOf, seriesOf } from '../catalog/traits.mjs';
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
function franchiseFromDetails(about, body, list) {
  const stated = franchiseOf(about, list);
  return !stated || stated.match.test(body) ? stated : franchiseOf(body, list) ?? stated;
}

const headingOf = (body) => body.match(/name:\s*(.{0,140})/i)?.[1] ?? '';

function boxNumber(title, body, shop) {
  const found = title.match(/#\s?(\d{1,4})\b/) ?? title.match(/\[(\d{1,4})\]/)
    ?? (shop.trailingNumber ? title.match(/(?:Dragon Ball|One Piece|Naruto|Boruto).*?\s(\d{2,4})\b/i) ?? title.match(/\s(\d{2,4}) - /) : null)
    ?? (shop.numberInBody ? headingOf(body).match(/#(\d{1,4})\b/) ?? body.match(/box number:\s*#(\d+)/i) : null);
  return found ? Number(found[1]) : null;
}

export function parseProduct(product, shop, list) {
  const title = decode(product.title);
  const tags = [].concat(product.tags ?? []).join(', ');
  const body = plain(product.body_html);
  const listing = `${title} ${tags}`;
  const about = `${listing} ${product.vendor} ${product.product_type}`;
  const franchise = franchiseOf(title, list) ?? franchiseOf(tags, list) ?? franchiseFromDetails(about, body, list);
  if (!franchise || !/funko|\bpop\b/i.test(about) || product.product_type === 'Apparel') return null;
  const name = figureName(title, list);
  if (!name) return null;
  const finish = finishOf(title);
  const line = /bitty/i.test(title) ? 'Bitty Pop' : separateLineOf(`${about} ${headingOf(body).slice(0, 60)}`) ?? lineOf(title);
  return createRecord({
    franchise: franchise.name,
    number: line === 'Keychain' ? null : boxNumber(title, body, shop),
    itemNo: body.match(/funko item number:\s*(\d{4,6})/i)?.[1] ?? null,
    name,
    series: (shop.seriesInTitle ? seriesOf(title, franchise) : null) ?? (/ball gt/i.test(tags) ? 'GT' : seriesFromText(`${tags} ${body}`, franchise)),
    line,
    finish,
    chaseFinish: finish === CHASE ? chaseFinishOf(title) : null,
    exclusive: exclusiveOf(listing),
    preorder: /pre-?order/i.test(listing),
    // A bundle is usually shown with its common version, which would be the wrong photo for a chase.
    images: finish === CHASE && /bundle/i.test(title) ? [] : (product.images ?? []).slice(0, 1).map((i) => i.src),
    url: `https://${shop.host}/products/${product.handle}`,
  });
}

async function readCollection(shop, path, list) {
  const records = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { products } = await getJson(`https://${shop.host}${path}/products.json?limit=${PAGE_SIZE}&page=${page}`);
    records.push(...products.map((p) => parseProduct(p, shop, list)).filter(Boolean));
    if (products.length < PAGE_SIZE) break;
    await pause(400);
  }
  return records;
}

export const shopify = (shop) => ({
  name: shop.host,
  async read(list) {
    // A shop has a section per franchise, or fixed sections, or is small enough to read whole.
    const sections = shop.sectionFor ? list.map(shop.sectionFor) : shop.collections;
    const paths = sections?.map((c) => `/collections/${c}`) ?? [''];
    const records = [];
    for (const path of paths) records.push(...await readCollection(shop, path, list));
    return records;
  },
});
