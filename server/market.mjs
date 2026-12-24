// The cheapest second-hand offers for one Pop. Reads the ordinary search pages, which these sites allow
// (see their robots.txt). Wallapop does not allow it, and My Pop Mania refuses the server, so they are not here.
import { decode } from '../catalog/text.mjs';
import { nameKey } from '../catalog/title.mjs';

const HEADERS = { 'user-agent': 'kamehouse-pop-prices/1.0', 'accept-language': 'pt-PT,pt;q=0.9' };
const TIMEOUT_MS = 15_000;
/** Said in a description. A box that is merely damaged is fine. */
const INCOMPLETE = /(?:s[oó]|solo|only|just|seulement|nur|solamente) (?:a |la |the |die )?(?:caja|caixa|bo[iî]te|scatola|box)\b|(?:caja|caixa|bo[iî]te|scatola|box) (?:vac[ií]a|vazia|vide|vuota)|empty box|\b(?:no|sem|sin|sans|senza|ohne|without) (?:a |la |the )?(?:caja|caixa|bo[iî]te|scatola|box|verpackung)\b/i;
const SEVERAL = /\blotes?\b|\bpack\b|cole[cç][aã]o|colec|v[aá]ri[oa]s|variad|vari\b|\bfunkos\b|\bpops\b|conjunto|\b\d{1,2}\s?(?:funkos|pops|figuras)\b|\be outros\b|\+/i;
const OTHER_THING = /protec?tor|porta-?chaves|keychain|pocket|\bpin\b|t-?shirt|camisola|custom|r[eé]plica|\bfake\b/i;
const BOX = '(?:caja|cja|caixa|bo[iî]te|scatola|box|verpackung)';
/** An empty box, or a figure without one. */
const NOT_COMPLETE = new RegExp(`^\\W*(?:s[oó] )?${BOX}\\b|${BOX} (?:vac[ií]a|vazia|vide|vuota|only)|empty|(?:no|sem|sin|sans|senza|ohne|without) ${BOX}|\\bloose\\b|\\boob\\b`, 'i');
/** "Non chase", "no es chase", "possible chase": the word is there, the version is not. */
const NOT_CHASE = /(?:\b(?:non?|not|n[aã]o|nao|sem|sin|sans|pas|ohne|kein|keine|without|isn.?t|possible|poss[ií]vel|posible|chance|hip[oó]tese)\b)(?:\W+\p{L}+){0,2}?\W*chase\b/giu;
const COMMON = /\b(?:common|comum|com[uú]n|commune?|regular|normale?)\b/i;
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
    .map((a) => ({ site: 'OLX', title: a.title, about: decode(a.description ?? '').replace(/<[^>]*>/g, ' '), total: a.price.regularPrice.value, url: a.url }));
}

/** Sellers write anything, so a listing only counts when its box number or its whole name says it is this Pop. */
export function isSamePop(listed, pop) {
  const title = listed.replace(NOT_CHASE, ' ');
  if (/chase/i.test(pop.finish ?? '') && COMMON.test(title)) return false;
  if (SEVERAL.test(title) || OTHER_THING.test(title) || NOT_COMPLETE.test(title)) return false;
  for (const finish of FINISHES) {
    const has = finish.test(`${pop.finish ?? ''} ${pop.chaseFinish ?? ''}`), says = finish.test(title);
    // Sellers often leave the finish out when a box number has only one version.
    if (says ? !has : has && !pop.onlyVersion && !(finish !== FINISHES[0] && FINISHES[0].test(pop.finish ?? ''))) return false;
  }
  const words = nameKey(pop.name).split(' ').filter((w) => w.length > 2 && !IGNORED.has(w));
  const said = new Set(nameKey(title).split(' '));
  const numbers = title.match(/(?<![\d.,])\d{2,4}(?![\d.,]|\s?(?:cm|€|eur|%))/gi) ?? [];
  if (pop.number && numbers.includes(String(pop.number))) {
    // Two box numbers in one title are two Pops. Years do not count.
    if (numbers.some((n) => n.length > 2 && n !== String(pop.number) && !/^20[12]\d$/.test(n))) return false;
    return words.some((w) => said.has(w)) || Boolean(pop.franchise && nameKey(pop.franchise).split(' ').every((w) => said.has(w)));
  }
  return !numbers.length && /\(/.test(pop.name) && words.length > 2 && words.every((w) => said.has(w));
}

const SOURCES = [
  async (q) => vintedOffers(await page(`https://www.vinted.pt/catalog?search_text=${encodeURIComponent(q)}`)),
  async (q) => olxOffers(await page(`https://www.olx.pt/ads/q-${encodeURIComponent(q.replace(/\s+/g, '-'))}/`)),
];

/** Notes which Pops are the only version of their box number. */
export function withOnlyVersion(pops, all) {
  const box = (p) => `${p.franchise} ${p.line} ${p.number}`, versions = new Map();
  for (const p of all) versions.set(box(p), (versions.get(box(p)) ?? 0) + 1);
  return pops.map((p) => ({ ...p, onlyVersion: versions.get(box(p)) === 1 }));
}

/** What the seller wrote below the title can still say it is another version, or only a box. */
export const describesSame = (about, pop) => !((/chase/i.test(pop.finish ?? '') && about.search(NOT_CHASE) >= 0) || INCOMPLETE.test(about));

/** The description on a Vinted page, or null when it is already sold. */
function vintedDetails(html) {
  for (const [, json] of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const item = JSON.parse(json);
      if (item['@type'] === 'Product') return /InStock/.test(item.offers?.availability) && !/\\"is_reserved\\":true/.test(html) ? item.description ?? '' : null;
    } catch { /* another block */ }
  }
  return '';
}

async function holdsUp(offer, pop) {
  const about = offer.about ?? await page(offer.url).then(vintedDetails).catch(() => '');
  return about != null && describesSame(about, pop);
}

/** Searches both by name and by collection, because many sellers leave one of them out. */
function queriesFor(pop) {
  const name = pop.name.replace(/\s*\(.*?\)/g, '');
  const about = pop.number ? [`${name} ${pop.number}`, `${pop.franchise ?? ''} ${pop.number}`] : [name];
  return about.map((words) => `funko ${words}`.replace(/\s+/g, ' ').trim().toLowerCase());
}

const LOOKED_AT = 9, AT_ONCE = 3;
/** The cheapest offers for a Pop. Shipping is not included, because the sites only work it out at the checkout. */
export async function offersFor(pop, wanted = 3) {
  const answers = await Promise.allSettled(queriesFor(pop).flatMap((q) => SOURCES.map((read) => read(q))));
  for (const a of answers) if (a.status === 'rejected') console.warn('market:', a.reason.message);
  if (answers.every((a) => a.status === 'rejected')) throw new Error('No site answered');
  const offers = [...new Map(answers.flatMap((a) => a.value ?? []).map((o) => [o.url, o])).values()]
    .filter((o) => o.total > 0 && isSamePop(o.title, pop)).sort((a, b) => a.total - b.total).slice(0, LOOKED_AT);
  const good = [];
  while (offers.length && good.length < wanted) {
    const next = offers.splice(0, AT_ONCE), fine = await Promise.all(next.map((o) => holdsUp(o, pop)));
    good.push(...next.filter((_, n) => fine[n]));
  }
  return good.slice(0, wanted).map(({ about, ...offer }) => offer);
}
