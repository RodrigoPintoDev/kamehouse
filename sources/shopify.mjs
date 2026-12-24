// Reads any shop that runs on Shopify. Shops differ only by the options in index.mjs.
import { franchiseOf } from '../catalog/franchises.mjs';
import { priceOf } from '../catalog/prices.mjs';
import { createRecord } from '../catalog/record.mjs';
import { decode, plain } from '../catalog/text.mjs';
import { figureName } from '../catalog/title.mjs';
import { CHASE, chaseFinishOf, exclusiveOf, finishOf, lineOf, separateLineOf, seriesOf, sizeOf } from '../catalog/traits.mjs';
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

const PHOTOS = 6;
const SIGNED = /signed|autograph|\bpsa\b|graded|gem mint/i; // one person's copy in a case
const fileOf = (src) => src.split('?')[0].split('/').pop();

/** Every photo of the figure itself. A chase bundle shows both versions, and the file names say which is which. */
function photosOf(product, title, finish) {
  if (SIGNED.test(title)) return [];
  const every = (product.images ?? []).map((i) => i.src);
  const figures = every.filter((src) => !/shirt/i.test(fileOf(src)));
  const all = figures.length ? figures : every;
  const ofChase = all.filter((src) => /chase/i.test(fileOf(src)));
  const bundle = /bundle|chance/i.test(title);
  const right = finish === CHASE ? (ofChase.length || bundle ? ofChase : all) : all.filter((src) => !ofChase.includes(src));
  // Some names say "chase" on every photo, which then tells nothing.
  const chosen = right.length || finish === CHASE ? right : all;
  // The figure out of its box goes first.
  return chosen.sort((a, b) => /box/i.test(fileOf(a)) - /box/i.test(fileOf(b))).slice(0, PHOTOS);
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
    size: sizeOf(title),
    finish,
    chaseFinish: finish === CHASE ? chaseFinishOf(title) : null,
    exclusive: exclusiveOf(listing),
    preorder: /pre-?order/i.test(listing),
    price: priceOf({ ...product, title }, shop.currency ?? 'USD'),
    images: photosOf(product, title, finish),
    url: `https://${shop.host}/products/${product.handle}`,
  });
}

async function readCollection(shop, path, list) {
  const records = [];
  const country = shop.country ?? 'US'; // some shops change the currency to the visitor's
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { products } = await getJson(`https://${shop.host}${path}/products.json?limit=${PAGE_SIZE}&page=${page}&country=${country}`);
    records.push(...products.map((p) => parseProduct(p, shop, list)).filter(Boolean));
    if (products.length < PAGE_SIZE) break;
    await pause(400);
  }
  return records;
}

/** Shops add the same picture of a protector or a sticker to many products. Those are not photos of the Pop. */
function withoutStockPhotos(records) {
  const uses = new Map();
  for (const r of records) for (const src of new Set(r.images.map(fileOf))) uses.set(src, (uses.get(src) ?? 0) + 1);
  return records.map((r) => ({ ...r, images: r.images.filter((src, i) => i === 0 || uses.get(fileOf(src)) < 3) }));
}

export const shopify = (shop) => ({
  name: shop.host,
  async read(list) {
    // A shop has a section per franchise, or fixed sections, or is small enough to read whole.
    const sections = shop.sectionFor ? list.map(shop.sectionFor) : shop.collections;
    const paths = sections?.map((c) => `/collections/${c}`) ?? [''];
    const records = [];
    for (const path of paths) {
      try { records.push(...await readCollection(shop, path, list)); } catch (err) {
        if (err.status !== 404 || paths.length < 2) throw err; // not every shop has every franchise
      }
    }
    return withoutStockPhotos(records);
  },
});
