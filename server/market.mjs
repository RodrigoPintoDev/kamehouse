// The cheapest offers for one Pop, second-hand and in shops. Reads the ordinary search pages, which these sites allow
// (see their robots.txt). Wallapop does not allow it, Temu only answers with a puzzle, and My Pop Mania refuses the server, so they are not here.
import { franchiseOf, searchesFor } from '../catalog/franchises.mjs';
import { decode } from '../catalog/text.mjs';
import { nameKey } from '../catalog/title.mjs';
import { aliExpressOffers, aliExpressPage, IN_PORTUGAL } from './aliexpress.mjs';

const HEADERS = { 'user-agent': 'kamehouse-pop-prices/1.0', 'accept-language': 'pt-PT,pt;q=0.9' };
const TIMEOUT_MS = 15_000;
const BOX = '(?:caja|cja|caixa|bo[iî]te|scatola|box|verpackung)', NO = '(?:no|sem|sin|sans|senza|ohne|without)', THE = '(?:a |la |the |die |sua |su )?';
/** Said in a description: only the box is for sale. A figure without its box is fine. */
const ONLY_BOX = new RegExp(`(?:s[oó]|solo|only|just|seulement|nur|solamente) ${THE}${BOX}\\b|${BOX} (?:vac[ií]a|vazia|vide|vuota)|empty box`, 'i');
const LOOSE = new RegExp(`\\b${NO} ${THE}${BOX}\\b|\\bloose\\b|\\boob\\b`, 'i');
const FAKE = /\bfakes?\b|r[eé]plica|bootleg|contrefa[cç]|imita[cçt]|falsific|n[aã]o (?:é |s[aã]o )?(?:original|oficial)|\b(?:no|not|non|pas) (?:es |son |an? )?(?:original|oficial|official|officiel)|unofficial|impress[aã]o 3d|3d print|impresi[oó]n 3d/i;
const DAMAGE = /\b(?:partid[oa]|quebrad[oa]|rot[oa]|broken|cass[eé]e?|rott[oa]|colad[oa]|glued|defeitos?|defectos?|defects?|difett[oi]|d[eé]fauts?|(?:sem|sin|senza|without|no) (?:a |la |su )?(?:base|peana|stand))\b/gi;
const SEVERAL = /\blotes?\b|\bpack\b|cole[cç][aã]o|colec|v[aá]ri[oa]s|variad|vari\b|\bfunkos\b|\bpops\b|conjunto|\b\d{1,2}\s?(?:funkos|pops|figuras)\b|\be outros\b|\+/i;
const OTHER_THING = /kinder|\bbitt?y\b|porte[- ]?cl[eé]|llavero|protec?tor|porta-?chaves|keychain|pocket|\bpin\b|t-?shirt|camisola|custom/i;
/** The same in a title. */
const BOX_ALONE = new RegExp(`^\\W*(?:s[oó] )?${BOX}\\b|${BOX} (?:vac[ií]a|vazia|vide|vuota|only)|empty`, 'i');
/** "Non chase", "no es chase", "possible chase": the word is there, the version is not. */
const NOT_CHASE = /(?:\b(?:non?|not|n[aã]o|nao|sem|sin|sans|pas|ohne|kein|keine|without|isn.?t|possible|poss[ií]vel|posible|chance|hip[oó]tese|opci[oó]n|op[cç][aã]o)\b)(?:\W+\p{L}+){0,2}?\W*chase\b|\bchase\W+(?:is\W+)?(?:aleatori[oa]|al azar|random|pos+i(?:ble|vel))/giu;
/** "Non-metallic" is the plain one. */
const NOT_FINISH = /\b(?:non?|not|n[aã]o|sem|sin)[ -]?(?:metal\w*|glow|gitd|flocked|chrome)/gi;
const COMMON = /\b(?:common|comum|com[uú]n|commune?|regular|normale?)\b/i;
const FINISHES = [/chase/i, /glow|gitd|brilha|fosforesc|leucht/i, /metal/i, /flocked|veludo/i, /chrome|cromad/i, /diamond|diamant/i, /pearl|p[eé]rola/i];
const IGNORED = new Set(['with', 'the', 'and', 'funko', 'pop']);

async function page(url, more) {
  const res = await fetch(url, { headers: { ...HEADERS, ...more }, signal: AbortSignal.timeout(TIMEOUT_MS) });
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

export function custoJustoOffers(html) {
  const data = html.match(/__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  const { listItems } = data ? JSON.parse(data[1]).props.pageProps : {};
  return (listItems ?? []).filter((a) => a.type === 'sell' && a.price > 0 && a.url?.startsWith('/'))
    .map((a) => ({ site: 'CustoJusto', title: a.title, about: decode(a.body ?? ''), total: a.price, url: `https://www.custojusto.pt${a.url}` }));
}

export const NOT_A_POP = OTHER_THING;
export const isLoose = (text) => LOOSE.test(text);
/** Official and whole. Damage to the box does not matter. */
export const isSound = (listed) => {
  const text = listed.replace(new RegExp(LOOSE, 'gi'), ' ');
  return !FAKE.test(text) && ![...text.matchAll(DAMAGE)].some((d) => {
    const before = text.slice(Math.max(0, d.index - 30), d.index), after = text.slice(d.index + d[0].length, d.index + d[0].length + 30);
    return !new RegExp(`${BOX}|protec?tor`, 'i').test(before + after) && !/\b(?:sem|sin|sans|senza|no|without|nenhum|ning[uú]n|aucun)\W+(?:\p{L}+\W+)?$/iu.test(before);
  });
};
export const wordsOf = (name) => nameKey(name).split(' ').filter((w) => w.length > 2 && !IGNORED.has(w));

/** Local sellers often leave the box number for the description. The title still has to name the character, or it is an ad for many Pops. */
export function titleWithNumber({ title, about }, { name, franchise, number }) {
  const said = new Set(nameKey(title).split(' ')), general = wordsOf(franchise ?? '');
  const named = wordsOf(name).some((w) => !general.includes(w) && said.has(w));
  const numbered = named && number && about && !/\d{3,4}/.test(title) && new RegExp(`(?<![\\d.,])${number}(?!\\d|[.,]\\d|\\s?€)`).test(about);
  return numbered ? `${title} ${number}` : title;
}

/** Whether a text names the same finishes as this Pop. */
export const finishFits = (text, pop) => FINISHES.every((f) => f.test(text.replace(NOT_CHASE, ' ').replace(NOT_FINISH, ' ')) === f.test(`${pop.finish ?? ''} ${pop.chaseFinish ?? ''}`));

/** Sellers write anything, so a listing only counts when its box number or its whole name says it is this Pop. */
export function isSamePop(listed, pop) {
  const title = listed.replace(NOT_CHASE, ' ').replace(NOT_FINISH, ' ');
  if (/chase/i.test(pop.finish ?? '') && COMMON.test(title)) return false;
  if (SEVERAL.test(title) || OTHER_THING.test(title) || BOX_ALONE.test(title) || !isSound(title)) return false;
  for (const finish of FINISHES) {
    const has = finish.test(`${pop.finish ?? ''} ${pop.chaseFinish ?? ''}`), says = finish.test(title);
    // Sellers often leave the finish out when a box number has only one version.
    if (says ? !has : has && !pop.onlyVersion && !(finish !== FINISHES[0] && FINISHES[0].test(pop.finish ?? ''))) return false;
  }
  const words = wordsOf(pop.name);
  const said = new Set(nameKey(title).split(' '));
  const numbers = title.match(/(?<![\d.,])\d{2,4}(?!\d|[.,]\d|\s?(?:cm|€|eur|%))/gi) ?? [];
  if (pop.number && numbers.includes(String(pop.number))) {
    // Two box numbers in one title are two Pops. Years do not count.
    if (numbers.some((n) => n.length > 2 && n !== String(pop.number) && !/^20[12]\d$/.test(n))) return false;
    return words.some((w) => said.has(w)) || Boolean(pop.franchise && /funko|\bpop\b/i.test(title) && (franchiseOf(title)?.name === pop.franchise || nameKey(pop.franchise).split(' ').every((w) => said.has(w))));
  }
  return !numbers.length && /\(/.test(pop.name) && words.length > 2 && words.every((w) => said.has(w));
}

const SOURCES = [
  async (q) => vintedOffers(await page(`https://www.vinted.pt/catalog?search_text=${encodeURIComponent(q)}`)),
  async (q) => olxOffers(await page(`https://www.olx.pt/ads/q-${encodeURIComponent(q.replace(/\s+/g, '-'))}/`)),
];

export const onOlx = SOURCES[1];
export const latestOnVinted = async (q) => vintedOffers(await page(`https://www.vinted.pt/catalog?search_text=${encodeURIComponent(q)}&order=newest_first`));
export const classifiedsFor = async (words) => custoJustoOffers(await page(`https://www.custojusto.pt/portugal/q/${encodeURIComponent(`funko ${words}`.toLowerCase())}`));
const classifieds = (pop) => classifiedsFor(pop.franchise ? searchesFor(pop.franchise)[0] : pop.name);
/** For news about an offer from outside Europe. */
export const farNote = (o) => (o.far ? ' Sent from outside Europe, so check that it is official.' : '');
export const onAliExpress = async (words) => aliExpressOffers(await page(aliExpressPage(`funko pop ${words}`), IN_PORTUGAL));

/** Notes which Pops are the only version of their box number. */
export function withOnlyVersion(pops, all) {
  const box = (p) => `${p.franchise} ${p.line} ${p.number}`, versions = new Map();
  for (const p of all) versions.set(box(p), (versions.get(box(p)) ?? 0) + 1);
  return pops.map((p) => ({ ...p, onlyVersion: versions.get(box(p)) === 1 }));
}

/** What the seller wrote below the title can still say it is another version, or only a box. */
export const describesSame = (about, pop) => !((/chase/i.test(pop.finish ?? '') && about.search(NOT_CHASE) >= 0) || ONLY_BOX.test(about)) && isSound(about);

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

export const vintedAbout = async (url) => vintedDetails(await page(url));

export async function holdsUp(offer, pop) {
  const about = offer.about ?? await vintedAbout(offer.url).catch(() => '');
  offer.loose = isLoose(`${offer.title} ${about ?? ''}`) || undefined;
  return about != null && describesSame(about, pop);
}

/** Without what is in brackets and the size. */
const plainName = (pop) => pop.name.replace(/\s*\(.*?\)|\s*\d+"/g, '');
/** Searches by name, by collection and by version, because many sellers leave some of them out. */
function queriesFor(pop) {
  const name = plainName(pop);
  const about = pop.number ? [`${name} ${pop.number}`, ...searchesFor(pop.franchise ?? '').map((words) => `${words} ${pop.number}`)] : [name];
  if (pop.number && pop.finish) about.push(`${pop.number} ${pop.finish}`);
  return about.map((words) => `funko ${words}`.replace(/\s+/g, ' ').trim().toLowerCase());
}

const LOOKED_AT = 15, AT_ONCE = 5;
/** What it costs delivered, as far as known. Second-hand sites only work out the shipping at the checkout. */
export const delivered = (o) => o.total + (o.shipping ?? 0);

/**
 * The offers to show, from all good ones, cheapest first. The cheapest with a box always gets a place, and so does the best
 * shop price, because second-hand prices lack the shipping.
 */
export function chooseOffers(good, inShops, wanted) {
  const top = good.slice(0, wanted), byPrice = (a, b) => delivered(a) - delivered(b);
  const shop = top.some((o) => o.shipping != null) ? null : [...inShops].sort(byPrice)[0];
  const first = [top[0], good.find((o) => !o.loose), shop, ...top].filter(Boolean);
  return [...new Map(first.map((o) => [o.url, o])).values()].slice(0, wanted).sort(byPrice);
}

/** The cheapest offers for a Pop. `inShops` are the shop offers found by the daily update. */
export async function offersFor(pop, wanted = 5, inShops = []) {
  const answers = await Promise.allSettled([...queriesFor(pop).flatMap((q) => SOURCES.map((read) => read(q))), classifieds(pop), onAliExpress(`${plainName(pop)} ${pop.number ?? ''}`)]);
  for (const a of answers) if (a.status === 'rejected') console.warn('market:', a.reason.message);
  if (!inShops.length && answers.every((a) => a.status === 'rejected')) throw new Error('No site answered');
  const found = [...new Map([...answers.flatMap((a) => a.value ?? []).filter((o) => o.total > 0 && isSamePop(titleWithNumber(o, pop), pop)), ...inShops.map((o) => ({ ...o, about: '' }))].map((o) => [o.url, o])).values()]
    .sort((a, b) => delivered(a) - delivered(b));
  const offers = found.filter((o) => !o.unsure);
  const boxed = offers.filter((o) => !isLoose(`${o.title} ${o.about ?? ''}`)).slice(0, AT_ONCE);
  const left = offers.filter((o, i) => i < LOOKED_AT || boxed.includes(o));
  const good = [];
  while (left.length && (good.length < wanted || good.every((o) => o.loose))) {
    const next = left.splice(0, AT_ONCE), fine = await Promise.all(next.map((o) => holdsUp(o, pop)));
    good.push(...next.filter((_, n) => fine[n]));
  }
  // Shown last, so it can be checked: it may be a copy.
  const doubtful = found.filter((o) => o.unsure).slice(0, 1);
  // An AliExpress price is delivered too, so it competes with the shops for the place kept for them.
  const delivers = [...inShops, ...offers.filter((o) => o.site === 'AliExpress' && o.shipping === 0)];
  return [...chooseOffers(good, delivers, wanted), ...doubtful].map(({ about, ...offer }) => offer);
}
