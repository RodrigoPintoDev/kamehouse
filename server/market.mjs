// The cheapest second-hand and shop offers for one Pop. Reads the ordinary search pages, which these sites allow
// (see their robots.txt). Wallapop does not allow it, so it is not here.
import { decode } from '../catalog/text.mjs';
import { nameKey } from '../catalog/title.mjs';

const HEADERS = { 'user-agent': 'kamehouse-pop-prices/1.0', 'accept-language': 'pt-PT,pt;q=0.9' };
const TIMEOUT_MS = 15_000;
const SEVERAL = /\blotes?\b|\bpack\b|cole[cç][aã]o|colec|v[aá]ri[oa]s|variad|vari\b|\bfunkos\b|\bpops\b|conjunto|\d+\s?(?:funko|pops)|\be outros\b|\+/i;
const OTHER_THING = /protec?tor|porta-?chaves|keychain|pocket|\bpin\b|t-?shirt|camisola|custom|r[eé]plica|\bfake\b/i;
const BOX = '(?:caja|cja|caixa|bo[iî]te|scatola|box|verpackung)';
/** An empty box, or a figure without one. */
const NOT_COMPLETE = new RegExp(`^\\W*(?:s[oó] )?${BOX}\\b|${BOX} (?:vac[ií]a|vazia|vide|vuota|only)|empty|(?:no|sem|sin|sans|senza|ohne|without) ${BOX}|\\bloose\\b|\\boob\\b`, 'i');
const FINISHES = [/chase/i, /glow|gitd|brilha|fosforesc|leucht/i, /metal/i, /flocked|veludo/i, /chrome|cromad/i, /diamond|diamant/i, /pearl|p[eé]rola/i];
const IGNORED = new Set(['with', 'the', 'and', 'funko', 'pop']);

async function page(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${res.status} ${new URL(url).host}`);
  return res.text();
}
const euros = (text) => Number(text.replace(/[^\d.,]/g, '').replace(',', '.'));

/** `total` includes the buyer protection Vinted always adds. */
export function vintedOffers(html) {
  return [...html.matchAll(/href="(\/items\/\d+[^"?]*)[^"]*"[^>]*>[\s\S]{0,900}?title="([^"]+)"/g)].flatMap(([, path, text]) => {
    const found = decode(text).match(/^(.*?), (?:marca|estado|tamanho): .*?([\d.,]+)\s*€, ([\d.,]+)\s*€/);
    return found ? [{ site: 'Vinted', title: found[1], total: euros(found[3]), url: `https://www.vinted.pt${path}` }] : [];
  });
}

export function olxOffers(html) {
  const state = html.match(/__PRERENDERED_STATE__\s*=\s*("(?:[^"\\]|\\.)*")/);
  if (!state) return [];
  const { ads } = JSON.parse(JSON.parse(state[1])).listing.listing;
  return ads.filter((a) => a.isActive && a.price?.regularPrice?.currencyCode === 'EUR' && a.url.startsWith('https://www.olx.pt/'))
    .map((a) => ({ site: 'OLX', title: a.title, total: a.price.regularPrice.value, url: a.url }));
}

const SHOP = 'https://www.mypopmania.pt';
let shopPages = null; // every product address, kept while the server stays awake

/** The price on a product page, or nothing when it is sold out. */
export function shopOffer(html, url) {
  const nodes = [...html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap(([, json]) => { try { const data = JSON.parse(json); return data['@graph'] ?? [data]; } catch { return []; } });
  const product = nodes.find((n) => n['@type'] === 'Product');
  const offer = [product?.offers].flat()[0];
  return offer && /InStock|PreOrder/i.test(offer.availability) ? [{ site: 'My Pop Mania', title: product.name, total: Number(offer.price ?? offer.lowPrice), url }] : [];
}

/** My Pop Mania has no search that can be read, but its addresses hold the name and the box number. */
async function shopOffers(pop) {
  shopPages ??= [...(await page(`${SHOP}/sitemap_products_1.xml`)).matchAll(/<loc>([^<]+)/g)].map(([, url]) => url).filter((url) => url.startsWith(`${SHOP}/products/`));
  const url = shopPages.find((u) => isSamePop(u.split('/').pop().replaceAll('-', ' '), pop));
  return url ? shopOffer(await page(url), url) : [];
}

/** Sellers write anything, so a listing only counts when its box number or its whole name says it is this Pop. */
export function isSamePop(title, pop) {
  if (SEVERAL.test(title) || OTHER_THING.test(title) || NOT_COMPLETE.test(title)) return false;
  for (const finish of FINISHES) {
    const has = finish.test(`${pop.finish ?? ''} ${pop.chaseFinish ?? ''}`), says = finish.test(title);
    // Sellers often leave the finish out when a box number has only one version.
    if (says ? !has : has && !pop.onlyVersion && !(finish !== FINISHES[0] && FINISHES[0].test(pop.finish ?? ''))) return false;
  }
  const words = nameKey(pop.name).split(' ').filter((w) => w.length > 2 && !IGNORED.has(w));
  const said = new Set(nameKey(title).split(' '));
  const numbers = title.match(/(?<![\d.,])\d{2,4}(?![\d.,]|\s?(?:cm|€|eur|%))/gi) ?? [];
  if (pop.number && numbers.includes(String(pop.number))) return words.some((w) => said.has(w));
  return !numbers.length && /\(/.test(pop.name) && words.length > 2 && words.every((w) => said.has(w));
}

const SOURCES = [
  async (pop, q) => vintedOffers(await page(`https://www.vinted.pt/catalog?search_text=${encodeURIComponent(q)}`)),
  async (pop, q) => olxOffers(await page(`https://www.olx.pt/ads/q-${encodeURIComponent(q.replace(/\s+/g, '-'))}/`)),
  shopOffers,
];

/** Notes which Pops are the only version of their box number. */
export function withOnlyVersion(pops, all) {
  const box = (p) => `${p.franchise} ${p.line} ${p.number}`, versions = new Map();
  for (const p of all) versions.set(box(p), (versions.get(box(p)) ?? 0) + 1);
  return pops.map((p) => ({ ...p, onlyVersion: versions.get(box(p)) === 1 }));
}

/** Every offer for a Pop, cheapest first. Shipping is not included, because the sites only work it out at the checkout. */
export async function offersFor(pop) {
  const query = `funko ${pop.name.replace(/\s*\(.*?\)/g, '')} ${pop.number ?? ''}`.trim().toLowerCase();
  const answers = await Promise.allSettled(SOURCES.map((read) => read(pop, query)));
  for (const a of answers) if (a.status === 'rejected') console.warn('market:', a.reason.message);
  if (answers.every((a) => a.status === 'rejected')) throw new Error('No site answered');
  return answers.flatMap((a) => a.value ?? []).filter((o) => o.total > 0 && isSamePop(o.title, pop)).sort((a, b) => a.total - b.total);
}
