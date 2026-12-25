// The Funko Wiki tables: every box number with each of its versions.
import { franchiseOf, franchises } from '../catalog/franchises.mjs';
import { createRecord } from '../catalog/record.mjs';
import { fixSpelling, squash, stripTags } from '../catalog/text.mjs';
import { CHASE, chaseFinishOf, exclusiveOf, finishOf, GAMES, seriesOf } from '../catalog/traits.mjs';
import { getJson } from './http.mjs';

const API = 'https://funko.fandom.com/api.php?format=json&action=';
const PAGE = `${API}parse&prop=wikitext&page=`;
// Each table has its own box numbers, so each is a line of its own.
const MAIN_TABLES = { 'Pop!_Animation': 'Pop', 'Pop!_Games': GAMES, 'Pop!_Rides': 'Pop Ride', 'Pop!_Television': 'Live action', 'Pop!_Town': 'Pop Town' };
const FILES = `${API}query&prop=imageinfo&iiprop=url&titles=`;
const FILES_PER_REQUEST = 50; // the most the API allows
const PACKS_HEADING = /==\s*Pop![^=]*Multi-packs? List\s*==/i;

const NOT_A_VERSION = /^(or\w*inal|ori\w+|regular|standard|normal|confirmed|build-a-scene|shelf sitter|\w{1,2}|.*collector box)$/i;

const splitRows = (table) => table.split(/^\|-.*$/m);
const cleanMarkup = (text) => squash(fixSpelling(stripTags(text.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, ''))));

/** "Metallic - 2015 SDCC" is Metallic, "Planet Arlia - Toy Tokyo" is Planet Arlia, "Original" is null. */
function versionOf(note) {
  const text = cleanMarkup(note).replace(/\b(gitd|glow[- ]in[- ]the[- ]dark)\b/gi, 'Glow');
  if (/\bchase\b/i.test(text)) return CHASE;
  const first = text.split(/\s+-\s+|\s*\/\s*/)[0].trim();
  if (/chrome/i.test(first)) return first.replace(/chrome/i, 'chrome');
  const finish = finishOf(text);
  if (finish) return finish;
  return !first || NOT_A_VERSION.test(first) || exclusiveOf(first) ? null : first;
}

/** Rows that share a box number only state it once, and the odd one has a typo. */
function numberRows(rows) {
  let number = null;
  const numbered = rows.map((row) => {
    const found = row.match(/^!(?:.*?#\s?|\s*)(\d+)\s*$/m);
    if (found) number = Number(found[1]);
    return { row, number, inherited: !found };
  });
  numbered.forEach((r, i) => {
    // A row without a number of its own is another figure under the one above.
    if (r.inherited && /^!/m.test(r.row) && numbered[i - 1]) r.sharedNumber = numbered[i - 1].sharedNumber = true;
    const before = numbered[i - 1]?.number, after = numbered[i + 1]?.number;
    // The table is in box order, so a number that jumps out of a run of three is a typo.
    if (before && after === before + 2 && r.number !== before && r.number !== after) r.number = before + 1;
  });
  return numbered;
}

function parseCells(row, list) {
  const text = row.replace(/\[\[File:[^\]]*\]\]/g, '');
  const name = text.split(/^!/m).slice(1)
    .map((h) => cleanMarkup(h.split(/^\|/m)[0].replace(/^[^|\n]*span="?\d+"?\s*\|/, '')))
    .find((h) => h && !/^#?\s?\d+$/.test(h));
  const cells = text.split(/^\|/m).slice(1).map((c) => c.trim());
  const notes = (cells.at(-2) ?? '').split('\n');
  const franchise = franchiseOf(cells.at(-1)?.match(/''[^\n]*/)?.[0], list); // the title is in italics
  return {
    name,
    franchise,
    series: franchise && seriesOf(cells.at(-1), franchise),
    files: [...row.matchAll(/\[\[(File:[^|\]]+)/gi)].map(([, file]) => file.trim()),
    years: text.match(/\b20[12]\d\b/g) ?? [],
    note: notes.filter((l) => !l.startsWith('#')).join(' '),
    versions: notes.filter((l) => l.startsWith('#')).map((l) => l.slice(1).trim()),
  };
}

function parseRow({ row, number, sharedNumber = false }, line, list) {
  const { name, franchise, series, files, years, note, versions } = parseCells(row, list);
  if (!name || !franchise) return [];
  const shared = {
    from: 'wiki', franchise: franchise.name, number, sharedNumber, series, line: number ? line : 'Multi-pack',
    name: name.replace(/\s*\((metallic|flocked)\)$/i, '') + (/shelf sitter/i.test(note) ? ' (Shelf Sitter)' : ''), onlyVersion: versions.length < 2,
  };
  if (!versions.length) {
    return [createRecord({ ...shared, finish: versionOf(note) ?? finishOf(name), exclusive: exclusiveOf(note), year: Number(years[0]) || null, images: files.slice(0, 1) })];
  }
  // Photos follow the order of the versions. If some are missing we cannot tell which, except the first.
  const photoOf = (i) => (files.length === versions.length || i === 0 ? files.slice(i, i + 1) : []);
  return versions.map((v, i) => createRecord({
    ...shared, images: photoOf(i), finish: versionOf(v), chaseFinish: versionOf(v) === CHASE ? chaseFinishOf(v) : null, exclusive: exclusiveOf(v) ?? exclusiveOf(note), year: Number(years[Math.min(i, years.length - 1)]) || null,
  }));
}

export function parseWiki(wikitext, line = 'Pop', list = undefined) {
  const [singles, packs = ''] = wikitext.split(PACKS_HEADING);
  return [...numberRows(splitRows(singles)), ...splitRows(packs).map((row) => ({ row, number: null }))].flatMap((r) => parseRow(r, line, list));
}

/** Asks the wiki for the address of each file. */
async function findPhotos(files) {
  const urls = new Map();
  for (let i = 0; i < files.length; i += FILES_PER_REQUEST) {
    const titles = files.slice(i, i + FILES_PER_REQUEST);
    const { query } = await getJson(FILES + encodeURIComponent(titles.join('|')));
    const found = new Map(Object.values(query.pages).map((p) => [p.title, p.imageinfo?.[0].url]));
    const renamed = new Map((query.normalized ?? []).map(({ from, to }) => [from, to]));
    for (const title of titles) urls.set(title, found.get(renamed.get(title) ?? title));
  }
  return urls;
}

/** Read for every series nobody described, because the wiki's search takes months to notice something new. */
const BIG_TABLES = ['Pop!_Movies', 'Pop!_Marvel', 'Pop!_Heroes', 'Pop!_Disney', 'Pop!_Star_Wars'];
const lineOfPage = (title) => title.replace('!', '').replace(/_/g, ' ');

/** Reads a table as text. A page that does not exist is empty. */
async function readTable(page) {
  const { parse, error } = await getJson(PAGE + encodeURIComponent(page));
  if (!parse && error?.code !== 'missingtitle') throw new Error(`${error?.code} on ${page}`);
  return parse?.wikitext['*'] ?? '';
}

/**
 * Some series have a page of their own, where the last cell is a part of the series ("Halo 4") or is missing.
 * Its header cells can be ordinary bold cells.
 */
const ownTable = (text, { name }) => splitRows(text.replace(/^\|\s*(?:rowspan="?\d+"?\s*\|)?\s*'''(.*?)'''\s*$/gm, '!$1')).map((row) => {
  if (!/^!/m.test(row)) return row;
  const inside = row.split(/^\|\}/m)[0].trimEnd(), cells = inside.split(/^\|/m);
  if (/''/.test(cells.at(-1))) cells.pop();
  return `${cells.join('|').trimEnd()}\n|''${name}''\n`;
}).join('\n|-\n');

/** [page, line, text] of every table to read for these franchises. */
async function tablesFor(list) {
  const lines = { ...MAIN_TABLES }, own = new Map(), added = list.filter((f) => !franchises.includes(f));
  for (const f of added) {
    for (const page of BIG_TABLES) lines[page] ??= lineOfPage(page);
    own.set(`Pop!_${f.name.replace(/ /g, '_')}`, f);
    const { query } = await getJson(`${API}query&list=search&srlimit=50&srsearch=${encodeURIComponent(`"${f.name}"`)}`);
    for (const { title } of query.search) if (/^Pop! (?!Coming Soon|Pins)/.test(title)) lines[title.replace(/ /g, '_')] ??= lineOfPage(title);
  }
  for (const page of own.keys()) lines[page] ??= lineOfPage(page);
  return Promise.all(Object.entries(lines).map(async ([page, line]) => {
    const text = await readTable(page);
    return [line, own.has(page) ? ownTable(text, own.get(page)) : text];
  }));
}

/** Every title in the biggest tables, to suggest while someone types. */
export async function wikiTitles() {
  const pages = await Promise.all(['Pop!_Animation', 'Pop!_Games', 'Pop!_Movies', 'Pop!_Television'].map(readTable));
  const titles = pages.flatMap(splitRows).map((row) => cleanMarkup(row.match(/^\|\s*''([^\n]+)/m)?.[1] ?? '').replace(/^Shonen Jump /, '')).filter((t) => t.length > 2);
  return [...new Set(titles)].sort((a, b) => a.localeCompare(b));
}

export const wiki = {
  name: 'Funko Wiki',
  async read(list) {
    const records = (await tablesFor(list)).flatMap(([line, text]) => parseWiki(text, line, list));
    const urls = await findPhotos([...new Set(records.flatMap((r) => r.images))]);
    return records.map((r) => ({ ...r, images: r.images.map((file) => urls.get(file)).filter(Boolean) }));
  },
};
