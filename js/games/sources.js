// Finds games by name. Wikipedia knows most games and needs no account. The site's own server adds older console games and Steam.
// Ids start with w for a Wikipedia page, c for a console game, s for a Steam game and m for one written by hand.
import { fold } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';

const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2&origin=*&action=query';
const WIKIDATA = 'https://www.wikidata.org/w/api.php?format=json&origin=*&action=wbgetentities';
const TITLES = 'https://api.wikimedia.org/core/v1/wikipedia/en/search/title'; // made for searching while typing
const IS_GAME = /\bgames?\b/i;
const NOT_A_GAME = /series|franchise|\bmods?\b|character|music|soundtrack|development|marketing|community|collections?\b|marathon|tournament|console|controller|accessory|developer|publisher|company|engine|genre|award|magazine|list of/i;
const isGame = (p) => IS_GAME.test(p.description) && !NOT_A_GAME.test(p.description);
const MAX_RESULTS = 10;
const COVER = 'piprop=thumbnail&pilimit=50&pithumbsize=330&pilicense=any';
const PER_REQUEST = 20;
const today = () => new Date().toISOString().slice(0, 10);

async function getJson(url, signal, options) {
  const res = await fetch(url, { signal, ...options });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

const RETRY_MS = 10_000; // what Wikipedia asks for when it is busy
let turn = Promise.resolve();
/** Asks Wikipedia or Wikidata, one request at a time and saying who asks, as their rules want. */
async function askWikimedia(url, { signal, retry = true } = {}) {
  const ask = () => { signal?.throwIfAborted(); return getJson(url, signal, { headers: { 'Api-User-Agent': 'Shelf/1.0', ...(SITE && { 'user-agent': 'Shelf/1.0' }) } }); };
  const answer = turn.then(ask);
  turn = answer.catch(() => {});
  try { return await answer; } catch (err) {
    if (!retry || signal?.aborted) throw err;
    await new Promise((resolve) => { setTimeout(resolve, RETRY_MS); });
    return ask();
  }
}

const cleanTitle = (title) => title.replace(/ \([^)]*video game[^)]*\)$/i, '');
const yearIn = (text) => text?.match(/\b(19[5-9]\d|20\d\d)\b/)?.[0] ?? '';
const wordsOf = (text) => fold(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const nameKey = (title) => wordsOf(title).join('');

const fromPage = (p) => ({ id: `w${p.pageid}`, title: cleanTitle(p.title), released: yearIn(p.description), cover: p.thumbnail?.source ?? null });

async function searchWikipedia(text, signal) {
  const { pages } = await askWikimedia(`${TITLES}?limit=60&q=${encodeURIComponent(text)}`, { signal });
  return pages.filter(isGame).slice(0, MAX_RESULTS).map((p) => fromPage({ ...p, pageid: p.id, thumbnail: null }));
}

/** The title search says little, so read all the pages it found together. A search is still useful without. */
async function withPages(games, signal) {
  if (!games.length) return games;
  const pages = await readPages(games, { signal, retry: false }).catch(() => []);
  return games.map((g) => pages.find((p) => p.id === g.id) ?? g);
}

// This also runs on the server, where addresses need the whole site in front.
const SITE = typeof location === 'undefined' ? `https://${globalThis.process?.env.VERCEL_PROJECT_PRODUCTION_URL}` : '';
const searchServer = async (text, signal) => (await getJson(`${SITE}/api/games?q=${encodeURIComponent(text.slice(0, 80))}`, signal)).games;

const closeness = (g, words, wanted) => {
  const name = nameKey(g.title);
  return name === wanted ? 2 : Number(words.every((w) => name.includes(w)));
};

/**
 * One source can fail. If both do, so does the search.
 * `onProgress` gets what is known so far, because pages and slow answers come later.
 */
export async function searchGames(text, signal, onProgress = () => {}) {
  if (!wordsOf(text).length) return [];
  const words = wordsOf(text), wanted = nameKey(text);
  let wiki = [], others = [];
  const combined = () => {
    const known = new Set(wiki.map((g) => nameKey(g.title)));
    // The closest names go first, wherever they were found.
    return [...wiki, ...others.filter((g) => !known.has(nameKey(g.title)))].sort((a, b) => closeness(b, words, wanted) - closeness(a, words, wanted));
  };
  const results = await Promise.allSettled([
    searchWikipedia(text, signal).then((games) => { wiki = games; onProgress(combined()); }),
    searchServer(text, signal).then((games) => { others = games; onProgress(combined()); }),
  ]);
  if (results.every((r) => r.status === 'rejected')) throw results[0].reason;
  wiki = await withPages(wiki, signal);
  return combined();
}

/** Searches for one title. Null when nothing has a similar name. */
async function searchFor(title) {
  const wanted = wordsOf(title);
  const games = await searchGames(title);
  return games.find((g) => nameKey(g.title) === wanted.join('')) ?? games.find((g) => {
    const words = wordsOf(g.title);
    return words.every((w) => wanted.includes(w)) || wanted.every((w) => words.includes(w));
  }) ?? null;
}

/** Pages named exactly like the titles, or like "Title (video game)", all in one request. */
async function pagesNamed(titles) {
  const names = titles.flatMap((title) => [`${title} (video game)`, title]);
  const { query } = await askWikimedia(`${WIKIPEDIA}&redirects=1&titles=${encodeURIComponent(names.join('|'))}&prop=pageimages|description&${COVER}`);
  const moved = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map((m) => [m.from, m.to]));
  const pages = new Map(query.pages.map((p) => [p.title, p]));
  const pageFor = (name) => { let at = name; for (let i = 0; i < 3 && moved.has(at); i++) at = moved.get(at); return pages.get(at); };
  return titles.map((title) => {
    const page = [`${title} (video game)`, title].map(pageFor).find((p) => p?.pageid && isGame(p));
    return page ? fromPage(page) : null;
  });
}

/** The game each title means, or null where there is none. */
export async function findGames(titles) {
  const names = titles.map((t) => t.replace(/\s*\([^)]*\)\s*$/, '').replace(/[|#<>[\]{}]/g, ' ').trim());
  const found = await pagesNamed(names).catch(() => names.map(() => null));
  let failed = 0;
  for (const [i, name] of names.entries()) found[i] ??= await searchFor(name).catch(() => { failed++; return null; });
  if (failed === titles.length) throw new Error('No answer');
  return found;
}

const claim = (entity, property) => (entity?.claims?.[property] ?? []).filter((c) => c.rank !== 'deprecated' && c.mainsnak.datavalue).map((c) => c.mainsnak.datavalue.value);

/** The first release. Wikipedia's own year wins when the two disagree. */
function releaseOf(entity, year) {
  const [first] = claim(entity, 'P577').filter((d) => d.precision >= 9).map((d) => (d.precision === 11 ? d.time.slice(1, 11) : d.time.slice(1, 5))).sort();
  return first && (!year || first.startsWith(year)) ? first : year;
}

/** Names of genres, platforms and studios. They repeat a lot, so they are remembered. */
async function labelsOf(ids, options) {
  const labels = load(KEYS.labels, {});
  const unknown = ids.filter((id) => !(id in labels));
  for (let i = 0; i < unknown.length; i += 50) {
    const { entities } = await askWikimedia(`${WIKIDATA}&props=labels&languages=en&ids=${unknown.slice(i, i + 50).join('|')}`, options);
    for (const e of Object.values(entities)) labels[e.id] = e.labels?.en?.value ?? '';
  }
  if (unknown.length) save(KEYS.labels, labels);
  return labels;
}

/** Everything on the Wikipedia pages of these games. `item` is where Wikidata keeps the rest. */
async function readPages(games, options) {
  const { query } = await askWikimedia(`${WIKIPEDIA}&pageids=${games.map((g) => g.id.slice(1)).join('|')}&prop=pageimages|description|pageprops|extracts|info&inprop=url&exintro=1&explaintext=1&exsentences=2&exlimit=20&${COVER}&ppprop=wikibase_item`, options);
  return query.pages.filter((p) => !p.missing).map((p) => ({ ...fromPage(p), url: p.fullurl, about: p.extract ?? '', item: p.pageprops?.wikibase_item }));
}

const NAMED = { genres: 'P136', platforms: 'P400', developer: 'P178' };
async function wikipediaDetails(games) {
  const options = { retry: false }; // whatever is missing is looked up again another day
  // A search has just read these pages. Otherwise read them, also because dates move.
  const pages = games.every((g) => g.item && !g.checked) ? games : await readPages(games, options);
  const items = pages.map((p) => p.item).filter(Boolean);
  const { entities } = items.length ? await askWikimedia(`${WIKIDATA}&props=claims&ids=${items.join('|')}`, options) : { entities: {} };
  const idsIn = (entity, property) => claim(entity, property).map((v) => v.id);
  const labels = await labelsOf([...new Set(Object.values(entities).flatMap((e) => Object.values(NAMED).flatMap((p) => idsIn(e, p))))], options);
  return pages.map((p) => {
    const entity = entities[p.item];
    const names = (property) => [...new Set(idsIn(entity, property).map((id) => labels[id]).filter(Boolean))];
    return {
      id: p.id, title: p.title, cover: p.cover, url: p.url, about: p.about, item: p.item, released: releaseOf(entity, p.released),
      genres: names(NAMED.genres).filter((g) => !/ with /.test(g)).map((g) => g.replace(/ (video )?game$/i, '')),
      platforms: names(NAMED.platforms), developer: names(NAMED.developer).join(', '),
    };
  });
}

/** Everything known about the given games, by id. Games that cannot be looked up are left out. */
export async function detailsOf(games) {
  const onWikipedia = games.filter((g) => g.id[0] === 'w');
  const jobs = games.filter((g) => g.id[0] === 's').map((g) => getJson(`${SITE}/api/games?id=${g.id.slice(1)}`).then((r) => r.games));
  for (let i = 0; i < onWikipedia.length; i += PER_REQUEST) jobs.push(wikipediaDetails(onWikipedia.slice(i, i + PER_REQUEST)));
  const found = (await Promise.allSettled(jobs)).flatMap((r) => r.value ?? []);
  return Object.fromEntries(found.map((g) => [g.id, { ...g, checked: today() }]));
}

/** Not looked up yet, or not out yet, in which case the date may have moved. */
export const needsDetails = (g) => 'ws'.includes(g.id[0]) && (!g.checked || (g.checked !== today() && (!g.released || g.released >= today().slice(0, g.released.length))));
